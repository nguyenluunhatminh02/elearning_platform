import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaService } from '../kafka/kafka.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { KAFKA_TOPICS } from '@elearning/shared';
import axios from 'axios';

@Injectable()
export class ReviewsService {
  private readonly logger = new Logger(ReviewsService.name);
  private readonly enrollmentServiceUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly kafkaService: KafkaService,
    private readonly configService: ConfigService,
  ) {
    this.enrollmentServiceUrl = this.configService.get<string>(
      'ENROLLMENT_SERVICE_URL',
      'http://localhost:3005',
    );
  }

  // ─── Check enrollment ──────────────────────────────────────────────────

  private async checkUserEnrolled(
    userId: string,
    courseId: string,
  ): Promise<boolean> {
    try {
      const response = await axios.get(
        `${this.enrollmentServiceUrl}/api/v1/enrollments/check/${userId}/${courseId}`,
      );
      return response.data?.data?.isEnrolled === true;
    } catch (error) {
      this.logger.warn(
        `Failed to check enrollment for user ${userId} in course ${courseId}. Allowing review.`,
        error instanceof Error ? error.message : error,
      );
      // If enrollment service is unavailable, allow the review (graceful degradation)
      return true;
    }
  }

  // ─── Create Review ─────────────────────────────────────────────────────

  async createReview(dto: CreateReviewDto) {
    // Check if user is enrolled
    const isEnrolled = await this.checkUserEnrolled(dto.userId, dto.courseId);
    if (!isEnrolled) {
      throw new BadRequestException(
        'You must be enrolled in this course to leave a review',
      );
    }

    // Check for existing review
    const existing = await this.prisma.review.findUnique({
      where: {
        userId_courseId: { userId: dto.userId, courseId: dto.courseId },
      },
    });

    if (existing) {
      throw new ConflictException('You have already reviewed this course');
    }

    const review = await this.prisma.review.create({
      data: {
        userId: dto.userId,
        courseId: dto.courseId,
        rating: dto.rating,
        comment: dto.comment,
      },
    });

    // Publish REVIEW_CREATED event
    await this.kafkaService.publish(KAFKA_TOPICS.REVIEW_CREATED, {
      reviewId: review.id,
      userId: review.userId,
      courseId: review.courseId,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt.toISOString(),
    });

    this.logger.log(
      `Review created: ${review.id} by user ${review.userId} for course ${review.courseId}`,
    );

    return {
      success: true,
      data: review,
    };
  }

  // ─── Get Course Reviews ─────────────────────────────────────────────────

  async getCourseReviews(
    courseId: string,
    options: { page: number; limit: number; sortBy: string },
  ) {
    const { page, limit, sortBy } = options;
    const skip = (page - 1) * limit;

    let orderBy: Record<string, string>;
    switch (sortBy) {
      case 'rating':
        orderBy = { rating: 'desc' };
        break;
      case 'helpful':
        orderBy = { helpfulCount: 'desc' };
        break;
      case 'recent':
      default:
        orderBy = { createdAt: 'desc' };
        break;
    }

    const where = { courseId, isApproved: true };

    const [reviews, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        orderBy,
        skip,
        take: limit,
      }),
      this.prisma.review.count({ where }),
    ]);

    return {
      success: true,
      data: reviews,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ─── Get Review by ID ──────────────────────────────────────────────────

  async getReviewById(id: string) {
    const review = await this.prisma.review.findUnique({
      where: { id },
    });

    if (!review) {
      throw new NotFoundException(`Review with ID ${id} not found`);
    }

    return {
      success: true,
      data: review,
    };
  }

  // ─── Update Review ─────────────────────────────────────────────────────

  async updateReview(id: string, dto: UpdateReviewDto) {
    const review = await this.prisma.review.findUnique({
      where: { id },
    });

    if (!review) {
      throw new NotFoundException(`Review with ID ${id} not found`);
    }

    const updated = await this.prisma.review.update({
      where: { id },
      data: {
        rating: dto.rating ?? undefined,
        comment: dto.comment ?? undefined,
        isApproved: dto.isApproved ?? undefined,
      },
    });

    return {
      success: true,
      data: updated,
    };
  }

  // ─── Delete Review ─────────────────────────────────────────────────────

  async deleteReview(id: string) {
    const review = await this.prisma.review.findUnique({
      where: { id },
    });

    if (!review) {
      throw new NotFoundException(`Review with ID ${id} not found`);
    }

    // Delete associated helpful records
    await this.prisma.reviewHelpful.deleteMany({
      where: { reviewId: id },
    });

    await this.prisma.review.delete({
      where: { id },
    });

    return {
      success: true,
      message: 'Review deleted successfully',
    };
  }

  // ─── Mark as Helpful ────────────────────────────────────────────────────

  async markHelpful(reviewId: string, userId: string) {
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new NotFoundException(`Review with ID ${reviewId} not found`);
    }

    if (review.userId === userId) {
      throw new BadRequestException('You cannot mark your own review as helpful');
    }

    // Check if already marked
    const existing = await this.prisma.reviewHelpful.findUnique({
      where: {
        reviewId_userId: { reviewId, userId },
      },
    });

    if (existing) {
      // Toggle - remove helpful
      await this.prisma.$transaction([
        this.prisma.reviewHelpful.delete({
          where: { id: existing.id },
        }),
        this.prisma.review.update({
          where: { id: reviewId },
          data: { helpfulCount: { decrement: 1 } },
        }),
      ]);

      return {
        success: true,
        data: { helpful: false },
        message: 'Helpful mark removed',
      };
    }

    // Add helpful
    await this.prisma.$transaction([
      this.prisma.reviewHelpful.create({
        data: { reviewId, userId },
      }),
      this.prisma.review.update({
        where: { id: reviewId },
        data: { helpfulCount: { increment: 1 } },
      }),
    ]);

    return {
      success: true,
      data: { helpful: true },
      message: 'Review marked as helpful',
    };
  }

  // ─── Instructor Response ───────────────────────────────────────────────

  async addInstructorResponse(reviewId: string, response: string) {
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new NotFoundException(`Review with ID ${reviewId} not found`);
    }

    if (!response || response.trim().length === 0) {
      throw new BadRequestException('Response cannot be empty');
    }

    const updated = await this.prisma.review.update({
      where: { id: reviewId },
      data: {
        response: response.trim(),
        respondedAt: new Date(),
      },
    });

    return {
      success: true,
      data: updated,
    };
  }

  // ─── Review Stats ──────────────────────────────────────────────────────

  async getReviewStats(courseId: string) {
    const reviews = await this.prisma.review.findMany({
      where: { courseId, isApproved: true },
      select: { rating: true },
    });

    const totalReviews = reviews.length;

    if (totalReviews === 0) {
      return {
        success: true,
        data: {
          averageRating: 0,
          totalReviews: 0,
          distribution: {
            1: 0,
            2: 0,
            3: 0,
            4: 0,
            5: 0,
          },
        },
      };
    }

    const sumRatings = reviews.reduce((sum, r) => sum + r.rating, 0);
    const averageRating = Math.round((sumRatings / totalReviews) * 10) / 10;

    const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const review of reviews) {
      distribution[review.rating] = (distribution[review.rating] || 0) + 1;
    }

    return {
      success: true,
      data: {
        averageRating,
        totalReviews,
        distribution,
      },
    };
  }
}
