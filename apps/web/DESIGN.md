# Storefront restyle: design plan

Status: **approved on 2026-12-05**, with the decisions below.

Goal: restyle the customer storefront as a white, gallery-like shop built around a clothing rail of
10 hoodies. This is a visual and UX change. Authentication, cookies, CSRF, payments,
order logic, `apps/api/src/lib/pricing.ts`, rate limiting, validation and the Prisma schema stay as
they are. **No schema change is needed.**

## 1. Approved decisions

1. Phase 6 and the first rail were committed separately and merged into `main`. This work is on
   `storefront-restyle`. Nothing is pushed.
2. No returns text.
3. GST on the seeded hoodies: 18% above ₹2,500, otherwise 5%. **To be confirmed by the accountant.**
4. **No unconfirmed claims** (fabric weight, hand-set stones, finished by hand, number made, fit).
   Neutral copy only. A claim is added back only when the owner confirms it.
5. Seeded photos are `placehold.co` links; the storefront shows a drawn hoodie for that host.
6. "Outerwear" shows a "Coming soon" empty state. "Journal" is hidden.
7. In production, hoodies are seeded only when `SEED_HOODIES=true`.
8. Small grey text is `#6F6F6F`; the green behind white text is `#15803D`.
9. The bag shows a GST row and "Cash on Delivery fee, if chosen, is added at checkout".

## 2. Scope

- **Rebuilt:** home page, storefront header, product panel, bag drawer, toast.
- **Restyled with tokens only** (same layout and logic): product list, product page, cart, checkout,
  account, orders, login and signup.
- **Unchanged:** admin panel. New tokens are scoped to a `.store` class, so `/admin` keeps its look.
- The storefront is always light, including on computers set to dark mode.
- The current `components/rail/` files are replaced by the components below. Their drawn hoodie
  shapes are reused for decision 5.

## 3. Design tokens

Tailwind 4 with CSS variables in `src/app/globals.css`, matching what the app already uses.

| Token          | Value                                                        |
| -------------- | ------------------------------------------------------------ |
| `--paper`      | `#FFFFFF`                                                    |
| `--ink`        | `#111111`                                                    |
| `--mute`       | `#6F6F6F` (small text), `#8A8A8A` (text 24px and larger)     |
| `--hairline`   | `#E8E8E8`                                                    |
| `--hover-fill` | `#F4F4F4`                                                    |
| `--success`    | `#15803D`                                                    |
| `--error`      | `#B91C1C`                                                    |
| `--scrim`      | `rgb(0 0 0 / 0.18)`                                          |
| Rail steel     | linear gradient `#F2F2F2` → `#B4B4B4` → `#6B6B6B`, 8px thick |
| Hanger wood    | `#C8996A`                                                    |

**Type.** Sans: Geist (already loaded; replaces the Arial fallback on the storefront). Wordmark:
Instrument Serif through `next/font`.

| Style                | Size / line height             | Weight    | Tracking |
| -------------------- | ------------------------------ | --------- | -------- |
| Hero headline        | `clamp(40px, 5vw, 68px)` / 1.1 | 300       | -0.02em  |
| Product name (panel) | 24 / 30                        | 300       | -0.01em  |
| Wordmark             | 22                             | 400 serif | 0        |
| Body, nav, buttons   | 13–14 / 20                     | 300–500   | 0        |
| Stat number          | 18 / 24                        | 400       | 0        |
| Label (caps)         | 11 / 16                        | 500       | 0.15em   |

- **Spacing:** 4px base. Page side padding 56px desktop, 20px mobile.
- **Radius:** 0 for buttons, inputs and size boxes. Full circle for close buttons and the toast pill.
- **Shadows:** garment `drop-shadow(6px 10px 8px rgb(0 0 0 / .12))`; drawer
  `-12px 0 40px rgb(0 0 0 / .08)`. Nothing else has a shadow.

**Motion tokens** (`src/lib/motion.ts`):

| Name          | Value                             |
| ------------- | --------------------------------- |
| `fast`        | 150ms, ease-out                   |
| `drawer`      | 350ms, `cubic-bezier(.2,.8,.2,1)` |
| `flight`      | 500ms, `cubic-bezier(.6,0,.2,1)`  |
| `rackSpring`  | stiffness 260, damping 30         |
| `swingSpring` | stiffness 120, damping 6          |

## 4. Components

All paths are under `apps/web/src/`.

