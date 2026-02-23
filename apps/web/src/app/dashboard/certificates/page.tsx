'use client';

import { useState, useEffect } from 'react';
import { Award, Download, ExternalLink, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import api from '@/lib/api';
import toast from 'react-hot-toast';

/* ─── Types ─────────────────────────────────────────────────────────────────── */

interface Certificate {
  id: string;
  courseId: string;
  courseTitle: string;
  issuedAt: string;
  certificateUrl: string;
  verificationCode: string;
}

/* ─── Page ──────────────────────────────────────────────────────────────────── */

export default function CertificatesPage() {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetch() {
      try {
        const { data } = await api.get('/certificates');
        setCertificates(data.data ?? data ?? []);
      } catch {
        setCertificates([]);
      } finally {
        setLoading(false);
      }
    }
    fetch();
  }, []);

  const copyShareLink = (cert: Certificate) => {
    const url = `${window.location.origin}/certificates/verify/${cert.verificationCode}`;
    navigator.clipboard.writeText(url);
    toast.success('Share link copied!');
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-surface-200 dark:bg-surface-700" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-surface-200 dark:bg-surface-700" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-surface-900 dark:text-white">Certificates</h1>
        <p className="mt-1 text-sm text-surface-500">
          {certificates.length} certificate{certificates.length !== 1 ? 's' : ''} earned
        </p>
      </div>

      {certificates.length > 0 ? (
        <div className="space-y-4">
          {certificates.map((cert) => (
            <div
              key={cert.id}
              className="flex flex-col gap-4 rounded-xl border border-surface-200 bg-white p-5 shadow-sm dark:border-surface-700 dark:bg-surface-800 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-50 dark:bg-primary-500/10">
                  <Award className="h-6 w-6 text-primary-600 dark:text-primary-400" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-surface-900 dark:text-white">
                    {cert.courseTitle}
                  </h3>
                  <p className="mt-0.5 text-xs text-surface-500">
                    Issued {format(new Date(cert.issuedAt), 'MMMM d, yyyy')}
                  </p>
                  <p className="mt-1 text-xs text-surface-400">
                    Verification: <code className="rounded bg-surface-100 px-1.5 py-0.5 font-mono dark:bg-surface-700">{cert.verificationCode}</code>
                  </p>
                </div>
              </div>

              <div className="flex gap-2">
                <a
                  href={cert.certificateUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 rounded-lg border border-surface-300 px-4 py-2 text-xs font-medium text-surface-700 transition hover:bg-surface-50 dark:border-surface-600 dark:text-surface-300 dark:hover:bg-surface-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
                <button
                  onClick={() => copyShareLink(cert)}
                  className="flex items-center gap-1.5 rounded-lg bg-primary-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-primary-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Share
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border-2 border-dashed border-surface-300 p-12 text-center dark:border-surface-600">
          <Award className="mx-auto h-12 w-12 text-surface-400" />
          <h3 className="mt-4 text-lg font-semibold text-surface-900 dark:text-white">
            No certificates yet
          </h3>
          <p className="mt-1 text-sm text-surface-500">
            Complete a course to earn your first certificate!
          </p>
        </div>
      )}
    </div>
  );
}
