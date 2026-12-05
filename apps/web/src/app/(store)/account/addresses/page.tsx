'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { addressSchema, type Address } from '@shop/shared';
import { Alert, Button, Field, Page } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import { formValues, useSubmit } from '@/lib/use-submit';

const fetchAddresses = () => api<Address[]>('/me/addresses').then((res) => res.data);

export default function AddressesPage() {
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  /** null = form closed, 'new' = adding, otherwise the address being edited */
  const [editing, setEditing] = useState<Address | 'new' | null>(null);
  const [problem, setProblem] = useState('');

  const showError = (err: Error) => setProblem(err.message);
  const reload = useCallback(() => fetchAddresses().then(setAddresses), []);

  useEffect(() => {
    fetchAddresses()
      .then(setAddresses)
      .catch((err: Error) => setProblem(err.message));
  }, []);

  function run(path: string, method: 'POST' | 'DELETE') {
    setProblem('');
    api(path, { method }).then(reload).catch(showError);
  }

  return (
    <Page title="My addresses">
      {problem && <Alert>{problem}</Alert>}
      {addresses === null && !problem && <p>Loading…</p>}
      {addresses?.length === 0 && <p className="text-sm opacity-70">No saved addresses yet.</p>}

      {addresses?.map((a) => (
        <article
          key={a.id}
          className="rounded-lg border border-black/10 p-4 text-sm dark:border-white/15"
        >
          <p className="font-medium">
            {a.fullName} {a.isDefault && <span className="opacity-60">(default)</span>}
          </p>
          <p>{[a.line1, a.line2, a.landmark].filter(Boolean).join(', ')}</p>
          <p>
            {a.city}, {a.state} {a.pincode}
          </p>
          <p>{a.phone}</p>
          <div className="mt-3 flex gap-2">
            <Button variant="secondary" onClick={() => setEditing(a)}>
              Edit
            </Button>
            {!a.isDefault && (
              <Button
                variant="secondary"
                onClick={() => run(`/me/addresses/${a.id}/default`, 'POST')}
              >
                Make default
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={() => {
                if (window.confirm('Delete this address?')) run(`/me/addresses/${a.id}`, 'DELETE');
              }}
            >
              Delete
            </Button>
          </div>
        </article>
      ))}

      {editing ? (
        <AddressForm
          key={editing === 'new' ? 'new' : editing.id}
          address={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload().catch(showError);
          }}
        />
      ) : (
        <Button onClick={() => setEditing('new')}>Add address</Button>
      )}
    </Page>
  );
}

const FIELDS = [
  ['fullName', 'Full name', 'name'],
  ['phone', 'Mobile number', 'tel'],
  ['line1', 'House no. and street', 'address-line1'],
  ['line2', 'Area (optional)', 'address-line2'],
  ['landmark', 'Landmark (optional)', 'off'],
  ['city', 'City', 'address-level2'],
  ['state', 'State', 'address-level1'],
  ['pincode', 'PIN code', 'postal-code'],
] as const;

function AddressForm({
  address,
  onSaved,
  onClose,
}: {
  address: Address | null;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { submit, pending, error, fieldErrors } = useSubmit(addressSchema);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = formValues(event.currentTarget);
    void submit({ ...values, isDefault: values.isDefault === 'on' }, async (body) => {
      await api(address ? `/me/addresses/${address.id}` : '/me/addresses', {
        method: address ? 'PATCH' : 'POST',
        body,
      });
      onSaved();
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-3 border-t border-black/10 pt-5 dark:border-white/15"
      noValidate
    >
      <h2 className="text-lg font-semibold">{address ? 'Edit address' : 'New address'}</h2>
      {FIELDS.map(([name, label, autoComplete]) => (
        <Field
          key={name}
          name={name}
          label={label}
          autoComplete={autoComplete}
          defaultValue={address?.[name] ?? ''}
          errors={fieldErrors[name]}
        />
      ))}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isDefault" defaultChecked={address?.isDefault} />
        Use as my default address
      </label>
      {error && <Alert>{error.message}</Alert>}
      <div className="flex gap-2">
        <Button disabled={pending}>Save address</Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
