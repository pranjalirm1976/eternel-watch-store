# Storefront restyle: Genze Fashion

Status: **revised on 2026-12-06, waiting for approval.** The 3D plan (React Three Fiber, Drei, `.glb`
models) is dropped. The homepage is now a set of hanging rails, one per category, and garments turn
90° on their hangers using real front and side photos. Sections 1, 3, 4 and the navbar, shop, cart,
checkout, confirmation and footer screens are unchanged from the version approved on 2026-12-05.

Brand: **Genze Fashion**. Tagline: **"Off the rack, never ordinary."**
Look: dark luxury streetwear with gold accents, serif headings, thin borders and lots of space. The
mockup shows another brand's name; only its layout and style are followed, never its name or wording.

## 1. What stays exactly as it is

- **Stack:** Next.js (`apps/web`), Express API (`apps/api`), Prisma and PostgreSQL. No Vite, React
  Router or Firebase.
- **Logic:** authentication, cookies, CSRF, the guest cart and merge on login, coupons, pricing
  (`apps/api/src/lib/pricing.ts`), Razorpay, orders, refunds, rate limits and validation.
- **Admin panel:** keeps its current look. It gains "Show on homepage" on categories and a "View"
  label on photos (section 9).
- **Data:** every product, price, stock, rating and total comes from the API. No product data is
  hard-coded in React.
- **Earlier decisions that still apply:**
  - Login is asked for only at checkout.
  - No returns text.
  - No unconfirmed product claims.
  - 18% GST on seeded hoodies above ₹2,500 (still to be confirmed by your accountant).
  - Dummy hoodies are seeded in production only with `SEED_HOODIES=true`; `npm run db:clear-dummy`
    removes them.

## 2. Decisions

Approved earlier and still in force:

1. Follow the mockup for layout and style.
2. **Order tracking:** a status timeline from the existing order history. Courier tracking comes in
   Phase 7.
3. **Theme:** the dark Genze theme. No GSAP.

New in this revision (**to approve**):

4. **No 3D.** No React Three Fiber, Drei, three.js or `.glb` files. Animations use Framer Motion or
   plain CSS only.
5. **Homepage = rails by category.** Admin picks the categories and their order (section 9).
6. **The 90° hanger turn** uses only real photos: front and side. With no side photo, the garment
   only sways. A flipped or mirrored photo is never shown as another view.
7. **Which photo is which view.** Suggested: each photo gets an optional **View** label in Admin
   (Front, Side, Back, Detail). Until a photo is labelled, the order decides: 1st front, 2nd side,
   3rd back, 4th detail. _Alternative without a database change:_ order only, so you must upload in
   that order.
8. **A short hero stays** above the rails: the headline, one line and the gold "Shop the Collection"
   button. The "01 / 10" counter and the "Scroll down" icon go.
9. **Script font** for rail titles: **Pinyon Script** (Google Fonts, free, loaded by `next/font`).
   Alternatives: Great Vibes, Italianno.

## 3. Mockup items changed to keep the shop honest

| In the mockup                          | In Genze Fashion                                       | Why                                                                         |
| -------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------- |
| "About" and "Contact" in the menu      | Hidden until you send the text for those pages         | They would be empty pages                                                   |
| "Easy Returns" on the product page     | Left out                                               | No returns text yet (approved earlier)                                      |
| "Free Shipping" on the product page    | "Free shipping over ₹999", read from the API           | Shipping is free only above the threshold                                   |
| "Estimated delivery 3–5 business days" | "Delivery updates by email"                            | The delivery time is not confirmed yet                                      |
| Price filters in dollars               | ₹ ranges: under ₹2,500, ₹2,500 to ₹3,500, above ₹3,500 | Rupees                                                                      |
| Filter checkboxes                      | Look like checkboxes, but pick one value per group     | The current product search takes one category, one size and one price range |
| Cart drawer: Subtotal only             | Subtotal, GST and total, all from the API              | The cart total already includes GST                                         |
| "Your order #OVR…"                     | The real order number from the API                     |                                                                             |

