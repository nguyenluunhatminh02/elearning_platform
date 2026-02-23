'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  BookOpen,
  BarChart3,
  Award,
  Settings,
  GraduationCap,
  ChevronRight,
  X,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useAuthStore } from '@/stores/auth.store';

interface DashboardSidebarProps {
  open: boolean;
  onClose: () => void;
}

const studentLinks = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'My Courses', href: '/dashboard/my-courses', icon: BookOpen },
  { label: 'Progress', href: '/dashboard/progress', icon: BarChart3 },
  { label: 'Certificates', href: '/dashboard/certificates', icon: Award },
  { label: 'Settings', href: '/dashboard/settings', icon: Settings },
];

const instructorLinks = [
  { label: 'Instructor Dashboard', href: '/dashboard/instructor', icon: GraduationCap },
  { label: 'Manage Courses', href: '/dashboard/instructor/courses', icon: BookOpen },
  { label: 'Revenue', href: '/dashboard/instructor/revenue', icon: BarChart3 },
];

export default function DashboardSidebar({ open, onClose }: DashboardSidebarProps) {
  const pathname = usePathname();
  const { user } = useAuthStore();
  const isInstructor = user?.role === 'INSTRUCTOR' || user?.role === 'ADMIN';

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={onClose} />
      )}

      <aside
        className={clsx(
          'fixed left-0 top-0 z-50 flex h-full w-64 flex-col border-r border-surface-200 bg-white pt-16 shadow-sm transition-transform duration-300 dark:border-surface-700 dark:bg-surface-800 lg:static lg:z-auto lg:translate-x-0 lg:pt-0 lg:shadow-none',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        {/* Mobile close */}
        <div className="flex items-center justify-between border-b border-surface-200 px-4 py-3 dark:border-surface-700 lg:hidden">
          <span className="text-sm font-semibold text-surface-900 dark:text-white">Menu</span>
          <button onClick={onClose}>
            <X className="h-5 w-5 text-surface-500" />
          </button>
        </div>

        {/* User brief */}
        <div className="border-b border-surface-200 px-4 py-5 dark:border-surface-700">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-100 text-sm font-bold text-primary-700 dark:bg-primary-500/20 dark:text-primary-400">
              {user?.name?.charAt(0)?.toUpperCase() ?? 'U'}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-surface-900 dark:text-white">
                {user?.name ?? 'Student'}
              </p>
              <p className="truncate text-xs text-surface-500">{user?.email ?? ''}</p>
            </div>
          </div>
        </div>

        {/* Nav links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="space-y-1">
            {studentLinks.map((link) => {
              const isActive = pathname === link.href || (link.href !== '/dashboard' && pathname.startsWith(link.href));
              const Icon = link.icon;
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={onClose}
                    className={clsx(
                      'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition',
                      isActive
                        ? 'bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-400'
                        : 'text-surface-600 hover:bg-surface-50 hover:text-surface-900 dark:text-surface-400 dark:hover:bg-surface-700/50 dark:hover:text-white',
                    )}
                  >
                    <Icon className="h-4.5 w-4.5 shrink-0" />
                    {link.label}
                    {isActive && <ChevronRight className="ml-auto h-4 w-4" />}
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Instructor section */}
          {isInstructor && (
            <div className="mt-6">
              <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-surface-400">
                Instructor
              </p>
              <ul className="space-y-1">
                {instructorLinks.map((link) => {
                  const isActive = pathname.startsWith(link.href);
                  const Icon = link.icon;
                  return (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        onClick={onClose}
                        className={clsx(
                          'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition',
                          isActive
                            ? 'bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-400'
                            : 'text-surface-600 hover:bg-surface-50 hover:text-surface-900 dark:text-surface-400 dark:hover:bg-surface-700/50 dark:hover:text-white',
                        )}
                      >
                        <Icon className="h-4.5 w-4.5 shrink-0" />
                        {link.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </nav>
      </aside>
    </>
  );
}
