import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { EmailService } from './email.service';

// Mock nodemailer
jest.mock('nodemailer', () => ({
  createTransport: jest.fn().mockReturnValue({
    sendMail: jest.fn(),
    verify: jest.fn(),
  }),
}));

import * as nodemailer from 'nodemailer';

describe('EmailService', () => {
  let service: EmailService;
  let mockTransporter: {
    sendMail: jest.Mock;
    verify: jest.Mock;
  };

  const mockConfigService = {
    get: jest.fn(),
  };

  beforeEach(async () => {
    mockTransporter = {
      sendMail: jest.fn(),
      verify: jest.fn(),
    };

    (nodemailer.createTransport as jest.Mock).mockReturnValue(mockTransporter);

    mockConfigService.get.mockImplementation((key: string) => {
      const config: Record<string, string | number> = {
        SMTP_HOST: 'smtp.example.com',
        SMTP_PORT: 587,
        SMTP_SECURE: 'false',
        SMTP_USER: 'user@example.com',
        SMTP_PASS: 'password',
        SMTP_FROM_NAME: 'GoodFarm',
        SMTP_FROM_EMAIL: 'noreply@goodfarm.com',
      };
      return config[key];
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailService,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<EmailService>(EmailService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('constructor', () => {
    it('should create nodemailer transporter with config', async () => {
      // Create a new instance to verify constructor behavior
      const createTransportSpy = jest.spyOn(nodemailer, 'createTransport');

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          EmailService,
          {
            provide: ConfigService,
            useValue: mockConfigService,
          },
        ],
      }).compile();

      module.get<EmailService>(EmailService);

      expect(createTransportSpy).toHaveBeenCalled();
    });
  });

  describe('sendOtpEmail', () => {
    describe('registration purpose', () => {
      it('should send OTP email for registration', async () => {
        mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

        const result = await service.sendOtpEmail(
          'test@example.com',
          '123456',
          'registration',
        );

        expect(result).toBe(true);
        expect(mockTransporter.sendMail).toHaveBeenCalledWith(
          expect.objectContaining({
            to: 'test@example.com',
            subject: 'Verify your GoodFarm account',
          }),
        );
      });

      it('should include OTP code in email body', async () => {
        mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

        await service.sendOtpEmail(
          'test@example.com',
          '123456',
          'registration',
        );

        expect(mockTransporter.sendMail).toHaveBeenCalledWith(
          expect.objectContaining({
            html: expect.stringContaining('123456'),
          }),
        );
      });
    });

    describe('password_reset purpose', () => {
      it('should send OTP email for password reset', async () => {
        mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

        const result = await service.sendOtpEmail(
          'test@example.com',
          '654321',
          'password_reset',
        );

        expect(result).toBe(true);
        expect(mockTransporter.sendMail).toHaveBeenCalledWith(
          expect.objectContaining({
            to: 'test@example.com',
            subject: 'Reset your GoodFarm password',
          }),
        );
      });
    });

    describe('email_verification purpose', () => {
      it('should send OTP email for email verification', async () => {
        mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

        const result = await service.sendOtpEmail(
          'test@example.com',
          '111222',
          'email_verification',
        );

        expect(result).toBe(true);
        expect(mockTransporter.sendMail).toHaveBeenCalledWith(
          expect.objectContaining({
            to: 'test@example.com',
            subject: 'Verify your email address',
          }),
        );
      });
    });

    describe('error handling', () => {
      it('should return false on sendMail error', async () => {
        mockTransporter.sendMail.mockRejectedValue(new Error('SMTP error'));

        const result = await service.sendOtpEmail(
          'test@example.com',
          '123456',
          'registration',
        );

        expect(result).toBe(false);
      });

      it('should log error on failure', async () => {
        const loggerSpy = jest.spyOn(service['logger'], 'error');
        mockTransporter.sendMail.mockRejectedValue(new Error('SMTP error'));

        await service.sendOtpEmail(
          'test@example.com',
          '123456',
          'registration',
        );

        expect(loggerSpy).toHaveBeenCalled();
      });
    });

    describe('email content', () => {
      it('should include from address from config', async () => {
        mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

        await service.sendOtpEmail(
          'test@example.com',
          '123456',
          'registration',
        );

        expect(mockTransporter.sendMail).toHaveBeenCalledWith(
          expect.objectContaining({
            from: expect.stringContaining('GoodFarm'),
          }),
        );
      });

      it('should include expiry information in email', async () => {
        mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

        await service.sendOtpEmail(
          'test@example.com',
          '123456',
          'registration',
        );

        expect(mockTransporter.sendMail).toHaveBeenCalledWith(
          expect.objectContaining({
            html: expect.stringContaining('10 minutes'),
          }),
        );
      });

      it('should include purpose-specific text in registration email', async () => {
        mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

        await service.sendOtpEmail(
          'test@example.com',
          '123456',
          'registration',
        );

        expect(mockTransporter.sendMail).toHaveBeenCalledWith(
          expect.objectContaining({
            html: expect.stringContaining('complete your registration'),
          }),
        );
      });

      it('should include purpose-specific text in password reset email', async () => {
        mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

        await service.sendOtpEmail(
          'test@example.com',
          '123456',
          'password_reset',
        );

        expect(mockTransporter.sendMail).toHaveBeenCalledWith(
          expect.objectContaining({
            html: expect.stringContaining('reset your password'),
          }),
        );
      });

      it('should include purpose-specific text in email verification', async () => {
        mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

        await service.sendOtpEmail(
          'test@example.com',
          '123456',
          'email_verification',
        );

        expect(mockTransporter.sendMail).toHaveBeenCalledWith(
          expect.objectContaining({
            html: expect.stringContaining('verify your email address'),
          }),
        );
      });
    });
  });

  describe('sendOrderConfirmationWithInvoice', () => {
    const mockOrderData = {
      orderNumber: 'GF250125001',
      customerName: 'John Doe',
      totalAmount: 155000,
      itemCount: 3,
      orderDate: new Date('2025-01-25'),
    };

    const mockInvoiceBuffer = Buffer.from('mock-pdf-content');

    it('should send order confirmation email with invoice attachment', async () => {
      mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

      const result = await service.sendOrderConfirmationWithInvoice(
        'customer@example.com',
        mockOrderData,
        mockInvoiceBuffer,
      );

      expect(result).toBe(true);
      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'customer@example.com',
          subject: `Order Confirmation - ${mockOrderData.orderNumber}`,
          attachments: expect.arrayContaining([
            expect.objectContaining({
              filename: `invoice-${mockOrderData.orderNumber}.pdf`,
              contentType: 'application/pdf',
            }),
          ]),
        }),
      );
    });

    it('should include order details in email body', async () => {
      mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

      await service.sendOrderConfirmationWithInvoice(
        'customer@example.com',
        mockOrderData,
        mockInvoiceBuffer,
      );

      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining(mockOrderData.orderNumber),
        }),
      );
    });

    it('should include customer name in email body', async () => {
      mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

      await service.sendOrderConfirmationWithInvoice(
        'customer@example.com',
        mockOrderData,
        mockInvoiceBuffer,
      );

      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining(mockOrderData.customerName),
        }),
      );
    });

    it('should return false on sendMail error', async () => {
      mockTransporter.sendMail.mockRejectedValue(new Error('SMTP error'));

      const result = await service.sendOrderConfirmationWithInvoice(
        'customer@example.com',
        mockOrderData,
        mockInvoiceBuffer,
      );

      expect(result).toBe(false);
    });

    it('should log error on failure', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'error');
      mockTransporter.sendMail.mockRejectedValue(new Error('SMTP error'));

      await service.sendOrderConfirmationWithInvoice(
        'customer@example.com',
        mockOrderData,
        mockInvoiceBuffer,
      );

      expect(loggerSpy).toHaveBeenCalled();
    });

    it('should log success on successful send', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'log');
      mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

      await service.sendOrderConfirmationWithInvoice(
        'customer@example.com',
        mockOrderData,
        mockInvoiceBuffer,
      );

      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Order confirmation email with invoice sent'),
      );
    });
  });

  describe('sendOrderStatusUpdate', () => {
    const baseStatusData = {
      orderNumber: 'GF250125001',
      customerName: 'John Doe',
      oldStatus: 'pending',
      newStatus: 'confirmed',
    };

    it('should send order status update email', async () => {
      mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

      const result = await service.sendOrderStatusUpdate(
        'customer@example.com',
        baseStatusData,
      );

      expect(result).toBe(true);
      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'customer@example.com',
          subject: expect.stringContaining(baseStatusData.orderNumber),
        }),
      );
    });

    it('should return false on sendMail error', async () => {
      mockTransporter.sendMail.mockRejectedValue(new Error('SMTP error'));

      const result = await service.sendOrderStatusUpdate(
        'customer@example.com',
        baseStatusData,
      );

      expect(result).toBe(false);
    });

    it('should log error on failure', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'error');
      mockTransporter.sendMail.mockRejectedValue(new Error('SMTP error'));

      await service.sendOrderStatusUpdate(
        'customer@example.com',
        baseStatusData,
      );

      expect(loggerSpy).toHaveBeenCalled();
    });

    it('should include tracking number when provided', async () => {
      mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

      await service.sendOrderStatusUpdate('customer@example.com', {
        ...baseStatusData,
        newStatus: 'shipped',
        trackingNumber: 'TRACK123456',
      });

      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining('TRACK123456'),
        }),
      );
    });

    it('should include estimated delivery date when provided', async () => {
      mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

      await service.sendOrderStatusUpdate('customer@example.com', {
        ...baseStatusData,
        newStatus: 'shipped',
        estimatedDeliveryDate: new Date('2025-01-30'),
      });

      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining('Estimated Delivery'),
        }),
      );
    });

    it('should include status note when provided', async () => {
      mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

      await service.sendOrderStatusUpdate('customer@example.com', {
        ...baseStatusData,
        statusNote: 'Your order was confirmed by our team',
      });

      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining('Your order was confirmed by our team'),
        }),
      );
    });

    describe('status-specific templates', () => {
      const statuses = [
        'confirmed',
        'processing',
        'shipped',
        'delivered',
        'cancelled',
      ];

      statuses.forEach((status) => {
        it(`should send email for ${status} status`, async () => {
          mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

          const result = await service.sendOrderStatusUpdate(
            'customer@example.com',
            { ...baseStatusData, newStatus: status },
          );

          expect(result).toBe(true);
          expect(mockTransporter.sendMail).toHaveBeenCalled();
        });
      });

      it('should handle unknown status with default template', async () => {
        mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

        const result = await service.sendOrderStatusUpdate(
          'customer@example.com',
          { ...baseStatusData, newStatus: 'unknown_status' },
        );

        expect(result).toBe(true);
        expect(mockTransporter.sendMail).toHaveBeenCalled();
      });
    });

    it('should log success on successful send', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'log');
      mockTransporter.sendMail.mockResolvedValue({ messageId: 'test-id' });

      await service.sendOrderStatusUpdate(
        'customer@example.com',
        baseStatusData,
      );

      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Order status update email sent'),
      );
    });
  });

  describe('verifyConnection', () => {
    it('should return true on successful verification', async () => {
      mockTransporter.verify.mockResolvedValue(true);

      const result = await service.verifyConnection();

      expect(result).toBe(true);
      expect(mockTransporter.verify).toHaveBeenCalled();
    });

    it('should return false on verification failure', async () => {
      mockTransporter.verify.mockRejectedValue(new Error('Connection failed'));

      const result = await service.verifyConnection();

      expect(result).toBe(false);
    });

    it('should log success message on successful verification', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'log');
      mockTransporter.verify.mockResolvedValue(true);

      await service.verifyConnection();

      expect(loggerSpy).toHaveBeenCalledWith(
        'SMTP connection verified successfully',
      );
    });

    it('should log error message on verification failure', async () => {
      const loggerSpy = jest.spyOn(service['logger'], 'error');
      mockTransporter.verify.mockRejectedValue(new Error('Connection failed'));

      await service.verifyConnection();

      expect(loggerSpy).toHaveBeenCalled();
    });
  });
});
