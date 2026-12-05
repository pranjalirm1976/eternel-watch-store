import { slugify } from '@shop/shared';
import { AppError } from '../../utils/AppError';

/**
 * A slug the admin typed is used as is (a clash is reported). One made from the name gets
 * "-2", "-3"… until it is free.
 */
export async function chooseSlug(
  requested: string | undefined,
  name: string,
  isTaken: (slug: string) => Promise<boolean>,
) {
  if (requested) {
    if (await isTaken(requested)) throw AppError.conflict(`The link name "${requested}" is taken`);
    return requested;
  }
  const base = slugify(name) || 'item';
  for (let n = 1; n <= 100; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!(await isTaken(slug))) return slug;
  }
  throw AppError.conflict('Please type a link name yourself');
}
