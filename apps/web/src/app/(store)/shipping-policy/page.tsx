import type { Metadata } from 'next';
import { formatPaise } from '@shop/shared';
import { ContactLine, Part, Policy } from '@/components/store/policy/Policy';

export const metadata: Metadata = { title: 'Shipping policy' };

export default function ShippingPolicyPage() {
  return (
    <Policy title="Shipping policy">
      {(info) => (
        <>
          <Part title="Where we deliver">
            <p>We deliver to addresses across India through our courier partners.</p>
          </Part>
          <Part title="Charges">
            <p>
              Shipping is {formatPaise(info.shippingFeePaise)} per order, and free when the items
              come to {formatPaise(info.freeShippingAbovePaise)} or more (after any discount, before
              GST).{' '}
              {!info.demo &&
                `Cash on Delivery orders have an extra fee of ${formatPaise(info.codFeePaise)} and are available up to ${formatPaise(info.codMaxPaise)}. `}
              You see every charge before you place the order.
            </p>
          </Part>
          <Part title="When it arrives">
            <p>
              We pack orders on working days. When your order leaves us you get an email with the
              courier&apos;s name and tracking number, and you can follow it from your order page.
              Delivery time depends on your pincode and the courier.
            </p>
          </Part>
          {!info.demo && (
            <Part title="Cash on Delivery">
              <p>
                Please keep the exact amount ready; the courier may not carry change. The amount to
                pay is in your order email and on your order page.
              </p>
            </Part>
          )}
          <Part title="Problems">
            <p>
              If your parcel is late, damaged or arrives open, contact us at{' '}
              <ContactLine info={info} /> with your order number and, if you can, a photo.
            </p>
          </Part>
        </>
      )}
    </Policy>
  );
}
