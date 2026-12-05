// Colours, variants, stock and images: the pieces that belong to one product.
import type {
  ColorInput,
  ImageInput,
  ImageUpdateInput,
  StockAdjustInput,
  StockMovement,
  VariantCreateInput,
  VariantUpdateInput,
} from '@shop/shared';
import type { Prisma } from '../../generated/prisma/client';
import { audit, type Actor } from '../../lib/audit';
import { assertOwnUpload, destroyUpload } from '../../lib/cloudinary';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { assertSellable, getAdminProduct, withProductLock } from './product.service';

const MAX_COLORS = 30;
const MAX_VARIANTS = 200;
const MAX_IMAGES = 40;

/** Runs a change on one product, then returns the product as it now is. */
async function changeProduct(
  productId: string,
  work: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  await withProductLock(productId, async (tx) => {
    if (!(await tx.product.count({ where: { id: productId } }))) {
      throw AppError.notFound('Product not found');
    }
    await work(tx);
  });
  return getAdminProduct(productId);
}

/** A colour id from the client must belong to this same product. */
async function checkColor(tx: Prisma.TransactionClient, productId: string, colorId: string | null) {
  if (colorId && !(await tx.productColor.count({ where: { id: colorId, productId } }))) {
    throw AppError.badRequest('That colour does not belong to this product');
  }
}

async function findColor(tx: Prisma.TransactionClient, productId: string, id: string) {
  const color = await tx.productColor.findFirst({ where: { id, productId } });
  if (!color) throw AppError.notFound('Colour not found');
  return color;
}

// ── Colours ─────────────────────────────────────────────────────────────────

export const addColor = (actor: Actor, productId: string, input: ColorInput) =>
  changeProduct(productId, async (tx) => {
    const count = await tx.productColor.count({ where: { productId } });
    if (count >= MAX_COLORS) throw AppError.conflict(`Up to ${MAX_COLORS} colours per product`);
    const color = await tx.productColor.create({ data: { ...input, productId, position: count } });
    await audit(actor, 'product.color.create', productId, { colorId: color.id, ...input }, tx);
  });

export const updateColor = (actor: Actor, productId: string, id: string, input: ColorInput) =>
  changeProduct(productId, async (tx) => {
    await findColor(tx, productId, id);
    await tx.productColor.update({ where: { id }, data: input });
    await audit(actor, 'product.color.update', productId, { colorId: id, ...input }, tx);
  });

export const deleteColor = (actor: Actor, productId: string, id: string) =>
  changeProduct(productId, async (tx) => {
    const color = await findColor(tx, productId, id);
    // The database would delete its variants too; make the admin do that on purpose.
    if (await tx.productVariant.count({ where: { colorId: id } })) {
      throw AppError.conflict('Delete the variants in this colour first');
    }
    await tx.productColor.delete({ where: { id } });
    await audit(actor, 'product.color.delete', productId, { name: color.name }, tx);
  });

// ── Variants and stock ──────────────────────────────────────────────────────

async function checkVariant(
  tx: Prisma.TransactionClient,
  productId: string,
  input: VariantUpdateInput,
  id?: string,
) {
  await checkColor(tx, productId, input.colorId);
  const others = await tx.productVariant.findMany({
    where: { productId, NOT: id ? { id } : undefined },
  });
  // Checked here because the database treats two empty colours or sizes as different.
  const same = others.some(
    (v) => v.colorId === input.colorId && v.size?.toLowerCase() === input.size?.toLowerCase(),
  );
  if (same) throw AppError.conflict('A variant with this colour and size already exists');
  if (await tx.productVariant.count({ where: { sku: input.sku, NOT: id ? { id } : undefined } })) {
    throw AppError.conflict(`The SKU ${input.sku} is already used`);
  }
}

async function variantProductId(id: string) {
  const variant = await prisma.productVariant.findUnique({ where: { id } });
  if (!variant) throw AppError.notFound('Variant not found');
  return variant.productId;
}

export const addVariant = (actor: Actor, productId: string, input: VariantCreateInput) =>
  changeProduct(productId, async (tx) => {
    if ((await tx.productVariant.count({ where: { productId } })) >= MAX_VARIANTS) {
      throw AppError.conflict(`Up to ${MAX_VARIANTS} variants per product`);
    }
    await checkVariant(tx, productId, input);
    const variant = await tx.productVariant.create({ data: { ...input, productId } });
    if (input.stock > 0) {
      await tx.inventoryMovement.create({
        data: {
          variantId: variant.id,
          change: input.stock,
          reason: 'RESTOCK',
          actorId: actor.id,
          note: 'Opening stock',
        },
      });
    }
    await audit(
      actor,
      'product.variant.create',
      productId,
      { variantId: variant.id, ...input },
      tx,
    );
  });