| Component                | File                                        | Job                                                                         |
| ------------------------ | ------------------------------------------- | --------------------------------------------------------------------------- |
| Store config             | `config/store.ts`                           | Name `YOUR BRAND`, headline, subline, confirmed stats (none yet), nav links |
| Header                   | `components/store/Header.tsx`               | Sticky header, nav, wordmark, search, account, bag count                    |
| HeroIntro                | `components/store/HeroIntro.tsx`            | Two-tone headline: "Fresh off the rail, **ready to wear.**"                 |
| StatsRow                 | `components/store/StatsRow.tsx`             | Piece count, confirmed stats, "Shop the drop"                               |
| ClothingRack             | `components/store/rack/ClothingRack.tsx`    | Rail, active piece, pointer, keyboard, swipe                                |
| RackItem                 | `components/store/rack/RackItem.tsx`        | Hanger, side and front views, swing                                         |
| Garment                  | `components/store/rack/Garment.tsx`         | Photo, one-photo fallback, drawn fallback                                   |
| RackProgress             | `components/store/rack/RackProgress.tsx`    | Numbered index and arrows                                                   |
| ProductPanel             | `components/store/panel/ProductPanel.tsx`   | Full-screen overlay / mobile sheet                                          |
| SizePicker               | `components/store/panel/SizePicker.tsx`     | Size boxes with sold-out state                                              |
| AddToBagButton           | `components/store/panel/AddToBagButton.tsx` | Idle → adding → added → idle                                                |
| Toast                    | `components/store/Toast.tsx`                | Top-centre message                                                          |
| BagProvider              | `components/store/bag/BagProvider.tsx`      | Open and close state for the drawer                                         |
| BagDrawer                | `components/store/bag/BagDrawer.tsx`        | Lines, quantities, totals, checkout                                         |
| FreeShippingBar          | `components/store/bag/FreeShippingBar.tsx`  | Message and progress bar                                                    |
| Logic (tested)           | `lib/rack.ts`, `lib/add-to-bag.ts`          | Rack index maths, size and button state                                     |
| Feature bullets (tested) | `packages/shared/src/utils/description.ts`  | Splits a description into summary and bullets                               |

`SiteHeader.tsx` stays for the admin panel. The existing `CartProvider`, `AuthProvider` and `api()`
are reused. Guest cart and merge-on-login are untouched.

Header details: signed-in users still reach Wishlist, Orders, Log out (and Admin for admins) from
the "Account" menu. "Search" opens an input under the header that goes to `/products?q=`.

## 5. Animations

| Animation            | Trigger                      | What moves                                                                                                       | Timing                       |
| -------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Link hover           | Pointer / focus              | Colour grey → ink                                                                                                | `fast`                       |
| Button arrow         | Hover                        | `translateX` 0 → 4px                                                                                             | `fast`                       |
| Rack entrance        | First load                   | Each piece `y` -20 → 0, opacity 0 → 1, then ±2° swing                                                            | 400ms ease-out, stagger 40ms |
| Piece turns to front | Hover, focus, arrows         | Side: `scaleX` 1 → 0.1 and fades. Front: `rotateY` -80° → 0°, scale 1 → 1.03. Front is about 2.2× the side width | `rackSpring`                 |
| Neighbours part      | Same                         | `x` of every other piece: ∓66px                                                                                  | `rackSpring`                 |
| Pendulum             | Piece becomes active         | `rotateZ` +2° → -1.2° → 0, pivot at the hook                                                                     | `swingSpring`, about 600ms   |
| Index segment        | Active piece changes         | Segment grows, name fades in, 2px ink line                                                                       | `rackSpring`                 |
| Panel opens          | Click / Enter                | Piece flies from rail to centre (`layoutId`); white wash fades in; string fades in                               | `flight`; wash 400ms         |
| Panel swing          | Flight ends                  | `rotateZ` 1.5° → 0, once                                                                                         | `swingSpring`                |
| Panel details        | Panel opens                  | Column `x` 30 → 0, opacity                                                                                       | 400ms, delay 250ms           |
| Panel closes         | ×, Esc                       | Reverse flight back to the rail                                                                                  | `flight`                     |
| Size hover / select  | Pointer / click              | Fill colour                                                                                                      | `fast`                       |
| Missing size         | Add with no size             | Size row `x` 0, -8, 8, -5, 5, 0; "Choose a size"                                                                 | 350ms                        |
| Added                | Cart request succeeds        | Black fades to green, "✓ Added to bag", then back                                                                | 200ms in; holds 1.8s         |
| Toast                | Add success or failure       | `y` -20 → 0, opacity                                                                                             | 250ms; stays 2.5s            |
| Bag count bump       | Count changes                | Scale 1 → 1.2 → 1                                                                                                | 300ms                        |
| Drawer               | "Bag", ×, outside click, Esc | `x` 100% → 0; scrim fades                                                                                        | `drawer`                     |
| Drawer line          | Added / removed              | Opacity and height (the one non-transform animation, limited to a single row)                                    | 250ms                        |
| Shipping bar         | Subtotal changes             | `scaleX` of the fill                                                                                             | 400ms ease-out               |

