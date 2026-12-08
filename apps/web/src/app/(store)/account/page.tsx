'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { changePasswordSchema, updateProfileSchema, type PublicUser } from '@shop/shared';
import { useAuth } from '@/components/auth/AuthProvider';
import { Alert, Button, Field, Page } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import { formValues, useSubmit } from '@/lib/use-submit';

export default function AccountPage() {
  const { user } = useAuth();
  if (!user) return <Page title="My account">Loading…</Page>;
  return (
    <Page title="My account">
      <ProfileForm user={user} />
      <PasswordForm />
    </Page>
  );
}

function ProfileForm({ user }: { user: PublicUser }) {
  const { setUser } = useAuth();
  const { submit, pending, error, fieldErrors } = useSubmit(updateProfileSchema);
  const [saved, setSaved] = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    void submit(formValues(event.currentTarget), async (body) => {
      const { data } = await api<PublicUser>('/me', { method: 'PATCH', body });
      setUser(data);
      setSaved(true);
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <p className="text-sm text-mist">{user.email}</p>
      <Field label="Name" name="name" defaultValue={user.name} errors={fieldErrors.name} />
      <Field
        label="Mobile number"
        name="phone"
        type="tel"
        defaultValue={user.phone ?? ''}
        errors={fieldErrors.phone}
      />
      {error && <Alert>{error.message}</Alert>}
      {saved && <Alert tone="success">Profile saved</Alert>}
      <Button disabled={pending}>Save profile</Button>
    </form>
  );
}

function PasswordForm() {
  const { submit, pending, error, fieldErrors } = useSubmit(changePasswordSchema);
  const [saved, setSaved] = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaved(false);
    void submit(formValues(form), async (body) => {
      await api('/me/password', { method: 'PATCH', body });
      form.reset();
      setSaved(true);
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 border-t border-line pt-8" noValidate>
      <h2>Change password</h2>
      <p className="text-sm text-mist">
        Joined with Google and never set a password?{' '}
        <Link href="/forgot-password" className="underline underline-offset-4">
          Get a link by email
        </Link>{' '}
        to choose one.
      </p>
      <Field
        label="Current password"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        errors={fieldErrors.currentPassword}
      />
      <Field
        label="New password"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        errors={fieldErrors.newPassword}
      />
      {error && <Alert>{error.message}</Alert>}
      {saved && <Alert tone="success">Password changed. Other devices were logged out.</Alert>}
      <Button disabled={pending}>Change password</Button>
    </form>
  );
}
