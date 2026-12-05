'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { resetPasswordSchema } from '@shop/shared';
import { useAuth } from '@/components/auth/AuthProvider';
import { Alert, Button, Field, Page } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import { formValues, useSubmit } from '@/lib/use-submit';

export default function ResetPasswordPage() {
  const token = useSearchParams().get('token') ?? '';
  const { setUser } = useAuth();
  const { submit, pending, error, fieldErrors } = useSubmit(resetPasswordSchema);
  const [done, setDone] = useState('');

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit({ ...formValues(event.currentTarget), token }, async (body) => {
      const { data } = await api<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body,
      });
      setUser(null);
      setDone(data.message);
    });
  }

  return (
    <Page title="Choose a new password">
      {done ? (
        <Alert tone="success">{done}</Alert>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <Field
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            errors={fieldErrors.password}
          />
          {(error || fieldErrors.token) && (
            <Alert>
              {error?.message ?? 'This link is incomplete. Open it from your email again.'}
            </Alert>
          )}
          <Button disabled={pending}>{pending ? 'Saving…' : 'Save password'}</Button>
        </form>
      )}
      <Link href="/login" className="text-sm underline underline-offset-4">
        Go to log in
      </Link>
    </Page>
  );
}
