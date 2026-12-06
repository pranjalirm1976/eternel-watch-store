// A small client for Shiprocket's API (Postman collection "Shiprocket API", apidocs.shiprocket.in).
// Shiprocket books the courier, prints the label and sends tracking updates.
import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import { logger } from './logger';

const BASE = 'https://apiv2.shiprocket.in/v1/external';
/** Tokens last 10 days; renew a day early. */
const TOKEN_LIFE_MS = 9 * 24 * 60 * 60_000;

export const shiprocketEnabled = () =>
  Boolean(env.SHIPROCKET_EMAIL && env.SHIPROCKET_PASSWORD && env.SHIPROCKET_PICKUP_LOCATION);

let token: { value: string; until: number } | null = null;

/** Where return pickups are delivered, when it has been set up. */
export function returnWarehouse(): Party | null {
  if (!shiprocketEnabled() || !env.RETURN_ADDRESS_LINE1) return null;
  return {
    name: env.RETURN_CONTACT_NAME!,
    address: env.RETURN_ADDRESS_LINE1,
    address2: env.RETURN_ADDRESS_LINE2 ?? '',
    city: env.RETURN_CITY!,
    state: env.RETURN_STATE!,
    pincode: env.RETURN_PINCODE!,
    phone: env.RETURN_PHONE!,
    email: env.RETURN_EMAIL!,
  };
}

/** Forget the saved login (tests, or after Shiprocket says it has expired). */
export const resetShiprocketLogin = () => (token = null);

const failed = (message = 'The shipping service did not respond. Try again.') =>
  new AppError(502, 'SHIPPING_PROVIDER_ERROR', message);

