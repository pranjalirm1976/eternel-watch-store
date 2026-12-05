'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Alert, Button } from '@/components/ui/form';
import { api } from '@/lib/api-client';

export function WishlistButton({ productId, slug }: { productId: string; slug: string }) {
  const { user } = useAuth();
  const [saved, setSaved] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    if (!user) return;
    api<string[]>('/me/wishlist/ids').then(
      (res) => setSaved(res.data.includes(productId)),
      (err: Error) => setProblem(err.message),
    );
  }, [user, productId]);

  if (user === null) {
    return (
      <Link href={`/login?next=/products/${slug}`} className="text-sm underline underline-offset-4">
        Log in to save to your wishlist
      </Link>
    );
  }

  function toggle() {
    setBusy(true);
    setProblem('');
    api(`/me/wishlist/${productId}`, { method: saved ? 'DELETE' : 'POST' })
      .then(
        () => setSaved(!saved),
        (err: Error) => setProblem(err.message),
      )
      .finally(() => setBusy(false));
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button variant="secondary" disabled={saved === null || busy} onClick={toggle}>
        {saved ? '♥ Saved (click to remove)' : '♡ Add to wishlist'}
      </Button>
      {problem && <Alert>{problem}</Alert>}
    </div>
  );
}
