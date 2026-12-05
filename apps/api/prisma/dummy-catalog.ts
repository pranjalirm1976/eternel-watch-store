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
      code: 'INDIGO',
      title: 'Straight indigo jeans',
      colour: 'Mid indigo',
      hex: '#3B5878',
      pricePaise: 229_900,
      summary: 'Straight-leg jeans in a mid indigo wash.',
      features: ['Straight leg', 'Five pockets'],
    },
    {
      code: 'BLACK',
      title: 'Washed black jeans',
      colour: 'Washed black',
      hex: '#1E1E20',
      pricePaise: 249_900,
      summary: 'Relaxed jeans in a soft washed black.',
      features: ['Relaxed fit', 'Five pockets'],
    },
    {
      code: 'GREY',
      title: 'Grey wash jeans',
      colour: 'Grey wash',
      hex: '#6E7075',
      pricePaise: 219_900,
      summary: 'Slim jeans in a cool grey wash.',
      features: ['Slim fit', 'Five pockets'],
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
    {
      code: 'CHECK',
      title: 'Grey check shirt',
      colour: 'Grey check',
      hex: '#55585C',
      pricePaise: 189_900,
      summary: 'Grey and black check, cut loose.',
      features: ['Check pattern', 'Long sleeves'],
    },
    {
      code: 'NIGHT',
      title: 'Black poplin shirt',
      colour: 'Black',
      hex: '#121212',
      pricePaise: 199_900,
      summary: 'A clean black shirt with a point collar.',
      features: ['Point collar', 'Long sleeves'],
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
      code: 'RAW',
      title: 'Raw denim jacket',
      colour: 'Raw indigo',
      hex: '#23324A',
      pricePaise: 399_900,
      summary: 'Dark denim jacket with a contrast collar.',
      features: ['Contrast collar', 'Button front'],
    },
    {
      code: 'BIKER',
      title: 'Black biker jacket',
      colour: 'Black',
      hex: '#111111',
      pricePaise: 699_900,
      summary: 'Black biker jacket with an off-centre zip.',
      features: ['Off-centre zip', 'Zip pockets'],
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
export const DUMMY_CATEGORY_SLUGS = DUMMY_RANGES.map((r) => r.slug);

/** Returns how many dummy jeans, shirts and jackets were created. */
export async function seedExtraRanges(prisma: PrismaClient) {
  let created = 0;
  for (const range of EXTRA_RANGES) created += await seedRange(prisma, range);
  return created;
}
