'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Code2,
  Database,
  Palette,
  Cloud,
  Smartphone,
  Shield,
  TrendingUp,
  Camera,
  Music,
  Languages,
  Briefcase,
  Heart,
} from 'lucide-react';
import api from '@/lib/api';
import type { Category } from '@/types';

const categoryIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  development: Code2,
  'data-science': Database,
  design: Palette,
  cloud: Cloud,
  mobile: Smartphone,
  security: Shield,
  marketing: TrendingUp,
  photography: Camera,
  music: Music,
  language: Languages,
  business: Briefcase,
  health: Heart,
};

const categoryColors = [
  'bg-primary-100 text-primary-600 group-hover:bg-primary-200 dark:bg-primary-900/30 dark:text-primary-400 dark:group-hover:bg-primary-900/50',
  'bg-secondary-100 text-secondary-600 group-hover:bg-secondary-200 dark:bg-secondary-900/30 dark:text-secondary-400 dark:group-hover:bg-secondary-900/50',
  'bg-accent-100 text-accent-600 group-hover:bg-accent-200 dark:bg-accent-900/30 dark:text-accent-400 dark:group-hover:bg-accent-900/50',
  'bg-purple-100 text-purple-600 group-hover:bg-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:group-hover:bg-purple-900/50',
  'bg-pink-100 text-pink-600 group-hover:bg-pink-200 dark:bg-pink-900/30 dark:text-pink-400 dark:group-hover:bg-pink-900/50',
  'bg-amber-100 text-amber-600 group-hover:bg-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:group-hover:bg-amber-900/50',
  'bg-cyan-100 text-cyan-600 group-hover:bg-cyan-200 dark:bg-cyan-900/30 dark:text-cyan-400 dark:group-hover:bg-cyan-900/50',
  'bg-rose-100 text-rose-600 group-hover:bg-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:group-hover:bg-rose-900/50',
];

const placeholderCategories: Category[] = [
  { id: '1', name: 'Web Development', slug: 'development', description: 'HTML, CSS, JavaScript, React, Node.js', icon: 'development', parentId: null, coursesCount: 450 },
  { id: '2', name: 'Data Science', slug: 'data-science', description: 'Python, ML, AI, Analytics', icon: 'data-science', parentId: null, coursesCount: 320 },
  { id: '3', name: 'Design', slug: 'design', description: 'UI/UX, Figma, Graphic Design', icon: 'design', parentId: null, coursesCount: 210 },
  { id: '4', name: 'Cloud Computing', slug: 'cloud', description: 'AWS, Azure, GCP, DevOps', icon: 'cloud', parentId: null, coursesCount: 185 },
  { id: '5', name: 'Mobile Development', slug: 'mobile', description: 'Flutter, React Native, Swift', icon: 'mobile', parentId: null, coursesCount: 160 },
  { id: '6', name: 'Cybersecurity', slug: 'security', description: 'Ethical Hacking, Network Security', icon: 'security', parentId: null, coursesCount: 140 },
  { id: '7', name: 'Digital Marketing', slug: 'marketing', description: 'SEO, Social Media, Ads', icon: 'marketing', parentId: null, coursesCount: 280 },
  { id: '8', name: 'Business', slug: 'business', description: 'Management, Finance, Entrepreneurship', icon: 'business', parentId: null, coursesCount: 350 },
];

export function CategoriesSection() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const { data } = await api.get('/categories');
        setCategories(data.data || []);
      } catch {
        setCategories([]);
      } finally {
        setLoading(false);
      }
    };
    fetchCategories();
  }, []);

  const displayCategories = categories.length > 0 ? categories : placeholderCategories;

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="card animate-pulse p-6">
            <div className="h-12 w-12 rounded-xl bg-surface-200 dark:bg-surface-700" />
            <div className="mt-4 h-4 w-2/3 rounded bg-surface-200 dark:bg-surface-700" />
            <div className="mt-2 h-3 w-1/2 rounded bg-surface-200 dark:bg-surface-700" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
      {displayCategories.map((category, index) => {
        const IconComponent = categoryIcons[category.icon || category.slug] || Code2;
        const colorClass = categoryColors[index % categoryColors.length];

        return (
          <Link
            key={category.id}
            href={`/courses?categoryId=${category.id}`}
            className="card group p-6 transition-all hover:-translate-y-1"
          >
            <div
              className={`inline-flex h-12 w-12 items-center justify-center rounded-xl transition-colors ${colorClass}`}
            >
              <IconComponent className="h-6 w-6" />
            </div>
            <h3 className="mt-4 font-semibold text-surface-900 dark:text-white">
              {category.name}
            </h3>
            {category.description && (
              <p className="mt-1 text-xs text-surface-500 dark:text-surface-400">
                {category.description}
              </p>
            )}
            <p className="mt-3 text-sm font-medium text-primary-600 dark:text-primary-400">
              {category.coursesCount} courses
            </p>
          </Link>
        );
      })}
    </div>
  );
}
