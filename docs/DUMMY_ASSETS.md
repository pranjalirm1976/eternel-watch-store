# Dummy photos (testing only)

Everything listed here is **dummy**: it exists only so the shop can be tested end to end before
real products are photographed. The 10 dummy hoodies are added by `npm run db:seed` in development
(never in production unless `SEED_HOODIES=true`) and removed, with their photos, by
`npm run db:clear-dummy`.

Rules: no images copied from brand or shop websites, and never a flipped or mirrored photo shown
as another view. Cloudinary is not set up yet, so the files live in `apps/web/public/dummy` and
the products link to them with site paths (`/dummy/…`). Real products should be uploaded through
Admin.

## Where the photos go

`apps/web/public/dummy/<product-slug>/`, up to four per hoodie, named `front`, `side`, `back` and
`detail` (`.jpg`, `.jpeg`, `.png` or `.webp`). Front and side are what the 90° hanger turn uses.
Run `npm run db:seed` afterwards: it attaches what it finds, in that order, and never replaces a
photo added in Admin. Until then the hoodies keep their grey placeholder images.

Slugs: `flame-hoodie`, `piped-zip-hoodie`, `floral-hoodie`, `acid-wash-hoodie`, `moto-zip-hoodie`,
`star-hoodie`, `wave-hoodie`, `blossom-hoodie`, `track-hoodie`, `patchwork-hoodie`.

## Sources

**Not added yet.** Allowed sources: Unsplash or Pexels only, with a hoodie shown plainly (no
visible brand logo). Record each one here:

| Product | View | File | Source link | Photographer | Licence |
| ------- | ---- | ---- | ----------- | ------------ | ------- |
| —       | —    | —    | —           | —            | —       |