## 4. Design tokens

CSS variables in `src/app/globals.css`, used through Tailwind and scoped to the `.store` class, so
the admin panel is unaffected.

| Token           | Value                     | Use                                      |
| --------------- | ------------------------- | ---------------------------------------- |
| `--ink-black`   | `#080808`                 | Page background                          |
| `--ink-raised`  | `#171717`                 | Cards, drawer, inputs, panels            |
| `--line`        | `rgb(245 241 233 / 0.12)` | Thin borders                             |
| `--line-strong` | `rgb(245 241 233 / 0.24)` | Input and size-box borders               |
| `--gold`        | `#C9A568`                 | Primary buttons, active states, focus    |
| `--champagne`   | `#E8D8B8`                 | Serif headings, prices, rail titles      |
| `--warm-white`  | `#F5F1E9`                 | Body text                                |
| `--mute`        | `rgb(245 241 233 / 0.62)` | Secondary text                           |
| `--error`       | `#F87171`                 | Errors (readable on black)               |
| `--steel`       | new: brushed steel greys  | The rail bar and hanger hooks (gradient) |

**Type**

| Style                            | Font               | Size                           | Notes                                            |
| -------------------------------- | ------------------ | ------------------------------ | ------------------------------------------------ |
| Wordmark "GENZE FASHION"         | Geist sans         | 15px                           | Uppercase, letter-spacing 0.32em, champagne      |
| Hero headline                    | Cormorant Garamond | `clamp(44px, 5vw, 76px)` / 1.0 | Two lines, champagne, ends with a gold full stop |
| Rail title ("Hoodies")           | Pinyon Script      | `clamp(36px, 4vw, 56px)`       | Champagne, normal weight                         |
| Page heading ("Our Collection.") | Cormorant Garamond | 40px                           |                                                  |
| Product name                     | Cormorant Garamond | 36px                           |                                                  |
| Body, nav, buttons               | Geist sans         | 13–15px                        | Weights 300–500                                  |
| Labels                           | Geist sans         | 11px                           | Uppercase, letter-spacing 0.18em, muted          |

**Shape**

- **Primary button:** gold background, black text, a right arrow, radius 2px, 44px tall.
- **Secondary button:** 1px warm-white border at 24%, transparent background.
- **Cards and panels:** `--ink-raised`, 1px `--line` border, radius 2px.
- **No glow.** Shadows only under hanging garments (soft, blurred, low opacity).
- **Spacing:** 4px grid. Page side padding 56px on desktop and 20px on phones.

## 5. Motion

Calm and physical. Nothing bounces, glows or flashes.

| Use                         | Timing                                           |
| --------------------------- | ------------------------------------------------ |
| UI fades and slides         | 200–350ms, `cubic-bezier(.2,.8,.2,1)`            |
| Cart drawer                 | 350ms; the page behind darkens and blurs         |
| **Hanger turn, 90°**        | About 700ms in total (section 8)                 |
| Sway (no side photo)        | ±1.5°, 1.6s, eases in and out, twice, then still |
| Rail scroll with the arrows | One garment per press, 450ms, eased              |
| Checkout step change        | 250ms fade and 12px slide                        |
| Gold checkmark              | Circle draws, then the tick: 900ms, plays once   |

- **Libraries:** Framer Motion (installed) and CSS. Nothing else.
- **Reduced motion:** the turn becomes a 200ms crossfade between front and side. No sway, no swing,
  and the rails scroll without smooth animation.

## 6. Screens, as in the mockup

### Navbar (every storefront page)

- **Left:** wordmark `GENZE FASHION`.
- **Centre:** Home, Shop. The current page is champagne; the others are muted.
- **Right:** search, wishlist and bag icons. The bag shows a gold dot and a count when it has items.
  An account icon opens a small menu:
  - Logged out: Log in, Sign up.
  - Logged in: My account, Orders, Wishlist, Admin (for admins only), Log out.
- **Look:** transparent over the dark page, with a thin line under it once you scroll.
- **On phones:** menu icon, wordmark, bag.
- **Checkout:** wordmark and bag only, as in the mockup.

