import { Injectable, HttpException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance, AxiosError } from 'axios';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly httpClient: AxiosInstance;

  constructor(private readonly configService: ConfigService) {
    const baseURL = this.configService.get<string>(
      'PAYMENT_SERVICE_URL',
      'http://localhost:3006',
    );
    this.httpClient = axios.create({ baseURL, timeout: 15000 });
  }

  async checkout(userId: string, dto: any): Promise<any> {
    return this.forward('POST', '/payments/checkout', { ...dto, userId });
  }

  async handleStripeWebhook(body: any, signature: string): Promise<any> {
    return this.forward('POST', '/payments/webhook/stripe', body, {
      'stripe-signature': signature,
    });
  }

  async handlePaypalWebhook(body: any, headers: any): Promise<any> {
    const paypalHeaders: Record<string, string> = {};
    for (const key of Object.keys(headers)) {
      if (key.toLowerCase().startsWith('paypal-')) {
        paypalHeaders[key] = headers[key];
      }
    }
    return this.forward('POST', '/payments/webhook/paypal', body, paypalHeaders);
  }

  async handlePayosWebhook(body: any, headers: any): Promise<any> {
    return this.forward('POST', '/payments/webhook/payos', body);
  }

  async getHistory(userId: string, query: Record<string, any>): Promise<any> {
    const params = new URLSearchParams();
    params.append('userId', userId);
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, String(value));
      }
    });
    return this.forward('GET', `/payments/history?${params.toString()}`);
  }

  private async forward(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    data?: any,
    headers?: Record<string, string>,
  ): Promise<any> {
    try {
      const response = await this.httpClient.request({
        method,
        url: path,
        data,
        headers,
      });
      return response.data;
    } catch (error) {
      this.handleError(error as AxiosError);
    }
  }

  private handleError(error: AxiosError): never {
    if (error.response) {
      const { status, data } = error.response;
      const message =
        (data as any)?.message || (data as any)?.error || 'Payment service error';
      this.logger.error(`Payment service responded with ${status}: ${message}`);
      throw new HttpException(
        { success: false, message, errors: (data as any)?.errors },
        status,
      );
    }
    this.logger.error(`Payment service unavailable: ${error.message}`);
    throw new HttpException(
      { success: false, message: 'Payment service is unavailable' },
      503,
    );
  }
}
