'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  Save,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  GripVertical,
  Video,
  FileText,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Pencil,
  X,
  Check,
  BookOpen,
  DollarSign,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Badge from '@/components/ui/Badge';
import Modal from '@/components/ui/Modal';
import { Tabs, TabList, Tab, TabPanel } from '@/components/ui/Tabs';
import Skeleton from '@/components/ui/Skeleton';
import toast from 'react-hot-toast';
import type { Course, SectionWithLessons, Lesson, LessonType } from '@/types';

/* ─── Schema ────────────────────────────────────────────────────────────────── */

const courseEditSchema = z.object({
  title: z.string().min(5).max(120),
  shortDescription: z.string().min(20).max(300),
  description: z.string().min(50),
  categoryId: z.string().min(1),
  level: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL_LEVELS']),
  language: z.string().min(1),
  requirements: z.array(z.object({ value: z.string().min(1) })).min(1),
  whatYouWillLearn: z.array(z.object({ value: z.string().min(1) })).min(1),
  price: z.coerce.number().min(0),
  discountPrice: z.coerce.number().min(0).optional().nullable(),
  currency: z.string().default('USD'),
});

type CourseEditData = z.infer<typeof courseEditSchema>;

const LEVELS = [
  { value: 'BEGINNER', label: 'Beginner' },
  { value: 'INTERMEDIATE', label: 'Intermediate' },
  { value: 'ADVANCED', label: 'Advanced' },
  { value: 'ALL_LEVELS', label: 'All Levels' },
];

/* ─── Section / Lesson Editor Sub-Components ────────────────────────────────── */

interface SectionEditorProps {
  section: SectionWithLessons;
  index: number;
  onUpdate: (data: Partial<SectionWithLessons>) => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  isFirst: boolean;
  isLast: boolean;
  courseId: string;
  onLessonsChange: () => void;
}

