'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Users,
  Search,
  Filter,
  BookOpen,
  Clock,
  TrendingUp,
  ChevronDown,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import api from '@/lib/api';
import Input from '@/components/ui/Input';
import Badge from '@/components/ui/Badge';
import Pagination from '@/components/ui/Pagination';
import Skeleton from '@/components/ui/Skeleton';

/* ─── Types ─────────────────────────────────────────────────────────────────── */

interface StudentInfo {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  courseTitle: string;
  courseId: string;
  enrolledAt: string;
  progress: number;
  lastAccessed: string | null;
}

/* ─── Mock Data ─────────────────────────────────────────────────────────────── */

const MOCK_STUDENTS: StudentInfo[] = [
  { id: '1', name: 'Alice Johnson', email: 'alice@example.com', avatar: null, courseTitle: 'React Masterclass', courseId: 'c1', enrolledAt: '2026-01-15', progress: 72, lastAccessed: '2026-02-22' },
  { id: '2', name: 'Bob Smith', email: 'bob@example.com', avatar: null, courseTitle: 'React Masterclass', courseId: 'c1', enrolledAt: '2026-01-20', progress: 45, lastAccessed: '2026-02-21' },
  { id: '3', name: 'Carol White', email: 'carol@example.com', avatar: null, courseTitle: 'Node.js Deep Dive', courseId: 'c2', enrolledAt: '2026-02-01', progress: 100, lastAccessed: '2026-02-18' },
  { id: '4', name: 'David Brown', email: 'david@example.com', avatar: null, courseTitle: 'TypeScript Complete', courseId: 'c3', enrolledAt: '2026-02-10', progress: 30, lastAccessed: '2026-02-22' },
  { id: '5', name: 'Eva Martinez', email: 'eva@example.com', avatar: null, courseTitle: 'Next.js Pro', courseId: 'c4', enrolledAt: '2026-02-12', progress: 18, lastAccessed: '2026-02-20' },
  { id: '6', name: 'Frank Lee', email: 'frank@example.com', avatar: null, courseTitle: 'React Masterclass', courseId: 'c1', enrolledAt: '2026-02-14', progress: 90, lastAccessed: '2026-02-23' },
  { id: '7', name: 'Grace Kim', email: 'grace@example.com', avatar: null, courseTitle: 'Node.js Deep Dive', courseId: 'c2', enrolledAt: '2026-01-28', progress: 65, lastAccessed: '2026-02-19' },
  { id: '8', name: 'Henry Wang', email: 'henry@example.com', avatar: null, courseTitle: 'TypeScript Complete', courseId: 'c3', enrolledAt: '2026-02-05', progress: 50, lastAccessed: '2026-02-22' },
];

const MOCK_COURSES = [
  { id: 'c1', title: 'React Masterclass' },
  { id: 'c2', title: 'Node.js Deep Dive' },
  { id: 'c3', title: 'TypeScript Complete' },
  { id: 'c4', title: 'Next.js Pro' },
];

/* ─── Component ─────────────────────────────────────────────────────────────── */

