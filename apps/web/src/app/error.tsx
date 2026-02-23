'use client';

import { useEffect } from 'react';
import { AlertTriangle, RefreshCcw, Home } from 'lucide-react';
import Link from 'next/link';

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error('App error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-red-50 dark:bg-red-500/10">
        <AlertTriangle className="h-10 w-10 text-red-500" />
      </div>

      <h1 className="text-2xl font-bold text-surface-900 dark:text-white sm:text-3xl">
        Something went wrong
      </h1>
      <p className="mt-3 max-w-md text-surface-500 dark:text-surface-400">
        An unexpected error occurred. Please try again or go back to the home page.
      </p>

      {error.digest && (
        <p className="mt-2 text-xs text-surface-400">Error ID: {error.digest}</p>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button onClick={reset} className="btn-primary inline-flex items-center gap-2">
          <RefreshCcw className="h-4 w-4" />
          Try Again
        </button>
        <Link href="/" className="btn-secondary inline-flex items-center gap-2">
          <Home className="h-4 w-4" />
          Go Home
        </Link>
      </div>
    </div>
  );
}
