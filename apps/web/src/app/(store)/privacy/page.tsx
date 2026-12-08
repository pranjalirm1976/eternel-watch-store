import type { Metadata } from 'next';
import { ContactLine, Part, Policy, seller } from '@/components/store/policy/Policy';
import { STORE_NAME } from '@/config/store';

export const metadata: Metadata = { title: 'Privacy policy' };

export default function PrivacyPage() {
  return (
    <Policy title="Privacy policy">
      {(info) => (
        <>
          <p>
            This policy explains what {seller(info, STORE_NAME)} (&quot;we&quot;) collects when you
            use this shop, why, and the choices you have.
          </p>
          <Part title="What we collect">
            <ul className="list-disc pl-5">
              <li>Your name, email address and password (stored only as a secure hash).</li>
              <li>
                If you sign in with Google: your name, email address and Google account ID. We never
                see your Google password.
              </li>
              <li>Delivery addresses and phone numbers you save.</li>
              <li>Your orders, returns, reviews, wishlist and cart.</li>
              <li>
                Technical details needed to keep the shop safe, such as your IP address and browser
                type when you log in.
              </li>
            </ul>
            <p>
              We do not see or store your card or UPI details: online payments are handled by
              Razorpay.
            </p>
          </Part>
          <Part title="Why we use it">
            <p>
              To take and deliver your orders, handle returns and refunds, send emails about your
              account and orders, prevent fraud, and keep records the law requires (such as GST
              invoices).
            </p>
          </Part>
          <Part title="Who we share it with">
            <p>Only the services that help us run the shop, and only what each one needs:</p>
            <ul className="list-disc pl-5">
              <li>Razorpay, to take online payments and send refunds.</li>
              <li>Shiprocket and its courier partners, to deliver and collect parcels.</li>
              <li>
                OpenStreetMap, if you open the map to fill in an address: it receives the point you
                choose and your IP address. We save only the address, not your location.
              </li>
              <li>Our email provider, to send order and account emails.</li>
              <li>Our hosting and database providers, which store the shop&apos;s data.</li>
            </ul>
            <p>We do not sell your information or share it for advertising.</p>
          </Part>
          <Part title="Cookies">
            <p>
              We use cookies only to keep you logged in and to protect forms from misuse. We do not
              use advertising or tracking cookies.
            </p>
          </Part>
          <Part title="How long we keep it">
            <p>
              Your account details are kept while you have an account. Order records are kept as
              long as tax law requires. Login sessions and email links are deleted soon after they
              expire.
            </p>
          </Part>
          <Part title="Your choices">
            <p>
              You can see and change your details in your account. To get a copy of your
              information, correct it or have your account deleted, or to raise a complaint about
              how we handle it, contact us at <ContactLine info={info} />. We reply within 2 working
              days.
            </p>
          </Part>
        </>
      )}
    </Policy>
  );
}
