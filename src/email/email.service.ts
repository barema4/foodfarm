import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { Transporter } from 'nodemailer';

@Injectable()
export class EmailService {
  private transporter: Transporter;
  private readonly logger = new Logger(EmailService.name);

  constructor(private configService: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.get('SMTP_HOST'),
      port: this.configService.get<number>('SMTP_PORT') || 587,
      secure: this.configService.get('SMTP_SECURE') === 'true',
      auth: {
        user: this.configService.get('SMTP_USER'),
        pass: this.configService.get('SMTP_PASS'),
      },
    });
  }

  async sendOtpEmail(
    to: string,
    otpCode: string,
    purpose: 'registration' | 'password_reset' | 'email_verification',
  ): Promise<boolean> {
    const subject = this.getSubject(purpose);
    const html = this.getOtpEmailTemplate(otpCode, purpose);

    try {
      await this.transporter.sendMail({
        from: `"${this.configService.get('SMTP_FROM_NAME') || 'GoodFarm'}" <${this.configService.get('SMTP_FROM_EMAIL')}>`,
        to,
        subject,
        html,
      });
      this.logger.log(`OTP email sent to ${to} for ${purpose}`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to send OTP email to ${to}`, error);
      return false;
    }
  }

  private getSubject(
    purpose: 'registration' | 'password_reset' | 'email_verification',
  ): string {
    switch (purpose) {
      case 'registration':
        return 'Verify your GoodFarm account';
      case 'password_reset':
        return 'Reset your GoodFarm password';
      case 'email_verification':
        return 'Verify your email address';
      default:
        return 'Your GoodFarm verification code';
    }
  }

  private getOtpEmailTemplate(
    otpCode: string,
    purpose: 'registration' | 'password_reset' | 'email_verification',
  ): string {
    const purposeText = {
      registration: 'complete your registration',
      password_reset: 'reset your password',
      email_verification: 'verify your email address',
    };

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Verification Code</title>
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #2e7d32 0%, #4caf50 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 28px;">GoodFarm</h1>
          </div>
          <div style="background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
            <h2 style="color: #2e7d32; margin-top: 0;">Your Verification Code</h2>
            <p>Use the following code to ${purposeText[purpose]}:</p>
            <div style="background: #f5f5f5; padding: 20px; text-align: center; border-radius: 8px; margin: 20px 0;">
              <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #2e7d32;">${otpCode}</span>
            </div>
            <p style="color: #666; font-size: 14px;">This code will expire in <strong>10 minutes</strong>.</p>
            <p style="color: #666; font-size: 14px;">If you didn't request this code, please ignore this email.</p>
            <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 20px 0;">
            <p style="color: #999; font-size: 12px; text-align: center;">
              © ${new Date().getFullYear()} GoodFarm. All rights reserved.
            </p>
          </div>
        </body>
      </html>
    `;
  }

  async verifyConnection(): Promise<boolean> {
    try {
      await this.transporter.verify();
      this.logger.log('SMTP connection verified successfully');
      return true;
    } catch (error) {
      this.logger.error('SMTP connection verification failed', error);
      return false;
    }
  }
}
