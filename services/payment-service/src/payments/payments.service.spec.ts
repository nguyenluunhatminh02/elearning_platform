import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import {
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaService } from '../kafka/kafka.service';

// Mock Stripe
const mockStripeCheckoutCreate = jest.fn();
const mockStripeWebhooksConstructEvent = jest.fn();

jest.mock('stripe', () => {
  return jest.fn().mockImplementation(() => ({
    checkout: {
      sessions: {
        create: mockStripeCheckoutCreate,
      },
    },
    webhooks: {
      constructEvent: mockStripeWebhooksConstructEvent,
    },
  }));
});

jest.mock('axios');

describe('PaymentsService', () => {
  let service: PaymentsService;
  let prisma: any;
  let kafkaService: any;

  const mockPrisma = {
    payment: {
      create: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
  };

  const mockKafkaService = {
    publish: jest.fn().mockResolvedValue(undefined),
  };

  const mockConfigService = {
    get: jest.fn((key: string, defaultValue?: any) => {
      const config: Record<string, any> = {
        STRIPE_SECRET_KEY: 'sk_test_fake',
        STRIPE_WEBHOOK_SECRET: 'whsec_test',
        PAYPAL_MODE: 'sandbox',
        PAYPAL_CLIENT_ID: 'paypal-client-id',
        PAYPAL_CLIENT_SECRET: 'paypal-client-secret',
        PAYOS_API_KEY: 'payos-api-key',
        PAYOS_CLIENT_ID: 'payos-client-id',
        PAYOS_CHECKSUM_KEY: 'payos-checksum-key',
      };
      return config[key] ?? defaultValue;
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: KafkaService, useValue: mockKafkaService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<PaymentsService>(PaymentsService);
    prisma = module.get(PrismaService);
    kafkaService = module.get(KafkaService);
  });

  // ─── Helper Data ──────────────────────────────────────────────────────

  const checkoutDto = {
    courseId: 'course-1',
    userId: 'user-1',
    courseTitle: 'TypeScript Masterclass',
    amount: 29.99,
    currency: 'USD',
    successUrl: 'http://localhost:3000/payment/success',
    cancelUrl: 'http://localhost:3000/payment/cancel',
  };

  const mockPayment = {
    id: 'payment-1',
    userId: 'user-1',
    courseId: 'course-1',
    amount: 29.99,
    currency: 'USD',
    method: 'STRIPE',
    status: 'PENDING',
    stripeSessionId: null,
    transactionId: null,
    metadata: { courseTitle: 'TypeScript Masterclass' },
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // ─── createStripeCheckout ─────────────────────────────────────────────

  describe('createStripeCheckout', () => {
    it('should create a Stripe checkout session', async () => {
      mockPrisma.payment.create.mockResolvedValue(mockPayment);
      mockStripeCheckoutCreate.mockResolvedValue({
        id: 'cs_test_session_123',
        url: 'https://checkout.stripe.com/session/cs_test_session_123',
      });
      mockPrisma.payment.update.mockResolvedValue({
        ...mockPayment,
        stripeSessionId: 'cs_test_session_123',
      });

      const result = await service.createStripeCheckout(checkoutDto);

      expect(result.success).toBe(true);
      expect(result.data.sessionId).toBe('cs_test_session_123');
      expect(result.data.url).toBe('https://checkout.stripe.com/session/cs_test_session_123');
      expect(result.data.paymentId).toBe('payment-1');

      expect(mockPrisma.payment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'user-1',
          courseId: 'course-1',
          amount: 29.99,
          method: 'STRIPE',
          status: 'PENDING',
        }),
      });

      expect(mockStripeCheckoutCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          payment_method_types: ['card'],
          mode: 'payment',
          metadata: expect.objectContaining({
            paymentId: 'payment-1',
            userId: 'user-1',
            courseId: 'course-1',
          }),
        }),
      );
    });

    it('should convert amount to cents for Stripe', async () => {
      mockPrisma.payment.create.mockResolvedValue(mockPayment);
      mockStripeCheckoutCreate.mockResolvedValue({
        id: 'cs_test',
        url: 'https://checkout.stripe.com/cs_test',
      });
      mockPrisma.payment.update.mockResolvedValue({});

      await service.createStripeCheckout(checkoutDto);

      expect(mockStripeCheckoutCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          line_items: [
            expect.objectContaining({
              price_data: expect.objectContaining({
                unit_amount: 2999, // 29.99 * 100
              }),
            }),
          ],
        }),
      );
    });

    it('should throw InternalServerErrorException on Stripe failure', async () => {
      mockPrisma.payment.create.mockResolvedValue(mockPayment);
      mockStripeCheckoutCreate.mockRejectedValue(new Error('Stripe API error'));

      await expect(service.createStripeCheckout(checkoutDto)).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  // ─── handleStripeWebhook ──────────────────────────────────────────────

  describe('handleStripeWebhook', () => {
    it('should process checkout.session.completed event', async () => {
      const session = {
        id: 'cs_test_123',
        metadata: { paymentId: 'payment-1', userId: 'user-1', courseId: 'course-1' },
      };

      mockStripeWebhooksConstructEvent.mockReturnValue({
        type: 'checkout.session.completed',
        data: { object: session },
      });

      mockPrisma.payment.update.mockResolvedValue({
        ...mockPayment,
        status: 'COMPLETED',
        transactionId: 'cs_test_123',
      });

      const result = await service.handleStripeWebhook(
        Buffer.from('raw-body'),
        'sig_test',
      );

      expect(result).toEqual({ received: true });
      expect(mockPrisma.payment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'payment-1' },
          data: { status: 'COMPLETED', transactionId: 'cs_test_123' },
        }),
      );
      expect(kafkaService.publish).toHaveBeenCalled();
    });

    it('should process checkout.session.expired event', async () => {
      const session = {
        id: 'cs_expired',
        metadata: { paymentId: 'payment-2' },
      };

      mockStripeWebhooksConstructEvent.mockReturnValue({
        type: 'checkout.session.expired',
        data: { object: session },
      });

      mockPrisma.payment.update.mockResolvedValue({
        ...mockPayment,
        id: 'payment-2',
        status: 'FAILED',
      });
      mockPrisma.payment.findUnique.mockResolvedValue({
        ...mockPayment,
        id: 'payment-2',
        status: 'FAILED',
      });

      const result = await service.handleStripeWebhook(
        Buffer.from('raw-body'),
        'sig_test',
      );

      expect(result).toEqual({ received: true });
    });

    it('should throw BadRequestException for invalid webhook signature', async () => {
      mockStripeWebhooksConstructEvent.mockImplementation(() => {
        throw new Error('Invalid signature');
      });

      await expect(
        service.handleStripeWebhook(Buffer.from('body'), 'bad-sig'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── getPaymentHistory ────────────────────────────────────────────────

  describe('getPaymentHistory', () => {
    it('should return paginated payment history', async () => {
      const payments = [
        { ...mockPayment, status: 'COMPLETED' },
        { ...mockPayment, id: 'payment-2', status: 'PENDING' },
      ];

      mockPrisma.payment.findMany.mockResolvedValue(payments);
      mockPrisma.payment.count.mockResolvedValue(2);

      const result = await service.getPaymentHistory('user-1', { page: 1, limit: 10 });

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
      expect(result.meta.total).toBe(2);
      expect(result.meta.page).toBe(1);
    });

    it('should return empty array when no payments found', async () => {
      mockPrisma.payment.findMany.mockResolvedValue([]);
      mockPrisma.payment.count.mockResolvedValue(0);

      const result = await service.getPaymentHistory('user-no-payments', {
        page: 1,
        limit: 10,
      });

      expect(result.data).toHaveLength(0);
      expect(result.meta.total).toBe(0);
    });

    it('should paginate correctly', async () => {
      mockPrisma.payment.findMany.mockResolvedValue([mockPayment]);
      mockPrisma.payment.count.mockResolvedValue(15);

      const result = await service.getPaymentHistory('user-1', { page: 2, limit: 5 });

      expect(result.meta).toEqual({
        total: 15,
        page: 2,
        limit: 5,
        totalPages: 3,
      });

      expect(mockPrisma.payment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 5,
          take: 5,
        }),
      );
    });
  });

  // ─── getPaymentById ───────────────────────────────────────────────────

  describe('getPaymentById', () => {
    it('should return payment by ID', async () => {
      mockPrisma.payment.findUnique.mockResolvedValue(mockPayment);

      const result = await service.getPaymentById('payment-1');

      expect(result.success).toBe(true);
      expect(result.data.id).toBe('payment-1');
    });

    it('should throw NotFoundException if payment not found', async () => {
      mockPrisma.payment.findUnique.mockResolvedValue(null);

      await expect(service.getPaymentById('not-found')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