**Reduced motion:** no swinging, flying or sliding. Views swap with 150ms fades.

**Library:** `framer-motion`, added to `apps/web` only, loaded through `LazyMotion`. Neighbours are
moved with a spring on `x` instead of animating widths, so only transforms change.

**Focus and overlays:** the panel and drawer use the native `<dialog>` element for the focus trap,
Esc and focus return. The toast is drawn inside the open dialog, otherwise the dialog would cover it.

**Keyboard on the rack:** one Tab stop; ←/→ move, Home/End jump, Enter opens.

## 6. API use

| Component                   | Endpoint (existing)                                                                |
| --------------------------- | ---------------------------------------------------------------------------------- |
| ClothingRack, StatsRow      | `GET /products?category=hoodies&sort=newest&limit=10`; piece count is `meta.total` |
| ProductPanel, SizePicker    | `GET /products/:slug`                                                              |
| Save to wishlist (in panel) | `GET /me/wishlist/ids`, `POST` / `DELETE /me/wishlist/:productId`                  |
| AddToBagButton, BagDrawer   | `CartProvider`: `/me/cart…` when signed in, `POST /cart/quote` for guests          |
| Header account              | `GET /auth/me`, `POST /auth/logout`                                                |
| Search                      | `/products?q=` (existing page)                                                     |
| Checkout button             | Link to `/checkout` (login required, as today)                                     |

**Small read-only additions** (more fields on existing responses; no new writes, no schema change):

| Addition                                                                                                  | Why                                                                                                                                                                                                                 |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ProductCard.sideImageUrl` (second photo)                                                                 | The rail needs both views. Without it the page would make 10 extra requests and hit the rate limit sooner.                                                                                                          |
| `ProductCard.colorName`                                                                                   | Colourway label and alt text.                                                                                                                                                                                       |
| `CartLine.colorName`, `CartLine.size`                                                                     | The drawer shows them separately; splitting the combined label is fragile.                                                                                                                                          |
| `CartView.delivery` = `{ shippingPaise, freeShippingAbovePaise, remainingPaise, totalWithShippingPaise }` | The drawer needs shipping and the free-shipping bar. Today only the signed-in checkout quote has them. The API calculates them with the existing `deliveryCharges` function, so the browser never does money maths. |

For the last one, a guest's empty cart will also ask the API, so the threshold is always known.
The ₹999 threshold stays in the API settings (`FREE_SHIPPING_ABOVE_PAISE`).

## 7. Hoodie seed data

- Category **Hoodies** (`hoodies`), status active, sizes XS S M L XL, stock 30 per size, with a
  stock-history entry for the starting stock.
- **Safe to run again:** a hoodie is created only if its slug does not exist. Your later edits to
  prices, stock and photos are never overwritten.
- SKUs look like `HD-STAR-M`. Creation dates are set so that 01 is first on the rail.
- **Colourway** uses the existing product colour (name and hex code).
- **Feature bullets:** there is no field for them. Smallest option: write them in the description as
  a short paragraph, a blank line, then three lines starting with `- `. You can edit them in Admin.

| #   | Name             | Colourway (hex)             | Price  | Description                                                 | Features                                              |
| --- | ---------------- | --------------------------- | ------ | ----------------------------------------------------------- | ----------------------------------------------------- |
| 01  | Flame hoodie     | Jet black `#141414`         | ₹2,999 | Black hoodie with a flame pattern pressed tone on tone.     | Tonal flame pattern · Pullover · Sizes XS to XL       |
| 02  | Piped zip hoodie | Bone `#E9E4D8`              | ₹2,799 | Off-white zip-up with a fine black line down each sleeve.   | Black sleeve piping · Full zip · Sizes XS to XL       |
| 03  | Floral hoodie    | Forest green `#1F4530`      | ₹3,499 | Deep green with cream flowers embroidered along one sleeve. | Cream flower embroidery · Pullover · Sizes XS to XL   |
| 04  | Acid wash hoodie | Stone grey `#7A7A78`        | ₹3,199 | Grey acid wash with patchwork panels.                       | Acid wash finish · Patchwork panels · Sizes XS to XL  |
| 05  | Moto zip hoodie  | Burgundy / cream `#6D0F2A`  | ₹3,999 | Burgundy zip-up with cream panels and studs.                | Cream panels and studs · Full zip · Sizes XS to XL    |
| 06  | Star hoodie      | Washed black `#222225`      | ₹3,799 | Washed black with silver rhinestone stars.                  | Rhinestone stars · Pullover · Sizes XS to XL          |
| 07  | Wave hoodie      | Chocolate / cream `#432A21` | ₹2,899 | Chocolate and cream colour block split by a curved seam.    | Curved colour block · Pullover · Sizes XS to XL       |
| 08  | Blossom hoodie   | Sky blue `#8AA8C8`          | ₹3,599 | Light blue with cherry blossom embroidered on the sleeve.   | Blossom sleeve embroidery · Pullover · Sizes XS to XL |
| 09  | Track hoodie     | Navy `#1A2442`              | ₹2,499 | Navy with contrast white stripes down the sleeves.          | White sleeve stripes · Pullover · Sizes XS to XL      |
| 10  | Patchwork hoodie | Sand `#CDBDA2`              | ₹3,299 | Sand beige with raw patchwork seams left on show.           | Raw patchwork seams · Pullover · Sizes XS to XL       |

