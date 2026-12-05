import { z } from 'zod';
import { REVIEW_STATUSES } from '../constants/index';
import { optionalText, paginationQuerySchema } from './common';

export const reviewSchema = z.object({
  rating: z.number().int().min(1, 'Choose 1 to 5 stars').max(5, 'Choose 1 to 5 stars'),
  title: optionalText(100),
  body: optionalText(2000),
});

export const reviewModerationSchema = z.object({ status: z.enum(REVIEW_STATUSES) });

export const adminReviewQuerySchema = paginationQuerySchema.extend({
  status: z.enum(REVIEW_STATUSES).optional(),
});

export type ReviewInput = z.infer<typeof reviewSchema>;
export type AdminReviewQuery = z.infer<typeof adminReviewQuerySchema>;
