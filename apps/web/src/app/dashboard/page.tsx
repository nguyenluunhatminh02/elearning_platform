'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  TrendingUp,
  ArrowRight,
  Award,
  Target,
  Zap,
  Star,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import api from '@/lib/api';
import StatsCard from '@/components/dashboard/StatsCard';
import CourseProgressCard from '@/components/dashboard/CourseProgressCard';
import type { LearningProgress } from '@/types';

/* ─── Types ─────────────────────────────────────────────────────────────────── */

interface DashboardData {
  enrolledCourses: number;
  completedCourses: number;
  hoursWatched: number;
  currentStreak: number;
  recentCourses: LearningProgress[];
  allCourses: LearningProgress[];
}

/* ─── Mock activity data ────────────────────────────────────────────────────── */

const ACTIVITY_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MOCK_ACTIVITY = [45, 90, 30, 120, 60, 180, 75]; // minutes

const ACHIEVEMENTS = [
  { id: '1', name: 'First Steps', icon: Zap, description: 'Complete your first lesson', earned: true },
  { id: '2', name: 'Course Complete', icon: CheckCircle2, description: 'Finish an entire course', earned: true },
  { id: '3', name: 'Week Warrior', icon: Flame, description: '7-day learning streak', earned: true },
  { id: '4', name: 'Quiz Master', icon: Target, description: 'Score 100% on 5 quizzes', earned: false },
  { id: '5', name: 'Top Scholar', icon: Star, description: 'Complete 10 courses', earned: false },
  { id: '6', name: 'Night Owl', icon: Award, description: 'Study past midnight', earned: false },
];

/* ─── Dashboard Page ────────────────────────────────────────────────────────── */

