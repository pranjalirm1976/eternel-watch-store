/**
 * The first collection: 10 hoodies, sizes XS to XL, 30 of each. Safe to run again: a hoodie
 * is created only when its slug is missing, so later edits in Admin are never overwritten.
 *
 * Copy is deliberately neutral: no claims about fabric weight, handwork or numbers made
 * until the owner confirms them. Photos are placeholders to replace in Admin.
 */
import type { PrismaClient } from '../src/generated/prisma/client';

const SIZES = ['XS', 'S', 'M', 'L', 'XL'] as const;
const STOCK_PER_SIZE = 30;

/** GST on clothing: 18% when the price is above ₹2,500, otherwise 5%. To be confirmed by the accountant. */
export const hoodieGstRate = (pricePaise: number) => (pricePaise > 250_000 ? 18 : 5);

export interface Hoodie {
  code: string;
  title: string;
  colour: string;
  hex: string;
  pricePaise: number;
  summary: string;
  features: [string, string];
}

export const HOODIES: Hoodie[] = [
  {
    code: 'FLAME',
    title: 'Flame hoodie',
    colour: 'Jet black',
    hex: '#141414',
    pricePaise: 299_900,
    summary: 'Black hoodie with a flame pattern pressed tone on tone.',
    features: ['Tonal flame pattern', 'Pullover'],
  },
  {
    code: 'PIPED',
    title: 'Piped zip hoodie',
    colour: 'Bone',
    hex: '#E9E4D8',
    pricePaise: 279_900,
    summary: 'Off-white zip-up with a fine black line down each sleeve.',
    features: ['Black sleeve piping', 'Full zip'],
  },
  {
    code: 'FLORAL',
    title: 'Floral hoodie',
    colour: 'Forest green',
    hex: '#1F4530',
    pricePaise: 349_900,
    summary: 'Deep green with cream flowers embroidered along one sleeve.',
    features: ['Cream flower embroidery', 'Pullover'],
  },
  {
    code: 'ACID',
    title: 'Acid wash hoodie',
    colour: 'Stone grey',
    hex: '#7A7A78',
    pricePaise: 319_900,
    summary: 'Grey acid wash with patchwork panels.',
    features: ['Acid wash finish', 'Patchwork panels'],
  },
  {
    code: 'MOTO',
    title: 'Moto zip hoodie',
    colour: 'Burgundy / cream',
    hex: '#6D0F2A',
    pricePaise: 399_900,
    summary: 'Burgundy zip-up with cream panels and studs.',
    features: ['Cream panels and studs', 'Full zip'],
  },
  {
    code: 'STAR',
    title: 'Star hoodie',
    colour: 'Washed black',
    hex: '#222225',
    pricePaise: 379_900,
    summary: 'Washed black with silver rhinestone stars.',
    features: ['Rhinestone stars', 'Pullover'],
  },
  {
    code: 'WAVE',
    title: 'Wave hoodie',
    colour: 'Chocolate / cream',
    hex: '#432A21',
    pricePaise: 289_900,
    summary: 'Chocolate and cream colour block split by a curved seam.',
    features: ['Curved colour block', 'Pullover'],
  },
  {
    code: 'BLOSSOM',
    title: 'Blossom hoodie',
    colour: 'Sky blue',
    hex: '#8AA8C8',
    pricePaise: 359_900,
    summary: 'Light blue with cherry blossom embroidered on the sleeve.',
    features: ['Blossom sleeve embroidery', 'Pullover'],
  },
  {
    code: 'TRACK',
    title: 'Track hoodie',
    colour: 'Navy',
    hex: '#1A2442',
    pricePaise: 249_900,
    summary: 'Navy with contrast white stripes down the sleeves.',
    features: ['White sleeve stripes', 'Pullover'],
  },
  {
    code: 'PATCH',
    title: 'Patchwork hoodie',
    colour: 'Sand',
    hex: '#CDBDA2',
    pricePaise: 329_900,
    summary: 'Sand beige with raw patchwork seams left on show.',
    features: ['Raw patchwork seams', 'Pullover'],
  },
];

export const slugOf = (h: Hoodie) => h.title.toLowerCase().replaceAll(' ', '-');

const placeholder = (h: Hoodie, view: string) =>
  `https://placehold.co/1200x1500/171717/C9A568/png?text=${encodeURIComponent(`${h.title}\n${view}`)}`;

/** A short paragraph, a blank line, then one "- " line per feature. Editable in Admin. */
const describe = (h: Hoodie, sizes: readonly string[]) =>
  [
    h.summary,
    '',
    ...[...h.features, `Sizes ${sizes[0]} to ${sizes.at(-1)}`].map((f) => `- ${f}`),
  ].join('\n');

/** A category of seeded products: the hoodies, or one of the dummy ranges in dummy-catalog.ts. */
export interface Range {
  name: string;
  slug: string;
  /** Homepage hero slide order (Admin can change it). */
  sortOrder: number;
  /** SKUs look like `<prefix>-<code>-<size>`. */
  skuPrefix: string;
  sizes: readonly string[];
  items: Hoodie[];
}

export const HOODIE_RANGE: Range = {
  name: 'Hoodies',
  slug: 'hoodies',
  sortOrder: 1,
  skuPrefix: 'HD',
  sizes: SIZES,
  items: HOODIES,
};

/** Returns how many hoodies were created (0 when they all exist already). */
export const seedHoodies = (prisma: PrismaClient) => seedRange(prisma, HOODIE_RANGE);

/**
 * Creates the category (shown on the homepage) when it is missing, then each product whose
 * slug is missing. Nothing that exists is changed, so edits in Admin are kept.
 */
export async function seedRange(prisma: PrismaClient, range: Range): Promise<number> {
  const category = await prisma.category.upsert({
    where: { slug: range.slug },
    create: {
      name: range.name,
      slug: range.slug,
      sortOrder: range.sortOrder,
      showOnHome: true,
    },
    update: {},
  });

  // The rack shows the newest first, so the first item gets the latest time.
  const now = Date.now();
  let created = 0;
  for (const [index, h] of range.items.entries()) {
    const slug = slugOf(h);
    if (await prisma.product.findUnique({ where: { slug } })) continue;

    await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          title: h.title,
          slug,
          description: describe(h, range.sizes),
          brand: 'Genze Fashion',
          categoryId: category.id,
          status: 'ACTIVE',
          isFeatured: true,
          gstRate: hoodieGstRate(h.pricePaise),
          createdAt: new Date(now - index * 60_000),
          colors: { create: { name: h.colour, hexCode: h.hex } },
        },
        include: { colors: true },
      });
      const colorId = product.colors[0]!.id;

      await tx.productImage.createMany({
        data: ['Front', 'Side'].map((view, position) => ({
          productId: product.id,
          colorId: null,
          publicId: '',
          url: placeholder(h, view),
          alt: `${h.title}, ${view.toLowerCase()} (placeholder photo)`,
          width: 1200,
          height: 1500,
          position,
        })),
      });

      for (const size of range.sizes) {
        const variant = await tx.productVariant.create({
          data: {
            productId: product.id,
            colorId,
            size,
            sku: `${range.skuPrefix}-${h.code}-${size}`,
            pricePaise: h.pricePaise,
            stock: STOCK_PER_SIZE,
          },
        });
        // Every stock change has a reason on record, including the first delivery.
        await tx.inventoryMovement.create({
          data: {
            variantId: variant.id,
            change: STOCK_PER_SIZE,
            reason: 'RESTOCK',
            note: 'Starting stock (seed)',
          },
        });
      }
    });
    created++;
  }
  return created;
}
