import { notFound } from 'next/navigation';
import { cache } from 'react';
import type {
  Category,
  Collection,
  HomeSlide,
  ProductCard,
  ProductDetail,
  ProductFilters,
  StoreInfo,
} from '@shop/shared';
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

export const getHomeSlides = async () => (await api<HomeSlide[]>('/home', fresh)).data;

export const getCategories = async () => (await api<Category[]>('/categories', fresh)).data;
export const getCollections = async () => (await api<Collection[]>('/collections', fresh)).data;

const queryString = (query: Record<string, string | undefined>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
  return params.toString();
};

export const getFilters = async (query: Record<string, string | undefined>) =>
  (await orNotFound(api<ProductFilters>(`/product-filters?${queryString(query)}`, fresh))).data;

export const getProducts = (query: Record<string, string | undefined>) =>
  orNotFound(api<ProductCard[]>(`/products?${queryString(query)}`, fresh));

export const getProduct = cache(async (slug: string) => {
  const path = `/products/${encodeURIComponent(slug)}`;
  return (await orNotFound(api<ProductDetail>(path, fresh))).data;
});

/** Fees, the return window and the business details, as set on the API. */
export const getStoreInfo = cache(async () => (await api<StoreInfo>('/store-info', fresh)).data);
