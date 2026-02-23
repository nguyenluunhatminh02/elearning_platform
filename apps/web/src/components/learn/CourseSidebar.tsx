'use client';

import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Video,
  FileText,
  HelpCircle,
  CheckCircle2,
  PlayCircle,
} from 'lucide-react';
import { clsx } from 'clsx';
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
}

interface SectionItem {
  id: string;
  title: string;
  order: number;
  lessons: LessonItem[];
}

interface CourseSidebarProps {
  courseTitle: string;
  sections: SectionItem[];
  currentLessonId: string;
  progress: Record<string, boolean>;
  progressPct: number;
  onSelectLesson: (lesson: LessonItem) => void;
}

/* ─── Helpers ───────────────────────────────────────────────────────────────── */

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m < 60) return s > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${m}min`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  return `${h}h ${rm}m`;
}

const typeIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  VIDEO: Video,
  TEXT: FileText,
  QUIZ: HelpCircle,
};

/* ─── Component ─────────────────────────────────────────────────────────────── */

export default function CourseSidebar({
  courseTitle,
  sections,
  currentLessonId,
  progress,
  progressPct,
  onSelectLesson,
}: CourseSidebarProps) {
  // Find section containing active lesson
  const activeSectionId = sections.find((s) =>
    s.lessons.some((l) => l.id === currentLessonId),
  )?.id;

  const [expandedSections, setExpandedSections] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    if (activeSectionId) initial.add(activeSectionId);
    return initial;
  });

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) next.delete(sectionId);
      else next.add(sectionId);
      return next;
    });
  };

  const sortedSections = [...sections].sort((a, b) => a.order - b.order);

  return (
    <div className="flex h-full flex-col">
      {/* Header with progress */}
      <div className="shrink-0 border-b border-surface-700 p-4">
        <h3 className="text-sm font-semibold text-white">{courseTitle}</h3>
        <div className="mt-3 flex items-center gap-2">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-600">
            <div
              className="h-full rounded-full bg-primary-500 transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="text-xs font-medium text-surface-400">{progressPct}%</span>
        </div>
      </div>

      {/* Sections list */}
      <div className="flex-1 overflow-y-auto">
        {sortedSections.map((section) => {
          const isExpanded = expandedSections.has(section.id);
          const sectionLessons = [...section.lessons].sort((a, b) => a.order - b.order);
          const completedInSection = sectionLessons.filter((l) => progress[l.id]).length;

          return (
            <div key={section.id} className="border-b border-surface-700/50">
              {/* Section header */}
              <button
                onClick={() => toggleSection(section.id)}
                className="flex w-full items-center gap-2 px-4 py-3 text-left transition hover:bg-surface-700/40"
              >
                {isExpanded ? (
                  <ChevronDown className="h-4 w-4 shrink-0 text-surface-400" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-surface-400" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="truncate text-sm font-medium text-surface-200">
                    {section.title}
                  </p>
                  <p className="mt-0.5 text-xs text-surface-500">
                    {completedInSection}/{sectionLessons.length} completed
                  </p>
                </div>
              </button>

              {/* Lessons */}
              {isExpanded && (
                <ul>
                  {sectionLessons.map((lesson) => {
                    const isCurrent = lesson.id === currentLessonId;
                    const isCompleted = progress[lesson.id];
                    const TypeIcon = typeIcons[lesson.type] ?? FileText;

                    return (
                      <li key={lesson.id}>
                        <button
                          onClick={() => onSelectLesson(lesson)}
                          className={clsx(
                            'flex w-full items-start gap-3 px-4 py-2.5 text-left transition',
                            isCurrent
                              ? 'bg-primary-600/20 border-l-2 border-primary-500'
                              : 'hover:bg-surface-700/30 border-l-2 border-transparent',
                          )}
                        >
                          {/* Status icon */}
                          <div className="mt-0.5 shrink-0">
                            {isCompleted ? (
                              <CheckCircle2 className="h-4 w-4 text-secondary-400" />
                            ) : isCurrent ? (
                              <PlayCircle className="h-4 w-4 text-primary-400" />
                            ) : (
                              <TypeIcon className="h-4 w-4 text-surface-500" />
                            )}
                          </div>

                          {/* Lesson info */}
                          <div className="flex-1 min-w-0">
                            <p
                              className={clsx(
                                'text-sm leading-snug',
                                isCurrent
                                  ? 'font-medium text-primary-300'
                                  : isCompleted
                                  ? 'text-surface-400 line-through decoration-surface-600'
                                  : 'text-surface-300',
                              )}
                            >
                              {lesson.title}
                            </p>
                            <div className="mt-0.5 flex items-center gap-2 text-xs text-surface-500">
                              <TypeIcon className="h-3 w-3" />
                              <span>{lesson.type === 'QUIZ' ? 'Quiz' : formatDuration(lesson.duration)}</span>
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
