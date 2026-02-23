import { test, expect, type Page } from '@playwright/test';

// ─── Mock Data ───────────────────────────────────────────────────────────────

const mockUser = {
  id: 'u1',
  email: 'student@example.com',
  name: 'Jane Student',
  avatar: null,
  role: 'STUDENT',
  isActive: true,
  isEmailVerified: true,
  mfaEnabled: false,
  createdAt: '2025-01-01T00:00:00Z',
  updatedAt: '2025-06-01T00:00:00Z',
};

const mockInstructorUser = {
  ...mockUser,
  id: 'u2',
  email: 'instructor@example.com',
  name: 'Professor Smith',
  role: 'INSTRUCTOR',
};

const mockDashboardStats = {
  success: true,
  data: {
    enrolledCourses: 5,
    completedCourses: 2,
    hoursWatched: 48,
    currentStreak: 7,
  },
};

const mockMyCourses = {
  success: true,
  data: [
    {
      courseId: 'c1',
      courseTitle: 'React Masterclass',
      courseThumbnail: 'https://picsum.photos/seed/react/640/360',
      totalLessons: 42,
      completedLessons: 30,
      progressPercentage: 71,
      lastAccessedAt: '2026-02-22T10:00:00Z',
    },
    {
      courseId: 'c2',
      courseTitle: 'Node.js Deep Dive',
      courseThumbnail: 'https://picsum.photos/seed/node/640/360',
      totalLessons: 36,
      completedLessons: 36,
      progressPercentage: 100,
      lastAccessedAt: '2026-02-20T14:00:00Z',
    },
    {
      courseId: 'c3',
      courseTitle: 'TypeScript Complete Guide',
      courseThumbnail: null,
      totalLessons: 28,
      completedLessons: 10,
      progressPercentage: 36,
      lastAccessedAt: '2026-02-18T09:00:00Z',
    },
  ],
};

const mockInstructorStats = {
  success: true,
  data: {
    totalCourses: 12,
    totalStudents: 1453,
    totalRevenue: 24850,
    averageRating: 4.7,
  },
};

async function setupAuthenticatedUser(page: Page, user = mockUser) {
  await page.addInitScript((u) => {
    localStorage.setItem('accessToken', 'mock-access-token');
    localStorage.setItem('refreshToken', 'mock-refresh-token');
    localStorage.setItem('user', JSON.stringify(u));
    document.cookie = 'accessToken=mock-access-token; path=/';
  }, user);
}

async function mockDashboardApi(page: Page) {
  await page.route('**/api/progress/dashboard-stats', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockDashboardStats),
    });
  });

  await page.route('**/api/progress/my-courses', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockMyCourses),
    });
  });

  await page.route('**/api/auth/me', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: mockUser }),
    });
  });

  await page.route('**/api/users/profile', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: mockUser }),
    });
  });

  await page.route('**/api/courses/instructor/stats', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockInstructorStats),
    });
  });
}

// ─── Dashboard Tests ─────────────────────────────────────────────────────────

test.describe('Dashboard Page', () => {
  test.beforeEach(async ({ page }) => {
    await setupAuthenticatedUser(page);
    await mockDashboardApi(page);
  });

  test('should load dashboard with welcome message', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page.getByText(/welcome back.*jane/i)).toBeVisible({ timeout: 15000 });
  });

  test('should display stats cards', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page.getByText(/welcome back/i)).toBeVisible({ timeout: 15000 });

    await expect(page.getByText('Enrolled Courses')).toBeVisible();
    await expect(page.getByText('Completed Courses')).toBeVisible();
    await expect(page.getByText('Hours Watched')).toBeVisible();
    await expect(page.getByText('Current Streak')).toBeVisible();
  });

  test('should display stats values', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page.getByText(/welcome back/i)).toBeVisible({ timeout: 15000 });

    // Stats values from mock data
    await expect(page.getByText('5')).toBeVisible(); // enrolled
    await expect(page.getByText('2')).toBeVisible(); // completed
    await expect(page.getByText('48h')).toBeVisible(); // hours
    await expect(page.getByText('7 days')).toBeVisible(); // streak
  });

  test('should show streak message', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page.getByText(/7-day streak/i)).toBeVisible({ timeout: 15000 });
  });

  test('should display continue learning section with courses', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page.getByText(/welcome back/i)).toBeVisible({ timeout: 15000 });

    await expect(page.getByText('Continue Learning')).toBeVisible();
    await expect(page.getByText('React Masterclass')).toBeVisible();
  });

  test('should have view all link for courses', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page.getByText(/welcome back/i)).toBeVisible({ timeout: 15000 });

    const viewAll = page.getByRole('link', { name: /view all/i });
    await expect(viewAll).toBeVisible();
    await expect(viewAll).toHaveAttribute('href', '/dashboard/my-courses');
  });

  test('should show weekly activity section', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page.getByText(/welcome back/i)).toBeVisible({ timeout: 15000 });

    await expect(page.getByText(/this week.*activity/i)).toBeVisible();
  });
});

// ─── My Courses Tests ────────────────────────────────────────────────────────

