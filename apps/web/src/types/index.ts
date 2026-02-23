// ─── Frontend Types ──────────────────────────────────────────────────────────
// Re-exports from shared + UI-specific types

export {
  UserRole,
  CourseLevel,
  CourseStatus,
  LessonType,
  EnrollmentStatus,
  PaymentMethod,
  PaymentStatus,
  NotificationType,
} from '@elearning/shared';

export type {
  User,
  Course,
  Category,
  Section,
  Lesson,
  Enrollment,
  Payment,
  Progress,
  Review,
  Notification,
} from '@elearning/shared';

// ─── API Response ────────────────────────────────────────────────────────────

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

// ─── Auth ────────────────────────────────────────────────────────────────────

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  user: import('@elearning/shared').User;
  tokens: AuthTokens;
}

// ─── Course with Relations ───────────────────────────────────────────────────

export interface CourseWithInstructor extends import('@elearning/shared').Course {
  instructor?: {
    id: string;
    name: string;
    avatar: string | null;
  };
  category?: {
    id: string;
    name: string;
    slug: string;
  };
}

export interface CourseDetail extends CourseWithInstructor {
  sections: SectionWithLessons[];
  reviews?: import('@elearning/shared').Review[];
  enrollmentCount?: number;
  isEnrolled?: boolean;
}

export interface SectionWithLessons extends import('@elearning/shared').Section {
  lessons: import('@elearning/shared').Lesson[];
}

// ─── Cart ────────────────────────────────────────────────────────────────────

export interface CartItem {
  courseId: string;
  title: string;
  slug: string;
  thumbnail: string | null;
  price: number;
  discountPrice: number | null;
  instructorName: string;
}

// ─── Search & Filters ────────────────────────────────────────────────────────

export interface CourseFilters {
  search?: string;
  categoryId?: string;
  level?: import('@elearning/shared').CourseLevel;
  minPrice?: number;
  maxPrice?: number;
  rating?: number;
  sortBy?: 'newest' | 'popular' | 'price_low' | 'price_high' | 'rating';
  page?: number;
  limit?: number;
}

// ─── Dashboard ───────────────────────────────────────────────────────────────

export interface DashboardStats {
  totalStudents: number;
  totalCourses: number;
  totalInstructors: number;
  totalRevenue: number;
  completionRate: number;
}

export interface LearningProgress {
  courseId: string;
  courseTitle: string;
  courseThumbnail: string | null;
  totalLessons: number;
  completedLessons: number;
  progressPercentage: number;
  lastAccessedAt: Date;
}

// ─── Checkout ────────────────────────────────────────────────────────────────

export interface CheckoutSession {
  sessionId: string;
  url: string;
}

// ─── UI State ────────────────────────────────────────────────────────────────

export interface NavItem {
  label: string;
  href: string;
  icon?: React.ComponentType<{ className?: string }>;
}

export interface Testimonial {
  id: string;
  name: string;
  role: string;
  avatar: string;
  content: string;
  rating: number;
}

export interface StatItem {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}
