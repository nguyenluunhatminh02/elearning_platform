import axios from 'axios';
import api from '../api';
import * as authLib from '../auth';

// ─── Mocks ───────────────────────────────────────────────────────────────────

jest.mock('../auth', () => ({
  getToken: jest.fn(),
  setToken: jest.fn(),
  removeToken: jest.fn(),
}));

const mockedAuth = authLib as jest.Mocked<typeof authLib>;

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('API Client', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should create an axios instance with correct baseURL', () => {
    expect(api.defaults.baseURL).toBeDefined();
    expect(api.defaults.timeout).toBe(15000);
    expect(api.defaults.headers['Content-Type']).toBe('application/json');
  });

  it('should add auth header when token exists', async () => {
    mockedAuth.getToken.mockReturnValue('my-access-token');

    // Intercept the request config via interceptor
    const requestInterceptor = api.interceptors.request.handlers?.[0];
    if (requestInterceptor?.fulfilled) {
      const config = {
        headers: {
          set: jest.fn(),
          get: jest.fn(),
          has: jest.fn(),
          delete: jest.fn(),
          Authorization: undefined as string | undefined,
        },
        url: '/test',
      };

      const result = await requestInterceptor.fulfilled(config as never);
      expect((result as { headers: { Authorization?: string } }).headers.Authorization).toBe(
        'Bearer my-access-token',
      );
    }
  });

  it('should not add auth header when no token', async () => {
    mockedAuth.getToken.mockReturnValue(null);

    const requestInterceptor = api.interceptors.request.handlers?.[0];
    if (requestInterceptor?.fulfilled) {
      const config = {
        headers: {
          set: jest.fn(),
          get: jest.fn(),
          has: jest.fn(),
          delete: jest.fn(),
          Authorization: undefined as string | undefined,
        },
        url: '/test',
      };

      const result = await requestInterceptor.fulfilled(config as never);
      expect((result as { headers: { Authorization?: string } }).headers.Authorization).toBeUndefined();
    }
  });

  it('should have request and response interceptors configured', () => {
    // Axios interceptors have a handlers array
    const requestHandlers = (api.interceptors.request as unknown as { handlers: unknown[] }).handlers;
    const responseHandlers = (api.interceptors.response as unknown as { handlers: unknown[] }).handlers;

    expect(requestHandlers.length).toBeGreaterThan(0);
    expect(responseHandlers.length).toBeGreaterThan(0);
  });

  it('should pass through successful responses', async () => {
    const responseInterceptor = (api.interceptors.response as unknown as { handlers: Array<{ fulfilled: (v: unknown) => unknown }> }).handlers[0];
    if (responseInterceptor?.fulfilled) {
      const mockResponse = { data: { success: true }, status: 200 };
      const result = responseInterceptor.fulfilled(mockResponse);
      expect(result).toEqual(mockResponse);
    }
  });

  it('should have Content-Type header set to application/json', () => {
    expect(api.defaults.headers['Content-Type']).toBe('application/json');
  });

  it('should have 15 second timeout', () => {
    expect(api.defaults.timeout).toBe(15000);
  });
});
