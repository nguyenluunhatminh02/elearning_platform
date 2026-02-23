'use client';

import { useEffect, useState, useCallback } from 'react';
import { X, ChevronDown, ChevronUp, Filter } from 'lucide-react';
import { clsx } from 'clsx';
import RatingStars from './RatingStars';
import api from '@/lib/api';
import type { Category, CourseFilters, CourseLevel } from '@/types';

interface CourseFiltersProps {
  filters: CourseFilters;
  onChange: (filters: CourseFilters) => void;
  className?: string;
}

const LEVELS: { label: string; value: CourseLevel | '' }[] = [
  { label: 'All Levels', value: '' },
  { label: 'Beginner', value: 'BEGINNER' },
  { label: 'Intermediate', value: 'INTERMEDIATE' },
  { label: 'Advanced', value: 'ADVANCED' },
  { label: 'All Levels', value: 'ALL_LEVELS' },
];

const PRICE_RANGES = [
  { label: 'All Prices', min: undefined, max: undefined },
  { label: 'Free', min: 0, max: 0 },
  { label: 'Under $20', min: 0.01, max: 20 },
  { label: '$20 - $50', min: 20, max: 50 },
  { label: '$50 - $100', min: 50, max: 100 },
  { label: '$100+', min: 100, max: undefined },
];

const RATINGS = [
  { label: '4.5 & up', value: 4.5 },
  { label: '4.0 & up', value: 4.0 },
  { label: '3.5 & up', value: 3.5 },
  { label: '3.0 & up', value: 3.0 },
];

