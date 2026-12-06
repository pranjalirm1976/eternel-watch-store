# Launch checklist

Work through this in order. Each step says where to do it. Nothing here needs code changes.

## 1. Accounts you need

- **Supabase** (database), **Render** (API), **Vercel** (website), **Resend** (email),
  **Razorpay** (payments, KYC approved for live mode), **Shiprocket** (couriers, optional),
  **Cloudinary** (photo uploads, optional), and your **domain** (e.g. `yourstore.com`).

## 2. Domain

- Website at `www.yourstore.com` (Vercel), API at `api.yourstore.com` (Render). Both under one
  domain so login cookies work. Add the DNS records each service shows you.

## 3. Database (Supabase)

- Create the project in the Mumbai region. Turn on daily backups (Point-in-Time Recovery if
  your plan has it) and note how to restore one.
- Copy the two connection strings (see README → Deployment).

## 4. API (Render)

- New → Blueprint → this repo. Fill in every setting marked in `render.yaml`:
  - `DATABASE_URL`, `DIRECT_URL`, `CORS_ORIGINS=https://www.yourstore.com`,
    `APP_URL=https://www.yourstore.com`, `COOKIE_DOMAIN=.yourstore.com`
  - `RESEND_API_KEY`, `EMAIL_FROM` (a sender on your verified domain)
  - `INTERNAL_API_KEY`: a long random value (e.g. `openssl rand -hex 32`); the same value goes
    on Vercel
  - `STORE_LEGAL_NAME`, `STORE_ADDRESS`, `STORE_EMAIL`, `STORE_PHONE`, `STORE_GSTIN`
  - Razorpay, Shiprocket, `RETURN_*` and Cloudinary settings (see `apps/api/.env.example`)
- The API refuses to start in production if a required setting is missing or a web address
  is not `https://`; the Render log names the setting.
- Create the first admin once: Render → Shell → `npm run db:seed -w @shop/api` with
  `ADMIN_EMAIL` and `ADMIN_PASSWORD` set. Then remove `ADMIN_PASSWORD`.
- Open `https://api.yourstore.com/api/v1/health`: it should say `"status":"ok"`.

## 5. Website (Vercel)

- Import the repo, Root Directory `apps/web`. Settings:
  `NEXT_PUBLIC_API_URL=https://api.yourstore.com/api/v1`, `API_URL` (same),
  `NEXT_PUBLIC_SITE_URL=https://www.yourstore.com`, `INTERNAL_API_KEY` (same as Render).

## 6. Email (Resend)

- Verify your domain (SPF and DKIM records), then send yourself a password-reset email.

## 7. Payments (Razorpay)

- Razorpay checks that the website shows contact details and the shipping, returns and refunds,
  privacy and terms pages. They are in the footer; read them and have them checked
  (see step 10).
- Switch to **live** keys. Add the webhook `https://api.yourstore.com/api/v1/webhooks/razorpay`
  with the events in the README, and put its secret in `RAZORPAY_WEBHOOK_SECRET`.

## 8. Shipping (Shiprocket)

- Create the API user and pickup address, set the webhook to
  `https://api.yourstore.com/api/v1/webhooks/courier` with a token, and fill the
  `SHIPROCKET_*` and `RETURN_*` settings.

## 9. Test before announcing

1. Sign up with a real email; confirm it.
2. Place a Cash on Delivery order. Book it in Admin → order → Send the order. In Shiprocket,
   check the **amount to collect** equals the order total.
3. Place a small online order with a real card or UPI, then cancel it and see the refund.
4. Mark an order delivered, ask for a return from the customer side, and take it through to
   the refund.
5. Download the GST file from Admin → Sales and show it to your accountant.
6. Look up the shop in Google Search Console and submit `https://www.yourstore.com/sitemap.xml`.

## 10. Check with professionals

- **Policy pages**: written from how the shop works, but not legal advice. Have them reviewed,
  especially the return conditions (unused, unwashed, with tags) and the privacy policy under
  India's Digital Personal Data Protection Act.
- **GST**: confirm that no GST is charged on shipping and the COD fee, and how returns should
  appear in your GST filing (credit notes).

## After launch

- Render → the API → Logs, for errors. Each error reply carries a reference that matches a
  log line.
- Admin → Overview each day: orders to send, returns, refunds to transfer.
- Old login sessions, email links and webhook records are deleted automatically each day.
