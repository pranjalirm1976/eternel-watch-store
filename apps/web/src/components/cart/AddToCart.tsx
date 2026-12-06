'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Alert, Button } from '@/components/ui/form';
import { useBagDrawer } from '@/components/store/bag/BagDrawer';
import { useCart } from './CartProvider';

export function AddToCart({ variantId, inStock }: { variantId: string; inStock: boolean }) {
  const { cart, add } = useCart();
  const drawer = useBagDrawer();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  function onClick() {
    setBusy(true);
    setResult(null);
    add(variantId, 1)
      .then(
        () => {
          // On the shop pages the cart drawer opens to show it; elsewhere a message and link.
          if (drawer) drawer.show();
          else setResult({ ok: true, text: 'Added to your cart' });
        },
        (err: Error) => setResult({ ok: false, text: err.message }),
      )
      .finally(() => setBusy(false));
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button disabled={!inStock || busy || cart === null} onClick={onClick}>
        {inStock ? 'Add to cart' : 'Sold out'}
      </Button>
      {result && <Alert tone={result.ok ? 'success' : 'error'}>{result.text}</Alert>}
      {result?.ok && (
        <Link href="/cart" className="text-sm underline underline-offset-4">
          View cart
        </Link>
      )}
    </div>
  );
}
