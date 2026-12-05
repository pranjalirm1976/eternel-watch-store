import type { Address as AddressDto, AddressInput } from '@shop/shared';
import type { Address, Prisma } from '../../generated/prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';

const MAX_ADDRESSES = 20;

const toDto = (a: Address): AddressDto => ({
  id: a.id,
  fullName: a.fullName,
  phone: a.phone,
  line1: a.line1,
  line2: a.line2,
  landmark: a.landmark,
  city: a.city,
  state: a.state,
  pincode: a.pincode,
  country: a.country,
  isDefault: a.isDefault,
});

/** Locks the user's row so two simultaneous requests can't create two default addresses. */
function withUserLock<T>(userId: string, work: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "users" WHERE "id" = ${userId}::uuid FOR UPDATE`;
    return work(tx);
  });
}

/** Looks the address up by BOTH id and owner. Someone else's address is simply "not found". */
async function findOwned(tx: Prisma.TransactionClient, userId: string, id: string) {
  const address = await tx.address.findFirst({ where: { id, userId } });
  if (!address) throw AppError.notFound('Address not found');
  return address;
}

const clearDefault = (tx: Prisma.TransactionClient, userId: string) =>
  tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });

export async function listAddresses(userId: string) {
  const rows = await prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
  });
  return rows.map(toDto);
}

export function createAddress(userId: string, input: AddressInput) {
  return withUserLock(userId, async (tx) => {
    const count = await tx.address.count({ where: { userId } });
    if (count >= MAX_ADDRESSES) {
      throw AppError.conflict(`You can save up to ${MAX_ADDRESSES} addresses`);
    }
    const isDefault = count === 0 || input.isDefault === true;
    if (isDefault) await clearDefault(tx, userId);
    return toDto(await tx.address.create({ data: { ...input, isDefault, userId } }));
  });
}

export function updateAddress(userId: string, id: string, input: AddressInput) {
  return withUserLock(userId, async (tx) => {
    const current = await findOwned(tx, userId, id);
    // A default can be moved to another address, but not simply switched off.
    const isDefault = current.isDefault || input.isDefault === true;
    if (isDefault && !current.isDefault) await clearDefault(tx, userId);
    return toDto(await tx.address.update({ where: { id }, data: { ...input, isDefault } }));
  });
}

export function setDefaultAddress(userId: string, id: string) {
  return withUserLock(userId, async (tx) => {
    await findOwned(tx, userId, id);
    await clearDefault(tx, userId);
    return toDto(await tx.address.update({ where: { id }, data: { isDefault: true } }));
  });
}

export function deleteAddress(userId: string, id: string) {
  return withUserLock(userId, async (tx) => {
    const removed = await findOwned(tx, userId, id);
    await tx.address.delete({ where: { id } });
    if (removed.isDefault) {
      const next = await tx.address.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  });
}
