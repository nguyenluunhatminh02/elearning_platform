'use client';

import { clsx } from 'clsx';

interface StatsCardProps {
  icon: React.ReactNode;
  title: string;
  value: string | number;
  change?: string;
  changeType?: 'positive' | 'negative' | 'neutral';
  className?: string;
}

export default function StatsCard({
  icon,
  title,
  value,
  change,
  changeType = 'neutral',
  className,
}: StatsCardProps) {
  return (
    <div
      className={clsx(
        'rounded-xl border border-surface-200 bg-white p-5 shadow-sm transition hover:shadow-md dark:border-surface-700 dark:bg-surface-800',
        className,
      )}
    >
      <div className="flex items-start justify-between">
        <div className="rounded-lg bg-primary-50 p-2.5 text-primary-600 dark:bg-primary-500/10 dark:text-primary-400">
          {icon}
        </div>
        {change && (
          <span
            className={clsx(
              'rounded-full px-2 py-0.5 text-xs font-medium',
              changeType === 'positive' && 'bg-secondary-50 text-secondary-600 dark:bg-secondary-500/10 dark:text-secondary-400',
              changeType === 'negative' && 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400',
              changeType === 'neutral' && 'bg-surface-100 text-surface-600 dark:bg-surface-700 dark:text-surface-400',
            )}
          >
            {change}
          </span>
        )}
      </div>
      <div className="mt-4">
        <p className="text-2xl font-bold text-surface-900 dark:text-white">{value}</p>
        <p className="mt-1 text-sm text-surface-500">{title}</p>
      </div>
    </div>
  );
}
