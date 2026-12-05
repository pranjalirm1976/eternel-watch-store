'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { applyCouponSchema, formatPaise, LIMITS, type CartLine } from '@shop/shared';
import { useAuth } from '@/components/auth/AuthProvider';
import { useCart } from '@/components/cart/CartProvider';
import { ProductImg } from '@/components/catalog/ProductImg';
import { Alert, Button, Field } from '@/components/ui/form';
import { formValues, useSubmit } from '@/lib/use-submit';

export default function CartPage() {
  const { user } = useAuth();
  const { cart, problem, setQuantity, remove } = useCart();
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);

  function run(change: Promise<void>) {
    setFailure('');
    setBusy(true);
    change.catch((err: Error) => setFailure(err.message)).finally(() => setBusy(false));
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Your cart</h1>
      {(problem || failure) && <Alert>{failure || problem}</Alert>}
      {cart === null && !problem && <p>Loading…</p>}
      {cart?.lines.length === 0 && (
        <p>
          Your cart is empty.{' '}
          <Link href="/products" className="underline">
            Browse products
          </Link>
        </p>
      )}
      {cart?.lines.map((line) => (
        <Line
          key={line.variantId}
          line={line}
          busy={busy}
          onQuantity={(n) => run(setQuantity(line.variantId, n))}
          onRemove={() => run(remove(line.variantId))}
        />
      ))}

      {cart && cart.lines.length > 0 && (
        <>
          <CouponBox />
          <dl className="flex flex-col gap-1 border-t border-black/10 pt-4 text-sm dark:border-white/15">
            <Row label="Subtotal" value={formatPaise(cart.subtotalPaise)} />
            {cart.discountPaise > 0 && (
              <Row label="Discount" value={`- ${formatPaise(cart.discountPaise)}`} />
            )}
            <Row label="GST" value={formatPaise(cart.taxPaise)} />
            <Row label="Total (before shipping)" value={formatPaise(cart.totalPaise)} strong />
          </dl>
          {user === null && (
            <p className="text-sm">
              <Link href="/login?next=/cart" className="underline">
                Log in
              </Link>{' '}
              to keep this cart. You will need an account to check out.
            </p>
          )}
          <Link
            href="/checkout"
            className="rounded-md bg-foreground px-4 py-2 text-center text-sm font-medium text-background"
          >
            Checkout
          </Link>
        </>
      )}
    </main>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? 'text-base font-semibold' : ''}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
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
    <article className="flex items-start gap-4 rounded-lg border border-black/10 p-3 text-sm dark:border-white/15">
      <div className="w-16 shrink-0">
        <ProductImg src={line.imageUrl} alt="" />
      </div>
      <div className="mr-auto flex flex-col gap-1">
        <Link href={`/products/${line.productSlug}`} className="font-medium">
          {line.title}
        </Link>
        {line.variantLabel && <span className="opacity-70">{line.variantLabel}</span>}
        <span>{formatPaise(line.unitPricePaise)} each</span>
        {line.problem && <span className="text-red-600">{line.problem}</span>}
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            aria-label="One less"
            disabled={busy || line.quantity <= 1}
            onClick={() => onQuantity(line.quantity - 1)}
          >
            −
          </Button>
          <span aria-live="polite">{line.quantity}</span>
          <Button
            variant="secondary"
            aria-label="One more"
            disabled={busy || line.quantity >= LIMITS.maxCartQuantityPerItem}
            onClick={() => onQuantity(line.quantity + 1)}
          >
            +
          </Button>
          <Button variant="secondary" disabled={busy} onClick={onRemove}>
            Remove
          </Button>
        </div>
      </div>
      <span className="font-semibold">{formatPaise(line.lineSubtotalPaise)}</span>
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
            <span className="text-green-600"> applied</span>
          ) : (
            <span className="text-red-600">: {coupon.message}</span>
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
      <div className="flex items-end gap-3">
        <Field label="Coupon code" name="code" autoComplete="off" errors={fieldErrors.code} />
        <Button variant="secondary" disabled={pending}>
          Apply
        </Button>
      </div>
      {(failure || error) && <Alert>{failure || error?.message}</Alert>}
    </form>
  );
}
