import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaService } from '../kafka/kafka.service';
import { CheckoutDto } from './dto/checkout.dto';
import { KAFKA_TOPICS } from '@elearning/shared';
import Stripe from 'stripe';
import axios from 'axios';
import * as crypto from 'crypto';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly stripe: Stripe;
  private readonly paypalBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly kafkaService: KafkaService,
    private readonly configService: ConfigService,
  ) {
    this.stripe = new Stripe(
      this.configService.get<string>('STRIPE_SECRET_KEY', ''),
      { apiVersion: '2024-04-10' as Stripe.LatestApiVersion },
    );

    const paypalMode = this.configService.get<string>('PAYPAL_MODE', 'sandbox');
    this.paypalBaseUrl =
      paypalMode === 'live'
        ? 'https://api-m.paypal.com'
        : 'https://api-m.sandbox.paypal.com';
  }

  // ─── Stripe ─────────────────────────────────────────────────────────────

  async createStripeCheckout(dto: CheckoutDto) {
    try {
      const payment = await this.prisma.payment.create({
        data: {
          userId: dto.userId,
          courseId: dto.courseId,
          amount: dto.amount,
          currency: dto.currency || 'USD',
          method: 'STRIPE',
          status: 'PENDING',
          metadata: { courseTitle: dto.courseTitle },
        },
      });

      const session = await this.stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: (dto.currency || 'USD').toLowerCase(),
              product_data: {
                name: dto.courseTitle,
                description: `Enrollment for course: ${dto.courseTitle}`,
              },
              unit_amount: Math.round(dto.amount * 100),
            },
            quantity: 1,
          },
        ],
        mode: 'payment',
        success_url: `${dto.successUrl}?session_id={CHECKOUT_SESSION_ID}&payment_id=${payment.id}`,
        cancel_url: `${dto.cancelUrl}?payment_id=${payment.id}`,
        metadata: {
          paymentId: payment.id,
          userId: dto.userId,
          courseId: dto.courseId,
        },
      });

      await this.prisma.payment.update({
        where: { id: payment.id },
        data: { stripeSessionId: session.id },
      });

      this.logger.log(`Stripe checkout session created: ${session.id}`);

      return {
        success: true,
        data: {
          paymentId: payment.id,
          sessionId: session.id,
          url: session.url,
        },
      };
    } catch (error) {
      this.logger.error('Failed to create Stripe checkout session', error);
      throw new InternalServerErrorException('Failed to create payment session');
    }
  }

  async handleStripeWebhook(rawBody: Buffer, signature: string) {
    const webhookSecret = this.configService.get<string>('STRIPE_WEBHOOK_SECRET', '');

    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(
        rawBody,
        signature,
        webhookSecret,
      );
    } catch (error) {
      this.logger.error('Stripe webhook signature verification failed', error);
      throw new BadRequestException('Invalid webhook signature');
    }

    this.logger.log(`Stripe webhook received: ${event.type}`);

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const paymentId = session.metadata?.paymentId;

      if (paymentId) {
        await this.completePayment(paymentId, session.id, 'STRIPE');
      }
    } else if (event.type === 'checkout.session.expired') {
      const session = event.data.object as Stripe.Checkout.Session;
      const paymentId = session.metadata?.paymentId;

      if (paymentId) {
        await this.failPayment(paymentId, 'Stripe checkout session expired');
      }
    }

    return { received: true };
  }

  // ─── PayPal ─────────────────────────────────────────────────────────────

  private async getPaypalAccessToken(): Promise<string> {
    const clientId = this.configService.get<string>('PAYPAL_CLIENT_ID', '');
    const clientSecret = this.configService.get<string>('PAYPAL_CLIENT_SECRET', '');

    const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

    const response = await axios.post(
      `${this.paypalBaseUrl}/v1/oauth2/token`,
      'grant_type=client_credentials',
      {
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      },
    );

    return response.data.access_token;
  }

  async createPaypalCheckout(dto: CheckoutDto) {
    try {
      const payment = await this.prisma.payment.create({
        data: {
          userId: dto.userId,
          courseId: dto.courseId,
          amount: dto.amount,
          currency: dto.currency || 'USD',
          method: 'PAYPAL',
          status: 'PENDING',
          metadata: { courseTitle: dto.courseTitle },
        },
      });

      const accessToken = await this.getPaypalAccessToken();

      const response = await axios.post(
        `${this.paypalBaseUrl}/v2/checkout/orders`,
        {
          intent: 'CAPTURE',
          purchase_units: [
            {
              reference_id: payment.id,
              description: `Enrollment for course: ${dto.courseTitle}`,
              amount: {
                currency_code: (dto.currency || 'USD').toUpperCase(),
                value: dto.amount.toFixed(2),
              },
            },
          ],
          application_context: {
            brand_name: 'ELearning Platform',
            landing_page: 'NO_PREFERENCE',
            user_action: 'PAY_NOW',
            return_url: `${dto.successUrl}?payment_id=${payment.id}`,
            cancel_url: `${dto.cancelUrl}?payment_id=${payment.id}`,
          },
        },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        },
      );

      const paypalOrderId = response.data.id;
      const approveUrl = response.data.links?.find(
        (link: { rel: string }) => link.rel === 'approve',
      )?.href;

      await this.prisma.payment.update({
        where: { id: payment.id },
        data: { paypalOrderId },
      });

      this.logger.log(`PayPal order created: ${paypalOrderId}`);

      return {
        success: true,
        data: {
          paymentId: payment.id,
          orderId: paypalOrderId,
          approveUrl,
        },
      };
    } catch (error) {
      this.logger.error('Failed to create PayPal order', error);
      throw new InternalServerErrorException('Failed to create PayPal payment');
    }
  }

  async handlePaypalWebhook(body: Record<string, unknown>) {
    try {
      const eventType = body.event_type as string;
      this.logger.log(`PayPal webhook received: ${eventType}`);

      if (eventType === 'CHECKOUT.ORDER.APPROVED' || eventType === 'PAYMENT.CAPTURE.COMPLETED') {
        const resource = body.resource as Record<string, any>;
        const supplementaryData = resource.supplementary_data as Record<string, any> | undefined;
        const paypalOrderId = (resource.id as string) || supplementaryData?.related_ids?.order_id as string;

        if (paypalOrderId) {
          const payment = await this.prisma.payment.findUnique({
            where: { paypalOrderId },
          });

          if (payment) {
            // Capture the order if event is APPROVED
            if (eventType === 'CHECKOUT.ORDER.APPROVED') {
              const accessToken = await this.getPaypalAccessToken();
              await axios.post(
                `${this.paypalBaseUrl}/v2/checkout/orders/${paypalOrderId}/capture`,
                {},
                {
                  headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                  },
                },
              );
            }

            await this.completePayment(payment.id, paypalOrderId, 'PAYPAL');
          }
        }
      }

      return { received: true };
    } catch (error) {
      this.logger.error('Error handling PayPal webhook', error);
      throw new BadRequestException('Failed to process PayPal webhook');
    }
  }

  // ─── PayOS ──────────────────────────────────────────────────────────────

  async createPayosCheckout(dto: CheckoutDto) {
    try {
      const payment = await this.prisma.payment.create({
        data: {
          userId: dto.userId,
          courseId: dto.courseId,
          amount: dto.amount,
          currency: dto.currency || 'VND',
          method: 'PAYOS',
          status: 'PENDING',
          metadata: { courseTitle: dto.courseTitle },
        },
      });

      const orderCode = Date.now();
      const payosApiKey = this.configService.get<string>('PAYOS_API_KEY', '');
      const payosClientId = this.configService.get<string>('PAYOS_CLIENT_ID', '');
      const payosChecksumKey = this.configService.get<string>('PAYOS_CHECKSUM_KEY', '');

      // Create checksum
      const amountInt = Math.round(dto.amount);
      const checksumData = `amount=${amountInt}&cancelUrl=${dto.cancelUrl}&description=${dto.courseTitle}&orderCode=${orderCode}&returnUrl=${dto.successUrl}`;
      const checksum = crypto
        .createHmac('sha256', payosChecksumKey)
        .update(checksumData)
        .digest('hex');

      const response = await axios.post(
        'https://api-merchant.payos.vn/v2/payment-requests',
        {
          orderCode,
          amount: amountInt,
          description: dto.courseTitle.substring(0, 25),
          cancelUrl: dto.cancelUrl,
          returnUrl: `${dto.successUrl}?payment_id=${payment.id}`,
          signature: checksum,
          items: [
            {
              name: dto.courseTitle.substring(0, 50),
              quantity: 1,
              price: amountInt,
            },
          ],
        },
        {
          headers: {
            'x-client-id': payosClientId,
            'x-api-key': payosApiKey,
            'Content-Type': 'application/json',
          },
        },
      );

      const payosData = response.data?.data;
      const paymentLink = payosData?.checkoutUrl;

      await this.prisma.payment.update({
        where: { id: payment.id },
        data: { payosOrderCode: orderCode.toString() },
      });

      this.logger.log(`PayOS payment link created: orderCode=${orderCode}`);

      return {
        success: true,
        data: {
          paymentId: payment.id,
          orderCode,
          paymentLink,
        },
      };
    } catch (error) {
      this.logger.error('Failed to create PayOS payment link', error);
      throw new InternalServerErrorException('Failed to create PayOS payment');
    }
  }

  async handlePayosWebhook(body: Record<string, unknown>) {
    try {
      this.logger.log('PayOS webhook received');

      const data = body.data as Record<string, unknown>;
      if (!data) {
        throw new BadRequestException('Invalid PayOS webhook data');
      }

      // Verify checksum
      const payosChecksumKey = this.configService.get<string>('PAYOS_CHECKSUM_KEY', '');
      const receivedSignature = body.signature as string;

      if (receivedSignature && payosChecksumKey) {
        const sortedKeys = Object.keys(data).sort();
        const checksumData = sortedKeys
          .map((key) => `${key}=${data[key]}`)
          .join('&');
        const expectedSignature = crypto
          .createHmac('sha256', payosChecksumKey)
          .update(checksumData)
          .digest('hex');

        if (receivedSignature !== expectedSignature) {
          this.logger.warn('PayOS webhook signature mismatch');
          throw new BadRequestException('Invalid webhook signature');
        }
      }

      const orderCode = data.orderCode?.toString();
      const code = data.code as string;

      if (orderCode) {
        const payment = await this.prisma.payment.findUnique({
          where: { payosOrderCode: orderCode },
        });

        if (payment) {
          if (code === '00') {
            await this.completePayment(payment.id, orderCode, 'PAYOS');
          } else {
            await this.failPayment(payment.id, `PayOS payment failed with code: ${code}`);
          }
        }
      }

      return { received: true };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      this.logger.error('Error handling PayOS webhook', error);
      throw new BadRequestException('Failed to process PayOS webhook');
    }
  }

  // ─── Common ─────────────────────────────────────────────────────────────

  private async completePayment(
    paymentId: string,
    transactionId: string,
    method: string,
  ): Promise<void> {
    const payment = await this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: 'COMPLETED',
        transactionId,
      },
    });

    this.logger.log(`Payment completed: ${paymentId} via ${method}`);

    // Publish PAYMENT_COMPLETED event
    await this.kafkaService.publish(KAFKA_TOPICS.PAYMENT_COMPLETED, {
      paymentId: payment.id,
      userId: payment.userId,
      courseId: payment.courseId,
      amount: payment.amount.toString(),
      currency: payment.currency,
      method: payment.method,
      transactionId,
      completedAt: new Date().toISOString(),
    });
  }

  private async failPayment(
    paymentId: string,
    reason: string,
  ): Promise<void> {
    await this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: 'FAILED',
        failureReason: reason,
      },
    });

    this.logger.log(`Payment failed: ${paymentId} - ${reason}`);

    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
    });

    if (payment) {
      await this.kafkaService.publish(KAFKA_TOPICS.PAYMENT_FAILED, {
        paymentId: payment.id,
        userId: payment.userId,
        courseId: payment.courseId,
        reason,
        failedAt: new Date().toISOString(),
      });
    }
  }

  // ─── Queries ────────────────────────────────────────────────────────────

  async getPaymentHistory(
    userId: string,
    options: { page: number; limit: number },
  ) {
    const { page, limit } = options;
    const skip = (page - 1) * limit;

    const [payments, total] = await Promise.all([
      this.prisma.payment.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.payment.count({ where: { userId } }),
    ]);

    return {
      success: true,
      data: payments,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getPaymentById(id: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
    });

    if (!payment) {
      throw new NotFoundException(`Payment with ID ${id} not found`);
    }

    return {
      success: true,
      data: payment,
    };
  }
}
