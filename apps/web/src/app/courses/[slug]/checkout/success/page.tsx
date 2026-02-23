'use client';

import { useEffect, useState, Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { CheckCircle, BookOpen, Play, PartyPopper, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '@/lib/api';
import type { CourseWithInstructor } from '@/types';

function SuccessContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const slug = params.slug as string;

  const [course, setCourse] = useState<CourseWithInstructor | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCourse = async () => {
      try {
        const { data } = await api.get(`/courses/${slug}`);
        setCourse(data.data || data);
      } catch {
        // Course info not essential for success page
      } finally {
        setLoading(false);
      }
    };
    fetchCourse();
  }, [slug]);

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      {/* Success Animation */}
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 15 }}
        className="relative"
      >
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-secondary-100 dark:bg-secondary-900/30">
          <CheckCircle className="h-14 w-14 text-secondary-500" />
        </div>
        <motion.div
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="absolute -right-2 -top-2"
        >
          <PartyPopper className="h-8 w-8 text-amber-500" />
        </motion.div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <h1 className="mt-6 text-3xl font-bold text-surface-900 dark:text-white">
          Payment Successful!
        </h1>
        <p className="mt-3 text-lg text-surface-600 dark:text-surface-400">
          Congratulations! You now have access to the course. Start learning right away!
        </p>
      </motion.div>

      {/* Course card */}
      {course && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="mt-8 w-full rounded-xl border border-surface-200 bg-white p-6 shadow-card dark:border-surface-700 dark:bg-surface-800"
        >
          <div className="flex items-center gap-4">
            <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-lg bg-surface-200 dark:bg-surface-700">
              {course.thumbnail ? (
                <Image
                  src={course.thumbnail}
                  alt={course.title}
                  fill
                  className="object-cover"
                  sizes="128px"
                />
              ) : (
                <div className="flex h-full items-center justify-center bg-gradient-to-br from-primary-400 to-primary-600">
                  <BookOpen className="h-8 w-8 text-white/60" />
                </div>
              )}
            </div>
            <div className="text-left">
              <h3 className="font-semibold text-surface-900 dark:text-white">{course.title}</h3>
              <p className="mt-1 text-sm text-surface-500 dark:text-surface-400">
                {course.instructor?.name}
              </p>
              <p className="mt-1 text-sm text-surface-400">
                {course.totalLessons} lessons &bull; {Math.floor((course.totalDuration || 0) / 60)} min
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Action buttons */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="mt-8 flex flex-col gap-3 sm:flex-row"
      >
        <Link
          href={course ? `/learn/${course.id}` : '/dashboard'}
          className="btn-primary flex items-center justify-center gap-2 px-8"
        >
          <Play className="h-5 w-5" />
          Start Learning
        </Link>
        <Link
          href="/courses"
          className="btn-secondary flex items-center justify-center gap-2 px-8"
        >
          Browse More Courses
          <ArrowRight className="h-4 w-4" />
        </Link>
      </motion.div>

      {/* Receipt info */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8 }}
        className="mt-8 text-sm text-surface-400"
      >
        A receipt has been sent to your email address.
      </motion.p>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[70vh] items-center justify-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary-200 border-t-primary-600" />
        </div>
      }
    >
      <SuccessContent />
    </Suspense>
  );
}
