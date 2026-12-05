# Storefront restyle: Genze Fashion

Status: **approved on 2026-12-05** (points 1–6), following the owner's mockup. It replaces the earlier
white "gallery" plan.

Brand: **Genze Fashion**. Tagline: **"Off the rack, never ordinary."**
Look: dark luxury streetwear with gold accents, serif headings, thin borders and lots of space. The
mockup shows another brand's name; only its layout and style are followed, never its name or wording.

## 1. What stays exactly as it is

- **Stack:** Next.js (`apps/web`), Express API (`apps/api`), Prisma and PostgreSQL. No Vite, React
  Router or Firebase.
- **Logic:** authentication, cookies, CSRF, the guest cart and merge on login, coupons, pricing
  (`apps/api/src/lib/pricing.ts`), Razorpay, orders, refunds, rate limits and validation.
- **Admin panel:** keeps its current look. It only gains the 3D model field (section 9).
- **Data:** every product, price, stock, rating and total comes from the API. No product data is
  hard-coded in React.
- **Earlier decisions that still apply:**
  - Login is asked for only at checkout.
  - No returns text.
  - No unconfirmed product claims.
  - 18% GST on seeded hoodies above ₹2,500 (still to be confirmed by your accountant).
  - Hoodies are seeded in production only with `SEED_HOODIES=true`.

## 2. Approved decisions

1. Follow the mockup for layout and style.
2. **Products without a 3D model:**
   - On the rack, the product hangs as a flat photo card, clearly shown as a photo.
   - On its product page, the viewer shows its photos.
   - Admin lists every product missing a model.
3. **Model uploads:** `.glb` files up to 15 MB in Admin (Cloudinary "raw" upload), or a pasted
   `https://` link.
4. **Database:** one optional column, `Product.modelUrl`.
5. **Order tracking:** a status timeline from the existing order history. Courier tracking comes in
   Phase 7.
6. **Theme:** the dark Genze theme replaces the white theme from the earlier step 1. No GSAP.

## 3. Mockup items changed to keep the shop honest

| In the mockup                          | In Genze Fashion                                       | Why                                                                         |
| -------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------- |
| "About" and "Contact" in the menu      | Hidden until you send the text for those pages         | They would be empty pages                                                   |
| "Easy Returns" on the product page     | Left out                                               | No returns text yet (approved earlier)                                      |
| "Free Shipping" on the product page    | "Free shipping over ₹999", read from the API           | Shipping is free only above the threshold                                   |
| "Estimated delivery 3–5 business days" | "Delivery updates by email"                            | The delivery time is not confirmed yet                                      |
| "Scroll down" mouse icon               | Kept                                                   | Decoration only                                                             |
| Price filters in dollars               | ₹ ranges: under ₹2,500, ₹2,500 to ₹3,500, above ₹3,500 | Rupees                                                                      |
| Filter checkboxes                      | Look like checkboxes, but pick one value per group     | The current product search takes one category, one size and one price range |
| Cart drawer: Subtotal only             | Subtotal, GST and total, all from the API              | The cart total already includes GST                                         |
| "Your order #OVR…"                     | The real order number from the API                     |                                                                             |

## 4. Design tokens

CSS variables in `src/app/globals.css`, used through Tailwind and scoped to the `.store` class, so
the admin panel is unaffected.

| Token           | Value                     | Use                                                   |
| --------------- | ------------------------- | ----------------------------------------------------- |
| `--ink-black`   | `#080808`                 | Page background                                       |
| `--ink-raised`  | `#171717`                 | Cards, drawer, inputs, panels                         |
| `--line`        | `rgb(245 241 233 / 0.12)` | Thin borders                                          |
| `--line-strong` | `rgb(245 241 233 / 0.24)` | Input and size-box borders                            |
| `--gold`        | `#C9A568`                 | Primary buttons, active states, focus ring, rim light |
| `--champagne`   | `#E8D8B8`                 | Serif headings, prices, active links                  |
| `--warm-white`  | `#F5F1E9`                 | Body text                                             |
| `--mute`        | `rgb(245 241 233 / 0.62)` | Secondary text                                        |
| `--error`       | `#F87171`                 | Errors (readable on black)                            |

**Type**

