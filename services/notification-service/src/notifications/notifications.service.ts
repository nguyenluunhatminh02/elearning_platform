import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaService } from '../kafka/kafka.service';
import { EmailService } from './email.service';
import { KAFKA_TOPICS } from '@elearning/shared';

@Injectable()
export class NotificationsService implements OnModuleInit {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly kafkaService: KafkaService,
    private readonly emailService: EmailService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.subscribeToKafkaEvents();
  }

  // ─── Kafka Consumers ────────────────────────────────────────────────────

  private async subscribeToKafkaEvents(): Promise<void> {
    try {
      await this.kafkaService.subscribe(
        [
          KAFKA_TOPICS.ENROLLMENT_CREATED,
          KAFKA_TOPICS.PAYMENT_COMPLETED,
          KAFKA_TOPICS.NOTIFICATION_SEND,
        ],
        async ({ topic, message }) => {
          this.logger.log(`Received Kafka message on topic "${topic}"`);

          switch (topic) {
            case KAFKA_TOPICS.ENROLLMENT_CREATED:
              await this.handleEnrollmentCreated(message);
              break;
            case KAFKA_TOPICS.PAYMENT_COMPLETED:
              await this.handlePaymentCompleted(message);
              break;
            case KAFKA_TOPICS.NOTIFICATION_SEND:
              await this.handleNotificationSend(message);
              break;
          }
        },
      );
      this.logger.log(
        'Subscribed to Kafka topics: ENROLLMENT_CREATED, PAYMENT_COMPLETED, NOTIFICATION_SEND',
      );
    } catch (error) {
      this.logger.error('Failed to subscribe to Kafka events', error);
    }
  }

  private async handleEnrollmentCreated(
    message: Record<string, unknown>,
  ): Promise<void> {
    try {
      const { userId, courseId, enrolledAt } = message as {
        userId: string;
        courseId: string;
        enrolledAt: string;
      };

      // Create in-app notification
      await this.createNotification({
        userId,
        type: 'ENROLLMENT',
        title: 'Enrollment Confirmed',
        message: `You have been successfully enrolled in a course. Start learning now!`,
        data: { courseId, enrolledAt },
      });

      // Send enrollment confirmation email
      await this.emailService.sendEmail({
        to: '', // In production, fetch email from user service
        subject: 'Enrollment Confirmation',
        template: 'enrollment_confirmation',
        context: { userId, courseId, enrolledAt },
      });

      this.logger.log(`Enrollment notification sent to user ${userId}`);
    } catch (error) {
      this.logger.error('Error handling ENROLLMENT_CREATED event', error);
    }
  }

  private async handlePaymentCompleted(
    message: Record<string, unknown>,
  ): Promise<void> {
    try {
      const { userId, courseId, amount, currency, paymentId } = message as {
        userId: string;
        courseId: string;
        amount: string;
        currency: string;
        paymentId: string;
      };

      // Create in-app notification
      await this.createNotification({
        userId,
        type: 'PAYMENT',
        title: 'Payment Successful',
        message: `Your payment of ${amount} ${currency} has been processed successfully.`,
        data: { courseId, paymentId, amount, currency },
      });

      // Send payment receipt email
      await this.emailService.sendEmail({
        to: '',
        subject: 'Payment Receipt',
        template: 'payment_receipt',
        context: { userId, courseId, amount, currency, paymentId },
      });

      this.logger.log(`Payment notification sent to user ${userId}`);
    } catch (error) {
      this.logger.error('Error handling PAYMENT_COMPLETED event', error);
    }
  }

  private async handleNotificationSend(
    message: Record<string, unknown>,
  ): Promise<void> {
    try {
      const { userId, type, title, body, data, sendEmail, email, emailSubject } =
        message as {
          userId: string;
          type: string;
          title: string;
          body: string;
          data?: Record<string, unknown>;
          sendEmail?: boolean;
          email?: string;
          emailSubject?: string;
        };

      await this.createNotification({
        userId,
        type: (type as 'ENROLLMENT' | 'PAYMENT' | 'COURSE_UPDATE' | 'SYSTEM' | 'ACHIEVEMENT') || 'SYSTEM',
        title,
        message: body,
        data,
      });

      if (sendEmail && email) {
        await this.emailService.sendEmail({
          to: email,
          subject: emailSubject || title,
          template: 'general',
          context: { title, body, data },
        });
      }

      this.logger.log(`General notification sent to user ${userId}`);
    } catch (error) {
      this.logger.error('Error handling NOTIFICATION_SEND event', error);
    }
  }

  // ─── Notification CRUD ──────────────────────────────────────────────────

  async createNotification(data: {
    userId: string;
    type: 'ENROLLMENT' | 'PAYMENT' | 'COURSE_UPDATE' | 'SYSTEM' | 'ACHIEVEMENT';
    title: string;
    message: string;
    data?: Record<string, unknown>;
  }) {
    const notification = await this.prisma.notification.create({
      data: {
        userId: data.userId,
        type: data.type,
        title: data.title,
        message: data.message,
        data: (data.data as any) || undefined,
      },
    });

    this.logger.debug(
      `Notification created: ${notification.id} for user ${data.userId}`,
    );

    return notification;
  }

  async getNotifications(
    userId: string,
    options: { page: number; limit: number; unreadOnly: boolean },
  ) {
    const { page, limit, unreadOnly } = options;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = { userId };
    if (unreadOnly) {
      where.isRead = false;
    }

    const [notifications, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
    ]);

    return {
      success: true,
      data: notifications,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async markAsRead(id: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id },
    });

    if (!notification) {
      throw new NotFoundException(`Notification with ID ${id} not found`);
    }

    const updated = await this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });

    return {
      success: true,
      data: updated,
    };
  }

  async markAllAsRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });

    return {
      success: true,
      data: {
        markedCount: result.count,
      },
    };
  }

  async getUnreadCount(userId: string) {
    const count = await this.prisma.notification.count({
      where: { userId, isRead: false },
    });

    return {
      success: true,
      data: { count },
    };
  }
}
