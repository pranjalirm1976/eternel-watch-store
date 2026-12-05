# Dummy assets (testing only)

Everything listed here is **dummy**: it exists only so the shop can be tested end to end
before real products are photographed and modelled. It is added by `npm run db:seed` in
development (never in production unless `SEED_HOODIES=true`) and removed by
`npm run db:clear-dummy`.

Rules: no images or models copied from brand or shop websites, and no fake 3D made from
flipped photos. Cloudinary is not set up yet, so the files live in `apps/web/public` and
the products link to them with site paths (`/dummy/…`, `/models/…`). Real products should
be uploaded through Admin.

## 3D models (`apps/web/public/models`)

| File                                        | Used by                   | Source                                                                                               | Licence                                                   | Credit                                            |
| ------------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------- |
| `dummy-procedural-piped-zip-hoodie.glb`     | Piped zip hoodie          | Made from code: `apps/web/scripts/make-dummy-hoodie.mjs`                                             | Own work, no restrictions                                 | —                                                 |
| `dummy-procedural-wave-hoodie.glb`          | Wave hoodie               | Same script                                                                                          | Own work                                                  | —                                                 |
| `dummy-procedural-track-hoodie.glb`         | Track hoodie              | Same script                                                                                          | Own work                                                  | —                                                 |
| `dummy-sketchfab-obridje-hoodie.glb`        | Flame hoodie, Star hoodie | [HOODIE by Obridje](https://sketchfab.com/3d-models/hoodie-ab78848ab3404a2e877929d5f8774c54)         | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | "HOODIE" by Obridje, Sketchfab, CC BY 4.0         |
| `dummy-sketchfab-shoyox-hoodie.glb`         | Acid wash hoodie          | [Hoodie by ShoyoX](https://sketchfab.com/3d-models/hoodie-2c674228f1e946b5b8f508f8f818e130)          | CC BY 4.0                                                 | "Hoodie" by ShoyoX, Sketchfab, CC BY 4.0          |
| `dummy-sketchfab-virtualpandora-hoodie.glb` | Patchwork hoodie          | [Hoodie by Virtual Pandora](https://sketchfab.com/3d-models/hoodie-97611a53e3b846f69e0655b210f72b2f) | CC BY 4.0                                                 | "Hoodie" by Virtual Pandora, Sketchfab, CC BY 4.0 |

Floral, Moto zip and Blossom have no model on purpose, so the photo fallback can be tested.

The procedural models are simple shapes (about 270 KB each): a hoodie on a hanger, laid out as
DESIGN.md section 10 asks (hook top at 0,0,0, hanging down, facing the front). Rebuild them with
`node apps/web/scripts/make-dummy-hoodie.mjs`.

### The Sketchfab models: download them yourself

Sketchfab needs a signed-in account to download, so these are **not in the repo yet**. For each:

1. Open the link above and sign in.
2. Click **Download 3D Model** and choose **glTF Binary (.glb)** (the "Autoconverted format"
   option is fine). Check the licence shown is CC Attribution.
3. Save it in `apps/web/public/models/` under the exact file name in the table.
4. Keep it under 15 MB (the ShoyoX one is about 14.4 MB).
5. Run `npm run db:seed`. It links the files that are present and reports how many.

CC BY 4.0 means the author must be credited wherever the model is shown. These are dummy
models and will be removed before launch; if any is kept, add its credit line to the site.
The models come without a hanger; they may not match the hoodie colours exactly.

## Photos (`apps/web/public/dummy/<product-slug>/`)

**Not added yet.** Each hoodie can take up to four photos named `front`, `side`, `back` and
`detail` (`.jpg`, `.jpeg`, `.png` or `.webp`); the seed attaches what it finds, in that order.
Until then the hoodies keep their grey placeholder images.

Allowed sources: Unsplash or Pexels only, with a hoodie shown plainly (no visible brand logo).
Record each one here:

| Product | View | File | Source link | Photographer | Licence |
| ------- | ---- | ---- | ----------- | ------------ | ------- |
| —       | —    | —    | —           | —            | —       |
