import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  BadRequestException,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaService } from '../kafka/kafka.service';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
import { KAFKA_TOPICS } from '@elearning/shared';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class EnrollmentsService implements OnModuleInit {
  private readonly logger = new Logger(EnrollmentsService.name);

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
        [KAFKA_TOPICS.PAYMENT_COMPLETED],
        async ({ topic, message }) => {
          this.logger.log(`Received Kafka message on topic "${topic}"`);

          if (topic === KAFKA_TOPICS.PAYMENT_COMPLETED) {
            await this.handlePaymentCompleted(message);
          }
        },
      );
      this.logger.log('Subscribed to Kafka topics: PAYMENT_COMPLETED');
    } catch (error) {
      this.logger.error('Failed to subscribe to Kafka events', error);
    }
  }

  private async handlePaymentCompleted(
    message: Record<string, unknown>,
  ): Promise<void> {
    try {
      const { userId, courseId, paymentId } = message as {
        userId: string;
        courseId: string;
        paymentId: string;
      };

      if (!userId || !courseId) {
        this.logger.warn('Invalid PAYMENT_COMPLETED message: missing userId or courseId');
        return;
      }

      // Check if enrollment already exists
      const existing = await this.prisma.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId } },
      });

      if (existing) {
        this.logger.log(
          `Enrollment already exists for user ${userId} in course ${courseId}`,
        );
        return;
      }

      await this.createEnrollment({
        userId,
        courseId,
        paymentId,
      });

      this.logger.log(
        `Auto-created enrollment for user ${userId} in course ${courseId} after payment`,
      );
    } catch (error) {
      this.logger.error('Error handling PAYMENT_COMPLETED event', error);
    }
  }

  // ─── Enrollment CRUD ────────────────────────────────────────────────────

  async createEnrollment(dto: CreateEnrollmentDto) {
    // Check for existing enrollment
    const existing = await this.prisma.enrollment.findUnique({
      where: {
        userId_courseId: { userId: dto.userId, courseId: dto.courseId },
      },
    });

    if (existing) {
      throw new ConflictException('User is already enrolled in this course');
    }

    const enrollment = await this.prisma.enrollment.create({
      data: {
        userId: dto.userId,
        courseId: dto.courseId,
        paymentId: dto.paymentId,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        status: 'ACTIVE',
      },
      include: {
        certificate: true,
      },
    });

    // Publish enrollment created event
    await this.kafkaService.publish(KAFKA_TOPICS.ENROLLMENT_CREATED, {
      enrollmentId: enrollment.id,
      userId: enrollment.userId,
      courseId: enrollment.courseId,
      paymentId: enrollment.paymentId,
      enrolledAt: enrollment.enrolledAt.toISOString(),
    });

    this.logger.log(
      `Enrollment created: ${enrollment.id} for user ${enrollment.userId} in course ${enrollment.courseId}`,
    );

    return {
      success: true,
      data: enrollment,
    };
  }

  async getMyEnrollments(
    userId: string,
    options: { page: number; limit: number; status?: string },
  ) {
    const { page, limit, status } = options;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = { userId };
    if (status) {
      where.status = status;
    }

    const [enrollments, total] = await Promise.all([
      this.prisma.enrollment.findMany({
        where,
        include: {
          certificate: true,
        },
        orderBy: { enrolledAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.enrollment.count({ where }),
    ]);

    return {
      success: true,
      data: enrollments,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getEnrollmentById(id: string) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id },
      include: {
        certificate: true,
      },
    });

    if (!enrollment) {
      throw new NotFoundException(`Enrollment with ID ${id} not found`);
    }

    return {
      success: true,
      data: enrollment,
    };
  }

  async checkEnrollment(userId: string, courseId: string) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: {
        userId_courseId: { userId, courseId },
      },
      include: {
        certificate: true,
      },
    });

    return {
      success: true,
      data: {
        isEnrolled: !!enrollment,
        enrollment: enrollment || null,
        status: enrollment?.status || null,
      },
    };
  }

  async completeEnrollment(id: string) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id },
      include: { certificate: true },
    });

    if (!enrollment) {
      throw new NotFoundException(`Enrollment with ID ${id} not found`);
    }

    if (enrollment.status === 'COMPLETED') {
      throw new BadRequestException('Enrollment is already completed');
    }

    if (enrollment.status === 'CANCELLED') {
      throw new BadRequestException('Cannot complete a cancelled enrollment');
    }

    // Generate certificate number
    const certificateNo = `CERT-${Date.now()}-${uuidv4().split('-')[0].toUpperCase()}`;

    // Update enrollment and create certificate in a transaction
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.enrollment.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
        },
      });

      const certificate = await tx.certificate.create({
        data: {
          enrollmentId: id,
          userId: enrollment.userId,
          courseId: enrollment.courseId,
          certificateNo,
        },
      });

      return { enrollment: updated, certificate };
    });

    // Publish enrollment completed event
    await this.kafkaService.publish(KAFKA_TOPICS.ENROLLMENT_COMPLETED, {
      enrollmentId: result.enrollment.id,
      userId: result.enrollment.userId,
      courseId: result.enrollment.courseId,
      certificateNo: result.certificate.certificateNo,
      completedAt: result.enrollment.completedAt?.toISOString(),
    });

    this.logger.log(
      `Enrollment ${id} completed with certificate ${certificateNo}`,
    );

    return {
      success: true,
      data: {
        ...result.enrollment,
        certificate: result.certificate,
      },
    };
  }
}
