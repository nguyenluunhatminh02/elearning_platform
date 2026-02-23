'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Search,
  BookOpen,
  Users,
  DollarSign,
  MoreVertical,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Star,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Badge from '@/components/ui/Badge';
import Modal from '@/components/ui/Modal';
import Skeleton from '@/components/ui/Skeleton';
import Pagination from '@/components/ui/Pagination';
import toast from 'react-hot-toast';
import type { Course, CourseStatus } from '@/types';

/* ─── Status badge variant map ──────────────────────────────────────────────── */

const statusVariant: Record<string, 'success' | 'warning' | 'info' | 'default' | 'danger'> = {
  PUBLISHED: 'success',
  DRAFT: 'warning',
  PENDING_REVIEW: 'info',
  ARCHIVED: 'default',
};

/* ─── Component ─────────────────────────────────────────────────────────────── */

export default function InstructorCoursesPage() {
  const router = useRouter();
  const { user } = useAuthStore();

  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const [deleteModal, setDeleteModal] = useState<{ open: boolean; course: Course | null }>({
    open: false,
    course: null,
  });
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (user && user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN') {
      router.replace('/dashboard');
    }
  }, [user, router]);

  useEffect(() => {
    async function fetchCourses() {
      setLoading(true);
      try {
        const params: Record<string, unknown> = { page, limit: 10 };
        if (search) params.search = search;
        if (statusFilter !== 'ALL') params.status = statusFilter;

        const { data } = await api.get('/courses/instructor/my-courses', { params });
        setCourses(data.data ?? data ?? []);
        setTotalPages(data.meta?.totalPages ?? 1);
      } catch {
        setCourses([]);
      } finally {
        setLoading(false);
      }
    }
    fetchCourses();
  }, [page, search, statusFilter]);

  const handleDelete = async () => {
    if (!deleteModal.course) return;
    setDeleting(true);
    try {
      await api.delete(`/courses/${deleteModal.course.id}`);
      setCourses((prev) => prev.filter((c) => c.id !== deleteModal.course!.id));
      toast.success('Course deleted');
      setDeleteModal({ open: false, course: null });
    } catch {
      toast.error('Failed to delete course');
    } finally {
      setDeleting(false);
    }
  };

  const handleTogglePublish = async (course: Course) => {
    const newStatus: CourseStatus = course.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    try {
      await api.patch(`/courses/${course.id}/status`, { status: newStatus });
      setCourses((prev) =>
        prev.map((c) => (c.id === course.id ? { ...c, status: newStatus } : c)),
      );
      toast.success(newStatus === 'PUBLISHED' ? 'Course published!' : 'Course unpublished');
    } catch {
      toast.error('Failed to update course status');
    }
    setMenuOpen(null);
  };

  if (!user || (user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN')) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-surface-900 dark:text-white">My Courses</h1>
          <p className="mt-1 text-sm text-surface-500">Manage and organize your courses</p>
        </div>
        <Button
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => router.push('/dashboard/instructor/courses/new')}
        >
          Create Course
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <Input
            placeholder="Search courses..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-surface-300 bg-white px-3 py-2.5 text-sm text-surface-700 dark:border-surface-600 dark:bg-surface-800 dark:text-surface-300"
        >
          <option value="ALL">All Status</option>
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
          <option value="PENDING_REVIEW">Pending Review</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      {/* Course Table */}
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="flex items-center gap-4 rounded-xl border border-surface-200 bg-white p-4 dark:border-surface-700 dark:bg-surface-800"
            >
              <Skeleton variant="rounded" width="5rem" height="3.5rem" />
              <div className="flex-1 space-y-2">
                <Skeleton variant="text" width="60%" height="1.25rem" />
                <Skeleton variant="text" width="40%" />
              </div>
              <Skeleton variant="rounded" width="4rem" height="1.5rem" />
            </div>
          ))}
        </div>
      ) : courses.length > 0 ? (
        <div className="space-y-3">
          {courses.map((course) => (
            <div
              key={course.id}
              className="relative flex flex-col gap-4 rounded-xl border border-surface-200 bg-white p-4 shadow-sm transition hover:shadow-md dark:border-surface-700 dark:bg-surface-800 sm:flex-row sm:items-center"
            >
              {/* Thumbnail */}
              <div className="h-20 w-32 shrink-0 overflow-hidden rounded-lg bg-surface-100 dark:bg-surface-700">
                {course.thumbnail ? (
                  <img src={course.thumbnail} alt={course.title} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <BookOpen className="h-6 w-6 text-surface-300" />
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start gap-2">
                  <h3 className="truncate font-semibold text-surface-900 dark:text-white">
                    {course.title}
                  </h3>
                  <Badge variant={statusVariant[course.status] ?? 'default'} size="sm">
                    {course.status.replace('_', ' ')}
                  </Badge>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-surface-500">
                  <span className="flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" />
                    {course.totalStudents} students
                  </span>
                  <span className="flex items-center gap-1">
                    <DollarSign className="h-3.5 w-3.5" />
                    ${course.price}
                  </span>
                  <span className="flex items-center gap-1">
                    <Star className="h-3.5 w-3.5 text-amber-400" />
                    {course.averageRating?.toFixed(1) ?? '—'}
                  </span>
                  <span className="flex items-center gap-1">
                    <BookOpen className="h-3.5 w-3.5" />
                    {course.totalLessons} lessons
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="relative flex items-center gap-2 sm:ml-auto">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() => router.push(`/dashboard/instructor/courses/${course.id}/edit`)}
                >
                  Edit
                </Button>
                <button
                  onClick={() => setMenuOpen(menuOpen === course.id ? null : course.id)}
                  className="rounded-lg p-2 text-surface-400 transition hover:bg-surface-100 dark:hover:bg-surface-700"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>

                {/* Dropdown */}
                {menuOpen === course.id && (
                  <div className="absolute right-0 top-full z-20 mt-1 w-48 rounded-lg border border-surface-200 bg-white py-1 shadow-lg dark:border-surface-700 dark:bg-surface-800">
                    <button
                      onClick={() => handleTogglePublish(course)}
                      className="flex w-full items-center gap-2 px-4 py-2 text-sm text-surface-700 hover:bg-surface-50 dark:text-surface-300 dark:hover:bg-surface-700"
                    >
                      {course.status === 'PUBLISHED' ? (
                        <><EyeOff className="h-4 w-4" /> Unpublish</>
                      ) : (
                        <><Eye className="h-4 w-4" /> Publish</>
                      )}
                    </button>
                    <button
                      onClick={() => {
                        setDeleteModal({ open: true, course });
                        setMenuOpen(null);
                      }}
                      className="flex w-full items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                    >
                      <Trash2 className="h-4 w-4" /> Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="py-16 text-center">
          <BookOpen className="mx-auto h-12 w-12 text-surface-300 dark:text-surface-600" />
          <h3 className="mt-4 font-semibold text-surface-900 dark:text-white">No courses yet</h3>
          <p className="mt-1 text-sm text-surface-500">Get started by creating your first course.</p>
          <Button
            className="mt-4"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => router.push('/dashboard/instructor/courses/new')}
          >
            Create Course
          </Button>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center">
          <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deleteModal.open}
        onClose={() => setDeleteModal({ open: false, course: null })}
        title="Delete Course"
        size="sm"
      >
        <p className="text-sm text-surface-600 dark:text-surface-400">
          Are you sure you want to delete <strong>{deleteModal.course?.title}</strong>? This action
          cannot be undone.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="outline" onClick={() => setDeleteModal({ open: false, course: null })}>
            Cancel
          </Button>
          <Button variant="danger" isLoading={deleting} onClick={handleDelete}>
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  );
}
