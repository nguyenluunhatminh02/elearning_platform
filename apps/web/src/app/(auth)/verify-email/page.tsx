'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import api from '@/lib/api';

type Status = 'loading' | 'success' | 'error';

export default function VerifyEmailPage() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [status, setStatus] = useState<Status>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Missing verification token. Please use the link from your email.');
      return;
    }

    const verify = async () => {
      try {
        const { data } = await api.post('/auth/verify-email', { token });
        const msg = data?.message || data?.data?.message || 'Email verified successfully!';
        setMessage(msg);
        setStatus('success');
      } catch (err: unknown) {
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Verification failed. The link may have expired or is invalid.';
        setMessage(msg);
        setStatus('error');
      }
    };

    verify();
  }, [token]);

  // ─── Loading ────────────────────────────────────────────────────────────────

  if (status === 'loading') {
    return (
      <div className="py-12 text-center">
        <Loader2 className="mx-auto h-10 w-10 animate-spin text-indigo-600" />
        <p className="mt-4 text-sm text-gray-500">Verifying your email&hellip;</p>
      </div>
    );
  }

  // ─── Success ────────────────────────────────────────────────────────────────

  if (status === 'success') {
    return (
      <div className="py-4 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
          <CheckCircle2 className="h-8 w-8 text-green-600" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">Email verified!</h1>
        <p className="mx-auto mt-2 max-w-xs text-sm text-gray-500">{message}</p>
        <Link
          href="/login"
          className="mt-6 inline-block rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          Continue to login
        </Link>
      </div>
    );
  }

  // ─── Error ──────────────────────────────────────────────────────────────────

  return (
    <div className="py-4 text-center">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
        <XCircle className="h-8 w-8 text-red-600" />
      </div>
      <h1 className="text-2xl font-bold text-gray-900">Verification failed</h1>
      <p className="mx-auto mt-2 max-w-xs text-sm text-gray-500">{message}</p>
      <div className="mt-6 flex flex-col items-center gap-3">
        <Link
          href="/login"
          className="inline-block rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          Go to login
        </Link>
        <Link
          href="/register"
          className="text-sm font-medium text-indigo-600 hover:text-indigo-500"
        >
          Create a new account
        </Link>
      </div>
    </div>
  );
}
