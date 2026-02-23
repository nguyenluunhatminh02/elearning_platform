import { Test, TestingModule } from '@nestjs/testing';
import { ProgressService } from './progress.service';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaService } from '../kafka/kafka.service';
import { Prisma } from '../../generated/prisma-client';

describe('ProgressService', () => {
  let service: ProgressService;
  let prisma: any;
  let kafkaService: any;

  const mockPrisma = {
    lessonProgress: {
      upsert: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      aggregate: jest.fn(),
    },
    courseProgress: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
      findMany: jest.fn(),
    },
    learningStreak: {
      upsert: jest.fn(),
      findMany: jest.fn(),
    },
  };

  const mockKafkaService = {
    publish: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProgressService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: KafkaService, useValue: mockKafkaService },
      ],
    }).compile();

    service = module.get<ProgressService>(ProgressService);
    prisma = module.get(PrismaService);
    kafkaService = module.get(KafkaService);
  });

  // ─── updateLessonProgress ─────────────────────────────────────────────

  describe('updateLessonProgress', () => {
    const baseDto = {
      userId: 'user-1',
      lessonId: 'lesson-1',
      courseId: 'course-1',
      isCompleted: false,
      watchedDuration: 120,
      totalDuration: 600,
      lastPosition: 120,
      totalLessonsInCourse: 10,
    };

    it('should upsert lesson progress and update course progress', async () => {
      const lessonProgress = {
        id: 'lp-1',
        userId: 'user-1',
        lessonId: 'lesson-1',
        courseId: 'course-1',
        isCompleted: false,
        watchedDuration: 120,
        totalDuration: 600,
        lastPosition: 120,
        completedAt: null,
      };

      const courseProgress = {
        id: 'cp-1',
        userId: 'user-1',
        courseId: 'course-1',
        totalLessons: 10,
        completedLessons: 3,
        progressPercent: new Prisma.Decimal('30.00'),
        lastAccessedAt: new Date(),
      };

      mockPrisma.lessonProgress.upsert.mockResolvedValue(lessonProgress);
      mockPrisma.learningStreak.upsert.mockResolvedValue({});
      mockPrisma.lessonProgress.count.mockResolvedValue(3);
      mockPrisma.courseProgress.findUnique.mockResolvedValue(null);
      mockPrisma.courseProgress.upsert.mockResolvedValue(courseProgress);

      const result = await service.updateLessonProgress(baseDto);

      expect(result.success).toBe(true);
      expect(result.data.lessonProgress).toEqual(lessonProgress);
      expect(result.data.courseProgress).toEqual(courseProgress);

      expect(mockPrisma.lessonProgress.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId_lessonId: { userId: 'user-1', lessonId: 'lesson-1' },
          },
        }),
      );

      expect(kafkaService.publish).toHaveBeenCalled();
    });

    it('should mark lesson as completed and set completedAt', async () => {
      const completedDto = { ...baseDto, isCompleted: true };

      mockPrisma.lessonProgress.upsert.mockResolvedValue({
        isCompleted: true,
        completedAt: new Date(),
      });
      mockPrisma.learningStreak.upsert.mockResolvedValue({});
      mockPrisma.lessonProgress.count.mockResolvedValue(5);
      mockPrisma.courseProgress.findUnique.mockResolvedValue(null);
      mockPrisma.courseProgress.upsert.mockResolvedValue({
        completedLessons: 5,
        totalLessons: 10,
        progressPercent: new Prisma.Decimal('50.00'),
      });

      await service.updateLessonProgress(completedDto);

      expect(mockPrisma.lessonProgress.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            isCompleted: true,
            completedAt: expect.any(Date),
          }),
        }),
      );
    });

    it('should publish ENROLLMENT_COMPLETED when all lessons finished', async () => {
      const completedDto = { ...baseDto, isCompleted: true, totalLessonsInCourse: 5 };

      mockPrisma.lessonProgress.upsert.mockResolvedValue({ isCompleted: true });
      mockPrisma.learningStreak.upsert.mockResolvedValue({});
      mockPrisma.lessonProgress.count.mockResolvedValue(5); // all completed
      mockPrisma.courseProgress.findUnique.mockResolvedValue(null);
      mockPrisma.courseProgress.upsert.mockResolvedValue({
        completedLessons: 5,
        totalLessons: 5,
        progressPercent: new Prisma.Decimal('100.00'),
      });

      await service.updateLessonProgress(completedDto);

      // First call is PROGRESS_UPDATED, second is ENROLLMENT_COMPLETED
      expect(kafkaService.publish).toHaveBeenCalledTimes(2);
      const secondCall = kafkaService.publish.mock.calls[1];
      expect(secondCall[0]).toContain('enrollment');
    });

    it('should update learning streak when watchedDuration > 0', async () => {
      mockPrisma.lessonProgress.upsert.mockResolvedValue({ isCompleted: false });
      mockPrisma.learningStreak.upsert.mockResolvedValue({});
      mockPrisma.lessonProgress.count.mockResolvedValue(0);
      mockPrisma.courseProgress.findUnique.mockResolvedValue(null);
      mockPrisma.courseProgress.upsert.mockResolvedValue({
        completedLessons: 0,
        totalLessons: 10,
        progressPercent: new Prisma.Decimal('0.00'),
      });

      await service.updateLessonProgress(baseDto); // watchedDuration = 120

      expect(mockPrisma.learningStreak.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId_date: { userId: 'user-1', date: expect.any(Date) },
          },
          create: expect.objectContaining({
            minutes: 2, // Math.ceil(120 / 60) = 2
          }),
        }),
      );
    });

    it('should not update learning streak when watchedDuration is 0', async () => {
      const noWatchDto = { ...baseDto, watchedDuration: 0 };

      mockPrisma.lessonProgress.upsert.mockResolvedValue({ isCompleted: false });
      mockPrisma.lessonProgress.count.mockResolvedValue(0);
      mockPrisma.courseProgress.findUnique.mockResolvedValue(null);
      mockPrisma.courseProgress.upsert.mockResolvedValue({
        completedLessons: 0,
        totalLessons: 10,
        progressPercent: new Prisma.Decimal('0.00'),
      });

      await service.updateLessonProgress(noWatchDto);

      expect(mockPrisma.learningStreak.upsert).not.toHaveBeenCalled();
    });
  });

  // ─── getCourseProgress ────────────────────────────────────────────────

  describe('getCourseProgress', () => {
    it('should return course and lesson progress', async () => {
      const courseProgress = {
        id: 'cp-1',
        userId: 'user-1',
        courseId: 'course-1',
        totalLessons: 10,
        completedLessons: 5,
        progressPercent: new Prisma.Decimal('50.00'),
      };

      const lessonProgresses = [
        { id: 'lp-1', lessonId: 'l1', isCompleted: true },
        { id: 'lp-2', lessonId: 'l2', isCompleted: false },
      ];

      mockPrisma.courseProgress.findUnique.mockResolvedValue(courseProgress);
      mockPrisma.lessonProgress.findMany.mockResolvedValue(lessonProgresses);

      const result = await service.getCourseProgress('user-1', 'course-1');

      expect(result.success).toBe(true);
      expect(result.data.courseProgress).toEqual(courseProgress);
      expect(result.data.lessonProgresses).toHaveLength(2);
    });

    it('should return default values when no progress exists', async () => {
      mockPrisma.courseProgress.findUnique.mockResolvedValue(null);
      mockPrisma.lessonProgress.findMany.mockResolvedValue([]);

      const result = await service.getCourseProgress('user-1', 'course-1');

      expect(result.success).toBe(true);
      expect(result.data.courseProgress).toEqual({
        totalLessons: 0,
        completedLessons: 0,
        progressPercent: 0,
      });
      expect(result.data.lessonProgresses).toHaveLength(0);
    });
  });

  // ─── getDashboard ─────────────────────────────────────────────────────

  describe('getDashboard', () => {
    it('should return full dashboard stats', async () => {
      const courseProgresses = [
        {
          courseId: 'c1',
          totalLessons: 10,
          completedLessons: 10,
          progressPercent: new Prisma.Decimal('100.00'),
          lastAccessedAt: new Date(),
        },
        {
          courseId: 'c2',
          totalLessons: 10,
          completedLessons: 5,
          progressPercent: new Prisma.Decimal('50.00'),
          lastAccessedAt: new Date(),
        },
        {
          courseId: 'c3',
          totalLessons: 10,
          completedLessons: 0,
          progressPercent: new Prisma.Decimal('0.00'),
          lastAccessedAt: new Date(),
        },
      ];

      mockPrisma.courseProgress.findMany.mockResolvedValue(courseProgresses);
      mockPrisma.lessonProgress.aggregate.mockResolvedValue({
        _sum: { watchedDuration: 7200 }, // 2 hours
      });

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      mockPrisma.learningStreak.findMany.mockResolvedValue([
        { userId: 'user-1', date: today, minutes: 60 },
        { userId: 'user-1', date: yesterday, minutes: 45 },
      ]);

      const result = await service.getDashboard('user-1');

      expect(result.success).toBe(true);
      expect(result.data.totalCourses).toBe(3);
      expect(result.data.completedCourses).toBe(1);
      expect(result.data.inProgressCourses).toBe(2);
      expect(result.data.totalHoursWatched).toBe(2);
      expect(result.data.currentStreak).toBeGreaterThanOrEqual(1);
      expect(result.data.recentActivity).toHaveLength(3);
    });

    it('should return zeros for new user with no data', async () => {
      mockPrisma.courseProgress.findMany.mockResolvedValue([]);
      mockPrisma.lessonProgress.aggregate.mockResolvedValue({
        _sum: { watchedDuration: null },
      });
      mockPrisma.learningStreak.findMany.mockResolvedValue([]);

      const result = await service.getDashboard('new-user');

      expect(result.data.totalCourses).toBe(0);
      expect(result.data.completedCourses).toBe(0);
      expect(result.data.inProgressCourses).toBe(0);
      expect(result.data.totalHoursWatched).toBe(0);
      expect(result.data.currentStreak).toBe(0);
      expect(result.data.recentActivity).toHaveLength(0);
    });

    it('should limit recentActivity to 5 items', async () => {
      const manyProgresses = Array.from({ length: 8 }, (_, i) => ({
        courseId: `c${i}`,
        totalLessons: 10,
        completedLessons: i,
        progressPercent: new Prisma.Decimal(`${i * 10}.00`),
        lastAccessedAt: new Date(),
      }));

      mockPrisma.courseProgress.findMany.mockResolvedValue(manyProgresses);
      mockPrisma.lessonProgress.aggregate.mockResolvedValue({
        _sum: { watchedDuration: 3600 },
      });
      mockPrisma.learningStreak.findMany.mockResolvedValue([]);

      const result = await service.getDashboard('user-1');

      expect(result.data.recentActivity).toHaveLength(5);
    });
  });

  // ─── getLessonProgress ────────────────────────────────────────────────

  describe('getLessonProgress', () => {
    it('should return existing lesson progress', async () => {
      const progress = {
        id: 'lp-1',
        isCompleted: true,
        watchedDuration: 300,
        totalDuration: 600,
        lastPosition: 300,
      };
      mockPrisma.lessonProgress.findUnique.mockResolvedValue(progress);

      const result = await service.getLessonProgress('user-1', 'lesson-1');

      expect(result.success).toBe(true);
      expect(result.data.isCompleted).toBe(true);
    });

    it('should return default values when no progress exists', async () => {
      mockPrisma.lessonProgress.findUnique.mockResolvedValue(null);

      const result = await service.getLessonProgress('user-1', 'lesson-1');

      expect(result.success).toBe(true);
      expect(result.data).toEqual({
        isCompleted: false,
        watchedDuration: 0,
        totalDuration: 0,
        lastPosition: 0,
      });
    });
  });
});