export async function updateVariant(actor: Actor, id: string, input: VariantUpdateInput) {
  const productId = await variantProductId(id);
  return changeProduct(productId, async (tx) => {
    await checkVariant(tx, productId, input, id);
    await tx.productVariant.update({ where: { id }, data: input });
    await assertSellable(tx, productId);
    await audit(actor, 'product.variant.update', productId, { variantId: id, ...input }, tx);
  });
}

export async function deleteVariant(actor: Actor, id: string) {
  const productId = await variantProductId(id);
  return changeProduct(productId, async (tx) => {
    if (await tx.orderItem.count({ where: { variantId: id } })) {
      throw AppError.conflict('This variant has orders. Switch it off instead.');
    }
    const removed = await tx.productVariant.delete({ where: { id } });
    await assertSellable(tx, productId);
    await audit(actor, 'product.variant.delete', productId, { sku: removed.sku }, tx);
  });
}

export async function adjustStock(actor: Actor, id: string, input: StockAdjustInput) {
  const productId = await variantProductId(id);
  return changeProduct(productId, async (tx) => {
    // One conditional update: stock can't go below zero even if two changes arrive together.
    const { count } = await tx.productVariant.updateMany({
      where: { id, stock: { gte: Math.max(0, -input.change) } },
      data: { stock: { increment: input.change } },
    });
    if (count !== 1) throw AppError.conflict('There is not that much stock to remove');
    await tx.inventoryMovement.create({ data: { ...input, variantId: id, actorId: actor.id } });
    await audit(actor, 'product.stock.adjust', productId, { variantId: id, ...input }, tx);
  });
}

export async function listMovements(id: string): Promise<StockMovement[]> {
  await variantProductId(id);
  const rows = await prisma.inventoryMovement.findMany({
    where: { variantId: id },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 50,
    include: { actor: { select: { name: true } } },
  });
  return rows.map((m) => ({
    id: m.id,
    change: m.change,
    reason: m.reason,
    note: m.note,
    actorName: m.actor?.name ?? null,
    createdAt: m.createdAt.toISOString(),
  }));
}

// ── Images ──────────────────────────────────────────────────────────────────

async function imageProductId(id: string) {
  const image = await prisma.productImage.findUnique({ where: { id } });
  if (!image) throw AppError.notFound('Image not found');
  return image.productId;
}

export const addImage = (actor: Actor, productId: string, input: ImageInput) =>
  changeProduct(productId, async (tx) => {
    if (input.publicId) assertOwnUpload(input.url, input.publicId);
    await checkColor(tx, productId, input.colorId);
    const current = await tx.productImage.findMany({ where: { productId } });
    if (current.length >= MAX_IMAGES) throw AppError.conflict(`Up to ${MAX_IMAGES} images`);
    const position = Math.max(-1, ...current.map((i) => i.position)) + 1;
    const image = await tx.productImage.create({ data: { ...input, productId, position } });
    await audit(actor, 'product.image.create', productId, { imageId: image.id }, tx);
  });

export async function updateImage(actor: Actor, id: string, input: ImageUpdateInput) {
  const productId = await imageProductId(id);
  return changeProduct(productId, async (tx) => {
    await checkColor(tx, productId, input.colorId);
    await tx.productImage.update({ where: { id }, data: input });
    await audit(actor, 'product.image.update', productId, { imageId: id, ...input }, tx);
  });
}

export async function deleteImage(actor: Actor, id: string) {
  const productId = await imageProductId(id);
  let publicId = '';
  const product = await changeProduct(productId, async (tx) => {
    const removed = await tx.productImage.delete({ where: { id } });
    // Only delete the file if no other image row still points at it.
    if (!(await tx.productImage.count({ where: { publicId: removed.publicId } }))) {
      publicId = removed.publicId;
    }
    await audit(actor, 'product.image.delete', productId, { imageId: id }, tx);
  });
  destroyUpload(publicId);
  return product;
}

/** Adds, replaces or removes (null) the product's 3D model link. */
export const setModel = (actor: Actor, productId: string, url: string | null) =>
  changeProduct(productId, async (tx) => {
    await tx.product.update({ where: { id: productId }, data: { modelUrl: url } });
    await audit(actor, 'product.model.set', productId, { modelUrl: url }, tx);
  });
