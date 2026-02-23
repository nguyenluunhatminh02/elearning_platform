import { test, expect, type Page } from '@playwright/test';

// ─── Mock Data ───────────────────────────────────────────────────────────────

const mockCourses = {
  success: true,
  data: [
    {
      id: 'c1',
      title: 'React Masterclass',
      slug: 'react-masterclass',
      description: 'Learn React from scratch with hands-on projects.',
      shortDescription: 'A comprehensive React course.',
      thumbnail: 'https://picsum.photos/seed/react/640/360',
      price: 49.99,
      discountPrice: 19.99,
      currency: 'USD',
      categoryId: 'cat1',
      instructorId: 'inst1',
      level: 'INTERMEDIATE',
      status: 'PUBLISHED',
      language: 'en',
      requirements: ['Basic JS knowledge'],
      whatYouWillLearn: ['React hooks', 'State management'],
      totalLessons: 42,
      totalDuration: 1200,
      totalStudents: 1500,
      averageRating: 4.7,
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2025-06-01T00:00:00Z',
      instructor: { id: 'inst1', name: 'John Doe', avatar: null },
      category: { id: 'cat1', name: 'Web Development', slug: 'web-development' },
    },
    {
      id: 'c2',
      title: 'Node.js Deep Dive',
      slug: 'nodejs-deep-dive',
      description: 'Master backend development with Node.js.',
      shortDescription: 'Advanced Node.js course.',
      thumbnail: 'https://picsum.photos/seed/node/640/360',
      price: 39.99,
      discountPrice: null,
      currency: 'USD',
      categoryId: 'cat1',
      instructorId: 'inst2',
      level: 'ADVANCED',
      status: 'PUBLISHED',
      language: 'en',
      requirements: [],
      whatYouWillLearn: ['REST APIs', 'Microservices'],
      totalLessons: 36,
      totalDuration: 900,
      totalStudents: 800,
      averageRating: 4.5,
      createdAt: '2025-02-01T00:00:00Z',
      updatedAt: '2025-07-01T00:00:00Z',
      instructor: { id: 'inst2', name: 'Jane Smith', avatar: null },
      category: { id: 'cat1', name: 'Web Development', slug: 'web-development' },
    },
    {
      id: 'c3',
      title: 'Python for Beginners',
      slug: 'python-for-beginners',
      description: 'Start your Python journey here.',
      shortDescription: 'Beginner Python course.',
      thumbnail: null,
      price: 0,
      discountPrice: null,
      currency: 'USD',
      categoryId: 'cat2',
      instructorId: 'inst3',
      level: 'BEGINNER',
      status: 'PUBLISHED',
      language: 'en',
      requirements: [],
      whatYouWillLearn: ['Python basics', 'Data types'],
      totalLessons: 20,
      totalDuration: 600,
      totalStudents: 3000,
      averageRating: 4.2,
      createdAt: '2025-03-01T00:00:00Z',
      updatedAt: '2025-08-01T00:00:00Z',
      instructor: { id: 'inst3', name: 'Bob Python', avatar: null },
      category: { id: 'cat2', name: 'Programming', slug: 'programming' },
    },
  ],
  meta: {
    total: 3,
    page: 1,
    limit: 12,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  },
};

const mockCourseDetail = {
  success: true,
  data: {
    ...mockCourses.data[0],
    sections: [
      {
        id: 's1',
        title: 'Getting Started',
        courseId: 'c1',
        order: 1,
        lessonsCount: 3,
        lessons: [
          {
            id: 'l1',
            title: 'Introduction to React',
            description: 'Welcome to the course',
            courseId: 'c1',
            sectionId: 's1',
            order: 1,
            type: 'VIDEO',
            duration: 600,
            videoUrl: null,
            youtubeVideoId: 'abc123',
            isPreview: true,
            createdAt: '2025-01-01T00:00:00Z',
            updatedAt: '2025-01-01T00:00:00Z',
          },
          {
            id: 'l2',
            title: 'Setting up your Environment',
            description: 'Install everything needed',
            courseId: 'c1',
            sectionId: 's1',
            order: 2,
            type: 'VIDEO',
            duration: 900,
            videoUrl: null,
            youtubeVideoId: null,
            isPreview: false,
            createdAt: '2025-01-01T00:00:00Z',
            updatedAt: '2025-01-01T00:00:00Z',
          },
          {
            id: 'l3',
            title: 'React Basics Quiz',
            description: 'Test your knowledge',
            courseId: 'c1',
            sectionId: 's1',
            order: 3,
            type: 'QUIZ',
            duration: 300,
            videoUrl: null,
            youtubeVideoId: null,
            isPreview: false,
            createdAt: '2025-01-01T00:00:00Z',
            updatedAt: '2025-01-01T00:00:00Z',
          },
        ],
      },
      {
        id: 's2',
        title: 'Hooks Deep Dive',
        courseId: 'c1',
        order: 2,
        lessonsCount: 2,
        lessons: [
          {
            id: 'l4',
            title: 'useState and useEffect',
            description: 'Master the foundational hooks',
            courseId: 'c1',
            sectionId: 's2',
            order: 1,
            type: 'VIDEO',
            duration: 1200,
            videoUrl: null,
            youtubeVideoId: null,
            isPreview: false,
            createdAt: '2025-01-01T00:00:00Z',
            updatedAt: '2025-01-01T00:00:00Z',
          },
          {
            id: 'l5',
            title: 'Custom Hooks',
            description: 'Building reusable hooks',
            courseId: 'c1',
            sectionId: 's2',
            order: 2,
            type: 'TEXT',
            duration: 600,
            videoUrl: null,
            youtubeVideoId: null,
            isPreview: false,
            createdAt: '2025-01-01T00:00:00Z',
            updatedAt: '2025-01-01T00:00:00Z',
          },
        ],
      },
    ],
    reviews: [],
    enrollmentCount: 1500,
    isEnrolled: false,
  },
};

