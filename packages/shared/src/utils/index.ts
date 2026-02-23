import type { PaginatedResponse } from '../types';
import { DEFAULT_PAGE, DEFAULT_LIMIT } from '../constants';

/**
 * Generate a URL-friendly slug from a string.
 *
 * @example generateSlug("Learn TypeScript Now!") // "learn-typescript-now"
 */
export function generateSlug(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')       // Replace spaces with hyphens
    .replace(/[^\w\-]+/g, '')   // Remove non-word characters (except hyphens)
    .replace(/\-\-+/g, '-')     // Collapse multiple hyphens
    .replace(/^-+/, '')         // Trim leading hyphens
    .replace(/-+$/, '');        // Trim trailing hyphens
}

/**
 * Format an amount as a currency string.
 *
 * @example formatCurrency(29.99, 'USD') // "$29.99"
 */
export function formatCurrency(
  amount: number,
  currency: string = 'USD',
  locale: string = 'en-US',
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(amount);
}

/**
 * Calculate the discount percentage between original and discounted prices.
 *
 * @returns Rounded percentage (0-100), or 0 if inputs are invalid.
 *
 * @example calculateDiscountPercentage(100, 75) // 25
 */
export function calculateDiscountPercentage(
  originalPrice: number,
  discountPrice: number,
): number {
  if (originalPrice <= 0 || discountPrice < 0 || discountPrice >= originalPrice) {
    return 0;
  }
  return Math.round(((originalPrice - discountPrice) / originalPrice) * 100);
}

/**
 * Format a duration in seconds into a human-readable string.
 *
 * @example formatDuration(3661) // "1h 1m"
 * @example formatDuration(45)   // "0h 1m"
 */
export function formatDuration(seconds: number): string {
  if (seconds < 0) return '0h 0m';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.ceil((seconds % 3600) / 60);
  return `${hours}h ${minutes}m`;
}

/**
 * Validate an email address against a standard regex pattern.
 */
export function validateEmail(email: string): boolean {
  const emailRegex =
    /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
  return emailRegex.test(email);
}

/**
 * Build a {@link PaginatedResponse} from a data array and total count.
 *
 * @example
 * const result = paginate(courses, 50, 1, 10);
 * // { data: [...], meta: { total: 50, page: 1, limit: 10, totalPages: 5 } }
 */
export function paginate<T>(
  data: T[],
  total: number,
  page: number = DEFAULT_PAGE,
  limit: number = DEFAULT_LIMIT,
): PaginatedResponse<T> {
  return {
    data,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}
