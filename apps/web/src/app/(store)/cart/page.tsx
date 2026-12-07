'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { applyCouponSchema, formatPaise, type CartLine } from '@shop/shared';
import { useCart } from '@/components/cart/CartProvider';
import { Quantity } from '@/components/cart/Quantity';
import { ProductImg } from '@/components/catalog/ProductImg';
import { Amounts } from '@/components/orders/OrderParts';
import { Alert, Button, buttonStyle, Field } from '@/components/ui/form';
import { formValues, useSubmit } from '@/lib/use-submit';

export default function CartPage() {
  const { cart, problem, setQuantity, remove } = useCart();
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);

  function run(change: Promise<void>) {
    setFailure('');
    setBusy(true);
    change.catch((err: Error) => setFailure(err.message)).finally(() => setBusy(false));
  }

  return (
    <main className="page gap-8">
      <h1>Your cart</h1>
      {(problem || failure) && <Alert>{failure || problem}</Alert>}
      {cart === null && !problem && <p>Loading…</p>}
      {cart?.lines.length === 0 && (
        <div className="flex flex-col items-start gap-6">
          <p className="text-mist">Your cart is empty.</p>
          <Link href="/products" className={buttonStyle()}>
            Browse the watches
          </Link>
        </div>
      )}

      {cart && cart.lines.length > 0 && (
        <div className="grid items-start gap-10 lg:grid-cols-[1fr_24rem] lg:gap-20">
          <div className="flex flex-col divide-y divide-line border-y border-line">
            {cart.lines.map((line) => (
              <Line
                key={line.variantId}
                line={line}
                busy={busy}
                onQuantity={(n) => run(setQuantity(line.variantId, n))}
                onRemove={() => run(remove(line.variantId))}
              />
            ))}
          </div>
          <aside
            aria-label="Summary"
            className="flex flex-col gap-6 border border-line bg-ink-raised p-6 md:p-8 lg:sticky lg:top-24"
          >
            <h2>Summary</h2>
            <CouponBox />
            <Amounts
              rows={[
                ['Subtotal', cart.subtotalPaise],
                ...(cart.discountPaise > 0
                  ? [['Discount', -cart.discountPaise] as [string, number]]
                  : []),
                ['GST', cart.taxPaise],
              ]}
              total={cart.totalPaise}
              totalLabel="Total before shipping"
            />
            <Link href="/checkout" className={buttonStyle()}>
              Checkout
            </Link>
          </aside>
        </div>
      )}
    </main>
  );
}

function Line({
  line,
  busy,
  onQuantity,
  onRemove,
}: {
  line: CartLine;
  busy: boolean;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
}) {
  return (
    <article className="flex items-start gap-5 py-6 text-sm">
      <div className="w-24 shrink-0 border border-line md:w-32">
        <ProductImg src={line.imageUrl} alt="" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <Link
            href={`/products/${line.productSlug}`}
            className="font-display text-xl text-ivory transition-colors hover:text-gold"
          >
            {line.title}
          </Link>
          <span className="text-ivory tabular-nums">{formatPaise(line.lineSubtotalPaise)}</span>
        </div>
        {line.variantLabel && <span className="text-mist">{line.variantLabel}</span>}
        <span className="text-mist">{formatPaise(line.unitPricePaise)} each</span>
        {line.problem && <span className="text-error">{line.problem}</span>}
        <div className="mt-3 flex items-center gap-5">
          <Quantity line={line} busy={busy} onChange={onQuantity} />
          <button
            type="button"
            aria-label={`Remove ${line.title}`}
            className="cursor-pointer py-2 text-[13px] text-mist underline underline-offset-4 transition-colors hover:text-error"
            disabled={busy}
            onClick={onRemove}
          >
            Remove
          </button>
        </div>
      </div>
    </article>
  );
}

function CouponBox() {
  const { cart, applyCoupon, removeCoupon } = useCart();
  const { submit, pending, error, fieldErrors } = useSubmit(applyCouponSchema);
  const [failure, setFailure] = useState('');
  const coupon = cart?.coupon;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure('');
    const form = event.currentTarget;
    void submit(formValues(form), async (values) => {
      try {
        await applyCoupon(values.code.trim().toUpperCase());
        form.reset();
      } catch (err) {
        setFailure((err as Error).message);
      }
    });
  }

  if (coupon) {
    return (
      <div className="flex items-center gap-3 text-sm">
        <span className="mr-auto">
          Coupon <strong>{coupon.code}</strong>
          {coupon.applied ? (
            <span className="text-success"> applied</span>
          ) : (
            <span className="text-error">: {coupon.message}</span>
          )}
        </span>
        <Button
          variant="secondary"
          onClick={() => void removeCoupon().catch((err: Error) => setFailure(err.message))}
        >
          Remove coupon
        </Button>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2" noValidate>
      <div className="flex items-end gap-3 [&>label]:flex-1">
        <Field label="Coupon code" name="code" autoComplete="off" errors={fieldErrors.code} />
        <Button variant="secondary" disabled={pending}>
          Apply
        </Button>
      </div>
      {(failure || error) && <Alert>{failure || error?.message}</Alert>}
    </form>
  );
}
