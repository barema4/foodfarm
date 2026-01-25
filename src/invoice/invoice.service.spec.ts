import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { Types } from 'mongoose';
import { InvoiceService } from './invoice.service';
import { OrderDocument } from '../orders/schemas/order.schema';
import { OrderStatus, PaymentStatus, PaymentMethod } from '../common/enums';

describe('InvoiceService', () => {
  let service: InvoiceService;

  const mockOrderId = new Types.ObjectId();
  const mockUserId = new Types.ObjectId();
  const mockProductId = new Types.ObjectId();

  const mockOrder = {
    _id: mockOrderId,
    orderNumber: 'GF250125001',
    user: mockUserId,
    items: [
      {
        product: mockProductId,
        productName: 'Organic Fertilizer',
        productSku: 'FERT-001',
        productImage: 'image.jpg',
        quantity: 2,
        unitPrice: 50000,
        totalPrice: 100000,
        unit: 'kg',
      },
      {
        product: new Types.ObjectId(),
        productName: 'Seed Pack',
        productSku: 'SEED-002',
        productImage: 'seed.jpg',
        quantity: 5,
        unitPrice: 10000,
        totalPrice: 50000,
        unit: 'pcs',
      },
    ],
    deliveryAddress: {
      label: 'Home',
      addressLine1: '123 Farm Road',
      addressLine2: 'Plot 5',
      city: 'Kampala',
      district: 'Kampala',
      country: 'Uganda',
      contactName: 'John Doe',
      contactPhone: '+256700000000',
    },
    subtotal: 150000,
    deliveryFee: 5000,
    discount: 0,
    totalAmount: 155000,
    payment: {
      method: PaymentMethod.MPESA,
      status: PaymentStatus.PENDING,
      transactionId: undefined,
      mpesaReceiptNumber: undefined,
      paidAt: undefined,
      paidAmount: undefined,
    },
    status: OrderStatus.PENDING,
    statusHistory: [
      {
        status: OrderStatus.PENDING,
        timestamp: new Date(),
        note: 'Order placed',
      },
    ],
    isCredit: false,
    createdAt: new Date('2025-01-25'),
  } as unknown as OrderDocument;

  const mockConfigService = {
    get: jest.fn((key: string) => {
      const config: Record<string, string> = {
        COMPANY_NAME: 'GoodFarm Africa',
        COMPANY_ADDRESS: 'Kampala, Uganda',
        COMPANY_PHONE: '+256 700 000 000',
        COMPANY_EMAIL: 'info@goodfarm.africa',
        COMPANY_TAX_ID: 'UG123456789',
      };
      return config[key];
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoiceService,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<InvoiceService>(InvoiceService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generateInvoice', () => {
    it('should generate a PDF document', () => {
      const pdfDoc = service.generateInvoice(mockOrder);

      expect(pdfDoc).toBeDefined();
      expect(typeof pdfDoc.pipe).toBe('function');
      expect(typeof pdfDoc.on).toBe('function');
    });

    it('should use company config values', () => {
      service.generateInvoice(mockOrder);

      expect(mockConfigService.get).toHaveBeenCalledWith('COMPANY_NAME');
      expect(mockConfigService.get).toHaveBeenCalledWith('COMPANY_ADDRESS');
      expect(mockConfigService.get).toHaveBeenCalledWith('COMPANY_PHONE');
      expect(mockConfigService.get).toHaveBeenCalledWith('COMPANY_EMAIL');
      expect(mockConfigService.get).toHaveBeenCalledWith('COMPANY_TAX_ID');
    });

    it('should handle order with discount', () => {
      const orderWithDiscount = {
        ...mockOrder,
        discount: 10000,
        totalAmount: 145000,
      } as unknown as OrderDocument;

      const pdfDoc = service.generateInvoice(orderWithDiscount);

      expect(pdfDoc).toBeDefined();
    });

    it('should handle order with successful payment', () => {
      const paidOrder = {
        ...mockOrder,
        payment: {
          ...mockOrder.payment,
          status: PaymentStatus.SUCCESS,
          paidAt: new Date(),
          transactionId: 'TXN123456',
          paidAmount: 155000,
        },
      } as unknown as OrderDocument;

      const pdfDoc = service.generateInvoice(paidOrder);

      expect(pdfDoc).toBeDefined();
    });

    it('should handle order without optional address fields', () => {
      const orderWithMinimalAddress = {
        ...mockOrder,
        deliveryAddress: {
          label: 'Home',
          addressLine1: '123 Farm Road',
          city: 'Kampala',
          district: 'Kampala',
          country: 'Uganda',
        },
      } as unknown as OrderDocument;

      const pdfDoc = service.generateInvoice(orderWithMinimalAddress);

      expect(pdfDoc).toBeDefined();
    });
  });

  describe('generateInvoiceBuffer', () => {
    it('should generate a PDF buffer', async () => {
      const buffer = await service.generateInvoiceBuffer(mockOrder);

      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    it('should generate valid PDF buffer with PDF header', async () => {
      const buffer = await service.generateInvoiceBuffer(mockOrder);

      // PDF files start with %PDF
      const pdfHeader = buffer.toString('ascii', 0, 4);
      expect(pdfHeader).toBe('%PDF');
    });

    it('should handle order with multiple items', async () => {
      const orderWithManyItems = {
        ...mockOrder,
        items: [
          ...mockOrder.items,
          {
            product: new Types.ObjectId(),
            productName: 'Pesticide Spray',
            productSku: 'PEST-003',
            productImage: 'pest.jpg',
            quantity: 3,
            unitPrice: 25000,
            totalPrice: 75000,
            unit: 'liters',
          },
        ],
        subtotal: 225000,
        totalAmount: 230000,
      } as unknown as OrderDocument;

      const buffer = await service.generateInvoiceBuffer(orderWithManyItems);

      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    it('should handle order with discount in buffer generation', async () => {
      const orderWithDiscount = {
        ...mockOrder,
        discount: 15000,
        totalAmount: 140000,
      } as unknown as OrderDocument;

      const buffer = await service.generateInvoiceBuffer(orderWithDiscount);

      expect(buffer).toBeInstanceOf(Buffer);
    });

    it('should use default config values when not provided', async () => {
      mockConfigService.get.mockReturnValue(undefined);

      const buffer = await service.generateInvoiceBuffer(mockOrder);

      expect(buffer).toBeInstanceOf(Buffer);
    });
  });

  describe('payment method formatting', () => {
    it('should handle M-Pesa payment method', () => {
      const mpesaOrder = {
        ...mockOrder,
        payment: {
          ...mockOrder.payment,
          method: PaymentMethod.MPESA,
        },
      } as unknown as OrderDocument;

      const pdfDoc = service.generateInvoice(mpesaOrder);
      expect(pdfDoc).toBeDefined();
    });

    it('should handle cash on delivery payment method', () => {
      const codOrder = {
        ...mockOrder,
        payment: {
          ...mockOrder.payment,
          method: PaymentMethod.CASH_ON_DELIVERY,
        },
      } as unknown as OrderDocument;

      const pdfDoc = service.generateInvoice(codOrder);
      expect(pdfDoc).toBeDefined();
    });

    it('should handle bank transfer payment method', () => {
      const bankOrder = {
        ...mockOrder,
        payment: {
          ...mockOrder.payment,
          method: PaymentMethod.BANK_TRANSFER,
        },
      } as unknown as OrderDocument;

      const pdfDoc = service.generateInvoice(bankOrder);
      expect(pdfDoc).toBeDefined();
    });

    it('should handle credit payment method', () => {
      const creditOrder = {
        ...mockOrder,
        payment: {
          ...mockOrder.payment,
          method: PaymentMethod.CREDIT,
        },
        isCredit: true,
      } as unknown as OrderDocument;

      const pdfDoc = service.generateInvoice(creditOrder);
      expect(pdfDoc).toBeDefined();
    });
  });

  describe('order status handling', () => {
    const statuses = [
      OrderStatus.PENDING,
      OrderStatus.CONFIRMED,
      OrderStatus.PROCESSING,
      OrderStatus.SHIPPED,
      OrderStatus.DELIVERED,
      OrderStatus.CANCELLED,
    ];

    statuses.forEach((status) => {
      it(`should handle order with ${status} status`, () => {
        const orderWithStatus = {
          ...mockOrder,
          status,
        } as unknown as OrderDocument;

        const pdfDoc = service.generateInvoice(orderWithStatus);
        expect(pdfDoc).toBeDefined();
      });
    });
  });
});
