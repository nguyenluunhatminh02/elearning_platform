import { Injectable, HttpException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance, AxiosError } from 'axios';

@Injectable()
export class CoursesService {
  private readonly logger = new Logger(CoursesService.name);
  private readonly httpClient: AxiosInstance;

  constructor(private readonly configService: ConfigService) {
    const baseURL = this.configService.get<string>(
      'COURSE_SERVICE_URL',
      'http://localhost:3003',
    );
    this.httpClient = axios.create({ baseURL, timeout: 10000 });
  }

  async create(instructorId: string, dto: any): Promise<any> {
    return this.forward('POST', '/courses', { ...dto, instructorId });
  }

  async findAll(query: Record<string, any>): Promise<any> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, String(value));
      }
    });
    return this.forward('GET', `/courses?${params.toString()}`);
  }

  async search(query: { q: string; page?: number; limit?: number }): Promise<any> {
    const params = new URLSearchParams();
    params.append('q', query.q);
    if (query.page) params.append('page', String(query.page));
    if (query.limit) params.append('limit', String(query.limit));
    return this.forward('GET', `/courses/search?${params.toString()}`);
  }

  async getCategories(): Promise<any> {
    return this.forward('GET', '/courses/categories');
  }

  async findOne(id: string): Promise<any> {
    return this.forward('GET', `/courses/${id}`);
  }

  async update(id: string, userId: string, dto: any): Promise<any> {
    return this.forward('PUT', `/courses/${id}`, { ...dto, userId });
  }

  async remove(id: string, userId: string): Promise<any> {
    return this.forward('DELETE', `/courses/${id}?userId=${userId}`);
  }

  async publish(id: string, userId: string): Promise<any> {
    return this.forward('POST', `/courses/${id}/publish`, { userId });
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
        (data as any)?.message || (data as any)?.error || 'Course service error';
      this.logger.error(`Course service responded with ${status}: ${message}`);
      throw new HttpException(
        { success: false, message, errors: (data as any)?.errors },
        status,
      );
    }
    this.logger.error(`Course service unavailable: ${error.message}`);
    throw new HttpException(
      { success: false, message: 'Course service is unavailable' },
      503,
    );
  }
}
