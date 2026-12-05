# Dummy products and photos (testing only)

Everything listed here is **dummy**: it exists only so the shop can be tested end to end before
real products are photographed. The dummy products are added by `npm run db:seed` in development
(never in production unless `SEED_HOODIES=true`) and removed, with every file below, by
`npm run db:clear-dummy`.

- **Products:** 10 hoodies, 3 jeans, 3 shirts and 3 jackets, with made-up neutral copy
  (`apps/api/prisma/hoodies.ts`, `apps/api/prisma/dummy-catalog.ts`). Each of the 4 categories is
  ticked "Show on homepage", so the hero has 4 slides.
- **Files:** `apps/web/public/dummy/<product-slug>/`, named `front`, `side`, `back` or `detail`.
  The seed attaches them in that order (front = cover, side = the photo the hanger turn uses), and
  never replaces a photo added in Admin. Cloudinary is not set up yet, so the products link to
  these files with site paths (`/dummy/…`).

Rules: photos only from Unsplash or Pexels, never from brand or shop websites; never a flipped or
mirrored photo shown as another view.

## Real photos (backgrounds removed)

The backgrounds were removed with [rembg](https://github.com/danielgatis/rembg) (model
`isnet-general-use`), then each garment was cropped and centred on a transparent 960 × 1200
canvas and saved as WebP.

| Product               | File                               | Source                                                                                                             | Photographer | Licence          |
| --------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------ | ---------------- |
| Blossom hoodie        | `blossom-hoodie/front.webp`        | [Pexels 37468338](https://www.pexels.com/photo/blue-hoodie-on-minimalist-background-for-fashion-display-37468338/) | McFollis     | Pexels License   |
| Straight indigo jeans | `straight-indigo-jeans/front.webp` | [Unsplash nC4-PXzKZcI](https://unsplash.com/photos/jeans-hang-on-a-wooden-hanger-nC4-PXzKZcI)                      | Pesce Huang  | Unsplash License |
| Raw denim jacket      | `raw-denim-jacket/front.webp`      | [Unsplash QRN47la37gw](https://unsplash.com/photos/blue-denim-button-up-jacket-QRN47la37gw)                        | Caio Coelho  | Unsplash License |

Notes:

- The blue hoodie photo is royal blue with a printed word on the chest; the seeded Blossom hoodie
  is described as sky blue with embroidery. It is the closest match found, not an exact one.
- The denim jacket photo still shows the top of its own hanger inside the collar.

### Missing side photos

**No product has a real side photo.** None of the free Unsplash or Pexels photos found shows the
same garment from the front and from the side cleanly. So these three products hang facing you and
only sway on hover (no turn), as designed: Blossom hoodie, Straight indigo jeans, Raw denim jacket.

### Tried and not used

| Photo                                                                                                                                                                                                                                               | Why not                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Pexels [9594669](https://www.pexels.com/photo/fashion-shopping-indoors-no-people-9594669/) + [9594679](https://www.pexels.com/photo/hoodie-sweaters-hanged-on-a-clothes-rack-9594679/) (Ron Lach)                                                   | A real front + side pair of a sage hoodie, but rack poles cross the hoodie in both photos, so the background could not be removed cleanly |
| Unsplash [kJXGTOY1wLQ](https://unsplash.com/photos/kJXGTOY1wLQ) (Mediamodifier), white hoodie                                                                                                                                                       | The right sleeve overlaps the jeans beside it, so the cut-out lost the sleeve                                                             |
| Unsplash [nsRBbE6-YLs](https://unsplash.com/photos/black-leather-zip-up-jacket-on-white-textile-nsRBbE6-YLs) (Lea Øchel), black jacket                                                                                                              | The photo crops the jacket; no whole garment                                                                                              |
| Unsplash [nAJEr8KlUnE](https://unsplash.com/photos/white-dress-shirt-hanged-on-brown-wooden-clothes-hanger-nAJEr8KlUnE) (Parker Coffman), [ugueUWRyRs0](https://unsplash.com/photos/gray-and-black-plaid-shirt-ugueUWRyRs0) (hessam nabavi), shirts | Other clothes around the shirt; the cut-out failed                                                                                        |
| Pexels 5727047                                                                                                                                                                                                                                      | Shows a brand logo                                                                                                                        |

## Placeholder drawings

The other 16 dummy products (9 hoodies, 2 jeans, 3 shirts, 2 jackets) get **placeholder
drawings** instead of photos: `front.svg` and `side.svg`, a flat silhouette in the
product's colour marked "PLACEHOLDER". The side is a separate side-profile drawing, never a
mirrored front, so the 90° turn can be tried on these products. They are generated by
`apps/api/prisma/dummy-placeholders.ts` (own work, no licence needed) only for products that have
no photo file at all, so a real photo is never paired with a drawing.

## Adding better photos

Save a front and a side photo as `apps/web/public/dummy/<product-slug>/front.webp` and `side.webp`
(transparent, garment only), delete that folder's `.svg` files, then run `npm run db:seed`. Add a
row above with the source, photographer and licence.
