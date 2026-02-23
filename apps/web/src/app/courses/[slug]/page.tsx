'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import {
  Star,
  Users,
  Clock,
  BookOpen,
  Award,
  Globe,
  Play,
  ShoppingCart,
  Share2,
  CheckCircle,
  BarChart3,
  X,
  ExternalLink,
  Copy,
  Check,
} from 'lucide-react';
import { clsx } from 'clsx';
import toast from 'react-hot-toast';

import RatingStars from '@/components/courses/RatingStars';
import CourseCurriculum from '@/components/courses/CourseCurriculum';
import ReviewList from '@/components/courses/ReviewList';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import { useCartStore } from '@/stores/cart.store';
import type { CourseDetail, SectionWithLessons } from '@/types';

type Tab = 'overview' | 'curriculum' | 'reviews' | 'instructor';

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h} hours`;
}

export default function CourseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const { user, isAuthenticated } = useAuthStore();
  const { addToCart, isInCart } = useCartStore();

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [previewVideo, setPreviewVideo] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const fetchCourse = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const { data } = await api.get(`/courses/${slug}`);
      setCourse(data.data || data);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 404) {
        setError('Course not found');
      } else {
        setError('Failed to load course. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    if (slug) fetchCourse();
  }, [slug, fetchCourse]);

  const handleAddToCart = () => {
    if (!course) return;
    addToCart({
      courseId: course.id,
      title: course.title,
      slug: course.slug,
      thumbnail: course.thumbnail,
      price: course.price,
      discountPrice: course.discountPrice,
      instructorName: course.instructor?.name || '',
    });
    toast.success('Added to cart!');
  };

  const handleEnroll = () => {
    if (!isAuthenticated) {
      router.push(`/login?callbackUrl=/courses/${slug}/checkout`);
      return;
    }
    router.push(`/courses/${slug}/checkout`);
  };

  const handleShare = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (navigator.share) {
      try {
        await navigator.share({ title: course?.title, url });
      } catch {
        // user cancelled
      }
    } else {
      setShareOpen(!shareOpen);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    toast.success('Link copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePreviewClick = (lesson: SectionWithLessons['lessons'][0]) => {
    if (lesson.youtubeVideoId) {
      setPreviewVideo(`https://www.youtube.com/embed/${lesson.youtubeVideoId}?autoplay=1`);
    } else if (lesson.videoUrl) {
      setPreviewVideo(lesson.videoUrl);
    }
  };

  // Loading state
  if (loading) {
    return <CourseDetailSkeleton />;
  }

  // Error state
  if (error || !course) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center px-4 py-20 text-center">
        <div className="rounded-full bg-red-100 p-4 dark:bg-red-900/20">
          <X className="h-8 w-8 text-red-500" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-surface-900 dark:text-white">
          {error || 'Course not found'}
        </h1>
        <p className="mt-2 text-surface-500 dark:text-surface-400">
          The course you&apos;re looking for might have been removed or doesn&apos;t exist.
        </p>
        <Link href="/courses" className="btn-primary mt-6">
          Browse Courses
        </Link>
      </div>
    );
  }

  const currentPrice = course.discountPrice ?? course.price;
  const hasDiscount =
    course.discountPrice !== null &&
    course.discountPrice !== undefined &&
    course.discountPrice < course.price;
  const isFree = currentPrice === 0;
  const inCart = isInCart(course.id);

  const tabs: { key: Tab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'curriculum', label: 'Curriculum' },
    { key: 'reviews', label: 'Reviews' },
    { key: 'instructor', label: 'Instructor' },
  ];

  return (
    <>
      {/* Preview Video Modal */}
      {previewVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70" onClick={() => setPreviewVideo(null)} />
          <div className="relative aspect-video w-full max-w-4xl overflow-hidden rounded-xl bg-black">
            <button
              onClick={() => setPreviewVideo(null)}
              className="absolute right-3 top-3 z-10 rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80"
            >
              <X className="h-5 w-5" />
            </button>
            <iframe
              src={previewVideo}
              className="h-full w-full"
              allow="autoplay; fullscreen"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="bg-surface-900 dark:bg-surface-950">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-3">
            {/* Course Info */}
            <div className="lg:col-span-2">
              {/* Breadcrumb */}
              <nav className="mb-4 flex items-center gap-2 text-sm text-surface-400">
                <Link href="/courses" className="hover:text-white">
                  Courses
                </Link>
                <span>/</span>
                {course.category && (
                  <>
                    <Link
                      href={`/courses?category=${course.category.id}`}
                      className="hover:text-white"
                    >
                      {course.category.name}
                    </Link>
                    <span>/</span>
                  </>
                )}
                <span className="text-surface-300">{course.title}</span>
              </nav>

              <h1 className="text-2xl font-bold text-white sm:text-3xl lg:text-4xl">
                {course.title}
              </h1>
              <p className="mt-3 text-lg text-surface-300">{course.shortDescription}</p>

              {/* Meta */}
              <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
                <div className="flex items-center gap-1">
                  <span className="font-bold text-amber-400">
                    {(course.averageRating || 0).toFixed(1)}
                  </span>
                  <RatingStars rating={course.averageRating || 0} size="sm" />
                  <span className="text-surface-400">
                    ({(course.totalStudents || 0).toLocaleString()} students)
                  </span>
                </div>
                <span className="flex items-center gap-1 text-surface-400">
                  <Clock className="h-4 w-4" />
                  {formatDuration(course.totalDuration || 0)}
                </span>
                <span className="flex items-center gap-1 text-surface-400">
                  <BookOpen className="h-4 w-4" />
                  {course.totalLessons || 0} lessons
                </span>
                <span className="flex items-center gap-1 text-surface-400">
                  <BarChart3 className="h-4 w-4" />
                  {course.level?.replace('_', ' ') || 'All Levels'}
                </span>
                <span className="flex items-center gap-1 text-surface-400">
                  <Globe className="h-4 w-4" />
                  {course.language === 'en' ? 'English' : course.language}
                </span>
              </div>

              {/* Instructor */}
              {course.instructor && (
                <div className="mt-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-600 text-sm font-bold text-white">
                    {course.instructor.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-xs text-surface-400">Created by</p>
                    <p className="font-medium text-primary-400">{course.instructor.name}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Thumbnail / Preview */}
            <div className="lg:col-span-1">
              <div className="relative aspect-video overflow-hidden rounded-xl bg-surface-800">
                {course.thumbnail ? (
                  <Image
                    src={course.thumbnail}
                    alt={course.title}
                    fill
                    className="object-cover"
                    sizes="(max-width: 1024px) 100vw, 33vw"
                    priority
                  />
                ) : (
                  <div className="flex h-full items-center justify-center bg-gradient-to-br from-primary-500 to-primary-700">
                    <BookOpen className="h-16 w-16 text-white/40" />
                  </div>
                )}
                {/* Play button overlay if there's a preview */}
                {course.sections?.[0]?.lessons?.some((l) => l.isPreview) && (
                  <button
                    onClick={() => {
                      const previewLesson = course.sections
                        .flatMap((s) => s.lessons)
                        .find((l) => l.isPreview);
                      if (previewLesson) handlePreviewClick(previewLesson);
                    }}
                    className="absolute inset-0 flex items-center justify-center bg-black/30 transition-colors hover:bg-black/40"
                  >
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/90 shadow-lg">
                      <Play className="h-7 w-7 text-surface-900 ml-1" />
                    </div>
                    <span className="absolute bottom-4 text-sm font-medium text-white">
                      Preview this course
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Content */}
          <div className="lg:col-span-2">
            {/* Tabs */}
            <div className="mb-8 border-b border-surface-200 dark:border-surface-700">
              <nav className="-mb-px flex gap-6 overflow-x-auto">
                {tabs.map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={clsx(
                      'whitespace-nowrap border-b-2 pb-3 pt-1 text-sm font-medium transition-colors',
                      activeTab === tab.key
                        ? 'border-primary-600 text-primary-600 dark:border-primary-400 dark:text-primary-400'
                        : 'border-transparent text-surface-500 hover:border-surface-300 hover:text-surface-700 dark:text-surface-400 dark:hover:text-surface-200',
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </nav>
            </div>

            {/* Tab Content */}
            {activeTab === 'overview' && <OverviewTab course={course} />}
            {activeTab === 'curriculum' && (
              <CourseCurriculum
                sections={course.sections || []}
                isEnrolled={course.isEnrolled}
                onPreviewClick={handlePreviewClick}
              />
            )}
            {activeTab === 'reviews' && (
              <ReviewList
                courseId={course.id}
                averageRating={course.averageRating || 0}
                totalReviews={course.enrollmentCount}
              />
            )}
            {activeTab === 'instructor' && <InstructorTab course={course} />}
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 rounded-xl border border-surface-200 bg-white p-6 shadow-card dark:border-surface-700 dark:bg-surface-800">
              {/* Price */}
              <div className="mb-4">
                {isFree ? (
                  <span className="text-3xl font-bold text-secondary-600 dark:text-secondary-400">
                    Free
                  </span>
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="text-3xl font-bold text-surface-900 dark:text-white">
                      ${currentPrice.toFixed(2)}
                    </span>
                    {hasDiscount && (
                      <>
                        <span className="text-lg text-surface-400 line-through">
                          ${course.price.toFixed(2)}
                        </span>
                        <span className="rounded-md bg-accent-100 px-2 py-0.5 text-sm font-bold text-accent-700 dark:bg-accent-900/30 dark:text-accent-400">
                          {Math.round(
                            ((course.price - currentPrice) / course.price) * 100,
                          )}
                          % off
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* CTA Buttons */}
              <div className="space-y-3">
                {course.isEnrolled ? (
                  <Link
                    href={`/learn/${course.id}`}
                    className="btn-primary flex w-full items-center justify-center gap-2"
                  >
                    <Play className="h-4 w-4" />
                    Continue Learning
                  </Link>
                ) : (
                  <>
                    <button
                      onClick={handleEnroll}
                      className="btn-primary flex w-full items-center justify-center gap-2"
                    >
                      {isFree ? 'Enroll Now — Free' : 'Enroll Now'}
                    </button>
                    {!isFree && (
                      <button
                        onClick={handleAddToCart}
                        disabled={inCart}
                        className="btn-secondary flex w-full items-center justify-center gap-2"
                      >
                        <ShoppingCart className="h-4 w-4" />
                        {inCart ? 'Already in Cart' : 'Add to Cart'}
                      </button>
                    )}
                  </>
                )}
              </div>

              {/* Includes */}
              <div className="mt-6 space-y-3 border-t border-surface-200 pt-6 dark:border-surface-700">
                <h4 className="text-sm font-semibold text-surface-900 dark:text-white">
                  This course includes:
                </h4>
                <div className="space-y-2.5 text-sm text-surface-600 dark:text-surface-400">
                  <div className="flex items-center gap-3">
                    <Play className="h-4 w-4 text-primary-500" />
                    <span>{formatDuration(course.totalDuration || 0)} of video content</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <BookOpen className="h-4 w-4 text-primary-500" />
                    <span>{course.totalLessons || 0} lessons</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Globe className="h-4 w-4 text-primary-500" />
                    <span>Access on mobile and desktop</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Award className="h-4 w-4 text-primary-500" />
                    <span>Certificate of completion</span>
                  </div>
                </div>
              </div>

              {/* Share */}
              <div className="mt-6 border-t border-surface-200 pt-6 dark:border-surface-700">
                <div className="relative">
                  <button
                    onClick={handleShare}
                    className="flex w-full items-center justify-center gap-2 text-sm font-medium text-surface-600 transition-colors hover:text-surface-900 dark:text-surface-400 dark:hover:text-white"
                  >
                    <Share2 className="h-4 w-4" />
                    Share this course
                  </button>
                  {shareOpen && (
                    <div className="absolute left-0 right-0 top-full mt-2 rounded-lg border border-surface-200 bg-white p-3 shadow-lg dark:border-surface-600 dark:bg-surface-700">
                      <button
                        onClick={handleCopyLink}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-surface-700 hover:bg-surface-50 dark:text-surface-300 dark:hover:bg-surface-600"
                      >
                        {copied ? (
                          <Check className="h-4 w-4 text-secondary-500" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                        {copied ? 'Copied!' : 'Copy link'}
                      </button>
                      <a
                        href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(course.title)}&url=${encodeURIComponent(typeof window !== 'undefined' ? window.location.href : '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-surface-700 hover:bg-surface-50 dark:text-surface-300 dark:hover:bg-surface-600"
                      >
                        <ExternalLink className="h-4 w-4" />
                        Share on Twitter
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

/* ─── Overview Tab ──────────────────────────────────────────────────────────── */

function OverviewTab({ course }: { course: CourseDetail }) {
  return (
    <div className="space-y-8">
      {/* What you'll learn */}
      {course.whatYouWillLearn && course.whatYouWillLearn.length > 0 && (
        <div className="rounded-xl border border-surface-200 p-6 dark:border-surface-700">
          <h3 className="mb-4 text-lg font-bold text-surface-900 dark:text-white">
            What you&apos;ll learn
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {course.whatYouWillLearn.map((item, i) => (
              <div key={i} className="flex items-start gap-3">
                <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-secondary-500" />
                <span className="text-sm text-surface-700 dark:text-surface-300">{item}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Description */}
      <div>
        <h3 className="mb-3 text-lg font-bold text-surface-900 dark:text-white">Description</h3>
        <div className="prose prose-surface max-w-none text-surface-700 dark:prose-invert dark:text-surface-300">
          {course.description.split('\n').map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>
      </div>

      {/* Requirements */}
      {course.requirements && course.requirements.length > 0 && (
        <div>
          <h3 className="mb-3 text-lg font-bold text-surface-900 dark:text-white">Requirements</h3>
          <ul className="space-y-2">
            {course.requirements.map((req, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-surface-700 dark:text-surface-300">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-surface-400" />
                {req}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ─── Instructor Tab ────────────────────────────────────────────────────────── */

function InstructorTab({ course }: { course: CourseDetail }) {
  const instructor = course.instructor;
  if (!instructor) {
    return (
      <p className="text-surface-500 dark:text-surface-400">
        Instructor information is not available.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-5">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-primary-100 text-2xl font-bold text-primary-600 dark:bg-primary-900/30 dark:text-primary-400">
          {instructor.avatar ? (
            <Image
              src={instructor.avatar}
              alt={instructor.name}
              width={80}
              height={80}
              className="rounded-full object-cover"
            />
          ) : (
            instructor.name.charAt(0).toUpperCase()
          )}
        </div>
        <div>
          <h3 className="text-xl font-bold text-surface-900 dark:text-white">{instructor.name}</h3>
          <p className="mt-1 text-sm text-surface-500 dark:text-surface-400">Course Instructor</p>
          <div className="mt-3 flex items-center gap-4 text-sm text-surface-600 dark:text-surface-400">
            <span className="flex items-center gap-1">
              <Star className="h-4 w-4 text-amber-400" />
              {(course.averageRating || 0).toFixed(1)} Rating
            </span>
            <span className="flex items-center gap-1">
              <Users className="h-4 w-4" />
              {(course.totalStudents || 0).toLocaleString()} Students
            </span>
            <span className="flex items-center gap-1">
              <BookOpen className="h-4 w-4" />
              {course.totalLessons || 0} Lessons
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-surface-50 p-6 dark:bg-surface-800/50">
        <h4 className="mb-2 font-semibold text-surface-900 dark:text-white">About the Instructor</h4>
        <p className="text-sm leading-relaxed text-surface-600 dark:text-surface-400">
          {instructor.name} is a dedicated instructor on EduPlatform with expertise in creating
          engaging and comprehensive courses. Their teaching approach combines theoretical knowledge
          with practical, hands-on exercises to ensure students gain real-world skills.
        </p>
      </div>
    </div>
  );
}

/* ─── Skeleton ──────────────────────────────────────────────────────────────── */

function CourseDetailSkeleton() {
  return (
    <>
      <section className="bg-surface-900 dark:bg-surface-950">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-4">
              <div className="h-4 w-48 animate-pulse rounded bg-surface-700" />
              <div className="h-10 w-3/4 animate-pulse rounded bg-surface-700" />
              <div className="h-6 w-1/2 animate-pulse rounded bg-surface-700" />
              <div className="flex gap-4">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-4 w-20 animate-pulse rounded bg-surface-700" />
                ))}
              </div>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 animate-pulse rounded-full bg-surface-700" />
                <div className="space-y-1">
                  <div className="h-3 w-16 animate-pulse rounded bg-surface-700" />
                  <div className="h-4 w-24 animate-pulse rounded bg-surface-700" />
                </div>
              </div>
            </div>
            <div className="lg:col-span-1">
              <div className="aspect-video animate-pulse rounded-xl bg-surface-700" />
            </div>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <div className="flex gap-6">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-8 w-20 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
              ))}
            </div>
            <div className="space-y-3">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="h-4 w-full animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
              ))}
            </div>
          </div>
          <div className="lg:col-span-1">
            <div className="h-96 animate-pulse rounded-xl bg-surface-200 dark:bg-surface-700" />
          </div>
        </div>
      </section>
    </>
  );
}