test.describe('My Courses Page', () => {
  test.beforeEach(async ({ page }) => {
    await setupAuthenticatedUser(page);
    await mockDashboardApi(page);
  });

  test('should load my courses page', async ({ page }) => {
    await page.goto('/dashboard/my-courses');

    await expect(page.getByRole('heading', { name: /my courses/i })).toBeVisible({ timeout: 15000 });
  });

  test('should display enrolled courses', async ({ page }) => {
    await page.goto('/dashboard/my-courses');

    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Node.js Deep Dive')).toBeVisible();
    await expect(page.getByText('TypeScript Complete Guide')).toBeVisible();
  });

  test('should show course count', async ({ page }) => {
    await page.goto('/dashboard/my-courses');

    await expect(page.getByText(/3 courses/i)).toBeVisible({ timeout: 15000 });
  });

  test('should have filter tabs', async ({ page }) => {
    await page.goto('/dashboard/my-courses');

    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 15000 });

    await expect(page.getByRole('button', { name: /all/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /in progress/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /completed/i })).toBeVisible();
  });

  test('should filter by completed courses', async ({ page }) => {
    await page.goto('/dashboard/my-courses');

    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 15000 });

    await page.getByRole('button', { name: /completed/i }).click();

    // Only Node.js Deep Dive has 100% progress
    await expect(page.getByText('Node.js Deep Dive')).toBeVisible();
  });

  test('should have search functionality', async ({ page }) => {
    await page.goto('/dashboard/my-courses');

    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 15000 });

    const searchInput = page.getByPlaceholder(/search courses/i);
    await expect(searchInput).toBeVisible();

    await searchInput.fill('React');

    // Only React course should be visible
    await expect(page.getByText('React Masterclass')).toBeVisible();
  });
});

// ─── Settings Page Tests ─────────────────────────────────────────────────────

test.describe('Settings Page', () => {
  test.beforeEach(async ({ page }) => {
    await setupAuthenticatedUser(page);
    await mockDashboardApi(page);
  });

  test('should render settings page', async ({ page }) => {
    await page.goto('/dashboard/settings');

    await expect(page.getByRole('heading', { name: /settings/i })).toBeVisible({ timeout: 15000 });
  });

  test('should display settings tabs', async ({ page }) => {
    await page.goto('/dashboard/settings');

    await expect(page.getByRole('heading', { name: /settings/i })).toBeVisible({ timeout: 15000 });

    await expect(page.getByRole('button', { name: /profile/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /account/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /notifications/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /security/i })).toBeVisible();
  });

  test('should show profile form by default', async ({ page }) => {
    await page.goto('/dashboard/settings');

    await expect(page.getByRole('heading', { name: /settings/i })).toBeVisible({ timeout: 15000 });

    // Profile form fields
    await expect(page.getByText(/full name/i)).toBeVisible();
    await expect(page.getByText(/bio/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /save changes/i })).toBeVisible();
  });

  test('should display user info', async ({ page }) => {
    await page.goto('/dashboard/settings');

    await expect(page.getByRole('heading', { name: /settings/i })).toBeVisible({ timeout: 15000 });

    await expect(page.getByText('Jane Student')).toBeVisible();
    await expect(page.getByText('student@example.com')).toBeVisible();
  });

  test('should switch between tabs', async ({ page }) => {
    await page.goto('/dashboard/settings');

    await expect(page.getByRole('heading', { name: /settings/i })).toBeVisible({ timeout: 15000 });

    // Switch to security tab
    await page.getByRole('button', { name: /security/i }).click();

    // Security-related content should appear
    await expect(page.getByText(/security|two-factor|MFA|2FA|password/i)).toBeVisible({ timeout: 5000 });
  });
});

// ─── Instructor Dashboard Tests ──────────────────────────────────────────────

test.describe('Instructor Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await setupAuthenticatedUser(page, mockInstructorUser);
    await mockDashboardApi(page);

    // Override auth/me for instructor
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: mockInstructorUser }),
      });
    });
  });

  test('should load instructor dashboard', async ({ page }) => {
    await page.goto('/dashboard/instructor');

    await expect(page.getByRole('heading', { name: /instructor dashboard/i })).toBeVisible({
      timeout: 15000,
    });
  });

  test('should show instructor welcome message', async ({ page }) => {
    await page.goto('/dashboard/instructor');

    await expect(page.getByText(/welcome back.*professor smith/i)).toBeVisible({ timeout: 15000 });
  });

  test('should display instructor stats cards', async ({ page }) => {
    await page.goto('/dashboard/instructor');

    await expect(page.getByText(/instructor dashboard/i)).toBeVisible({ timeout: 15000 });

    await expect(page.getByText('Total Courses')).toBeVisible();
    await expect(page.getByText('Total Students')).toBeVisible();
    await expect(page.getByText('Total Revenue')).toBeVisible();
  });

  test('should show create course button', async ({ page }) => {
    await page.goto('/dashboard/instructor');

    await expect(page.getByText(/instructor dashboard/i)).toBeVisible({ timeout: 15000 });

    await expect(page.getByRole('button', { name: /create course/i })).toBeVisible();
  });

  test('should show view analytics button', async ({ page }) => {
    await page.goto('/dashboard/instructor');

    await expect(page.getByText(/instructor dashboard/i)).toBeVisible({ timeout: 15000 });

    await expect(page.getByRole('button', { name: /view analytics/i })).toBeVisible();
  });

  test('should display revenue chart', async ({ page }) => {
    await page.goto('/dashboard/instructor');

    await expect(page.getByText(/instructor dashboard/i)).toBeVisible({ timeout: 15000 });

    // Revenue chart section should be visible (months)
    await expect(page.getByText(/revenue|earnings/i)).toBeVisible();
  });

  test('should show recent enrollments', async ({ page }) => {
    await page.goto('/dashboard/instructor');

    await expect(page.getByText(/instructor dashboard/i)).toBeVisible({ timeout: 15000 });

    // Recent enrollments section
    await expect(page.getByText(/recent enrollments|recent students/i)).toBeVisible();
  });
});
