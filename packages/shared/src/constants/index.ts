import {
  UserRole,
  CourseLevel,
  CourseStatus,
  LessonType,
  EnrollmentStatus,
  PaymentMethod,
  PaymentStatus,
  NotificationType,
} from '../types';

// ─── Kafka Topics ────────────────────────────────────────────────────────────

export const KAFKA_TOPICS = {
  // User events
  USER_CREATED: 'user.created',
  USER_UPDATED: 'user.updated',

  // Course events
  COURSE_CREATED: 'course.created',
  COURSE_UPDATED: 'course.updated',
  COURSE_DELETED: 'course.deleted',

  // Lesson events
  LESSON_CREATED: 'lesson.created',
  LESSON_UPDATED: 'lesson.updated',

  // Enrollment events
  ENROLLMENT_CREATED: 'enrollment.created',
  ENROLLMENT_COMPLETED: 'enrollment.completed',

  // Payment events
  PAYMENT_CREATED: 'payment.created',
  PAYMENT_COMPLETED: 'payment.completed',
  PAYMENT_FAILED: 'payment.failed',

  // Progress events
  PROGRESS_UPDATED: 'progress.updated',
  PROGRESS_COMPLETED: 'progress.completed',

  // Notification events
  NOTIFICATION_SEND: 'notification.send',

  // Review events
  REVIEW_CREATED: 'review.created',
  REVIEW_APPROVED: 'review.approved',
} as const;

export type KafkaTopic = (typeof KAFKA_TOPICS)[keyof typeof KAFKA_TOPICS];

// ─── Service Names ───────────────────────────────────────────────────────────

export const SERVICE_NAMES = {
  API_GATEWAY: 'api-gateway',
  USER_SERVICE: 'user-service',
  COURSE_SERVICE: 'course-service',
  ENROLLMENT_SERVICE: 'enrollment-service',
  PAYMENT_SERVICE: 'payment-service',
  PROGRESS_SERVICE: 'progress-service',
  NOTIFICATION_SERVICE: 'notification-service',
  MEDIA_SERVICE: 'media-service',
  SEARCH_SERVICE: 'search-service',
} as const;

export type ServiceName = (typeof SERVICE_NAMES)[keyof typeof SERVICE_NAMES];

// ─── Enum Value Arrays (useful for validation) ───────────────────────────────

export const USER_ROLES = Object.values(UserRole);
export const COURSE_LEVELS = Object.values(CourseLevel);
export const COURSE_STATUSES = Object.values(CourseStatus);
export const LESSON_TYPES = Object.values(LessonType);
export const ENROLLMENT_STATUSES = Object.values(EnrollmentStatus);
export const PAYMENT_METHODS = Object.values(PaymentMethod);
export const PAYMENT_STATUSES = Object.values(PaymentStatus);
export const NOTIFICATION_TYPES = Object.values(NotificationType);

// ─── Default Pagination ──────────────────────────────────────────────────────

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 10;
export const MAX_LIMIT = 100;
export const DEFAULT_SORT_ORDER: 'asc' | 'desc' = 'desc';

// ─── Miscellaneous ───────────────────────────────────────────────────────────

export const DEFAULT_CURRENCY = 'USD';
export const MAX_RATING = 5;
export const MIN_RATING = 1;
