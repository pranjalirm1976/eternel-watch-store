// A small client for Razorpay's REST API. https://razorpay.com/docs/api/
import { createHmac } from 'node:crypto';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import { logger } from './logger';
import { safeEqual } from './tokens';

export interface RazorpayPayment {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  method?: string | null;
  error_code?: string | null;
  error_description?: string | null;
}

export interface RazorpayRefund {
  id: string;
  payment_id: string;
  amount: number;
  status: 'pending' | 'processed' | 'failed';
  notes?: Record<string, string> | [];
}

function keys() {
  const { RAZORPAY_KEY_ID: id, RAZORPAY_KEY_SECRET: secret } = env;
  return id && secret ? { id, secret } : null;
}

export const onlinePaymentsEnabled = () => keys() !== null;
export const publicKeyId = () => keys()?.id ?? '';

async function call<T>(method: 'GET' | 'POST', path: string, body?: object): Promise<T> {
  const k = keys();
  if (!k) throw new AppError(503, 'PAYMENTS_NOT_CONFIGURED', 'Online payment is not set up yet');
  const failed = () =>
    new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'The payment service did not respond. Try again.');
  let res: Response;
  try {
    res = await fetch(`https://api.razorpay.com/v1${path}`, {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${k.id}:${k.secret}`).toString('base64')}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    logger.warn({ err, path }, 'Razorpay unreachable');
    throw failed();
  }
  if (!res.ok) {
    logger.warn({ path, status: res.status, body: await res.text() }, 'Razorpay refused');
    throw failed();
  }
  return (await res.json()) as T;
}

export const createOrder = (amountPaise: number, receipt: string) =>
  call<{ id: string }>('POST', '/orders', {
    amount: amountPaise,
    currency: 'INR',
    receipt,
    payment_capture: 1,
  });

export const fetchPayment = (id: string) => call<RazorpayPayment>('GET', `/payments/${id}`);

export const orderPayments = async (orderId: string) =>
  (await call<{ items: RazorpayPayment[] }>('GET', `/orders/${orderId}/payments`)).items;

export const capturePayment = (id: string, amountPaise: number) =>
  call<RazorpayPayment>('POST', `/payments/${id}/capture`, {
    amount: amountPaise,
    currency: 'INR',
  });

export const paymentRefunds = async (paymentId: string) =>
  (await call<{ items: RazorpayRefund[] }>('GET', `/payments/${paymentId}/refunds`)).items;

export const createRefund = (paymentId: string, amountPaise: number, refundId: string) =>
  call<RazorpayRefund>('POST', `/payments/${paymentId}/refund`, {
    amount: amountPaise,
    notes: { refundId },
  });

const hmac = (data: string | Buffer, secret: string) =>
  createHmac('sha256', secret).update(data).digest('hex');

/** Proves the browser really got this payment id from Razorpay for this order. */
export function isCheckoutSignatureValid(orderId: string, paymentId: string, signature: string) {
  const k = keys();
  return !!k && safeEqual(signature, hmac(`${orderId}|${paymentId}`, k.secret));
}

/** Proves a webhook came from Razorpay. Needs the exact bytes that were sent. */
export function isWebhookSignatureValid(rawBody: Buffer, signature: string) {
  const secret = env.RAZORPAY_WEBHOOK_SECRET;
  return !!secret && safeEqual(signature, hmac(rawBody, secret));
}
