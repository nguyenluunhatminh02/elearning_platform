import Link from 'next/link';
import { Search, Home, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      {/* Big 404 */}
      <div className="relative">
        <h1 className="text-[10rem] font-black leading-none text-surface-100 dark:text-surface-800 sm:text-[14rem]">
          404
        </h1>
        <div className="absolute inset-0 flex items-center justify-center">
          <Search className="h-20 w-20 text-primary-500/60" />
        </div>
      </div>

      <h2 className="-mt-6 text-2xl font-bold text-surface-900 dark:text-white sm:text-3xl">
        Page Not Found
      </h2>
      <p className="mt-3 max-w-md text-surface-500 dark:text-surface-400">
        Sorry, the page you are looking for doesn&#39;t exist or has been moved. Let&#39;s get you
        back on track.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link href="/" className="btn-primary inline-flex items-center gap-2">
          <Home className="h-4 w-4" />
          Go Home
        </Link>
        <Link href="/courses" className="btn-secondary inline-flex items-center gap-2">
          <ArrowLeft className="h-4 w-4" />
          Browse Courses
        </Link>
      </div>
    </div>
  );
}
