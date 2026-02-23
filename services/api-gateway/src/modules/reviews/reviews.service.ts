import { Injectable, HttpException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance, AxiosError } from 'axios';

@Injectable()
export class ReviewsService {
  private readonly logger = new Logger(ReviewsService.name);
  private readonly httpClient: AxiosInstance;

  constructor(private readonly configService: ConfigService) {
    const baseURL = this.configService.get<string>(
      'REVIEW_SERVICE_URL',
      'http://localhost:3009',
    );
    this.httpClient = axios.create({ baseURL, timeout: 10000 });
  }

  async create(userId: string, dto: any): Promise<any> {
    return this.forward('POST', '/reviews', { ...dto, userId });
  }

  async getCourseReviews(courseId: string, query: Record<string, any>): Promise<any> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, String(value));
      }
    });
    return this.forward('GET', `/reviews/course/${courseId}?${params.toString()}`);
  }

  async update(id: string, userId: string, dto: any): Promise<any> {
    return this.forward('PUT', `/reviews/${id}`, { ...dto, userId });
  }

  async remove(id: string, userId: string): Promise<any> {
    return this.forward('DELETE', `/reviews/${id}?userId=${userId}`);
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
        (data as any)?.message || (data as any)?.error || 'Review service error';
      this.logger.error(`Review service responded with ${status}: ${message}`);
      throw new HttpException(
        { success: false, message, errors: (data as any)?.errors },
        status,
      );
    }
    this.logger.error(`Review service unavailable: ${error.message}`);
    throw new HttpException(
      { success: false, message: 'Review service is unavailable' },
      503,
    );
  }
}
