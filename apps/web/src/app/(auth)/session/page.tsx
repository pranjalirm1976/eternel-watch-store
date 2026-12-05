'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Page } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import { safeNext } from '@/lib/safe-next';

const BOUNCE_KEY = 'session-bounce';

/**
 * Landing spot when a protected page found no valid access token. Tries to refresh the
 * session, then returns to the page, or sends the visitor to log in.
 */
export default function SessionPage() {
  const next = safeNext(useSearchParams().get('next'));
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    api('/auth/me')
      .then(() => {
        // Guards against an endless loop if the server can't see the cookies (misconfiguration).
        const last = Number(sessionStorage.getItem(BOUNCE_KEY) ?? 0);
        if (Date.now() - last < 5000) return setStuck(true);
        sessionStorage.setItem(BOUNCE_KEY, String(Date.now()));
        window.location.replace(next);
      })
      .catch(() => window.location.replace(`/login?next=${encodeURIComponent(next)}`));
  }, [next]);

  return (
    <Page title={stuck ? 'Could not restore your session' : 'Checking your session…'}>
      {stuck && (
        <Link href="/login" className="text-sm underline underline-offset-4">
          Log in again
        </Link>
      )}
    </Page>
  );
}
