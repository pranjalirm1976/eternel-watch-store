# Sample watches and their photos

The demo store's 9 watches are added by `npm run db:seed` (in production only with
`SEED_SAMPLES=true`) and removed, with their photos, by `npm run db:clear-samples`. They are
defined in `apps/api/prisma/watches.ts`.

**What is real and what is not:** the photos are real photographs of real watches, except for the
flagship, ÉTERNEL Chronograph X (see below). The names,
specifications and prices are invented, and so are the brands Norvane, Aurivelle and Kestrane.
ÉTERNEL is this project's own label. The photographed watches were not made by any of them, so
this catalogue is fine for a portfolio demo but must not be used to sell anything.

**Files:** `apps/web/public/watches/<slug>/main.webp` (cover) and `detail.webp` (a closer crop of
the same photo). The only change made is cropping, resizing and saving as WebP.

| Watch                          | Photo (Wikimedia Commons)                                                                                     | Photographer     | Licence |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------- | ---------------- | ------- |
| ÉTERNEL Chronograph Noir       | [Eric Didier 2017](<https://commons.wikimedia.org/wiki/File:Eric_Didier_2017_(Unsplash).jpg>)                 | Eric Didier      | CC0     |
| ÉTERNEL Squelette Pocket Watch | [Timepiece on leather](<https://commons.wikimedia.org/wiki/File:Timepiece_on_leather_(Unsplash).jpg>)         | Ken Lawrence     | CC0     |
| Norvane Fathom 200             | [Mike Petrucci 2016-01-15](<https://commons.wikimedia.org/wiki/File:Mike_Petrucci_2016-01-15_(Unsplash).jpg>) | Mike Petrucci    | CC0     |
| Norvane Monolith               | [JJ Ying 2017-04-13](<https://commons.wikimedia.org/wiki/File:JJ_Ying_2017-04-13_(Unsplash).jpg>)             | JJ Ying          | CC0     |
| Aurivelle Rosée                | [Gold Watch Denim Cuffs](<https://commons.wikimedia.org/wiki/File:Gold_Watch_Denim_Cuffs_(Unsplash).jpg>)     | AJ Garcia        | CC0     |
| ÉTERNEL Meridian Day-Date      | [Elegant business watch](<https://commons.wikimedia.org/wiki/File:Elegant_business_watch_(Unsplash).jpg>)     | rawpixel.com     | CC0     |
| Kestrane Timberline            | [Time Flies](<https://commons.wikimedia.org/wiki/File:Time_Flies_(Unsplash).jpg>)                             | Greg Rakozy      | CC0     |
| Kestrane Ebony                 | [Watch without numbers](<https://commons.wikimedia.org/wiki/File:Watch_without_numbers_(Unsplash).jpg>)       | Bruno Nascimento | CC0     |

CC0 covers the photographer's copyright, not a watchmaker's trademark or design. Photos with a
readable maker's name were rejected (Lorus, Gant, Thomas Sabo, Fossil, Citizen, MVMT, Daniel Wellington and
others). Monolith and Ebony still carry a tiny maker's mark near the hands that cannot be read as
a name.

**ÉTERNEL Chronograph X** exists only as this project's own 3D model
(`apps/web/public/models/eternel-chronograph-x.glb`), so no photograph of it can exist. Its product
page shows the model itself. Its two pictures in lists, the cart and orders, and
`models/eternel-chronograph-x.webp` (shown where 3D is not available), are stills of that model.

Rules for new photos: real photographs only, with a licence that allows this use, no readable
brand, and a row in the table above.
