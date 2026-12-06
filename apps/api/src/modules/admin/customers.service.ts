// Customers in the admin panel: who they are, what they bought, and blocking.
import type {
  ActivityQuery,
  ActivityRow,
  AdminCustomerDetail,
  AdminCustomerQuery,
  AdminCustomerRow,
} from '@shop/shared';
import type { Prisma, User } from '../../generated/prisma/client';
import { audit, type Actor } from '../../lib/audit';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { toSummary } from '../orders/order.mapper';
import { SOLD } from './analytics.service';

const pageMeta = (page: number, limit: number, total: number) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});

/** Orders placed (not called off) and what they came to, per customer. */
async function spending(userIds: string[]) {
  const groups = await prisma.order.groupBy({
    by: ['userId'],
    where: { userId: { in: userIds }, status: { in: SOLD } },
    _count: { _all: true },
    _sum: { totalPaise: true },
  });
  return new Map(
    groups.map((g) => [g.userId, { orders: g._count._all, spentPaise: g._sum.totalPaise ?? 0 }]),
  );
}

const toRow = (
  u: User,
  spent: { orders: number; spentPaise: number } | undefined,
): AdminCustomerRow => ({
  id: u.id,
  name: u.name,
  email: u.email,
  verified: u.emailVerifiedAt !== null,
  blocked: u.isBlocked,
  joinedAt: u.createdAt.toISOString(),
  orders: spent?.orders ?? 0,
  spentPaise: spent?.spentPaise ?? 0,
});

export async function listCustomers({ page, limit, q, blocked }: AdminCustomerQuery) {
  const where: Prisma.UserWhereInput = {
    role: 'CUSTOMER',
    ...(blocked ? { isBlocked: blocked === 'true' } : {}),
    ...(q
      ? {
          OR: [
            { email: { contains: q, mode: 'insensitive' } },
            { name: { contains: q, mode: 'insensitive' } },
            { phone: { contains: q } },
          ],
        }
      : {}),
  };
  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);
  const spent = await spending(users.map((u) => u.id));
  return { data: users.map((u) => toRow(u, spent.get(u.id))), meta: pageMeta(page, limit, total) };
}

export async function getCustomer(id: string): Promise<AdminCustomerDetail> {
  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      _count: { select: { addresses: true, reviews: true } },
      orders: {
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 20,
        include: { items: true },
      },
    },
  });
  if (!user) throw AppError.notFound('Customer not found');
  const spent = await spending([id]);
  return {
    ...toRow(user, spent.get(id)),
    phone: user.phone,
    role: user.role,
    addresses: user._count.addresses,
    reviews: user._count.reviews,
    recentOrders: user.orders.map(toSummary),
  };
}

/** Blocking logs the customer out everywhere and stops them logging in. */
export async function setBlocked(
  actor: Actor,
  id: string,
  blocked: boolean,
  reason: string | null,
) {
  if (id === actor.id) throw AppError.conflict('You cannot block yourself');
  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id } });
    if (!user) throw AppError.notFound('Customer not found');
    if (user.role === 'ADMIN') throw AppError.conflict('Admins cannot be blocked here');
    await tx.user.update({ where: { id }, data: { isBlocked: blocked } });
    if (blocked) {
      await tx.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    await audit(actor, blocked ? 'customer.block' : 'customer.unblock', id, { reason }, tx);
  });
  return getCustomer(id);
}

/** Who changed what in the admin panel, newest first. */
export async function listActivity({ page, limit, entity, entityId }: ActivityQuery) {
  const where: Prisma.AuditLogWhereInput = { entity, entityId };
  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: { actor: { select: { name: true, email: true } } },
    }),
    prisma.auditLog.count({ where }),
  ]);
  const data: ActivityRow[] = rows.map((r) => ({
    id: r.id,
    at: r.createdAt.toISOString(),
    actorName: r.actor?.name ?? null,
    actorEmail: r.actor?.email ?? null,
    action: r.action,
    entity: r.entity,
    entityId: r.entityId,
    changes: r.changes,
  }));
  return { data, meta: pageMeta(page, limit, total) };
}
