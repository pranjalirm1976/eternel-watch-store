/**
 * SAMPLE WATCHES for the demo store. ÉTERNEL is this shop's own label; Norvane, Aurivelle and
 * Kestrane are made up. Names, specifications and prices are invented. The photos are real and
 * free to use (docs/SAMPLE_PHOTOS.md), and each description matches what its photo shows. The
 * flagship Chronograph X exists only as our 3D model, so its pictures are stills of that model.
 *
 * Safe to run again: a watch is created only when its slug is missing, so edits made in Admin
 * are never overwritten.
 */
import type { CaseMaterial, Movement, StrapMaterial } from '@shop/shared';
import type { PrismaClient } from '../src/generated/prisma/client';

const STOCK_PER_VARIANT = 8;
/** Watches are taxed at 18%. */
export const WATCH_GST_RATE = 18;
/** Wrist and pocket watches in cases that are not precious metal. */
const WATCH_HSN = '9102';

interface Watch {
  slug: string;
  title: string;
  brand: string;
  /** SKUs look like `<code>-<case size>`. */
  code: string;
  dial: string;
  hex: string;
  /** Case diameters in mm. */
  sizes: readonly number[];
  pricePaise: number;
  summary: string;
  features: readonly string[];
  movement: Movement;
  caseMaterial: CaseMaterial;
  strapMaterial: StrapMaterial;
  crystal: string;
  waterResistanceM: number;
  warrantyMonths: number;
}

interface Range {
  name: string;
  slug: string;
  watches: readonly Watch[];
}

export const WATCH_RANGES: readonly Range[] = [
  {
    name: 'Chronographs and calendars',
    slug: 'chronographs-and-calendars',
    watches: [
      {
        slug: 'chronograph-x', // FLAGSHIP_SLUG in apps/web/src/config/store.ts
        title: 'Chronograph X',
        brand: 'ÉTERNEL',
        code: 'ET-X',
        dial: 'Forest green',
        hex: '#123A26',
        sizes: [41],
        pricePaise: 38_500_000,
        summary:
          'Our flagship: a black titanium case, a deep forest green lacquered dial and an automatic movement on show through the caseback.',
        features: [
          'Domed sapphire crystal',
          'Champagne gold hands and hour markers',
          'Engraved minute scale on the bezel',
          'Exhibition caseback',
          'Black leather strap',
        ],
        movement: 'Automatic',
        caseMaterial: 'Titanium',
        strapMaterial: 'Leather',
        crystal: 'Domed sapphire',
        waterResistanceM: 50,
        warrantyMonths: 60,
      },
      {
        slug: 'chronograph-noir',
        title: 'Chronograph Noir',
        brand: 'ÉTERNEL',
        code: 'ET-NOIR',
        dial: 'Charcoal',
        hex: '#3A3B38',
        sizes: [42],
        pricePaise: 18_500_000,
        summary:
          'A blackened steel chronograph with a charcoal dial, worn on oiled tan leather that darkens with age.',
        features: ['Three sub-dials', 'Baton markers', 'Contrast-stitched strap'],
        movement: 'Automatic',
        caseMaterial: 'Black steel',
        strapMaterial: 'Leather',
        crystal: 'Sapphire',
        waterResistanceM: 100,
        warrantyMonths: 60,
      },
      {
        slug: 'meridian-day-date',
        title: 'Meridian Day-Date',
        brand: 'ÉTERNEL',
        code: 'ET-MERIDIAN',
        dial: 'White',
        hex: '#F1EFE8',
        sizes: [40],
        pricePaise: 9_800_000,
        summary:
          'A classic white dial with gold-tone hands, the weekday on its own small dial and a date window.',
        features: ['Weekday sub-dial', 'Date window', 'Dark embossed strap'],
        movement: 'Automatic',
        caseMaterial: 'Steel',
        strapMaterial: 'Leather',
        crystal: 'Sapphire',
        waterResistanceM: 50,
        warrantyMonths: 60,
      },
    ],
  },
  {
    name: 'Dress watches',
    slug: 'dress-watches',
    watches: [
      {
        slug: 'rosee',
        title: 'Rosée',
        brand: 'Aurivelle',
        code: 'AU-ROSEE',
        dial: 'Ivory',
        hex: '#EDE4D8',
        sizes: [36, 40],
        pricePaise: 7_250_000,
        summary: 'A slim rose-gold-tone watch with an uncluttered ivory dial and a link bracelet.',
        features: ['Fine baton markers', 'Printed minute track', 'Link bracelet'],
        movement: 'Quartz',
        caseMaterial: 'Rose-gold tone',
        strapMaterial: 'Metal bracelet',
        crystal: 'Sapphire',
        waterResistanceM: 30,
        warrantyMonths: 24,
      },
      {
        slug: 'monolith',
        title: 'Monolith',
        brand: 'Norvane',
        code: 'NV-MONOLITH',
        dial: 'Black',
        hex: '#111111',
        sizes: [38, 41],
        pricePaise: 4_650_000,
        summary: 'A matte black watch reduced to the essentials: three hands and a fine scale.',
        features: ['Two-digit hour scale', 'Thin lugs', 'Strap-changing tool included'],
        movement: 'Quartz',
        caseMaterial: 'Black steel',
        strapMaterial: 'Leather',
        crystal: 'Mineral',
        waterResistanceM: 30,
        warrantyMonths: 24,
      },
    ],
  },
  {
    name: 'Sport and outdoor',
    slug: 'sport-and-outdoor',
    watches: [
      {
        slug: 'fathom-200',
        title: 'Fathom 200',
        brand: 'Norvane',
        code: 'NV-FATHOM',
        dial: 'Black',
        hex: '#161616',
        sizes: [40, 43],
        pricePaise: 12_400_000,
        summary:
          'A steel dive watch with a deeply notched rotating bezel and large luminous markers.',
        features: ['Rotating bezel', 'Luminous markers', 'Twelve-hour scale'],
        movement: 'Automatic',
        caseMaterial: 'Steel',
        strapMaterial: 'Rubber',
        crystal: 'Sapphire',
        waterResistanceM: 200,
        warrantyMonths: 36,
      },
      {
        slug: 'timberline',
        title: 'Timberline',
        brand: 'Kestrane',
        code: 'KE-TIMBER',
        dial: 'Walnut',
        hex: '#4A2C1C',
        sizes: [42],
        pricePaise: 2_890_000,
        summary:
          'A pale wooden case around a dark grained dial, on a strap faced in matching wood.',
        features: ['Wooden case', 'Grained dial, no two alike', 'Gold-tone buckle'],
        movement: 'Quartz',
        caseMaterial: 'Wood',
        strapMaterial: 'Wood',
        crystal: 'Mineral',
        waterResistanceM: 10,
        warrantyMonths: 12,
      },
      {
        slug: 'ebony',
        title: 'Ebony',
        brand: 'Kestrane',
        code: 'KE-EBONY',
        dial: 'Dark brown',
        hex: '#2E2820',
        sizes: [44],
        pricePaise: 3_450_000,
        summary: 'Dark wood from bezel to bracelet, with two bright hands and no numerals at all.',
        features: ['Marked bezel', 'Numeral-free dial', 'Wooden links'],
        movement: 'Quartz',
        caseMaterial: 'Wood',
        strapMaterial: 'Wood',
        crystal: 'Mineral',
        waterResistanceM: 10,
        warrantyMonths: 12,
      },
    ],
  },
  {
    name: 'Skeleton and pocket',
    slug: 'skeleton-and-pocket',
    watches: [
      {
        slug: 'squelette-pocket-watch',
        title: 'Squelette Pocket Watch',
        brand: 'ÉTERNEL',
        code: 'ET-SQUELETTE',
        dial: 'Open-worked',
        hex: '#B07A33',
        sizes: [46],
        pricePaise: 24_500_000,
        summary:
          'A pocket watch with its movement laid bare: engraved golden plates inside a pale Roman chapter ring.',
        features: ['Open-worked dial', 'Roman chapter ring', 'Matching chain'],
        movement: 'Hand-wound',
        caseMaterial: 'Steel',
        strapMaterial: 'Chain',
        crystal: 'Mineral',
        waterResistanceM: 10,
        warrantyMonths: 60,
      },
    ],
  },
];