const mockCategories = {
  success: true,
  data: [
    { id: 'cat1', name: 'Web Development', slug: 'web-development', description: null, icon: null, parentId: null, coursesCount: 15 },
    { id: 'cat2', name: 'Programming', slug: 'programming', description: null, icon: null, parentId: null, coursesCount: 10 },
    { id: 'cat3', name: 'Data Science', slug: 'data-science', description: null, icon: null, parentId: null, coursesCount: 8 },
  ],
};

async function mockCoursesApi(page: Page) {
  await page.route('**/api/courses?**', async (route) => {
    const url = new URL(route.request().url());
    const search = url.searchParams.get('search');

    if (search) {
      const filtered = mockCourses.data.filter((c) =>
        c.title.toLowerCase().includes(search.toLowerCase()),
      );
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ...mockCourses,
          data: filtered,
          meta: { ...mockCourses.meta, total: filtered.length },
        }),
      });
    } else {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockCourses),
      });
    }
  });

  await page.route('**/api/courses/react-masterclass', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockCourseDetail),
    });
  });

  await page.route('**/api/categories**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockCategories),
    });
  });
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test.describe('Courses Page', () => {
  test.beforeEach(async ({ page }) => {
    await mockCoursesApi(page);
  });

  test('should load and display courses', async ({ page }) => {
    await page.goto('/courses');

    await expect(page.getByRole('heading', { name: /explore courses/i })).toBeVisible();

    // Wait for courses to load (skeletons disappear, course titles appear)
    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Node.js Deep Dive')).toBeVisible();
    await expect(page.getByText('Python for Beginners')).toBeVisible();
  });

  test('should display course count', async ({ page }) => {
    await page.goto('/courses');

    await expect(page.getByText(/3/)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/results/i)).toBeVisible();
  });

  test('should search for courses', async ({ page }) => {
    await page.goto('/courses');

    // Wait for initial load
    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 10000 });

    // Search for "React"
    const searchInput = page.getByPlaceholder(/search for courses/i);
    await searchInput.fill('React');
    await page.getByRole('button', { name: /search/i }).click();

    // Should show only React course
    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 10000 });
  });

  test('should have sort dropdown', async ({ page }) => {
    await page.goto('/courses');

    // Wait for load
    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 10000 });

    // Sort dropdown should be visible
    const sortSelect = page.locator('select');
    await expect(sortSelect).toBeVisible();

    // Should have sort options
    const options = sortSelect.locator('option');
    await expect(options).toHaveCount(5);
  });

  test('should navigate to course detail page', async ({ page }) => {
    await page.goto('/courses');

    await expect(page.getByText('React Masterclass')).toBeVisible({ timeout: 10000 });

    // Click on the course card link
    await page.getByText('React Masterclass').click();

    await page.waitForURL('**/courses/react-masterclass', { timeout: 10000 });
    expect(page.url()).toContain('/courses/react-masterclass');
  });
});

test.describe('Course Detail Page', () => {
  test.beforeEach(async ({ page }) => {
    await mockCoursesApi(page);
  });

  test('should load course detail page', async ({ page }) => {
    await page.goto('/courses/react-masterclass');

    await expect(page.getByText('React Masterclass').first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('John Doe')).toBeVisible();
  });

  test('should display course price and discount', async ({ page }) => {
    await page.goto('/courses/react-masterclass');

    await expect(page.getByText(/\$19\.99/)).toBeVisible({ timeout: 10000 });
  });

  test('should have curriculum tab with sections', async ({ page }) => {
    await page.goto('/courses/react-masterclass');

    // Wait for page to load
    await expect(page.getByText('React Masterclass').first()).toBeVisible({ timeout: 10000 });

    // Click curriculum tab
    await page.getByRole('button', { name: /curriculum/i }).click();

    // Should show sections
    await expect(page.getByText('Getting Started')).toBeVisible();
    await expect(page.getByText('Hooks Deep Dive')).toBeVisible();
  });

  test('should show curriculum accordion with lessons', async ({ page }) => {
    await page.goto('/courses/react-masterclass');

    await expect(page.getByText('React Masterclass').first()).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: /curriculum/i }).click();

    // First section should be expanded by default, showing its lessons
    await expect(page.getByText('Introduction to React')).toBeVisible();
  });

  test('should show add to cart button for non-enrolled users', async ({ page }) => {
    await page.goto('/courses/react-masterclass');

    await expect(page.getByText('React Masterclass').first()).toBeVisible({ timeout: 10000 });

    // Should have add to cart or enroll button
    const actionButton = page.getByRole('button', { name: /add to cart|enroll|buy/i });
    await expect(actionButton).toBeVisible();
  });

  test('should show course stats', async ({ page }) => {
    await page.goto('/courses/react-masterclass');

    await expect(page.getByText('React Masterclass').first()).toBeVisible({ timeout: 10000 });

    // Should show student count, lessons, etc.
    await expect(page.getByText(/1,500|1500/)).toBeVisible();
  });
});
