# Dummy products and photos (testing only)

Everything listed here is **dummy**: it exists only so the shop can be tested end to end before
real products are photographed. The dummy products are added by `npm run db:seed` in development
(never in production unless `SEED_HOODIES=true`) and removed, with every file below, by
`npm run db:clear-dummy`.

- **Products:** 2 hoodies, 2 jeans, 1 shirt and 3 jackets, each with a real photo and made-up
  neutral copy
  (`apps/api/prisma/hoodies.ts`, `apps/api/prisma/dummy-catalog.ts`). Each of the 4 categories is
  ticked "Show on homepage", so the hero has 4 slides.
- **Files:** `apps/web/public/dummy/<product-slug>/`, named `front`, `side`, `back` or `detail`.
  The seed attaches them in that order (front = cover, side = the photo the hanger turn uses), and
  never replaces a photo added in Admin. Cloudinary is not set up yet, so the products link to
  these files with site paths (`/dummy/…`).

Rules: real photos only, either supplied by the shop owner or from Unsplash or Pexels, never from
brand or shop websites. No drawings or placeholder images. Never a flipped or mirrored photo shown
as another view.

## Real photos (backgrounds removed)

The backgrounds were removed with [rembg](https://github.com/danielgatis/rembg) (model
`isnet-general-use`; `birefnet-general` for the dark hoodie and leather jacket, where the first
model lost a sleeve against the dark background), then each garment was cropped and centred on a transparent 960 × 1200
canvas and saved as WebP.