## 8. Product photos: what to upload

Two images for each hoodie, 20 in total.

| Rule       | Value                                                                                                   |
| ---------- | ------------------------------------------------------------------------------------------------------- |
| Canvas     | 1200 × 1500 px (4:5), the same for all 20                                                               |
| Format     | PNG or WebP with a **transparent** background (pure white also works), under 10 MB                      |
| Image 1    | Front view on the hanger                                                                                |
| Image 2    | Side view on the **same** hanger, sleeve facing the camera                                              |
| Hook       | Top of the hook at the same point: horizontally centred (x = 600), 40 px from the top                   |
| Size       | Garment about the same height in every photo. Front about 1000 px wide, side about 450 px wide, centred |
| Light      | Same direction and colour in all photos. No shadow in the file (the site adds it)                       |
| File names | `01-flame-front.png`, `01-flame-side.png`, and so on                                                    |

In **Admin → Products → Photos**: delete the two placeholders, then add the front first and the side
second. File upload needs the three `CLOUDINARY_*` settings; otherwise paste `https://` links.

With only one photo, the rail shows the front squeezed to 40% width and slightly darker.

`next/image` is used for Cloudinary photos. No image domains are configured yet, so I will add
`res.cloudinary.com` to `next.config.ts`. Links from other websites use a plain image tag so they
cannot break the page.

## 9. Mobile (below 768px)

- Header: menu button, wordmark, bag. The menu holds navigation, search and account.
- Headline 40px; stats row and "Shop the drop" stacked under it.
- Rack: swipe carousel with scroll-snap, front views, about 62% of the screen wide, so the
  neighbours peek in. Tap opens the panel. The index follows the scroll.
- Product panel: full-screen sheet, image on top (about 55% of the height), details scroll below,
  "Add to bag" fixed at the bottom.
- Bag drawer: full width.
- Touch targets at least 44px.

## 10. Speed and testing

- Preload the 10 side images shown at first sight; front images load right after; panel images load
  only when opened. Panel and drawer code load on demand.
- Target: Lighthouse performance 90 or more on the home page, measured on a production build. I will
  report the real number; large photos are the main risk.
- `vitest` is added to `apps/web` for the logic tests (size selection, add-to-bag states, rack
  moves). API tests cover the new fields and running the seed twice.

## 11. Build steps (one commit each)

After every step: type check, lint and tests, then a note on what to look at in the browser.

1. Tokens, fonts, store config.
2. Hoodie seed, feature-bullet splitting, tests.
3. API read-only fields, tests.
4. Header and home intro with stats.
5. Rack: static, then hover, keyboard and index.
6. Product panel, size picker, add to bag, toast.
7. Bag drawer and free-shipping bar.
8. Mobile and reduced motion.
9. Token restyle of the other storefront pages.
10. Speed pass, accessibility pass, README.
