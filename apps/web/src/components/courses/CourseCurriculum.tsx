'use client';

import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  PlayCircle,
  FileText,
  HelpCircle,
  Lock,
  Eye,
  Clock,
} from 'lucide-react';
import { clsx } from 'clsx';
import type { SectionWithLessons } from '@/types';
import { LessonType } from '@/types';

interface CourseCurriculumProps {
  sections: SectionWithLessons[];
  isEnrolled?: boolean;
  onPreviewClick?: (lesson: SectionWithLessons['lessons'][0]) => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}:${String(seconds % 60).padStart(2, '0')}`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function getSectionDuration(section: SectionWithLessons): number {
  return section.lessons.reduce((acc, l) => acc + (l.duration || 0), 0);
}

function getLessonIcon(type: LessonType) {
  switch (type) {
    case LessonType.VIDEO:
      return PlayCircle;
    case LessonType.TEXT:
      return FileText;
    case LessonType.QUIZ:
      return HelpCircle;
    default:
      return PlayCircle;
  }
}

export default function CourseCurriculum({
  sections,
  isEnrolled = false,
  onPreviewClick,
}: CourseCurriculumProps) {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(sections.length > 0 ? [sections[0].id] : []),
  );

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) {
        next.delete(sectionId);
      } else {
        next.add(sectionId);
      }
      return next;
    });
  };

  const expandAll = () => {
    setExpandedSections(new Set(sections.map((s) => s.id)));
  };

  const collapseAll = () => {
    setExpandedSections(new Set());
  };

  const totalLessons = sections.reduce((acc, s) => acc + s.lessons.length, 0);
  const totalDuration = sections.reduce((acc, s) => acc + getSectionDuration(s), 0);

  return (
    <div>
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <div className="text-sm text-surface-600 dark:text-surface-400">
          {sections.length} sections &bull; {totalLessons} lessons &bull;{' '}
          {Math.floor(totalDuration / 60)} min total
        </div>
        <button
          onClick={expandedSections.size === sections.length ? collapseAll : expandAll}
          className="text-sm font-medium text-primary-600 hover:text-primary-700 dark:text-primary-400"
        >
          {expandedSections.size === sections.length ? 'Collapse all' : 'Expand all'}
        </button>
      </div>

      {/* Sections */}
      <div className="divide-y divide-surface-200 overflow-hidden rounded-xl border border-surface-200 dark:divide-surface-700 dark:border-surface-700">
        {sections.map((section, sIdx) => {
          const isExpanded = expandedSections.has(section.id);
          const sectionDuration = getSectionDuration(section);

          return (
            <div key={section.id}>
              {/* Section Header */}
              <button
                onClick={() => toggleSection(section.id)}
                className="flex w-full items-center justify-between bg-surface-50 px-5 py-4 text-left transition-colors hover:bg-surface-100 dark:bg-surface-800/50 dark:hover:bg-surface-800"
              >
                <div className="flex items-center gap-3">
                  {isExpanded ? (
                    <ChevronUp className="h-5 w-5 shrink-0 text-surface-500" />
                  ) : (
                    <ChevronDown className="h-5 w-5 shrink-0 text-surface-500" />
                  )}
                  <div>
                    <h4 className="font-semibold text-surface-900 dark:text-white">
                      Section {sIdx + 1}: {section.title}
                    </h4>
                  </div>
                </div>
                <span className="ml-4 shrink-0 text-sm text-surface-500 dark:text-surface-400">
                  {section.lessons.length} lessons &bull; {Math.floor(sectionDuration / 60)} min
                </span>
              </button>

              {/* Lessons */}
              {isExpanded && (
                <div className="divide-y divide-surface-100 bg-white dark:divide-surface-700/50 dark:bg-surface-900">
                  {section.lessons.map((lesson) => {
                    const LessonIcon = getLessonIcon(lesson.type);
                    const canAccess = isEnrolled || lesson.isPreview;

                    return (
                      <div
                        key={lesson.id}
                        className={clsx(
                          'flex items-center gap-3 px-5 py-3',
                          canAccess
                            ? 'cursor-pointer hover:bg-surface-50 dark:hover:bg-surface-800/30'
                            : 'opacity-70',
                        )}
                        onClick={() => {
                          if (lesson.isPreview && onPreviewClick) {
                            onPreviewClick(lesson);
                          }
                        }}
                        role={canAccess ? 'button' : undefined}
                        tabIndex={canAccess ? 0 : undefined}
                      >
                        <LessonIcon
                          className={clsx(
                            'h-4 w-4 shrink-0',
                            canAccess
                              ? 'text-primary-500'
                              : 'text-surface-400 dark:text-surface-500',
                          )}
                        />
                        <span
                          className={clsx(
                            'flex-1 text-sm',
                            canAccess
                              ? 'text-surface-800 dark:text-surface-200'
                              : 'text-surface-500 dark:text-surface-400',
                          )}
                        >
                          {lesson.title}
                        </span>

                        {/* Badges & meta */}
                        <div className="flex items-center gap-2">
                          {lesson.isPreview && (
                            <span className="flex items-center gap-1 rounded bg-primary-50 px-2 py-0.5 text-xs font-medium text-primary-700 dark:bg-primary-900/30 dark:text-primary-300">
                              <Eye className="h-3 w-3" />
                              Preview
                            </span>
                          )}
                          {lesson.duration > 0 && (
                            <span className="flex items-center gap-1 text-xs text-surface-400">
                              <Clock className="h-3 w-3" />
                              {formatDuration(lesson.duration)}
                            </span>
                          )}
                          {!canAccess && (
                            <Lock className="h-3.5 w-3.5 text-surface-400 dark:text-surface-500" />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {sections.length === 0 && (
        <div className="rounded-xl border border-dashed border-surface-300 py-12 text-center dark:border-surface-600">
          <p className="text-surface-500 dark:text-surface-400">
            No curriculum available yet.
          </p>
        </div>
      )}
    </div>
  );
}
