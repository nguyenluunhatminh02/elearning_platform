'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  Save,
  Video,
  FileText,
  HelpCircle,
  Youtube,
  Eye,
  Plus,
  X,
  Check,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Badge from '@/components/ui/Badge';
import toast from 'react-hot-toast';
import type { Section } from '@/types';

/* ─── Schema ────────────────────────────────────────────────────────────────── */

const youtubeUrlRegex =
  /^(https?:\/\/)?(www\.)?(youtube\.com\/(watch\?v=|embed\/|v\/)|youtu\.be\/)[\w-]{11}/;

const lessonSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(150),
  description: z.string().optional(),
  type: z.enum(['VIDEO', 'TEXT', 'QUIZ']),
  sectionId: z.string().min(1, 'Please select a section'),
  order: z.coerce.number().int().min(1),
  isPreview: z.boolean().default(false),
  videoUrl: z.string().optional(),
  content: z.string().optional(),
  // Quiz fields
  quizQuestions: z
    .array(
      z.object({
        question: z.string().min(1),
        options: z.array(z.string().min(1)).min(2, 'At least 2 options'),
        correctIndex: z.coerce.number().int().min(0),
      }),
    )
    .optional(),
}).refine(
  (d) => {
    if (d.type === 'VIDEO') return !d.videoUrl || youtubeUrlRegex.test(d.videoUrl);
    return true;
  },
  { message: 'Please enter a valid YouTube URL', path: ['videoUrl'] },
);

type LessonFormData = z.infer<typeof lessonSchema>;

type LessonTypeValue = 'VIDEO' | 'TEXT' | 'QUIZ';

const LESSON_TYPES: { value: LessonTypeValue; label: string; icon: React.ComponentType<{ className?: string }>; description: string }[] = [
  { value: 'VIDEO', label: 'Video', icon: Video, description: 'YouTube video lesson' },
  { value: 'TEXT', label: 'Text', icon: FileText, description: 'Written content' },
  { value: 'QUIZ', label: 'Quiz', icon: HelpCircle, description: 'Quiz assessment' },
];

/* ─── YouTube Preview ───────────────────────────────────────────────────────── */

function extractYouTubeId(url: string): string | null {
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|v\/)|youtu\.be\/)([\w-]{11})/,
  );
  return match ? match[1] : null;
}

/* ─── Quiz Builder ──────────────────────────────────────────────────────────── */

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
}

