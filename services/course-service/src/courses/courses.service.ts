import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaService } from '../kafka/kafka.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { QueryCoursesDto, CourseSortBy } from './dto/query-courses.dto';
import { CreateSectionDto, UpdateSectionDto, ReorderSectionsDto } from './dto/create-section.dto';
import { KAFKA_TOPICS } from '@elearning/shared';
import slugify from 'slugify';

@Injectable()
export class CoursesService implements OnModuleInit {
  private readonly logger = new Logger(CoursesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly kafkaService: KafkaService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.subscribeToKafkaEvents();
  }

  // ─── Kafka Consumers ────────────────────────────────────────────────────

  private async subscribeToKafkaEvents(): Promise<void> {
    try {
      await this.kafkaService.subscribe(
        [KAFKA_TOPICS.ENROLLMENT_CREATED, KAFKA_TOPICS.REVIEW_CREATED],
        async ({ topic, message }) => {
          this.logger.log(`Received Kafka message on topic "${topic}"`);

          if (topic === KAFKA_TOPICS.ENROLLMENT_CREATED) {
            await this.handleEnrollmentCreated(message);
          } else if (topic === KAFKA_TOPICS.REVIEW_CREATED) {
            await this.handleReviewCreated(message);
          }
        },
      );
      this.logger.log('Subscribed to Kafka topics: ENROLLMENT_CREATED, REVIEW_CREATED');
    } catch (error) {
      this.logger.error('Failed to subscribe to Kafka events', error);
    }
  }

  private async handleEnrollmentCreated(
    message: Record<string, unknown>,
  ): Promise<void> {
    const courseId = message.courseId as string;
    if (!courseId) {
      this.logger.warn('ENROLLMENT_CREATED message missing courseId');
      return;
    }

    try {
      await this.prisma.course.update({
        where: { id: courseId },
        data: { totalStudents: { increment: 1 } },
      });
      this.logger.log(`Incremented totalStudents for course "${courseId}"`);
    } catch (error) {
      this.logger.error(`Failed to increment totalStudents for course "${courseId}"`, error);
    }
  }

  private async handleReviewCreated(
    message: Record<string, unknown>,
  ): Promise<void> {
    const courseId = message.courseId as string;
    const rating = message.rating as number;
    if (!courseId || rating === undefined) {
      this.logger.warn('REVIEW_CREATED message missing courseId or rating');
      return;
    }

    try {
      const course = await this.prisma.course.findUnique({
        where: { id: courseId },
        select: { averageRating: true, totalReviews: true },
      });

      if (!course) {
        this.logger.warn(`Course "${courseId}" not found for review update`);
        return;
      }

      const currentAvg = Number(course.averageRating);
      const currentTotal = course.totalReviews;
      const newTotal = currentTotal + 1;
      const newAverage = ((currentAvg * currentTotal) + rating) / newTotal;

      await this.prisma.course.update({
        where: { id: courseId },
        data: {
          averageRating: Math.round(newAverage * 100) / 100,
          totalReviews: newTotal,
        },
      });
      this.logger.log(
        `Updated averageRating to ${newAverage.toFixed(2)} for course "${courseId}" (${newTotal} reviews)`,
      );
    } catch (error) {
      this.logger.error(`Failed to update rating for course "${courseId}"`, error);
    }
  }

  // ─── Course CRUD ─────────────────────────────────────────────────────────

