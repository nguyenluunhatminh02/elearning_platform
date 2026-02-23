'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { XCircle, ArrowLeft, RefreshCw, HelpCircle } from 'lucide-react';
import { motion } from 'framer-motion';

export default function CheckoutCancelPage() {
  const params = useParams();
  const slug = params.slug as string;

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      {/* Cancel Icon */}
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 15 }}
      >
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/20">
          <XCircle className="h-14 w-14 text-amber-500" />
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <h1 className="mt-6 text-3xl font-bold text-surface-900 dark:text-white">
          Payment Cancelled
        </h1>
        <p className="mt-3 text-lg text-surface-600 dark:text-surface-400">
          Your payment was not processed. No charges have been made to your account.
        </p>
      </motion.div>

      {/* Reasons */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="mt-8 w-full rounded-xl border border-surface-200 bg-white p-6 text-left dark:border-surface-700 dark:bg-surface-800"
      >
        <h3 className="mb-3 flex items-center gap-2 font-semibold text-surface-900 dark:text-white">
          <HelpCircle className="h-5 w-5 text-surface-400" />
          Common reasons for cancellation
        </h3>
        <ul className="space-y-2 text-sm text-surface-600 dark:text-surface-400">
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-surface-400" />
            You chose to cancel the payment process
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-surface-400" />
            There was an issue with your payment method
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-surface-400" />
            The payment session timed out
          </li>
        </ul>
      </motion.div>

      {/* Action buttons */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="mt-8 flex flex-col gap-3 sm:flex-row"
      >
        <Link
          href={`/courses/${slug}/checkout`}
          className="btn-primary flex items-center justify-center gap-2 px-8"
        >
          <RefreshCw className="h-4 w-4" />
          Try Again
        </Link>
        <Link
          href={`/courses/${slug}`}
          className="btn-secondary flex items-center justify-center gap-2 px-8"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Course
        </Link>
      </motion.div>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8 }}
        className="mt-8 text-sm text-surface-400"
      >
        Need help?{' '}
        <Link href="/support" className="text-primary-600 hover:underline dark:text-primary-400">
          Contact our support team
        </Link>
      </motion.p>
    </div>
  );
}