export default function InstructorStudentsPage() {
  const router = useRouter();
  const { user } = useAuthStore();

  const [students, setStudents] = useState<StudentInfo[]>([]);
  const [courses, setCourses] = useState<{ id: string; title: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const limit = 10;

  useEffect(() => {
    if (user && user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN') {
      router.replace('/dashboard');
    }
  }, [user, router]);

  useEffect(() => {
    async function fetchStudents() {
      setLoading(true);
      try {
        const params: Record<string, unknown> = { page, limit };
        if (search) params.search = search;
        if (courseFilter !== 'ALL') params.courseId = courseFilter;

        const { data } = await api.get('/enrollments/instructor/students', { params });
        setStudents(data.data ?? data ?? []);
        // Also load courses
        const coursesRes = await api.get('/courses/instructor/my-courses');
        setCourses(
          (coursesRes.data.data ?? coursesRes.data ?? []).map((c: { id: string; title: string }) => ({
            id: c.id,
            title: c.title,
          })),
        );
      } catch {
        setStudents(MOCK_STUDENTS);
        setCourses(MOCK_COURSES);
      } finally {
        setLoading(false);
      }
    }
    fetchStudents();
  }, [page, search, courseFilter]);

  // Client-side filtering for mock data
  const filtered = students.filter((s) => {
    const matchesSearch =
      !search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.email.toLowerCase().includes(search.toLowerCase());
    const matchesCourse = courseFilter === 'ALL' || s.courseId === courseFilter;
    return matchesSearch && matchesCourse;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
  const paginated = filtered.slice((page - 1) * limit, page * limit);

  const getProgressColor = (progress: number) => {
    if (progress >= 100) return 'bg-secondary-500';
    if (progress >= 50) return 'bg-primary-500';
    if (progress >= 25) return 'bg-amber-500';
    return 'bg-surface-400';
  };

  if (!user || (user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN')) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-surface-900 dark:text-white">Students</h1>
        <p className="mt-1 text-sm text-surface-500">
          View and manage students enrolled in your courses
        </p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-surface-200 bg-white p-4 dark:border-surface-700 dark:bg-surface-800">
          <Users className="h-5 w-5 text-primary-500" />
          <p className="mt-2 text-xl font-bold text-surface-900 dark:text-white">{students.length}</p>
          <p className="text-xs text-surface-500">Total Students</p>
        </div>
        <div className="rounded-xl border border-surface-200 bg-white p-4 dark:border-surface-700 dark:bg-surface-800">
          <BookOpen className="h-5 w-5 text-secondary-500" />
          <p className="mt-2 text-xl font-bold text-surface-900 dark:text-white">{courses.length}</p>
          <p className="text-xs text-surface-500">Active Courses</p>
        </div>
        <div className="rounded-xl border border-surface-200 bg-white p-4 dark:border-surface-700 dark:bg-surface-800">
          <TrendingUp className="h-5 w-5 text-amber-500" />
          <p className="mt-2 text-xl font-bold text-surface-900 dark:text-white">
            {students.length > 0 ? Math.round(students.reduce((a, s) => a + s.progress, 0) / students.length) : 0}%
          </p>
          <p className="text-xs text-surface-500">Avg Progress</p>
        </div>
        <div className="rounded-xl border border-surface-200 bg-white p-4 dark:border-surface-700 dark:bg-surface-800">
          <Clock className="h-5 w-5 text-accent-500" />
          <p className="mt-2 text-xl font-bold text-surface-900 dark:text-white">
            {students.filter((s) => s.progress >= 100).length}
          </p>
          <p className="text-xs text-surface-500">Completions</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <Input
            placeholder="Search students by name or email..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>
        <div className="relative">
          <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-surface-400" />
          <select
            value={courseFilter}
            onChange={(e) => { setCourseFilter(e.target.value); setPage(1); }}
            className="appearance-none rounded-lg border border-surface-300 bg-white py-2.5 pl-9 pr-8 text-sm text-surface-700 dark:border-surface-600 dark:bg-surface-800 dark:text-surface-300"
          >
            <option value="ALL">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-surface-400" />
        </div>
      </div>

      {/* Students Table */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 rounded-xl border border-surface-200 bg-white p-4 dark:border-surface-700 dark:bg-surface-800">
              <Skeleton variant="circular" width="2.5rem" height="2.5rem" />
              <div className="flex-1 space-y-1">
                <Skeleton variant="text" width="45%" height="1rem" />
                <Skeleton variant="text" width="30%" />
              </div>
              <Skeleton variant="rounded" width="6rem" height="0.5rem" />
            </div>
          ))}
        </div>
      ) : paginated.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-surface-200 bg-white dark:border-surface-700 dark:bg-surface-800">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-surface-200 dark:border-surface-700">
                <th className="px-4 py-3 font-medium text-surface-500">Student</th>
                <th className="px-4 py-3 font-medium text-surface-500">Course</th>
                <th className="px-4 py-3 font-medium text-surface-500">Enrolled</th>
                <th className="px-4 py-3 font-medium text-surface-500">Progress</th>
                <th className="px-4 py-3 font-medium text-surface-500">Last Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-100 dark:divide-surface-700">
              {paginated.map((student) => (
                <tr key={student.id} className="hover:bg-surface-50 dark:hover:bg-surface-700/30">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-100 text-xs font-bold text-primary-700 dark:bg-primary-500/20 dark:text-primary-400">
                        {student.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-surface-900 dark:text-white">{student.name}</p>
                        <p className="text-xs text-surface-500">{student.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-surface-600 dark:text-surface-400">
                    {student.courseTitle}
                  </td>
                  <td className="px-4 py-3 text-surface-500">
                    {new Date(student.enrolledAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-20 overflow-hidden rounded-full bg-surface-200 dark:bg-surface-700">
                        <div
                          className={`h-full rounded-full transition-all ${getProgressColor(student.progress)}`}
                          style={{ width: `${Math.min(student.progress, 100)}%` }}
                        />
                      </div>
                      <span className="text-xs font-medium text-surface-600 dark:text-surface-400">
                        {student.progress}%
                      </span>
                      {student.progress >= 100 && (
                        <Badge variant="success" size="sm">Done</Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-surface-500">
                    {student.lastAccessed
                      ? new Date(student.lastAccessed).toLocaleDateString()
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="py-16 text-center">
          <Users className="mx-auto h-12 w-12 text-surface-300 dark:text-surface-600" />
          <h3 className="mt-4 font-semibold text-surface-900 dark:text-white">No students found</h3>
          <p className="mt-1 text-sm text-surface-500">
            {search || courseFilter !== 'ALL'
              ? 'Try adjusting your filters'
              : 'Students will appear here once they enroll in your courses'}
          </p>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center">
          <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
