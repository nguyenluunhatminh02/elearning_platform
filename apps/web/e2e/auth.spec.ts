import { test, expect, type Page } from '@playwright/test';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const mockLoginSuccess = {
  success: true,
  data: {
    user: {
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
    },
    tokens: {
      accessToken: 'mock-access-token',
      refreshToken: 'mock-refresh-token',
    },
  },
};

async function mockAuthApi(page: Page) {
  await page.route('**/api/auth/login', async (route) => {
    const request = route.request();
    const body = request.postDataJSON();

    if (body.email === 'student@example.com' && body.password === 'ValidPass1!') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockLoginSuccess),
      });
    } else {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          message: 'Invalid email or password',
        }),
      });
    }
  });

  await page.route('**/api/auth/register', async (route) => {
    const body = route.request().postDataJSON();

    if (body.email === 'existing@example.com') {
      await route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          message: 'An account with this email already exists',
        }),
      });
    } else {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            user: { ...mockLoginSuccess.data.user, email: body.email, name: body.name },
            tokens: mockLoginSuccess.data.tokens,
          },
        }),
      });
    }
  });

  await page.route('**/api/auth/forgot-password', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, message: 'Reset email sent' }),
    });
  });
}

// ─── Login Page Tests ────────────────────────────────────────────────────────

test.describe('Login Page', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthApi(page);
  });

  test('should render the login page correctly', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible();
    await expect(page.getByText(/sign in to continue/i)).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/password/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
  });

  test('should show OAuth buttons', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByText(/continue with google/i)).toBeVisible();
    await expect(page.getByText(/continue with github/i)).toBeVisible();
    await expect(page.getByText(/continue with microsoft/i)).toBeVisible();
  });

  test('should have link to register page', async ({ page }) => {
    await page.goto('/login');

    const registerLink = page.getByRole('link', { name: /create.*account|sign up|register/i });
    await expect(registerLink).toBeVisible();
  });

  test('should have link to forgot password page', async ({ page }) => {
    await page.goto('/login');

    const forgotLink = page.getByRole('link', { name: /forgot.*password/i });
    await expect(forgotLink).toBeVisible();
  });

  test('should show validation errors for empty form', async ({ page }) => {
    await page.goto('/login');

    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page.getByText(/email is required/i)).toBeVisible();
    await expect(page.getByText(/password is required/i)).toBeVisible();
  });

  test('should show validation error for invalid email format', async ({ page }) => {
    await page.goto('/login');

    await page.getByLabel(/email/i).fill('not-an-email');
    await page.getByLabel(/password/i).fill('somepassword');
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page.getByText(/valid email/i)).toBeVisible();
  });

  test('should login with valid credentials', async ({ page }) => {
    await page.goto('/login');

    await page.getByLabel(/email/i).fill('student@example.com');
    await page.getByLabel(/password/i).fill('ValidPass1!');
    await page.getByRole('button', { name: /sign in/i }).click();

    // Should navigate to dashboard
    await page.waitForURL('**/dashboard', { timeout: 10000 });
    expect(page.url()).toContain('/dashboard');
  });

  test('should show error for invalid credentials', async ({ page }) => {
    await page.goto('/login');

    await page.getByLabel(/email/i).fill('wrong@example.com');
    await page.getByLabel(/password/i).fill('WrongPassword1!');
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page.getByText(/invalid email or password/i)).toBeVisible({ timeout: 5000 });
  });

  test('should toggle password visibility', async ({ page }) => {
    await page.goto('/login');

    const passwordInput = page.getByLabel(/password/i);
    await expect(passwordInput).toHaveAttribute('type', 'password');

    // Click the toggle button (eye icon)
    await page.locator('button[tabindex="-1"]').click();
    await expect(passwordInput).toHaveAttribute('type', 'text');
  });
});

// ─── Register Page Tests ─────────────────────────────────────────────────────

test.describe('Register Page', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthApi(page);
  });

  test('should render the register page correctly', async ({ page }) => {
    await page.goto('/register');

    await expect(page.getByRole('heading', { name: /create your account/i })).toBeVisible();
    await expect(page.getByLabel(/first name/i)).toBeVisible();
    await expect(page.getByLabel(/last name/i)).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/^password$/i)).toBeVisible();
    await expect(page.getByLabel(/confirm password/i)).toBeVisible();
  });

  test('should show OAuth buttons on register page', async ({ page }) => {
    await page.goto('/register');

    await expect(page.getByText(/continue with google/i)).toBeVisible();
    await expect(page.getByText(/continue with github/i)).toBeVisible();
  });

  test('should show validation errors for empty registration form', async ({ page }) => {
    await page.goto('/register');

    // Submit empty form
    await page.getByRole('button', { name: /create account|sign up|register/i }).click();

    await expect(page.getByText(/first name is required/i)).toBeVisible();
  });

  test('should register with valid data', async ({ page }) => {
    await page.goto('/register');

    await page.getByLabel(/first name/i).fill('Jane');
    await page.getByLabel(/last name/i).fill('Student');
    await page.getByLabel(/email/i).fill('newuser@example.com');
    await page.getByLabel(/^password$/i).fill('MyStr0ng!Pass');
    await page.getByLabel(/confirm password/i).fill('MyStr0ng!Pass');
    await page.getByRole('checkbox').check();

    await page.getByRole('button', { name: /create account|sign up|register/i }).click();

    // Should show verification email message
    await expect(page.getByText(/check your email/i)).toBeVisible({ timeout: 10000 });
  });

  test('should show error for existing email', async ({ page }) => {
    await page.goto('/register');

    await page.getByLabel(/first name/i).fill('Test');
    await page.getByLabel(/last name/i).fill('User');
    await page.getByLabel(/email/i).fill('existing@example.com');
    await page.getByLabel(/^password$/i).fill('MyStr0ng!Pass');
    await page.getByLabel(/confirm password/i).fill('MyStr0ng!Pass');
    await page.getByRole('checkbox').check();

    await page.getByRole('button', { name: /create account|sign up|register/i }).click();

    await expect(page.getByText(/already exists/i)).toBeVisible({ timeout: 5000 });
  });

  test('should show password strength indicator', async ({ page }) => {
    await page.goto('/register');

    await page.getByLabel(/^password$/i).fill('abc');
    await expect(page.getByText(/weak/i)).toBeVisible();

    await page.getByLabel(/^password$/i).fill('Abcdefg1!');
    await expect(page.getByText(/strong/i)).toBeVisible();
  });
});

// ─── Forgot Password Tests ──────────────────────────────────────────────────

test.describe('Forgot Password Page', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthApi(page);
  });

  test('should render forgot password page', async ({ page }) => {
    await page.goto('/forgot-password');

    await expect(page.getByRole('heading', { name: /forgot your password/i })).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /send reset link/i })).toBeVisible();
  });

  test('should show success message after submitting email', async ({ page }) => {
    await page.goto('/forgot-password');

    await page.getByLabel(/email/i).fill('student@example.com');
    await page.getByRole('button', { name: /send reset link/i }).click();

    await expect(page.getByText(/check your email/i)).toBeVisible({ timeout: 5000 });
    await expect(page.getByText(/password reset instructions/i)).toBeVisible();
  });

  test('should have back to login link', async ({ page }) => {
    await page.goto('/forgot-password');

    await expect(page.getByRole('link', { name: /back to login/i })).toBeVisible();
  });

  test('should show validation error for empty email', async ({ page }) => {
    await page.goto('/forgot-password');

    await page.getByRole('button', { name: /send reset link/i }).click();

    await expect(page.getByText(/email is required/i)).toBeVisible();
  });
});
