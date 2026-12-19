# ÉTERNEL watch store

**A full-stack watch store with a 3D product story: storefront, admin panel and REST API.**

A portfolio demo by [Pranjali More](https://github.com/pranjalirm1976): sample watches, invented prices, no real payments. The 3D watch on its own is live at [eternel-luxury-watch-eternel-web.vercel.app](https://eternel-luxury-watch-eternel-web.vercel.app); its model is built from Python scripts in Blender in the [eternel-luxury-watch](https://github.com/pranjalirm1976/eternel-luxury-watch) repo.

## Features

- **3D scroll story:** the homepage watch comes apart and goes back together as you scroll, and a 19-part inspector shows each piece. Falls back to a picture without WebGL 2.
- **Shop:** search, filters built from watch specifications, reviews with approval, wishlist, cart that merges on login, coupons.
- **Checkout:** server-side pricing with GST, Cash on Delivery, Razorpay test mode, stock held for 30 minutes on unpaid online orders, Google sign-in, delivery address from a map.
- **After the sale:** Shiprocket courier booking or manual tracking, cancellations with refunds, returns and size exchanges within 7 days.
- **Admin panel:** catalog with variants and stock history, orders, returns, coupons, customers, sales analytics, CSV exports for GST, and an activity log of every admin change.
- **Security:** httpOnly access and refresh cookies, CSRF header on every change, email code as a second step for admins, rate limits, Content-Security-Policy.

## Architecture

```mermaid
flowchart LR
  Browser["Browser"] --> Web["apps/web<br/>Next.js storefront + /admin<br/>React Three Fiber, GSAP"]
  Web --> API["apps/api<br/>Express REST API /api/v1"]
  API --> DB[("PostgreSQL<br/>Prisma")]
  API --> Razorpay["Razorpay"]
  API --> Shiprocket["Shiprocket"]
  API --> Mail["Resend email"]
  API --> Cloudinary["Cloudinary photos"]
  Shared["packages/shared<br/>Zod schemas"] -.-> Web
  Shared -.-> API
```

Only the API talks to the database. Both apps share request and response shapes through `packages/shared`.

## Tech stack

| Area           | Tools                                                                              |
| -------------- | ---------------------------------------------------------------------------------- |
| Frontend       | Next.js, React, React Three Fiber, Three.js, GSAP, Framer Motion, Lenis, Leaflet   |
| Backend        | Node.js, Express, Zod, JWT (jose), bcrypt, Helmet, rate limiting, Pino logging     |
| Data           | PostgreSQL, Prisma migrations and CHECK constraints, money stored as integer paise |
| Testing and CI | Vitest tests, browser checks for the 3D pages, GitHub Actions                      |
| Deployment     | Render for the API, Vercel for the web app, Supabase for the database              |

## Repository layout

```
apps/web        Next.js: storefront at /, admin panel at /admin
apps/api        Express API at /api/v1 (the ONLY thing that talks to the database)
packages/shared Zod schemas, types and constants used by both apps
```

## First-time setup

Prerequisites: **Node 22+**, **Docker Desktop** (running).

```bash
npm install                                    # installs everything + generates the Prisma client
npm run db:up                                  # starts PostgreSQL in Docker (port 5434)
cp apps/api/.env.example apps/api/.env         # then set JWT_ACCESS_SECRET and ADMIN_PASSWORD
cp apps/web/.env.example apps/web/.env.local
npm run db:migrate                             # creates all tables
npm run db:seed                                # creates the admin from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev                                    # API on :4000, web on :3000
```

Open http://localhost:3000. The 3D watch loads, then the shop follows below it. If the shop is empty,
check http://localhost:4000/api/v1/health/ready.

## Everyday commands

| Command                            | What it does                                              |
| ---------------------------------- | --------------------------------------------------------- |
| `npm run dev`                      | Run API + web with auto-reload                            |
| `npm test`                         | Run all tests                                             |
| `npm run typecheck`                | TypeScript checks in every package                        |
| `npm run lint`                     | ESLint                                                    |
| `npm run format`                   | Auto-format with Prettier                                 |
| `npm run db:migrate`               | After editing `schema.prisma`: create + apply a migration |
| `npm run db:studio`                | Browse the database in your browser                       |
| `npm run db:down`                  | Stop the Docker database (data is kept)                   |
| `npm run db:clear-samples`         | Remove the sample watches and their photos                |
| `npm run verify:shop -w @shop/web` | Browser checks, see "The 3D watch"                        |

## Sample watches and demo mode

- `npm run db:seed` adds 9 sample watches in 4 categories: the 3D flagship and 8 with real photos. Sources, licences and
  what is invented: [docs/SAMPLE_PHOTOS.md](docs/SAMPLE_PHOTOS.md). Running it again never
  overwrites edits made in Admin. `npm run db:clear-samples` removes them.
- Admin → Categories → "Show on homepage" picks the homepage sections, in sort order.
- **`DEMO_MODE=true`** (in `apps/api/.env`) makes this a demo store: a "Demo Store" notice on every
  storefront page, and orders of any value (up to ₹2 crore) placed with no payment and no Cash on
  Delivery fee. Everything else is the real checkout: server-side prices, GST, stock and order
  emails. With it on, the API refuses to start with a live Razorpay key or a Shiprocket account.
- To sell for real: clear the samples, start from an empty database (demo orders look like unpaid
  Cash on Delivery orders) and set `DEMO_MODE=false`.

## Design

Colours, fonts and rules for every page: [apps/web/DESIGN.md](apps/web/DESIGN.md).

## The 3D watch

- `/` opens with the scroll story (the watch comes apart and goes back together), then the shop.
  `/viewer` is the 19-part inspector. The product page of `FLAGSHIP_SLUG`
  (`apps/web/src/config/store.ts`) shows the model instead of photos.
- The code comes from the `main` branch of the ÉTERNEL 3D site. Text: `src/content/story.ts`.
  Movement: `src/lib/explode-choreography.ts`. Model: `public/models/eternel-chronograph-x.glb`.
- Frames are drawn only while something moves and the watch is on screen. Without WebGL 2, with
  data saving on, or if the model fails to load, a picture is shown and the page works as usual.
- Browser checks use your installed Chrome, with the API and web app running and the samples
  seeded: `npm run verify:story`, `verify:viewer` and `verify:shop`, each with `-w @shop/web`.

## Accounts and security

- Login uses two httpOnly cookies: a 15-minute access token and a 30-day rotating refresh token.
- Every POST/PATCH/DELETE needs the `X-CSRF-Token` header (the web app's `api()` adds it).
- Signup only sends a link; the password is chosen when the link is opened, so nobody can plant
  one on an address they don't own.
- Admin logins need a second step: a 6-digit code by email (10 minutes, 5 guesses).
- Rate limits: everything per visitor, with stricter ones on login, sign-up, emailed links, session
  renewal, coupons, checkout and orders. Keys, cookies and passwords are left out of the logs.
- Pages carry a Content-Security-Policy (`apps/web/src/lib/csp.ts`). A new outside script, image
  host or API has to be added there.
- Admins are created only by `npm run db:seed`. Every `/api/v1/admin` route requires the role.
- Without `RESEND_API_KEY`, emails and their links are printed in the API terminal.
- Tests use the `shop_test` database, so run `npm run db:up` before `npm test`.

## Project status

Phases: 1 Foundation ✅ · 2 Auth and accounts ✅ · 3 Catalog and admin CRUD ✅ · 4 Search, reviews,
wishlist ✅ · 5 Cart and coupons ✅ · 6 Payments and orders ✅ · 7 Shipping and returns ✅ · 8 Admin
operations and analytics ✅ · 9 Hardening and launch ✅ (see `docs/LAUNCH.md`).

Decisions: GST added at checkout, Cash on Delivery supported, login required to check out,
watches have dial colour and case size variants, API on Render. Each phase starts only after approval.

## Catalog

- Admin panel → create a **category**, then a **product** (saved as a draft), add at least one
  **variant** (price and stock), then set its status to **active**.
- Prices are typed in rupees without GST. Stock changes only through the **Stock** button, and
  every change is kept in a history.
- Each product has optional watch **specifications**: movement, case, strap, crystal, water
  resistance and warranty. The case size ("40 mm") is the variant's size, so one watch can come in
  several. The choices for movement, case and strap are lists in
  `packages/shared/src/constants/index.ts`; the shop's filters are built from the watches being shown.
- New products start at 18% GST, the rate for watches (HSN 9102, or 9101 for precious metal
  cases). Confirm it with your accountant before selling.
- Photos: paste an `https://` image link, or set the three `CLOUDINARY_*` variables in
  `apps/api/.env` to upload files.

## Search, reviews and wishlist

- Search looks for every word in the title, brand, description, category name,
  SKU, movement, case and strap.
- A customer's review (one per product) is hidden until approved in Admin → **Reviews**.
  Editing it sends it back for approval. "Verified purchase" is shown for buyers with a delivered order.

## Cart and coupons

- Visitors keep their cart in the browser; it merges into their account when they log in.
- The server prices every cart from the database. GST is calculated after the discount, with a
  coupon shared across items in proportion to price (`apps/api/src/lib/pricing.ts`).
- Create coupons in Admin → **Coupons**. Each order counts one use; cancelling gives it back.

## Orders and payments

- Checkout needs a login and a saved address. Charges: ₹49 shipping, free once the goods (after
  discount, before GST) reach ₹999, plus ₹30 for Cash on Delivery. Change them with
  `SHIPPING_FEE_PAISE`, `FREE_SHIPPING_ABOVE_PAISE` and `COD_FEE_PAISE`. Cash on
  Delivery stops at ₹50,000 (`COD_MAX_ORDER_PAISE`), except in demo mode. No extra GST is added
  on these fees; confirm that with your accountant.
- Cash on Delivery works with no setup. For online payment put Razorpay **test mode** keys in
  `apps/api/.env` (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`) and restart the API.
- Webhook (once the API has a public address): in Razorpay add
  `https://<your-api>/api/v1/webhooks/razorpay` with the events `payment.captured`,
  `payment.failed`, `order.paid`, `refund.processed` and `refund.failed`, and put the same
  secret in `RAZORPAY_WEBHOOK_SECRET`.
- An unpaid online order holds its stock for 30 minutes, then expires. Razorpay is asked first,
  so an order that was in fact paid is confirmed instead.
- Cancelling a paid order refunds it. A refund that fails can be retried in Admin → **Orders**.
- Customers can cancel until packing starts; admins until the order is shipped.

## Shipping and returns

- Admin → order → **Send the order**: book the courier through Shiprocket (label and tracking
  arrive by themselves), or type the courier and tracking number by hand. Without the
  `SHIPROCKET_*` settings only the hand-typed way is offered.
- Shiprocket webhook (once the API has a public address): Settings → API → Webhooks, URL
  `https://<your-api>/api/v1/webhooks/courier` and the token in `SHIPROCKET_WEBHOOK_TOKEN`.
- Cash on Delivery bookings ask the courier to collect the order total. Check the first real
  COD shipment in the Shiprocket panel shows the right amount to collect.
- Customers can ask for a refund or another case size within 7 days of delivery, from their order
  page; one request per order at a time. Requests are listed in Admin → **Returns**.
- A refund gives back the items and their GST, less their share of any coupon. Shipping and the
  Cash on Delivery fee are kept. Online payments are refunded through Razorpay when the items
  arrive; for Cash on Delivery the admin sends a bank or UPI transfer and records its reference.
- An exchange is the same watch and dial at the same price in another case size. It is held from
  stock as soon as it is asked for, and sent once the old one is back.
- Return pickups through Shiprocket need the `RETURN_*` address settings; otherwise the admin
  arranges the courier, or the customer sends the parcel.

## Admin operations

- **Overview** lists what needs doing: orders to send, open returns, refunds to transfer or
  retry, reviews to approve and watches running low (at or below their low-stock alert).
- **Sales** shows net sales (after return refunds), orders, average order, new customers and
  the return rate for any period, compared with the period before, plus sales per day, best
  sellers, categories and payment methods. Days are India days. Cancelled and unpaid orders
  are left out.
- Downloads for the chosen period: every order (CSV) and GST per item (CSV) with the taxable
  value, GST rate and customer state, for your accountant. Shipping and the COD fee have a row
  of their own with no GST; confirm that treatment with your accountant.
- **Customers**: search, orders and spend per customer, and blocking. A blocked customer is
  logged out at once and cannot log in. Admins cannot be blocked here.
- **Activity** lists every change made in the admin panel: who, what and when.

## Money, tax and data rules

- Money is stored as **integer paise** (₹499.00 → `49900`).
- Prices are stored **without GST**. GST (`Product.gstRate`) is added at checkout.
- The client never sends prices; the API always recalculates from the database.
- PostgreSQL CHECK constraints (migration `add_check_constraints`) block impossible data,
  e.g. negative stock.

## Deployment

**A live link for the demo, without a domain: [docs/DEPLOY_DEMO.md](docs/DEPLOY_DEMO.md).** For a real
shop on its own domain:

- **API → Render**: New → Blueprint → this repo (uses `render.yaml`). Set `DATABASE_URL`,
  `DIRECT_URL` and `CORS_ORIGINS` in the dashboard.
- **Web → Vercel**: import the repo, set **Root Directory = `apps/web`**, set
  `NEXT_PUBLIC_API_URL`, `API_URL`, `NEXT_PUBLIC_SITE_URL` and `INTERNAL_API_KEY` (the same
  value as on the API).
- Step-by-step launch checklist, including payments, shipping and test orders:
  `docs/LAUNCH.md`.
- **Database → Supabase**: Project → Connect. Use the _Transaction pooler_ string (port 6543)
  for `DATABASE_URL` and the _Session pooler_ string (port 5432) for `DIRECT_URL`.
- Production uses custom domains on one site (`www.yourstore.com` + `api.yourstore.com`) so
  login cookies are first-party.

## Known issues

- `npm audit` reports a high-severity advisory in `effect`, used only by the Prisma **CLI**
  (dev/build time, never in the running API, never given untrusted input). npm overrides
  currently fail to install the patched version; re-check when Prisma releases an update.
- Pages for a missing product answer with status 200 (Next.js streams pages), but carry a
  `noindex` tag, so search engines do not list them.
