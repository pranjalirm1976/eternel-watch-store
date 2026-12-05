import { LIMITS, type CartItemInput, type CartLine, type CartView } from '@shop/shared';
import { env } from '../../config/env';
import { couponDiscount, couponProblem, deliveryCharges, priceLines } from '../../lib/pricing';
import { prisma } from '../../lib/prisma';
import { imageOrder } from '../catalog/catalog.mapper';
import { visibleCategories } from '../catalog/category.service';

/**
 * Prices a list of items using what is in the database right now. Items that no longer
 * exist (or were never published) are left out entirely.
 */
async function buildLines(items: CartItemInput[]): Promise<CartLine[]> {
  const [variants, categories] = await Promise.all([
    prisma.productVariant.findMany({
      where: { id: { in: items.map((i) => i.variantId) } },
      include: { color: true, product: { include: { images: { orderBy: imageOrder } } } },
    }),
    visibleCategories(),
  ]);
  const byId = new Map(variants.map((v) => [v.id, v]));
  const shown = new Set(categories.map((c) => c.id));

  return items.flatMap(({ variantId, quantity }) => {
    const v = byId.get(variantId);
    if (!v || v.product.status === 'DRAFT') return [];
    const onSale = v.isActive && v.product.status === 'ACTIVE' && shown.has(v.product.categoryId);
    const buyable = onSale ? Math.min(quantity, v.stock) : 0;

    let problem: string | null = null;
    if (!onSale) problem = 'No longer available';
    else if (v.stock === 0) problem = 'Sold out';
    else if (buyable < quantity) problem = `Only ${buyable} available`;

    const image = v.product.images.find((i) => !i.colorId || i.colorId === v.colorId);
    return {
      variantId,
      productSlug: v.product.slug,
      title: v.product.title,
      variantLabel: [v.color?.name, v.size].filter(Boolean).join(' / '),
      imageUrl: image?.url ?? null,
      quantity,
      unitPricePaise: v.pricePaise,
      lineSubtotalPaise: v.pricePaise * buyable,
      gstRate: v.product.gstRate,
      problem,
    };
  });
}

/** A coupon together with how often this customer has used it. Guests haven't, yet. */
export async function findCoupon(where: { code: string } | { id: string }, userId?: string) {
  const coupon = await prisma.coupon.findUnique({ where });
  const used =
    coupon && userId
      ? await prisma.couponRedemption.count({ where: { couponId: coupon.id, userId } })
      : 0;
  return { coupon, used };
}

export async function buildCartView(
  items: CartItemInput[],
  couponRef: { code: string } | { id: string } | null,
  userId?: string,
): Promise<CartView> {
  const lines = await buildLines(items);
  const priced = lines.map((l) => ({ subtotalPaise: l.lineSubtotalPaise, gstRate: l.gstRate }));
  const subtotal = priced.reduce((sum, l) => sum + l.subtotalPaise, 0);

  let discount = 0;
  let applied: CartView['coupon'] = null;
  if (couponRef) {
    const { coupon, used } = await findCoupon(couponRef, userId);
    const message = couponProblem(coupon, subtotal, used);
    if (coupon && !message) discount = couponDiscount(coupon, subtotal);
    const code = coupon?.code ?? ('code' in couponRef ? couponRef.code : '');
    if (code) applied = { code, applied: !message, message };
  }

  const totals = priceLines(priced, discount);
  // Shipping for an online payment, by the same rule checkout uses. An empty cart ships nothing.
  const goods = totals.subtotalPaise - totals.discountPaise;
  const free = env.FREE_SHIPPING_ABOVE_PAISE;
  const { shippingPaise } = lines.length
    ? deliveryCharges(goods, 'RAZORPAY', {
        shippingFeePaise: env.SHIPPING_FEE_PAISE,
        freeShippingAbovePaise: free,
        codFeePaise: env.COD_FEE_PAISE,
      })
    : { shippingPaise: 0 };

  return {
    lines,
    itemCount: lines.reduce(
      (sum, l) => sum + Math.min(l.quantity, LIMITS.maxCartQuantityPerItem),
      0,
    ),
    ...totals,
    coupon: applied,
    delivery: {
      shippingPaise,
      freeShippingAbovePaise: free,
      remainingForFreeShippingPaise: Math.max(0, free - goods),
      totalWithShippingPaise: totals.totalPaise + shippingPaise,
    },
  };
}
