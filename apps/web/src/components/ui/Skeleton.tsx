'use client';

import { clsx } from 'clsx';

interface SkeletonProps {
  className?: string;
  variant?: 'text' | 'circular' | 'rectangular' | 'rounded';
  width?: string | number;
  height?: string | number;
  lines?: number;
}

export default function Skeleton({
  className,
  variant = 'text',
  width,
  height,
  lines = 1,
}: SkeletonProps) {
  const baseClasses = 'animate-pulse bg-surface-200 dark:bg-surface-700';

  const variantClasses = {
    text: 'rounded',
    circular: 'rounded-full',
    rectangular: '',
    rounded: 'rounded-lg',
  };

  if (lines > 1 && variant === 'text') {
    return (
      <div className={clsx('space-y-2', className)}>
        {Array.from({ length: lines }).map((_, i) => (
          <div
            key={i}
            className={clsx(baseClasses, variantClasses.text, 'h-4')}
            style={{
              width: i === lines - 1 ? '75%' : '100%',
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className={clsx(baseClasses, variantClasses[variant], className)}
      style={{
        width: width ?? (variant === 'circular' ? height ?? '2.5rem' : '100%'),
        height: height ?? (variant === 'text' ? '1rem' : variant === 'circular' ? '2.5rem' : '100%'),
      }}
    />
  );
}

/* Convenience composed skeletons */

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div
      className={clsx(
        'rounded-xl border border-surface-200 bg-white p-5 dark:border-surface-700 dark:bg-surface-800',
        className,
      )}
    >
      <Skeleton variant="rounded" height="10rem" className="mb-4" />
      <Skeleton variant="text" height="1.25rem" className="mb-2" />
      <Skeleton variant="text" width="60%" />
      <div className="mt-4 flex items-center gap-2">
        <Skeleton variant="circular" width="2rem" height="2rem" />
        <Skeleton variant="text" width="40%" />
      </div>
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4">
          <Skeleton variant="rounded" width="3rem" height="2.5rem" />
          <Skeleton variant="text" className="flex-1" />
          <Skeleton variant="text" width="5rem" />
          <Skeleton variant="rounded" width="4rem" height="1.5rem" />
        </div>
      ))}
    </div>
  );
}
