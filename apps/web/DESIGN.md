> **Out of date.** This describes the clothing shop this store grew from. The rack homepage is gone;
> the colours, type and layout rules still apply until the watch restyle replaces this file.

# Storefront restyle: Genze Fashion

Status: **homepage revised on 2026-12-06** to copy the top-left screen of the owner's mockup: a
lit room with one gold-edged clothing rack, and hero slides per category. The 3D plan is dropped;
garments turn 90° on their hangers using real front and side photos. The shop, cart, checkout,
confirmation and footer screens are unchanged from the version approved on 2026-12-05.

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

Set by the owner on 2026-12-06:

4. **No 3D.** No React Three Fiber, Drei, three.js or `.glb` files. Animations use Framer Motion or
   plain CSS only.
5. **Homepage = the mockup's top-left screen, 1:1**, with "GENZE FASHION" for the brand. The rack
   shows one category at a time; the "01 / 04" arrows switch between the categories ticked "Show on
   homepage" in Admin, in their sort order.
6. **The 90° hanger turn** uses only real photos. Garments hang **side-on**; hover turns one to face
   you. With no side photo, the garment hangs facing you and only sways. A flipped or mirrored photo
   is never shown as another view.
7. **Which photo is which view:** the photo order. 1st = front, 2nd = side. (A "View" label per
   photo in Admin can come later if the order proves error-prone.)

Still open: the rails-by-category list and its script font (Pinyon Script) are parked; the homepage
below the hero keeps the category links and "New arrivals" for now.

## 3. Mockup items changed to keep the shop honest

| In the mockup                          | In Genze Fashion                                                                                         | Why                                                                         |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| "About" and "Contact" in the menu      | Shown on the homepage as in the mockup, marked "coming soon" and not clickable until you send their text | Links to empty pages would break                                            |
| "Easy Returns" on the product page     | Left out                                                                                                 | No returns text yet (approved earlier)                                      |
| "Free Shipping" on the product page    | "Free shipping over ₹999", read from the API                                                             | Shipping is free only above the threshold                                   |
| "Estimated delivery 3–5 business days" | "Delivery updates by email"                                                                              | The delivery time is not confirmed yet                                      |
| Price filters in dollars               | ₹ ranges: under ₹2,500, ₹2,500 to ₹3,500, above ₹3,500                                                   | Rupees                                                                      |
| Filter checkboxes                      | Look like checkboxes, but pick one value per group                                                       | The current product search takes one category, one size and one price range |
| Cart drawer: Subtotal only             | Subtotal, GST and total, all from the API                                                                | The cart total already includes GST                                         |
| "Your order #OVR…"                     | The real order number from the API                                                                       |                                                                             |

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

### Homepage (the mockup's top-left screen)

```
┌──────────────────────────────────────────────────────────────────────────────────────┐
│ G E N Z E  F A S H I O N        Home  Shop  About  Contact          ⌕  ♡  (◯)  👜   │
│                                         ░                 ════════════╗  (gold edge) │
│                                         ░ light strip   ʔʔʔʔʔʔʔʔʔʔ ʔ  ║  ╮           │
│   Premium                               ░          ▌▌▌▌▌▌▌▌▌▌ ███████ ║   │ arch     │
│   Streetwear.          (serif, champagne)          ▌▌▌▌▌▌▌▌▌▌ ███████ ║   │     ▯    │
│   Redefined for the bold.                          ▌▌▌▌▌▌▌▌▌▌ ███████ ║   │  Scroll  │
│   [ Shop the Collection → ]  (gold)                ▌▌▌▌▌▌▌▌▌▌ ███████ ║   │   Down   │
│                                         ░          back: small, dark   front: big   │
│ ─────── glossy floor ─────────────── ═══════ gold base line ════════  reflection ── │
│   01 / 04   (← →)                                                                    │
└──────────────────────────────────────────────────────────────────────────────────────┘
```

- **Frame:** the hero fills the first screen inside a thin, rounded (14px) border, with the navbar
  inside it, as in the mockup.
- **Room** (CSS gradients, no pictures): near-black `#080808` to `#121212`; warm light falling from
  the top left; a faint vertical light strip behind the rack; a darker wall panel on the right; a
  soft vignette.
- **Floor:** dark and glossy from about 80% down, with a warm gold glow line under the rack base and
  a faded, blurred, upside-down copy of the rack as its reflection.
- **Rack** (SVG): black metal frame on the right half, drawn in perspective: the back upright is
  short and to the left, the front upright tall and to the right, joined by the top rail and a floor
  base. A gold neon edge light (`#C9A568`, a sharp line plus a blurred copy) traces the frame and
  base, and a gold arch glows behind the front garment. The top rail is one thin brushed-metal bar
  with a gold edge light, running upright to upright; each hanger hook curls over it (the hook
  rises in front of the bar and its tip disappears behind it). A dark, softly lit panel stands
  behind the rack so dark garments still read.