function QuizBuilder({
  value,
  onChange,
}: {
  value: QuizQuestion[];
  onChange: (q: QuizQuestion[]) => void;
}) {
  const addQuestion = () => {
    onChange([...value, { question: '', options: ['', ''], correctIndex: 0 }]);
  };

  const updateQuestion = (idx: number, field: string, val: string | number) => {
    const updated = [...value];
    (updated[idx] as Record<string, unknown>)[field] = val;
    onChange(updated);
  };

  const updateOption = (qIdx: number, oIdx: number, val: string) => {
    const updated = [...value];
    updated[qIdx].options[oIdx] = val;
    onChange(updated);
  };

  const addOption = (qIdx: number) => {
    const updated = [...value];
    updated[qIdx].options.push('');
    onChange(updated);
  };

  const removeOption = (qIdx: number, oIdx: number) => {
    const updated = [...value];
    updated[qIdx].options.splice(oIdx, 1);
    if (updated[qIdx].correctIndex >= updated[qIdx].options.length) {
      updated[qIdx].correctIndex = 0;
    }
    onChange(updated);
  };

  const removeQuestion = (idx: number) => {
    onChange(value.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-4">
      {value.map((q, qIdx) => (
        <div
          key={qIdx}
          className="rounded-lg border border-surface-200 bg-surface-50 p-4 dark:border-surface-700 dark:bg-surface-800/50"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-surface-500">Question {qIdx + 1}</span>
            <button
              type="button"
              onClick={() => removeQuestion(qIdx)}
              className="text-red-400 hover:text-red-500"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <input
            className="mt-2 block w-full rounded-lg border border-surface-300 bg-white px-3 py-2 text-sm dark:border-surface-600 dark:bg-surface-800 dark:text-white"
            placeholder="Enter your question..."
            value={q.question}
            onChange={(e) => updateQuestion(qIdx, 'question', e.target.value)}
          />

          <div className="mt-3 space-y-2">
            {q.options.map((opt, oIdx) => (
              <div key={oIdx} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateQuestion(qIdx, 'correctIndex', oIdx)}
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
                    q.correctIndex === oIdx
                      ? 'border-secondary-500 bg-secondary-500 text-white'
                      : 'border-surface-300 dark:border-surface-600'
                  }`}
                >
                  {q.correctIndex === oIdx && <Check className="h-3 w-3" />}
                </button>
                <input
                  className="flex-1 rounded-lg border border-surface-300 bg-white px-3 py-1.5 text-sm dark:border-surface-600 dark:bg-surface-800 dark:text-white"
                  placeholder={`Option ${oIdx + 1}`}
                  value={opt}
                  onChange={(e) => updateOption(qIdx, oIdx, e.target.value)}
                />
                {q.options.length > 2 && (
                  <button
                    type="button"
                    onClick={() => removeOption(qIdx, oIdx)}
                    className="text-red-400 hover:text-red-500"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => addOption(qIdx)}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary-600 dark:text-primary-400"
          >
            <Plus className="h-3 w-3" /> Add Option
          </button>
        </div>
      ))}

      <button
        type="button"
        onClick={addQuestion}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-600 hover:text-primary-700 dark:text-primary-400"
      >
        <Plus className="h-4 w-4" /> Add Question
      </button>
    </div>
  );
}

/* ─── Main Component ────────────────────────────────────────────────────────── */

export default function NewLessonPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuthStore();
  const courseId = params.courseId as string;
  const defaultSectionId = searchParams.get('sectionId') ?? '';

  const [sections, setSections] = useState<Section[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<LessonFormData>({
    resolver: zodResolver(lessonSchema),
    defaultValues: {
      title: '',
      description: '',
      type: 'VIDEO',
      sectionId: defaultSectionId,
      order: 1,
      isPreview: false,
      videoUrl: '',
      content: '',
    },
  });

  const selectedType = watch('type') as LessonTypeValue;
  const videoUrl = watch('videoUrl') ?? '';
  const youtubeId = extractYouTubeId(videoUrl);

  useEffect(() => {
    if (user && user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN') {
      router.replace('/dashboard');
    }
  }, [user, router]);

  useEffect(() => {
    async function fetchSections() {
      try {
        const { data } = await api.get(`/courses/${courseId}`);
        const course = data.data ?? data;
        setSections(course.sections ?? []);
      } catch {
        setSections([]);
      }
    }
    fetchSections();
  }, [courseId]);

  const onSubmit = async (data: LessonFormData) => {
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        title: data.title,
        description: data.description || null,
        type: data.type,
        sectionId: data.sectionId,
        courseId,
        order: data.order,
        isPreview: data.isPreview,
      };

      if (data.type === 'VIDEO') {
        payload.videoUrl = data.videoUrl || null;
        const ytId = data.videoUrl ? extractYouTubeId(data.videoUrl) : null;
        if (ytId) payload.youtubeVideoId = ytId;
      }

      if (data.type === 'TEXT') {
        payload.content = data.content || null;
      }

      if (data.type === 'QUIZ') {
        payload.quizData = quizQuestions;
      }

      await api.post('/lessons', payload);
      toast.success('Lesson created!');
      router.push(`/dashboard/instructor/courses/${courseId}/edit`);
    } catch {
      toast.error('Failed to create lesson');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user || (user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN')) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div>
        <button
          onClick={() => router.push(`/dashboard/instructor/courses/${courseId}/edit`)}
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-surface-500 hover:text-surface-700 dark:hover:text-surface-300"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Course
        </button>
        <h1 className="text-2xl font-bold text-surface-900 dark:text-white">Add New Lesson</h1>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Basic Info */}
        <div className="rounded-xl border border-surface-200 bg-white p-6 shadow-sm dark:border-surface-700 dark:bg-surface-800">
          <h2 className="mb-4 text-lg font-semibold text-surface-900 dark:text-white">Lesson Info</h2>

          <div className="space-y-5">
            <Input
              label="Title"
              placeholder="e.g., Introduction to React Hooks"
              error={errors.title?.message}
              {...register('title')}
            />

            <div>
              <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
                Description (optional)
              </label>
              <textarea
                rows={3}
                placeholder="Brief description of this lesson..."
                className="block w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-sm text-surface-900 dark:border-surface-600 dark:bg-surface-800 dark:text-white"
                {...register('description')}
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
                  Section
                </label>
                <select
                  className="block w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-sm dark:border-surface-600 dark:bg-surface-800 dark:text-white"
                  {...register('sectionId')}
                >
                  <option value="">Select section...</option>
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>{s.title}</option>
                  ))}
                </select>
                {errors.sectionId && (
                  <p className="mt-1.5 text-xs text-red-500">{errors.sectionId.message}</p>
                )}
              </div>

              <Input
                label="Order"
                type="number"
                min="1"
                error={errors.order?.message}
                {...register('order')}
              />
            </div>

            {/* Is Preview toggle */}
            <label className="flex items-center gap-3 cursor-pointer">
              <div className="relative">
                <input
                  type="checkbox"
                  className="peer sr-only"
                  {...register('isPreview')}
                />
                <div className="h-6 w-11 rounded-full bg-surface-300 transition peer-checked:bg-primary-600 dark:bg-surface-600" />
                <div className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition peer-checked:translate-x-5" />
              </div>
              <div>
                <span className="text-sm font-medium text-surface-900 dark:text-white">Free Preview</span>
                <p className="text-xs text-surface-500">Allow non-enrolled students to view this lesson</p>
              </div>
            </label>
          </div>
        </div>

        {/* Lesson Type Selector */}
        <div className="rounded-xl border border-surface-200 bg-white p-6 shadow-sm dark:border-surface-700 dark:bg-surface-800">
          <h2 className="mb-4 text-lg font-semibold text-surface-900 dark:text-white">Lesson Type</h2>

          <div className="grid gap-3 sm:grid-cols-3">
            {LESSON_TYPES.map(({ value, label, icon: Icon, description }) => (
              <label
                key={value}
                className={`flex cursor-pointer items-center gap-3 rounded-lg border-2 p-4 transition ${
                  selectedType === value
                    ? 'border-primary-500 bg-primary-50/50 dark:border-primary-400 dark:bg-primary-500/10'
                    : 'border-surface-200 hover:border-surface-300 dark:border-surface-700 dark:hover:border-surface-600'
                }`}
              >
                <input
                  type="radio"
                  value={value}
                  className="sr-only"
                  {...register('type')}
                />
                <Icon className={`h-5 w-5 ${selectedType === value ? 'text-primary-600 dark:text-primary-400' : 'text-surface-400'}`} />
                <div>
                  <p className="text-sm font-medium text-surface-900 dark:text-white">{label}</p>
                  <p className="text-xs text-surface-500">{description}</p>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Type-specific content */}
        <div className="rounded-xl border border-surface-200 bg-white p-6 shadow-sm dark:border-surface-700 dark:bg-surface-800">
          <h2 className="mb-4 text-lg font-semibold text-surface-900 dark:text-white">Content</h2>

          {selectedType === 'VIDEO' && (
            <div className="space-y-4">
              <Input
                label="YouTube URL"
                placeholder="https://www.youtube.com/watch?v=..."
                error={errors.videoUrl?.message}
                leftIcon={<Youtube className="h-4 w-4" />}
                {...register('videoUrl')}
              />

              {youtubeId && (
                <div className="overflow-hidden rounded-lg">
                  <img
                    src={`https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg`}
                    alt="Video thumbnail"
                    className="aspect-video w-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
                    }}
                  />
                  <div className="flex items-center gap-2 bg-surface-50 px-3 py-2 dark:bg-surface-700/50">
                    <Eye className="h-4 w-4 text-surface-400" />
                    <span className="text-xs text-surface-500">Preview thumbnail</span>
                    <Badge variant="success" size="sm" className="ml-auto">Valid URL</Badge>
                  </div>
                </div>
              )}
            </div>
          )}

          {selectedType === 'TEXT' && (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
                Lesson Content
              </label>
              <textarea
                rows={12}
                placeholder="Write your lesson content here... Supports plain text."
                className="block w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-sm text-surface-900 dark:border-surface-600 dark:bg-surface-800 dark:text-white font-mono"
                {...register('content')}
              />
            </div>
          )}

          {selectedType === 'QUIZ' && (
            <QuizBuilder value={quizQuestions} onChange={setQuizQuestions} />
          )}
        </div>

        {/* Submit */}
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push(`/dashboard/instructor/courses/${courseId}/edit`)}
          >
            Cancel
          </Button>
          <Button type="submit" isLoading={submitting} leftIcon={<Save className="h-4 w-4" />}>
            Save Lesson
          </Button>
        </div>
      </form>
    </div>
  );
}
