import { formatPaise } from '@shop/shared';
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
