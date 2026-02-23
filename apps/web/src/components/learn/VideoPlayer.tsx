'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import api from '@/lib/api';

interface VideoPlayerProps {
  lessonId: string;
  courseId: string;
  userEmail: string;
  userName: string;
}

interface VideoAccess {
  embedUrl: string;
  expiresAt: string;
  tokenDurationMs: number;
}

export default function VideoPlayer({ lessonId, courseId, userEmail, userName }: VideoPlayerProps) {
  const [videoAccess, setVideoAccess] = useState<VideoAccess | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const refreshTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  /* ── Fetch embed URL ───────────────────────────────────────────────────── */

  const fetchVideoAccess = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const { data } = await api.get(`/lessons/${lessonId}/video-access`);
      const access: VideoAccess = data.data ?? data;
      setVideoAccess(access);

      // Schedule auto-refresh before token expires (refresh at 80% of TTL)
      if (access.tokenDurationMs) {
        const refreshIn = access.tokenDurationMs * 0.8;
        refreshTimeoutRef.current = setTimeout(() => {
          fetchVideoAccess();
        }, refreshIn);
      }
    } catch (err: unknown) {
      if ((err as { response?: { status?: number } })?.response?.status === 403) {
        setError('You are not enrolled in this course. Please purchase it first.');
      } else if ((err as { response?: { status?: number } })?.response?.status === 401) {
        setError('Your session has expired. Please log in again.');
      } else {
        setError('Failed to load video. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }, [lessonId]);

  useEffect(() => {
    fetchVideoAccess();
    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
    };
  }, [fetchVideoAccess]);

  /* ── postMessage listener ──────────────────────────────────────────────── */

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (!event.data || typeof event.data !== 'object') return;
      const { type, progress } = event.data;

      if (type === 'VIDEO_PROGRESS' && typeof progress === 'number') {
        // Forward to parent (the learn page handles completion logic)
        window.postMessage({ type: 'VIDEO_PROGRESS', progress, lessonId }, '*');
      }

      if (type === 'VIDEO_ENDED') {
        window.postMessage({ type: 'VIDEO_PROGRESS', progress: 100, lessonId }, '*');
      }
    };

    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [lessonId]);

  /* ── Loading state ─────────────────────────────────────────────────────── */

  if (loading) {
    return (
      <div className="relative aspect-video w-full bg-black">
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-10 w-10 animate-spin text-primary-500" />
          <p className="text-sm text-surface-400">Loading video...</p>
        </div>
        {/* Skeleton shimmer */}
        <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-transparent via-surface-700/20 to-transparent" />
      </div>
    );
  }

  /* ── Error state ───────────────────────────────────────────────────────── */

  if (error || !videoAccess) {
    return (
      <div className="relative aspect-video w-full bg-black">
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
          <AlertTriangle className="h-12 w-12 text-red-400" />
          <p className="max-w-md text-sm text-red-300">{error ?? 'Failed to load video'}</p>
          <button
            onClick={fetchVideoAccess}
            className="flex items-center gap-2 rounded-lg bg-primary-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-primary-700"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  /* ── Video iframe ──────────────────────────────────────────────────────── */

  return (
    <div className="relative aspect-video w-full bg-black">
      <iframe
        ref={iframeRef}
        src={videoAccess.embedUrl}
        className="absolute inset-0 h-full w-full"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"
        title="Lesson Video"
      />

      {/* Watermark overlay – anti screen-recording */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <p className="select-none text-[11px] tracking-wider text-white/[0.04] sm:text-sm">
          {userName} • {userEmail}
        </p>
      </div>

      {/* Corner watermarks for extra deterrence */}
      <div className="pointer-events-none absolute left-3 top-3 select-none text-[9px] text-white/[0.06]">
        {userEmail}
      </div>
      <div className="pointer-events-none absolute bottom-3 right-3 select-none text-[9px] text-white/[0.06]">
        {userName}
      </div>
    </div>
  );
}