- **Garments:** up to 4 products of the current category, each a separate transparent
  photo from the API on a light wooden hanger (SVG), packed along the rail with a slight overlap.
  Real photos only, never drawings or placeholders. Sorted by depth: the
  front one (right) is smallest, each one further back bigger and baggier and slightly darker
  (width 0.76 → 1, brightness 1 → 0.75). Every garment is shown whole, hook included.
- **Text (left):** "Premium" / "Streetwear." in Cormorant Garamond 500, `clamp(48px, 6.6vw, 96px)`,
  line-height 1, champagne. "Redefined for the bold." in Geist, 18px, warm white. Gold "Shop the
  Collection →" button, 4px corners, dark text, to `/products`.
- **Bottom left:** "01 / 04" and ← → arrows in a dark pill. **Right edge:** mouse outline with "Scroll
  Down", which scrolls to the next section (category links and New arrivals).
- **Navbar on the homepage:** transparent over the room; Home in bold warm white (active), then Shop,
  About, Contact; search, wishlist, account and bag icons in thin lines. (The account icon is not in
  the mockup but is the only way to log in, so it stays.)
- **On load:** the rack light fades in (600ms), the garments slide in along the rail one by one
  (80ms apart) and settle with a small swing, then the text fades up.
- **Idle:** each garment sways very slightly (±0.6°, 5–7s, out of step with its neighbours).
- **Slides:** ← → (and swiping the rack on phones) change the category. The garments slide out
  along the rail and the new ones slide in. The counter shows the slide number and total.
- **Data:** `GET /home` gives the slides. With none set up, the rack shows the newest products.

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
| Home hero (text, counter, slides)          | `components/store/home/Hero.tsx`                              |
| Room, floor, rack and its glow             | `components/store/home/Showroom.tsx`                          |
| Garment on its hanger, with the turn       | `components/store/home/HangingGarment.tsx`                    |
| Turn timing (shared by home, shop, page)   | `components/store/home/turn.ts`                               |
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
   hanger bar                  ‖                ╱‾╲               ╱‾‾‾‾╲
   garment                    │SIDE│   →      ▐▌ (edge-on)  →    │ FRONT│
                               ‾‾‾              ‖                  ‾‾‾‾‾‾
                           0° (at rest)      90° swap           settles at 0°
```

- **At rest the garment hangs side-on** (its side photo). Hover turns it to face you.
- **Layers:** the hook is a separate layer that never turns. The hanger bar and the photo turn
  together around a vertical axis through the hook (`transform-origin` at the hook, `perspective`
  on the parent).
- **About 600ms in total:**
  1. The side photo turns from 0° to 90° (edge-on), easing in like a weight starting to move
     (about 220ms).
  2. At edge-on it is swapped for the front photo, which turns from −90° to 0°.
  3. **Settle:** it overshoots by 3° and swings back once to 0° (about 380ms for 2 and 3). No
     bounce.
- **Light:** the garment darkens slightly as it turns edge-on (brightness 1 → 0.82 → 1). No glow.
- **Neighbours** stay still; the turned garment only comes to the front layer.
- **Mouse out** turns it back to side-on the same way. If the mouse leaves mid-turn, it reverses
  smoothly from where it is.
- **No side photo:** it hangs facing you, and hover gives a gentle sway (±1.5° around the hook),
  then still. Never a mirrored photo.
- **Reduced motion:** a 200ms crossfade between side and front; no turning, sliding or swaying.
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
| `GET /home` (read-only) → `[{ category: { name, slug }, products: ProductCard[] }]`, up to 9 newest active products per category                                 | The hero slides in one request       |
| `ProductCard.sideImageUrl` = the 2nd photo (decision 7)                                                                                                          | The turn needs both photos           |
| **Kept from step 3:** `GET /store-info`, `CartView.delivery`, `colorName`, `sideImageUrl`                                                                        | Shipping text and cart drawer        |

The dev seed adds dummy Hoodies, Jeans, Shirts and Jackets, each ticked "Show on homepage"
(`npm run db:clear-dummy` removes them).

## 10. Photos you need to supply

Per product: **front** and **side** (needed for the turn), plus **back** and one **detail** shot
if you have them.

- Upload the **front first and the side second**.
- **Transparent PNG or WebP** (background removed), so garments overlap on the rack like real
  clothes. Garment only: no hanger, no mannequin, cropped tight with the collar at the top centre.
- The same distance and light for every photo, so garments line up on the rail.
- Portrait, about 4:5, at least 1200px tall.
- Front and side taken without moving the camera: only the garment turns.

## 11. Mobile (below 768px)

- **Navbar:** menu, wordmark, bag.
- **Homepage:** text on top, the rack below at full width. Swipe the rack to change category; first
  tap turns a garment, second tap opens it.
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
5. ✅ **Homepage** as in the mockup: "Show on homepage", `GET /home`, the showroom hero with slides,
   the 90° turn, dummy jeans, shirts and jackets, dummy photos.
6. ✅ Cart drawer.
7. Product page: gallery with Front / Side / Back and the info column.
8. Shop grid and filters (with the turn on cards).
9. Checkout steps and order confirmation.
10. Account, wishlist and order timeline.
11. Mobile, reduced motion, speed and accessibility pass, README.
