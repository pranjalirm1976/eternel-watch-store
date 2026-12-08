'use client';

import { useRef, type FormEvent } from 'react';
import { addressSchema, type Address } from '@shop/shared';
import { Alert, Button, Field } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import type { FoundAddress } from '@/lib/reverse-geocode';
import { formValues, useSubmit } from '@/lib/use-submit';
import { LocationPicker } from './LocationPicker';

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

/** Adds or changes a saved address. Used in the account and at checkout. */
export function AddressForm({
  address,
  onSaved,
  onClose,
}: {
  address: Address | null;
  onSaved: (address: Address) => void;
  /** Leave out when there is nothing to go back to. */
  onClose?: () => void;
}) {
  const { submit, pending, error, fieldErrors } = useSubmit(addressSchema);
  const form = useRef<HTMLFormElement>(null);

  /** Replaces the place, also with blanks, so no half of an older address stays behind. */
  function fill(found: FoundAddress) {
    for (const [name, value] of Object.entries({ ...found, landmark: '' })) {
      const input = form.current?.elements.namedItem(name);
      if (input instanceof HTMLInputElement) input.value = value;
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = formValues(event.currentTarget);
    void submit({ ...values, isDefault: values.isDefault === 'on' }, async (body) => {
      const { data } = await api<Address>(
        address ? `/me/addresses/${address.id}` : '/me/addresses',
        {
          method: address ? 'PATCH' : 'POST',
          body,
        },
      );
      onSaved(data);
    });
  }

  return (
    <form
      ref={form}
      onSubmit={onSubmit}
      className="flex flex-col gap-4 border-t border-line pt-8"
      noValidate
    >
      <h2>{address ? 'Edit address' : 'New address'}</h2>
      <LocationPicker onFound={fill} />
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
        {onClose && (
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
