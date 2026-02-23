import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import VideoPlayer from '../VideoPlayer';
import api from '@/lib/api';

// ─── Mocks ───────────────────────────────────────────────────────────────────

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

jest.mock('lucide-react', () => ({
  AlertTriangle: (props: Record<string, unknown>) => <svg data-testid="alert-icon" {...props} />,
  Loader2: (props: Record<string, unknown>) => <svg data-testid="loader-icon" {...props} />,
  RefreshCw: (props: Record<string, unknown>) => <svg data-testid="refresh-icon" {...props} />,
}));

const mockedApi = api as jest.Mocked<typeof api>;

const defaultProps = {
  lessonId: 'lesson-1',
  courseId: 'course-1',
  userEmail: 'student@example.com',
  userName: 'John Student',
};

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('VideoPlayer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should show loading state initially', () => {
    mockedApi.get.mockReturnValue(new Promise(() => {})); // never resolves
    render(<VideoPlayer {...defaultProps} />);

    expect(screen.getByText('Loading video...')).toBeInTheDocument();
    expect(screen.getByTestId('loader-icon')).toBeInTheDocument();
  });

  it('should fetch video access token on mount', async () => {
    mockedApi.get.mockResolvedValueOnce({
      data: {
        data: {
          embedUrl: 'https://player.vimeo.com/video/123',
          expiresAt: '2026-03-01T00:00:00Z',
          tokenDurationMs: 3600000,
        },
      },
    });

    await act(async () => {
      render(<VideoPlayer {...defaultProps} />);
    });

    expect(mockedApi.get).toHaveBeenCalledWith('/lessons/lesson-1/video-access');
  });

  it('should render iframe with embed URL after loading', async () => {
    mockedApi.get.mockResolvedValueOnce({
      data: {
        data: {
          embedUrl: 'https://player.vimeo.com/video/123?token=abc',
          expiresAt: '2026-03-01T00:00:00Z',
          tokenDurationMs: 3600000,
        },
      },
    });

    await act(async () => {
      render(<VideoPlayer {...defaultProps} />);
    });

    await waitFor(() => {
      const iframe = screen.getByTitle('Lesson Video');
      expect(iframe).toBeInTheDocument();
      expect(iframe).toHaveAttribute('src', 'https://player.vimeo.com/video/123?token=abc');
    });
  });

  it('should show error state on API failure', async () => {
    jest.useRealTimers();
    mockedApi.get.mockRejectedValueOnce(new Error('Network error'));

    await act(async () => {
      render(<VideoPlayer {...defaultProps} />);
    });

    await waitFor(() => {
      expect(screen.getByText('Failed to load video. Please try again.')).toBeInTheDocument();
      expect(screen.getByTestId('alert-icon')).toBeInTheDocument();
    }, { timeout: 10000 });
  });

  it('should show 403 error message for unenrolled users', async () => {
    jest.useRealTimers();
    mockedApi.get.mockRejectedValueOnce({ response: { status: 403 } });

    await act(async () => {
      render(<VideoPlayer {...defaultProps} />);
    });

    await waitFor(() => {
      expect(
        screen.getByText('You are not enrolled in this course. Please purchase it first.'),
      ).toBeInTheDocument();
    }, { timeout: 10000 });
  });

  it('should show 401 error message for expired sessions', async () => {
    jest.useRealTimers();
    mockedApi.get.mockRejectedValueOnce({ response: { status: 401 } });

    await act(async () => {
      render(<VideoPlayer {...defaultProps} />);
    });

    await waitFor(() => {
      expect(
        screen.getByText('Your session has expired. Please log in again.'),
      ).toBeInTheDocument();
    }, { timeout: 10000 });
  });

  it('should handle token refresh (auto-refresh at 80% of TTL)', async () => {
    mockedApi.get.mockResolvedValueOnce({
      data: {
        data: {
          embedUrl: 'https://player.vimeo.com/video/123',
          expiresAt: '2026-03-01T00:00:00Z',
          tokenDurationMs: 10000, // 10 seconds
        },
      },
    });

    await act(async () => {
      render(<VideoPlayer {...defaultProps} />);
    });

    await waitFor(() => {
      expect(screen.getByTitle('Lesson Video')).toBeInTheDocument();
    });

    // Second call for refresh
    mockedApi.get.mockResolvedValueOnce({
      data: {
        data: {
          embedUrl: 'https://player.vimeo.com/video/123?token=refreshed',
          expiresAt: '2026-03-01T01:00:00Z',
          tokenDurationMs: 10000,
        },
      },
    });

    // Advance timers by 80% of 10s = 8s
    await act(async () => {
      jest.advanceTimersByTime(8000);
    });

    expect(mockedApi.get).toHaveBeenCalledTimes(2);
  });

  it('should show retry button on error', async () => {
    jest.useRealTimers();
    mockedApi.get.mockRejectedValueOnce(new Error('fail'));

    await act(async () => {
      render(<VideoPlayer {...defaultProps} />);
    });

    await waitFor(() => {
      expect(screen.getByText('Retry')).toBeInTheDocument();
    }, { timeout: 10000 });
  });

  it('should display watermark with user info', async () => {
    jest.useRealTimers();
    mockedApi.get.mockResolvedValueOnce({
      data: {
        data: {
          embedUrl: 'https://player.vimeo.com/video/123',
          expiresAt: '2026-03-01T00:00:00Z',
          tokenDurationMs: 3600000,
        },
      },
    });

    await act(async () => {
      render(<VideoPlayer {...defaultProps} />);
    });

    await waitFor(() => {
      expect(screen.getByText(/John Student.*student@example\.com/)).toBeInTheDocument();
    }, { timeout: 10000 });
  });
});
