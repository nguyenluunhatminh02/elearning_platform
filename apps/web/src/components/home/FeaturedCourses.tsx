'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Star, Clock, Users, BookOpen } from 'lucide-react';
import api from '@/lib/api';
import type { CourseWithInstructor } from '@/types';

export function FeaturedCourses() {
  const [courses, setCourses] = useState<CourseWithInstructor[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const { data } = await api.get('/courses', {
          params: { limit: 8, sortBy: 'popular', status: 'PUBLISHED' },
        });
        setCourses(data.data || []);
      } catch {
        // Use placeholder data if API not available
        setCourses([]);
      } finally {
        setLoading(false);
      }
    };
    fetchCourses();
  }, []);

  if (loading) {
    return (
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[...Array(8)].map((_, i) => (
          <CourseSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (courses.length === 0) {
    return (
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {placeholderCourses.map((course) => (
          <CourseCard key={course.id} course={course} />
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {courses.map((course) => (
        <CourseCard key={course.id} course={course} />
      ))}
    </div>
  );
}

function CourseCard({ course }: { course: CourseWithInstructor }) {
  const currentPrice = course.discountPrice ?? course.price;
  const hasDiscount = course.discountPrice !== null && course.discountPrice < course.price;

  return (
    <Link href={`/courses/${course.slug}`} className="card group overflow-hidden">
      {/* Thumbnail */}
      <div className="relative aspect-video overflow-hidden bg-surface-100 dark:bg-surface-700">
        {course.thumbnail ? (
          <Image
            src={course.thumbnail}
            alt={course.title}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-primary-400 to-primary-600">
            <BookOpen className="h-10 w-10 text-white/60" />
          </div>
        )}
        {course.level && (
          <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-0.5 text-xs font-medium text-white backdrop-blur-sm">
            {course.level.replace('_', ' ')}
          </span>
        )}
      </div>

      {/* Content */}
      <div className="p-4">
        <h3 className="line-clamp-2 text-sm font-semibold text-surface-900 transition-colors group-hover:text-primary-600 dark:text-white dark:group-hover:text-primary-400">
          {course.title}
        </h3>

        {course.instructor && (
          <p className="mt-1 text-xs text-surface-500 dark:text-surface-400">
            {course.instructor.name}
          </p>
        )}

        {/* Rating */}
        <div className="mt-2 flex items-center gap-1">
          <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
            {course.averageRating?.toFixed(1) || '4.5'}
          </span>
          <div className="flex items-center">
            {[...Array(5)].map((_, i) => (
              <Star
                key={i}
                className={`h-3.5 w-3.5 ${
                  i < Math.round(course.averageRating || 4.5)
                    ? 'fill-amber-400 text-amber-400'
                    : 'fill-surface-200 text-surface-200 dark:fill-surface-600 dark:text-surface-600'
                }`}
              />
            ))}
          </div>
          <span className="text-xs text-surface-400">
            ({course.totalStudents?.toLocaleString() || '0'})
          </span>
        </div>

        {/* Meta */}
        <div className="mt-2 flex items-center gap-3 text-xs text-surface-500 dark:text-surface-400">
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {formatDuration(course.totalDuration || 0)}
          </span>
          <span className="flex items-center gap-1">
            <BookOpen className="h-3 w-3" />
            {course.totalLessons || 0} lessons
          </span>
        </div>

        {/* Price */}
        <div className="mt-3 flex items-center gap-2">
          <span className="text-lg font-bold text-surface-900 dark:text-white">
            {currentPrice === 0 ? 'Free' : `$${currentPrice.toFixed(2)}`}
          </span>
          {hasDiscount && (
            <span className="text-sm text-surface-400 line-through">
              ${course.price.toFixed(2)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

function CourseSkeleton() {
  return (
    <div className="card overflow-hidden">
      <div className="aspect-video animate-pulse bg-surface-200 dark:bg-surface-700" />
      <div className="space-y-3 p-4">
        <div className="h-4 w-3/4 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
        <div className="h-3 w-1/3 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
        <div className="h-5 w-1/4 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
      </div>
    </div>
  );
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

// Placeholder courses for when the API is not yet available
const placeholderCourses: CourseWithInstructor[] = [
  {
    id: '1',
    title: 'Complete Web Development Bootcamp 2025',
    slug: 'complete-web-development-bootcamp',
    description: 'Learn HTML, CSS, JavaScript, React, Node.js and more',
    shortDescription: 'Full-stack web development from zero to hero',
    thumbnail: null,
    price: 89.99,
    discountPrice: 12.99,
    currency: 'USD',
    categoryId: '1',
    instructorId: '1',
    level: 'BEGINNER' as const,
    status: 'PUBLISHED' as const,
    language: 'en',
    requirements: [],
    whatYouWillLearn: [],
    totalLessons: 340,
    totalDuration: 3600,
    totalStudents: 15420,
    averageRating: 4.8,
    createdAt: new Date(),
    updatedAt: new Date(),
    instructor: { id: '1', name: 'Dr. Angela Yu', avatar: null },
  },
  {
    id: '2',
    title: 'Python for Data Science & Machine Learning',
    slug: 'python-data-science-ml',
    description: 'Master Python, Pandas, NumPy, Scikit-Learn, and TensorFlow',
    shortDescription: 'Data science and ML with Python',
    thumbnail: null,
    price: 94.99,
    discountPrice: 14.99,
    currency: 'USD',
    categoryId: '2',
    instructorId: '2',
    level: 'INTERMEDIATE' as const,
    status: 'PUBLISHED' as const,
    language: 'en',
    requirements: [],
    whatYouWillLearn: [],
    totalLessons: 210,
    totalDuration: 2520,
    totalStudents: 12300,
    averageRating: 4.7,
    createdAt: new Date(),
    updatedAt: new Date(),
    instructor: { id: '2', name: 'Jose Portilla', avatar: null },
  },
  {
    id: '3',
    title: 'React & Next.js - The Complete Guide',
    slug: 'react-nextjs-complete-guide',
    description: 'Build modern web applications with React 19 and Next.js 15',
    shortDescription: 'Modern React development',
    thumbnail: null,
    price: 79.99,
    discountPrice: 11.99,
    currency: 'USD',
    categoryId: '1',
    instructorId: '3',
    level: 'INTERMEDIATE' as const,
    status: 'PUBLISHED' as const,
    language: 'en',
    requirements: [],
    whatYouWillLearn: [],
    totalLessons: 180,
    totalDuration: 2160,
    totalStudents: 8900,
    averageRating: 4.9,
    createdAt: new Date(),
    updatedAt: new Date(),
    instructor: { id: '3', name: 'Maximilian Schwarzmüller', avatar: null },
  },
  {
    id: '4',
    title: 'UI/UX Design Masterclass',
    slug: 'ui-ux-design-masterclass',
    description: 'Learn Figma, prototyping, and design thinking',
    shortDescription: 'Design beautiful user interfaces',
    thumbnail: null,
    price: 69.99,
    discountPrice: null,
    currency: 'USD',
    categoryId: '3',
    instructorId: '4',
    level: 'ALL_LEVELS' as const,
    status: 'PUBLISHED' as const,
    language: 'en',
    requirements: [],
    whatYouWillLearn: [],
    totalLessons: 120,
    totalDuration: 1440,
    totalStudents: 6500,
    averageRating: 4.6,
    createdAt: new Date(),
    updatedAt: new Date(),
    instructor: { id: '4', name: 'Daniel Walter Scott', avatar: null },
  },
  {
    id: '5',
    title: 'AWS Cloud Practitioner Certification',
    slug: 'aws-cloud-practitioner',
    description: 'Prepare for the AWS Cloud Practitioner exam',
    shortDescription: 'Cloud computing fundamentals',
    thumbnail: null,
    price: 59.99,
    discountPrice: 9.99,
    currency: 'USD',
    categoryId: '4',
    instructorId: '5',
    level: 'BEGINNER' as const,
    status: 'PUBLISHED' as const,
    language: 'en',
    requirements: [],
    whatYouWillLearn: [],
    totalLessons: 90,
    totalDuration: 1080,
    totalStudents: 9200,
    averageRating: 4.8,
    createdAt: new Date(),
    updatedAt: new Date(),
    instructor: { id: '5', name: 'Stephane Maarek', avatar: null },
  },
  {
    id: '6',
    title: 'Mobile App Development with Flutter',
    slug: 'flutter-mobile-development',
    description: 'Build iOS and Android apps with a single codebase',
    shortDescription: 'Cross-platform mobile development',
    thumbnail: null,
    price: 84.99,
    discountPrice: 13.99,
    currency: 'USD',
    categoryId: '5',
    instructorId: '6',
    level: 'INTERMEDIATE' as const,
    status: 'PUBLISHED' as const,
    language: 'en',
    requirements: [],
    whatYouWillLearn: [],
    totalLessons: 200,
    totalDuration: 2400,
    totalStudents: 5800,
    averageRating: 4.7,
    createdAt: new Date(),
    updatedAt: new Date(),
    instructor: { id: '6', name: 'Andrea Bizzotto', avatar: null },
  },
  {
    id: '7',
    title: 'Cybersecurity for Beginners',
    slug: 'cybersecurity-beginners',
    description: 'Learn ethical hacking, network security, and defense strategies',
    shortDescription: 'Cybersecurity fundamentals',
    thumbnail: null,
    price: 74.99,
    discountPrice: null,
    currency: 'USD',
    categoryId: '6',
    instructorId: '7',
    level: 'BEGINNER' as const,
    status: 'PUBLISHED' as const,
    language: 'en',
    requirements: [],
    whatYouWillLearn: [],
    totalLessons: 150,
    totalDuration: 1800,
    totalStudents: 7100,
    averageRating: 4.5,
    createdAt: new Date(),
    updatedAt: new Date(),
    instructor: { id: '7', name: 'Nathan House', avatar: null },
  },
  {
    id: '8',
    title: 'Digital Marketing A-Z',
    slug: 'digital-marketing-az',
    description: 'SEO, social media, Google Ads, analytics and more',
    shortDescription: 'Complete digital marketing course',
    thumbnail: null,
    price: 64.99,
    discountPrice: 10.99,
    currency: 'USD',
    categoryId: '7',
    instructorId: '8',
    level: 'ALL_LEVELS' as const,
    status: 'PUBLISHED' as const,
    language: 'en',
    requirements: [],
    whatYouWillLearn: [],
    totalLessons: 160,
    totalDuration: 1920,
    totalStudents: 11200,
    averageRating: 4.6,
    createdAt: new Date(),
    updatedAt: new Date(),
    instructor: { id: '8', name: 'Rob Percival', avatar: null },
  },
];
