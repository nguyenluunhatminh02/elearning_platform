import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import {
  ConflictException,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaService } from '../kafka/kafka.service';
import * as bcrypt from 'bcryptjs';
import * as speakeasy from 'speakeasy';
import * as QRCode from 'qrcode';

// ─── Mock external modules ────────────────────────────────────────────────────
jest.mock('bcryptjs');
jest.mock('speakeasy');
jest.mock('qrcode');
jest.mock('uuid', () => ({ v4: () => 'mock-uuid-1234' }));
jest.mock('nodemailer', () => ({
  createTransport: jest.fn().mockReturnValue({
    sendMail: jest.fn().mockResolvedValue({}),
  }),
}));

describe('AuthService', () => {
  let service: AuthService;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let kafkaService: KafkaService;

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
  };

  const mockJwtService = {
    sign: jest.fn().mockReturnValue('mock-access-token'),
    verify: jest.fn(),
  };

  const mockKafkaService = {
    publish: jest.fn().mockResolvedValue(undefined),
  };

  const mockConfigService = {
    get: jest.fn((key: string, defaultValue?: string) => {
      const config: Record<string, string> = {
        FRONTEND_URL: 'http://localhost:3000',
        JWT_ISSUER: 'Elearning-platform',
        JWT_REFRESH_EXPIRY: '7d',
        SMTP_HOST: 'smtp.gmail.com',
        SMTP_PORT: '587',
        SMTP_USERNAME: 'test@test.com',
        SMTP_PASSWORD: 'password',
        MFA_ISSUER: 'Enterprise Elearning',
      };
      return config[key] ?? defaultValue ?? '';
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: KafkaService, useValue: mockKafkaService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    prisma = module.get<PrismaService>(PrismaService);
    jwtService = module.get<JwtService>(JwtService);
    kafkaService = module.get<KafkaService>(KafkaService);
  });

  // ─── Helper Factories ───────────────────────────────────────────────────

  const createMockAccount = (overrides = {}) => ({
    id: 'account-1',
    email: 'test@example.com',
    passwordHash: '$2a$12$hashedpassword',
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
    ...overrides,
  });

  // ─── REGISTER ───────────────────────────────────────────────────────────

  describe('register', () => {
    const registerDto = {
      email: 'new@example.com',
      password: 'StrongP@ss1',
      name: 'John Doe',
    };

    it('should create account, hash password, and publish Kafka event', async () => {
      mockPrisma.account.findUnique.mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-password');

      const createdAccount = createMockAccount({
        id: 'new-account-id',
        email: 'new@example.com',
        passwordHash: 'hashed-password',
        emailVerifyToken: 'mock-uuid-1234',
      });
      mockPrisma.account.create.mockResolvedValue(createdAccount);

      const result = await service.register(registerDto);

      expect(result).toEqual({
        message: 'Registration successful. Please check your email to verify your account.',
      });

      expect(mockPrisma.account.findUnique).toHaveBeenCalledWith({
        where: { email: 'new@example.com' },
      });

      expect(bcrypt.hash).toHaveBeenCalledWith('StrongP@ss1', 12);

      expect(mockPrisma.account.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          email: 'new@example.com',
          passwordHash: 'hashed-password',
          emailVerifyToken: 'mock-uuid-1234',
        }),
      });

      expect(mockKafkaService.publish).toHaveBeenCalledWith(
        'user.created',
        expect.objectContaining({
          accountId: 'new-account-id',
          email: 'new@example.com',
          name: 'John Doe',
        }),
        'new-account-id',
      );
    });

    it('should throw ConflictException for duplicate email', async () => {
      mockPrisma.account.findUnique.mockResolvedValue(createMockAccount());

      await expect(service.register(registerDto)).rejects.toThrow(ConflictException);
      expect(mockPrisma.account.create).not.toHaveBeenCalled();
    });

    it('should still succeed even if Kafka publish fails', async () => {
      mockPrisma.account.findUnique.mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-password');
      mockPrisma.account.create.mockResolvedValue(createMockAccount({ id: 'acc-1' }));
      mockKafkaService.publish.mockRejectedValue(new Error('Kafka down'));

      const result = await service.register(registerDto);
      expect(result.message).toContain('Registration successful');
    });
  });

  // ─── LOGIN ──────────────────────────────────────────────────────────────

  describe('login', () => {
    const loginDto = { email: 'test@example.com', password: 'StrongP@ss1' };

    it('should return tokens for valid credentials', async () => {
      const account = createMockAccount();
      mockPrisma.account.findUnique.mockResolvedValue(account);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockPrisma.account.update.mockResolvedValue(account);
      mockPrisma.refreshToken.create.mockResolvedValue({
        id: 'rt-1',
        token: 'mock-uuid-1234',
      });

      const result = await service.login(loginDto, 'Mozilla/5.0', '127.0.0.1');

      expect(result).toEqual({
        accessToken: 'mock-access-token',
        refreshToken: 'mock-uuid-1234',
      });
      expect(mockJwtService.sign).toHaveBeenCalledWith({
        sub: 'account-1',
        email: 'test@example.com',
        role: 'STUDENT',
      });
    });

    it('should throw UnauthorizedException for invalid password', async () => {
      const account = createMockAccount();
      mockPrisma.account.findUnique.mockResolvedValue(account);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);
      mockPrisma.account.update.mockResolvedValue(account);

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if email not found', async () => {
      mockPrisma.account.findUnique.mockResolvedValue(null);

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
    });

    it('should throw ForbiddenException if email not verified', async () => {
      const account = createMockAccount({ isEmailVerified: false });
      mockPrisma.account.findUnique.mockResolvedValue(account);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      await expect(service.login(loginDto)).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException if account is deactivated', async () => {
      const account = createMockAccount({ isActive: false });
      mockPrisma.account.findUnique.mockResolvedValue(account);

      await expect(service.login(loginDto)).rejects.toThrow(ForbiddenException);
    });

    it('should lock account after 5 failed attempts', async () => {
      const account = createMockAccount({ loginAttempts: 4 });
      mockPrisma.account.findUnique.mockResolvedValue(account);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);
      mockPrisma.account.update.mockResolvedValue(account);

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);

      expect(mockPrisma.account.update).toHaveBeenCalledWith({
        where: { id: 'account-1' },
        data: expect.objectContaining({
          loginAttempts: 5,
          lockedUntil: expect.any(Date),
        }),
      });
    });

    it('should throw HttpException when account is locked', async () => {
      const futureDate = new Date(Date.now() + 30 * 60 * 1000);
      const account = createMockAccount({ lockedUntil: futureDate });
      mockPrisma.account.findUnique.mockResolvedValue(account);

      await expect(service.login(loginDto)).rejects.toThrow(HttpException);
    });

    it('should require MFA code when MFA is enabled and no code provided', async () => {
      const account = createMockAccount({
        mfaEnabled: true,
        mfaSecret: 'JBSWY3DPEHPK3PXP',
      });
      mockPrisma.account.findUnique.mockResolvedValue(account);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await service.login(loginDto);

      expect(result).toEqual({
        accessToken: '',
        refreshToken: '',
        mfaRequired: true,
      });
    });

    it('should throw UnauthorizedException for invalid MFA code', async () => {
      const account = createMockAccount({
        mfaEnabled: true,
        mfaSecret: 'JBSWY3DPEHPK3PXP',
      });
      mockPrisma.account.findUnique.mockResolvedValue(account);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (speakeasy.totp.verify as jest.Mock).mockReturnValue(false);

      await expect(
        service.login({ ...loginDto, mfaCode: '000000' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should succeed with valid MFA code', async () => {
      const account = createMockAccount({
        mfaEnabled: true,
        mfaSecret: 'JBSWY3DPEHPK3PXP',
      });
      mockPrisma.account.findUnique.mockResolvedValue(account);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (speakeasy.totp.verify as jest.Mock).mockReturnValue(true);
      mockPrisma.account.update.mockResolvedValue(account);
      mockPrisma.refreshToken.create.mockResolvedValue({ id: 'rt-1', token: 'mock-uuid-1234' });

      const result = await service.login({ ...loginDto, mfaCode: '123456' });
      expect(result.accessToken).toBe('mock-access-token');
    });

    it('should throw for OAuth-only account (no password hash)', async () => {
      const account = createMockAccount({ passwordHash: null });
      mockPrisma.account.findUnique.mockResolvedValue(account);

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
    });
  });

  // ─── REFRESH TOKEN ──────────────────────────────────────────────────────

  describe('refreshToken', () => {
    it('should return new tokens for valid refresh token', async () => {
      const existingToken = {
        id: 'rt-1',
        token: 'valid-refresh-token',
        accountId: 'account-1',
        expiresAt: new Date(Date.now() + 86400000),
        account: createMockAccount(),
      };
      mockPrisma.refreshToken.findUnique.mockResolvedValue(existingToken);
      mockPrisma.refreshToken.delete.mockResolvedValue(existingToken);
      mockPrisma.refreshToken.create.mockResolvedValue({ id: 'rt-2', token: 'mock-uuid-1234' });

      const result = await service.refreshToken('valid-refresh-token', 'Mozilla/5.0', '127.0.0.1');

      expect(result).toEqual({
        accessToken: 'mock-access-token',
        refreshToken: 'mock-uuid-1234',
      });

      // Old token should be deleted (rotation)
      expect(mockPrisma.refreshToken.delete).toHaveBeenCalledWith({
        where: { id: 'rt-1' },
      });

      // New token should be created
      expect(mockPrisma.refreshToken.create).toHaveBeenCalled();
    });

    it('should throw UnauthorizedException for invalid refresh token', async () => {
      mockPrisma.refreshToken.findUnique.mockResolvedValue(null);

      await expect(service.refreshToken('invalid-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException for expired refresh token', async () => {
      const expiredToken = {
        id: 'rt-1',
        token: 'expired-token',
        accountId: 'account-1',
        expiresAt: new Date(Date.now() - 86400000), // yesterday
        account: createMockAccount(),
      };
      mockPrisma.refreshToken.findUnique.mockResolvedValue(expiredToken);
      mockPrisma.refreshToken.delete.mockResolvedValue(expiredToken);

      await expect(service.refreshToken('expired-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw ForbiddenException for deactivated account', async () => {
      const tokenWithInactiveAccount = {
        id: 'rt-1',
        token: 'valid-token',
        accountId: 'account-1',
        expiresAt: new Date(Date.now() + 86400000),
        account: createMockAccount({ isActive: false }),
      };
      mockPrisma.refreshToken.findUnique.mockResolvedValue(tokenWithInactiveAccount);

      await expect(service.refreshToken('valid-token')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  // ─── LOGOUT ─────────────────────────────────────────────────────────────

  describe('logout', () => {
    it('should delete refresh token and return success', async () => {
      const existingToken = { id: 'rt-1', token: 'some-token', accountId: 'account-1' };
      mockPrisma.refreshToken.findUnique.mockResolvedValue(existingToken);
      mockPrisma.refreshToken.delete.mockResolvedValue(existingToken);

      const result = await service.logout('some-token');

      expect(result).toEqual({ message: 'Logged out successfully' });
      expect(mockPrisma.refreshToken.delete).toHaveBeenCalledWith({
        where: { id: 'rt-1' },
      });
    });

    it('should return success even if token not found', async () => {
      mockPrisma.refreshToken.findUnique.mockResolvedValue(null);

      const result = await service.logout('non-existent-token');
      expect(result).toEqual({ message: 'Logged out successfully' });
      expect(mockPrisma.refreshToken.delete).not.toHaveBeenCalled();
    });
  });

  // ─── FORGOT PASSWORD ───────────────────────────────────────────────────

  describe('forgotPassword', () => {
    it('should generate reset token and send email for existing account', async () => {
      const account = createMockAccount();
      mockPrisma.account.findUnique.mockResolvedValue(account);
      mockPrisma.account.update.mockResolvedValue(account);

      const result = await service.forgotPassword('test@example.com');

      expect(result.message).toContain('reset link has been sent');
      expect(mockPrisma.account.update).toHaveBeenCalledWith({
        where: { id: 'account-1' },
        data: expect.objectContaining({
          resetToken: 'mock-uuid-1234',
          resetTokenExpiry: expect.any(Date),
        }),
      });
    });

    it('should return success even if email not found (prevent enumeration)', async () => {
      mockPrisma.account.findUnique.mockResolvedValue(null);

      const result = await service.forgotPassword('nonexistent@example.com');

      expect(result.message).toContain('reset link has been sent');
      expect(mockPrisma.account.update).not.toHaveBeenCalled();
    });
  });

  // ─── RESET PASSWORD ────────────────────────────────────────────────────

  describe('resetPassword', () => {
    it('should update password with valid token', async () => {
      const account = createMockAccount({
        resetToken: 'valid-reset-token',
        resetTokenExpiry: new Date(Date.now() + 3600000),
      });
      mockPrisma.account.findFirst.mockResolvedValue(account);
      (bcrypt.hash as jest.Mock).mockResolvedValue('new-hashed-password');
      mockPrisma.account.update.mockResolvedValue(account);
      mockPrisma.refreshToken.deleteMany.mockResolvedValue({ count: 0 });

      const result = await service.resetPassword('valid-reset-token', 'NewStrongP@ss1');

      expect(result.message).toContain('Password has been reset successfully');
      expect(mockPrisma.account.update).toHaveBeenCalledWith({
        where: { id: 'account-1' },
        data: expect.objectContaining({
          passwordHash: 'new-hashed-password',
          resetToken: null,
          resetTokenExpiry: null,
          loginAttempts: 0,
          lockedUntil: null,
        }),
      });

      // All refresh tokens invalidated for security
      expect(mockPrisma.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { accountId: 'account-1' },
      });
    });

    it('should throw BadRequestException for invalid/expired token', async () => {
      mockPrisma.account.findFirst.mockResolvedValue(null);

      await expect(service.resetPassword('invalid-token', 'NewPass1!')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ─── VERIFY EMAIL ──────────────────────────────────────────────────────

  describe('verifyEmail', () => {
    it('should mark account as verified', async () => {
      const account = createMockAccount({
        isEmailVerified: false,
        emailVerifyToken: 'verify-token',
        emailVerifyExpiry: new Date(Date.now() + 86400000),
      });
      mockPrisma.account.findFirst.mockResolvedValue(account);
      mockPrisma.account.update.mockResolvedValue({
        ...account,
        isEmailVerified: true,
      });

      const result = await service.verifyEmail('verify-token');

      expect(result.message).toContain('Email verified successfully');
      expect(mockPrisma.account.update).toHaveBeenCalledWith({
        where: { id: 'account-1' },
        data: {
          isEmailVerified: true,
          emailVerifyToken: null,
          emailVerifyExpiry: null,
        },
      });
    });

    it('should throw BadRequestException for invalid/expired verification token', async () => {
      mockPrisma.account.findFirst.mockResolvedValue(null);

      await expect(service.verifyEmail('bad-token')).rejects.toThrow(BadRequestException);
    });
  });

  // ─── SETUP MFA ──────────────────────────────────────────────────────────

  describe('setupMfa', () => {
    it('should generate TOTP secret and QR code', async () => {
      const account = createMockAccount({ mfaEnabled: false });
      mockPrisma.account.findUnique.mockResolvedValue(account);

      const mockSecret = {
        base32: 'JBSWY3DPEHPK3PXP',
        otpauth_url: 'otpauth://totp/Elearning?secret=JBSWY3DPEHPK3PXP',
      };
      (speakeasy.generateSecret as jest.Mock).mockReturnValue(mockSecret);
      (QRCode.toDataURL as jest.Mock).mockResolvedValue('data:image/png;base64,qrcode');
      mockPrisma.account.update.mockResolvedValue(account);

      const result = await service.setupMfa('account-1');

      expect(result).toEqual({
        secret: 'JBSWY3DPEHPK3PXP',
        qrCodeUrl: 'data:image/png;base64,qrcode',
        otpauthUrl: 'otpauth://totp/Elearning?secret=JBSWY3DPEHPK3PXP',
      });

      expect(mockPrisma.account.update).toHaveBeenCalledWith({
        where: { id: 'account-1' },
        data: { mfaSecret: 'JBSWY3DPEHPK3PXP' },
      });
    });

    it('should throw ConflictException if MFA already enabled', async () => {
      const account = createMockAccount({ mfaEnabled: true });
      mockPrisma.account.findUnique.mockResolvedValue(account);

      await expect(service.setupMfa('account-1')).rejects.toThrow(ConflictException);
    });

    it('should throw NotFoundException if account not found', async () => {
      mockPrisma.account.findUnique.mockResolvedValue(null);

      await expect(service.setupMfa('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  // ─── HANDLE OAUTH LOGIN ────────────────────────────────────────────────

  describe('handleOAuthLogin', () => {
    const oauthUser = {
      provider: 'google',
      providerId: 'google-123',
      email: 'oauth@example.com',
      name: 'OAuth User',
      avatar: 'https://example.com/avatar.png',
    };

    it('should login existing OAuth user', async () => {
      const account = createMockAccount({ email: 'oauth@example.com' });
      const oauthAccount = {
        id: 'oa-1',
        provider: 'google',
        providerId: 'google-123',
        accountId: 'account-1',
        account,
      };

      mockPrisma.oAuthAccount.findUnique.mockResolvedValue(oauthAccount);
      mockPrisma.account.update.mockResolvedValue(account);
      mockPrisma.refreshToken.create.mockResolvedValue({ id: 'rt-1', token: 'mock-uuid-1234' });

      const result = await service.handleOAuthLogin(oauthUser, 'Mozilla/5.0', '127.0.0.1');

      expect(result).toEqual({
        accessToken: 'mock-access-token',
        refreshToken: 'mock-uuid-1234',
      });
    });

    it('should create new account for new OAuth user without existing account', async () => {
      mockPrisma.oAuthAccount.findUnique.mockResolvedValue(null);
      mockPrisma.account.findUnique.mockResolvedValue(null);

      const newAccount = createMockAccount({
        id: 'new-oauth-account',
        email: 'oauth@example.com',
        isEmailVerified: true,
      });
      mockPrisma.account.create.mockResolvedValue(newAccount);
      mockPrisma.oAuthAccount.create.mockResolvedValue({ id: 'oa-new' });
      mockPrisma.account.update.mockResolvedValue(newAccount);
      mockPrisma.refreshToken.create.mockResolvedValue({ id: 'rt-1', token: 'mock-uuid-1234' });

      const result = await service.handleOAuthLogin(oauthUser, 'Mozilla/5.0', '127.0.0.1');

      expect(result.accessToken).toBe('mock-access-token');
      expect(mockPrisma.account.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          email: 'oauth@example.com',
          isEmailVerified: true,
        }),
      });
      expect(mockKafkaService.publish).toHaveBeenCalledWith(
        'user.created',
        expect.objectContaining({
          accountId: 'new-oauth-account',
          provider: 'google',
        }),
        'new-oauth-account',
      );
    });

    it('should link OAuth to existing account with same email', async () => {
      mockPrisma.oAuthAccount.findUnique.mockResolvedValue(null);
      const existingAccount = createMockAccount({ email: 'oauth@example.com' });
      mockPrisma.account.findUnique.mockResolvedValue(existingAccount);
      mockPrisma.oAuthAccount.create.mockResolvedValue({ id: 'oa-new' });
      mockPrisma.account.update.mockResolvedValue(existingAccount);
      mockPrisma.refreshToken.create.mockResolvedValue({ id: 'rt-1', token: 'mock-uuid-1234' });

      const result = await service.handleOAuthLogin(oauthUser);

      expect(result.accessToken).toBeDefined();
      expect(mockPrisma.oAuthAccount.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          provider: 'google',
          providerId: 'google-123',
          accountId: 'account-1',
        }),
      });
    });

    it('should throw BadRequestException if OAuth has no email', async () => {
      const noEmailUser = { ...oauthUser, email: null };

      await expect(service.handleOAuthLogin(noEmailUser)).rejects.toThrow(BadRequestException);
    });

    it('should throw ForbiddenException if linked account is deactivated', async () => {
      const account = createMockAccount({ email: 'oauth@example.com', isActive: false });
      const oauthAccount = {
        id: 'oa-1',
        provider: 'google',
        providerId: 'google-123',
        accountId: 'account-1',
        account,
      };

      mockPrisma.oAuthAccount.findUnique.mockResolvedValue(oauthAccount);

      await expect(service.handleOAuthLogin(oauthUser)).rejects.toThrow(ForbiddenException);
    });
  });
});
