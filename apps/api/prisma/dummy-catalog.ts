/**
 * DUMMY ranges for testing the homepage hero slides before real products exist: Jeans, Shirts
 * and Jackets, beside the dummy hoodies. Added by the dev seed only and removed by
 * `npm run db:clear-dummy`. Copy is neutral and made up; photos are in docs/DUMMY_ASSETS.md.
 */
import type { PrismaClient } from '../src/generated/prisma/client';
import { HOODIE_RANGE, seedRange, slugOf, type Range } from './hoodies';

export const JEANS: Range = {
  name: 'Jeans',
  slug: 'jeans',
  sortOrder: 2,
  skuPrefix: 'JN',
  sizes: ['28', '30', '32', '34', '36'],
  items: [
    {
      code: 'VINTAGE',
      title: 'Vintage wash wide jeans',
      colour: 'Vintage wash',
      hex: '#5E6A6E',
      pricePaise: 259_900,
      summary: 'Wide-leg jeans in a faded vintage wash with light distressing.',
      features: ['Wide leg', 'Distressed details'],
    },
    {
      code: 'INDIGO',
      title: 'Straight indigo jeans',
      colour: 'Mid indigo',
      hex: '#3B5878',
      pricePaise: 229_900,
      summary: 'Straight-leg jeans in a mid indigo wash.',
      features: ['Straight leg', 'Five pockets'],
    },
  ],
};

export const SHIRTS: Range = {
  name: 'Shirts',
  slug: 'shirts',
  sortOrder: 3,
  skuPrefix: 'SH',
  sizes: ['XS', 'S', 'M', 'L', 'XL'],
  items: [
    {
      code: 'OXFORD',
      title: 'White oxford shirt',
      colour: 'White',
      hex: '#F2F0EA',
      pricePaise: 179_900,
      summary: 'A plain white shirt with a button-down collar.',
      features: ['Button-down collar', 'Long sleeves'],
    },
  ],
};

export const JACKETS: Range = {
  name: 'Jackets',
  slug: 'jackets',
  sortOrder: 4,
  skuPrefix: 'JK',
  sizes: ['XS', 'S', 'M', 'L', 'XL'],
  items: [
    {
      code: 'VARSITY',
      title: 'Black leather varsity jacket',
      colour: 'Black / tan',
      hex: '#151312',
      pricePaise: 799_900,
      summary: 'Black leather jacket with a tan collar, cuffs and trims.',
      features: ['Tan contrast trims', 'Snap front'],
    },
    {
      code: 'RAW',
      title: 'Raw denim jacket',
      colour: 'Raw indigo',
      hex: '#23324A',
      pricePaise: 399_900,
      summary: 'Dark denim jacket with a contrast collar.',
      features: ['Contrast collar', 'Button front'],
    },
    {
      code: 'LIGHT',
      title: 'Light wash denim jacket',
      colour: 'Light wash',
      hex: '#7F9DBB',
      pricePaise: 349_900,
      summary: 'Light wash denim jacket, easy fit.',
      features: ['Easy fit', 'Button front'],
    },
  ],
};

/** The dummy ranges besides the hoodies, in homepage order. */
export const EXTRA_RANGES = [JEANS, SHIRTS, JACKETS];
export const DUMMY_RANGES = [HOODIE_RANGE, ...EXTRA_RANGES];

export const DUMMY_SLUGS = DUMMY_RANGES.flatMap((r) => r.items.map(slugOf));

/**
 * Dummy products from earlier seeds that only ever had placeholder drawings. The seed removes
 * them from databases that still have them (archived instead if they are in an order).
 */
export const RETIRED_DUMMY_SLUGS = [
  'flame-hoodie',
  'piped-zip-hoodie',
  'floral-hoodie',
  'acid-wash-hoodie',
  'moto-zip-hoodie',
  'star-hoodie',
  'wave-hoodie',
  'track-hoodie',
  'patchwork-hoodie',
  'washed-black-jeans',
  'grey-wash-jeans',
  'grey-check-shirt',
  'black-poplin-shirt',
  'black-biker-jacket',
];
export const DUMMY_CATEGORY_SLUGS = DUMMY_RANGES.map((r) => r.slug);

/** Returns how many dummy jeans, shirts and jackets were created. */
export async function seedExtraRanges(prisma: PrismaClient) {
  let created = 0;
  for (const range of EXTRA_RANGES) created += await seedRange(prisma, range);
  return created;
}
