# E-commerce Platform

Storefront + admin panel (Next.js) and a REST API (Express) that share **one** PostgreSQL database.

```
apps/web        Next.js: storefront at /, admin panel at /admin
apps/api        Express API at /api/v1 (the ONLY thing that talks to the database)
packages/shared Zod schemas, types and constants used by both apps
```

## First-time setup

Prerequisites: **Node 22+**, **Docker Desktop** (running).

```bash
npm install                                    # installs everything + generates the Prisma client
npm run db:up                                  # starts PostgreSQL in Docker (port 5433)
cp apps/api/.env.example apps/api/.env         # then edit if needed
cp apps/web/.env.example apps/web/.env.local
npm run db:migrate                             # creates all tables
npm run dev                                    # API on :4000, web on :3000
```

Open http://localhost:3000. The page should show **API: ok / Database: ok**.

## Everyday commands

| Command              | What it does                                              |
| -------------------- | --------------------------------------------------------- |
| `npm run dev`        | Run API + web with auto-reload                            |
| `npm test`           | Run all tests                                             |
| `npm run typecheck`  | TypeScript checks in every package                        |
| `npm run lint`       | ESLint                                                    |
| `npm run format`     | Auto-format with Prettier                                 |
| `npm run db:migrate` | After editing `schema.prisma`: create + apply a migration |
| `npm run db:studio`  | Browse the database in your browser                       |
| `npm run db:down`    | Stop the Docker database (data is kept)                   |

## Money, tax and data rules

- Money is stored as **integer paise** (₹499.00 → `49900`).
- Prices are stored **without GST**. GST (`Product.gstRate`) is added at checkout.
- The client never sends prices; the API always recalculates from the database.
- PostgreSQL CHECK constraints (migration `add_check_constraints`) block impossible data,
  e.g. negative stock.

## Deployment

- **API → Render**: New → Blueprint → this repo (uses `render.yaml`). Set `DATABASE_URL`,
  `DIRECT_URL` and `CORS_ORIGINS` in the dashboard.
- **Web → Vercel**: import the repo, set **Root Directory = `apps/web`**, set
  `NEXT_PUBLIC_API_URL` and `API_URL`.
- **Database → Supabase**: Project → Connect. Use the _Transaction pooler_ string (port 6543)
  for `DATABASE_URL` and the _Session pooler_ string (port 5432) for `DIRECT_URL`.
- Production uses custom domains on one site (`www.yourstore.com` + `api.yourstore.com`) so
  login cookies are first-party.

## Known issues

- `npm audit` reports a high-severity advisory in `effect`, used only by the Prisma **CLI**
  (dev/build time, never in the running API, never given untrusted input). npm overrides
  currently fail to install the patched version; re-check when Prisma releases an update.
- This folder is inside **OneDrive**. OneDrive syncing `node_modules` causes slow installs and
  `EPERM` warnings. Moving the project to e.g. `C:\dev\ecommerce` is recommended.
