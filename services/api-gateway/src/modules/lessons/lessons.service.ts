import { Injectable, HttpException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance, AxiosError } from 'axios';

@Injectable()
export class LessonsService {
  private readonly logger = new Logger(LessonsService.name);
  private readonly httpClient: AxiosInstance;

  constructor(private readonly configService: ConfigService) {
    const baseURL = this.configService.get<string>(
      'LESSON_SERVICE_URL',
      'http://localhost:3004',
    );
    this.httpClient = axios.create({ baseURL, timeout: 10000 });
  }

  async create(courseId: string, userId: string, dto: any): Promise<any> {
    return this.forward('POST', `/courses/${courseId}/lessons`, { ...dto, userId });
  }

  async findAll(courseId: string, query: Record<string, any>): Promise<any> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, String(value));
      }
    });
    return this.forward('GET', `/courses/${courseId}/lessons?${params.toString()}`);
  }

  async findOne(courseId: string, id: string): Promise<any> {
    return this.forward('GET', `/courses/${courseId}/lessons/${id}`);
  }

  async update(courseId: string, id: string, userId: string, dto: any): Promise<any> {
    return this.forward('PUT', `/courses/${courseId}/lessons/${id}`, { ...dto, userId });
  }

  async remove(courseId: string, id: string, userId: string): Promise<any> {
    return this.forward('DELETE', `/courses/${courseId}/lessons/${id}?userId=${userId}`);
  }

  async getVideoUrl(lessonId: string, userId: string): Promise<any> {
    return this.forward('GET', `/lessons/${lessonId}/video-url?userId=${userId}`);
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
        (data as any)?.message || (data as any)?.error || 'Lesson service error';
      this.logger.error(`Lesson service responded with ${status}: ${message}`);
      throw new HttpException(
        { success: false, message, errors: (data as any)?.errors },
        status,
      );
    }
    this.logger.error(`Lesson service unavailable: ${error.message}`);
    throw new HttpException(
      { success: false, message: 'Lesson service is unavailable' },
      503,
    );
  }
}
