import {
  Injectable,
  HttpException,
  HttpStatus,
  Logger,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import * as speakeasy from 'speakeasy';
import * as QRCode from 'qrcode';
import * as nodemailer from 'nodemailer';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaService } from '../kafka/kafka.service';
import { RegisterDto, LoginDto } from './dto';

const SALT_ROUNDS = 12;
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_DURATION_MINUTES = 30;
const EMAIL_VERIFY_EXPIRY_HOURS = 24;
const RESET_TOKEN_EXPIRY_HOURS = 1;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly transporter: nodemailer.Transporter;
  private readonly frontendUrl: string;
  private readonly jwtIssuer: string;
  private readonly refreshExpiry: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly kafkaService: KafkaService,
  ) {
    this.frontendUrl = this.configService.get<string>('FRONTEND_URL', 'http://localhost:3000');
    this.jwtIssuer = this.configService.get<string>('JWT_ISSUER', 'Elearning-platform');
    this.refreshExpiry = this.configService.get<string>('JWT_REFRESH_EXPIRY', '7d');

    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('SMTP_HOST', 'smtp.gmail.com'),
      port: this.configService.get<number>('SMTP_PORT', 587),
      secure: false,
      auth: {
        user: this.configService.get<string>('SMTP_USERNAME', ''),
        pass: this.configService.get<string>('SMTP_PASSWORD', ''),
      },
    });
  }

  // ─── REGISTER ────────────────────────────────────────────────────────────

  async register(dto: RegisterDto): Promise<{ message: string }> {
    const existing = await this.prisma.account.findUnique({
      where: { email: dto.email.toLowerCase().trim() },
    });

    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);
    const emailVerifyToken = uuidv4();
    const emailVerifyExpiry = new Date();
    emailVerifyExpiry.setHours(emailVerifyExpiry.getHours() + EMAIL_VERIFY_EXPIRY_HOURS);

    const account = await this.prisma.account.create({
      data: {
        email: dto.email.toLowerCase().trim(),
        passwordHash,
        emailVerifyToken,
        emailVerifyExpiry,
      },
    });

    // Publish USER_CREATED event to Kafka
    try {
      await this.kafkaService.publish('user.created', {
        accountId: account.id,
        email: account.email,
        name: dto.name,
        role: account.role,
        createdAt: account.createdAt.toISOString(),
      }, account.id);
    } catch (error) {
      this.logger.error('Failed to publish USER_CREATED event', error);
    }

    // Send verification email
    try {
      await this.sendVerificationEmail(account.email, emailVerifyToken);
    } catch (error) {
      this.logger.error(`Failed to send verification email to ${account.email}`, error);
    }

    this.logger.log(`Account registered: ${account.email}`);
    return { message: 'Registration successful. Please check your email to verify your account.' };
  }

  // ─── LOGIN ───────────────────────────────────────────────────────────────

  async login(
    dto: LoginDto,
    userAgent?: string,
    ipAddress?: string,
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    mfaRequired?: boolean;
  }> {
    const email = dto.email.toLowerCase().trim();

    const account = await this.prisma.account.findUnique({
      where: { email },
    });

    if (!account) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!account.isActive) {
      throw new ForbiddenException('Account is deactivated');
    }

    // Check account lockout
    if (account.lockedUntil && account.lockedUntil > new Date()) {
      const remainingMinutes = Math.ceil(
        (account.lockedUntil.getTime() - Date.now()) / 60000,
      );
      throw new HttpException(
        `Account is locked. Try again in ${remainingMinutes} minutes.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Validate password
    if (!account.passwordHash) {
      throw new UnauthorizedException(
        'This account uses social login. Please sign in with your OAuth provider.',
      );
    }

    const isPasswordValid = await bcrypt.compare(dto.password, account.passwordHash);
    if (!isPasswordValid) {
      // Increment login attempts
      const attempts = account.loginAttempts + 1;
      const updateData: any = { loginAttempts: attempts };

      if (attempts >= MAX_LOGIN_ATTEMPTS) {
        const lockedUntil = new Date();
        lockedUntil.setMinutes(lockedUntil.getMinutes() + LOCK_DURATION_MINUTES);
        updateData.lockedUntil = lockedUntil;
        this.logger.warn(`Account locked due to ${attempts} failed attempts: ${email}`);
      }

      await this.prisma.account.update({
        where: { id: account.id },
        data: updateData,
      });

      throw new UnauthorizedException('Invalid email or password');
    }

    // Check email verification
    if (!account.isEmailVerified) {
      throw new ForbiddenException(
        'Email not verified. Please verify your email before logging in.',
      );
    }

    // Check MFA
    if (account.mfaEnabled) {
      if (!dto.mfaCode) {
        return {
          accessToken: '',
          refreshToken: '',
          mfaRequired: true,
        };
      }

      const isMfaValid = speakeasy.totp.verify({
        secret: account.mfaSecret!,
        encoding: 'base32',
        token: dto.mfaCode,
        window: 2,
      });

      if (!isMfaValid) {
        throw new UnauthorizedException('Invalid MFA code');
      }
    }

    // Reset login attempts on successful login
    await this.prisma.account.update({
      where: { id: account.id },
      data: {
        loginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    // Generate tokens
    const tokens = await this.generateTokens(account.id, account.email, account.role);

    // Store refresh token
    const refreshExpiry = this.parseExpiry(this.refreshExpiry);
    await this.prisma.refreshToken.create({
      data: {
        token: tokens.refreshToken,
        accountId: account.id,
        userAgent: userAgent || null,
        ipAddress: ipAddress || null,
        expiresAt: refreshExpiry,
      },
    });

    this.logger.log(`Login successful: ${email}`);
    return tokens;
  }

  // ─── REFRESH TOKEN ───────────────────────────────────────────────────────

  async refreshToken(
    refreshTokenValue: string,
    userAgent?: string,
    ipAddress?: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const existingToken = await this.prisma.refreshToken.findUnique({
      where: { token: refreshTokenValue },
      include: { account: true },
    });

    if (!existingToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (existingToken.expiresAt < new Date()) {
      // Delete expired token
      await this.prisma.refreshToken.delete({
        where: { id: existingToken.id },
      });
      throw new UnauthorizedException('Refresh token has expired');
    }

    if (!existingToken.account.isActive) {
      throw new ForbiddenException('Account is deactivated');
    }

    // Rotate: delete old refresh token
    await this.prisma.refreshToken.delete({
      where: { id: existingToken.id },
    });

    // Generate new tokens
    const tokens = await this.generateTokens(
      existingToken.account.id,
      existingToken.account.email,
      existingToken.account.role,
    );

    // Store new refresh token
    const refreshExpiry = this.parseExpiry(this.refreshExpiry);
    await this.prisma.refreshToken.create({
      data: {
        token: tokens.refreshToken,
        accountId: existingToken.account.id,
        userAgent: userAgent || null,
        ipAddress: ipAddress || null,
        expiresAt: refreshExpiry,
      },
    });

    this.logger.log(`Token refreshed for account: ${existingToken.account.email}`);
    return tokens;
  }

  // ─── LOGOUT ──────────────────────────────────────────────────────────────

  async logout(refreshTokenValue: string): Promise<{ message: string }> {
    const existingToken = await this.prisma.refreshToken.findUnique({
      where: { token: refreshTokenValue },
    });

    if (existingToken) {
      await this.prisma.refreshToken.delete({
        where: { id: existingToken.id },
      });
      this.logger.log(`Refresh token revoked for account: ${existingToken.accountId}`);
    }

    return { message: 'Logged out successfully' };
  }

  // ─── FORGOT PASSWORD ────────────────────────────────────────────────────

  async forgotPassword(email: string): Promise<{ message: string }> {
    const account = await this.prisma.account.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    // Always return success to prevent email enumeration
    if (!account) {
      return { message: 'If an account with that email exists, a reset link has been sent.' };
    }

    const resetToken = uuidv4();
    const resetTokenExpiry = new Date();
    resetTokenExpiry.setHours(resetTokenExpiry.getHours() + RESET_TOKEN_EXPIRY_HOURS);

    await this.prisma.account.update({
      where: { id: account.id },
      data: { resetToken, resetTokenExpiry },
    });

    try {
      await this.sendPasswordResetEmail(account.email, resetToken);
    } catch (error) {
      this.logger.error(`Failed to send reset email to ${account.email}`, error);
    }

    this.logger.log(`Password reset requested for: ${email}`);
    return { message: 'If an account with that email exists, a reset link has been sent.' };
  }

  // ─── RESET PASSWORD ─────────────────────────────────────────────────────

  async resetPassword(
    token: string,
    newPassword: string,
  ): Promise<{ message: string }> {
    const account = await this.prisma.account.findFirst({
      where: {
        resetToken: token,
        resetTokenExpiry: { gt: new Date() },
      },
    });

    if (!account) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

    await this.prisma.account.update({
      where: { id: account.id },
      data: {
        passwordHash,
        resetToken: null,
        resetTokenExpiry: null,
        loginAttempts: 0,
        lockedUntil: null,
      },
    });

    // Invalidate all refresh tokens for security
    await this.prisma.refreshToken.deleteMany({
      where: { accountId: account.id },
    });

    this.logger.log(`Password reset completed for: ${account.email}`);
    return { message: 'Password has been reset successfully. Please log in with your new password.' };
  }

  // ─── VERIFY EMAIL ───────────────────────────────────────────────────────

  async verifyEmail(token: string): Promise<{ message: string }> {
    const account = await this.prisma.account.findFirst({
      where: {
        emailVerifyToken: token,
        emailVerifyExpiry: { gt: new Date() },
      },
    });

    if (!account) {
      throw new BadRequestException('Invalid or expired verification token');
    }

    await this.prisma.account.update({
      where: { id: account.id },
      data: {
        isEmailVerified: true,
        emailVerifyToken: null,
        emailVerifyExpiry: null,
      },
    });

    this.logger.log(`Email verified for: ${account.email}`);
    return { message: 'Email verified successfully. You can now log in.' };
  }

  // ─── MFA SETUP ──────────────────────────────────────────────────────────

  async setupMfa(
    accountId: string,
  ): Promise<{ secret: string; qrCodeUrl: string; otpauthUrl: string }> {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
    });

    if (!account) {
      throw new NotFoundException('Account not found');
    }

    if (account.mfaEnabled) {
      throw new ConflictException('MFA is already enabled');
    }

    const mfaIssuer = this.configService.get<string>('MFA_ISSUER', 'Enterprise Elearning');

    const secret = speakeasy.generateSecret({
      name: `${mfaIssuer} (${account.email})`,
      issuer: mfaIssuer,
      length: 32,
    });

    // Save secret temporarily (will be confirmed on verify)
    await this.prisma.account.update({
      where: { id: accountId },
      data: { mfaSecret: secret.base32 },
    });

    const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url!);

    this.logger.log(`MFA setup initiated for: ${account.email}`);
    return {
      secret: secret.base32,
      qrCodeUrl,
      otpauthUrl: secret.otpauth_url!,
    };
  }

  // ─── MFA VERIFY ─────────────────────────────────────────────────────────

  async verifyMfa(
    accountId: string,
    mfaCode: string,
  ): Promise<{ message: string }> {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
    });

    if (!account) {
      throw new NotFoundException('Account not found');
    }

    if (!account.mfaSecret) {
      throw new BadRequestException('MFA has not been set up. Please call setup first.');
    }

    const isValid = speakeasy.totp.verify({
      secret: account.mfaSecret,
      encoding: 'base32',
      token: mfaCode,
      window: 2,
    });

    if (!isValid) {
      throw new UnauthorizedException('Invalid MFA code');
    }

    await this.prisma.account.update({
      where: { id: accountId },
      data: { mfaEnabled: true },
    });

    this.logger.log(`MFA enabled for: ${account.email}`);
    return { message: 'MFA has been enabled successfully' };
  }

  // ─── MFA DISABLE ────────────────────────────────────────────────────────

  async disableMfa(
    accountId: string,
    mfaCode: string,
  ): Promise<{ message: string }> {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
    });

    if (!account) {
      throw new NotFoundException('Account not found');
    }

    if (!account.mfaEnabled || !account.mfaSecret) {
      throw new BadRequestException('MFA is not enabled');
    }

    const isValid = speakeasy.totp.verify({
      secret: account.mfaSecret,
      encoding: 'base32',
      token: mfaCode,
      window: 2,
    });

    if (!isValid) {
      throw new UnauthorizedException('Invalid MFA code. Cannot disable MFA.');
    }

    await this.prisma.account.update({
      where: { id: accountId },
      data: {
        mfaEnabled: false,
        mfaSecret: null,
      },
    });

    this.logger.log(`MFA disabled for: ${account.email}`);
    return { message: 'MFA has been disabled successfully' };
  }

  // ─── OAUTH LOGIN ────────────────────────────────────────────────────────

  async handleOAuthLogin(
    oauthUser: {
      provider: string;
      providerId: string;
      email: string | null;
      name: string;
      avatar?: string | null;
    },
    userAgent?: string,
    ipAddress?: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    if (!oauthUser.email) {
      throw new BadRequestException(
        'Email is required from OAuth provider. Please grant email permission.',
      );
    }

    const email = oauthUser.email.toLowerCase().trim();

    // Check if OAuth account already linked
    let oauthAccount = await this.prisma.oAuthAccount.findUnique({
      where: {
        provider_providerId: {
          provider: oauthUser.provider,
          providerId: oauthUser.providerId,
        },
      },
      include: { account: true },
    });

    let account;

    if (oauthAccount) {
      // Existing OAuth link — use associated account
      account = oauthAccount.account;
    } else {
      // Check if an account with this email already exists
      account = await this.prisma.account.findUnique({
        where: { email },
      });

      if (!account) {
        // Create new account (email auto-verified via OAuth)
        account = await this.prisma.account.create({
          data: {
            email,
            isEmailVerified: true,
          },
        });

        // Publish USER_CREATED event
        try {
          await this.kafkaService.publish('user.created', {
            accountId: account.id,
            email: account.email,
            name: oauthUser.name,
            avatar: oauthUser.avatar || null,
            role: account.role,
            provider: oauthUser.provider,
            createdAt: account.createdAt.toISOString(),
          }, account.id);
        } catch (error) {
          this.logger.error('Failed to publish USER_CREATED event for OAuth user', error);
        }
      }

      // Link OAuth account
      await this.prisma.oAuthAccount.create({
        data: {
          provider: oauthUser.provider,
          providerId: oauthUser.providerId,
          accountId: account.id,
        },
      });
    }

    if (!account.isActive) {
      throw new ForbiddenException('Account is deactivated');
    }

    // Update last login
    await this.prisma.account.update({
      where: { id: account.id },
      data: { lastLoginAt: new Date(), isEmailVerified: true },
    });

    // Generate tokens
    const tokens = await this.generateTokens(account.id, account.email, account.role);

    // Store refresh token
    const refreshExpiry = this.parseExpiry(this.refreshExpiry);
    await this.prisma.refreshToken.create({
      data: {
        token: tokens.refreshToken,
        accountId: account.id,
        userAgent: userAgent || null,
        ipAddress: ipAddress || null,
        expiresAt: refreshExpiry,
      },
    });

    this.logger.log(`OAuth login successful: ${email} via ${oauthUser.provider}`);
    return tokens;
  }

  // ─── PRIVATE HELPERS ────────────────────────────────────────────────────

  private async generateTokens(
    accountId: string,
    email: string,
    role: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const payload = {
      sub: accountId,
      email,
      role,
    };

    const accessToken = this.jwtService.sign(payload);

    // Refresh token is a random UUID stored in DB (opaque token)
    const refreshToken = uuidv4();

    return { accessToken, refreshToken };
  }

  private parseExpiry(expiry: string): Date {
    const now = new Date();
    const match = expiry.match(/^(\d+)([smhd])$/);

    if (!match) {
      // Default to 7 days
      now.setDate(now.getDate() + 7);
      return now;
    }

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
      case 's':
        now.setSeconds(now.getSeconds() + value);
        break;
      case 'm':
        now.setMinutes(now.getMinutes() + value);
        break;
      case 'h':
        now.setHours(now.getHours() + value);
        break;
      case 'd':
        now.setDate(now.getDate() + value);
        break;
      default:
        now.setDate(now.getDate() + 7);
    }

    return now;
  }

  private async sendVerificationEmail(
    email: string,
    token: string,
  ): Promise<void> {
    const verificationUrl = `${this.frontendUrl}/verify-email?token=${token}`;

    await this.transporter.sendMail({
      from: `"Elearning Platform" <${this.configService.get<string>('SMTP_USERNAME', '')}>`,
      to: email,
      subject: 'Verify Your Email Address',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Verify Your Email</h2>
          <p>Thank you for registering! Please click the link below to verify your email address:</p>
          <a href="${verificationUrl}" 
             style="display: inline-block; padding: 12px 24px; background-color: #4F46E5; color: white; text-decoration: none; border-radius: 6px; margin: 16px 0;">
            Verify Email
          </a>
          <p style="color: #666; font-size: 14px;">
            This link will expire in ${EMAIL_VERIFY_EXPIRY_HOURS} hours.
          </p>
          <p style="color: #666; font-size: 14px;">
            If you didn't create an account, please ignore this email.
          </p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="color: #999; font-size: 12px;">Elearning Platform</p>
        </div>
      `,
    });

    this.logger.log(`Verification email sent to: ${email}`);
  }

  private async sendPasswordResetEmail(
    email: string,
    token: string,
  ): Promise<void> {
    const resetUrl = `${this.frontendUrl}/reset-password?token=${token}`;

    await this.transporter.sendMail({
      from: `"Elearning Platform" <${this.configService.get<string>('SMTP_USERNAME', '')}>`,
      to: email,
      subject: 'Reset Your Password',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Reset Your Password</h2>
          <p>You requested a password reset. Click the link below to set a new password:</p>
          <a href="${resetUrl}" 
             style="display: inline-block; padding: 12px 24px; background-color: #4F46E5; color: white; text-decoration: none; border-radius: 6px; margin: 16px 0;">
            Reset Password
          </a>
          <p style="color: #666; font-size: 14px;">
            This link will expire in ${RESET_TOKEN_EXPIRY_HOURS} hour(s).
          </p>
          <p style="color: #666; font-size: 14px;">
            If you didn't request this, please ignore this email. Your password will remain unchanged.
          </p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="color: #999; font-size: 12px;">Elearning Platform</p>
        </div>
      `,
    });

    this.logger.log(`Password reset email sent to: ${email}`);
  }
}
