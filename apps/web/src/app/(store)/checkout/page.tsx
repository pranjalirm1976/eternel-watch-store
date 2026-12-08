'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  formatPaise,
  type Address,
  type CheckoutQuote,
  type OrderDetail,
  type PaymentMethod,
} from '@shop/shared';
import { AddressForm } from '@/components/address/AddressForm';
import { card, useLoad } from '@/components/admin/use-load';
import { useCart } from '@/components/cart/CartProvider';
import { Amounts } from '@/components/orders/OrderParts';
import { payForOrder } from '@/components/orders/payment';
import { Alert, Button } from '@/components/ui/form';
import { api, ApiError } from '@/lib/api-client';

export default function CheckoutPage() {
  const router = useRouter();
  const { refresh } = useCart();
  const addresses = useLoad<Address[]>('/me/addresses');
  const [chosen, setChosen] = useState('');
  const [adding, setAdding] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>('COD');
  const [priced, setPriced] = useState<{ method: PaymentMethod; quote: CheckoutQuote } | null>(
    null,
  );
  const [version, setVersion] = useState(0);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  /** One key per order attempt, so a retry or double click cannot order twice. */
  const attempt = useRef<string | null>(null);

  useEffect(() => {
    let current = true;
    api<CheckoutQuote>('/me/checkout/quote', {
      method: 'POST',
      body: { paymentMethod: method },
    }).then(
      (res) => current && setPriced({ method, quote: res.data }),
      (err: Error) => current && setProblem(err.message),
    );
    return () => {
      current = false;
    };
  }, [method, version]);

  const quote = priced?.quote;
  const addressId =
    addresses.data?.find((a) => a.id === chosen)?.id ??
    addresses.data?.find((a) => a.isDefault)?.id ??
    addresses.data?.[0]?.id;
  const blocked =
    !quote ||
    (method === 'COD' && !quote.codAvailable) ||
    quote.lines.some((l) => l.problem) ||
    (quote.coupon !== null && !quote.coupon.applied);

  async function placeOrder() {
    if (!quote || !addressId) return;
    setProblem('');
    setBusy(true);
    attempt.current ??= crypto.randomUUID();
    try {
      const { data: order } = await api<OrderDetail>('/me/orders', {
        method: 'POST',
        body: {
          addressId,
          paymentMethod: method,
          idempotencyKey: attempt.current,
          expectedTotalPaise: quote.grandTotalPaise,
        },
      });
      attempt.current = null;
      // If paying fails or is closed, the order page offers "Pay now" again.
      if (order.payment) await payForOrder(order).catch(() => {});
      await refresh().catch(() => {});
      router.push(`/account/orders/${order.id}`);
    } catch (err) {
      // Keep the key only when we don't know whether the server got the request.
      if (!(err instanceof ApiError && err.status === 0)) attempt.current = null;
      setProblem((err as Error).message);
      setVersion((v) => v + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page gap-8">
      <h1>Checkout</h1>
      {(problem || addresses.problem) && <Alert>{problem || addresses.problem}</Alert>}
      {!quote && !problem && <p>Loading…</p>}
      {quote?.pendingOrderId && (
        <p className={card}>
          You have an order waiting for payment.{' '}
          <Link href={`/account/orders/${quote.pendingOrderId}`} className="underline">
            Pay or cancel it
          </Link>
          . Placing a new order cancels it.
        </p>
      )}
      {quote?.lines.length === 0 && (
        <p>
          Your cart is empty.{' '}
          <Link href="/products" className="underline">
            Browse watches
          </Link>
        </p>
      )}

      {quote && quote.lines.length > 0 && (
        <div className="grid items-start gap-10 lg:grid-cols-[1fr_24rem] lg:gap-20">
          <div className="flex flex-col gap-10">
            <div className="flex flex-col gap-6">
              <fieldset className="flex flex-col gap-3 text-sm">
                <legend className="mb-4 font-display text-(length:--h2) text-ivory">
                  Deliver to
                </legend>
                {addresses.data?.map((a) => (
                  <label
                    key={a.id}
                    className={`${card} flex cursor-pointer gap-4 transition-colors has-checked:border-gold`}
                  >
                    <input
                      type="radio"
                      name="address"
                      checked={a.id === addressId}
                      onChange={() => setChosen(a.id)}
                    />
                    <span>
                      <strong>{a.fullName}</strong>, {a.phone}
                      <br />
                      {[a.line1, a.line2].filter(Boolean).join(', ')}, {a.city}, {a.state}{' '}
                      {a.pincode}
                    </span>
                  </label>
                ))}
              </fieldset>
              {addresses.data && (adding || addresses.data.length === 0) ? (
                <AddressForm
                  address={null}
                  onClose={addresses.data.length > 0 ? () => setAdding(false) : undefined}
                  onSaved={(saved) => {
                    setChosen(saved.id);
                    setAdding(false);
                    void addresses.reload();
                  }}
                />
              ) : (
                <div className="flex flex-wrap items-center gap-6 text-sm">
                  <Button type="button" variant="secondary" onClick={() => setAdding(true)}>
                    Add a new address
                  </Button>
                  <Link href="/account/addresses" className="underline">
                    Manage addresses
                  </Link>
                </div>
              )}
            </div>

            <fieldset className="flex flex-col gap-4 text-sm">
              <legend className="mb-4 font-display text-(length:--h2) text-ivory">Payment</legend>
              {quote.demo && (
                <p>
                  This is a demo store. Place the order to see how it works: no money is taken and
                  no watch is sent.
                </p>
              )}
              <label className="flex gap-3">
                <input
                  type="radio"
                  name="method"
                  checked={method === 'COD'}
                  disabled={!quote.codAvailable}
                  onChange={() => setMethod('COD')}
                />
                {quote.demo ? 'Demo order (no payment)' : 'Cash on Delivery'}
                {!quote.codAvailable && `, only for orders up to ${formatPaise(quote.codMaxPaise)}`}
              </label>
              {(quote.onlinePaymentAvailable || !quote.demo) && (
                <label className="flex gap-3">
                  <input
                    type="radio"
                    name="method"
                    checked={method === 'RAZORPAY'}
                    disabled={!quote.onlinePaymentAvailable}
                    onChange={() => setMethod('RAZORPAY')}
                  />
                  Pay online (UPI, card, net banking)
                  {quote.demo && ', test mode'}
                  {!quote.onlinePaymentAvailable && ', not available yet'}
                </label>
              )}
            </fieldset>
          </div>
          <aside
            aria-label="Order summary"
            className="flex flex-col gap-6 border border-line bg-ink-raised p-6 md:p-8 lg:sticky lg:top-24"
          >
            <h2>Your order</h2>
            <ul className="flex flex-col gap-3 border-b border-line pb-6 text-sm">
              {quote.lines.map((l) => (
                <li key={l.variantId} className="flex justify-between gap-3">
                  <span>
                    {l.quantity} × {l.title} {l.variantLabel}
                    {l.problem && <span className="text-error">: {l.problem}</span>}
                  </span>
                  <span>{formatPaise(l.lineSubtotalPaise)}</span>
                </li>
              ))}
            </ul>
            <Amounts
              rows={[
                ['Subtotal', quote.subtotalPaise],
                ...(quote.discountPaise > 0
                  ? [['Discount', -quote.discountPaise] as [string, number]]
                  : []),
                ['GST', quote.taxPaise],
                ['Shipping', quote.shippingPaise],
                ...(quote.codFeePaise > 0
                  ? [['Cash on Delivery fee', quote.codFeePaise] as [string, number]]
                  : []),
              ]}
              total={quote.grandTotalPaise}
            />

            {blocked && (
              <Alert>
                {quote.coupon && !quote.coupon.applied
                  ? quote.coupon.message
                  : quote.lines.some((l) => l.problem)
                    ? 'Some items need a change.'
                    : 'Choose online payment, or make the order smaller.'}{' '}
                <Link href="/cart" className="underline">
                  Go to your cart
                </Link>
              </Alert>
            )}
            <Button
              disabled={busy || blocked || !addressId || priced?.method !== method}
              onClick={() => void placeOrder()}
            >
              {busy
                ? 'Please wait…'
                : method === 'RAZORPAY'
                  ? 'Pay now'
                  : quote.demo
                    ? 'Place demo order'
                    : 'Place order'}
            </Button>
          </aside>
        </div>
      )}
    </main>
  );
}
