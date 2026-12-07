import type { Metadata } from 'next';
import { formatPaise } from '@shop/shared';
import { ContactLine, Part, Policy } from '@/components/store/policy/Policy';

export const metadata: Metadata = { title: 'Returns, exchanges and refunds' };

export default function ReturnsPolicyPage() {
  return (
    <Policy title="Returns, exchanges and refunds">
      {(info) => (
        <>
          <Part title="Cancelling an order">
            <p>
              You can cancel an order from your order page until we start packing it. If you paid
              online, the full amount goes back to the card or UPI account you paid with, usually
              within 5 to 7 working days.
            </p>
          </Part>
          <Part title="Returns and exchanges">
            <p>
              Within {info.returnWindowDays} days of delivery you can ask, from your order page, to
              return a watch for a refund or to swap it for another case size of the same model. It
              must be unworn, with its protective film, box, papers and any spare links.
            </p>
            <p>
              We look at each request within 2 working days. Once it is approved, a courier collects
              the items from your delivery address, or we tell you where to send them. We check the
              items when they arrive.
            </p>
          </Part>
          <Part title="Refunds">
            <p>
              A refund gives back what you paid for the returned items, including their GST, less
              their share of any coupon discount. Shipping charges
              {info.codFeePaise > 0 &&
                ` and the Cash on Delivery fee (${formatPaise(info.codFeePaise)})`}{' '}
              are not refunded.
            </p>
            <p>
              If you paid online, the refund goes to the card or UPI account you paid with and
              usually arrives 5 to 7 working days after we receive the items. For Cash on Delivery
              orders we send the refund by bank or UPI transfer and email you the reference.
            </p>
          </Part>
          <Part title="Exchanges">
            <p>
              The replacement is held for you as soon as you ask, and sent once the returned items
              reach us. Exchanges have no extra charge.
            </p>
          </Part>
          <Part title="Questions">
            <p>
              Contact us at <ContactLine info={info} /> with your order number.
            </p>
          </Part>
        </>
      )}
    </Policy>
  );
}
