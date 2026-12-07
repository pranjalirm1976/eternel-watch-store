import type { Metadata } from 'next';
import { ContactLine, Policy } from '@/components/store/policy/Policy';
import { STORE_NAME } from '@/config/store';

export const metadata: Metadata = { title: 'Contact us' };

export default function ContactPage() {
  return (
    <Policy title="Contact us">
      {(info) => {
        const b = info.business;
        return (
          <>
            <p>
              Questions about an order, a return or a watch? Write to us at{' '}
              <ContactLine info={info} />. We reply within 2 working days. Please include your order
              number if you have one.
            </p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
              <dt className="opacity-70">Business</dt>
              <dd>{b.legalName ?? STORE_NAME}</dd>
              {b.address && (
                <>
                  <dt className="opacity-70">Address</dt>
                  <dd className="whitespace-pre-line">{b.address}</dd>
                </>
              )}
              {b.email && (
                <>
                  <dt className="opacity-70">Email</dt>
                  <dd>{b.email}</dd>
                </>
              )}
              {b.phone && (
                <>
                  <dt className="opacity-70">Phone</dt>
                  <dd>{b.phone}</dd>
                </>
              )}
              {b.gstin && (
                <>
                  <dt className="opacity-70">GSTIN</dt>
                  <dd>{b.gstin}</dd>
                </>
              )}
            </dl>
          </>
        );
      }}
    </Policy>
  );
}
