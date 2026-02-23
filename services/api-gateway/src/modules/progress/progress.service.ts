import { Injectable, HttpException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance, AxiosError } from 'axios';

@Injectable()
export class ProgressService {
  private readonly logger = new Logger(ProgressService.name);
  private readonly httpClient: AxiosInstance;

  constructor(private readonly configService: ConfigService) {
    const baseURL = this.configService.get<string>(
      'PROGRESS_SERVICE_URL',
      'http://localhost:3008',
    );
    this.httpClient = axios.create({ baseURL, timeout: 10000 });
  }

  async updateProgress(userId: string, dto: any): Promise<any> {
    return this.forward('POST', '/progress/update', { ...dto, userId });
  }

  async getCourseProgress(userId: string, courseId: string): Promise<any> {
    return this.forward('GET', `/progress/course/${courseId}?userId=${userId}`);
  }

  async getDashboard(userId: string): Promise<any> {
    return this.forward('GET', `/progress/dashboard?userId=${userId}`);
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
        (data as any)?.message || (data as any)?.error || 'Progress service error';
      this.logger.error(`Progress service responded with ${status}: ${message}`);
      throw new HttpException(
        { success: false, message, errors: (data as any)?.errors },
        status,
      );
    }
    this.logger.error(`Progress service unavailable: ${error.message}`);
    throw new HttpException(
      { success: false, message: 'Progress service is unavailable' },
      503,
    );
  }
}
