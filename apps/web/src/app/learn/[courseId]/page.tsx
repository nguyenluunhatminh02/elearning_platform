'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Menu,
  StickyNote,
  Settings,
  X,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { clsx } from 'clsx';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import VideoPlayer from '@/components/learn/VideoPlayer';
import CourseSidebar from '@/components/learn/CourseSidebar';
import LessonContent from '@/components/learn/LessonContent';
import QuizView from '@/components/learn/QuizView';
import NotesPanel from '@/components/learn/NotesPanel';
import type { LessonType } from '@/types';

/* ─── Types ─────────────────────────────────────────────────────────────────── */

interface LessonItem {
  id: string;
  title: string;
  description: string | null;
  type: LessonType;
  duration: number;
  order: number;
  isPreview: boolean;
  content?: string;
}

interface SectionItem {
  id: string;
  title: string;
  order: number;
  lessons: LessonItem[];
}

interface CourseData {
  id: string;
  title: string;
  slug: string;
  sections: SectionItem[];
}

interface ProgressMap {
  [lessonId: string]: boolean;
}

/* ─── Main Learning Screen ──────────────────────────────────────────────────── */

export default function LearnPage() {
  const params = useParams<{ courseId: string }>();
  const router = useRouter();
  const { user } = useAuthStore();

  const [course, setCourse] = useState<CourseData | null>(null);
  const [currentLesson, setCurrentLesson] = useState<LessonItem | null>(null);
  const [progress, setProgress] = useState<ProgressMap>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [autoPlay, setAutoPlay] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const allLessons = useRef<LessonItem[]>([]);

  /* ── Fetch course data ─────────────────────────────────────────────────── */

  const fetchCourse = useCallback(async () => {
    try {
      setLoading(true);
      const [courseRes, progressRes] = await Promise.all([
        api.get(`/courses/${params.courseId}/learn`),
        api.get(`/progress/course/${params.courseId}`),
      ]);

      const courseData: CourseData = courseRes.data.data ?? courseRes.data;
      setCourse(courseData);

      // Build flat lesson list
      const flat: LessonItem[] = [];
      courseData.sections
        .sort((a, b) => a.order - b.order)
        .forEach((s) => {
          s.lessons.sort((a, b) => a.order - b.order).forEach((l) => flat.push(l));
        });
      allLessons.current = flat;

      // Build progress map
      const progressData = progressRes.data.data ?? progressRes.data;
      const pMap: ProgressMap = {};
      if (Array.isArray(progressData)) {
        progressData.forEach((p: { lessonId: string; isCompleted: boolean }) => {
          pMap[p.lessonId] = p.isCompleted;
        });
      }
      setProgress(pMap);

      // Set initial lesson (first incomplete or first)
      const firstIncomplete = flat.find((l) => !pMap[l.id]);
      setCurrentLesson(firstIncomplete ?? flat[0] ?? null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load course';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [params.courseId]);

  useEffect(() => {
    fetchCourse();
  }, [fetchCourse]);

  /* ── Lesson navigation ─────────────────────────────────────────────────── */

  const currentIndex = currentLesson
    ? allLessons.current.findIndex((l) => l.id === currentLesson.id)
    : -1;

  const prevLesson = currentIndex > 0 ? allLessons.current[currentIndex - 1] : null;
  const nextLesson =
    currentIndex >= 0 && currentIndex < allLessons.current.length - 1
      ? allLessons.current[currentIndex + 1]
      : null;

  const goToLesson = (lesson: LessonItem) => {
    setCurrentLesson(lesson);
    setMobileSidebar(false);
  };

  /* ── Mark complete ─────────────────────────────────────────────────────── */

  const markComplete = useCallback(
    async (lessonId: string) => {
      if (progress[lessonId]) return;
      try {
        await api.post('/progress/update', {
          lessonId,
          courseId: params.courseId,
          userId: user?.id,
          isCompleted: true,
        });
        setProgress((prev) => ({ ...prev, [lessonId]: true }));
        toast.success('Lesson marked as complete!');

        // Auto-play next
        if (autoPlay && nextLesson) {
          setTimeout(() => goToLesson(nextLesson), 1500);
        }
      } catch {
        toast.error('Failed to update progress');
      }
    },
    [progress, params.courseId, user?.id, autoPlay, nextLesson],
  );

  /* ── Video progress tracking via postMessage ───────────────────────────── */

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (!event.data || typeof event.data !== 'object') return;
      const { type, progress: pct, lessonId } = event.data;
      if (type === 'VIDEO_PROGRESS' && pct >= 90 && lessonId && !progress[lessonId]) {
        markComplete(lessonId);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [markComplete, progress]);

  /* ── Progress percentage ───────────────────────────────────────────────── */

  const totalLessons = allLessons.current.length;
  const completedCount = Object.values(progress).filter(Boolean).length;
  const progressPct = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  /* ── Loading / Error ───────────────────────────────────────────────────── */

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-surface-900">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary-500 border-t-transparent" />
          <p className="text-sm text-surface-400">Loading course...</p>
        </div>
      </div>
    );
  }

  if (error || !course || !currentLesson) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-surface-900">
        <p className="text-lg text-red-400">{error ?? 'Course not found'}</p>
        <button
          onClick={() => router.push('/dashboard/my-courses')}
          className="rounded-lg bg-primary-600 px-6 py-2 text-sm font-medium text-white hover:bg-primary-700"
        >
          Back to My Courses
        </button>
      </div>
    );
  }

  /* ── Render ────────────────────────────────────────────────────────────── */

  return (
    <div className="flex h-screen flex-col bg-surface-900 text-white">
      {/* ── Top Bar ───────────────────────────────────── */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-surface-700 bg-surface-800 px-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/dashboard/my-courses')}
            className="flex items-center gap-1.5 text-sm text-surface-300 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Back to courses</span>
          </button>
          <div className="hidden h-5 w-px bg-surface-600 sm:block" />
          <h1 className="max-w-[300px] truncate text-sm font-medium lg:max-w-[500px]">
            {course.title}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {/* Progress */}
          <div className="hidden items-center gap-2 sm:flex">
            <div className="h-2 w-24 overflow-hidden rounded-full bg-surface-600">
              <div
                className="h-full rounded-full bg-primary-500 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="text-xs text-surface-400">{progressPct}%</span>
          </div>

          <button
            onClick={() => setNotesOpen((v) => !v)}
            className={clsx(
              'rounded-lg p-2 transition',
              notesOpen ? 'bg-primary-600 text-white' : 'text-surface-400 hover:bg-surface-700 hover:text-white',
            )}
            title="Notes"
          >
            <StickyNote className="h-4 w-4" />
          </button>

          <div className="relative">
            <button
              onClick={() => setSettingsOpen((v) => !v)}
              className="rounded-lg p-2 text-surface-400 transition hover:bg-surface-700 hover:text-white"
              title="Settings"
            >
              <Settings className="h-4 w-4" />
            </button>
            {settingsOpen && (
              <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-lg border border-surface-600 bg-surface-800 p-3 shadow-xl">
                <p className="mb-2 text-xs font-semibold uppercase text-surface-400">Playback</p>
                <div className="space-y-2">
                  {[0.5, 0.75, 1, 1.25, 1.5, 2].map((speed) => (
                    <button
                      key={speed}
                      className="block w-full rounded px-2 py-1 text-left text-sm text-surface-300 hover:bg-surface-700"
                      onClick={() => {
                        window.postMessage({ type: 'SET_PLAYBACK_SPEED', speed }, '*');
                        setSettingsOpen(false);
                      }}
                    >
                      {speed}x
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Mobile sidebar toggle */}
          <button
            onClick={() => setMobileSidebar(true)}
            className="rounded-lg p-2 text-surface-400 transition hover:bg-surface-700 hover:text-white lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Desktop sidebar toggle */}
          <button
            onClick={() => setSidebarOpen((v) => !v)}
            className="hidden rounded-lg p-2 text-surface-400 transition hover:bg-surface-700 hover:text-white lg:block"
            title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
          >
            {sidebarOpen ? <ChevronRight className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* ── Main Content ──────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Video / Content */}
        <div
          className={clsx(
            'flex flex-1 flex-col overflow-y-auto transition-all',
            sidebarOpen ? 'lg:mr-[360px]' : '',
          )}
        >
          {/* Video / Content Area */}
          <div className="w-full">
            {currentLesson.type === 'VIDEO' && (
              <VideoPlayer
                lessonId={currentLesson.id}
                courseId={params.courseId}
                userEmail={user?.email ?? ''}
                userName={user?.name ?? ''}
              />
            )}

            {currentLesson.type === 'TEXT' && (
              <div className="mx-auto max-w-4xl p-6 lg:p-8">
                <LessonContent
                  title={currentLesson.title}
                  description={currentLesson.description}
                  content={currentLesson.content}
                />
              </div>
            )}

            {currentLesson.type === 'QUIZ' && (
              <div className="mx-auto max-w-3xl p-6 lg:p-8">
                <QuizView
                  lessonId={currentLesson.id}
                  courseId={params.courseId}
                  onComplete={() => markComplete(currentLesson.id)}
                />
              </div>
            )}
          </div>

          {/* Lesson info (below video) */}
          {currentLesson.type === 'VIDEO' && (
            <div className="border-t border-surface-700 p-4 lg:p-6">
              <h2 className="text-lg font-semibold">{currentLesson.title}</h2>
              {currentLesson.description && (
                <p className="mt-2 text-sm leading-relaxed text-surface-400">
                  {currentLesson.description}
                </p>
              )}
            </div>
          )}

          {/* ── Bottom Controls ───────────────────────── */}
          <div className="mt-auto border-t border-surface-700 bg-surface-800 px-4 py-3">
            <div className="flex items-center justify-between">
              <button
                disabled={!prevLesson}
                onClick={() => prevLesson && goToLesson(prevLesson)}
                className="flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium text-surface-300 transition hover:bg-surface-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>

              <div className="flex items-center gap-3">
                {/* Auto-play toggle */}
                <button
                  onClick={() => setAutoPlay((v) => !v)}
                  className="flex items-center gap-1.5 text-xs text-surface-400 transition hover:text-white"
                  title="Auto-play next lesson"
                >
                  {autoPlay ? (
                    <ToggleRight className="h-5 w-5 text-primary-500" />
                  ) : (
                    <ToggleLeft className="h-5 w-5" />
                  )}
                  <span className="hidden sm:inline">Auto-play</span>
                </button>

                {!progress[currentLesson.id] && (
                  <button
                    onClick={() => markComplete(currentLesson.id)}
                    className="rounded-lg bg-primary-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-primary-700"
                  >
                    Mark as Complete
                  </button>
                )}

                {progress[currentLesson.id] && (
                  <span className="flex items-center gap-1.5 text-sm text-secondary-400">
                    ✓ Completed
                  </span>
                )}
              </div>

              <button
                disabled={!nextLesson}
                onClick={() => nextLesson && goToLesson(nextLesson)}
                className="flex items-center gap-1.5 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Desktop Sidebar */}
        <aside
          className={clsx(
            'fixed right-0 top-14 bottom-0 z-30 hidden w-[360px] flex-col border-l border-surface-700 bg-surface-800 transition-transform lg:flex',
            sidebarOpen ? 'translate-x-0' : 'translate-x-full',
          )}
        >
          <CourseSidebar
            courseTitle={course.title}
            sections={course.sections}
            currentLessonId={currentLesson.id}
            progress={progress}
            progressPct={progressPct}
            onSelectLesson={goToLesson}
          />
        </aside>

        {/* Mobile Sidebar Overlay */}
        {mobileSidebar && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-black/60" onClick={() => setMobileSidebar(false)} />
            <aside className="absolute bottom-0 left-0 right-0 max-h-[80vh] overflow-hidden rounded-t-2xl bg-surface-800">
              <div className="flex items-center justify-between border-b border-surface-700 px-4 py-3">
                <h3 className="text-sm font-semibold">Course Content</h3>
                <button onClick={() => setMobileSidebar(false)}>
                  <X className="h-5 w-5 text-surface-400" />
                </button>
              </div>
              <div className="overflow-y-auto" style={{ maxHeight: 'calc(80vh - 52px)' }}>
                <CourseSidebar
                  courseTitle={course.title}
                  sections={course.sections}
                  currentLessonId={currentLesson.id}
                  progress={progress}
                  progressPct={progressPct}
                  onSelectLesson={goToLesson}
                />
              </div>
            </aside>
          </div>
        )}
      </div>

      {/* Notes Panel */}
      <NotesPanel
        open={notesOpen}
        onClose={() => setNotesOpen(false)}
        lessonId={currentLesson.id}
        lessonTitle={currentLesson.title}
      />
    </div>
  );
}
