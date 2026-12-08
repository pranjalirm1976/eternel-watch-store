'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { loginSchema, type PublicUser } from '@shop/shared';
import { useAuth } from '@/components/auth/AuthProvider';
import { GOOGLE_PROBLEMS, GoogleSignIn } from '@/components/auth/GoogleSignIn';
import { Alert, Button, Field, Page } from '@/components/ui/form';
import { ApiError, api } from '@/lib/api-client';
import { safeNext } from '@/lib/safe-next';
import { formValues, useSubmit } from '@/lib/use-submit';

export default function LoginPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { setUser } = useAuth();
  const { submit, pending, error, fieldErrors } = useSubmit(loginSchema);
  const [email, setEmail] = useState('');
  const [resent, setResent] = useState('');
  const googleProblem = GOOGLE_PROBLEMS.get(params.get('google') ?? '');
  /** Admins get a second step: the code we email them. */
  const [needsCode, setNeedsCode] = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResent('');
    void submit(formValues(event.currentTarget), async (values) => {
      const { data } = await api<PublicUser>('/auth/login', {
        method: 'POST',
        body: values,
      }).catch((err: unknown) => {
        if (err instanceof ApiError && err.code === 'LOGIN_CODE_REQUIRED') setNeedsCode(true);
        throw err;
      });
      setUser(data);
      router.replace(safeNext(params.get('next'), data.role === 'ADMIN' ? '/admin' : '/account'));
      router.refresh();
    });
  }

  async function resend() {
    const res = await api<{ message: string }>('/auth/resend-verification', {
      method: 'POST',
      body: { email },
    }).catch((err: Error) => ({ data: { message: err.message } }));
    setResent(res.data.message);
  }

  return (
    <Page title="Log in">
      {googleProblem && !error && <Alert>{googleProblem}</Alert>}
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          errors={fieldErrors.email}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          errors={fieldErrors.password}
        />
        {needsCode && (
          <Field
            label="6-digit code from your email"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            errors={fieldErrors.code}
          />
        )}
        {error && (
          <Alert tone={error.code === 'LOGIN_CODE_REQUIRED' ? 'success' : 'error'}>
            {error.message}
          </Alert>
        )}
        {error?.code === 'EMAIL_NOT_VERIFIED' && (
          <Button type="button" variant="secondary" onClick={() => void resend()}>
            Resend verification email
          </Button>
        )}
        {resent && <Alert tone="success">{resent}</Alert>}
        <Button disabled={pending}>{pending ? 'Logging in…' : 'Log in'}</Button>
        {needsCode && (
          <Button type="button" variant="secondary" onClick={() => setNeedsCode(false)}>
            Start again to get a new code
          </Button>
        )}
      </form>
      <GoogleSignIn next={params.get('next')} />
      <p className="flex justify-between text-sm underline underline-offset-4">
        <Link href="/forgot-password">Forgot password?</Link>
        <Link href="/signup">Create an account</Link>
      </p>
    </Page>
  );
}
