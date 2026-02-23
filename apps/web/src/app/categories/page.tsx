'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Code,
  Palette,
  TrendingUp,
  Music,
  Camera,
  Globe,
  Cpu,
  Landmark,
  BookOpen,
  Search,
} from 'lucide-react';
import api from '@/lib/api';
import Skeleton from '@/components/ui/Skeleton';
import Input from '@/components/ui/Input';
import type { Category } from '@/types';

/* ─── Icon map (fallback for categories without icons) ────────────────────── */

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  development: Code,
  design: Palette,
  business: TrendingUp,
  music: Music,
  photography: Camera,
  marketing: Globe,
  technology: Cpu,
  finance: Landmark,
};

function getCategoryIcon(slug: string) {
  const key = Object.keys(iconMap).find((k) => slug.toLowerCase().includes(k));
  return key ? iconMap[key] : BookOpen;
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    async function fetchCategories() {
      try {
        const { data } = await api.get('/categories');
        setCategories(data.data ?? data ?? []);
      } catch {
        // Fallback mock data
        setCategories([
          { id: '1', name: 'Web Development', slug: 'web-development', description: 'Build modern websites and web applications', icon: null, parentId: null, coursesCount: 120 },
          { id: '2', name: 'Mobile Development', slug: 'mobile-development', description: 'Create iOS and Android applications', icon: null, parentId: null, coursesCount: 85 },
          { id: '3', name: 'Data Science', slug: 'data-science', description: 'Analyze data and build ML models', icon: null, parentId: null, coursesCount: 64 },
          { id: '4', name: 'UI/UX Design', slug: 'ui-ux-design', description: 'Design beautiful user experiences', icon: null, parentId: null, coursesCount: 52 },
          { id: '5', name: 'Business', slug: 'business', description: 'Entrepreneurship and business strategy', icon: null, parentId: null, coursesCount: 93 },
          { id: '6', name: 'Marketing', slug: 'marketing', description: 'Digital marketing and growth strategies', icon: null, parentId: null, coursesCount: 47 },
          { id: '7', name: 'Photography', slug: 'photography', description: 'Master photography and editing', icon: null, parentId: null, coursesCount: 38 },
          { id: '8', name: 'Music', slug: 'music', description: 'Learn instruments and music theory', icon: null, parentId: null, coursesCount: 29 },
          { id: '9', name: 'Finance', slug: 'finance', description: 'Personal finance and investing', icon: null, parentId: null, coursesCount: 41 },
          { id: '10', name: 'DevOps', slug: 'devops', description: 'CI/CD, cloud, and infrastructure', icon: null, parentId: null, coursesCount: 34 },
          { id: '11', name: 'Cybersecurity', slug: 'cybersecurity', description: 'Protect systems and networks', icon: null, parentId: null, coursesCount: 22 },
          { id: '12', name: 'AI & Machine Learning', slug: 'ai-machine-learning', description: 'Artificial Intelligence fundamentals', icon: null, parentId: null, coursesCount: 56 },
        ]);
      } finally {
        setLoading(false);
      }
    }
    fetchCategories();
  }, []);

  const parentCategories = categories.filter((c) => !c.parentId);
  const filtered = search
    ? parentCategories.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
    : parentCategories;

  const getSubcategories = (parentId: string) =>
    categories.filter((c) => c.parentId === parentId);

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-4xl font-extrabold tracking-tight text-surface-900 dark:text-white sm:text-5xl">
          Browse Categories
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-surface-600 dark:text-surface-400">
          Explore our wide range of course categories and find the perfect learning path.
        </p>
      </div>

      {/* Search */}
      <div className="mx-auto mt-10 max-w-md">
        <Input
          placeholder="Search categories..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          leftIcon={<Search className="h-4 w-4" />}
        />
      </div>

      {/* Grid */}
      {loading ? (
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl border border-surface-200 bg-white p-6 dark:border-surface-700 dark:bg-surface-800"
            >
              <Skeleton variant="circular" width="3rem" height="3rem" />
              <Skeleton variant="text" height="1.25rem" className="mt-4 w-2/3" />
              <Skeleton variant="text" className="mt-2" lines={2} />
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((category) => {
            const Icon = getCategoryIcon(category.slug);
            const subs = getSubcategories(category.id);
            return (
              <Link
                key={category.id}
                href={`/categories/${category.slug}`}
                className="group rounded-xl border border-surface-200 bg-white p-6 shadow-sm transition hover:border-primary-300 hover:shadow-md dark:border-surface-700 dark:bg-surface-800 dark:hover:border-primary-500/50"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-50 text-primary-600 transition group-hover:bg-primary-100 dark:bg-primary-500/10 dark:text-primary-400">
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-surface-900 group-hover:text-primary-600 dark:text-white dark:group-hover:text-primary-400">
                  {category.name}
                </h3>
                {category.description && (
                  <p className="mt-1 text-sm text-surface-500 dark:text-surface-400 line-clamp-2">
                    {category.description}
                  </p>
                )}
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-sm font-medium text-primary-600 dark:text-primary-400">
                    {category.coursesCount} courses
                  </span>
                  {subs.length > 0 && (
                    <span className="text-xs text-surface-400">
                      {subs.length} subcategories
                    </span>
                  )}
                </div>
                {subs.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {subs.slice(0, 3).map((sub) => (
                      <span
                        key={sub.id}
                        className="rounded-full bg-surface-100 px-2 py-0.5 text-xs text-surface-600 dark:bg-surface-700 dark:text-surface-400"
                      >
                        {sub.name}
                      </span>
                    ))}
                    {subs.length > 3 && (
                      <span className="text-xs text-surface-400">+{subs.length - 3} more</span>
                    )}
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="mt-16 text-center">
          <p className="text-surface-500 dark:text-surface-400">
            No categories found matching &quot;{search}&quot;.
          </p>
        </div>
      )}
    </div>
  );
}
