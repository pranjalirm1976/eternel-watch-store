// The saved cart of a logged-in customer. It stores only what and how many, never prices.
import { LIMITS, type CartItemInput, type CartView, type GuestCart } from '@shop/shared';
import type { Prisma } from '../../generated/prisma/client';
import { couponProblem } from '../../lib/pricing';
import { prisma } from '../../lib/prisma';
import { withUserLock } from '../../lib/user-lock';
import { AppError } from '../../utils/AppError';
import { requireVisibleProduct } from '../catalog/product.service';
import { buildCartView, findCoupon } from './cart.view';

export async function getCart(userId: string): Promise<CartView> {
  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: { items: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] } },
  });
  return buildCartView(cart?.items ?? [], cart?.couponId ? { id: cart.couponId } : null, userId);
}

const ensureCart = (tx: Prisma.TransactionClient, userId: string) =>
  tx.cart.upsert({ where: { userId }, create: { userId }, update: {} });

/** The variant, if it can be bought right now. */
async function requireBuyable(variantId: string) {
  const variant = await prisma.productVariant.findFirst({
    where: { id: variantId, isActive: true },
  });
  if (!variant) throw AppError.notFound('That item is no longer available');
  await requireVisibleProduct({ id: variant.productId });
  if (variant.stock === 0) throw AppError.conflict('Sorry, that item is sold out');
  return variant;
}

function checkQuantity(quantity: number, stock: number) {
  if (quantity > LIMITS.maxCartQuantityPerItem) {
    throw AppError.conflict(`You can buy up to ${LIMITS.maxCartQuantityPerItem} of each item`);
  }
  if (quantity > stock) throw AppError.conflict(`Only ${stock} available`);
}

async function checkRoom(tx: Prisma.TransactionClient, cartId: string) {
  if ((await tx.cartItem.count({ where: { cartId } })) >= LIMITS.maxCartLines) {
    throw AppError.conflict(`A cart holds up to ${LIMITS.maxCartLines} different items`);
  }
}

/** Adds to whatever is already there. */
export async function addItem(userId: string, { variantId, quantity }: CartItemInput) {
  const variant = await requireBuyable(variantId);
  await withUserLock(userId, async (tx) => {
    const cart = await ensureCart(tx, userId);
    const key = { cartId_variantId: { cartId: cart.id, variantId } };
    const existing = await tx.cartItem.findUnique({ where: key });
    const total = (existing?.quantity ?? 0) + quantity;
    checkQuantity(total, variant.stock);
    if (!existing) await checkRoom(tx, cart.id);
    await tx.cartItem.upsert({
      where: key,
      create: { cartId: cart.id, variantId, quantity: total },
      update: { quantity: total },
    });
  });
  return getCart(userId);
}

export async function setQuantity(userId: string, variantId: string, quantity: number) {
  await withUserLock(userId, async (tx) => {
    const item = await tx.cartItem.findFirst({ where: { variantId, cart: { userId } } });
    if (!item) throw AppError.notFound('That item is not in your cart');
    // Lowering is always allowed, even if stock has since dropped below the new number.
    if (quantity > item.quantity) checkQuantity(quantity, (await requireBuyable(variantId)).stock);
    await tx.cartItem.update({ where: { id: item.id }, data: { quantity } });
  });
  return getCart(userId);
}

export async function removeItem(userId: string, variantId: string) {
  await prisma.cartItem.deleteMany({ where: { variantId, cart: { userId } } });
  return getCart(userId);
}

/**
 * Folds the browser's guest cart into the saved one after login. Takes the LARGER
 * quantity rather than adding, so running it twice changes nothing. Items that can't be
 * bought are skipped: login must never fail because of an old cart.
 */
export async function mergeGuestCart(userId: string, guest: GuestCart) {
  const variants = await prisma.productVariant.findMany({
    where: {
      id: { in: guest.items.map((i) => i.variantId) },
      isActive: true,
      stock: { gt: 0 },
      product: { status: 'ACTIVE' },
    },
  });
  const stockOf = new Map(variants.map((v) => [v.id, v.stock]));

  await withUserLock(userId, async (tx) => {
    const cart = await ensureCart(tx, userId);
    for (const { variantId, quantity } of guest.items) {
      const stock = stockOf.get(variantId);
      if (stock === undefined) continue;
      const key = { cartId_variantId: { cartId: cart.id, variantId } };
      const existing = await tx.cartItem.findUnique({ where: key });
      if (
        !existing &&
        (await tx.cartItem.count({ where: { cartId: cart.id } })) >= LIMITS.maxCartLines
      ) {
        continue;
      }
      const wanted = Math.max(existing?.quantity ?? 0, Math.min(quantity, stock));
      await tx.cartItem.upsert({
        where: key,
        create: { cartId: cart.id, variantId, quantity: wanted },
        update: { quantity: wanted },
      });
    }
    if (guest.couponCode && !cart.couponId) {
      const coupon = await tx.coupon.findUnique({ where: { code: guest.couponCode } });
      if (coupon) await tx.cart.update({ where: { id: cart.id }, data: { couponId: coupon.id } });
    }
  });
  return getCart(userId);
}

export async function applyCoupon(userId: string, code: string) {
  const [view, { coupon, used }] = await Promise.all([
    getCart(userId),
    findCoupon({ code }, userId),
  ]);
  const problem = couponProblem(coupon, view.subtotalPaise, used);
  if (problem || !coupon) {
    throw new AppError(400, 'COUPON_NOT_USABLE', problem ?? 'This code is not valid');
  }
  await withUserLock(userId, async (tx) => {
    const cart = await ensureCart(tx, userId);
    await tx.cart.update({ where: { id: cart.id }, data: { couponId: coupon.id } });
  });
  return getCart(userId);
}

export async function removeCoupon(userId: string) {
  await prisma.cart.updateMany({ where: { userId }, data: { couponId: null } });
  return getCart(userId);
}
