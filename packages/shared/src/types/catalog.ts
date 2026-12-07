import type { ProductStatus, StockReason } from '../constants/index';

interface Group {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  isActive: boolean;
}

export interface Category extends Group {
  parentId: string | null;
  sortOrder: number;
  showOnHome: boolean;
}

/** One homepage hero slide: a category chosen in Admin and its newest products. */
export interface HomeSlide {
  category: { name: string; slug: string };
  products: ProductCard[];
}

export interface AdminCategory extends Category {
  productCount: number;
}

export type Collection = Group;

export interface AdminCollection extends Collection {
  productIds: string[];
}

/** What a shopper sees in a list. Prices are WITHOUT GST. */
export interface ProductCard {
  id: string;
  title: string;
  slug: string;
  brand: string | null;
  imageUrl: string | null;
  /** The shown variant's colour, if the product has colours. */
  colorHex: string | null;
  colorName: string | null;
  /** The second photo, used as the side view on the rack. */
  sideImageUrl: string | null;
  pricePaise: number | null;
  compareAtPricePaise: number | null;
  inStock: boolean;
  ratingAvg: number;
  reviewCount: number;
}

export interface ProductColor {
  id: string;
  name: string;
  hexCode: string | null;
}

export interface ProductImage {
  id: string;
  url: string;
  alt: string | null;
  colorId: string | null;
  position: number;
}

/** Public: says whether it can be bought, never how many are left. */
export interface Variant {
  id: string;
  colorId: string | null;
  size: string | null;
  sku: string;
  pricePaise: number;
  compareAtPricePaise: number | null;
  inStock: boolean;
}

export interface ProductDetail {
  id: string;
  title: string;
  slug: string;
  description: string;
  brand: string | null;
  gstRate: number;
  category: { name: string; slug: string };
  ratingAvg: number;
  reviewCount: number;
  colors: ProductColor[];
  images: ProductImage[];
  variants: Variant[];
}

export interface AdminVariant extends Variant {
  stock: number;
  lowStockThreshold: number;
  weightGrams: number;
  isActive: boolean;
}

export interface AdminProductRow {
  id: string;
  title: string;
  slug: string;
  status: ProductStatus;
  categoryName: string;
  variantCount: number;
  totalStock: number;
  lowStock: boolean;
}

export interface AdminProduct {
  id: string;
  title: string;
  slug: string;
  description: string;
  brand: string | null;
  categoryId: string;
  status: ProductStatus;
  isFeatured: boolean;
  gstRate: number;
  hsnCode: string | null;
  colors: ProductColor[];
  images: ProductImage[];
  variants: AdminVariant[];
}

export interface StockMovement {
  id: string;
  change: number;
  reason: StockReason;
  note: string | null;
  actorName: string | null;
  createdAt: string;
}

export interface UploadSignature {
  uploadUrl: string;
  /** Send every one of these, plus the file, as form fields. */
  fields: Record<string, string>;
}

/** Shop settings the storefront shows, read from the API's configuration. */
export interface StoreInfo {
  shippingFeePaise: number;
  freeShippingAbovePaise: number;
  codFeePaise: number;
  /** The largest order total that can be paid by Cash on Delivery. */
  codMaxPaise: number;
  returnWindowDays: number;
  /** The business behind the shop, for the contact and policy pages. Null until set. */
  business: {
    legalName: string | null;
    address: string | null;
    email: string | null;
    phone: string | null;
    gstin: string | null;
  };
}
