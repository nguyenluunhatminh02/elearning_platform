'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  X,
  Upload,
  Image as ImageIcon,
  BookOpen,
  DollarSign,
  FileText,
  Eye,
  Save,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Badge from '@/components/ui/Badge';
import toast from 'react-hot-toast';

/* ─── Schema ────────────────────────────────────────────────────────────────── */

const courseSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters').max(120, 'Title too long'),
  shortDescription: z.string().min(20, 'Short description must be at least 20 characters').max(300, 'Max 300 characters'),
  categoryId: z.string().min(1, 'Please select a category'),
  level: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL_LEVELS']),
  language: z.string().min(1, 'Please select a language'),
  description: z.string().min(50, 'Description must be at least 50 characters'),
  requirements: z.array(z.object({ value: z.string().min(1, 'Requirement cannot be empty') })).min(1, 'Add at least one requirement'),
  whatYouWillLearn: z.array(z.object({ value: z.string().min(1, 'Learning outcome cannot be empty') })).min(1, 'Add at least one learning outcome'),
  tags: z.string().optional(),
  price: z.coerce.number().min(0, 'Price must be 0 or more'),
  discountPrice: z.coerce.number().min(0).optional().nullable(),
  currency: z.string().default('USD'),
  thumbnail: z.string().optional(),
});

type CourseFormData = z.infer<typeof courseSchema>;

const STEPS = [
  { id: 1, label: 'Basic Info', icon: BookOpen },
  { id: 2, label: 'Details', icon: FileText },
  { id: 3, label: 'Pricing', icon: DollarSign },
  { id: 4, label: 'Thumbnail', icon: ImageIcon },
  { id: 5, label: 'Review', icon: Eye },
];

const LEVELS = [
  { value: 'BEGINNER', label: 'Beginner' },
  { value: 'INTERMEDIATE', label: 'Intermediate' },
  { value: 'ADVANCED', label: 'Advanced' },
  { value: 'ALL_LEVELS', label: 'All Levels' },
];

const LANGUAGES = [
  'English', 'Spanish', 'French', 'German', 'Portuguese', 'Chinese', 'Japanese',
  'Korean', 'Arabic', 'Hindi', 'Vietnamese', 'Thai',
];

const DRAFT_KEY = 'instructor_course_draft';

/* ─── Component ─────────────────────────────────────────────────────────────── */

