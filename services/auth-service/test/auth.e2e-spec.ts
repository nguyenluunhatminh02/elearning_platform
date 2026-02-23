import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { KafkaService } from '../src/kafka/kafka.service';
import { JwtService } from '@nestjs/jwt';

/**
 * Auth E2E Tests
 *
 * These tests use a fully mocked PrismaService and KafkaService
 * so no real database or Kafka broker is required.
 */

// Mock external dependencies at module level
jest.mock('nodemailer', () => ({
  createTransport: jest.fn().mockReturnValue({
    sendMail: jest.fn().mockResolvedValue({}),
  }),
}));

describe('Auth (e2e)', () => {
  let app: INestApplication;
  let prisma: any;
  let kafkaService: any;

  const mockPrisma = {
    account: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    refreshToken: {
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    oAuthAccount: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    onModuleInit: jest.fn(),
    onModuleDestroy: jest.fn(),
  };

  const mockKafka = {
    publish: jest.fn().mockResolvedValue(undefined),
    onModuleInit: jest.fn().mockResolvedValue(undefined),
    onModuleDestroy: jest.fn().mockResolvedValue(undefined),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .overrideProvider(KafkaService)
      .useValue(mockKafka)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = mockPrisma;
    kafkaService = mockKafka;
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ─── Helper Data ────────────────────────────────────────────────────────

  const mockAccount = {
    id: 'account-uuid-1',
    email: 'test@example.com',
    passwordHash: '$2a$12$mock.hashed.password.value.here',
    isEmailVerified: true,
    emailVerifyToken: null,
    emailVerifyExpiry: null,
    resetToken: null,
    resetTokenExpiry: null,
    mfaEnabled: false,
    mfaSecret: null,
    role: 'STUDENT',
    isActive: true,
    lastLoginAt: null,
    loginAttempts: 0,
    lockedUntil: null,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
  };

  // ─── Registration ──────────────────────────────────────────────────────

  describe('POST /auth/register', () => {
    it('should register a new user (201)', async () => {
      prisma.account.findUnique.mockResolvedValue(null);
      prisma.account.create.mockResolvedValue({
        ...mockAccount,
        id: 'new-account-id',
        email: 'new@example.com',
      });

      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'new@example.com',
          password: 'StrongP@ss1',
          name: 'Test User',
        })
        .expect(201);

      expect(res.body.message).toContain('Registration successful');
    });

    it('should return 409 for duplicate email', async () => {
      prisma.account.findUnique.mockResolvedValue(mockAccount);

      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'test@example.com',
          password: 'StrongP@ss1',
          name: 'Test User',
        })
        .expect(409);
    });

    it('should return 400 for invalid payload (missing fields)', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email: 'bad' })
        .expect(400);
    });

    it('should return 400 for weak password', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: 'valid@example.com',
          password: '123',
          name: 'Test',
        })
        .expect(400);
    });
  });

  // ─── Login ─────────────────────────────────────────────────────────────

  describe('POST /auth/login', () => {
    it('should login successfully (200)', async () => {
      // bcryptjs is not mocked at module level for E2E, so we mock at prisma level
      // The service calls bcrypt.compare internally. We need to provide a hash that matches.
      // Instead, we can mock the bcryptjs module for E2E too.
      const bcrypt = require('bcryptjs');
      jest.spyOn(bcrypt, 'compare').mockResolvedValue(true);

      prisma.account.findUnique.mockResolvedValue(mockAccount);
      prisma.account.update.mockResolvedValue(mockAccount);
      prisma.refreshToken.create.mockResolvedValue({ id: 'rt-1', token: 'refresh-token' });

      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'StrongP@ss1',
        })
        .expect(200);

      expect(res.body).toHaveProperty('accessToken');
      expect(res.body).toHaveProperty('refreshToken');
    });

    it('should return 401 for wrong password', async () => {
      const bcrypt = require('bcryptjs');
      jest.spyOn(bcrypt, 'compare').mockResolvedValue(false);

      prisma.account.findUnique.mockResolvedValue(mockAccount);
      prisma.account.update.mockResolvedValue(mockAccount);

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'WrongPassword1!',
        })
        .expect(401);
    });

    it('should return 401 for non-existent email', async () => {
      prisma.account.findUnique.mockResolvedValue(null);

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'noone@example.com',
          password: 'SomeP@ss1',
        })
        .expect(401);
    });
  });

  // ─── Refresh Token ─────────────────────────────────────────────────────

  describe('POST /auth/refresh', () => {
    it('should refresh tokens (200)', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-1',
        token: 'valid-refresh-token',
        expiresAt: new Date(Date.now() + 86400000),
        account: mockAccount,
      });
      prisma.refreshToken.delete.mockResolvedValue({});
      prisma.refreshToken.create.mockResolvedValue({});

      const res = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: 'valid-refresh-token' })
        .expect(200);

      expect(res.body).toHaveProperty('accessToken');
      expect(res.body).toHaveProperty('refreshToken');
    });

    it('should return 401 for invalid refresh token', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue(null);

      await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: 'invalid-token' })
        .expect(401);
    });
  });

  // ─── Logout ────────────────────────────────────────────────────────────

  describe('POST /auth/logout', () => {
    it('should logout successfully (200)', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-1',
        accountId: 'account-uuid-1',
      });
      prisma.refreshToken.delete.mockResolvedValue({});

      const res = await request(app.getHttpServer())
        .post('/auth/logout')
        .send({ refreshToken: 'some-refresh-token' })
        .expect(200);

      expect(res.body.message).toContain('Logged out successfully');
    });
  });

  // ─── Forgot & Reset Password ──────────────────────────────────────────

  describe('POST /auth/forgot-password', () => {
    it('should always return 200 to prevent email enumeration', async () => {
      prisma.account.findUnique.mockResolvedValue(null);

      const res = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: 'anyone@example.com' })
        .expect(200);

      expect(res.body.message).toContain('reset link');
    });
  });
});
