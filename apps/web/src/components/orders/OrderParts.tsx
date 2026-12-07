import { formatPaise, type OrderDetail, type OrderSummary } from '@shop/shared';
import { card, section } from '@/components/admin/use-load';
import { ProductImg } from '@/components/catalog/ProductImg';

/** OUT_FOR_DELIVERY → Out for delivery */
export const label = (value: string) =>
  value.charAt(0) + value.slice(1).toLowerCase().replaceAll('_', ' ');

export const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export function OrderRow({ order }: { order: OrderSummary }) {
  return (
    <div className={`${card} flex justify-between gap-3`}>
      <div className="flex flex-col">
        <span className="font-medium">{order.orderNumber}</span>
        <span className="opacity-70">
          {when(order.createdAt)} · {order.itemCount} item{order.itemCount === 1 ? '' : 's'}
        </span>
      </div>
      <div className="flex flex-col items-end">
        <span className="font-semibold">{formatPaise(order.totalPaise)}</span>
        <span>{label(order.status)}</span>
      </div>
    </div>
  );
}

export function Amounts({ rows, total }: { rows: [name: string, paise: number][]; total: number }) {
  return (
    <dl className="flex flex-col gap-1 text-sm">
      {rows.map(([name, paise]) => (
        <div key={name} className="flex justify-between">
          <dt>{name}</dt>
          <dd>{formatPaise(paise)}</dd>
        </div>
      ))}
      <div className="flex justify-between text-base font-semibold">
        <dt>Total</dt>
        <dd>{formatPaise(total)}</dd>
      </div>
    </dl>
  );
}

function orderRows(order: OrderDetail) {
  const rows: [string, number][] = [['Subtotal', order.subtotalPaise]];
  if (order.discountPaise > 0) {
    const code = order.couponCode ? ` (${order.couponCode})` : '';
    rows.push([`Discount${code}`, -order.discountPaise]);
  }
  rows.push(['GST', order.taxPaise], ['Shipping', order.shippingPaise]);
  if (order.codFeePaise > 0) rows.push(['Cash on Delivery fee', order.codFeePaise]);
  return rows;
}

/** Everything about one order, shown the same way to the customer and the admin. */
export function OrderBody({ order }: { order: OrderDetail }) {
  const a = order.address;
  return (
    <>
      <p className="text-sm">
        <strong>{label(order.status)}</strong> ·{' '}
        {order.demo && order.paymentMethod === 'COD' ? (
          'Demo order, nothing is charged or sent'
        ) : (
          <>
            {order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Online payment'} · payment{' '}
            {label(order.paymentStatus).toLowerCase()}
          </>
        )}
        {order.cancelReason && <> · reason: {order.cancelReason}</>}
      </p>

      {order.items.map((item) => (
        <article key={item.id} className={`${card} flex items-start gap-3`}>
          <div className="w-14 shrink-0">
            <ProductImg src={item.imageUrl} alt="" />
          </div>
          <div className="mr-auto flex flex-col">
            <span className="font-medium">{item.productTitle}</span>
            <span className="opacity-70">
              {[item.variantLabel, item.sku].filter(Boolean).join(' · ')}
            </span>
            <span>
              {item.quantity} × {formatPaise(item.unitPricePaise)} · GST {item.gstRate}%
            </span>
          </div>
          <span className="font-semibold">{formatPaise(item.lineSubtotalPaise)}</span>
        </article>
      ))}

      <Amounts rows={orderRows(order)} total={order.totalPaise} />

      <div className={`${section} text-sm`}>
        <h2 className="font-semibold">Delivery address</h2>
        <p>
          {a.fullName}, {a.phone}
          <br />
          {[a.line1, a.line2, a.landmark].filter(Boolean).join(', ')}
          <br />
          {a.city}, {a.state} {a.pincode}
        </p>
      </div>

      <div className={`${section} text-sm`}>
        <h2 className="font-semibold">History</h2>
        <ol>
          {order.history.map((h) => (
            <li key={`${h.status}-${h.at}`}>
              {when(h.at)}: {label(h.status)}
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
