import { Injectable, HttpException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance, AxiosError } from 'axios';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  private readonly httpClient: AxiosInstance;

  constructor(private readonly configService: ConfigService) {
    const baseURL = this.configService.get<string>(
      'USER_SERVICE_URL',
      'http://localhost:3002',
    );
    this.httpClient = axios.create({ baseURL, timeout: 10000 });
  }

  async getProfile(userId: string): Promise<any> {
    return this.forward('GET', `/users/${userId}`);
  }

  async updateProfile(userId: string, dto: any): Promise<any> {
    return this.forward('PUT', `/users/${userId}`, dto);
  }

  async listUsers(query: { page?: number; limit?: number; search?: string }): Promise<any> {
    const params = new URLSearchParams();
    if (query.page) params.append('page', String(query.page));
    if (query.limit) params.append('limit', String(query.limit));
    if (query.search) params.append('search', query.search);
    return this.forward('GET', `/users?${params.toString()}`);
  }

  async getUserById(id: string): Promise<any> {
    return this.forward('GET', `/users/${id}`);
  }

  async updateUserRole(id: string, dto: any): Promise<any> {
    return this.forward('PUT', `/users/${id}/role`, dto);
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
        (data as any)?.message || (data as any)?.error || 'User service error';
      this.logger.error(`User service responded with ${status}: ${message}`);
      throw new HttpException(
        { success: false, message, errors: (data as any)?.errors },
        status,
      );
    }
    this.logger.error(`User service unavailable: ${error.message}`);
    throw new HttpException(
      { success: false, message: 'User service is unavailable' },
      503,
    );
  }
}
