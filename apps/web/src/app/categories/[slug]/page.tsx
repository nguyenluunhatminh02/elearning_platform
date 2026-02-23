'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, BookOpen, Filter, Star, Users } from 'lucide-react';
import api from '@/lib/api';
import Skeleton from '@/components/ui/Skeleton';
import Badge from '@/components/ui/Badge';
import Pagination from '@/components/ui/Pagination';
import type { Category, CourseWithInstructor } from '@/types';

export default function CategoryCoursesPage() {
  const params = useParams();
  const slug = params.slug as string;

  const [category, setCategory] = useState<Category | null>(null);
  const [courses, setCourses] = useState<CourseWithInstructor[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [sortBy, setSortBy] = useState('popular');

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const [catRes, coursesRes] = await Promise.all([
          api.get(`/categories/slug/${slug}`),
          api.get(`/courses`, { params: { categorySlug: slug, page, limit: 12, sortBy } }),
        ]);

        setCategory(catRes.data.data ?? catRes.data);
        const courseData = coursesRes.data;
        setCourses(courseData.data ?? []);
        setTotalPages(courseData.meta?.totalPages ?? 1);
      } catch {
        // Fallback
        setCategory({
          id: '1',
          name: slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
          slug,
          description: 'Explore courses in this category.',
          icon: null,
          parentId: null,
          coursesCount: 0,
        });
        setCourses([]);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [slug, page, sortBy]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Banner */}
      <div className="rounded-xl bg-gradient-to-r from-primary-600 to-primary-800 p-8 text-white sm:p-12">
        <Link
          href="/categories"
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-primary-200 hover:text-white transition"
        >
          <ArrowLeft className="h-4 w-4" /> All Categories
        </Link>
        <h1 className="text-3xl font-extrabold sm:text-4xl">
          {loading ? <Skeleton variant="text" height="2.5rem" width="60%" /> : category?.name}
        </h1>
        {category?.description && (
          <p className="mt-3 max-w-2xl text-primary-100">{category.description}</p>
        )}
        <div className="mt-4 flex items-center gap-4 text-sm text-primary-200">
          <span className="flex items-center gap-1">
            <BookOpen className="h-4 w-4" />
            {category?.coursesCount ?? 0} courses
          </span>
        </div>
      </div>

      {/* Controls */}
      <div className="mt-8 flex items-center justify-between">
        <p className="text-sm text-surface-500 dark:text-surface-400">
          {loading ? '...' : `${courses.length} courses found`}
        </p>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-surface-400" />
          <select
            value={sortBy}
            onChange={(e) => { setSortBy(e.target.value); setPage(1); }}
            className="rounded-lg border border-surface-300 bg-white px-3 py-1.5 text-sm text-surface-700 dark:border-surface-600 dark:bg-surface-800 dark:text-surface-300"
          >
            <option value="popular">Most Popular</option>
            <option value="newest">Newest</option>
            <option value="rating">Highest Rated</option>
            <option value="price_low">Price: Low to High</option>
            <option value="price_high">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Course Grid */}
      {loading ? (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl border border-surface-200 bg-white p-4 dark:border-surface-700 dark:bg-surface-800"
            >
              <Skeleton variant="rounded" height="10rem" className="mb-3" />
              <Skeleton variant="text" height="1.25rem" className="mb-1" />
              <Skeleton variant="text" width="70%" className="mb-3" />
              <Skeleton variant="text" width="40%" />
            </div>
          ))}
        </div>
      ) : courses.length > 0 ? (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <Link
              key={course.id}
              href={`/courses/${course.slug}`}
              className="group overflow-hidden rounded-xl border border-surface-200 bg-white shadow-sm transition hover:shadow-md dark:border-surface-700 dark:bg-surface-800"
            >
              <div className="aspect-video bg-surface-100 dark:bg-surface-700">
                {course.thumbnail ? (
                  <img
                    src={course.thumbnail}
                    alt={course.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <BookOpen className="h-10 w-10 text-surface-300" />
                  </div>
                )}
              </div>
              <div className="p-4">
                <h3 className="font-semibold text-surface-900 group-hover:text-primary-600 dark:text-white dark:group-hover:text-primary-400 line-clamp-2">
                  {course.title}
                </h3>
                <p className="mt-1 text-xs text-surface-500">{course.instructor?.name ?? 'Instructor'}</p>

                <div className="mt-2 flex items-center gap-3 text-xs text-surface-500">
                  <span className="flex items-center gap-1">
                    <Star className="h-3.5 w-3.5 text-amber-400" />
                    {course.averageRating?.toFixed(1) ?? '—'}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" />
                    {course.totalStudents ?? 0}
                  </span>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  {course.discountPrice != null ? (
                    <>
                      <span className="text-lg font-bold text-surface-900 dark:text-white">
                        ${course.discountPrice}
                      </span>
                      <span className="text-sm text-surface-400 line-through">${course.price}</span>
                    </>
                  ) : (
                    <span className="text-lg font-bold text-surface-900 dark:text-white">
                      {course.price === 0 ? 'Free' : `$${course.price}`}
                    </span>
                  )}
                  <Badge variant="primary" size="sm" className="ml-auto">
                    {course.level}
                  </Badge>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="mt-20 text-center">
          <BookOpen className="mx-auto h-12 w-12 text-surface-300 dark:text-surface-600" />
          <h3 className="mt-4 text-lg font-semibold text-surface-900 dark:text-white">
            No courses yet
          </h3>
          <p className="mt-1 text-sm text-surface-500">
            There are no courses in this category yet. Check back later!
          </p>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-10 flex justify-center">
          <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
