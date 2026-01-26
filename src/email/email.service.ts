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

  /**
   * Send order confirmation email with invoice attachment
   * @param to - Customer email address
   * @param orderData - Order details for email template
   * @param invoiceBuffer - PDF invoice as buffer
   * @returns Promise<boolean> - Success status
   */
  async sendOrderConfirmationWithInvoice(
    to: string,
    orderData: {
      orderNumber: string;
      customerName: string;
      totalAmount: number;
      itemCount: number;
      orderDate: Date;
    },
    invoiceBuffer: Buffer,
  ): Promise<boolean> {
    const subject = `Order Confirmation - ${orderData.orderNumber}`;
    const html = this.getOrderConfirmationTemplate(orderData);

    try {
      await this.transporter.sendMail({
        from: `"${this.configService.get('SMTP_FROM_NAME') || 'GoodFarm'}" <${this.configService.get('SMTP_FROM_EMAIL')}>`,
        to,
        subject,
        html,
        attachments: [
          {
            filename: `invoice-${orderData.orderNumber}.pdf`,
            content: invoiceBuffer,
            contentType: 'application/pdf',
          },
        ],
      });
      this.logger.log(
        `Order confirmation email with invoice sent to ${to} for order ${orderData.orderNumber}`,
      );
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to send order confirmation email to ${to}`,
        error,
      );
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

  /**
   * Send order status update email
   * @param to - Customer email address
   * @param statusData - Order status update details
   * @returns Promise<boolean> - Success status
   */
  async sendOrderStatusUpdate(
    to: string,
    statusData: {
      orderNumber: string;
      customerName: string;
      oldStatus: string;
      newStatus: string;
      statusNote?: string;
      trackingNumber?: string;
      estimatedDeliveryDate?: Date;
    },
  ): Promise<boolean> {
    const subject = `Order Update - ${statusData.orderNumber} is now ${this.capitalizeStatus(statusData.newStatus)}`;
    const html = this.getStatusUpdateTemplate(statusData);

    try {
      await this.transporter.sendMail({
        from: `"${this.configService.get('SMTP_FROM_NAME') || 'GoodFarm'}" <${this.configService.get('SMTP_FROM_EMAIL')}>`,
        to,
        subject,
        html,
      });
      this.logger.log(
        `Order status update email sent to ${to} for order ${statusData.orderNumber}`,
      );
      return true;
    } catch (error) {
      this.logger.error(`Failed to send status update email to ${to}`, error);
      return false;
    }
  }

  private capitalizeStatus(status: string): string {
    return status
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  private getOrderConfirmationTemplate(orderData: {
    orderNumber: string;
    customerName: string;
    totalAmount: number;
    itemCount: number;
    orderDate: Date;
  }): string {
    const formattedDate = new Date(orderData.orderDate).toLocaleDateString(
      'en-GB',
      {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      },
    );

    const formattedAmount = `UGX ${orderData.totalAmount.toLocaleString('en-UG')}`;

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Order Confirmation</title>
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #2e7d32 0%, #4caf50 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 28px;">GoodFarm</h1>
          </div>
          <div style="background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
            <h2 style="color: #2e7d32; margin-top: 0;">Order Confirmation</h2>
            <p>Dear ${orderData.customerName},</p>
            <p>Thank you for your order! We're pleased to confirm that we have received your order and it's being processed.</p>
            
            <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="padding: 8px 0; color: #666; font-size: 14px;">Order Number:</td>
                  <td style="padding: 8px 0; font-weight: bold; text-align: right;">${orderData.orderNumber}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #666; font-size: 14px;">Order Date:</td>
                  <td style="padding: 8px 0; text-align: right;">${formattedDate}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #666; font-size: 14px;">Number of Items:</td>
                  <td style="padding: 8px 0; text-align: right;">${orderData.itemCount}</td>
                </tr>
                <tr style="border-top: 2px solid #2e7d32;">
                  <td style="padding: 12px 0 8px 0; color: #2e7d32; font-size: 16px; font-weight: bold;">Total Amount:</td>
                  <td style="padding: 12px 0 8px 0; font-size: 18px; font-weight: bold; color: #2e7d32; text-align: right;">${formattedAmount}</td>
                </tr>
              </table>
            </div>

            <p style="color: #666; font-size: 14px;">Your invoice is attached to this email for your records.</p>
            
            <div style="background: #e8f5e9; border-left: 4px solid #2e7d32; padding: 15px; margin: 20px 0;">
              <p style="margin: 0; color: #2e7d32; font-weight: bold;">What's Next?</p>
              <p style="margin: 10px 0 0 0; color: #555; font-size: 14px;">We will process your order and notify you once it's ready for delivery. You can track your order status in your account.</p>
            </div>

            <p style="color: #666; font-size: 14px;">If you have any questions about your order, please don't hesitate to contact us.</p>
            
            <p style="margin-top: 30px;">Best regards,<br><strong>The GoodFarm Team</strong></p>
            
            <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
            
            <p style="color: #999; font-size: 12px; text-align: center;">
              Need help? Contact us at ${this.configService.get('COMPANY_EMAIL') || 'info@goodfarm.africa'}<br>
              or call ${this.configService.get('COMPANY_PHONE') || '+256 700 000 000'}
            </p>
            
            <p style="color: #999; font-size: 12px; text-align: center;">
              © ${new Date().getFullYear()} GoodFarm Africa. All rights reserved.
            </p>
          </div>
        </body>
      </html>
    `;
  }

  private getStatusUpdateTemplate(statusData: {
    orderNumber: string;
    customerName: string;
    oldStatus: string;
    newStatus: string;
    statusNote?: string;
    trackingNumber?: string;
    estimatedDeliveryDate?: Date;
  }): string {
    const statusInfo = this.getStatusInfo(statusData.newStatus);
    const formattedDate = statusData.estimatedDeliveryDate
      ? new Date(statusData.estimatedDeliveryDate).toLocaleDateString('en-GB', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      : null;

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Order Status Update</title>
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #2e7d32 0%, #4caf50 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 28px;">GoodFarm</h1>
          </div>
          <div style="background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
            <h2 style="color: #2e7d32; margin-top: 0;">Order Status Update</h2>
            <p>Dear ${statusData.customerName},</p>
            <p>${statusInfo.greeting}</p>
            
            <div style="background: ${statusInfo.backgroundColor}; border-left: 4px solid ${statusInfo.color}; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <div style="text-align: center; margin-bottom: 15px;">
                <span style="font-size: 48px;">${statusInfo.icon}</span>
              </div>
              <h3 style="color: ${statusInfo.color}; text-align: center; margin: 0 0 10px 0; font-size: 20px;">
                ${this.capitalizeStatus(statusData.newStatus)}
              </h3>
              <p style="text-align: center; color: #666; font-size: 14px; margin: 0;">
                Order Number: <strong>${statusData.orderNumber}</strong>
              </p>
            </div>

            <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <p style="margin: 0 0 10px 0; color: #555; font-size: 14px;">
                <strong>Status Details:</strong>
              </p>
              <p style="margin: 0; color: #666; font-size: 14px;">
                ${statusInfo.description}
              </p>
              ${statusData.statusNote ? `<p style="margin: 10px 0 0 0; color: #666; font-size: 14px;"><em>Note: ${statusData.statusNote}</em></p>` : ''}
            </div>

            ${
              statusData.trackingNumber
                ? `
              <div style="background: #e3f2fd; border-left: 4px solid #1976d2; padding: 15px; margin: 20px 0;">
                <p style="margin: 0; color: #1976d2; font-weight: bold;">Tracking Information</p>
                <p style="margin: 10px 0 0 0; color: #555; font-size: 14px;">
                  Tracking Number: <strong>${statusData.trackingNumber}</strong>
                </p>
              </div>
            `
                : ''
            }

            ${
              formattedDate
                ? `
              <div style="background: #fff3e0; border-left: 4px solid #f57c00; padding: 15px; margin: 20px 0;">
                <p style="margin: 0; color: #f57c00; font-weight: bold;">Estimated Delivery</p>
                <p style="margin: 10px 0 0 0; color: #555; font-size: 14px;">
                  ${formattedDate}
                </p>
              </div>
            `
                : ''
            }

            <div style="background: #e8f5e9; border-left: 4px solid #2e7d32; padding: 15px; margin: 20px 0;">
              <p style="margin: 0; color: #2e7d32; font-weight: bold;">${statusInfo.nextStepTitle}</p>
              <p style="margin: 10px 0 0 0; color: #555; font-size: 14px;">${statusInfo.nextStep}</p>
            </div>

            <p style="color: #666; font-size: 14px;">If you have any questions about your order, please don't hesitate to contact us.</p>
            
            <p style="margin-top: 30px;">Best regards,<br><strong>The GoodFarm Team</strong></p>
            
            <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
            
            <p style="color: #999; font-size: 12px; text-align: center;">
              Need help? Contact us at ${this.configService.get('COMPANY_EMAIL') || 'info@goodfarm.africa'}<br>
              or call ${this.configService.get('COMPANY_PHONE') || '+256 700 000 000'}
            </p>
            
            <p style="color: #999; font-size: 12px; text-align: center;">
              © ${new Date().getFullYear()} GoodFarm Africa. All rights reserved.
            </p>
          </div>
        </body>
      </html>
    `;
  }

  private getStatusInfo(status: string): {
    icon: string;
    color: string;
    backgroundColor: string;
    greeting: string;
    description: string;
    nextStepTitle: string;
    nextStep: string;
  } {
    interface StatusInfo {
      icon: string;
      color: string;
      backgroundColor: string;
      greeting: string;
      description: string;
      nextStepTitle: string;
      nextStep: string;
    }

    const statusMap: Record<string, StatusInfo> = {
      confirmed: {
        icon: '✅',
        color: '#2e7d32',
        backgroundColor: '#e8f5e9',
        greeting: 'Good news! Your order has been confirmed.',
        description:
          'We have confirmed your order and payment. Our team is now preparing your items for delivery.',
        nextStepTitle: "What's Next?",
        nextStep:
          'We will start processing your order shortly. You will receive another update when your order is being prepared.',
      },
      processing: {
        icon: '📦',
        color: '#1976d2',
        backgroundColor: '#e3f2fd',
        greeting: 'Your order is being processed!',
        description:
          'Our team is currently preparing your order items. All products are being carefully packed and quality checked.',
        nextStepTitle: "What's Next?",
        nextStep:
          'Once your order is packed and ready, it will be handed over to our delivery partner. You will receive tracking information soon.',
      },
      shipped: {
        icon: '🚚',
        color: '#f57c00',
        backgroundColor: '#fff3e0',
        greeting: 'Your order is on its way!',
        description:
          'Your order has been shipped and is now in transit. You can track your delivery using the tracking number provided.',
        nextStepTitle: "What's Next?",
        nextStep:
          'Your order is on its way to you! Our delivery partner will contact you before delivery. Please ensure someone is available to receive the package.',
      },
      delivered: {
        icon: '🎉',
        color: '#388e3c',
        backgroundColor: '#c8e6c9',
        greeting: 'Your order has been delivered!',
        description:
          'Congratulations! Your order has been successfully delivered. We hope you enjoy your products!',
        nextStepTitle: 'Thank You!',
        nextStep:
          'Thank you for shopping with GoodFarm! We value your business and hope you are satisfied with your purchase. Feel free to leave us feedback.',
      },
      cancelled: {
        icon: '❌',
        color: '#d32f2f',
        backgroundColor: '#ffebee',
        greeting: 'Your order has been cancelled.',
        description:
          'This order has been cancelled as requested. If you paid, a refund will be processed according to our refund policy.',
        nextStepTitle: 'Need Help?',
        nextStep:
          'If you have any questions about this cancellation or need assistance placing a new order, please contact our support team.',
      },
    };

    return (
      statusMap[status] || {
        icon: 'ℹ️',
        color: '#757575',
        backgroundColor: '#f5f5f5',
        greeting: 'Your order status has been updated.',
        description: `Your order is now in ${this.capitalizeStatus(status)} status.`,
        nextStepTitle: 'Updates',
        nextStep: 'We will keep you informed about any changes to your order.',
      }
    );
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

  /**
   * Generic method to send email with custom content
   * @param options - Email options including to, subject, and html content
   * @returns Promise<boolean> - Success status
   */
  async sendMail(options: {
    to: string;
    subject: string;
    html: string;
  }): Promise<boolean> {
    try {
      await this.transporter.sendMail({
        from: `"${this.configService.get('SMTP_FROM_NAME') || 'GoodFarm'}" <${this.configService.get('SMTP_FROM_EMAIL')}>`,
        to: options.to,
        subject: options.subject,
        html: options.html,
      });
      this.logger.log(`Email sent to ${options.to}: ${options.subject}`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to send email to ${options.to}`, error);
      return false;
    }
  }
}
