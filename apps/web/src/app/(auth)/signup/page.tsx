'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { signupSchema } from '@shop/shared';
import { GoogleSignIn } from '@/components/auth/GoogleSignIn';
import { Alert, Button, Field, Page } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import { formValues, useSubmit } from '@/lib/use-submit';

export default function SignupPage() {
  const { submit, pending, error, fieldErrors } = useSubmit(signupSchema);
  const [done, setDone] = useState('');
  const [email, setEmail] = useState('');
  const [resent, setResent] = useState('');
  const [resending, setResending] = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(formValues(event.currentTarget), async (values) => {
      const { data } = await api<{ message: string }>('/auth/signup', {
        method: 'POST',
        body: values,
      });
      setEmail(values.email);
      setDone(data.message);
    });
  }

  async function resend() {
    setResending(true);
    setResent('');
    const res = await api<{ message: string }>('/auth/resend-verification', {
      method: 'POST',
      body: { email },
    }).catch((err: Error) => ({ data: { message: err.message } }));
    setResent(res.data.message);
    setResending(false);
  }

  if (done) {
    return (
      <Page title="Check your email">
        <Alert tone="success">{done}</Alert>
        <Button
          type="button"
          variant="secondary"
          disabled={resending}
          onClick={() => void resend()}
        >
          {resending ? 'Sending…' : 'Resend verification email'}
        </Button>
        {resent && <Alert tone="success">{resent}</Alert>}
        <Link href="/login" className="text-sm underline underline-offset-4">
          Back to log in
        </Link>
      </Page>
    );
  }

  return (
    <Page title="Create an account">
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="Name" name="name" autoComplete="name" errors={fieldErrors.name} />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          errors={fieldErrors.email}
        />
        <Field
          label="Password (8+ characters, with a letter and a number)"
          name="password"
          type="password"
          autoComplete="new-password"
          errors={fieldErrors.password}
        />
        {error && <Alert>{error.message}</Alert>}
        <Button disabled={pending}>{pending ? 'Creating…' : 'Sign up'}</Button>
      </form>
      <GoogleSignIn />
      <Link href="/login" className="text-sm underline underline-offset-4">
        Already have an account? Log in
      </Link>
    </Page>
  );
}
