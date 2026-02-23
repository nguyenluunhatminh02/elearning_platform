'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  Users,
  DollarSign,
  Star,
  Plus,
  BarChart3,
  TrendingUp,
  ArrowUpRight,
  Clock,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import api from '@/lib/api';
import StatsCard from '@/components/dashboard/StatsCard';
import Button from '@/components/ui/Button';
import Skeleton from '@/components/ui/Skeleton';
import Badge from '@/components/ui/Badge';

/* ─── Types ─────────────────────────────────────────────────────────────────── */

interface InstructorStats {
  totalCourses: number;
  totalStudents: number;
  totalRevenue: number;
  averageRating: number;
}

interface RevenuePoint {
  month: string;
  revenue: number;
}

interface RecentEnrollment {
  id: string;
  studentName: string;
  courseTitle: string;
  enrolledAt: string;
  amount: number;
}

/* ─── Mock chart data ───────────────────────────────────────────────────────── */

const MOCK_REVENUE: RevenuePoint[] = [
  { month: 'Aug', revenue: 2400 },
  { month: 'Sep', revenue: 3100 },
  { month: 'Oct', revenue: 2800 },
  { month: 'Nov', revenue: 4200 },
  { month: 'Dec', revenue: 3900 },
  { month: 'Jan', revenue: 5100 },
  { month: 'Feb', revenue: 4700 },
];

const MOCK_ENROLLMENTS: RecentEnrollment[] = [
  { id: '1', studentName: 'Alice Johnson', courseTitle: 'React Masterclass', enrolledAt: '2026-02-22T10:30:00Z', amount: 49.99 },
  { id: '2', studentName: 'Bob Smith', courseTitle: 'Node.js Deep Dive', enrolledAt: '2026-02-22T08:15:00Z', amount: 39.99 },
  { id: '3', studentName: 'Carol White', courseTitle: 'React Masterclass', enrolledAt: '2026-02-21T16:45:00Z', amount: 49.99 },
  { id: '4', studentName: 'David Brown', courseTitle: 'TypeScript Complete', enrolledAt: '2026-02-21T11:20:00Z', amount: 29.99 },
  { id: '5', studentName: 'Eva Martinez', courseTitle: 'Next.js Pro', enrolledAt: '2026-02-20T14:00:00Z', amount: 59.99 },
];

/* ─── Revenue Chart (simple SVG bar chart) ──────────────────────────────────── */

