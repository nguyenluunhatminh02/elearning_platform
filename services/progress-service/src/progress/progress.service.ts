import {
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaService } from '../kafka/kafka.service';
import { UpdateProgressDto } from './dto/update-progress.dto';
import { KAFKA_TOPICS } from '@elearning/shared';
import { Prisma } from '../../generated/prisma-client';

@Injectable()
export class ProgressService {
  private readonly logger = new Logger(ProgressService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly kafkaService: KafkaService,
  ) {}

  // ─── Update Lesson Progress ─────────────────────────────────────────────

  async updateLessonProgress(dto: UpdateProgressDto) {
    const {
      userId,
      lessonId,
      courseId,
      isCompleted,
      watchedDuration,
      totalDuration,
      lastPosition,
      totalLessonsInCourse,
    } = dto;

    // Upsert lesson progress
    const lessonProgress = await this.prisma.lessonProgress.upsert({
      where: {
        userId_lessonId: { userId, lessonId },
      },
      create: {
        userId,
        lessonId,
        courseId,
        isCompleted: isCompleted || false,
        watchedDuration: watchedDuration || 0,
        totalDuration: totalDuration || 0,
        lastPosition: lastPosition || 0,
        completedAt: isCompleted ? new Date() : null,
      },
      update: {
        isCompleted: isCompleted ?? undefined,
        watchedDuration: watchedDuration ?? undefined,
        totalDuration: totalDuration ?? undefined,
        lastPosition: lastPosition ?? undefined,
        completedAt: isCompleted ? new Date() : undefined,
      },
    });

    // Update learning streak
    await this.updateLearningStreak(userId, watchedDuration);

    // Update course progress
    const courseProgress = await this.updateCourseProgress(
      userId,
      courseId,
      totalLessonsInCourse,
    );

    // Publish progress updated event
    await this.kafkaService.publish(KAFKA_TOPICS.PROGRESS_UPDATED, {
      userId,
      lessonId,
      courseId,
      isCompleted: lessonProgress.isCompleted,
      progressPercent: courseProgress.progressPercent.toString(),
      completedLessons: courseProgress.completedLessons,
      totalLessons: courseProgress.totalLessons,
    });

    // Check if all lessons are completed — publish enrollment completed
    if (
      courseProgress.totalLessons > 0 &&
      courseProgress.completedLessons >= courseProgress.totalLessons
    ) {
      await this.kafkaService.publish(KAFKA_TOPICS.ENROLLMENT_COMPLETED, {
        userId,
        courseId,
        completedAt: new Date().toISOString(),
      });
      this.logger.log(
        `All lessons completed for user ${userId} in course ${courseId}`,
      );
    }

    return {
      success: true,
      data: {
        lessonProgress,
        courseProgress,
      },
    };
  }

