'use client';

import { clsx } from 'clsx';
import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  siblingCount?: number;
  className?: string;
}

function range(start: number, end: number): number[] {
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

function generatePages(current: number, total: number, siblings: number): (number | 'dots')[] {
  const totalNumbers = siblings * 2 + 5; // siblings + first + last + current + 2 dots

  if (totalNumbers >= total) {
    return range(1, total);
  }

  const leftSiblingIndex = Math.max(current - siblings, 1);
  const rightSiblingIndex = Math.min(current + siblings, total);

  const showLeftDots = leftSiblingIndex > 2;
  const showRightDots = rightSiblingIndex < total - 1;

  if (!showLeftDots && showRightDots) {
    const leftItemCount = 3 + 2 * siblings;
    return [...range(1, leftItemCount), 'dots', total];
  }

  if (showLeftDots && !showRightDots) {
    const rightItemCount = 3 + 2 * siblings;
    return [1, 'dots', ...range(total - rightItemCount + 1, total)];
  }

  return [1, 'dots', ...range(leftSiblingIndex, rightSiblingIndex), 'dots', total];
}

export default function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  siblingCount = 1,
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages = generatePages(currentPage, totalPages, siblingCount);

  const btnBase =
    'flex h-9 w-9 items-center justify-center rounded-lg text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <nav aria-label="Pagination" className={clsx('flex items-center gap-1', className)}>
      <button
        disabled={currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
        className={clsx(
          btnBase,
          'text-surface-500 hover:bg-surface-100 dark:text-surface-400 dark:hover:bg-surface-700',
        )}
        aria-label="Previous page"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      {pages.map((page, idx) =>
        page === 'dots' ? (
          <span key={`dots-${idx}`} className={clsx(btnBase, 'cursor-default text-surface-400')}>
            <MoreHorizontal className="h-4 w-4" />
          </span>
        ) : (
          <button
            key={page}
            onClick={() => onPageChange(page)}
            aria-current={page === currentPage ? 'page' : undefined}
            className={clsx(
              btnBase,
              page === currentPage
                ? 'bg-primary-600 text-white shadow-sm dark:bg-primary-500'
                : 'text-surface-600 hover:bg-surface-100 dark:text-surface-400 dark:hover:bg-surface-700',
            )}
          >
            {page}
          </button>
        ),
      )}

      <button
        disabled={currentPage >= totalPages}
        onClick={() => onPageChange(currentPage + 1)}
        className={clsx(
          btnBase,
          'text-surface-500 hover:bg-surface-100 dark:text-surface-400 dark:hover:bg-surface-700',
        )}
        aria-label="Next page"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}
