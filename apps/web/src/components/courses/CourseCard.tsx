'use client';

import Link from 'next/link';
import Image from 'next/image';
import { BookOpen, Clock, Users } from 'lucide-react';
import { clsx } from 'clsx';
import RatingStars from './RatingStars';
import type { CourseWithInstructor } from '@/types';

interface CourseCardProps {
  course: CourseWithInstructor;
  className?: string;
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function getThumbnailUrl(course: CourseWithInstructor): string | null {
  if (course.thumbnail) return course.thumbnail;
  return null;
}

export default function CourseCard({ course, className }: CourseCardProps) {
  const currentPrice = course.discountPrice ?? course.price;
  const hasDiscount =
    course.discountPrice !== null &&
    course.discountPrice !== undefined &&
    course.discountPrice < course.price;
  const thumbnailUrl = getThumbnailUrl(course);

  return (
    <Link
      href={`/courses/${course.slug}`}
      className={clsx(
        'card group flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1',
        className,
      )}
    >
      {/* Thumbnail */}
      <div className="relative aspect-video overflow-hidden bg-surface-100 dark:bg-surface-700">
        {thumbnailUrl ? (
          <Image
            src={thumbnailUrl}
            alt={course.title}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, 33vw"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-primary-400 to-primary-600">
            <BookOpen className="h-12 w-12 text-white/60" />
          </div>
        )}

        {/* Category badge */}
        {course.category && (
          <span className="absolute left-3 top-3 rounded-full bg-primary-600/90 px-2.5 py-0.5 text-xs font-medium text-white backdrop-blur-sm">
            {course.category.name}
          </span>
        )}

        {/* Level badge */}
        {course.level && (
          <span className="absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-0.5 text-xs font-medium text-white backdrop-blur-sm">
            {course.level.replace('_', ' ')}
          </span>
        )}

        {/* Discount badge */}
        {hasDiscount && (
          <span className="absolute left-3 bottom-3 rounded-md bg-accent-500 px-2 py-0.5 text-xs font-bold text-white">
            {Math.round(((course.price - (course.discountPrice as number)) / course.price) * 100)}% OFF
          </span>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-sm font-semibold text-surface-900 transition-colors group-hover:text-primary-600 dark:text-white dark:group-hover:text-primary-400">
          {course.title}
        </h3>

        {course.instructor && (
          <p className="mt-1.5 text-xs text-surface-500 dark:text-surface-400">
            {course.instructor.name}
          </p>
        )}

        {/* Rating */}
        <div className="mt-2 flex items-center gap-1.5">
          <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
            {(course.averageRating || 0).toFixed(1)}
          </span>
          <RatingStars rating={course.averageRating || 0} size="sm" />
          <span className="text-xs text-surface-400">
            ({(course.totalStudents || 0).toLocaleString()})
          </span>
        </div>

        {/* Meta */}
        <div className="mt-2 flex items-center gap-3 text-xs text-surface-500 dark:text-surface-400">
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {formatDuration(course.totalDuration || 0)}
          </span>
          <span className="flex items-center gap-1">
            <BookOpen className="h-3 w-3" />
            {course.totalLessons || 0} lessons
          </span>
          <span className="flex items-center gap-1">
            <Users className="h-3 w-3" />
            {(course.totalStudents || 0).toLocaleString()}
          </span>
        </div>

        {/* Price */}
        <div className="mt-auto pt-3 flex items-center gap-2 border-t border-surface-100 dark:border-surface-700">
          <span className="text-lg font-bold text-surface-900 dark:text-white">
            {currentPrice === 0 ? 'Free' : `$${currentPrice.toFixed(2)}`}
          </span>
          {hasDiscount && (
            <span className="text-sm text-surface-400 line-through">
              ${course.price.toFixed(2)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

export function CourseCardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <div className="aspect-video animate-pulse bg-surface-200 dark:bg-surface-700" />
      <div className="space-y-3 p-4">
        <div className="h-4 w-3/4 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
        <div className="flex items-center gap-2">
          <div className="h-3 w-8 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
          <div className="flex gap-0.5">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-3 w-3 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
            ))}
          </div>
        </div>
        <div className="h-5 w-1/4 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
      </div>
    </div>
  );
}
