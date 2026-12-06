import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactLine, Part, Policy, seller } from '@/components/store/policy/Policy';
import { STORE_NAME } from '@/config/store';

export const metadata: Metadata = { title: 'Terms and conditions' };

export default function TermsPage() {
  return (
    <Policy title="Terms and conditions">
      {(info) => (
        <>
          <p>
            This shop is run by {seller(info, STORE_NAME)}. By using it or placing an order you
            agree to these terms.
          </p>
          <Part title="Your account">
            <p>
              Keep your password private. You are responsible for orders placed from your account.
              We may suspend accounts used for fraud or abuse.
            </p>
          </Part>
          <Part title="Prices and payment">
            <p>
              Prices are in Indian rupees. GST is added at checkout, and shipping and any Cash on
              Delivery fee are shown before you order. We may correct a price that is clearly wrong;
              if that affects your order we will tell you and you can cancel it.
            </p>
          </Part>
          <Part title="Orders">
            <p>
              An order is confirmed when you receive our confirmation email. Stock is limited; if we
              cannot supply an item after all, we will cancel it and refund you in full.
            </p>
          </Part>
          <Part title="Delivery, returns and refunds">
            <p>
              See our{' '}
              <Link href="/shipping-policy" className="underline underline-offset-4">
                shipping policy
              </Link>{' '}
              and{' '}
              <Link href="/returns-policy" className="underline underline-offset-4">
                returns, exchanges and refunds
              </Link>
              .
            </p>
          </Part>
          <Part title="Reviews">
            <p>
              Reviews must be honest and about the product. We check them before they appear and may
              remove ones that are offensive, off-topic or misleading.
            </p>
          </Part>
          <Part title="Law">
            <p>These terms are governed by the laws of India.</p>
          </Part>
          <Part title="Contact">
            <p>
              Questions about these terms: <ContactLine info={info} />.
            </p>
          </Part>
        </>
      )}
    </Policy>
  );
}
