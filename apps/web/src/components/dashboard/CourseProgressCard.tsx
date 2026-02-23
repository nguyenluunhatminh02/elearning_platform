'use client';

import Link from 'next/link';
import Image from 'next/image';
import { BookOpen, Clock } from 'lucide-react';
import { clsx } from 'clsx';
import { formatDistanceToNow } from 'date-fns';

interface CourseProgressCardProps {
  courseId: string;
  title: string;
  thumbnail: string | null;
  totalLessons: number;
  completedLessons: number;
  progressPercentage: number;
  lastAccessedAt?: Date | string;
  className?: string;
}

export default function CourseProgressCard({
  courseId,
  title,
  thumbnail,
  totalLessons,
  completedLessons,
  progressPercentage,
  lastAccessedAt,
  className,
}: CourseProgressCardProps) {
  const isCompleted = progressPercentage >= 100;

  return (
    <Link
      href={`/learn/${courseId}`}
      className={clsx(
        'group flex flex-col overflow-hidden rounded-xl border border-surface-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-surface-700 dark:bg-surface-800',
        className,
      )}
    >
      {/* Thumbnail */}
      <div className="relative aspect-video overflow-hidden bg-surface-100 dark:bg-surface-700">
        {thumbnail ? (
          <Image
            src={thumbnail}
            alt={title}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-primary-400 to-primary-600">
            <BookOpen className="h-10 w-10 text-white/60" />
          </div>
        )}

        {/* Progress overlay */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-surface-300/50 dark:bg-surface-600/50">
          <div
            className={clsx(
              'h-full transition-all',
              isCompleted ? 'bg-secondary-500' : 'bg-primary-500',
            )}
            style={{ width: `${Math.min(progressPercentage, 100)}%` }}
          />
        </div>

        {isCompleted && (
          <div className="absolute right-2 top-2 rounded-full bg-secondary-500 px-2 py-0.5 text-xs font-bold text-white">
            ✓ Complete
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-sm font-semibold text-surface-900 group-hover:text-primary-600 dark:text-surface-100 dark:group-hover:text-primary-400">
          {title}
        </h3>

        <div className="mt-auto pt-3">
          {/* Progress bar */}
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-100 dark:bg-surface-700">
              <div
                className={clsx(
                  'h-full rounded-full transition-all',
                  isCompleted ? 'bg-secondary-500' : 'bg-primary-500',
                )}
                style={{ width: `${Math.min(progressPercentage, 100)}%` }}
              />
            </div>
            <span className="text-xs font-medium text-surface-500">{Math.round(progressPercentage)}%</span>
          </div>

          <div className="mt-2 flex items-center justify-between text-xs text-surface-500">
            <span>
              {completedLessons}/{totalLessons} lessons
            </span>
            {lastAccessedAt && (
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {formatDistanceToNow(new Date(lastAccessedAt), { addSuffix: true })}
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
