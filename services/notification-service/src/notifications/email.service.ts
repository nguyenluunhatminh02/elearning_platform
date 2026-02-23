import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';

interface SendEmailOptions {
  to: string;
  subject: string;
  template: string;
  context: Record<string, unknown>;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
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

  async sendEmail(options: SendEmailOptions): Promise<void> {
    const { to, subject, template, context } = options;

    // Skip if no recipient or SMTP not configured
    if (!to || !this.configService.get<string>('SMTP_USERNAME')) {
      this.logger.warn(
        `Skipping email send: ${!to ? 'no recipient' : 'SMTP not configured'}`,
      );
      return;
    }

    try {
      const html = this.getEmailTemplate(template, context);

      await this.transporter.sendMail({
        from: `"ELearning Platform" <${this.configService.get<string>('SMTP_USERNAME')}>`,
        to,
        subject,
        html,
      });

      // Log the email
      await this.prisma.emailLog.create({
        data: {
          to,
          subject,
          template,
          status: 'sent',
        },
      });

      this.logger.log(`Email sent successfully to ${to}: ${subject}`);
    } catch (error) {
      this.logger.error(`Failed to send email to ${to}`, error);

      // Log the failed email
      await this.prisma.emailLog.create({
        data: {
          to,
          subject,
          template,
          status: 'failed',
          error: error instanceof Error ? error.message : 'Unknown error',
        },
      });
    }
  }

  private getEmailTemplate(
    template: string,
    context: Record<string, unknown>,
  ): string {
    const frontendUrl = this.configService.get<string>(
      'FRONTEND_URL',
      'http://localhost:3000',
    );

    const baseStyle = `
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f4f4f7; }
        .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; }
        .header h1 { color: #ffffff; margin: 0; font-size: 24px; }
        .content { padding: 30px; color: #333333; line-height: 1.6; }
        .content h2 { color: #333333; margin-top: 0; }
        .button { display: inline-block; padding: 12px 24px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: bold; margin: 16px 0; }
        .footer { background: #f8f9fa; padding: 20px 30px; text-align: center; font-size: 12px; color: #999999; }
        .info-box { background: #f0f4ff; border-left: 4px solid #667eea; padding: 15px; margin: 15px 0; border-radius: 0 4px 4px 0; }
      </style>
    `;

    switch (template) {
      case 'enrollment_confirmation':
        return `
          <!DOCTYPE html>
          <html>
          <head>${baseStyle}</head>
          <body>
            <div class="container">
              <div class="header"><h1>Welcome to Your Course!</h1></div>
              <div class="content">
                <h2>Enrollment Confirmed</h2>
                <p>Great news! You have been successfully enrolled.</p>
                <div class="info-box">
                  <strong>Course ID:</strong> ${context.courseId}<br/>
                  <strong>Enrolled At:</strong> ${context.enrolledAt}
                </div>
                <p>You can start learning right away by visiting your dashboard.</p>
                <a href="${frontendUrl}/dashboard" class="button">Go to Dashboard</a>
              </div>
              <div class="footer">
                <p>&copy; ${new Date().getFullYear()} ELearning Platform. All rights reserved.</p>
              </div>
            </div>
          </body>
          </html>
        `;

      case 'payment_receipt':
        return `
          <!DOCTYPE html>
          <html>
          <head>${baseStyle}</head>
          <body>
            <div class="container">
              <div class="header"><h1>Payment Receipt</h1></div>
              <div class="content">
                <h2>Payment Successful</h2>
                <p>Thank you for your purchase! Here are your payment details:</p>
                <div class="info-box">
                  <strong>Payment ID:</strong> ${context.paymentId}<br/>
                  <strong>Amount:</strong> ${context.amount} ${context.currency}<br/>
                  <strong>Course ID:</strong> ${context.courseId}
                </div>
                <p>You now have full access to the course content.</p>
                <a href="${frontendUrl}/dashboard" class="button">Start Learning</a>
              </div>
              <div class="footer">
                <p>&copy; ${new Date().getFullYear()} ELearning Platform. All rights reserved.</p>
              </div>
            </div>
          </body>
          </html>
        `;

      case 'password_reset':
        return `
          <!DOCTYPE html>
          <html>
          <head>${baseStyle}</head>
          <body>
            <div class="container">
              <div class="header"><h1>Password Reset</h1></div>
              <div class="content">
                <h2>Reset Your Password</h2>
                <p>We received a request to reset your password. Click the button below to set a new password:</p>
                <a href="${context.resetUrl}" class="button">Reset Password</a>
                <p>If you didn't request this, you can safely ignore this email. The link will expire in 1 hour.</p>
              </div>
              <div class="footer">
                <p>&copy; ${new Date().getFullYear()} ELearning Platform. All rights reserved.</p>
              </div>
            </div>
          </body>
          </html>
        `;

      case 'email_verification':
        return `
          <!DOCTYPE html>
          <html>
          <head>${baseStyle}</head>
          <body>
            <div class="container">
              <div class="header"><h1>Verify Your Email</h1></div>
              <div class="content">
                <h2>Welcome to ELearning Platform!</h2>
                <p>Please verify your email address by clicking the button below:</p>
                <a href="${context.verificationUrl}" class="button">Verify Email</a>
                <p>If you didn't create an account, you can safely ignore this email.</p>
              </div>
              <div class="footer">
                <p>&copy; ${new Date().getFullYear()} ELearning Platform. All rights reserved.</p>
              </div>
            </div>
          </body>
          </html>
        `;

      case 'general':
      default:
        return `
          <!DOCTYPE html>
          <html>
          <head>${baseStyle}</head>
          <body>
            <div class="container">
              <div class="header"><h1>ELearning Platform</h1></div>
              <div class="content">
                <h2>${context.title || 'Notification'}</h2>
                <p>${context.body || ''}</p>
                <a href="${frontendUrl}" class="button">Visit Platform</a>
              </div>
              <div class="footer">
                <p>&copy; ${new Date().getFullYear()} ELearning Platform. All rights reserved.</p>
              </div>
            </div>
          </body>
          </html>
        `;
    }
  }
}
