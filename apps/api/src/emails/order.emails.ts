import { formatPaise, LIMITS } from '@shop/shared';
import { env } from '../config/env';
import { layout, pageUrl } from './auth.emails';

interface OrderInfo {
  id: string;
  orderNumber: string;
  totalPaise: number;
}

const view = (o: OrderInfo): [string, string] => ['View order', pageUrl(`/account/orders/${o.id}`)];

export const orderConfirmedEmail = (to: string, name: string, order: OrderInfo) =>
  layout(
    to,
    `Order ${order.orderNumber} confirmed`,
    name,
    `Thank you. Your order for ${formatPaise(order.totalPaise)} is confirmed.${env.DEMO_MODE ? ' This is a demo store: nothing is charged and no watch will be sent.' : ''}`,
    view(order),
  );

export const orderCancelledEmail = (
  to: string,
  name: string,
  order: OrderInfo,
  refunding: boolean,
) =>
  layout(
    to,
    `Order ${order.orderNumber} cancelled`,
    name,
    `Your order has been cancelled.${refunding ? ' Your refund has been started and usually arrives in 5 to 7 working days.' : ''}`,
    view(order),
  );

export interface TrackingInfo {
  courierName: string | null;
  awbCode: string | null;
  trackingUrl: string | null;
}

/** "It is with Delhivery, tracking number 1234." plus the link when there is one. */
function trackingLine(t: TrackingInfo | null) {
  if (!t?.awbCode) return '';
  const courier = t.courierName ? `with ${t.courierName}, ` : '';
  const link = t.trackingUrl ? ` Track it here: ${t.trackingUrl}` : '';
  return ` It is ${courier}tracking number ${t.awbCode}.${link}`;
}

export const orderShippedEmail = (
  to: string,
  name: string,
  order: OrderInfo,
  tracking: TrackingInfo | null,
) =>
  layout(
    to,
    `Order ${order.orderNumber} has shipped`,
    name,
    `Your order is on its way.${trackingLine(tracking)}`,
    view(order),
  );

export const orderOutForDeliveryEmail = (
  to: string,
  name: string,
  order: OrderInfo,
  cod: boolean,
) =>
  layout(
    to,
    `Order ${order.orderNumber} is out for delivery`,
    name,
    `Your order will reach you today.${cod && !env.DEMO_MODE ? ` Please keep ${formatPaise(order.totalPaise)} ready for Cash on Delivery.` : ''}`,
    view(order),
  );

export const orderDeliveredEmail = (to: string, name: string, order: OrderInfo) =>
  layout(
    to,
    `Order ${order.orderNumber} delivered`,
    name,
    `Your order has been delivered. We hope you love it. If something is not right, you can ask for a return or an exchange within ${LIMITS.returnWindowDays} days from your order page.`,
    view(order),
  );

// ── Returns and exchanges ───────────────────────────────────────────────────

type Kind = 'REFUND' | 'EXCHANGE';
const what = (kind: Kind) => (kind === 'EXCHANGE' ? 'exchange' : 'return');

export const returnRequestedEmail = (to: string, name: string, order: OrderInfo, kind: Kind) =>
  layout(
    to,
    `We received your ${what(kind)} request for order ${order.orderNumber}`,
    name,
    `Thank you for letting us know. We will look at your ${what(kind)} request within 2 working days and email you what happens next.`,
    view(order),
  );

export const returnApprovedEmail = (
  to: string,
  name: string,
  order: OrderInfo,
  kind: Kind,
  pickup: 'SHIPROCKET' | 'MANUAL' | 'CUSTOMER',
  tracking: TrackingInfo | null,
  note: string | null,
) =>
  layout(
    to,
    `Your ${what(kind)} for order ${order.orderNumber} is approved`,
    name,
    [
      `Your ${what(kind)} is approved.`,
      pickup === 'CUSTOMER'
        ? 'Please pack the items with their tags and send them to us; the details are on your order page.'
        : `A courier will collect the items from your delivery address. Please keep them packed with their tags.${trackingLine(tracking)}`,
      kind === 'EXCHANGE'
        ? 'We will send the replacement as soon as the items reach us.'
        : 'Your refund will be started as soon as the items reach us.',
      note ?? '',
    ]
      .filter(Boolean)
      .join(' '),
    view(order),
  );

export const returnRejectedEmail = (
  to: string,
  name: string,
  order: OrderInfo,
  kind: Kind,
  note: string,
) =>
  layout(
    to,
    `About your ${what(kind)} request for order ${order.orderNumber}`,
    name,
    `We are sorry, we could not accept your ${what(kind)} request. ${note}`,
    view(order),
  );

export const refundStartedEmail = (
  to: string,
  name: string,
  order: OrderInfo,
  amountPaise: number,
  online: boolean,
) =>
  layout(
    to,
    `Refund of ${formatPaise(amountPaise)} for order ${order.orderNumber}`,
    name,
    online
      ? `Your returned items reached us. A refund of ${formatPaise(amountPaise)} has been sent to the card or UPI account you paid with and usually arrives in 5 to 7 working days.`
      : `Your returned items reached us. We will send ${formatPaise(amountPaise)} to you by bank or UPI transfer and email you when it is done.`,
    view(order),
  );

export const manualRefundSentEmail = (
  to: string,
  name: string,
  order: OrderInfo,
  amountPaise: number,
  reference: string,
) =>
  layout(
    to,
    `Refund of ${formatPaise(amountPaise)} sent for order ${order.orderNumber}`,
    name,
    `We have sent your refund of ${formatPaise(amountPaise)}. The transfer reference is ${reference}.`,
    view(order),
  );

export const exchangeShippedEmail = (
  to: string,
  name: string,
  order: OrderInfo,
  tracking: TrackingInfo | null,
) =>
  layout(
    to,
    `Your replacement for order ${order.orderNumber} is on its way`,
    name,
    `Your returned items reached us and the replacement has been sent.${trackingLine(tracking)}`,
    view(order),
  );