### Homepage

1. **Short hero:** serif headline "Off the rack, / never ordinary." with a gold full stop, the line
   "Streetwear for the bold." and the gold "Shop the Collection →" button.
2. **One rail per category**, stacked down the page, in the order set in Admin:

```
  Hoodies                                         (script font, champagne)       View all →
  ‹  ════════════════════════════════════════════════════════════════════  ›   (steel bar)
        ʔ           ʔ           ʔ           ʔ           ʔ
      ╱‾‾╲        ╱‾‾╲        ╱‾‾╲        ╱‾‾╲        ╱‾‾╲                    (hooks + hangers)
     │photo│     │photo│     │photo│     │photo│     │photo│
     │     │     │     │     │     │     │     │     │     │
      ‾‾‾‾‾       ‾‾‾‾‾       ‾‾‾‾‾       ‾‾‾‾‾       ‾‾‾‾‾
     ░░░░░░░     ░░░░░░░     ░░░░░░░     ░░░░░░░     ░░░░░░░                  (soft shadows)
     Flame        Star        Wave       …
     ₹2,999      ₹2,799      ₹2,499
```

- **The bar:** a thin horizontal steel tube (about 6px), drawn with a CSS gradient for a brushed
  metal look, with two small end caps. It runs the full width of the rail.
- **Hangers:** a simple wire hook hooked over the bar and a slim shoulder bar, drawn in SVG, the same
  for every garment.
- **Garments:** the product's front photo, cut to the same size (about 220 × 280px on desktop),
  hanging evenly spaced. A soft, blurred shadow sits on the "floor" under each.
- **Below each garment:** the name and the ₹ price (from the API), small and muted.
- **Browsing:** the rail scrolls sideways with the mouse wheel, a trackpad or a finger swipe, and can be
  dragged with the mouse. Arrow buttons at each end move one garment. Arrows hide at the ends.
- **"View all →"** opens the shop filtered to that category.
- **Hover (tap on phones):** the 90° hanger turn (section 8). Click (second tap on phones) opens the
  product page.
- **Which categories show:** only active categories with "Show on homepage" ticked and at least one
  active product. Up to 20 newest products per rail. With none set up, the homepage shows the hero
  and a "Shop the Collection" link.

### Product page

- **Top left:** ← back arrow.
- **Left:** a column of up to 4 thumbnails: Front, Side, Back, Detail (whichever exist).
- **Centre:** the garment hanging from its hook, large, with a soft shadow below:
  - Buttons under it: **Front · Side · Back**. Only views that have a real photo show a button.
  - Front → Side is one 90° turn. Side → Back is another 90° turn. Front → Back goes through the side
    photo (two turns). Back → Front turns back the same way.
  - Clicking a thumbnail does the same; Detail (a close-up) crossfades instead of turning.
- **Right column:**
  - Serif name, ₹ price, "★ 4.8 (12 reviews)" from the real rating, and a short description.
  - Colour: round swatches.
  - Size: square boxes. Sold-out sizes are crossed out.
  - Quantity stepper.
  - Gold "Add to Bag →" button and a square heart (wishlist) button.
  - A row of small icons: "Free shipping over ₹999" (from the API) and "Secure payment".
  - Below: Details and Shipping, as open-and-close sections.

### Shop

- **Left sidebar "Filter"**, with "Clear all": Category, Size, Price in ₹, In stock only.
- **Main:** serif heading "Our Collection." and a "Sort by" menu (Newest, Price low to high, Price high
  to low, Rating).
- **Grid:** 4 cards per row on desktop, 2 on phones. Each card has the photo, name, a heart button and
  the ₹ price. Hovering a card does the same hanger turn when it has a side photo.

### Cart drawer

- Slides in from the right over a darkened, blurred page. Header "Your Cart (2)" with ×.
- **Each line:** thumbnail, name, colour and size, price, − 1 + stepper and a bin icon.
- **Bottom:** Subtotal, GST and Total, then a gold "Checkout →" button and "Continue Shopping".

