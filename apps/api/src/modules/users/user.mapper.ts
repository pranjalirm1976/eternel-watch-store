import type { PublicUser } from '@shop/shared';
import type { User } from '../../generated/prisma/client';

/** Picks the fields that are safe to send out. New database columns stay private by default. */
export const toPublicUser = (user: User): PublicUser => ({
  id: user.id,
  email: user.email,
  name: user.name,
  phone: user.phone,
  role: user.role,
});