export default function CreateCoursePage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    watch,
    trigger,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<CourseFormData>({
    resolver: zodResolver(courseSchema),
    defaultValues: {
      title: '',
      shortDescription: '',
      categoryId: '',
      level: 'BEGINNER',
      language: 'English',
      description: '',
      requirements: [{ value: '' }],
      whatYouWillLearn: [{ value: '' }],
      tags: '',
      price: 0,
      discountPrice: null,
      currency: 'USD',
      thumbnail: '',
    },
  });

  const {
    fields: reqFields,
    append: appendReq,
    remove: removeReq,
  } = useFieldArray({ control, name: 'requirements' });

  const {
    fields: learnFields,
    append: appendLearn,
    remove: removeLearn,
  } = useFieldArray({ control, name: 'whatYouWillLearn' });

  const watchAll = watch();

  // Guard
  useEffect(() => {
    if (user && user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN') {
      router.replace('/dashboard');
    }
  }, [user, router]);

  // Fetch categories
  useEffect(() => {
    async function load() {
      try {
        const { data } = await api.get('/categories');
        setCategories((data.data ?? data ?? []).map((c: { id: string; name: string }) => ({ id: c.id, name: c.name })));
      } catch {
        setCategories([
          { id: '1', name: 'Web Development' },
          { id: '2', name: 'Mobile Development' },
          { id: '3', name: 'Data Science' },
          { id: '4', name: 'Design' },
          { id: '5', name: 'Business' },
        ]);
      }
    }
    load();
  }, []);

  // Load draft from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw) as Partial<CourseFormData>;
        Object.entries(draft).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            setValue(key as keyof CourseFormData, value as never);
          }
        });
        if (draft.thumbnail) setThumbnailPreview(draft.thumbnail);
        toast.success('Draft loaded');
      }
    } catch { /* ignore */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-save draft
  const saveDraft = useCallback(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(getValues()));
    } catch { /* ignore */ }
  }, [getValues]);

  useEffect(() => {
    const interval = setInterval(saveDraft, 15000);
    return () => clearInterval(interval);
  }, [saveDraft]);

  // Step validation fields
  const stepFields: Record<number, (keyof CourseFormData)[]> = {
    1: ['title', 'shortDescription', 'categoryId', 'level', 'language'],
    2: ['description', 'requirements', 'whatYouWillLearn'],
    3: ['price', 'currency'],
    4: [],
    5: [],
  };

  const goNext = async () => {
    const fields = stepFields[step] ?? [];
    const valid = fields.length === 0 || await trigger(fields);
    if (valid) {
      saveDraft();
      setStep((s) => Math.min(s + 1, 5));
    }
  };

  const goBack = () => setStep((s) => Math.max(s - 1, 1));

  const onSubmit = async (data: CourseFormData) => {
    setSubmitting(true);
    try {
      const payload = {
        title: data.title,
        shortDescription: data.shortDescription,
        description: data.description,
        categoryId: data.categoryId,
        level: data.level,
        language: data.language,
        requirements: data.requirements.map((r) => r.value).filter(Boolean),
        whatYouWillLearn: data.whatYouWillLearn.map((w) => w.value).filter(Boolean),
        tags: data.tags ? data.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
        price: data.price,
        discountPrice: data.discountPrice || null,
        currency: data.currency,
        thumbnail: data.thumbnail || null,
      };

      await api.post('/courses', payload);
      localStorage.removeItem(DRAFT_KEY);
      toast.success('Course created successfully!');
      router.push('/dashboard/instructor/courses');
    } catch {
      toast.error('Failed to create course. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleThumbnailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setValue('thumbnail', result);
      setThumbnailPreview(result);
    };
    reader.readAsDataURL(file);
  };

  if (!user || (user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN')) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div>
        <button
          onClick={() => router.push('/dashboard/instructor/courses')}
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-surface-500 hover:text-surface-700 dark:hover:text-surface-300"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Courses
        </button>
        <h1 className="text-2xl font-bold text-surface-900 dark:text-white">Create New Course</h1>
      </div>

      {/* Stepper */}
      <div className="flex items-center justify-between">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          const isCompleted = step > s.id;
          const isActive = step === s.id;
          return (
            <div key={s.id} className="flex items-center">
              <button
                onClick={() => s.id < step && setStep(s.id)}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition ${
                  isActive
                    ? 'bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-400'
                    : isCompleted
                      ? 'text-secondary-600 dark:text-secondary-400'
                      : 'text-surface-400'
                }`}
              >
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${
                    isActive
                      ? 'bg-primary-600 text-white'
                      : isCompleted
                        ? 'bg-secondary-500 text-white'
                        : 'bg-surface-200 text-surface-500 dark:bg-surface-700'
                  }`}
                >
                  {isCompleted ? <Check className="h-3.5 w-3.5" /> : s.id}
                </div>
                <span className="hidden sm:inline">{s.label}</span>
              </button>
              {i < STEPS.length - 1 && (
                <div
                  className={`mx-1 h-px w-6 sm:w-10 ${
                    isCompleted ? 'bg-secondary-400' : 'bg-surface-200 dark:bg-surface-700'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Form Card */}
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="rounded-xl border border-surface-200 bg-white p-6 shadow-sm dark:border-surface-700 dark:bg-surface-800 sm:p-8">
          {/* Step 1: Basic Info */}
          {step === 1 && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-surface-900 dark:text-white">Basic Information</h2>

              <Input
                label="Course Title"
                placeholder="e.g., Complete React Developer Course"
                error={errors.title?.message}
                {...register('title')}
              />

              <div>
                <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
                  Short Description
                </label>
                <textarea
                  rows={3}
                  placeholder="A brief overview of your course (20-300 characters)..."
                  className="block w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-sm text-surface-900 shadow-sm transition placeholder:text-surface-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20 dark:border-surface-600 dark:bg-surface-800 dark:text-white"
                  {...register('shortDescription')}
                />
                {errors.shortDescription && (
                  <p className="mt-1.5 text-xs text-red-500">{errors.shortDescription.message}</p>
                )}
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
                    Category
                  </label>
                  <select
                    className="block w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-sm text-surface-900 shadow-sm dark:border-surface-600 dark:bg-surface-800 dark:text-white"
                    {...register('categoryId')}
                  >
                    <option value="">Select category...</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                  {errors.categoryId && (
                    <p className="mt-1.5 text-xs text-red-500">{errors.categoryId.message}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
                    Level
                  </label>
                  <select
                    className="block w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-sm text-surface-900 shadow-sm dark:border-surface-600 dark:bg-surface-800 dark:text-white"
                    {...register('level')}
                  >
                    {LEVELS.map((l) => (
                      <option key={l.value} value={l.value}>{l.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
                  Language
                </label>
                <select
                  className="block w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-sm text-surface-900 shadow-sm dark:border-surface-600 dark:bg-surface-800 dark:text-white"
                  {...register('language')}
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>{lang}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Step 2: Details */}
          {step === 2 && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-surface-900 dark:text-white">Course Details</h2>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
                  Full Description
                </label>
                <textarea
                  rows={6}
                  placeholder="Provide a detailed description of your course..."
                  className="block w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-sm text-surface-900 shadow-sm transition placeholder:text-surface-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20 dark:border-surface-600 dark:bg-surface-800 dark:text-white"
                  {...register('description')}
                />
                {errors.description && (
                  <p className="mt-1.5 text-xs text-red-500">{errors.description.message}</p>
                )}
              </div>

              {/* Requirements */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
                  Requirements
                </label>
                <div className="space-y-2">
                  {reqFields.map((field, idx) => (
                    <div key={field.id} className="flex items-center gap-2">
                      <input
                        className="flex-1 rounded-lg border border-surface-300 bg-white px-3.5 py-2 text-sm text-surface-900 dark:border-surface-600 dark:bg-surface-800 dark:text-white"
                        placeholder={`Requirement ${idx + 1}`}
                        {...register(`requirements.${idx}.value`)}
                      />
                      {reqFields.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeReq(idx)}
                          className="rounded-lg p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {errors.requirements && (
                  <p className="mt-1 text-xs text-red-500">{errors.requirements.message ?? errors.requirements.root?.message}</p>
                )}
                <button
                  type="button"
                  onClick={() => appendReq({ value: '' })}
                  className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:text-primary-700 dark:text-primary-400"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Requirement
                </button>
              </div>

              {/* What You'll Learn */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
                  What Students Will Learn
                </label>
                <div className="space-y-2">
                  {learnFields.map((field, idx) => (
                    <div key={field.id} className="flex items-center gap-2">
                      <input
                        className="flex-1 rounded-lg border border-surface-300 bg-white px-3.5 py-2 text-sm text-surface-900 dark:border-surface-600 dark:bg-surface-800 dark:text-white"
                        placeholder={`Learning outcome ${idx + 1}`}
                        {...register(`whatYouWillLearn.${idx}.value`)}
                      />
                      {learnFields.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLearn(idx)}
                          className="rounded-lg p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {errors.whatYouWillLearn && (
                  <p className="mt-1 text-xs text-red-500">{errors.whatYouWillLearn.message ?? errors.whatYouWillLearn.root?.message}</p>
                )}
                <button
                  type="button"
                  onClick={() => appendLearn({ value: '' })}
                  className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:text-primary-700 dark:text-primary-400"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Learning Outcome
                </button>
              </div>

              {/* Tags */}
              <Input
                label="Tags (comma-separated)"
                placeholder="react, javascript, web development"
                helperText="Separate tags with commas"
                {...register('tags')}
              />
            </div>
          )}

          {/* Step 3: Pricing */}
          {step === 3 && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-surface-900 dark:text-white">Pricing</h2>

              <div className="grid gap-5 sm:grid-cols-2">
                <Input
                  label="Price"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="29.99"
                  error={errors.price?.message}
                  leftIcon={<DollarSign className="h-4 w-4" />}
                  {...register('price')}
                />
                <Input
                  label="Discount Price (optional)"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="19.99"
                  error={errors.discountPrice?.message}
                  leftIcon={<DollarSign className="h-4 w-4" />}
                  {...register('discountPrice')}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
                  Currency
                </label>
                <select
                  className="block w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-sm text-surface-900 shadow-sm dark:border-surface-600 dark:bg-surface-800 dark:text-white"
                  {...register('currency')}
                >
                  <option value="USD">USD - US Dollar</option>
                  <option value="EUR">EUR - Euro</option>
                  <option value="GBP">GBP - British Pound</option>
                  <option value="VND">VND - Vietnamese Dong</option>
                </select>
              </div>

              <div className="rounded-lg bg-surface-50 p-4 dark:bg-surface-700/50">
                <h3 className="text-sm font-medium text-surface-900 dark:text-white">Pricing Tips</h3>
                <ul className="mt-2 space-y-1 text-xs text-surface-500">
                  <li>• Set price to 0 for a free course</li>
                  <li>• Discount price must be lower than the regular price</li>
                  <li>• Consider your target audience when setting prices</li>
                </ul>
              </div>
            </div>
          )}

          {/* Step 4: Thumbnail */}
          {step === 4 && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-surface-900 dark:text-white">Course Thumbnail</h2>

              <div className="flex flex-col items-center gap-6">
                {thumbnailPreview ? (
                  <div className="relative w-full max-w-md overflow-hidden rounded-lg">
                    <img
                      src={thumbnailPreview}
                      alt="Thumbnail preview"
                      className="aspect-video w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => { setThumbnailPreview(null); setValue('thumbnail', ''); }}
                      className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <label className="flex aspect-video w-full max-w-md cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-surface-300 bg-surface-50 transition hover:border-primary-400 hover:bg-primary-50/50 dark:border-surface-600 dark:bg-surface-700/50 dark:hover:border-primary-500">
                    <Upload className="h-10 w-10 text-surface-400" />
                    <p className="mt-3 text-sm font-medium text-surface-600 dark:text-surface-400">
                      Click to upload thumbnail
                    </p>
                    <p className="mt-1 text-xs text-surface-400">
                      Recommended: 1280x720px (16:9)
                    </p>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleThumbnailChange}
                    />
                  </label>
                )}
              </div>
            </div>
          )}

          {/* Step 5: Review */}
          {step === 5 && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-surface-900 dark:text-white">Review & Submit</h2>

              <div className="space-y-4">
                <div className="rounded-lg border border-surface-200 p-4 dark:border-surface-700">
                  <h3 className="text-sm font-medium text-surface-500">Basic Info</h3>
                  <div className="mt-2 space-y-1 text-sm text-surface-900 dark:text-white">
                    <p><strong>Title:</strong> {watchAll.title || '—'}</p>
                    <p><strong>Category:</strong> {categories.find((c) => c.id === watchAll.categoryId)?.name || '—'}</p>
                    <p><strong>Level:</strong> {watchAll.level}</p>
                    <p><strong>Language:</strong> {watchAll.language}</p>
                  </div>
                </div>

                <div className="rounded-lg border border-surface-200 p-4 dark:border-surface-700">
                  <h3 className="text-sm font-medium text-surface-500">Description</h3>
                  <p className="mt-2 text-sm text-surface-700 dark:text-surface-300 line-clamp-3">
                    {watchAll.description || '—'}
                  </p>
                </div>

                <div className="rounded-lg border border-surface-200 p-4 dark:border-surface-700">
                  <h3 className="text-sm font-medium text-surface-500">Requirements</h3>
                  <ul className="mt-2 list-inside list-disc text-sm text-surface-700 dark:text-surface-300">
                    {watchAll.requirements?.filter((r) => r.value).map((r, i) => (
                      <li key={i}>{r.value}</li>
                    )) ?? <li>—</li>}
                  </ul>
                </div>

                <div className="rounded-lg border border-surface-200 p-4 dark:border-surface-700">
                  <h3 className="text-sm font-medium text-surface-500">Learning Outcomes</h3>
                  <ul className="mt-2 list-inside list-disc text-sm text-surface-700 dark:text-surface-300">
                    {watchAll.whatYouWillLearn?.filter((w) => w.value).map((w, i) => (
                      <li key={i}>{w.value}</li>
                    )) ?? <li>—</li>}
                  </ul>
                </div>

                <div className="rounded-lg border border-surface-200 p-4 dark:border-surface-700">
                  <h3 className="text-sm font-medium text-surface-500">Pricing</h3>
                  <div className="mt-2 flex items-center gap-3 text-sm text-surface-900 dark:text-white">
                    <span className="text-lg font-bold">${watchAll.price ?? 0}</span>
                    {watchAll.discountPrice != null && Number(watchAll.discountPrice) > 0 && (
                      <Badge variant="success" size="sm">
                        Discount: ${watchAll.discountPrice}
                      </Badge>
                    )}
                    <span className="text-surface-500">{watchAll.currency}</span>
                  </div>
                </div>

                {thumbnailPreview && (
                  <div className="rounded-lg border border-surface-200 p-4 dark:border-surface-700">
                    <h3 className="text-sm font-medium text-surface-500">Thumbnail</h3>
                    <img
                      src={thumbnailPreview}
                      alt="Thumbnail"
                      className="mt-2 aspect-video w-48 rounded-lg object-cover"
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Navigation */}
        <div className="flex items-center justify-between pt-4">
          <div>
            {step > 1 && (
              <Button type="button" variant="outline" leftIcon={<ArrowLeft className="h-4 w-4" />} onClick={goBack}>
                Previous
              </Button>
            )}
          </div>
          <div className="flex gap-3">
            <Button
              type="button"
              variant="ghost"
              leftIcon={<Save className="h-4 w-4" />}
              onClick={saveDraft}
            >
              Save Draft
            </Button>
            {step < 5 ? (
              <Button type="button" rightIcon={<ArrowRight className="h-4 w-4" />} onClick={goNext}>
                Next
              </Button>
            ) : (
              <Button type="submit" isLoading={submitting} leftIcon={<Check className="h-4 w-4" />}>
                Create Course
              </Button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
