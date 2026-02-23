import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import {
  RegisterDto,
  LoginDto,
  RefreshTokenDto,
  ForgotPasswordDto,
  ResetPasswordDto,
} from './dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { GoogleAuthGuard } from './guards/google-auth.guard';
import { GitHubAuthGuard } from './guards/github-auth.guard';
import { MicrosoftAuthGuard } from './guards/microsoft-auth.guard';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private readonly authService: AuthService) {}

  // ─── REGISTER ────────────────────────────────────────────────────────────

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new account' })
  @ApiResponse({ status: 201, description: 'Registration successful' })
  @ApiResponse({ status: 409, description: 'Email already exists' })
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  // ─── LOGIN ───────────────────────────────────────────────────────────────

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({ status: 403, description: 'Email not verified or account deactivated' })
  @ApiResponse({ status: 429, description: 'Account locked due to too many attempts' })
  async login(@Body() dto: LoginDto, @Req() req: Request) {
    const userAgent = req.headers['user-agent'];
    const ipAddress =
      (req.headers['x-forwarded-for'] as string) ||
      req.socket.remoteAddress ||
      '';
    return this.authService.login(dto, userAgent, ipAddress);
  }

  // ─── REFRESH TOKEN ───────────────────────────────────────────────────────

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token using refresh token' })
  @ApiResponse({ status: 200, description: 'Token refreshed' })
  @ApiResponse({ status: 401, description: 'Invalid or expired refresh token' })
  async refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    const userAgent = req.headers['user-agent'];
    const ipAddress =
      (req.headers['x-forwarded-for'] as string) ||
      req.socket.remoteAddress ||
      '';
    return this.authService.refreshToken(dto.refreshToken, userAgent, ipAddress);
  }

  // ─── LOGOUT ──────────────────────────────────────────────────────────────

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout and invalidate refresh token' })
  @ApiResponse({ status: 200, description: 'Logged out successfully' })
  async logout(@Body() dto: RefreshTokenDto) {
    return this.authService.logout(dto.refreshToken);
  }

  // ─── FORGOT PASSWORD ────────────────────────────────────────────────────

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset email' })
  @ApiResponse({ status: 200, description: 'Reset link sent if email exists' })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  // ─── RESET PASSWORD ─────────────────────────────────────────────────────

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password with token' })
  @ApiResponse({ status: 200, description: 'Password reset successful' })
  @ApiResponse({ status: 400, description: 'Invalid or expired token' })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.token, dto.newPassword);
  }

  // ─── VERIFY EMAIL ───────────────────────────────────────────────────────

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify email address with token' })
  @ApiResponse({ status: 200, description: 'Email verified successfully' })
  @ApiResponse({ status: 400, description: 'Invalid or expired verification token' })
  async verifyEmail(@Body('token') token: string) {
    return this.authService.verifyEmail(token);
  }

  // ─── MFA SETUP ──────────────────────────────────────────────────────────

  @Post('mfa/setup')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('access-token')
  @ApiTags('MFA')
  @ApiOperation({ summary: 'Setup MFA for the authenticated user' })
  @ApiResponse({ status: 200, description: 'MFA secret and QR code returned' })
  @ApiResponse({ status: 409, description: 'MFA already enabled' })
  async setupMfa(@Req() req: Request) {
    const user = req.user as { sub: string };
    return this.authService.setupMfa(user.sub);
  }

  // ─── MFA VERIFY ─────────────────────────────────────────────────────────

  @Post('mfa/verify')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('access-token')
  @ApiTags('MFA')
  @ApiOperation({ summary: 'Verify and enable MFA with TOTP code' })
  @ApiResponse({ status: 200, description: 'MFA enabled successfully' })
  @ApiResponse({ status: 401, description: 'Invalid MFA code' })
  async verifyMfa(@Req() req: Request, @Body('mfaCode') mfaCode: string) {
    const user = req.user as { sub: string };
    return this.authService.verifyMfa(user.sub, mfaCode);
  }

  // ─── MFA DISABLE ────────────────────────────────────────────────────────

  @Post('mfa/disable')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('access-token')
  @ApiTags('MFA')
  @ApiOperation({ summary: 'Disable MFA (requires valid TOTP code)' })
  @ApiResponse({ status: 200, description: 'MFA disabled successfully' })
  @ApiResponse({ status: 401, description: 'Invalid MFA code' })
  async disableMfa(@Req() req: Request, @Body('mfaCode') mfaCode: string) {
    const user = req.user as { sub: string };
    return this.authService.disableMfa(user.sub, mfaCode);
  }

  // ─── OAUTH: GOOGLE ──────────────────────────────────────────────────────

  @Get('oauth/google')
  @UseGuards(GoogleAuthGuard)
  @ApiTags('OAuth')
  @ApiOperation({ summary: 'Redirect to Google OAuth login' })
  async googleAuth() {
    // Guard redirects to Google
  }

  @Get('oauth/google/callback')
  @UseGuards(GoogleAuthGuard)
  @ApiTags('OAuth')
  @ApiOperation({ summary: 'Google OAuth callback' })
  async googleAuthCallback(@Req() req: Request, @Res() res: Response) {
    return this.handleOAuthCallback(req, res);
  }

  // ─── OAUTH: GITHUB ──────────────────────────────────────────────────────

  @Get('oauth/github')
  @UseGuards(GitHubAuthGuard)
  @ApiTags('OAuth')
  @ApiOperation({ summary: 'Redirect to GitHub OAuth login' })
  async githubAuth() {
    // Guard redirects to GitHub
  }

  @Get('oauth/github/callback')
  @UseGuards(GitHubAuthGuard)
  @ApiTags('OAuth')
  @ApiOperation({ summary: 'GitHub OAuth callback' })
  async githubAuthCallback(@Req() req: Request, @Res() res: Response) {
    return this.handleOAuthCallback(req, res);
  }

  // ─── OAUTH: MICROSOFT ───────────────────────────────────────────────────

  @Get('oauth/microsoft')
  @UseGuards(MicrosoftAuthGuard)
  @ApiTags('OAuth')
  @ApiOperation({ summary: 'Redirect to Microsoft OAuth login' })
  async microsoftAuth() {
    // Guard redirects to Microsoft
  }

  @Get('oauth/microsoft/callback')
  @UseGuards(MicrosoftAuthGuard)
  @ApiTags('OAuth')
  @ApiOperation({ summary: 'Microsoft OAuth callback' })
  async microsoftAuthCallback(@Req() req: Request, @Res() res: Response) {
    return this.handleOAuthCallback(req, res);
  }

  // ─── PRIVATE HELPERS ────────────────────────────────────────────────────

  private async handleOAuthCallback(req: Request, res: Response) {
    try {
      const oauthUser = req.user as {
        provider: string;
        providerId: string;
        email: string | null;
        name: string;
        avatar?: string | null;
      };

      const userAgent = req.headers['user-agent'];
      const ipAddress =
        (req.headers['x-forwarded-for'] as string) ||
        req.socket.remoteAddress ||
        '';

      const tokens = await this.authService.handleOAuthLogin(
        oauthUser,
        userAgent,
        ipAddress,
      );

      // Redirect to frontend with tokens
      const frontendUrl =
        process.env.FRONTEND_URL || 'http://localhost:3000';
      const redirectUrl = `${frontendUrl}/oauth/callback?accessToken=${tokens.accessToken}&refreshToken=${tokens.refreshToken}`;

      return res.redirect(redirectUrl);
    } catch (error: any) {
      this.logger.error('OAuth callback error', error);
      const frontendUrl =
        process.env.FRONTEND_URL || 'http://localhost:3000';
      return res.redirect(
        `${frontendUrl}/oauth/error?message=${encodeURIComponent(error.message || 'OAuth login failed')}`,
      );
    }
  }
}