| Style                            | Font               | Size                           | Notes                                            |
| -------------------------------- | ------------------ | ------------------------------ | ------------------------------------------------ |
| Wordmark "GENZE FASHION"         | Geist sans         | 15px                           | Uppercase, letter-spacing 0.32em, champagne      |
| Hero headline                    | Cormorant Garamond | `clamp(48px, 6vw, 88px)` / 1.0 | Two lines, champagne, ends with a gold full stop |
| Page heading ("Our Collection.") | Cormorant Garamond | 40px                           |                                                  |
| Product name                     | Cormorant Garamond | 36px                           |                                                  |
| Body, nav, buttons               | Geist sans         | 13–15px                        | Weights 300–500                                  |
| Labels                           | Geist sans         | 11px                           | Uppercase, letter-spacing 0.18em, muted          |

**Shape**

- **Primary button:** gold background, black text, a right arrow, radius 2px, 44px tall.
- **Secondary button:** 1px warm-white border at 24%, transparent background.
- **Cards and panels:** `--ink-raised`, 1px `--line` border, radius 2px.
- **Glow:** a soft gold arch behind the featured garment, made with a radial gradient. No other glow
  or heavy shadow.
- **Spacing:** 4px grid. Page side padding 56px on desktop and 20px on phones.

## 5. Motion

Calm, with no bouncing. All springs are critically damped.

| Use                                  | Timing                                         |
| ------------------------------------ | ---------------------------------------------- |
| UI fades and slides                  | 200–350ms, `cubic-bezier(.2,.8,.2,1)`          |
| Cart drawer                          | 350ms; the page behind darkens and blurs       |
| Camera ease-in on the rack           | 900ms                                          |
| Viewer snap to 0°, 90°, 180° or 270° | 600ms, damped                                  |
| Hover lift on the rack               | 6cm upward, 250ms                              |
| Checkout step change                 | 250ms fade and 12px slide                      |
| Gold checkmark                       | Circle draws, then the tick: 900ms, plays once |

- **Libraries:** Framer Motion (installed) for the UI. React Three Fiber 9 and Drei 10 for 3D. No GSAP.
- **Reduced motion:** fades only. No camera flight, lift or auto-turning.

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

### Home hero

- **Left column:**
  - Serif headline "Off the rack, / never ordinary." with a gold full stop.
  - One line: "Streetwear for the bold."
  - Gold "Shop the Collection →" button.
  - Bottom left: counter "01 / 10" with ← → arrows (10 = the real number on the rack).
- **Right two-thirds:** the 3D rack with a gold glow arch behind it. Products are lit from the side.
  - Low-end phones get the simple 2D rack.
  - Until 3D models exist, products hang as flat photo cards.
- **Far right:** "Scroll down" mouse icon.

### Product page

- **Top left:** ← back arrow.
- **Left:** a column of 4 thumbnails. They come from the product's photos, plus a "3D" thumbnail
  when the product has a model.
- **Centre:** the viewer inside a gold arch:
  - With a model: the 3D viewer. Drag to rotate; front, side, back and side buttons; reset.
  - Without a model: the selected photo.
- **Right column:**
  - Serif name, ₹ price, "★ 4.8 (12 reviews)" from the real rating, and a short description.
  - Colour: round swatches.
  - Size: square boxes. Sold-out sizes are crossed out.
  - Quantity stepper.
  - Gold "Add to Bag →" button and a square heart (wishlist) button.
  - A row of small icons: "Free shipping over ₹999" (from the API) and "Secure payment".
  - Below: Details and Shipping, as open-and-close sections.

### Shop

- **Left sidebar "Filter"**, with "Clear all":
  - Category
  - Size
  - Price in ₹
  - In stock only
- **Main:** serif heading "Our Collection." and a "Sort by" menu (Newest, Price low to high, Price high
  to low, Rating).
- **Grid:** 4 cards per row on desktop, 2 on phones. Each card has the photo, name, a heart button and
  the ₹ price.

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
- The rack image on the right with a gold ring.
- Footer line: "Thank you for shopping with us."

### Account, wishlist and orders

- Same dark cards and serif headings. Orders show a status timeline with gold dots.

### Footer

- Wordmark and tagline.
- Links: Shop, Cart, My account, Orders.
- "Thank you for shopping with us." and "© Genze Fashion".

## 7. Components and files

All paths are under `apps/web/src/`.

