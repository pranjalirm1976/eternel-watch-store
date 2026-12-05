'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { verifyEmailSchema } from '@shop/shared';
import { Alert, Button, Page } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import { useSubmit } from '@/lib/use-submit';

// A button, not automatic: some email scanners open links and would use up the token.
export default function VerifyEmailPage() {
  const token = useSearchParams().get('token') ?? '';
  const { submit, pending, error, fieldErrors } = useSubmit(verifyEmailSchema);
  const [done, setDone] = useState('');

  const verify = () =>
    submit({ token }, async (body) => {
      const { data } = await api<{ message: string }>('/auth/verify-email', {
        method: 'POST',
        body,
      });
      setDone(data.message);
    });

  return (
    <Page title="Verify your email">
      {done ? (
        <Alert tone="success">{done}</Alert>
      ) : (
        <Button disabled={pending} onClick={() => void verify()}>
          {pending ? 'Verifying…' : 'Verify my email'}
        </Button>
      )}
      {(error || fieldErrors.token) && (
        <Alert>{error?.message ?? 'This link is incomplete. Open it from your email again.'}</Alert>
      )}
      <Link href="/login" className="text-sm underline underline-offset-4">
        Go to log in
      </Link>
    </Page>
  );
}