export default function CourseFilters({ filters, onChange, className }: CourseFiltersProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [expandedSections, setExpandedSections] = useState({
    categories: true,
    level: true,
    price: true,
    rating: true,
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const { data } = await api.get('/categories');
        setCategories(data.data || []);
      } catch {
        setCategories([]);
      }
    };
    fetchCategories();
  }, []);

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const handleCategoryChange = useCallback(
    (categoryId: string) => {
      onChange({
        ...filters,
        categoryId: filters.categoryId === categoryId ? undefined : categoryId,
        page: 1,
      });
    },
    [filters, onChange],
  );

  const handleLevelChange = useCallback(
    (level: CourseLevel | '') => {
      onChange({
        ...filters,
        level: level === '' ? undefined : (level as CourseLevel),
        page: 1,
      });
    },
    [filters, onChange],
  );

  const handlePriceChange = useCallback(
    (min: number | undefined, max: number | undefined) => {
      onChange({
        ...filters,
        minPrice: min,
        maxPrice: max,
        page: 1,
      });
    },
    [filters, onChange],
  );

  const handleRatingChange = useCallback(
    (rating: number) => {
      onChange({
        ...filters,
        rating: filters.rating === rating ? undefined : rating,
        page: 1,
      });
    },
    [filters, onChange],
  );

  const clearFilters = () => {
    onChange({
      search: filters.search,
      sortBy: filters.sortBy,
      page: 1,
      limit: filters.limit,
    });
  };

  const hasActiveFilters =
    filters.categoryId || filters.level || filters.minPrice !== undefined || filters.rating;

  const filterContent = (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-surface-900 dark:text-white">Filters</h3>
        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            className="text-sm font-medium text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Categories */}
      <FilterSection
        title="Category"
        expanded={expandedSections.categories}
        onToggle={() => toggleSection('categories')}
      >
        <div className="space-y-2">
          {categories.map((cat) => (
            <label
              key={cat.id}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface-50 dark:hover:bg-surface-700/50"
            >
              <input
                type="checkbox"
                checked={filters.categoryId === cat.id}
                onChange={() => handleCategoryChange(cat.id)}
                className="h-4 w-4 rounded border-surface-300 text-primary-600 focus:ring-primary-500 dark:border-surface-600"
              />
              <span className="text-sm text-surface-700 dark:text-surface-300">{cat.name}</span>
              <span className="ml-auto text-xs text-surface-400">({cat.coursesCount ?? 0})</span>
            </label>
          ))}
          {categories.length === 0 && (
            <p className="px-2 text-sm text-surface-400">No categories available</p>
          )}
        </div>
      </FilterSection>

      {/* Level */}
      <FilterSection
        title="Level"
        expanded={expandedSections.level}
        onToggle={() => toggleSection('level')}
      >
        <div className="space-y-2">
          {LEVELS.map((lvl) => (
            <label
              key={lvl.value || 'all'}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface-50 dark:hover:bg-surface-700/50"
            >
              <input
                type="radio"
                name="level"
                checked={
                  lvl.value === ''
                    ? !filters.level
                    : filters.level === lvl.value
                }
                onChange={() => handleLevelChange(lvl.value as CourseLevel | '')}
                className="h-4 w-4 border-surface-300 text-primary-600 focus:ring-primary-500 dark:border-surface-600"
              />
              <span className="text-sm text-surface-700 dark:text-surface-300">{lvl.label}</span>
            </label>
          ))}
        </div>
      </FilterSection>

      {/* Price Range */}
      <FilterSection
        title="Price"
        expanded={expandedSections.price}
        onToggle={() => toggleSection('price')}
      >
        <div className="space-y-2">
          {PRICE_RANGES.map((range, idx) => (
            <label
              key={idx}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface-50 dark:hover:bg-surface-700/50"
            >
              <input
                type="radio"
                name="price"
                checked={filters.minPrice === range.min && filters.maxPrice === range.max}
                onChange={() => handlePriceChange(range.min, range.max)}
                className="h-4 w-4 border-surface-300 text-primary-600 focus:ring-primary-500 dark:border-surface-600"
              />
              <span className="text-sm text-surface-700 dark:text-surface-300">{range.label}</span>
            </label>
          ))}
        </div>
      </FilterSection>

      {/* Rating */}
      <FilterSection
        title="Rating"
        expanded={expandedSections.rating}
        onToggle={() => toggleSection('rating')}
      >
        <div className="space-y-2">
          {RATINGS.map((r) => (
            <label
              key={r.value}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface-50 dark:hover:bg-surface-700/50"
            >
              <input
                type="radio"
                name="rating"
                checked={filters.rating === r.value}
                onChange={() => handleRatingChange(r.value)}
                className="h-4 w-4 border-surface-300 text-primary-600 focus:ring-primary-500 dark:border-surface-600"
              />
              <RatingStars rating={r.value} size="sm" />
              <span className="text-sm text-surface-700 dark:text-surface-300">{r.label}</span>
            </label>
          ))}
        </div>
      </FilterSection>
    </div>
  );

  return (
    <>
      {/* Mobile filter toggle */}
      <button
        onClick={() => setMobileOpen(true)}
        className="btn-secondary mb-4 flex items-center gap-2 lg:hidden"
      >
        <Filter className="h-4 w-4" />
        Filters
        {hasActiveFilters && (
          <span className="rounded-full bg-primary-600 px-1.5 py-0.5 text-xs text-white">!</span>
        )}
      </button>

      {/* Mobile filter drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="absolute right-0 top-0 h-full w-80 max-w-[85vw] overflow-y-auto bg-white p-6 shadow-xl dark:bg-surface-800">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-surface-900 dark:text-white">Filters</h2>
              <button
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1 text-surface-500 hover:bg-surface-100 dark:hover:bg-surface-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {filterContent}
            <button
              onClick={() => setMobileOpen(false)}
              className="btn-primary mt-6 w-full"
            >
              Apply Filters
            </button>
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside
        className={clsx(
          'hidden w-64 shrink-0 lg:block',
          className,
        )}
      >
        <div className="sticky top-24 rounded-xl border border-surface-200 bg-white p-5 shadow-sm dark:border-surface-700 dark:bg-surface-800">
          {filterContent}
        </div>
      </aside>
    </>
  );
}

function FilterSection({
  title,
  expanded,
  onToggle,
  children,
}: {
  title: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="border-t border-surface-200 pt-4 dark:border-surface-700">
      <button
        onClick={onToggle}
        className="flex w-full items-center justify-between text-sm font-semibold text-surface-900 dark:text-white"
      >
        {title}
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-surface-400" />
        ) : (
          <ChevronDown className="h-4 w-4 text-surface-400" />
        )}
      </button>
      {expanded && <div className="mt-3">{children}</div>}
    </div>
  );
}