  private async updateCourseProgress(
    userId: string,
    courseId: string,
    totalLessonsInCourse?: number,
  ) {
    // Count completed lessons for this course
    const completedLessons = await this.prisma.lessonProgress.count({
      where: { userId, courseId, isCompleted: true },
    });

    // Get or compute total lessons
    let totalLessons = totalLessonsInCourse || 0;
    const existing = await this.prisma.courseProgress.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });

    if (existing && existing.totalLessons > 0 && !totalLessonsInCourse) {
      totalLessons = existing.totalLessons;
    }

    // If we still don't know total, count all lesson progress entries for this course
    if (totalLessons === 0) {
      totalLessons = await this.prisma.lessonProgress.count({
        where: { userId, courseId },
      });
    }

    const progressPercent =
      totalLessons > 0
        ? new Prisma.Decimal(
            ((completedLessons / totalLessons) * 100).toFixed(2),
          )
        : new Prisma.Decimal(0);

    const courseProgress = await this.prisma.courseProgress.upsert({
      where: {
        userId_courseId: { userId, courseId },
      },
      create: {
        userId,
        courseId,
        totalLessons,
        completedLessons,
        progressPercent,
        lastAccessedAt: new Date(),
      },
      update: {
        totalLessons: totalLessonsInCourse ?? undefined,
        completedLessons,
        progressPercent,
        lastAccessedAt: new Date(),
      },
    });

    return courseProgress;
  }

  private async updateLearningStreak(
    userId: string,
    watchedDuration?: number,
  ): Promise<void> {
    if (!watchedDuration || watchedDuration <= 0) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const minutes = Math.ceil(watchedDuration / 60);

    await this.prisma.learningStreak.upsert({
      where: {
        userId_date: { userId, date: today },
      },
      create: {
        userId,
        date: today,
        minutes,
      },
      update: {
        minutes: { increment: minutes },
      },
    });
  }

  // ─── Get Course Progress ────────────────────────────────────────────────

  async getCourseProgress(userId: string, courseId: string) {
    const courseProgress = await this.prisma.courseProgress.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });

    const lessonProgresses = await this.prisma.lessonProgress.findMany({
      where: { userId, courseId },
      orderBy: { createdAt: 'asc' },
    });

    return {
      success: true,
      data: {
        courseProgress: courseProgress || {
          totalLessons: 0,
          completedLessons: 0,
          progressPercent: 0,
        },
        lessonProgresses,
      },
    };
  }

  // ─── Get Lesson Progress ────────────────────────────────────────────────

  async getLessonProgress(userId: string, lessonId: string) {
    const progress = await this.prisma.lessonProgress.findUnique({
      where: { userId_lessonId: { userId, lessonId } },
    });

    return {
      success: true,
      data: progress || {
        isCompleted: false,
        watchedDuration: 0,
        totalDuration: 0,
        lastPosition: 0,
      },
    };
  }

  // ─── Dashboard ──────────────────────────────────────────────────────────

  async getDashboard(userId: string) {
    // Get all course progresses
    const courseProgresses = await this.prisma.courseProgress.findMany({
      where: { userId },
      orderBy: { lastAccessedAt: 'desc' },
    });

    const totalCourses = courseProgresses.length;
    const completedCourses = courseProgresses.filter(
      (cp) => cp.completedLessons > 0 && cp.completedLessons >= cp.totalLessons && cp.totalLessons > 0,
    ).length;
    const inProgressCourses = totalCourses - completedCourses;

    // Calculate total hours watched
    const totalWatchedResult = await this.prisma.lessonProgress.aggregate({
      where: { userId },
      _sum: { watchedDuration: true },
    });
    const totalWatchedSeconds = totalWatchedResult._sum.watchedDuration || 0;
    const totalHoursWatched = Math.round((totalWatchedSeconds / 3600) * 10) / 10;

    // Get learning streaks for the last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const streaks = await this.prisma.learningStreak.findMany({
      where: {
        userId,
        date: { gte: thirtyDaysAgo },
      },
      orderBy: { date: 'desc' },
    });

    // Calculate current streak
    let currentStreak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 0; i < 365; i++) {
      const checkDate = new Date(today);
      checkDate.setDate(checkDate.getDate() - i);
      checkDate.setHours(0, 0, 0, 0);

      const hasStreak = streaks.some((s) => {
        const streakDate = new Date(s.date);
        streakDate.setHours(0, 0, 0, 0);
        return streakDate.getTime() === checkDate.getTime();
      });

      if (hasStreak) {
        currentStreak++;
      } else if (i > 0) {
        // Allow missing today (might not have started yet)
        break;
      }
    }

    // Recent activity (last 5 courses accessed)
    const recentActivity = courseProgresses.slice(0, 5).map((cp) => ({
      courseId: cp.courseId,
      progressPercent: cp.progressPercent,
      completedLessons: cp.completedLessons,
      totalLessons: cp.totalLessons,
      lastAccessedAt: cp.lastAccessedAt,
    }));

    return {
      success: true,
      data: {
        totalCourses,
        completedCourses,
        inProgressCourses,
        totalHoursWatched,
        currentStreak,
        streaks: streaks.map((s) => ({
          date: s.date,
          minutes: s.minutes,
        })),
        recentActivity,
      },
    };
  }
}
