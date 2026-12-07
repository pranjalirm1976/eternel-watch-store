import type { ReviewStatus } from '../constants/index';

/** The choices to offer in the filter bar, based on what is actually in the list. */
export interface ProductFilters {
  brands: string[];
  sizes: string[];
  colors: string[];
  movements: string[];
  caseMaterials: string[];
  strapMaterials: string[];
  /** The best rating in the list, in metres; 0 when none is given. */
  maxWaterResistanceM: number;
}

export interface PublicReview {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  /** First name only. */
  authorName: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
}

export interface ProductReviews {
  average: number;
  count: number;
  /** How many approved reviews gave each number of stars. */
  stars: Record<1 | 2 | 3 | 4 | 5, number>;
  reviews: PublicReview[];
}

export interface MyReview {
  rating: number;
  title: string | null;
  body: string | null;
  status: ReviewStatus;
}

export interface AdminReview extends MyReview {
  id: string;
  authorName: string;
  authorEmail: string;
  productTitle: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
}
