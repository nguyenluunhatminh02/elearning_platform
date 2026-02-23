import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaService } from '../kafka/kafka.service';

jest.mock('axios');
import axios from 'axios';
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('ReviewsService', () => {
  let service: ReviewsService;
  let prisma: any;
  let kafkaService: any;

  const mockPrisma = {
    review: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    reviewHelpful: {
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    $transaction: jest.fn((ops: any[]) => Promise.all(ops)),
  };

  const mockKafkaService = {
    publish: jest.fn().mockResolvedValue(undefined),
  };

  const mockConfigService = {
    get: jest.fn((key: string, defaultValue?: any) => {
      const config: Record<string, any> = {
        ENROLLMENT_SERVICE_URL: 'http://localhost:3005',
      };
      return config[key] ?? defaultValue;
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReviewsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: KafkaService, useValue: mockKafkaService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<ReviewsService>(ReviewsService);
    prisma = module.get(PrismaService);
    kafkaService = module.get(KafkaService);
  });

  // ─── Helper Data ──────────────────────────────────────────────────────

  const createMockReview = (overrides = {}) => ({
    id: 'review-1',
    userId: 'user-1',
    courseId: 'course-1',
    rating: 5,
    comment: 'Excellent course!',
    isApproved: true,
    helpfulCount: 0,
    response: null,
    respondedAt: null,
    createdAt: new Date('2025-06-01'),
    updatedAt: new Date('2025-06-01'),
    ...overrides,
  });

  // ─── createReview ─────────────────────────────────────────────────────

  describe('createReview', () => {
    const createDto = {
      userId: 'user-1',
      courseId: 'course-1',
      rating: 5,
      comment: 'Excellent course!',
    };

    it('should create a review when user is enrolled', async () => {
      mockedAxios.get.mockResolvedValue({
        data: { data: { isEnrolled: true } },
      });
      mockPrisma.review.findUnique.mockResolvedValue(null); // no existing review
      const review = createMockReview();
      mockPrisma.review.create.mockResolvedValue(review);

      const result = await service.createReview(createDto);

      expect(result.success).toBe(true);
      expect(result.data).toEqual(review);
      expect(mockPrisma.review.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'user-1',
          courseId: 'course-1',
          rating: 5,
          comment: 'Excellent course!',
        }),
      });
      expect(kafkaService.publish).toHaveBeenCalled();
    });

    it('should throw BadRequestException when user is NOT enrolled', async () => {
      mockedAxios.get.mockResolvedValue({
        data: { data: { isEnrolled: false } },
      });

      await expect(service.createReview(createDto)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockPrisma.review.create).not.toHaveBeenCalled();
    });

    it('should throw ConflictException for duplicate review', async () => {
      mockedAxios.get.mockResolvedValue({
        data: { data: { isEnrolled: true } },
      });
      mockPrisma.review.findUnique.mockResolvedValue(createMockReview());

      await expect(service.createReview(createDto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should gracefully allow review if enrollment service is unavailable', async () => {
      mockedAxios.get.mockRejectedValue(new Error('Connection refused'));
      mockPrisma.review.findUnique.mockResolvedValue(null);
      mockPrisma.review.create.mockResolvedValue(createMockReview());

      const result = await service.createReview(createDto);

      expect(result.success).toBe(true);
    });

    it('should publish REVIEW_CREATED event to Kafka', async () => {
      mockedAxios.get.mockResolvedValue({
        data: { data: { isEnrolled: true } },
      });
      mockPrisma.review.findUnique.mockResolvedValue(null);
      mockPrisma.review.create.mockResolvedValue(createMockReview());

      await service.createReview(createDto);

      expect(kafkaService.publish).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          reviewId: 'review-1',
          userId: 'user-1',
          courseId: 'course-1',
          rating: 5,
        }),
      );
    });
  });

  // ─── getCourseReviews ─────────────────────────────────────────────────

  describe('getCourseReviews', () => {
    it('should return paginated approved reviews sorted by recent', async () => {
      const reviews = [
        createMockReview({ id: 'r1' }),
        createMockReview({ id: 'r2', rating: 4 }),
      ];
      mockPrisma.review.findMany.mockResolvedValue(reviews);
      mockPrisma.review.count.mockResolvedValue(2);

      const result = await service.getCourseReviews('course-1', {
        page: 1,
        limit: 10,
        sortBy: 'recent',
      });

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
      expect(result.meta.total).toBe(2);
      expect(result.meta.page).toBe(1);
    });

    it('should sort by rating when requested', async () => {
      mockPrisma.review.findMany.mockResolvedValue([]);
      mockPrisma.review.count.mockResolvedValue(0);

      await service.getCourseReviews('course-1', {
        page: 1,
        limit: 10,
        sortBy: 'rating',
      });

      expect(mockPrisma.review.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { rating: 'desc' },
        }),
      );
    });

    it('should sort by helpful count when requested', async () => {
      mockPrisma.review.findMany.mockResolvedValue([]);
      mockPrisma.review.count.mockResolvedValue(0);

      await service.getCourseReviews('course-1', {
        page: 1,
        limit: 10,
        sortBy: 'helpful',
      });

      expect(mockPrisma.review.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { helpfulCount: 'desc' },
        }),
      );
    });

    it('should filter by isApproved=true', async () => {
      mockPrisma.review.findMany.mockResolvedValue([]);
      mockPrisma.review.count.mockResolvedValue(0);

      await service.getCourseReviews('course-1', {
        page: 1,
        limit: 10,
        sortBy: 'recent',
      });

      expect(mockPrisma.review.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { courseId: 'course-1', isApproved: true },
        }),
      );
    });

    it('should calculate totalPages correctly', async () => {
      mockPrisma.review.findMany.mockResolvedValue([]);
      mockPrisma.review.count.mockResolvedValue(25);

      const result = await service.getCourseReviews('course-1', {
        page: 1,
        limit: 10,
        sortBy: 'recent',
      });

      expect(result.meta.totalPages).toBe(3);
    });
  });

  // ─── getReviewStats ───────────────────────────────────────────────────

  describe('getReviewStats', () => {
    it('should return rating distribution and average for a course', async () => {
      const reviews = [
        { rating: 5 },
        { rating: 5 },
        { rating: 4 },
        { rating: 3 },
        { rating: 1 },
      ];
      mockPrisma.review.findMany.mockResolvedValue(reviews);

      const result = await service.getReviewStats('course-1');

      expect(result.success).toBe(true);
      expect(result.data.totalReviews).toBe(5);
      expect(result.data.averageRating).toBe(3.6); // (5+5+4+3+1)/5 = 3.6
      expect(result.data.distribution).toEqual({
        1: 1,
        2: 0,
        3: 1,
        4: 1,
        5: 2,
      });
    });

    it('should return zeros when no reviews exist', async () => {
      mockPrisma.review.findMany.mockResolvedValue([]);

      const result = await service.getReviewStats('course-1');

      expect(result.data.averageRating).toBe(0);
      expect(result.data.totalReviews).toBe(0);
      expect(result.data.distribution).toEqual({
        1: 0,
        2: 0,
        3: 0,
        4: 0,
        5: 0,
      });
    });

    it('should only consider approved reviews', async () => {
      mockPrisma.review.findMany.mockResolvedValue([{ rating: 5 }]);

      await service.getReviewStats('course-1');

      expect(mockPrisma.review.findMany).toHaveBeenCalledWith({
        where: { courseId: 'course-1', isApproved: true },
        select: { rating: true },
      });
    });

    it('should round averageRating to 1 decimal place', async () => {
      const reviews = [{ rating: 5 }, { rating: 4 }, { rating: 4 }];
      mockPrisma.review.findMany.mockResolvedValue(reviews);

      const result = await service.getReviewStats('course-1');

      // (5+4+4)/3 = 4.3333... → 4.3
      expect(result.data.averageRating).toBe(4.3);
    });
  });

  // ─── getReviewById ────────────────────────────────────────────────────

  describe('getReviewById', () => {
    it('should return review by ID', async () => {
      mockPrisma.review.findUnique.mockResolvedValue(createMockReview());

      const result = await service.getReviewById('review-1');

      expect(result.success).toBe(true);
      expect(result.data.id).toBe('review-1');
    });

    it('should throw NotFoundException if not found', async () => {
      mockPrisma.review.findUnique.mockResolvedValue(null);

      await expect(service.getReviewById('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ─── updateReview ─────────────────────────────────────────────────────

  describe('updateReview', () => {
    it('should update review fields', async () => {
      mockPrisma.review.findUnique.mockResolvedValue(createMockReview());
      mockPrisma.review.update.mockResolvedValue(
        createMockReview({ rating: 4, comment: 'Updated comment' }),
      );

      const result = await service.updateReview('review-1', {
        rating: 4,
        comment: 'Updated comment',
      });

      expect(result.success).toBe(true);
      expect(result.data.rating).toBe(4);
    });

    it('should throw NotFoundException if review does not exist', async () => {
      mockPrisma.review.findUnique.mockResolvedValue(null);

      await expect(
        service.updateReview('nonexistent', { rating: 3 }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── deleteReview ─────────────────────────────────────────────────────

  describe('deleteReview', () => {
    it('should delete review and associated helpful records', async () => {
      mockPrisma.review.findUnique.mockResolvedValue(createMockReview());
      mockPrisma.reviewHelpful.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.review.delete.mockResolvedValue({});

      const result = await service.deleteReview('review-1');

      expect(result.success).toBe(true);
      expect(mockPrisma.reviewHelpful.deleteMany).toHaveBeenCalledWith({
        where: { reviewId: 'review-1' },
      });
      expect(mockPrisma.review.delete).toHaveBeenCalledWith({
        where: { id: 'review-1' },
      });
    });

    it('should throw NotFoundException if review not found', async () => {
      mockPrisma.review.findUnique.mockResolvedValue(null);

      await expect(service.deleteReview('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
