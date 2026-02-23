'use client';

import { useState, useEffect, useMemo } from 'react';
import { BookOpen, Search, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { clsx } from 'clsx';
import api from '@/lib/api';
import CourseProgressCard from '@/components/dashboard/CourseProgressCard';
import type { LearningProgress } from '@/types';

type FilterTab = 'all' | 'in-progress' | 'completed';

export default function MyCoursesPage() {
  const [courses, setCourses] = useState<LearningProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    async function fetch() {
      try {
        const { data } = await api.get('/progress/my-courses');
        const list: LearningProgress[] = data.data ?? data ?? [];
        setCourses(
          [...list].sort(
            (a, b) =>
              new Date(b.lastAccessedAt).getTime() - new Date(a.lastAccessedAt).getTime(),
          ),
        );
      } catch {
        setCourses([]);
      } finally {
        setLoading(false);
      }
    }
    fetch();
  }, []);

  const filtered = useMemo(() => {
    let list = courses;

    // Tab filter
    if (activeTab === 'in-progress') {
      list = list.filter((c) => c.progressPercentage < 100);
    } else if (activeTab === 'completed') {
      list = list.filter((c) => c.progressPercentage >= 100);
    }

    // Search
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((c) => c.courseTitle.toLowerCase().includes(q));
    }

    return list;
  }, [courses, activeTab, search]);

  const tabs: { value: FilterTab; label: string; count: number }[] = [
    { value: 'all', label: 'All', count: courses.length },
    { value: 'in-progress', label: 'In Progress', count: courses.filter((c) => c.progressPercentage < 100).length },
    { value: 'completed', label: 'Completed', count: courses.filter((c) => c.progressPercentage >= 100).length },
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-surface-200 dark:bg-surface-700" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-xl bg-surface-200 dark:bg-surface-700" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-surface-900 dark:text-white">My Courses</h1>
        <p className="mt-1 text-sm text-surface-500">
          {courses.length} course{courses.length !== 1 ? 's' : ''} enrolled
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Tabs */}
        <div className="flex gap-1 rounded-lg bg-surface-100 p-1 dark:bg-surface-700/50">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setActiveTab(tab.value)}
              className={clsx(
                'rounded-md px-4 py-1.5 text-sm font-medium transition',
                activeTab === tab.value
                  ? 'bg-white text-surface-900 shadow-sm dark:bg-surface-600 dark:text-white'
                  : 'text-surface-500 hover:text-surface-700 dark:hover:text-surface-300',
              )}
            >
              {tab.label}
              <span className="ml-1.5 text-xs text-surface-400">({tab.count})</span>
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-surface-400" />
          <input
            type="text"
            placeholder="Search courses..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-surface-200 bg-white py-2 pl-10 pr-4 text-sm text-surface-900 placeholder:text-surface-400 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-surface-700 dark:bg-surface-800 dark:text-white sm:w-72"
          />
        </div>
      </div>

      {/* Grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((course) => (
            <CourseProgressCard
              key={course.courseId}
              courseId={course.courseId}
              title={course.courseTitle}
              thumbnail={course.courseThumbnail}
              totalLessons={course.totalLessons}
              completedLessons={course.completedLessons}
              progressPercentage={course.progressPercentage}
              lastAccessedAt={course.lastAccessedAt}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border-2 border-dashed border-surface-300 p-12 text-center dark:border-surface-600">
          <BookOpen className="mx-auto h-10 w-10 text-surface-400" />
          <h3 className="mt-3 text-base font-semibold text-surface-900 dark:text-white">
            {search ? 'No courses match your search' : activeTab === 'completed' ? 'No completed courses yet' : 'No courses found'}
          </h3>
          <p className="mt-1 text-sm text-surface-500">
            {search
              ? 'Try a different search term.'
              : 'Browse our catalog to find courses that interest you.'}
          </p>
          {!search && (
            <Link
              href="/courses"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-primary-700"
            >
              Browse Courses <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
