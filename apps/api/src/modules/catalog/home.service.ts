import type { HomeSlide } from '@shop/shared';
import { prisma } from '../../lib/prisma';
import { cardRelations, toCard } from './catalog.mapper';
import { visibleCategories, withDescendants } from './category.service';

/** How many garments hang on the hero rack for one category. */
const PER_SLIDE = 9;

/**
 * The homepage hero: one slide per category ticked "Show on homepage" in Admin, in their sort
 * order, with the newest products in it (and in the categories inside it). Empty ones are left
 * out, and so are hidden ones.
 */
export async function homeSlides(): Promise<HomeSlide[]> {
  const all = await visibleCategories();
  const slides = await Promise.all(
    all
      .filter((c) => c.showOnHome)
      .map(async (c) => {
        const ids = withDescendants(c.id, all);
        const rows = await prisma.product.findMany({
          where: {
            status: 'ACTIVE',
            categoryId: { in: ids },
            variants: { some: { isActive: true } },
          },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: PER_SLIDE,
          include: cardRelations,
        });
        return {
          category: { name: c.name, slug: c.slug },
          products: rows.map((p) => toCard(p)),
        };
      }),
  );
  return slides.filter((s) => s.products.length > 0);
}