  async createCourse(dto: CreateCourseDto, instructorId: string) {
    // Generate unique slug
    let slug = slugify(dto.title, { lower: true, strict: true });
    const existingSlug = await this.prisma.course.findUnique({
      where: { slug },
    });
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString(36)}`;
    }

    // Validate category exists if provided
    if (dto.categoryId) {
      const category = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
      });
      if (!category) {
        throw new BadRequestException('Category not found');
      }
    }

    const course = await this.prisma.course.create({
      data: {
        title: dto.title,
        slug,
        description: dto.description,
        shortDescription: dto.shortDescription,
        thumbnail: dto.thumbnail,
        price: dto.price,
        discountPrice: dto.discountPrice,
        currency: dto.currency ?? 'USD',
        categoryId: dto.categoryId,
        instructorId,
        level: dto.level ?? 'ALL_LEVELS',
        language: dto.language ?? 'en',
        requirements: dto.requirements ?? [],
        whatYouWillLearn: dto.whatYouWillLearn ?? [],
        tags: dto.tags ?? [],
      },
      include: {
        category: true,
        sections: { orderBy: { order: 'asc' } },
      },
    });

    // Update category courses count
    if (dto.categoryId) {
      await this.prisma.category.update({
        where: { id: dto.categoryId },
        data: { coursesCount: { increment: 1 } },
      });
    }

    // Publish Kafka event
    await this.kafkaService.publish(KAFKA_TOPICS.COURSE_CREATED, {
      courseId: course.id,
      title: course.title,
      slug: course.slug,
      instructorId: course.instructorId,
      categoryId: course.categoryId,
      price: Number(course.price),
      status: course.status,
      createdAt: course.createdAt,
    }, course.id);

    this.logger.log(`Course created: "${course.title}" (${course.id})`);
    return { message: 'Course created successfully', data: course };
  }

  async listCourses(query: QueryCoursesDto) {
    const {
      page = 1,
      limit = 10,
      search,
      categoryId,
      categorySlug,
      level,
      minPrice,
      maxPrice,
      language,
      instructorId,
      sortBy = CourseSortBy.LATEST,
    } = query;

    const skip = (page - 1) * limit;

    // Build where clause — only published courses for public listing
    const where: any = {
      status: 'PUBLISHED',
    };

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { tags: { has: search.toLowerCase() } },
      ];
    }

    if (categoryId) {
      where.categoryId = categoryId;
    }

    if (categorySlug) {
      const category = await this.prisma.category.findUnique({
        where: { slug: categorySlug },
      });
      if (category) {
        where.categoryId = category.id;
      }
    }

    if (level) {
      where.level = level;
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined) {
        where.price.gte = minPrice;
      }
      if (maxPrice !== undefined) {
        where.price.lte = maxPrice;
      }
    }

    if (language) {
      where.language = language;
    }

    if (instructorId) {
      where.instructorId = instructorId;
    }

    // Build orderBy
    let orderBy: any;
    switch (sortBy) {
      case CourseSortBy.POPULAR:
        orderBy = { totalStudents: 'desc' };
        break;
      case CourseSortBy.RATING:
        orderBy = { averageRating: 'desc' };
        break;
      case CourseSortBy.PRICE_LOW:
        orderBy = { price: 'asc' };
        break;
      case CourseSortBy.PRICE_HIGH:
        orderBy = { price: 'desc' };
        break;
      case CourseSortBy.LATEST:
      default:
        orderBy = { createdAt: 'desc' };
        break;
    }

    const [courses, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          category: true,
          sections: {
            orderBy: { order: 'asc' },
            select: { id: true, title: true, order: true, lessonsCount: true },
          },
        },
      }),
      this.prisma.course.count({ where }),
    ]);

    return {
      data: courses,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
    };
  }

  async getMyCourses(instructorId: string, query: QueryCoursesDto) {
    const { page = 1, limit = 10, search, sortBy = CourseSortBy.LATEST } = query;
    const skip = (page - 1) * limit;

    const where: any = {
      instructorId,
    };

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Build orderBy
    let orderBy: any;
    switch (sortBy) {
      case CourseSortBy.POPULAR:
        orderBy = { totalStudents: 'desc' };
        break;
      case CourseSortBy.RATING:
        orderBy = { averageRating: 'desc' };
        break;
      case CourseSortBy.PRICE_LOW:
        orderBy = { price: 'asc' };
        break;
      case CourseSortBy.PRICE_HIGH:
        orderBy = { price: 'desc' };
        break;
      case CourseSortBy.LATEST:
      default:
        orderBy = { createdAt: 'desc' };
        break;
    }

    const [courses, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          category: true,
          sections: {
            orderBy: { order: 'asc' },
            select: { id: true, title: true, order: true, lessonsCount: true },
          },
        },
      }),
      this.prisma.course.count({ where }),
    ]);

    return {
      data: courses,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
    };
  }

  async getCourseByIdOrSlug(idOrSlug: string) {
    // Determine if it's a UUID or slug
    const isUUID =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);

    const course = await this.prisma.course.findFirst({
      where: isUUID ? { id: idOrSlug } : { slug: idOrSlug },
      include: {
        category: true,
        sections: {
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    return { data: course };
  }

  async updateCourse(id: string, dto: UpdateCourseDto, userId: string) {
    const course = await this.prisma.course.findUnique({ where: { id } });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    // Only the instructor who owns the course can update (admin bypass handled at gateway)
    if (course.instructorId !== userId) {
      throw new ForbiddenException('You can only update your own courses');
    }

    // If title changes, regenerate slug
    const updateData: any = { ...dto };
    if (dto.title && dto.title !== course.title) {
      let newSlug = slugify(dto.title, { lower: true, strict: true });
      const existing = await this.prisma.course.findFirst({
        where: { slug: newSlug, id: { not: id } },
      });
      if (existing) {
        newSlug = `${newSlug}-${Date.now().toString(36)}`;
      }
      updateData.slug = newSlug;
    }

    // Handle category change
    if (dto.categoryId && dto.categoryId !== course.categoryId) {
      const newCategory = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
      });
      if (!newCategory) {
        throw new BadRequestException('Category not found');
      }

      // Decrement old category count
      if (course.categoryId) {
        await this.prisma.category.update({
          where: { id: course.categoryId },
          data: { coursesCount: { decrement: 1 } },
        });
      }
      // Increment new category count
      await this.prisma.category.update({
        where: { id: dto.categoryId },
        data: { coursesCount: { increment: 1 } },
      });
    }

    const updated = await this.prisma.course.update({
      where: { id },
      data: updateData,
      include: {
        category: true,
        sections: { orderBy: { order: 'asc' } },
      },
    });

    // Publish Kafka event
    await this.kafkaService.publish(KAFKA_TOPICS.COURSE_UPDATED, {
      courseId: updated.id,
      title: updated.title,
      slug: updated.slug,
      instructorId: updated.instructorId,
      categoryId: updated.categoryId,
      price: Number(updated.price),
      status: updated.status,
      updatedAt: updated.updatedAt,
    }, updated.id);

    this.logger.log(`Course updated: "${updated.title}" (${updated.id})`);
    return { message: 'Course updated successfully', data: updated };
  }

  async deleteCourse(id: string, userId: string) {
    const course = await this.prisma.course.findUnique({ where: { id } });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    // Soft delete: change status to ARCHIVED
    const archived = await this.prisma.course.update({
      where: { id },
      data: { status: 'ARCHIVED' },
    });

    // Decrement category count if applicable
    if (course.categoryId && course.status === 'PUBLISHED') {
      await this.prisma.category.update({
        where: { id: course.categoryId },
        data: { coursesCount: { decrement: 1 } },
      });
    }

    // Publish Kafka event
    await this.kafkaService.publish(KAFKA_TOPICS.COURSE_DELETED, {
      courseId: archived.id,
      title: archived.title,
      instructorId: archived.instructorId,
      deletedBy: userId,
      deletedAt: new Date(),
    }, archived.id);

    this.logger.log(`Course archived: "${archived.title}" (${archived.id})`);
    return { message: 'Course archived successfully' };
  }

  async publishCourse(id: string, userId: string) {
    const course = await this.prisma.course.findUnique({
      where: { id },
      include: { sections: true },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (course.instructorId !== userId) {
      throw new ForbiddenException('You can only publish your own courses');
    }

    if (course.status === 'PUBLISHED') {
      throw new BadRequestException('Course is already published');
    }

    if (course.status === 'ARCHIVED') {
      throw new BadRequestException('Cannot publish an archived course');
    }

    // Validate the course has at least one section
    if (course.sections.length === 0) {
      throw new BadRequestException(
        'Course must have at least one section before publishing',
      );
    }

    // Validate required fields
    if (!course.description || course.description.trim().length === 0) {
      throw new BadRequestException('Course must have a description before publishing');
    }

    const published = await this.prisma.course.update({
      where: { id },
      data: { status: 'PUBLISHED' },
      include: {
        category: true,
        sections: { orderBy: { order: 'asc' } },
      },
    });

    // Publish Kafka event
    await this.kafkaService.publish(KAFKA_TOPICS.COURSE_UPDATED, {
      courseId: published.id,
      title: published.title,
      slug: published.slug,
      instructorId: published.instructorId,
      categoryId: published.categoryId,
      price: Number(published.price),
      status: published.status,
      publishedAt: new Date(),
    }, published.id);

    this.logger.log(`Course published: "${published.title}" (${published.id})`);
    return { message: 'Course published successfully', data: published };
  }

  // ─── Section CRUD ────────────────────────────────────────────────────────

  async addSection(courseId: string, dto: CreateSectionDto, userId: string) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (course.instructorId !== userId) {
      throw new ForbiddenException('You can only add sections to your own courses');
    }

    // Determine order: if not provided, append at the end
    let order = dto.order;
    if (order === undefined) {
      const lastSection = await this.prisma.section.findFirst({
        where: { courseId },
        orderBy: { order: 'desc' },
      });
      order = lastSection ? lastSection.order + 1 : 0;
    }

    const section = await this.prisma.section.create({
      data: {
        title: dto.title,
        courseId,
        order,
      },
    });

    this.logger.log(`Section added: "${section.title}" to course "${courseId}"`);
    return { message: 'Section created successfully', data: section };
  }

  async updateSection(
    courseId: string,
    sectionId: string,
    dto: UpdateSectionDto,
    userId: string,
  ) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (course.instructorId !== userId) {
      throw new ForbiddenException('You can only update sections of your own courses');
    }

    const section = await this.prisma.section.findFirst({
      where: { id: sectionId, courseId },
    });
    if (!section) {
      throw new NotFoundException('Section not found in this course');
    }

    const updated = await this.prisma.section.update({
      where: { id: sectionId },
      data: {
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.order !== undefined && { order: dto.order }),
      },
    });

    this.logger.log(`Section updated: "${updated.title}" (${sectionId})`);
    return { message: 'Section updated successfully', data: updated };
  }

  async deleteSection(courseId: string, sectionId: string, userId: string) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (course.instructorId !== userId) {
      throw new ForbiddenException('You can only delete sections of your own courses');
    }

    const section = await this.prisma.section.findFirst({
      where: { id: sectionId, courseId },
    });
    if (!section) {
      throw new NotFoundException('Section not found in this course');
    }

    await this.prisma.section.delete({ where: { id: sectionId } });

    // Reorder remaining sections
    const remainingSections = await this.prisma.section.findMany({
      where: { courseId },
      orderBy: { order: 'asc' },
    });

    await Promise.all(
      remainingSections.map((s: any, index: number) =>
        this.prisma.section.update({
          where: { id: s.id },
          data: { order: index },
        }),
      ),
    );

    this.logger.log(`Section deleted: "${section.title}" (${sectionId}) from course "${courseId}"`);
    return { message: 'Section deleted successfully' };
  }

  async reorderSections(courseId: string, dto: ReorderSectionsDto, userId: string) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (course.instructorId !== userId) {
      throw new ForbiddenException('You can only reorder sections of your own courses');
    }

    // Validate all section IDs belong to this course
    const sections = await this.prisma.section.findMany({
      where: { courseId },
    });

    const existingIds = new Set(sections.map((s: any) => s.id));
    for (const sectionId of dto.sectionIds) {
      if (!existingIds.has(sectionId)) {
        throw new BadRequestException(
          `Section "${sectionId}" does not belong to this course`,
        );
      }
    }

    // Update order for each section
    await Promise.all(
      dto.sectionIds.map((sectionId, index) =>
        this.prisma.section.update({
          where: { id: sectionId },
          data: { order: index },
        }),
      ),
    );

    // Fetch updated sections
    const updatedSections = await this.prisma.section.findMany({
      where: { courseId },
      orderBy: { order: 'asc' },
    });

    this.logger.log(`Sections reordered for course "${courseId}"`);
    return { message: 'Sections reordered successfully', data: updatedSections };
  }
}