| Product                      | File                                      | Source                                                                                                             | Photographer | Licence           |
| ---------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------ | ----------------- |
| Blossom hoodie               | `blossom-hoodie/front.webp`               | [Pexels 37468338](https://www.pexels.com/photo/blue-hoodie-on-minimalist-background-for-fashion-display-37468338/) | McFollis     | Pexels License    |
| Straight indigo jeans        | `straight-indigo-jeans/front.webp`        | [Unsplash nC4-PXzKZcI](https://unsplash.com/photos/jeans-hang-on-a-wooden-hanger-nC4-PXzKZcI)                      | Pesce Huang  | Unsplash License  |
| Raw denim jacket             | `raw-denim-jacket/front.webp`             | [Unsplash QRN47la37gw](https://unsplash.com/photos/blue-denim-button-up-jacket-QRN47la37gw)                        | Caio Coelho  | Unsplash License  |
| White oxford shirt           | `white-oxford-shirt/front.webp`           | [Pexels 22441292](https://www.pexels.com/photo/shirt-on-hanger-on-branch-22441292/)                                | Dayong Tien  | Pexels License    |
| Light-wash denim jacket      | `light-wash-denim-jacket/side.webp`       | [Unsplash \_BDBEP0ePQc](https://unsplash.com/photos/_BDBEP0ePQc)                                                   | kemal alkan  | Unsplash License  |
| Black oversized hoodie       | `black-oversized-hoodie/front.webp`       | Supplied by the shop owner                                                                                         | —            | Owner's own image |
| Vintage wash wide jeans      | `vintage-wash-wide-jeans/front.webp`      | Supplied by the shop owner                                                                                         | —            | Owner's own image |
| Black leather varsity jacket | `black-leather-varsity-jacket/front.webp` | Supplied by the shop owner                                                                                         | —            | Owner's own image |

Notes:

- The blue hoodie photo is royal blue with a printed word on the chest; the seeded Blossom hoodie
  is described as sky blue with embroidery. It is the closest match found, not an exact one.
  Neighbouring photos from the same shoot (Pexels 37468337, 37468339) show the same hoodie, but
  only from the front.
- The denim jacket photo still shows the top of its own hanger inside the collar.
- The white shirt photo is a short-sleeved linen shirt with a band collar, not a long-sleeved
  oxford. The branch it hung from was cropped off; its wooden hanger is still visible.
- The three owner-supplied images carry an AI-image sparkle mark (bottom right), so they look
  AI-generated; the mark was in the background and is not in the cut-outs. Replace them with
  photos of the real garments before launch.
- The light-wash jacket photo is a **side view only** (it hangs side-on on a door, with a sherpa
  collar). No front photo of the same jacket was found, so it is the product's only photo.

### Missing side photos

Only **Light-wash denim jacket** has a real side photo, and it has no matching front. None of the
free Unsplash or Pexels photos found shows the same garment from both the front and the side
cleanly, so no product can turn on a real photo pair yet. These products hang without turning and
only sway on hover, as designed:

- Front only, no side: Black oversized hoodie, Blossom hoodie, Vintage wash wide jeans, Straight
  indigo jeans, White oxford shirt, Black leather varsity jacket, Raw denim jacket.
- Side only, no front: Light-wash denim jacket.

### Tried and not used

| Photo                                                                                                                                                                                                                                               | Why not                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Pexels [9594669](https://www.pexels.com/photo/fashion-shopping-indoors-no-people-9594669/) + [9594679](https://www.pexels.com/photo/hoodie-sweaters-hanged-on-a-clothes-rack-9594679/) (Ron Lach)                                                   | A real front + side pair of a sage hoodie, but rack poles cross the hoodie in both photos, so the background could not be removed cleanly |
| Unsplash [kJXGTOY1wLQ](https://unsplash.com/photos/kJXGTOY1wLQ) (Mediamodifier), white hoodie                                                                                                                                                       | The right sleeve overlaps the jeans beside it, so the cut-out lost the sleeve                                                             |
| Unsplash [nsRBbE6-YLs](https://unsplash.com/photos/black-leather-zip-up-jacket-on-white-textile-nsRBbE6-YLs) (Lea Øchel), black jacket                                                                                                              | The photo crops the jacket; no whole garment                                                                                              |
| Unsplash [nAJEr8KlUnE](https://unsplash.com/photos/white-dress-shirt-hanged-on-brown-wooden-clothes-hanger-nAJEr8KlUnE) (Parker Coffman), [ugueUWRyRs0](https://unsplash.com/photos/gray-and-black-plaid-shirt-ugueUWRyRs0) (hessam nabavi), shirts | Other clothes around the shirt; the cut-out failed                                                                                        |
| Pexels 5727047                                                                                                                                                                                                                                      | Shows a brand logo                                                                                                                        |
| Pexels [13381986](https://www.pexels.com/photo/gray-button-up-shirt-hanging-near-white-wall-13381986/) (Fahmi Garna), [13094233](https://www.pexels.com/photo/gray-shirt-hanging-on-a-clothes-hanger-13094233/), grey shirts                        | Grey shirt on a grey-white wall; the cut-out kept only the collar                                                                         |
| Pexels [13662420](https://www.pexels.com/photo/blue-denim-jacket-hanging-on-the-wall-13662420/), [13662660](https://www.pexels.com/photo/blue-denim-jeans-hanging-on-the-wall-13662660/) (arturoaez225)                                             | The garment is cropped by the frame                                                                                                       |
| Pexels [28576622](https://www.pexels.com/photo/minimalist-white-shirt-hanging-on-hanger-28576622/)                                                                                                                                                  | A hand holds the shirt                                                                                                                    |

## Removed drawing-only products

Earlier seeds added 14 more dummy products that had only placeholder drawings (9 hoodies, Washed
black jeans, Grey wash jeans, Grey check shirt, Black poplin shirt, Black biker jacket). They and
the drawings are gone: `npm run db:seed` deletes them from a database that still has them
(`RETIRED_DUMMY_SLUGS` in `apps/api/prisma/dummy-catalog.ts`), or archives one that is already in
an order.

## Adding better photos

Save a front and a side photo as `apps/web/public/dummy/<product-slug>/front.webp` and `side.webp`
(transparent, garment only), then run `npm run db:seed`. Add a row above with the source,
photographer and licence.
