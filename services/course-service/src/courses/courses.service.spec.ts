import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { CoursesService } from './courses.service';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaService } from '../kafka/kafka.service';
import { CourseSortBy } from './dto/query-courses.dto';

describe('CoursesService', () => {
  let service: CoursesService;
  let prisma: any;
  let kafkaService: any;

  const mockPrisma = {
    course: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    category: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    section: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  const mockKafkaService = {
    publish: jest.fn().mockResolvedValue(undefined),
    subscribe: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CoursesService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: KafkaService, useValue: mockKafkaService },
      ],
    }).compile();

    service = module.get<CoursesService>(CoursesService);
    prisma = module.get(PrismaService);
    kafkaService = module.get(KafkaService);
  });

  // ─── Helper Factories ──────────────────────────────────────────────────

  const createMockCourse = (overrides = {}) => ({
    id: 'course-1',
    title: 'TypeScript Masterclass',
    slug: 'typescript-masterclass',
    description: 'A comprehensive TypeScript course with hands-on projects',
    shortDescription: 'Learn TypeScript',
    thumbnail: 'https://example.com/thumb.jpg',
    price: 29.99,
    discountPrice: null,
    currency: 'USD',
    categoryId: 'cat-1',
    instructorId: 'instructor-1',
    level: 'ALL_LEVELS',
    language: 'en',
    status: 'DRAFT',
    requirements: ['Basic JS'],
    whatYouWillLearn: ['TypeScript basics'],
    tags: ['typescript'],
    totalStudents: 0,
    averageRating: 0,
    totalReviews: 0,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
    category: { id: 'cat-1', name: 'Programming', slug: 'programming' },
    sections: [],
    ...overrides,
  });

  // ─── createCourse ─────────────────────────────────────────────────────

  describe('createCourse', () => {
    const dto = {
      title: 'TypeScript Masterclass',
      description: 'A comprehensive TypeScript course with hands-on projects',
      price: 29.99,
      categoryId: 'cat-1',
    };

    it('should create a course with unique slug', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(null); // no slug collision
      mockPrisma.category.findUnique.mockResolvedValue({ id: 'cat-1', name: 'Programming' });
      const createdCourse = createMockCourse();
      mockPrisma.course.create.mockResolvedValue(createdCourse);
      mockPrisma.category.update.mockResolvedValue({});

      const result = await service.createCourse(dto as any, 'instructor-1');

      expect(result.message).toBe('Course created successfully');
      expect(result.data).toBeDefined();
      expect(mockPrisma.course.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            title: 'TypeScript Masterclass',
            instructorId: 'instructor-1',
          }),
        }),
      );
      expect(kafkaService.publish).toHaveBeenCalled();
    });

    it('should generate unique slug if slug already exists', async () => {
      // First call: slug collision check returns existing course
      mockPrisma.course.findUnique.mockResolvedValue({ id: 'other-course' });
      mockPrisma.category.findUnique.mockResolvedValue({ id: 'cat-1' });
      mockPrisma.course.create.mockResolvedValue(createMockCourse({ slug: 'typescript-masterclass-abc123' }));
      mockPrisma.category.update.mockResolvedValue({});

      const result = await service.createCourse(dto as any, 'instructor-1');

      expect(result.data).toBeDefined();
    });

    it('should throw BadRequestException for invalid category', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(null);
      mockPrisma.category.findUnique.mockResolvedValue(null);

      await expect(
        service.createCourse(dto as any, 'instructor-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should increment category coursesCount', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(null);
      mockPrisma.category.findUnique.mockResolvedValue({ id: 'cat-1' });
      mockPrisma.course.create.mockResolvedValue(createMockCourse());
      mockPrisma.category.update.mockResolvedValue({});

      await service.createCourse(dto as any, 'instructor-1');

      expect(mockPrisma.category.update).toHaveBeenCalledWith({
        where: { id: 'cat-1' },
        data: { coursesCount: { increment: 1 } },
      });
    });
  });

  // ─── listCourses ──────────────────────────────────────────────────────

  describe('listCourses', () => {
    it('should return paginated published courses', async () => {
      const courses = [createMockCourse({ status: 'PUBLISHED' })];
      mockPrisma.course.findMany.mockResolvedValue(courses);
      mockPrisma.course.count.mockResolvedValue(1);

      const result = await service.listCourses({ page: 1, limit: 10 });

      expect(result.data).toHaveLength(1);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
    });

    it('should apply search filter', async () => {
      mockPrisma.course.findMany.mockResolvedValue([]);
      mockPrisma.course.count.mockResolvedValue(0);

      await service.listCourses({
        page: 1,
        limit: 10,
        search: 'typescript',
      });

      expect(mockPrisma.course.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({ title: { contains: 'typescript', mode: 'insensitive' } }),
            ]),
          }),
        }),
      );
    });

    it('should filter by categoryId', async () => {
      mockPrisma.course.findMany.mockResolvedValue([]);
      mockPrisma.course.count.mockResolvedValue(0);

      await service.listCourses({
        page: 1,
        limit: 10,
        categoryId: 'cat-1',
      });

      expect(mockPrisma.course.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ categoryId: 'cat-1' }),
        }),
      );
    });

    it('should filter by price range', async () => {
      mockPrisma.course.findMany.mockResolvedValue([]);
      mockPrisma.course.count.mockResolvedValue(0);

      await service.listCourses({
        page: 1,
        limit: 10,
        minPrice: 10,
        maxPrice: 50,
      });

      expect(mockPrisma.course.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            price: { gte: 10, lte: 50 },
          }),
        }),
      );
    });

    it('should sort by rating when sortBy=rating', async () => {
      mockPrisma.course.findMany.mockResolvedValue([]);
      mockPrisma.course.count.mockResolvedValue(0);

      await service.listCourses({
        page: 1,
        limit: 10,
        sortBy: CourseSortBy.RATING,
      });

      expect(mockPrisma.course.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { averageRating: 'desc' },
        }),
      );
    });

    it('should compute pagination meta correctly', async () => {
      mockPrisma.course.findMany.mockResolvedValue(Array(10).fill(createMockCourse()));
      mockPrisma.course.count.mockResolvedValue(25);

      const result = await service.listCourses({ page: 2, limit: 10 });

      expect(result.meta).toEqual({
        total: 25,
        page: 2,
        limit: 10,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });
  });

  // ─── getCourseByIdOrSlug ──────────────────────────────────────────────

  describe('getCourseByIdOrSlug', () => {
    it('should find course by UUID', async () => {
      const uuid = '550e8400-e29b-41d4-a716-446655440000';
      mockPrisma.course.findFirst.mockResolvedValue(createMockCourse({ id: uuid }));

      const result = await service.getCourseByIdOrSlug(uuid);

      expect(result.data.id).toBe(uuid);
      expect(mockPrisma.course.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: uuid },
        }),
      );
    });

    it('should find course by slug', async () => {
      mockPrisma.course.findFirst.mockResolvedValue(
        createMockCourse({ slug: 'typescript-masterclass' }),
      );

      const result = await service.getCourseByIdOrSlug('typescript-masterclass');

      expect(result.data.slug).toBe('typescript-masterclass');
      expect(mockPrisma.course.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { slug: 'typescript-masterclass' },
        }),
      );
    });

    it('should throw NotFoundException if not found', async () => {
      mockPrisma.course.findFirst.mockResolvedValue(null);

      await expect(service.getCourseByIdOrSlug('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ─── updateCourse ─────────────────────────────────────────────────────

  describe('updateCourse', () => {
    it('should update course by the owning instructor', async () => {
      const course = createMockCourse();
      mockPrisma.course.findUnique.mockResolvedValue(course);
      mockPrisma.course.update.mockResolvedValue({
        ...course,
        title: 'Updated Title',
      });

      const result = await service.updateCourse(
        'course-1',
        { title: 'Updated Title' } as any,
        'instructor-1',
      );

      expect(result.message).toBe('Course updated successfully');
    });

    it('should throw ForbiddenException if not the owner', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(createMockCourse());

      await expect(
        service.updateCourse('course-1', { title: 'X' } as any, 'other-instructor'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException if course does not exist', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(null);

      await expect(
        service.updateCourse('nonexistent', {} as any, 'instructor-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should regenerate slug when title changes', async () => {
      const course = createMockCourse();
      mockPrisma.course.findUnique.mockResolvedValue(course);
      mockPrisma.course.findFirst.mockResolvedValue(null); // no slug collision
      mockPrisma.course.update.mockResolvedValue({ ...course, title: 'New Title', slug: 'new-title' });

      await service.updateCourse(
        'course-1',
        { title: 'New Title' } as any,
        'instructor-1',
      );

      expect(mockPrisma.course.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ slug: 'new-title' }),
        }),
      );
    });
  });

  // ─── publishCourse ────────────────────────────────────────────────────

  describe('publishCourse', () => {
    it('should publish a draft course with sections and description', async () => {
      const course = createMockCourse({
        status: 'DRAFT',
        sections: [{ id: 's1', title: 'Section 1' }],
      });
      mockPrisma.course.findUnique.mockResolvedValue(course);
      mockPrisma.course.update.mockResolvedValue({
        ...course,
        status: 'PUBLISHED',
      });

      const result = await service.publishCourse('course-1', 'instructor-1');

      expect(result.message).toBe('Course published successfully');
      expect(mockPrisma.course.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'PUBLISHED' },
        }),
      );
    });

    it('should throw BadRequestException if course has no sections', async () => {
      const course = createMockCourse({ status: 'DRAFT', sections: [] });
      mockPrisma.course.findUnique.mockResolvedValue(course);

      await expect(
        service.publishCourse('course-1', 'instructor-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if already published', async () => {
      const course = createMockCourse({
        status: 'PUBLISHED',
        sections: [{ id: 's1' }],
      });
      mockPrisma.course.findUnique.mockResolvedValue(course);

      await expect(
        service.publishCourse('course-1', 'instructor-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if course has no description', async () => {
      const course = createMockCourse({
        status: 'DRAFT',
        description: '',
        sections: [{ id: 's1' }],
      });
      mockPrisma.course.findUnique.mockResolvedValue(course);

      await expect(
        service.publishCourse('course-1', 'instructor-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ForbiddenException if not the instructor', async () => {
      const course = createMockCourse({
        status: 'DRAFT',
        sections: [{ id: 's1' }],
      });
      mockPrisma.course.findUnique.mockResolvedValue(course);

      await expect(
        service.publishCourse('course-1', 'other-user'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException if course not found', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(null);

      await expect(
        service.publishCourse('nonexistent', 'instructor-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── Section CRUD ─────────────────────────────────────────────────────

  describe('addSection', () => {
    it('should add a section to owned course', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(createMockCourse());
      mockPrisma.section.findFirst.mockResolvedValue(null); // no existing sections
      mockPrisma.section.create.mockResolvedValue({
        id: 's1',
        title: 'Getting Started',
        courseId: 'course-1',
        order: 0,
      });

      const result = await service.addSection(
        'course-1',
        { title: 'Getting Started' },
        'instructor-1',
      );

      expect(result.message).toBe('Section created successfully');
      expect(result.data.title).toBe('Getting Started');
    });

    it('should throw ForbiddenException if not course owner', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(createMockCourse());

      await expect(
        service.addSection('course-1', { title: 'Section' }, 'other-user'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException if course not found', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(null);

      await expect(
        service.addSection('missing', { title: 'Section' }, 'instructor-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateSection', () => {
    it('should update section title', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(createMockCourse());
      mockPrisma.section.findFirst.mockResolvedValue({
        id: 's1',
        title: 'Old Title',
        courseId: 'course-1',
      });
      mockPrisma.section.update.mockResolvedValue({
        id: 's1',
        title: 'New Title',
      });

      const result = await service.updateSection(
        'course-1',
        's1',
        { title: 'New Title' },
        'instructor-1',
      );

      expect(result.message).toBe('Section updated successfully');
    });

    it('should throw NotFoundException if section not found in course', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(createMockCourse());
      mockPrisma.section.findFirst.mockResolvedValue(null);

      await expect(
        service.updateSection('course-1', 'missing-section', { title: 'X' }, 'instructor-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteSection', () => {
    it('should delete a section and reorder remaining', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(createMockCourse());
      mockPrisma.section.findFirst.mockResolvedValue({
        id: 's1',
        title: 'Section to delete',
        courseId: 'course-1',
      });
      mockPrisma.section.delete.mockResolvedValue({});
      mockPrisma.section.findMany.mockResolvedValue([
        { id: 's2', order: 1 },
        { id: 's3', order: 2 },
      ]);
      mockPrisma.section.update.mockResolvedValue({});

      const result = await service.deleteSection('course-1', 's1', 'instructor-1');

      expect(result.message).toBe('Section deleted successfully');
      expect(mockPrisma.section.delete).toHaveBeenCalledWith({ where: { id: 's1' } });
    });
  });
});
