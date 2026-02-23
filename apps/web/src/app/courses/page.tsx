'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search, ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react';
import CourseCard, { CourseCardSkeleton } from '@/components/courses/CourseCard';
import CourseFilters from '@/components/courses/CourseFilters';
import api from '@/lib/api';
import type { CourseWithInstructor, CourseFilters as CourseFiltersType, PaginatedResponse } from '@/types';

const SORT_OPTIONS = [
  { label: 'Most Popular', value: 'popular' },
  { label: 'Newest', value: 'newest' },
  { label: 'Highest Rated', value: 'rating' },
  { label: 'Price: Low to High', value: 'price_low' },
  { label: 'Price: High to Low', value: 'price_high' },
] as const;

function CoursesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [courses, setCourses] = useState<CourseWithInstructor[]>([]);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState({
    total: 0,
    page: 1,
    limit: 12,
    totalPages: 0,
    hasNext: false,
    hasPrev: false,
  });

  const [filters, setFilters] = useState<CourseFiltersType>({
    search: searchParams.get('search') || '',
    categoryId: searchParams.get('category') || undefined,
    level: (searchParams.get('level') as CourseFiltersType['level']) || undefined,
    minPrice: searchParams.get('minPrice') ? Number(searchParams.get('minPrice')) : undefined,
    maxPrice: searchParams.get('maxPrice') ? Number(searchParams.get('maxPrice')) : undefined,
    rating: searchParams.get('rating') ? Number(searchParams.get('rating')) : undefined,
    sortBy: (searchParams.get('sort') as CourseFiltersType['sortBy']) || 'popular',
    page: searchParams.get('page') ? Number(searchParams.get('page')) : 1,
    limit: 12,
  });

  const [searchInput, setSearchInput] = useState(filters.search || '');

  const fetchCourses = useCallback(async (currentFilters: CourseFiltersType) => {
    try {
      setLoading(true);
      const params: Record<string, string | number> = {
        status: 'PUBLISHED',
        page: currentFilters.page || 1,
        limit: currentFilters.limit || 12,
      };
      if (currentFilters.search) params.search = currentFilters.search;
      if (currentFilters.categoryId) params.categoryId = currentFilters.categoryId;
      if (currentFilters.level) params.level = currentFilters.level;
      if (currentFilters.minPrice !== undefined) params.minPrice = currentFilters.minPrice;
      if (currentFilters.maxPrice !== undefined) params.maxPrice = currentFilters.maxPrice;
      if (currentFilters.rating) params.rating = currentFilters.rating;
      if (currentFilters.sortBy) params.sortBy = currentFilters.sortBy;

      const { data } = await api.get<PaginatedResponse<CourseWithInstructor>>('/courses', { params });
      setCourses(data.data || []);
      setMeta(
        data.meta || {
          total: (data.data || []).length,
          page: 1,
          limit: 12,
          totalPages: 1,
          hasNext: false,
          hasPrev: false,
        },
      );
    } catch {
      setCourses([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCourses(filters);
    // Sync URL
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.categoryId) params.set('category', filters.categoryId);
    if (filters.level) params.set('level', filters.level);
    if (filters.minPrice !== undefined) params.set('minPrice', String(filters.minPrice));
    if (filters.maxPrice !== undefined) params.set('maxPrice', String(filters.maxPrice));
    if (filters.rating) params.set('rating', String(filters.rating));
    if (filters.sortBy && filters.sortBy !== 'popular') params.set('sort', filters.sortBy);
    if (filters.page && filters.page > 1) params.set('page', String(filters.page));
    const qs = params.toString();
    router.replace(`/courses${qs ? `?${qs}` : ''}`, { scroll: false });
  }, [filters, fetchCourses, router]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setFilters((prev) => ({ ...prev, search: searchInput, page: 1 }));
  };

  const handleSortChange = (sortBy: CourseFiltersType['sortBy']) => {
    setFilters((prev) => ({ ...prev, sortBy, page: 1 }));
  };

  const handlePageChange = (page: number) => {
    setFilters((prev) => ({ ...prev, page }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="mb-8">
        <h1 className="section-title">Explore Courses</h1>
        <p className="section-subtitle">
          Discover courses taught by expert instructors to advance your career
        </p>
      </div>

      {/* Search Bar */}
      <form onSubmit={handleSearch} className="mb-6">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-surface-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search for courses, topics, or instructors..."
            className="input-field pl-12 pr-24"
          />
          <button
            type="submit"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg bg-primary-600 px-5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-primary-700"
          >
            Search
          </button>
        </div>
      </form>

      <div className="flex gap-8">
        {/* Filters Sidebar */}
        <CourseFilters
          filters={filters}
          onChange={(newFilters) => setFilters(newFilters)}
        />

        {/* Main Content */}
        <div className="flex-1">
          {/* Top bar */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-surface-600 dark:text-surface-400">
              {loading ? (
                <span className="inline-block h-4 w-32 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
              ) : (
                <>
                  Showing{' '}
                  <span className="font-semibold text-surface-900 dark:text-white">
                    {meta.total.toLocaleString()}
                  </span>{' '}
                  results
                  {filters.search && (
                    <>
                      {' '}
                      for &ldquo;
                      <span className="font-semibold text-surface-900 dark:text-white">
                        {filters.search}
                      </span>
                      &rdquo;
                    </>
                  )}
                </>
              )}
            </p>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="hidden h-4 w-4 text-surface-400 sm:block" />
              <select
                value={filters.sortBy || 'popular'}
                onChange={(e) => handleSortChange(e.target.value as CourseFiltersType['sortBy'])}
                className="rounded-lg border border-surface-300 bg-white px-3 py-2 text-sm text-surface-700 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20 dark:border-surface-600 dark:bg-surface-800 dark:text-surface-200"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Course Grid */}
          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {[...Array(12)].map((_, i) => (
                <CourseCardSkeleton key={i} />
              ))}
            </div>
          ) : courses.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {courses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-surface-300 py-20 text-center dark:border-surface-600">
              <Search className="mx-auto h-12 w-12 text-surface-300 dark:text-surface-600" />
              <h3 className="mt-4 text-lg font-semibold text-surface-900 dark:text-white">
                No courses found
              </h3>
              <p className="mt-2 text-surface-500 dark:text-surface-400">
                Try adjusting your search or filters to find what you&apos;re looking for.
              </p>
              <button
                onClick={() =>
                  setFilters({
                    search: '',
                    sortBy: 'popular',
                    page: 1,
                    limit: 12,
                  })
                }
                className="btn-primary mt-4"
              >
                Clear all filters
              </button>
            </div>
          )}

          {/* Pagination */}
          {meta.totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-2">
              <button
                onClick={() => handlePageChange(meta.page - 1)}
                disabled={!meta.hasPrev}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-surface-300 text-surface-600 transition-colors hover:bg-surface-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-surface-600 dark:text-surface-400 dark:hover:bg-surface-800"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              {generatePageNumbers(meta.page, meta.totalPages).map((p, idx) =>
                p === -1 ? (
                  <span
                    key={`ellipsis-${idx}`}
                    className="px-2 text-surface-400"
                  >
                    ...
                  </span>
                ) : (
                  <button
                    key={p}
                    onClick={() => handlePageChange(p)}
                    className={`flex h-10 w-10 items-center justify-center rounded-lg text-sm font-medium transition-colors ${
                      p === meta.page
                        ? 'bg-primary-600 text-white shadow-sm'
                        : 'border border-surface-300 text-surface-600 hover:bg-surface-50 dark:border-surface-600 dark:text-surface-400 dark:hover:bg-surface-800'
                    }`}
                  >
                    {p}
                  </button>
                ),
              )}

              <button
                onClick={() => handlePageChange(meta.page + 1)}
                disabled={!meta.hasNext}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-surface-300 text-surface-600 transition-colors hover:bg-surface-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-surface-600 dark:text-surface-400 dark:hover:bg-surface-800"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function generatePageNumbers(current: number, total: number): number[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

  const pages: number[] = [1];
  if (current > 3) pages.push(-1); // ellipsis

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) pages.push(i);

  if (current < total - 2) pages.push(-1); // ellipsis
  pages.push(total);

  return pages;
}

export default function CoursesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-8">
            <div className="h-8 w-48 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
            <div className="mt-3 h-5 w-80 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[...Array(12)].map((_, i) => (
              <CourseCardSkeleton key={i} />
            ))}
          </div>
        </div>
      }
    >
      <CoursesContent />
    </Suspense>
  );
}
