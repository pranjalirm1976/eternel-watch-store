'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { emailOnlySchema } from '@shop/shared';
import { Alert, Button, Field, Page } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import { formValues, useSubmit } from '@/lib/use-submit';

export default function ForgotPasswordPage() {
  const { submit, pending, error, fieldErrors } = useSubmit(emailOnlySchema);
  const [done, setDone] = useState('');

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(formValues(event.currentTarget), async (body) => {
      const { data } = await api<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body,
      });
      setDone(data.message);
    });
  }

  return (
    <Page title="Forgot password">
      {done ? (
        <Alert tone="success">{done}</Alert>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            errors={fieldErrors.email}
          />
          {error && <Alert>{error.message}</Alert>}
          <Button disabled={pending}>{pending ? 'Sending…' : 'Send reset link'}</Button>
        </form>
      )}
      <Link href="/login" className="text-sm underline underline-offset-4">
        Back to log in
      </Link>
    </Page>
  );
}
