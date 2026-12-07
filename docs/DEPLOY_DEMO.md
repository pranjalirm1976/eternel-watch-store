# Share the demo with a live link

For the portfolio demo, on the hosts' own addresses, without buying a domain. To sell for real, follow
[LAUNCH.md](LAUNCH.md) instead.

```
visitor → https://YOUR-SITE.vercel.app (Next.js) → https://YOUR-API.onrender.com (Express) → Supabase
```

The browser talks only to the Vercel address, and the website passes `/api/v1` calls on to the API.
Browsers do not share login cookies between `vercel.app` and `onrender.com`, so calling the API
directly would break logging in.

## 1. Code

Push this repository to GitHub (a private one is fine). `.env` files are not included, and must not be.

## 2. Database (Supabase)

Create a project. From **Connect**, copy the _Transaction pooler_ string (port 6543) and the _Session
pooler_ string (port 5432). In a new PowerShell window in this folder:

```powershell
$env:DATABASE_URL = "<transaction pooler string>"
$env:DIRECT_URL = "<session pooler string>"
$env:ADMIN_EMAIL = "<your email>"
$env:ADMIN_PASSWORD = "<a new, strong password>"
npm run db:deploy -w @shop/api   # creates the tables
npm run db:seed                  # adds the admin and the 9 watches
```

Then close that window, so nothing else runs against the live database by accident.

## 3. API (Render)

New → Web Service → your repository.

- Build command: `npm ci --include=dev && npm run build -w @shop/api`
- Start command: `npm start -w @shop/api`
- Health check path: `/api/v1/health`

| Setting                                            | Value                                                    |
| -------------------------------------------------- | -------------------------------------------------------- |
| `NODE_VERSION`                                     | `24`                                                     |
| `NODE_ENV`                                         | `production`                                             |
| `TRUST_PROXY`                                      | `1`                                                      |
| `DEMO_MODE`                                        | `true`                                                   |
| `DATABASE_URL`, `DIRECT_URL`                       | the two strings from step 2                              |
| `JWT_ACCESS_SECRET`                                | a long random value                                      |
| `INTERNAL_API_KEY`                                 | another long random value                                |
| `CORS_ORIGINS`, `APP_URL`                          | `https://YOUR-SITE.vercel.app`                           |
| `RESEND_API_KEY`                                   | from Resend                                              |
| `STORE_LEGAL_NAME`, `STORE_ADDRESS`, `STORE_EMAIL` | shown on the contact page, e.g. "Demo store, no address" |

Leave `COOKIE_DOMAIN` and all Razorpay and Shiprocket settings empty. Make each random value with
`node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.

Wait until `https://YOUR-API.onrender.com/api/v1/health/ready` says `"database":"ok"`.

## 4. Website (Vercel)

Add New → Project → your repository, with **Root Directory** `apps/web`.

| Setting                | Value                                  |
| ---------------------- | -------------------------------------- |
| `NEXT_PUBLIC_API_URL`  | `https://YOUR-SITE.vercel.app/api/v1`  |
| `API_URL`              | `https://YOUR-API.onrender.com/api/v1` |
| `NEXT_PUBLIC_SITE_URL` | `https://YOUR-SITE.vercel.app`         |
| `INTERNAL_API_KEY`     | the same value as on Render            |

If Vercel gives the site another address than you expected, correct it in these settings and in
`CORS_ORIGINS` and `APP_URL` on Render, then deploy both again.

## 5. Try it

Open the site in a private window. Check the story, the filters, the Chronograph X page and the cart.
Then log in as the admin: the code arrives by email.

## Good to know

- **Sign-ups need email.** Without a verified domain, Resend only delivers to your own address. Other
  visitors can browse, use the 3D watch and fill a cart, but cannot confirm an account to place a demo
  order until you verify a domain in Resend and set `EMAIL_FROM`.
- **Free API servers sleep** when nobody visits, so the first visit afterwards can be slow or show an
  error until the API is awake. A paid instance avoids that.