export default function DashboardPage() {
  const { user } = useAuthStore();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetch() {
      try {
        const [statsRes, coursesRes] = await Promise.all([
          api.get('/progress/dashboard-stats'),
          api.get('/progress/my-courses'),
        ]);

        const stats = statsRes.data.data ?? statsRes.data;
        const courses: LearningProgress[] = coursesRes.data.data ?? coursesRes.data ?? [];

        // Sort by last accessed
        const sorted = [...courses].sort(
          (a, b) =>
            new Date(b.lastAccessedAt).getTime() - new Date(a.lastAccessedAt).getTime(),
        );

        setData({
          enrolledCourses: stats.enrolledCourses ?? courses.length,
          completedCourses:
            stats.completedCourses ?? courses.filter((c) => c.progressPercentage >= 100).length,
          hoursWatched: stats.hoursWatched ?? 0,
          currentStreak: stats.currentStreak ?? 0,
          recentCourses: sorted.slice(0, 3),
          allCourses: sorted,
        });
      } catch {
        // Fallback with empty data
        setData({
          enrolledCourses: 0,
          completedCourses: 0,
          hoursWatched: 0,
          currentStreak: 0,
          recentCourses: [],
          allCourses: [],
        });
      } finally {
        setLoading(false);
      }
    }
    fetch();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        {/* Skeleton header */}
        <div className="h-8 w-60 animate-pulse rounded-lg bg-surface-200 dark:bg-surface-700" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl bg-surface-200 dark:bg-surface-700" />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-xl bg-surface-200 dark:bg-surface-700" />
      </div>
    );
  }

  const d = data!;
  const firstName = user?.name?.split(' ')[0] ?? 'there';

  return (
    <div className="space-y-8">
      {/* Welcome */}
      <div>
        <h1 className="text-2xl font-bold text-surface-900 dark:text-white lg:text-3xl">
          Welcome back, {firstName}! 👋
        </h1>
        <p className="mt-1 text-surface-500">
          {d.currentStreak > 0
            ? `You're on a ${d.currentStreak}-day streak! Keep it going.`
            : 'Ready to continue learning today?'}
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          icon={<BookOpen className="h-5 w-5" />}
          title="Enrolled Courses"
          value={d.enrolledCourses}
          change={d.enrolledCourses > 0 ? `${d.enrolledCourses} active` : undefined}
          changeType="neutral"
        />
        <StatsCard
          icon={<CheckCircle2 className="h-5 w-5" />}
          title="Completed Courses"
          value={d.completedCourses}
          change={d.completedCourses > 0 ? '+1 this month' : undefined}
          changeType="positive"
        />
        <StatsCard
          icon={<Clock className="h-5 w-5" />}
          title="Hours Watched"
          value={`${d.hoursWatched}h`}
          change={d.hoursWatched > 0 ? '↑ 12%' : undefined}
          changeType="positive"
        />
        <StatsCard
          icon={<Flame className="h-5 w-5" />}
          title="Current Streak"
          value={`${d.currentStreak} days`}
          change={d.currentStreak >= 7 ? '🔥 On fire!' : undefined}
          changeType="positive"
        />
      </div>

      {/* Continue Learning */}
      {d.recentCourses.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-surface-900 dark:text-white">
              Continue Learning
            </h2>
            <Link
              href="/dashboard/my-courses"
              className="flex items-center gap-1 text-sm font-medium text-primary-600 transition hover:text-primary-700 dark:text-primary-400"
            >
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {d.recentCourses.map((course) => (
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
        </section>
      )}

      {/* Learning Activity Chart */}
      <section>
        <h2 className="mb-4 text-lg font-semibold text-surface-900 dark:text-white">
          This Week&apos;s Activity
        </h2>
        <div className="rounded-xl border border-surface-200 bg-white p-6 dark:border-surface-700 dark:bg-surface-800">
          <div className="flex items-end gap-3">
            {ACTIVITY_DAYS.map((day, idx) => {
              const height = Math.max((MOCK_ACTIVITY[idx] / 180) * 100, 8);
              return (
                <div key={day} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-xs font-medium text-surface-500">{MOCK_ACTIVITY[idx]}m</span>
                  <div className="w-full max-w-[40px]">
                    <div
                      className="w-full rounded-t-md bg-primary-500 transition-all dark:bg-primary-400"
                      style={{ height: `${height}px` }}
                    />
                  </div>
                  <span className="text-xs text-surface-500">{day}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs text-surface-500">
            <TrendingUp className="h-3.5 w-3.5 text-secondary-500" />
            <span>Total: {MOCK_ACTIVITY.reduce((a, b) => a + b, 0)} minutes this week</span>
          </div>
        </div>
      </section>

      {/* My Courses Grid */}
      {d.allCourses.length > 3 && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-surface-900 dark:text-white">My Courses</h2>
            <Link
              href="/dashboard/my-courses"
              className="flex items-center gap-1 text-sm font-medium text-primary-600 transition hover:text-primary-700 dark:text-primary-400"
            >
              See all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {d.allCourses.slice(0, 4).map((course) => (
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
        </section>
      )}

      {/* Achievements */}
      <section>
        <h2 className="mb-4 text-lg font-semibold text-surface-900 dark:text-white">
          Achievements
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {ACHIEVEMENTS.map((badge) => {
            const Icon = badge.icon;
            return (
              <div
                key={badge.id}
                className={`flex flex-col items-center rounded-xl border p-4 text-center transition ${
                  badge.earned
                    ? 'border-primary-200 bg-primary-50 dark:border-primary-500/20 dark:bg-primary-500/5'
                    : 'border-surface-200 bg-surface-50 opacity-50 dark:border-surface-700 dark:bg-surface-800'
                }`}
              >
                <Icon
                  className={`h-8 w-8 ${
                    badge.earned ? 'text-primary-600 dark:text-primary-400' : 'text-surface-400'
                  }`}
                />
                <p className="mt-2 text-xs font-semibold text-surface-900 dark:text-surface-200">
                  {badge.name}
                </p>
                <p className="mt-0.5 text-[10px] text-surface-500">{badge.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Empty state */}
      {d.allCourses.length === 0 && (
        <div className="rounded-xl border-2 border-dashed border-surface-300 p-12 text-center dark:border-surface-600">
          <BookOpen className="mx-auto h-12 w-12 text-surface-400" />
          <h3 className="mt-4 text-lg font-semibold text-surface-900 dark:text-white">
            No courses yet
          </h3>
          <p className="mt-1 text-sm text-surface-500">
            Start your learning journey by browsing our course catalog.
          </p>
          <Link
            href="/courses"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary-600 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-primary-700"
          >
            Browse Courses
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </div>
  );
}
