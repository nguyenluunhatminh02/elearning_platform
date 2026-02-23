import { Injectable, HttpException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance, AxiosError } from 'axios';

@Injectable()
export class EnrollmentsService {
  private readonly logger = new Logger(EnrollmentsService.name);
  private readonly httpClient: AxiosInstance;

  constructor(private readonly configService: ConfigService) {
    const baseURL = this.configService.get<string>(
      'ENROLLMENT_SERVICE_URL',
      'http://localhost:3005',
    );
    this.httpClient = axios.create({ baseURL, timeout: 10000 });
  }

  async create(userId: string, dto: any): Promise<any> {
    return this.forward('POST', '/enrollments', { ...dto, userId });
  }

  async getMyEnrollments(userId: string, query: Record<string, any>): Promise<any> {
    const params = new URLSearchParams();
    params.append('userId', userId);
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, String(value));
      }
    });
    return this.forward('GET', `/enrollments?${params.toString()}`);
  }

  async findOne(id: string, userId: string): Promise<any> {
    return this.forward('GET', `/enrollments/${id}?userId=${userId}`);
  }

  private async forward(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    data?: any,
  ): Promise<any> {
    try {
      const response = await this.httpClient.request({ method, url: path, data });
      return response.data;
    } catch (error) {
      this.handleError(error as AxiosError);
    }
  }

  private handleError(error: AxiosError): never {
    if (error.response) {
      const { status, data } = error.response;
      const message =
        (data as any)?.message || (data as any)?.error || 'Enrollment service error';
      this.logger.error(`Enrollment service responded with ${status}: ${message}`);
      throw new HttpException(
        { success: false, message, errors: (data as any)?.errors },
        status,
      );
    }
    this.logger.error(`Enrollment service unavailable: ${error.message}`);
    throw new HttpException(
      { success: false, message: 'Enrollment service is unavailable' },
      503,
    );
  }
}