export const WATCHES = WATCH_RANGES.flatMap((r) => r.watches);

/** A short paragraph, a blank line, then one "- " line per feature. Editable in Admin. */
const describe = (w: Watch) => [w.summary, '', ...w.features.map((f) => `- ${f}`)].join('\n');

/** Returns how many watches were created (0 when they all exist already). */
export async function seedWatches(prisma: PrismaClient): Promise<number> {
  // Newest first in the shop, so the first watch gets the latest time.
  const now = Date.now();
  let created = 0;
  let order = 0;
  for (const [index, range] of WATCH_RANGES.entries()) {
    const category = await prisma.category.upsert({
      where: { slug: range.slug },
      create: { name: range.name, slug: range.slug, sortOrder: index + 1, showOnHome: true },
      update: {},
    });
    for (const w of range.watches) {
      const createdAt = new Date(now - order++ * 60_000);
      if (await prisma.product.findUnique({ where: { slug: w.slug } })) continue;
      await prisma.$transaction(async (tx) => {
        const product = await tx.product.create({
          data: {
            title: w.title,
            slug: w.slug,
            description: describe(w),
            brand: w.brand,
            categoryId: category.id,
            status: 'ACTIVE',
            isFeatured: w.brand === 'ÉTERNEL',
            gstRate: WATCH_GST_RATE,
            hsnCode: WATCH_HSN,
            movement: w.movement,
            caseMaterial: w.caseMaterial,
            strapMaterial: w.strapMaterial,
            crystal: w.crystal,
            waterResistanceM: w.waterResistanceM,
            warrantyMonths: w.warrantyMonths,
            createdAt,
            colors: { create: { name: w.dial, hexCode: w.hex } },
            images: {
              create: ['main', 'detail'].map((view, position) => ({
                publicId: '',
                url: `/watches/${w.slug}/${view}.webp`,
                alt: `${w.brand} ${w.title}${view === 'detail' ? ', close-up of the dial' : ''}`,
                position,
              })),
            },
          },
          include: { colors: true },
        });
        for (const mm of w.sizes) {
          const variant = await tx.productVariant.create({
            data: {
              productId: product.id,
              colorId: product.colors[0]!.id,
              size: `${mm} mm`,
              sku: `${w.code}-${mm}`,
              pricePaise: w.pricePaise,
              stock: STOCK_PER_VARIANT,
            },
          });
          // Every stock change has a reason on record, including the first delivery.
          await tx.inventoryMovement.create({
            data: {
              variantId: variant.id,
              change: STOCK_PER_VARIANT,
              reason: 'RESTOCK',
              note: 'Starting stock (seed)',
            },
          });
        }
      });
      created++;
    }
  }
  return created;
}
