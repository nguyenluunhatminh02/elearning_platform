// ─── User ────────────────────────────────────────────────────────────────────

export enum UserRole {
  ADMIN = 'ADMIN',
  INSTRUCTOR = 'INSTRUCTOR',
  STUDENT = 'STUDENT',
}

export interface User {
  id: string;
  email: string;
  name: string;
  avatar: string | null;
  role: UserRole;
  isActive: boolean;
  isEmailVerified: boolean;
  mfaEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Course ──────────────────────────────────────────────────────────────────

export enum CourseLevel {
  BEGINNER = 'BEGINNER',
  INTERMEDIATE = 'INTERMEDIATE',
  ADVANCED = 'ADVANCED',
  ALL_LEVELS = 'ALL_LEVELS',
}

export enum CourseStatus {
  DRAFT = 'DRAFT',
  PENDING_REVIEW = 'PENDING_REVIEW',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}

export interface Course {
  id: string;
  title: string;
  slug: string;
  description: string;
  shortDescription: string;
  thumbnail: string | null;
  price: number;
  discountPrice: number | null;
  currency: string;
  categoryId: string;
  instructorId: string;
  level: CourseLevel;
  status: CourseStatus;
  language: string;
  requirements: string[];
  whatYouWillLearn: string[];
  totalLessons: number;
  totalDuration: number;
  totalStudents: number;
  averageRating: number;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Category ────────────────────────────────────────────────────────────────

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  parentId: string | null;
  coursesCount: number;
}

// ─── Section & Lesson ────────────────────────────────────────────────────────

export interface Section {
  id: string;
  title: string;
  courseId: string;
  order: number;
  lessonsCount: number;
}

export enum LessonType {
  VIDEO = 'VIDEO',
  TEXT = 'TEXT',
  QUIZ = 'QUIZ',
}

export interface Lesson {
  id: string;
  title: string;
  description: string | null;
  courseId: string;
  sectionId: string;
  order: number;
  type: LessonType;
  duration: number;
  videoUrl: string | null;
  youtubeVideoId: string | null;
  isPreview: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Enrollment ──────────────────────────────────────────────────────────────

export enum EnrollmentStatus {
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
}

export interface Enrollment {
  id: string;
  userId: string;
  courseId: string;
  status: EnrollmentStatus;
  enrolledAt: Date;
  completedAt: Date | null;
  expiresAt: Date | null;
}

// ─── Payment ─────────────────────────────────────────────────────────────────

export enum PaymentMethod {
  STRIPE = 'STRIPE',
  PAYPAL = 'PAYPAL',
  PAYOS = 'PAYOS',
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
}

export interface Payment {
  id: string;
  userId: string;
  courseId: string;
  enrollmentId: string;
  amount: number;
  currency: string;
  method: PaymentMethod;
  status: PaymentStatus;
  transactionId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

// ─── Progress ────────────────────────────────────────────────────────────────

export interface Progress {
  id: string;
  userId: string;
  lessonId: string;
  courseId: string;
  isCompleted: boolean;
  watchedDuration: number;
  totalDuration: number;
  completedAt: Date | null;
}

// ─── Review ──────────────────────────────────────────────────────────────────

export interface Review {
  id: string;
  userId: string;
  courseId: string;
  rating: number;
  comment: string | null;
  isApproved: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Notification ────────────────────────────────────────────────────────────

export enum NotificationType {
  ENROLLMENT = 'ENROLLMENT',
  PAYMENT = 'PAYMENT',
  COURSE_UPDATE = 'COURSE_UPDATE',
  SYSTEM = 'SYSTEM',
  ACHIEVEMENT = 'ACHIEVEMENT',
}

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  data: Record<string, unknown> | null;
  createdAt: Date;
}

// ─── Generic API / Pagination ────────────────────────────────────────────────

export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: string[];
}