async function send(path: string, init: { method: string; body?: object; auth?: string }) {
  try {
    return await fetch(`${BASE}${path}`, {
      method: init.method,
      headers: {
        'Content-Type': 'application/json',
        ...(init.auth ? { Authorization: `Bearer ${init.auth}` } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
  } catch (err) {
    logger.warn({ err, path }, 'Shiprocket unreachable');
    throw failed();
  }
}

/** Shiprocket's own error text, when it gives one, is usually the most useful thing to show. */
async function reason(res: Response) {
  const text = await res.text();
  try {
    const body = JSON.parse(text) as { message?: unknown; errors?: unknown };
    const errors = body.errors && typeof body.errors === 'object' ? Object.values(body.errors) : [];
    const first = errors.flat().find((e) => typeof e === 'string');
    return { text, message: typeof body.message === 'string' ? body.message : first };
  } catch {
    return { text, message: undefined };
  }
}

async function login(): Promise<string> {
  if (token && token.until > Date.now()) return token.value;
  const res = await send('/auth/login', {
    method: 'POST',
    body: { email: env.SHIPROCKET_EMAIL, password: env.SHIPROCKET_PASSWORD },
  });
  if (!res.ok) {
    logger.warn({ status: res.status }, 'Shiprocket login refused');
    throw failed(
      'Shiprocket refused the API login. Check SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD.',
    );
  }
  const body = (await res.json()) as { token?: unknown };
  if (typeof body.token !== 'string' || !body.token) {
    logger.warn('Shiprocket login reply had no token');
    throw failed();
  }
  token = { value: body.token, until: Date.now() + TOKEN_LIFE_MS };
  return token.value;
}

async function call<T>(method: 'GET' | 'POST', path: string, body?: object): Promise<T> {
  if (!shiprocketEnabled()) {
    throw new AppError(503, 'SHIPPING_NOT_CONFIGURED', 'Shiprocket is not set up yet');
  }
  let res = await send(path, { method, body, auth: await login() });
  if (res.status === 401) {
    resetShiprocketLogin(); // the saved token expired early; log in again once
    res = await send(path, { method, body, auth: await login() });
  }
  if (!res.ok) {
    const { text, message } = await reason(res);
    logger.warn({ path, status: res.status, body: text.slice(0, 2000) }, 'Shiprocket refused');
    throw failed(message ? `Shiprocket: ${message}` : undefined);
  }
  if (res.status === 204) return {} as T;
  return (await res.json()) as T;
}

// ── Shipments ───────────────────────────────────────────────────────────────

export interface Party {
  name: string;
  address: string;
  address2: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
}

export interface ParcelItem {
  name: string;
  sku: string;
  units: number;
  /** Per unit, in paise, GST included and discount taken off: what was actually paid. */
  netUnitPaise: number;
  gstRate: number;
}

export interface Parcel {
  /** Our reference; must be new for every shipment, even after a cancellation. */
  reference: string;
  date: Date;
  items: ParcelItem[];
  cod: boolean;
  shippingPaise: number;
  codFeePaise: number;
  /** What the courier collects for COD, and the declared value: the order total. */
  totalPaise: number;
}

export interface BookedShipment {
  shiprocketOrderId: string;
  shiprocketShipmentId: string;
  awbCode: string;
  courierName: string;
  labelUrl: string | null;
}

interface WrapperReply {
  status?: number;
  message?: string;
  payload?: {
    order_created?: number;
    awb_generated?: number;
    order_id?: number | string;
    shipment_id?: number | string;
    awb_code?: string;
    courier_name?: string;
    label_url?: string;
    error_message?: string;
  };
}

const rupees = (paise: number) => Number((paise / 100).toFixed(2));

/** Shiprocket's dates: "2026-12-06 14:05" in India time. */
function istDate(date: Date) {
  const ist = new Date(date.getTime() + 330 * 60_000);
  return ist.toISOString().slice(0, 16).replace('T', ' ');
}

function parcelSize(items: ParcelItem[]) {
  const units = items.reduce((n, i) => n + i.units, 0);
  return {
    weight: Number((units * env.PARCEL_WEIGHT_PER_ITEM_KG).toFixed(3)),
    length: env.PARCEL_LENGTH_CM,
    breadth: env.PARCEL_BREADTH_CM,
    height: env.PARCEL_HEIGHT_CM,
  };
}

const orderItems = (items: ParcelItem[]) =>
  items.map((i) => ({
    name: i.name,
    sku: i.sku,
    units: i.units,
    selling_price: rupees(i.netUnitPaise),
    discount: 0,
    tax: i.gstRate,
  }));

function booked(reply: WrapperReply, what: string): BookedShipment {
  const p = reply.payload;
  if (!p?.order_id || !p.shipment_id || !p.awb_code) {
    logger.warn({ reply }, `Shiprocket did not book the ${what}`);
    throw failed(
      `Shiprocket could not book a courier for this ${what}${p?.error_message || reply.message ? `: ${p?.error_message ?? reply.message}` : ''}`,
    );
  }
  return {
    shiprocketOrderId: String(p.order_id),
    shiprocketShipmentId: String(p.shipment_id),
    awbCode: p.awb_code,
    courierName: p.courier_name ?? 'Courier',
    labelUrl: p.label_url ?? null,
  };
}

/**
 * Books a delivery in one call: creates the order in Shiprocket, assigns a courier, asks for
 * pickup and prints the label (the "Wrapper API / Forward" request).
 *
 * Money: each item at the price actually paid (GST in, coupon share out), shipping and the COD
 * fee in their own fields, and sub_total = the order total, which is what the courier
 * collects on Cash on Delivery. Check the first real COD shipment in the Shiprocket panel.
 */
export async function bookDelivery(parcel: Parcel, to: Party): Promise<BookedShipment> {
  const reply = await call<WrapperReply>('POST', '/shipments/create/forward-shipment', {
    order_id: parcel.reference,
    order_date: istDate(parcel.date),
    pickup_location: env.SHIPROCKET_PICKUP_LOCATION,
    billing_customer_name: to.name,
    billing_last_name: '',
    billing_address: to.address,
    billing_address_2: to.address2,
    billing_city: to.city,
    billing_state: to.state,
    billing_country: 'India',
    billing_pincode: to.pincode,
    billing_email: to.email,
    billing_phone: to.phone,
    shipping_is_billing: true,
    order_items: orderItems(parcel.items),
    payment_method: parcel.cod ? 'COD' : 'Prepaid',
    shipping_charges: rupees(parcel.shippingPaise),
    transaction_charges: rupees(parcel.codFeePaise),
    giftwrap_charges: 0,
    total_discount: 0,
    sub_total: rupees(parcel.totalPaise),
    ...parcelSize(parcel.items),
  });
  return booked(reply, 'order');
}

/**
 * Books a return pickup from the customer back to our warehouse ("Wrapper API / Return").
 * Returns are always prepaid: nothing is collected from the customer.
 */
export async function bookReturnPickup(
  parcel: Omit<Parcel, 'cod' | 'shippingPaise' | 'codFeePaise'>,
  from: Party,
  warehouse: Party,
): Promise<BookedShipment> {
  const reply = await call<WrapperReply>('POST', '/shipments/create/return-shipment', {
    order_id: parcel.reference,
    order_date: istDate(parcel.date),
    pickup_customer_name: from.name,
    pickup_last_name: '',
    pickup_address: from.address,
    pickup_address_2: from.address2,
    pickup_city: from.city,
    pickup_state: from.state,
    pickup_country: 'India',
    pickup_pincode: Number(from.pincode),
    pickup_email: from.email,
    pickup_phone: from.phone,
    shipping_customer_name: warehouse.name,
    shipping_last_name: '',
    shipping_address: warehouse.address,
    shipping_address_2: warehouse.address2,
    shipping_city: warehouse.city,
    shipping_state: warehouse.state,
    shipping_country: 'India',
    shipping_pincode: Number(warehouse.pincode),
    shipping_email: warehouse.email,
    shipping_phone: warehouse.phone,
    order_items: orderItems(parcel.items),
    payment_method: 'Prepaid',
    total_discount: 0,
    sub_total: rupees(parcel.totalPaise),
    ...parcelSize(parcel.items),
  });
  return booked(reply, 'return');
}

/** Cancels shipments that have not been picked up yet. */
export async function cancelShipments(awbCodes: string[]) {
  await call('POST', '/orders/cancel/shipment/awbs', { awbs: awbCodes });
}

// ── Tracking ────────────────────────────────────────────────────────────────

export interface TrackingScan {
  date: string;
  activity?: string;
  location?: string;
  'sr-status-label'?: string;
  status?: string;
}

export interface Tracking {
  currentStatus: string | null;
  trackUrl: string | null;
  scans: TrackingScan[];
}

export async function track(awbCode: string): Promise<Tracking> {
  const reply = await call<{
    tracking_data?: {
      track_url?: string;
      shipment_track?: { current_status?: string }[];
      shipment_track_activities?: TrackingScan[] | null;
    };
  }>('GET', `/courier/track/awb/${encodeURIComponent(awbCode)}`);
  const data = reply.tracking_data;
  return {
    currentStatus: data?.shipment_track?.[0]?.current_status ?? null,
    trackUrl: data?.track_url ?? null,
    scans: data?.shipment_track_activities ?? [],
  };
}
