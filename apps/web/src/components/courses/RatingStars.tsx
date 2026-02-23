'use client';

import { Star } from 'lucide-react';
import { useState } from 'react';
import { clsx } from 'clsx';

interface RatingStarsProps {
  rating: number;
  maxRating?: number;
  size?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
  onChange?: (rating: number) => void;
  showValue?: boolean;
  className?: string;
}

const sizeMap = {
  sm: 'h-3.5 w-3.5',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
};

export default function RatingStars({
  rating,
  maxRating = 5,
  size = 'sm',
  interactive = false,
  onChange,
  showValue = false,
  className,
}: RatingStarsProps) {
  const [hoverRating, setHoverRating] = useState(0);
  const displayRating = interactive && hoverRating > 0 ? hoverRating : rating;

  return (
    <div className={clsx('flex items-center gap-1', className)}>
      <div className="flex items-center">
        {[...Array(maxRating)].map((_, i) => {
          const starIndex = i + 1;
          const fillPercentage = Math.min(
            100,
            Math.max(0, (displayRating - i) * 100),
          );

          return (
            <button
              key={i}
              type="button"
              disabled={!interactive}
              className={clsx(
                'relative shrink-0',
                interactive
                  ? 'cursor-pointer transition-transform hover:scale-110'
                  : 'cursor-default',
              )}
              onClick={() => interactive && onChange?.(starIndex)}
              onMouseEnter={() => interactive && setHoverRating(starIndex)}
              onMouseLeave={() => interactive && setHoverRating(0)}
              aria-label={`${starIndex} star${starIndex > 1 ? 's' : ''}`}
            >
              {/* Background (empty) star */}
              <Star
                className={clsx(
                  sizeMap[size],
                  'fill-surface-200 text-surface-200 dark:fill-surface-600 dark:text-surface-600',
                )}
              />
              {/* Foreground (filled) star with clip */}
              {fillPercentage > 0 && (
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ width: `${fillPercentage}%` }}
                >
                  <Star
                    className={clsx(
                      sizeMap[size],
                      'fill-amber-400 text-amber-400',
                    )}
                  />
                </div>
              )}
            </button>
          );
        })}
      </div>
      {showValue && (
        <span className="ml-1 text-sm font-semibold text-amber-600 dark:text-amber-400">
          {rating.toFixed(1)}
        </span>
      )}
    </div>
  );
}