### Checkout (3 steps)

- **Left:** steps with numbered circles: 1 Shipping, 2 Payment, 3 Review & Pay. The current step is a
  gold circle, and finished steps show a tick.
- **Centre:**
  - **Shipping:** "Shipping Information". Choose a saved address, or fill in full name, phone,
    address, city, state and PIN code, with "Save this address" (uses the existing address API).
  - **Payment:** Cash on Delivery, or online payment when it is set up.
  - **Review & Pay:** the order call and Razorpay flow that exist today.
- **Right:** an "Order Summary" card with lines, Delivery (Free or ₹ from the API), GST, Total, and
  the gold "Continue to Payment →" button.

### Order confirmation

- A gold circle check draws itself, then the serif heading "Order Placed Successfully!".
- "Your order **ORD-…** has been confirmed" (the real order number, in gold) and "You'll receive a
  confirmation email shortly."
- Three icon columns: "Order updates by email", "Delivery updates by email" and "Need help? Contact
  us".
- Footer line: "Thank you for shopping with us."

### Account, wishlist and orders

- Same dark cards and serif headings. Orders show a status timeline with gold dots.

### Footer

- Wordmark and tagline.
- Links: Shop, Cart, My account, Orders.
- "Thank you for shopping with us." and "© Genze Fashion".

## 7. Components and files

All paths are under `apps/web/src/`.

| Component                                  | File                                                          |
| ------------------------------------------ | ------------------------------------------------------------- |
| Brand config                               | `config/store.ts`                                             |
| Icons (small inline SVGs, no new package)  | `components/store/icons.tsx`                                  |
| Navbar, footer                             | `components/store/Header.tsx`, `Footer.tsx`                   |
| Home hero                                  | `components/store/Hero.tsx`                                   |
| One category rail (bar, scrolling, arrows) | `components/store/rail/CategoryRail.tsx`                      |
| Garment on its hanger, with the turn       | `components/store/rail/HangingGarment.tsx`                    |
| Hook and hanger drawing                    | `components/store/rail/Hanger.tsx`                            |
| Turn timing (shared by rail, shop, page)   | `components/store/rail/turn.ts`                               |
| Product gallery (thumbnails, view buttons) | `components/store/product/Gallery.tsx`                        |
| Product page parts                         | `components/store/product/ProductPage.tsx`, `ProductInfo.tsx` |
| Shop filters                               | `components/store/shop/FilterSidebar.tsx`                     |
| Cart drawer                                | `components/store/bag/BagDrawer.tsx`                          |
| Checkout steps                             | `components/store/checkout/Steps.tsx`, `OrderSummary.tsx`     |
| Gold checkmark                             | `components/store/SuccessCheck.tsx`                           |

The existing `CartProvider`, `AuthProvider`, `api()` and checkout logic are reused. `SiteHeader.tsx`
stays for the admin panel. The old paper rail (`rail-paper`, `rail-sway` in `globals.css`) is
replaced by the new rail.

## 8. The 90° hanger turn

The goal: it should look like a real garment turning on a rail, not a card flip.

```
   hook (never moves)          ʔ                  ʔ                  ʔ
   hanger bar               ╱‾‾‾‾╲               ‖                 ╱‾╲
   garment                 │ FRONT│     →      ▐▌ (edge-on)  →    │SIDE│
                            ‾‾‾‾‾‾               ‖                  ‾‾‾
                           0°                 90° swap           settles at 0°
```

- **Layers:** the hook is a separate layer that never turns. The hanger bar and the photo turn
  together around a vertical axis through the hook (`transform-origin: 50% 0`, `perspective:
900px` on the parent).
- **Two halves:**
  1. The front photo turns from 0° to 90° (edge-on), easing in like a weight starting to move
     (about 300ms).
  2. At edge-on it is swapped for the side photo, which turns from −90° to 0° (about 300ms).
  3. **Settle:** it overshoots by 2.5° and swings back to 0°, like a hanging weight coming to
     rest (about 250ms, one swing only, no bounce).