function SectionEditor({
  section,
  index,
  onUpdate,
  onDelete,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
  courseId,
  onLessonsChange,
}: SectionEditorProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(section.title);
  const router = useRouter();

  const saveTitle = async () => {
    try {
      await api.patch(`/lessons/sections/${section.id}`, { title });
      onUpdate({ ...section, title });
      setEditing(false);
      toast.success('Section updated');
    } catch {
      toast.error('Failed to update section');
    }
  };

  const deleteLesson = async (lessonId: string) => {
    try {
      await api.delete(`/lessons/${lessonId}`);
      toast.success('Lesson deleted');
      onLessonsChange();
    } catch {
      toast.error('Failed to delete lesson');
    }
  };

  const lessonTypeIcon: Record<string, React.ReactNode> = {
    VIDEO: <Video className="h-4 w-4 text-blue-500" />,
    TEXT: <FileText className="h-4 w-4 text-green-500" />,
    QUIZ: <HelpCircle className="h-4 w-4 text-purple-500" />,
  };

  return (
    <div className="rounded-lg border border-surface-200 bg-white dark:border-surface-700 dark:bg-surface-800">
      {/* Section Header */}
      <div className="flex items-center gap-2 border-b border-surface-200 px-4 py-3 dark:border-surface-700">
        <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-surface-400" />
        <span className="text-xs font-medium text-surface-400">Section {index + 1}</span>

        {editing ? (
          <div className="flex flex-1 items-center gap-2">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="flex-1 rounded border border-primary-300 px-2 py-1 text-sm dark:border-primary-500/50 dark:bg-surface-700 dark:text-white"
              autoFocus
            />
            <button onClick={saveTitle} className="text-secondary-500 hover:text-secondary-600">
              <Check className="h-4 w-4" />
            </button>
            <button onClick={() => { setEditing(false); setTitle(section.title); }} className="text-surface-400">
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <span
            className="flex-1 cursor-pointer text-sm font-semibold text-surface-900 dark:text-white"
            onClick={() => setEditing(true)}
          >
            {section.title}
          </span>
        )}

        <div className="flex items-center gap-1">
          <button onClick={onMoveUp} disabled={isFirst} className="rounded p-1 text-surface-400 hover:bg-surface-100 disabled:opacity-30 dark:hover:bg-surface-700">
            <ChevronUp className="h-4 w-4" />
          </button>
          <button onClick={onMoveDown} disabled={isLast} className="rounded p-1 text-surface-400 hover:bg-surface-100 disabled:opacity-30 dark:hover:bg-surface-700">
            <ChevronDown className="h-4 w-4" />
          </button>
          <button onClick={() => setEditing(true)} className="rounded p-1 text-surface-400 hover:bg-surface-100 dark:hover:bg-surface-700">
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button onClick={onDelete} className="rounded p-1 text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => setCollapsed(!collapsed)} className="rounded p-1 text-surface-400 hover:bg-surface-100 dark:hover:bg-surface-700">
            {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Lessons */}
      {!collapsed && (
        <div className="p-3">
          {section.lessons.length > 0 ? (
            <ul className="space-y-2">
              {section.lessons
                .sort((a, b) => a.order - b.order)
                .map((lesson) => (
                  <li
                    key={lesson.id}
                    className="flex items-center gap-3 rounded-md border border-surface-100 px-3 py-2 transition hover:bg-surface-50 dark:border-surface-700 dark:hover:bg-surface-700/30"
                  >
                    <GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab text-surface-300" />
                    {lessonTypeIcon[lesson.type] ?? <FileText className="h-4 w-4 text-surface-400" />}
                    <span className="flex-1 text-sm text-surface-700 dark:text-surface-300">
                      {lesson.title}
                    </span>
                    {lesson.isPreview && <Badge variant="info" size="sm">Preview</Badge>}
                    <Badge variant="default" size="sm">{lesson.type}</Badge>
                    <button
                      onClick={() => deleteLesson(lesson.id)}
                      className="rounded p-1 text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="py-4 text-center text-xs text-surface-400">No lessons in this section</p>
          )}

          <button
            onClick={() => router.push(`/dashboard/instructor/courses/${courseId}/lessons/new?sectionId=${section.id}`)}
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary-600 hover:text-primary-700 dark:text-primary-400"
          >
            <Plus className="h-3.5 w-3.5" /> Add Lesson
          </button>
        </div>
      )}
    </div>
  );
}

/* ─── Main Component ────────────────────────────────────────────────────────── */

export default function EditCoursePage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuthStore();
  const courseId = params.courseId as string;

  const [course, setCourse] = useState<Course | null>(null);
  const [sections, setSections] = useState<SectionWithLessons[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [newSectionModal, setNewSectionModal] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState('');

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isDirty },
  } = useForm<CourseEditData>({
    resolver: zodResolver(courseEditSchema),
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

  useEffect(() => {
    if (user && user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN') {
      router.replace('/dashboard');
    }
  }, [user, router]);

  const fetchCourse = useCallback(async () => {
    try {
      const [courseRes, catsRes] = await Promise.all([
        api.get(`/courses/${courseId}`),
        api.get('/categories'),
      ]);

      const c = courseRes.data.data ?? courseRes.data;
      setCourse(c);
      setSections(c.sections ?? []);
      setCategories((catsRes.data.data ?? catsRes.data ?? []).map((cat: { id: string; name: string }) => ({ id: cat.id, name: cat.name })));

      reset({
        title: c.title,
        shortDescription: c.shortDescription,
        description: c.description,
        categoryId: c.categoryId,
        level: c.level,
        language: c.language,
        requirements: (c.requirements ?? []).map((r: string) => ({ value: r })),
        whatYouWillLearn: (c.whatYouWillLearn ?? []).map((w: string) => ({ value: w })),
        price: c.price,
        discountPrice: c.discountPrice,
        currency: c.currency,
      });
    } catch {
      toast.error('Failed to load course');
    } finally {
      setLoading(false);
    }
  }, [courseId, reset]);

  useEffect(() => { fetchCourse(); }, [fetchCourse]);

  const onSave = async (data: CourseEditData) => {
    setSaving(true);
    try {
      await api.patch(`/courses/${courseId}`, {
        ...data,
        requirements: data.requirements.map((r) => r.value).filter(Boolean),
        whatYouWillLearn: data.whatYouWillLearn.map((w) => w.value).filter(Boolean),
        discountPrice: data.discountPrice || null,
      });
      toast.success('Course updated');
    } catch {
      toast.error('Failed to update course');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async () => {
    if (!course) return;
    setPublishing(true);
    const newStatus = course.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    try {
      await api.patch(`/courses/${courseId}/status`, { status: newStatus });
      setCourse({ ...course, status: newStatus });
      toast.success(newStatus === 'PUBLISHED' ? 'Course published!' : 'Course unpublished');
    } catch {
      toast.error('Failed to update status');
    } finally {
      setPublishing(false);
    }
  };

  const addSection = async () => {
    if (!newSectionTitle.trim()) return;
    try {
      const { data } = await api.post('/lessons/sections', {
        title: newSectionTitle,
        courseId,
        order: sections.length + 1,
      });
      const newSec = data.data ?? data;
      setSections((prev) => [...prev, { ...newSec, lessons: [] }]);
      setNewSectionTitle('');
      setNewSectionModal(false);
      toast.success('Section added');
    } catch {
      toast.error('Failed to add section');
    }
  };

  const deleteSection = async (sectionId: string) => {
    try {
      await api.delete(`/lessons/sections/${sectionId}`);
      setSections((prev) => prev.filter((s) => s.id !== sectionId));
      toast.success('Section deleted');
    } catch {
      toast.error('Failed to delete section');
    }
  };

  const moveSection = (idx: number, direction: 'up' | 'down') => {
    const newSections = [...sections];
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    [newSections[idx], newSections[targetIdx]] = [newSections[targetIdx], newSections[idx]];
    setSections(newSections);
    // Persist order
    Promise.all(
      newSections.map((s, i) => api.patch(`/lessons/sections/${s.id}`, { order: i + 1 })),
    ).catch(() => toast.error('Failed to reorder'));
  };

  if (!user || (user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN')) return null;

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <Skeleton variant="text" height="2rem" width="50%" />
        <Skeleton variant="rounded" height="20rem" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <button
            onClick={() => router.push('/dashboard/instructor/courses')}
            className="mb-2 inline-flex items-center gap-1.5 text-sm text-surface-500 hover:text-surface-700 dark:hover:text-surface-300"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Courses
          </button>
          <h1 className="text-2xl font-bold text-surface-900 dark:text-white">Edit Course</h1>
        </div>
        <div className="flex gap-3">
          <Button
            variant={course?.status === 'PUBLISHED' ? 'outline' : 'secondary'}
            isLoading={publishing}
            leftIcon={course?.status === 'PUBLISHED' ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            onClick={handleTogglePublish}
          >
            {course?.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
          </Button>
          <Badge
            variant={course?.status === 'PUBLISHED' ? 'success' : 'warning'}
            size="lg"
            dot
          >
            {course?.status}
          </Badge>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultTab="details">
        <TabList>
          <Tab id="details" icon={<BookOpen className="h-4 w-4" />}>Course Details</Tab>
          <Tab id="curriculum" icon={<FileText className="h-4 w-4" />}>Curriculum</Tab>
          <Tab id="pricing" icon={<DollarSign className="h-4 w-4" />}>Pricing</Tab>
        </TabList>

        {/* Details Tab */}
        <TabPanel id="details">
          <form onSubmit={handleSubmit(onSave)} className="space-y-5">
            <Input label="Title" error={errors.title?.message} {...register('title')} />

            <div>
              <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
                Short Description
              </label>
              <textarea
                rows={3}
                className="block w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-sm text-surface-900 dark:border-surface-600 dark:bg-surface-800 dark:text-white"
                {...register('shortDescription')}
              />
              {errors.shortDescription && (
                <p className="mt-1.5 text-xs text-red-500">{errors.shortDescription.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
                Full Description
              </label>
              <textarea
                rows={6}
                className="block w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-sm text-surface-900 dark:border-surface-600 dark:bg-surface-800 dark:text-white"
                {...register('description')}
              />
              {errors.description && (
                <p className="mt-1.5 text-xs text-red-500">{errors.description.message}</p>
              )}
            </div>

            <div className="grid gap-5 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">Category</label>
                <select className="block w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-sm dark:border-surface-600 dark:bg-surface-800 dark:text-white" {...register('categoryId')}>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">Level</label>
                <select className="block w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-sm dark:border-surface-600 dark:bg-surface-800 dark:text-white" {...register('level')}>
                  {LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                </select>
              </div>
              <Input label="Language" {...register('language')} />
            </div>

            {/* Requirements */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">Requirements</label>
              <div className="space-y-2">
                {reqFields.map((field, idx) => (
                  <div key={field.id} className="flex items-center gap-2">
                    <input className="flex-1 rounded-lg border border-surface-300 bg-white px-3.5 py-2 text-sm dark:border-surface-600 dark:bg-surface-800 dark:text-white" {...register(`requirements.${idx}.value`)} />
                    {reqFields.length > 1 && (
                      <button type="button" onClick={() => removeReq(idx)} className="rounded p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"><X className="h-4 w-4" /></button>
                    )}
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => appendReq({ value: '' })} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary-600 dark:text-primary-400">
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>

            {/* What You Will Learn */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">What Students Will Learn</label>
              <div className="space-y-2">
                {learnFields.map((field, idx) => (
                  <div key={field.id} className="flex items-center gap-2">
                    <input className="flex-1 rounded-lg border border-surface-300 bg-white px-3.5 py-2 text-sm dark:border-surface-600 dark:bg-surface-800 dark:text-white" {...register(`whatYouWillLearn.${idx}.value`)} />
                    {learnFields.length > 1 && (
                      <button type="button" onClick={() => removeLearn(idx)} className="rounded p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"><X className="h-4 w-4" /></button>
                    )}
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => appendLearn({ value: '' })} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary-600 dark:text-primary-400">
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>

            <div className="flex justify-end">
              <Button type="submit" isLoading={saving} leftIcon={<Save className="h-4 w-4" />} disabled={!isDirty}>
                Save Changes
              </Button>
            </div>
          </form>
        </TabPanel>

        {/* Curriculum Tab */}
        <TabPanel id="curriculum">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-surface-900 dark:text-white">Course Curriculum</h2>
              <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setNewSectionModal(true)}>
                Add Section
              </Button>
            </div>

            {sections.length > 0 ? (
              <div className="space-y-3">
                {sections
                  .sort((a, b) => a.order - b.order)
                  .map((section, idx) => (
                    <SectionEditor
                      key={section.id}
                      section={section}
                      index={idx}
                      courseId={courseId}
                      isFirst={idx === 0}
                      isLast={idx === sections.length - 1}
                      onUpdate={(data) =>
                        setSections((prev) => prev.map((s) => (s.id === section.id ? { ...s, ...data } : s)))
                      }
                      onDelete={() => deleteSection(section.id)}
                      onMoveUp={() => moveSection(idx, 'up')}
                      onMoveDown={() => moveSection(idx, 'down')}
                      onLessonsChange={fetchCourse}
                    />
                  ))}
              </div>
            ) : (
              <div className="py-12 text-center">
                <BookOpen className="mx-auto h-10 w-10 text-surface-300 dark:text-surface-600" />
                <p className="mt-3 text-sm text-surface-500">No sections yet. Add your first section to get started.</p>
              </div>
            )}
          </div>

          {/* New Section Modal */}
          <Modal isOpen={newSectionModal} onClose={() => setNewSectionModal(false)} title="Add Section" size="sm">
            <Input
              label="Section Title"
              placeholder="e.g., Introduction"
              value={newSectionTitle}
              onChange={(e) => setNewSectionTitle(e.target.value)}
            />
            <div className="mt-6 flex justify-end gap-3">
              <Button variant="outline" onClick={() => setNewSectionModal(false)}>Cancel</Button>
              <Button onClick={addSection} disabled={!newSectionTitle.trim()}>Add Section</Button>
            </div>
          </Modal>
        </TabPanel>

        {/* Pricing Tab */}
        <TabPanel id="pricing">
          <form onSubmit={handleSubmit(onSave)} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Input
                label="Price"
                type="number"
                step="0.01"
                min="0"
                error={errors.price?.message}
                leftIcon={<DollarSign className="h-4 w-4" />}
                {...register('price')}
              />
              <Input
                label="Discount Price"
                type="number"
                step="0.01"
                min="0"
                error={errors.discountPrice?.message}
                leftIcon={<DollarSign className="h-4 w-4" />}
                {...register('discountPrice')}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">Currency</label>
              <select className="block w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-sm dark:border-surface-600 dark:bg-surface-800 dark:text-white" {...register('currency')}>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="VND">VND</option>
              </select>
            </div>
            <div className="flex justify-end">
              <Button type="submit" isLoading={saving} leftIcon={<Save className="h-4 w-4" />} disabled={!isDirty}>
                Save Changes
              </Button>
            </div>
          </form>
        </TabPanel>
      </Tabs>
    </div>
  );
}
