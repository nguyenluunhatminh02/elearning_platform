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

const mockCourseLearn = {
  success: true,
  data: {
    id: 'c1',
    title: 'React Masterclass',
    slug: 'react-masterclass',
    sections: [
      {
        id: 's1',
        title: 'Getting Started',
        order: 1,
        lessons: [
          {
            id: 'l1',
            title: 'Introduction to React',
            description: 'Welcome to the course',
            type: 'VIDEO',
            duration: 600,
            order: 1,
            isPreview: false,
            content: null,
          },
          {
            id: 'l2',
            title: 'Setting up Environment',
            description: 'Install everything needed',
            type: 'VIDEO',
            duration: 900,
            order: 2,
            isPreview: false,
            content: null,
          },
          {
            id: 'l3',
            title: 'Your First Component',
            description: 'Build your first React component',
            type: 'TEXT',
            duration: 300,
            order: 3,
            isPreview: false,
            content: '<h2>Building Components</h2><p>React components are the building blocks...</p>',
          },
        ],
      },
      {
        id: 's2',
        title: 'Advanced Hooks',
        order: 2,
        lessons: [
          {
            id: 'l4',
            title: 'useState Deep Dive',
            description: 'Master the useState hook',
            type: 'VIDEO',
            duration: 1200,
            order: 1,
            isPreview: false,
            content: null,
          },
        ],
      },
    ],
  },
};

const mockProgress = {
  success: true,
  data: [
    { lessonId: 'l1', isCompleted: true },
    { lessonId: 'l2', isCompleted: false },
    { lessonId: 'l3', isCompleted: false },
    { lessonId: 'l4', isCompleted: false },
  ],
};

const mockVideoAccess = {
  success: true,
  data: {
    embedUrl: 'https://player.vimeo.com/video/123?token=mock-token',
    expiresAt: '2026-03-01T00:00:00Z',
    tokenDurationMs: 3600000,
  },
};

const mockNotes = {
  success: true,
  data: [],
};

async function setupAuthenticatedUser(page: Page) {
  // Set auth tokens in localStorage before navigating
  await page.addInitScript(() => {
    localStorage.setItem('accessToken', 'mock-access-token');
    localStorage.setItem('refreshToken', 'mock-refresh-token');
    localStorage.setItem(
      'user',
      JSON.stringify({
        id: 'u1',
        email: 'student@example.com',
        name: 'Jane Student',
        avatar: null,
        role: 'STUDENT',
        isActive: true,
        isEmailVerified: true,
        mfaEnabled: false,
      }),
    );
    // Also set cookie
    document.cookie = 'accessToken=mock-access-token; path=/';
  });
}

async function mockLearnApi(page: Page) {
  await page.route('**/api/courses/c1/learn', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockCourseLearn),
    });
  });

  await page.route('**/api/progress/course/c1', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockProgress),
    });
  });

  await page.route('**/api/lessons/*/video-access', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockVideoAccess),
    });
  });

  await page.route('**/api/progress/update', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true }),
    });
  });

  await page.route('**/api/notes**', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockNotes),
      });
    } else {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { id: 'n1', content: 'My note', lessonId: 'l1', timestamp: 0 },
        }),
      });
    }
  });

  // Auth me endpoint
  await page.route('**/api/auth/me', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: mockUser }),
    });
  });
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test.describe('Learning Page', () => {
  test.beforeEach(async ({ page }) => {
    await setupAuthenticatedUser(page);
    await mockLearnApi(page);
  });

  test('should load the learning page for enrolled course', async ({ page }) => {
    await page.goto('/learn/c1');

    // Course title should be visible in the top bar
    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 15000 });
  });

  test('should display the course sidebar with sections', async ({ page }) => {
    await page.goto('/learn/c1');

    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 15000 });

    // Sidebar should show section titles
    await expect(page.getByText('Getting Started')).toBeVisible();
    await expect(page.getByText('Advanced Hooks')).toBeVisible();
  });

  test('should show lesson titles in the sidebar', async ({ page }) => {
    await page.goto('/learn/c1');

    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 15000 });

    await expect(page.getByText('Introduction to React')).toBeVisible();
    await expect(page.getByText('Setting up Environment')).toBeVisible();
  });

  test('should render video player iframe for video lessons', async ({ page }) => {
    await page.goto('/learn/c1');

    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 15000 });

    // The first incomplete lesson (l2) should be loaded; if l1 is completed, starts at l2
    // Wait for iframe to appear
    const iframe = page.locator('iframe[title="Lesson Video"]');
    await expect(iframe).toBeVisible({ timeout: 15000 });
  });

  test('should show progress percentage in the top bar', async ({ page }) => {
    await page.goto('/learn/c1');

    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 15000 });

    // 1 out of 4 lessons completed = 25%
    await expect(page.getByText('25%')).toBeVisible();
  });

  test('should have lesson navigation buttons', async ({ page }) => {
    await page.goto('/learn/c1');

    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 15000 });

    // Should have previous/next lesson controls
    const prevButton = page.getByRole('button', { name: /prev|previous|back/i });
    const nextButton = page.getByRole('button', { name: /next/i });

    // One of them should be visible
    const hasNav = await prevButton.isVisible() || await nextButton.isVisible();
    expect(hasNav).toBe(true);
  });

  test('should show back to courses button', async ({ page }) => {
    await page.goto('/learn/c1');

    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 15000 });

    // Back button in header
    const backButton = page.getByText(/back to courses/i);
    await expect(backButton).toBeVisible();
  });

  test('should have notes button in top bar', async ({ page }) => {
    await page.goto('/learn/c1');

    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 15000 });

    // Notes button should be visible
    const notesButton = page.getByTitle('Notes');
    await expect(notesButton).toBeVisible();
  });

  test('should toggle notes panel', async ({ page }) => {
    await page.goto('/learn/c1');

    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 15000 });

    // Click notes button
    await page.getByTitle('Notes').click();

    // Notes panel should appear - look for notes-related content
    // The NotesPanel component should render
    await expect(page.locator('[class*="notes"], [data-testid="notes-panel"]').or(
      page.getByPlaceholder(/note|write/i)
    )).toBeVisible({ timeout: 5000 });
  });

  test('should show mark as complete functionality', async ({ page }) => {
    await page.goto('/learn/c1');

    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 15000 });

    // Should have a mark complete button or the completed lessons should show checkmarks
    const completeButton = page.getByRole('button', { name: /mark.*complete|complete/i });
    const checkmarks = page.locator('[class*="check"], [data-completed="true"]');

    const hasCompleteUI = await completeButton.isVisible().catch(() => false) ||
      (await checkmarks.count()) > 0;
    expect(hasCompleteUI).toBe(true);
  });

  test('should have settings button for playback speed', async ({ page }) => {
    await page.goto('/learn/c1');

    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 15000 });

    const settingsButton = page.getByTitle('Settings');
    await expect(settingsButton).toBeVisible();

    // Click to open settings
    await settingsButton.click();

    // Should show speed options
    await expect(page.getByText('1x')).toBeVisible({ timeout: 3000 });
    await expect(page.getByText('1.5x')).toBeVisible();
    await expect(page.getByText('2x')).toBeVisible();
  });
});