| Component                                 | File                                                          |
| ----------------------------------------- | ------------------------------------------------------------- |
| Brand config                              | `config/store.ts`                                             |
| Icons (small inline SVGs, no new package) | `components/store/icons.tsx`                                  |
| Navbar                                    | `components/store/Header.tsx`                                 |
| Footer                                    | `components/store/Footer.tsx`                                 |
| Home hero                                 | `components/store/Hero.tsx`                                   |
| Simple 2D rack                            | `components/store/rack/FlatRack.tsx`                          |
| 3D rack                                   | `components/three/RackScene.tsx`                              |
| 3D viewer                                 | `components/three/ProductViewer.tsx`                          |
| Photo viewer                              | `components/store/product/PhotoViewer.tsx`                    |
| Product page parts                        | `components/store/product/ProductPage.tsx`, `ProductInfo.tsx` |
| Shop filters                              | `components/store/shop/FilterSidebar.tsx`                     |
| Cart drawer                               | `components/store/bag/BagDrawer.tsx`                          |
| Checkout steps                            | `components/store/checkout/Steps.tsx`, `OrderSummary.tsx`     |
| Gold checkmark                            | `components/store/SuccessCheck.tsx`                           |

The existing `CartProvider`, `AuthProvider`, `api()` and checkout logic are reused. `SiteHeader.tsx`
stays for the admin panel.

## 8. 3D details

- **Rack scene:**
  - A black metal frame rack.
  - Hoodies hang 0.45m apart.
  - Lights: warm environment light plus two gold rim lights from behind.
  - A dark reflective floor.
- **Browsing:** drag or swipe moves along the rail. The arrows step one piece. Hover lifts a piece.
- **Opening a piece:** click brings the hoodie forward and the camera eases in, then the product page
  opens.
- **Viewer:** turns left and right only. The garment and hanger turn together. Snap buttons and
  reset.
- **Speed:**
  - Three.js loads only on pages that use it, after the page shows, with a 2D placeholder first.
  - Models are compressed (Draco and Meshopt), cached, and loaded as needed.
  - Pixel ratio is capped at 1.5, and the scene stops drawing while off screen.
- **Low-end check:** the simple 2D rack is used when there is no WebGL, 4GB of memory or less, or 4
  processor cores or fewer.

## 9. API, database and admin changes

| Change                                                                                        | Why                                                      |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Prisma: optional `Product.modelUrl`, with a migration                                         | Each product's 3D model link                             |
| Admin: "3D model (.glb)" upload or link, and a "Missing 3D model" filter                      | Add models and see which are missing                     |
| Cloudinary: a separate signature for `.glb` raw uploads, max 15 MB                            | Today's signature accepts images only                    |
| `ProductCard` and `ProductDetail` gain `modelUrl`, `sideImageUrl` and `colorName` (read-only) | The rack and the viewer need them without extra requests |
| `GET /store-info` (read-only) → `{ freeShippingAbovePaise, shippingFeePaise }`                | Shipping text from the API's real settings               |
| `CartView.delivery` (read-only)                                                               | The drawer shows the API's shipping amount               |

## 10. Models and photos you need to supply

- **Per hoodie, one `.glb` file:**
  - Garment and hanger together, real size in metres.
  - The hook's top at (0, 0, 0), with the garment hanging down −Y and facing +Z.
  - Under 15 MB, ideally under 5 MB, Draco-compressed.
  - Textures 2048px or smaller.
  - File names like `01-flame.glb`.
- **Photos per hoodie:** front, side, back and one detail shot. They are used for thumbnails, cards,
  the cart and emails. Use the same dark background for all of them.

## 11. Mobile (below 768px)

- **Navbar:** menu, wordmark, bag.
- **Hero:** headline on top, rack below. Swipe the rack; tap a piece to open it.
- **Product page:**
  - Viewer on top (touch to rotate), with thumbnails in a row under it.
  - Information below.
  - A sticky Add to Bag bar.
- **Shop:** the filters open from a "Filter" button.
- **Cart drawer:** full width. Checkout steps run across the top.
- **Touch targets:** at least 44px.

## 12. Build steps (one commit each)

After each step: run type check, lint and tests, then explain what to look at on localhost:3000.

1. Dark theme, fonts, colours, navbar and footer.
2. Hoodie seed data.
3. Database and API: `modelUrl`, read-only fields, `/store-info`, model upload in Admin, tests.
4. Cart drawer.
5. Home hero with the simple 2D rack.
6. 3D rack.
7. Product page: thumbnails, viewer and info column.
8. Shop grid and filters.
9. Checkout steps and order confirmation.
10. Account, wishlist and order timeline.
11. Mobile, reduced motion, speed and accessibility pass, README.
