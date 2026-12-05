import type { Prisma } from '../generated/prisma/client';
import { prisma } from './prisma';

/** Locks the user's row, so two simultaneous requests from one customer run one at a time. */
export function withUserLock<T>(
  userId: string,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "users" WHERE "id" = ${userId}::uuid FOR UPDATE`;
    return work(tx);
  });
}
