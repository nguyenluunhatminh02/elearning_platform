'use client';

import { useEffect, useState, useCallback } from 'react';
import { ThumbsUp, User as UserIcon } from 'lucide-react';
import { clsx } from 'clsx';
import { formatDistanceToNow } from 'date-fns';
import RatingStars from './RatingStars';
import api from '@/lib/api';

interface ReviewUser {
  id: string;
  name: string;
  avatar: string | null;
}

interface ReviewItem {
  id: string;
  userId: string;
  courseId: string;
  rating: number;
  comment: string | null;
  isApproved: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
  user?: ReviewUser;
}

interface RatingDistribution {
  [key: number]: number;
}

interface ReviewListProps {
  courseId: string;
  averageRating: number;
  totalReviews?: number;
}

function getRatingDistribution(reviews: ReviewItem[]): RatingDistribution {
  const dist: RatingDistribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  reviews.forEach((r) => {
    const rounded = Math.round(r.rating);
    if (rounded >= 1 && rounded <= 5) dist[rounded]++;
  });
  return dist;
}

export default function ReviewList({ courseId, averageRating, totalReviews }: ReviewListProps) {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalCount, setTotalCount] = useState(totalReviews || 0);

  const fetchReviews = useCallback(
    async (pageNum: number, append = false) => {
      try {
        setLoading(true);
        const { data } = await api.get(`/reviews/course/${courseId}`, {
          params: { page: pageNum, limit: 10 },
        });
        const newReviews = data.data || [];
        setReviews((prev) => (append ? [...prev, ...newReviews] : newReviews));
        setTotalCount(data.meta?.total || totalReviews || newReviews.length);
        setHasMore(data.meta?.hasNext || false);
      } catch {
        if (!append) setReviews([]);
      } finally {
        setLoading(false);
      }
    },
    [courseId, totalReviews],
  );

  useEffect(() => {
    fetchReviews(1);
  }, [fetchReviews]);

  const loadMore = () => {
    const nextPage = page + 1;
    setPage(nextPage);
    fetchReviews(nextPage, true);
  };

  const distribution = getRatingDistribution(reviews);
  const maxDistCount = Math.max(...Object.values(distribution), 1);

  return (
    <div className="space-y-8">
      {/* Rating Overview */}
      <div className="flex flex-col gap-8 sm:flex-row">
        {/* Big rating */}
        <div className="flex flex-col items-center justify-center rounded-xl bg-surface-50 px-8 py-6 dark:bg-surface-800/50">
          <span className="text-5xl font-bold text-surface-900 dark:text-white">
            {averageRating.toFixed(1)}
          </span>
          <RatingStars rating={averageRating} size="md" className="mt-2" />
          <span className="mt-1 text-sm text-surface-500 dark:text-surface-400">
            {totalCount.toLocaleString()} review{totalCount !== 1 ? 's' : ''}
          </span>
        </div>

        {/* Distribution bars */}
        <div className="flex-1 space-y-2">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = distribution[star] || 0;
            const percentage = totalCount > 0 ? (count / totalCount) * 100 : 0;

            return (
              <div key={star} className="flex items-center gap-3">
                <span className="w-8 text-right text-sm font-medium text-surface-600 dark:text-surface-400">
                  {star} ★
                </span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-200 dark:bg-surface-700">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all duration-500"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
                <span className="w-10 text-right text-sm text-surface-500 dark:text-surface-400">
                  {Math.round(percentage)}%
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Reviews List */}
      <div className="divide-y divide-surface-200 dark:divide-surface-700">
        {reviews.map((review) => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </div>

      {loading && reviews.length === 0 && (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <ReviewSkeleton key={i} />
          ))}
        </div>
      )}

      {!loading && reviews.length === 0 && (
        <div className="rounded-xl border border-dashed border-surface-300 py-12 text-center dark:border-surface-600">
          <p className="text-surface-500 dark:text-surface-400">No reviews yet.</p>
          <p className="mt-1 text-sm text-surface-400">Be the first to review this course!</p>
        </div>
      )}

      {/* Load More */}
      {hasMore && (
        <div className="text-center">
          <button
            onClick={loadMore}
            disabled={loading}
            className="btn-secondary px-8"
          >
            {loading ? 'Loading...' : 'Load More Reviews'}
          </button>
        </div>
      )}
    </div>
  );
}

function ReviewCard({ review }: { review: ReviewItem }) {
  const [helpful, setHelpful] = useState(false);

  return (
    <div className="py-6 first:pt-0">
      <div className="flex items-start gap-4">
        {/* Avatar */}
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-100 dark:bg-primary-900/30">
          {review.user?.avatar ? (
            <img
              src={review.user.avatar}
              alt={review.user.name}
              className="h-10 w-10 rounded-full object-cover"
            />
          ) : (
            <UserIcon className="h-5 w-5 text-primary-600 dark:text-primary-400" />
          )}
        </div>

        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-surface-900 dark:text-white">
              {review.user?.name || 'Anonymous'}
            </span>
            <RatingStars rating={review.rating} size="sm" />
            <span className="text-xs text-surface-400">
              {formatDistanceToNow(new Date(review.createdAt), { addSuffix: true })}
            </span>
          </div>

          {review.comment && (
            <p className="mt-2 text-sm leading-relaxed text-surface-700 dark:text-surface-300">
              {review.comment}
            </p>
          )}

          <button
            onClick={() => setHelpful(!helpful)}
            className={clsx(
              'mt-3 flex items-center gap-1.5 text-xs transition-colors',
              helpful
                ? 'font-medium text-primary-600 dark:text-primary-400'
                : 'text-surface-400 hover:text-surface-600 dark:hover:text-surface-300',
            )}
          >
            <ThumbsUp className={clsx('h-3.5 w-3.5', helpful && 'fill-current')} />
            Helpful
          </button>
        </div>
      </div>
    </div>
  );
}

function ReviewSkeleton() {
  return (
    <div className="flex items-start gap-4 py-6">
      <div className="h-10 w-10 animate-pulse rounded-full bg-surface-200 dark:bg-surface-700" />
      <div className="flex-1 space-y-3">
        <div className="flex items-center gap-2">
          <div className="h-4 w-24 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
          <div className="h-3 w-20 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
        </div>
        <div className="h-3 w-full animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
        <div className="h-3 w-3/4 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
      </div>
    </div>
  );
}
