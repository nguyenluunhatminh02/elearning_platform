import { Injectable, HttpException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance, AxiosError } from 'axios';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly httpClient: AxiosInstance;

  constructor(private readonly configService: ConfigService) {
    const baseURL = this.configService.get<string>(
      'AUTH_SERVICE_URL',
      'http://localhost:3001',
    );
    this.httpClient = axios.create({
      baseURL,
      timeout: 10000,
    });
  }

  async register(dto: any): Promise<any> {
    return this.forward('POST', '/auth/register', dto);
  }

  async login(dto: any): Promise<any> {
    return this.forward('POST', '/auth/login', dto);
  }

  async refresh(dto: any): Promise<any> {
    return this.forward('POST', '/auth/refresh', dto);
  }

  async logout(token: string): Promise<any> {
    return this.forward('POST', '/auth/logout', { token });
  }

  async forgotPassword(dto: any): Promise<any> {
    return this.forward('POST', '/auth/forgot-password', dto);
  }

  async resetPassword(dto: any): Promise<any> {
    return this.forward('POST', '/auth/reset-password', dto);
  }

  async verifyEmail(dto: any): Promise<any> {
    return this.forward('POST', '/auth/verify-email', dto);
  }

  async mfaSetup(userId: string, dto: any): Promise<any> {
    return this.forward('POST', '/auth/mfa/setup', { ...dto, userId });
  }

  async mfaVerify(userId: string, dto: any): Promise<any> {
    return this.forward('POST', '/auth/mfa/verify', { ...dto, userId });
  }

  async oauthGoogle(code: string, state: string): Promise<any> {
    return this.forward('GET', `/auth/oauth/google?code=${code}&state=${state}`);
  }

  async oauthGithub(code: string, state: string): Promise<any> {
    return this.forward('GET', `/auth/oauth/github?code=${code}&state=${state}`);
  }

  async oauthMicrosoft(code: string, state: string): Promise<any> {
    return this.forward('GET', `/auth/oauth/microsoft?code=${code}&state=${state}`);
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
        (data as any)?.message || (data as any)?.error || 'Auth service error';
      this.logger.error(`Auth service responded with ${status}: ${message}`);
      throw new HttpException(
        { success: false, message, errors: (data as any)?.errors },
        status,
      );
    }

    this.logger.error(`Auth service unavailable: ${error.message}`);
    throw new HttpException(
      { success: false, message: 'Auth service is unavailable' },
      503,
    );
  }
}
