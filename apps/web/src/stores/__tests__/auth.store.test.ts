import { useAuthStore } from '../auth.store';
import api from '@/lib/api';
import * as authLib from '@/lib/auth';

// ─── Mocks ───────────────────────────────────────────────────────────────────

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

jest.mock('@/lib/auth', () => ({
  setToken: jest.fn(),
  setRefreshToken: jest.fn(),
  removeToken: jest.fn(),
  setCurrentUser: jest.fn(),
  getToken: jest.fn(),
  getCurrentUser: jest.fn(),
}));

const mockedApi = api as jest.Mocked<typeof api>;
const mockedAuth = authLib as jest.Mocked<typeof authLib>;

const mockUser = {
  id: 'u1',
  email: 'test@example.com',
  name: 'Test User',
  avatar: null,
  role: 'STUDENT' as const,
  isActive: true,
  isEmailVerified: true,
  mfaEnabled: false,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-06-01'),
};

const mockTokens = {
  accessToken: 'access-token-123',
  refreshToken: 'refresh-token-456',
};

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('useAuthStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset zustand store state
    useAuthStore.setState({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      isInitialized: false,
    });
  });

  it('should initialize with default state', () => {
    const state = useAuthStore.getState();

    expect(state.user).toBeNull();
    expect(state.isAuthenticated).toBe(false);
    expect(state.isLoading).toBe(false);
    expect(state.isInitialized).toBe(false);
  });

  it('should initialize from stored token and user', () => {
    mockedAuth.getToken.mockReturnValue('stored-token');
    mockedAuth.getCurrentUser.mockReturnValue(mockUser);

    useAuthStore.getState().initialize();

    const state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(true);
    expect(state.user).toEqual(mockUser);
    expect(state.isInitialized).toBe(true);
  });

  it('should initialize as unauthenticated when no token', () => {
    mockedAuth.getToken.mockReturnValue(null);
    mockedAuth.getCurrentUser.mockReturnValue(null);

    useAuthStore.getState().initialize();

    const state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.user).toBeNull();
    expect(state.isInitialized).toBe(true);
  });

  it('should login and update state', async () => {
    mockedApi.post.mockResolvedValueOnce({
      data: {
        data: {
          user: mockUser,
          tokens: mockTokens,
        },
      },
    });

    await useAuthStore.getState().login({ email: 'test@example.com', password: 'password123' });

    const state = useAuthStore.getState();
    expect(state.user).toEqual(mockUser);
    expect(state.isAuthenticated).toBe(true);
    expect(state.isLoading).toBe(false);

    expect(mockedAuth.setToken).toHaveBeenCalledWith('access-token-123');
    expect(mockedAuth.setRefreshToken).toHaveBeenCalledWith('refresh-token-456');
    expect(mockedAuth.setCurrentUser).toHaveBeenCalledWith(mockUser);
  });

  it('should set isLoading during login', async () => {
    let resolveLogin: (value: unknown) => void;
    const loginPromise = new Promise((resolve) => {
      resolveLogin = resolve;
    });
    mockedApi.post.mockReturnValue(loginPromise as never);

    const loginAction = useAuthStore.getState().login({ email: 'test@example.com', password: 'pass' });

    // Should be loading
    expect(useAuthStore.getState().isLoading).toBe(true);

    // Resolve
    resolveLogin!({
      data: { data: { user: mockUser, tokens: mockTokens } },
    });
    await loginAction;

    expect(useAuthStore.getState().isLoading).toBe(false);
  });

  it('should handle login failure', async () => {
    mockedApi.post.mockRejectedValueOnce(new Error('Invalid credentials'));

    await expect(
      useAuthStore.getState().login({ email: 'test@example.com', password: 'wrong' }),
    ).rejects.toThrow('Invalid credentials');

    const state = useAuthStore.getState();
    expect(state.isLoading).toBe(false);
    expect(state.isAuthenticated).toBe(false);
    expect(state.user).toBeNull();
  });

  it('should logout and clear state', async () => {
    // Set logged in state first
    useAuthStore.setState({
      user: mockUser,
      isAuthenticated: true,
    });

    mockedApi.post.mockResolvedValueOnce({});

    await useAuthStore.getState().logout();

    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.isAuthenticated).toBe(false);
    expect(mockedAuth.removeToken).toHaveBeenCalled();
  });

  it('should logout even if API call fails', async () => {
    useAuthStore.setState({
      user: mockUser,
      isAuthenticated: true,
    });

    mockedApi.post.mockRejectedValueOnce(new Error('Network error'));

    await useAuthStore.getState().logout();

    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.isAuthenticated).toBe(false);
    expect(mockedAuth.removeToken).toHaveBeenCalled();
  });

  it('should refresh user successfully', async () => {
    useAuthStore.setState({ isAuthenticated: true });

    const updatedUser = { ...mockUser, name: 'Updated Name' };
    mockedApi.get.mockResolvedValueOnce({ data: { data: updatedUser } });

    await useAuthStore.getState().refreshUser();

    const state = useAuthStore.getState();
    expect(state.user).toEqual(updatedUser);
    expect(state.isAuthenticated).toBe(true);
    expect(mockedAuth.setCurrentUser).toHaveBeenCalledWith(updatedUser);
  });

  it('should handle refresh failure when authenticated (force logout)', async () => {
    useAuthStore.setState({ isAuthenticated: true, user: mockUser });

    mockedApi.get.mockRejectedValueOnce(new Error('Unauthorized'));

    await useAuthStore.getState().refreshUser();

    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.isAuthenticated).toBe(false);
    expect(mockedAuth.removeToken).toHaveBeenCalled();
  });

  it('should not force logout on refresh failure when already unauthenticated', async () => {
    useAuthStore.setState({ isAuthenticated: false, user: null });

    mockedApi.get.mockRejectedValueOnce(new Error('fail'));

    await useAuthStore.getState().refreshUser();

    // removeToken should NOT be called
    expect(mockedAuth.removeToken).not.toHaveBeenCalled();
  });

  it('should set user directly via setUser', () => {
    useAuthStore.getState().setUser(mockUser);

    expect(useAuthStore.getState().user).toEqual(mockUser);
    expect(mockedAuth.setCurrentUser).toHaveBeenCalledWith(mockUser);
  });

  it('should register and update state', async () => {
    mockedApi.post.mockResolvedValueOnce({
      data: {
        data: {
          user: mockUser,
          tokens: mockTokens,
        },
      },
    });

    await useAuthStore.getState().register({
      name: 'Test User',
      email: 'test@example.com',
      password: 'MyPass1!',
      confirmPassword: 'MyPass1!',
    });

    const state = useAuthStore.getState();
    expect(state.user).toEqual(mockUser);
    expect(state.isAuthenticated).toBe(true);
    expect(mockedAuth.setToken).toHaveBeenCalledWith('access-token-123');
  });
});
