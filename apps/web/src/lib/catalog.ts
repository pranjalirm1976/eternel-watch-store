import { notFound } from 'next/navigation';
import { cache } from 'react';
import type { Category, Collection, ProductCard, ProductDetail } from '@shop/shared';
import { ApiError, api } from './api-client';

// Server-side reads of the public catalog. Always fresh, so admin edits show immediately.
const fresh = { cache: 'no-store' } as const;

/** A missing (or malformed) link becomes the "not found" page instead of an error. */
async function orNotFound<T>(request: Promise<T>): Promise<T> {
  try {
    return await request;
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) notFound();
    throw err;
  }
}

export const getCategories = async () => (await api<Category[]>('/categories', fresh)).data;
export const getCollections = async () => (await api<Collection[]>('/collections', fresh)).data;

export const getProducts = (query: Record<string, string | undefined>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
  return orNotFound(api<ProductCard[]>(`/products?${params}`, fresh));
};

export const getProduct = cache(async (slug: string) => {
  const path = `/products/${encodeURIComponent(slug)}`;
  return (await orNotFound(api<ProductDetail>(path, fresh))).data;
});