- **Light:** the garment darkens slightly as it turns edge-on (brightness 1 → 0.85 → 1), as a real
  garment does when it turns away from the light. No glow.
- **The shadow** under the garment narrows a little at edge-on and widens again.
- **Mouse out** (or a second hover elsewhere) turns it back to the front the same way. If the mouse
  leaves mid-turn, it reverses smoothly from where it is.
- **No side photo:** a gentle sway (±1.5° around the hook, twice), then still. Never a mirrored
  photo.
- **Reduced motion:** a 200ms crossfade from front to side, no turning or swaying.
- **Phones:** first tap turns it, second tap opens the product page. Tapping elsewhere turns it back.
- **Built with** Framer Motion (`animate` with keyframes for the overshoot). Photos are preloaded on
  first hover, so the swap never shows a blank frame.
- **Keyboard:** focusing a garment does the same as hover; Enter opens it.

## 9. API, database and admin changes

| Change                                                                                                                                                           | Why                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| **Remove** `Product.modelUrl` (new migration), its admin section, model upload signature, "Only products missing a 3D model" filter, `hasModel`, and their tests | 3D is dropped                        |
| **Remove** the dummy `.glb` files, `apps/web/scripts/make-dummy-hoodie.mjs`, `three` and `@types/three`; the dummy script keeps handling photos only             | 3D is dropped                        |
| Prisma: `Category.showOnHome Boolean @default(false)` (migration). Admin → Categories gets a "Show on homepage" tick box next to the existing "Sort order"       | You choose the rails and their order |
| Prisma: `ProductImage.view` optional `FRONT / SIDE / BACK / DETAIL` (decision 7). Admin → product photos gets a "View" menu                                      | The turn uses the right photos       |
| `GET /home-rails` (read-only) → `[{ category: { name, slug }, products: ProductCard[] }]`                                                                        | The homepage in one request          |
| `ProductCard.sideImageUrl` and `ProductDetail` images with their `view` (read-only)                                                                              | The turn needs both photos           |
| **Kept from step 3:** `GET /store-info`, `CartView.delivery`, `colorName`, `sideImageUrl`                                                                        | Shipping text and cart drawer        |

The seed ticks "Show on homepage" for the Hoodies category.

## 10. Photos you need to supply

Per product: **front** and **side** (needed for the turn), plus **back** and one **detail** shot
if you have them.

- Shot straight on, garment on a hanger or flat-hung, the hook area at the top centre.
- The same dark background, the same distance and light for every photo, so garments line up on
  the rail.
- Portrait, about 4:5, at least 1200px tall. JPG or WebP.
- Front and side taken without moving the camera: only the garment turns.

## 11. Mobile (below 768px)

- **Navbar:** menu, wordmark, bag.
- **Homepage:** hero on top, then the rails. Garments about 150 × 190px; swipe the rail; first tap
  turns, second tap opens.
- **Product page:** the garment on top, view buttons under it, thumbnails in a row, information
  below, and a sticky Add to Bag bar.
- **Shop:** the filters open from a "Filter" button.
- **Cart drawer:** full width. Checkout steps run across the top.
- **Touch targets:** at least 44px.

## 12. Build steps (one commit each)

After each step: run type check, lint and tests, then explain what to look at on localhost:3000.

Done: 1. Dark theme, fonts, colours, navbar and footer. 2. Hoodie seed data. 3. Database and API
for the storefront (3D parts removed in step 4).

4. ✅ **Cleanup:** remove everything 3D (section 9) in a new migration, with the tests updated.
5. **Database, API and Admin:** "Show on homepage", photo "View", `GET /home-rails`, tests.
6. Cart drawer.
7. Homepage: hero and category rails with hangers (no turn yet).
8. The 90° hanger turn, sway and reduced motion.
9. Product page: gallery with Front / Side / Back and the info column.
10. Shop grid and filters (with the turn on cards).
11. Checkout steps and order confirmation.
12. Account, wishlist and order timeline.
13. Mobile, reduced motion, speed and accessibility pass, README.
