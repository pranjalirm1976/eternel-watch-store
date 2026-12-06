import { formatPaise, LIMITS } from '@shop/shared';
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
    `Thank you. Your order for ${formatPaise(order.totalPaise)} is confirmed.`,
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

export const orderOutForDeliveryEmail = (to: string, name: string, order: OrderInfo, cod: boolean) =>
  layout(
    to,
    `Order ${order.orderNumber} is out for delivery`,
    name,
    `Your order will reach you today.${cod ? ` Please keep ${formatPaise(order.totalPaise)} ready for Cash on Delivery.` : ''}`,
    view(order),
  );

export const orderDeliveredEmail = (to: string, name: string, order: OrderInfo) =>
  layout(
    to,
    `Order ${order.orderNumber} delivered`,
    name,
    `Your order has been delivered. We hope you love it. If something is not right, you can ask for a return or a size exchange within ${LIMITS.returnWindowDays} days from your order page.`,
    view(order),
  );
