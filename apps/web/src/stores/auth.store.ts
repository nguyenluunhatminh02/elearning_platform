import { create } from 'zustand';
import api from '@/lib/api';
import {
  setToken,
  setRefreshToken,
  removeToken,
  setCurrentUser,
  getToken,
  getCurrentUser,
} from '@/lib/auth';
import type { User, LoginCredentials, RegisterData, AuthResponse } from '@/types';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;

  // Actions
  initialize: () => void;
  login: (credentials: LoginCredentials) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: User) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: false,
  isInitialized: false,

  initialize: () => {
    const token = getToken();
    const user = getCurrentUser();
    set({
      isAuthenticated: !!token,
      user,
      isInitialized: true,
    });
  },

  login: async (credentials: LoginCredentials) => {
    set({ isLoading: true });
    try {
      const { data } = await api.post<{ data: AuthResponse }>('/auth/login', credentials);
      const { user, tokens } = data.data;

      setToken(tokens.accessToken);
      setRefreshToken(tokens.refreshToken);
      setCurrentUser(user);

      set({
        user,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  register: async (data: RegisterData) => {
    set({ isLoading: true });
    try {
      const { data: res } = await api.post<{ data: AuthResponse }>('/auth/register', {
        name: data.name,
        email: data.email,
        password: data.password,
      });
      const { user, tokens } = res.data;

      setToken(tokens.accessToken);
      setRefreshToken(tokens.refreshToken);
      setCurrentUser(user);

      set({
        user,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Proceed with local logout regardless
    } finally {
      removeToken();
      set({
        user: null,
        isAuthenticated: false,
      });
    }
  },

  refreshUser: async () => {
    try {
      const { data } = await api.get<{ data: User }>('/auth/me');
      const user = data.data;
      setCurrentUser(user);
      set({ user, isAuthenticated: true });
    } catch {
      if (!get().isAuthenticated) return;
      removeToken();
      set({ user: null, isAuthenticated: false });
    }
  },

  setUser: (user: User) => {
    setCurrentUser(user);
    set({ user });
  },
}));
