'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Address } from '@shop/shared';
import { AddressForm } from '@/components/address/AddressForm';
import { Alert, Button, Page } from '@/components/ui/form';
import { api } from '@/lib/api-client';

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
      {addresses?.length === 0 && <p className="text-sm text-mist">No saved addresses yet.</p>}

      {addresses?.map((a) => (
        <article
          key={a.id}
          className="border border-line bg-ink-raised p-5 leading-relaxed text-sm"
        >
          <p className="font-medium">
            {a.fullName} {a.isDefault && <span className="text-mist">(default)</span>}
          </p>
          <p>{[a.line1, a.line2, a.landmark].filter(Boolean).join(', ')}</p>
          <p>
            {a.city}, {a.state} {a.pincode}
          </p>
          <p>{a.phone}</p>
          <div className="mt-4 flex flex-wrap gap-2">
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
