'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { X, StickyNote, Clock } from 'lucide-react';
import { clsx } from 'clsx';
import { format } from 'date-fns';

interface NotesPanelProps {
  open: boolean;
  onClose: () => void;
  lessonId: string;
  lessonTitle: string;
}

function getStorageKey(lessonId: string) {
  return `lesson_notes_${lessonId}`;
}

interface StoredNote {
  text: string;
  savedAt: string;
}

export default function NotesPanel({ open, onClose, lessonId, lessonTitle }: NotesPanelProps) {
  const [text, setText] = useState('');
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const saveTimerRef = useRef<NodeJS.Timeout | null>(null);

  /* ── Load notes from localStorage ──────────────────────────────────────── */

  useEffect(() => {
    try {
      const stored = localStorage.getItem(getStorageKey(lessonId));
      if (stored) {
        const parsed: StoredNote = JSON.parse(stored);
        setText(parsed.text);
        setLastSaved(new Date(parsed.savedAt));
      } else {
        setText('');
        setLastSaved(null);
      }
    } catch {
      setText('');
      setLastSaved(null);
    }
  }, [lessonId]);

  /* ── Auto-save ─────────────────────────────────────────────────────────── */

  const save = useCallback(
    (value: string) => {
      const note: StoredNote = { text: value, savedAt: new Date().toISOString() };
      localStorage.setItem(getStorageKey(lessonId), JSON.stringify(note));
      setLastSaved(new Date());
    },
    [lessonId],
  );

  const handleChange = (value: string) => {
    setText(value);
    // Debounce auto-save at 1 second
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => save(value), 1000);
  };

  // Save on unmount / lesson change
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  /* ── Render ────────────────────────────────────────────────────────────── */

  return (
    <>
      {/* Backdrop (mobile) */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Panel */}
      <div
        className={clsx(
          'fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col border-l border-surface-700 bg-surface-800 shadow-2xl transition-transform duration-300 ease-in-out',
          open ? 'translate-x-0' : 'translate-x-full',
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-surface-700 px-4 py-3">
          <div className="flex items-center gap-2">
            <StickyNote className="h-4 w-4 text-primary-400" />
            <h3 className="text-sm font-semibold text-white">Notes</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-surface-400 transition hover:bg-surface-700 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Lesson context */}
        <div className="border-b border-surface-700/50 px-4 py-2">
          <p className="truncate text-xs text-surface-500">{lessonTitle}</p>
        </div>

        {/* Text area */}
        <div className="flex-1 p-4">
          <textarea
            value={text}
            onChange={(e) => handleChange(e.target.value)}
            placeholder="Take your notes here..."
            className="h-full w-full resize-none rounded-lg border border-surface-700 bg-surface-900/50 p-4 text-sm leading-relaxed text-surface-200 placeholder:text-surface-600 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500/50"
          />
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-surface-700 px-4 py-2.5">
          <div className="flex items-center gap-1.5 text-xs text-surface-500">
            {lastSaved && (
              <>
                <Clock className="h-3 w-3" />
                <span>Saved {format(lastSaved, 'h:mm a')}</span>
              </>
            )}
          </div>
          <button
            onClick={() => save(text)}
            className="rounded px-3 py-1 text-xs font-medium text-primary-400 transition hover:bg-primary-500/10"
          >
            Save now
          </button>
        </div>
      </div>
    </>
  );
}
