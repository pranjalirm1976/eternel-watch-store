import type { Request } from 'express';
import type { Prisma } from '../generated/prisma/client';
import { getAuth } from '../middleware/authenticate';
import { prisma } from './prisma';

export interface Actor {
  id: string;
  ip?: string;
}

export const actorOf = (req: Request): Actor => ({ id: getAuth(req).user.id, ip: req.ip });

/** Records who changed what in the admin panel. Pass the transaction so both save or neither. */
export function audit(
  actor: Actor,
  action: string,
  entityId: string,
  changes?: unknown,
  db: Prisma.TransactionClient = prisma,
) {
  return db.auditLog.create({
    data: {
      actorId: actor.id,
      ip: actor.ip,
      action,
      entity: action.split('.')[0] ?? action,
      entityId,
      changes: changes as Prisma.InputJsonValue | undefined,
    },
  });
}
