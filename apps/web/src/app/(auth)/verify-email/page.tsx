'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { verifyEmailSchema } from '@shop/shared';
import { Alert, Button, Field, Page } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import { formValues, useSubmit } from '@/lib/use-submit';

// A form, not automatic: some email scanners open links and would use up the token. Asking for
// the password here means only the owner of the mailbox decides it.
export default function VerifyEmailPage() {
  const token = useSearchParams().get('token') ?? '';
  const { submit, pending, error, fieldErrors } = useSubmit(verifyEmailSchema);
  const [done, setDone] = useState('');

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit({ ...formValues(event.currentTarget), token }, async (body) => {
      const { data } = await api<{ message: string }>('/auth/verify-email', {
        method: 'POST',
        body,
      });
      setDone(data.message);
    });
  }

  return (
    <Page title="Verify your email">
      {done ? (
        <Alert tone="success">{done}</Alert>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <p className="text-sm">
            Choose the password for your account. It can be the one you signed up with.
          </p>
          <Field
            label="Password (8+ characters, with a letter and a number)"
            name="password"
            type="password"
            autoComplete="new-password"
            errors={fieldErrors.password}
          />
          <Button disabled={pending}>{pending ? 'Verifying…' : 'Verify my email'}</Button>
        </form>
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