function RevenueChart({ data }: { data: RevenuePoint[] }) {
  const max = Math.max(...data.map((d) => d.revenue), 1);

  return (
    <div className="flex h-48 items-end gap-3">
      {data.map((point) => {
        const heightPct = (point.revenue / max) * 100;
        return (
          <div key={point.month} className="flex flex-1 flex-col items-center gap-1">
            <span className="text-[10px] font-medium text-surface-500">
              ${(point.revenue / 1000).toFixed(1)}k
            </span>
            <div
              className="w-full rounded-t-md bg-primary-500 transition-all dark:bg-primary-400"
              style={{ height: `${heightPct}%`, minHeight: '4px' }}
            />
            <span className="text-[10px] text-surface-400">{point.month}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ─── Component ─────────────────────────────────────────────────────────────── */

export default function InstructorDashboard() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [stats, setStats] = useState<InstructorStats | null>(null);
  const [revenueData, setRevenueData] = useState<RevenuePoint[]>(MOCK_REVENUE);
  const [enrollments, setEnrollments] = useState<RecentEnrollment[]>(MOCK_ENROLLMENTS);
  const [loading, setLoading] = useState(true);

  // Guard: instructor/admin only
  useEffect(() => {
    if (user && user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN') {
      router.replace('/dashboard');
    }
  }, [user, router]);

  useEffect(() => {
    async function fetchStats() {
      try {
        const { data } = await api.get('/courses/instructor/stats');
        const s = data.data ?? data;
        setStats({
          totalCourses: s.totalCourses ?? 0,
          totalStudents: s.totalStudents ?? 0,
          totalRevenue: s.totalRevenue ?? 0,
          averageRating: s.averageRating ?? 0,
        });

        if (s.revenueHistory) setRevenueData(s.revenueHistory);
        if (s.recentEnrollments) setEnrollments(s.recentEnrollments);
      } catch {
        setStats({ totalCourses: 12, totalStudents: 1453, totalRevenue: 24850, averageRating: 4.7 });
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, []);

  if (!user || (user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN')) {
    return null;
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-surface-900 dark:text-white">
            Instructor Dashboard
          </h1>
          <p className="mt-1 text-sm text-surface-500">
            Welcome back, {user.name}. Here&apos;s an overview of your courses.
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="primary"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => router.push('/dashboard/instructor/courses/new')}
          >
            Create Course
          </Button>
          <Button
            variant="outline"
            leftIcon={<BarChart3 className="h-4 w-4" />}
            onClick={() => router.push('/dashboard/instructor/courses')}
          >
            View Analytics
          </Button>
        </div>
      </div>

      {/* Stats */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl border border-surface-200 bg-white p-5 dark:border-surface-700 dark:bg-surface-800"
            >
              <Skeleton variant="circular" width="2.5rem" height="2.5rem" />
              <Skeleton variant="text" height="2rem" className="mt-4 w-1/2" />
              <Skeleton variant="text" width="60%" className="mt-1" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatsCard
            icon={<BookOpen className="h-5 w-5" />}
            title="Total Courses"
            value={stats?.totalCourses ?? 0}
            change="+2 this month"
            changeType="positive"
          />
          <StatsCard
            icon={<Users className="h-5 w-5" />}
            title="Total Students"
            value={stats?.totalStudents?.toLocaleString() ?? '0'}
            change="+128 this month"
            changeType="positive"
          />
          <StatsCard
            icon={<DollarSign className="h-5 w-5" />}
            title="Total Revenue"
            value={`$${(stats?.totalRevenue ?? 0).toLocaleString()}`}
            change="+18%"
            changeType="positive"
          />
          <StatsCard
            icon={<Star className="h-5 w-5" />}
            title="Average Rating"
            value={stats?.averageRating?.toFixed(1) ?? '0.0'}
            change="Top 10%"
            changeType="positive"
          />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Revenue Chart */}
        <div className="rounded-xl border border-surface-200 bg-white p-6 shadow-sm dark:border-surface-700 dark:bg-surface-800 lg:col-span-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-surface-900 dark:text-white">Revenue</h2>
              <p className="text-sm text-surface-500">Last 7 months</p>
            </div>
            <div className="flex items-center gap-1 text-sm font-medium text-secondary-600 dark:text-secondary-400">
              <TrendingUp className="h-4 w-4" />
              +18.2%
            </div>
          </div>
          <div className="mt-6">
            <RevenueChart data={revenueData} />
          </div>
        </div>

        {/* Quick Actions */}
        <div className="rounded-xl border border-surface-200 bg-white p-6 shadow-sm dark:border-surface-700 dark:bg-surface-800 lg:col-span-2">
          <h2 className="text-lg font-semibold text-surface-900 dark:text-white">Quick Actions</h2>
          <div className="mt-4 space-y-3">
            <Link
              href="/dashboard/instructor/courses/new"
              className="flex items-center gap-3 rounded-lg border border-surface-200 p-3 transition hover:bg-surface-50 dark:border-surface-700 dark:hover:bg-surface-700/50"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-50 text-primary-600 dark:bg-primary-500/10 dark:text-primary-400">
                <Plus className="h-4 w-4" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-surface-900 dark:text-white">Create Course</p>
                <p className="text-xs text-surface-500">Start a new course</p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-surface-400" />
            </Link>
            <Link
              href="/dashboard/instructor/courses"
              className="flex items-center gap-3 rounded-lg border border-surface-200 p-3 transition hover:bg-surface-50 dark:border-surface-700 dark:hover:bg-surface-700/50"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary-50 text-secondary-600 dark:bg-secondary-500/10 dark:text-secondary-400">
                <BookOpen className="h-4 w-4" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-surface-900 dark:text-white">Manage Courses</p>
                <p className="text-xs text-surface-500">Edit your courses</p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-surface-400" />
            </Link>
            <Link
              href="/dashboard/instructor/students"
              className="flex items-center gap-3 rounded-lg border border-surface-200 p-3 transition hover:bg-surface-50 dark:border-surface-700 dark:hover:bg-surface-700/50"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-50 text-accent-600 dark:bg-accent-500/10 dark:text-accent-400">
                <Users className="h-4 w-4" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-surface-900 dark:text-white">View Students</p>
                <p className="text-xs text-surface-500">Monitor progress</p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-surface-400" />
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Enrollments */}
      <div className="rounded-xl border border-surface-200 bg-white p-6 shadow-sm dark:border-surface-700 dark:bg-surface-800">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-surface-900 dark:text-white">
            Recent Enrollments
          </h2>
          <Link
            href="/dashboard/instructor/students"
            className="text-sm font-medium text-primary-600 hover:underline dark:text-primary-400"
          >
            View All
          </Link>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-surface-200 dark:border-surface-700">
                <th className="pb-3 font-medium text-surface-500">Student</th>
                <th className="pb-3 font-medium text-surface-500">Course</th>
                <th className="pb-3 font-medium text-surface-500">Date</th>
                <th className="pb-3 text-right font-medium text-surface-500">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-100 dark:divide-surface-700">
              {enrollments.map((enrollment) => (
                <tr key={enrollment.id} className="hover:bg-surface-50 dark:hover:bg-surface-700/30">
                  <td className="py-3">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-100 text-xs font-bold text-primary-700 dark:bg-primary-500/20 dark:text-primary-400">
                        {enrollment.studentName.charAt(0)}
                      </div>
                      <span className="font-medium text-surface-900 dark:text-white">
                        {enrollment.studentName}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 text-surface-600 dark:text-surface-400">
                    {enrollment.courseTitle}
                  </td>
                  <td className="py-3">
                    <span className="flex items-center gap-1 text-surface-500">
                      <Clock className="h-3.5 w-3.5" />
                      {new Date(enrollment.enrolledAt).toLocaleDateString()}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <Badge variant="success" size="sm">
                      +${enrollment.amount.toFixed(2)}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
