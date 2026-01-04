import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { Types } from 'mongoose';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { InvoiceService } from '../invoice/invoice.service';
import {
  OrderStatus,
  PaymentStatus,
  PaymentMethod,
  Role,
} from '../common/enums';
import type { UserDocument } from '../users/schemas/user.schema';
import type { Response } from 'express';

describe('OrdersController', () => {
  let controller: OrdersController;
  let _ordersService: OrdersService;

  const mockUserId = new Types.ObjectId();
  const mockOrderId = new Types.ObjectId().toString();

  const mockUser = {
    _id: mockUserId,
    email: 'test@example.com',
    firstName: 'Test',
    lastName: 'User',
    roles: [Role.FARMER],
  } as unknown as UserDocument;

  const mockAdminUser = {
    _id: new Types.ObjectId(),
    email: 'admin@example.com',
    firstName: 'Admin',
    lastName: 'User',
    roles: [Role.ADMIN],
  } as unknown as UserDocument;

  const mockOrder = {
    _id: new Types.ObjectId(mockOrderId),
    orderNumber: 'GF250104001',
    user: mockUserId,
    items: [
      {
        product: new Types.ObjectId(),
        productName: 'Test Fertilizer',
        productSku: 'FERT-001',
        quantity: 2,
        unitPrice: 50000,
        totalPrice: 100000,
      },
    ],
    deliveryAddress: {
      label: 'Home',
      addressLine1: '123 Farm Road',
      city: 'Kampala',
      district: 'Kampala',
      country: 'Uganda',
    },
    subtotal: 100000,
    deliveryFee: 5000,
    discount: 0,
    totalAmount: 105000,
    payment: {
      method: PaymentMethod.MPESA,
      status: PaymentStatus.PENDING,
    },
    status: OrderStatus.PENDING,
    statusHistory: [],
    isCredit: false,
  };

  const mockPaginatedResult = {
    data: [mockOrder],
    meta: {
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    },
  };

  const mockOrdersService = {
    createOrder: jest.fn(),
    createOrderFromProfile: jest.fn(),
    findUserOrders: jest.fn(),
    findById: jest.fn(),
    findByOrderNumber: jest.fn(),
    findAllOrders: jest.fn(),
    updateStatus: jest.fn(),
    cancelOrder: jest.fn(),
    updatePaymentStatus: jest.fn(),
    assignDelivery: jest.fn(),
    addAdminNotes: jest.fn(),
    getOrderStats: jest.fn(),
  };

  const mockInvoiceService = {
    generateInvoice: jest.fn(),
    generateInvoiceBuffer: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrdersController],
      providers: [
        {
          provide: OrdersService,
          useValue: mockOrdersService,
        },
        {
          provide: InvoiceService,
          useValue: mockInvoiceService,
        },
      ],
    }).compile();

    controller = module.get<OrdersController>(OrdersController);
    _ordersService = module.get<OrdersService>(OrdersService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('User Endpoints', () => {
    describe('createOrder', () => {
      it('should create an order from cart', async () => {
        const createOrderDto = {
          deliveryAddress: {
            label: 'Home',
            addressLine1: '123 Farm Road',
            city: 'Kampala',
            district: 'Kampala',
          },
          paymentMethod: PaymentMethod.MPESA,
        };

        mockOrdersService.createOrder.mockResolvedValue(mockOrder);

        const result = await controller.createOrder(mockUser, createOrderDto);

        expect(result).toEqual(mockOrder);
        expect(mockOrdersService.createOrder).toHaveBeenCalledWith(
          mockUserId.toString(),
          createOrderDto,
          mockUser.roles,
        );
      });
    });

    describe('createOrderFromProfile', () => {
      it('should create an order using profile address', async () => {
        const dto = {
          addressIndex: 0,
          paymentMethod: PaymentMethod.MPESA,
        };

        mockOrdersService.createOrderFromProfile.mockResolvedValue(mockOrder);

        const result = await controller.createOrderFromProfile(mockUser, dto);

        expect(result).toEqual(mockOrder);
        expect(mockOrdersService.createOrderFromProfile).toHaveBeenCalledWith(
          mockUserId.toString(),
          0,
          { paymentMethod: PaymentMethod.MPESA },
          mockUser.roles,
        );
      });
    });

    describe('getMyOrders', () => {
      it('should return paginated user orders', async () => {
        mockOrdersService.findUserOrders.mockResolvedValue(mockPaginatedResult);

        const result = await controller.getMyOrders(mockUser, {
          page: 1,
          limit: 10,
        });

        expect(result).toEqual(mockPaginatedResult);
        expect(mockOrdersService.findUserOrders).toHaveBeenCalledWith(
          mockUserId.toString(),
          { page: 1, limit: 10 },
        );
      });

      it('should filter by status', async () => {
        mockOrdersService.findUserOrders.mockResolvedValue(mockPaginatedResult);

        await controller.getMyOrders(mockUser, {
          page: 1,
          limit: 10,
          status: OrderStatus.PENDING,
        });

        expect(mockOrdersService.findUserOrders).toHaveBeenCalledWith(
          mockUserId.toString(),
          { page: 1, limit: 10, status: OrderStatus.PENDING },
        );
      });
    });

    describe('getMyOrderById', () => {
      it('should return order when user owns it', async () => {
        mockOrdersService.findById.mockResolvedValue(mockOrder);

        const result = await controller.getMyOrderById(mockUser, mockOrderId);

        expect(result).toEqual(mockOrder);
      });

      it('should throw error when user does not own the order', async () => {
        const otherUserOrder = {
          ...mockOrder,
          user: new Types.ObjectId(),
        };
        mockOrdersService.findById.mockResolvedValue(otherUserOrder);

        await expect(
          controller.getMyOrderById(mockUser, mockOrderId),
        ).rejects.toThrow('Order not found');
      });
    });

    describe('cancelMyOrder', () => {
      it('should cancel user order', async () => {
        const cancelledOrder = { ...mockOrder, status: OrderStatus.CANCELLED };
        mockOrdersService.cancelOrder.mockResolvedValue(cancelledOrder);

        const result = await controller.cancelMyOrder(mockUser, mockOrderId, {
          reason: 'Changed mind',
        });

        expect(result.status).toBe(OrderStatus.CANCELLED);
        expect(mockOrdersService.cancelOrder).toHaveBeenCalledWith(
          mockOrderId,
          { reason: 'Changed mind' },
          mockUserId.toString(),
          false,
        );
      });
    });

    describe('downloadMyInvoice', () => {
      it('should download invoice for user order', async () => {
        const mockPdfDoc = {
          pipe: jest.fn(),
        };

        const setHeaderMock = jest.fn();
        const mockRes = {
          setHeader: setHeaderMock,
        } as unknown as Response;

        mockOrdersService.findById.mockResolvedValue(mockOrder);
        mockInvoiceService.generateInvoice.mockReturnValue(mockPdfDoc);

        await controller.downloadMyInvoice(mockUser, mockOrderId, mockRes);

        expect(mockOrdersService.findById).toHaveBeenCalledWith(mockOrderId);
        expect(mockInvoiceService.generateInvoice).toHaveBeenCalledWith(
          mockOrder,
        );
        expect(setHeaderMock).toHaveBeenCalledWith(
          'Content-Type',
          'application/pdf',
        );
        expect(setHeaderMock).toHaveBeenCalledWith(
          'Content-Disposition',
          `attachment; filename="invoice-${mockOrder.orderNumber}.pdf"`,
        );
        expect(mockPdfDoc.pipe).toHaveBeenCalledWith(mockRes);
      });

      it('should throw ForbiddenException when user does not own the order', async () => {
        const mockRes = {
          setHeader: jest.fn(),
        } as unknown as Response;

        const otherUserOrder = {
          ...mockOrder,
          user: new Types.ObjectId(),
        };
        mockOrdersService.findById.mockResolvedValue(otherUserOrder);

        await expect(
          controller.downloadMyInvoice(mockUser, mockOrderId, mockRes),
        ).rejects.toThrow(ForbiddenException);
      });
    });
  });

  describe('Admin Endpoints', () => {
    describe('getAllOrders', () => {
      it('should return all orders for admin', async () => {
        mockOrdersService.findAllOrders.mockResolvedValue(mockPaginatedResult);

        const result = await controller.getAllOrders({ page: 1, limit: 10 });

        expect(result).toEqual(mockPaginatedResult);
        expect(mockOrdersService.findAllOrders).toHaveBeenCalledWith({
          page: 1,
          limit: 10,
        });
      });

      it('should filter by status for admin', async () => {
        mockOrdersService.findAllOrders.mockResolvedValue(mockPaginatedResult);

        await controller.getAllOrders({
          page: 1,
          limit: 10,
          status: OrderStatus.PENDING,
        });

        expect(mockOrdersService.findAllOrders).toHaveBeenCalledWith({
          page: 1,
          limit: 10,
          status: OrderStatus.PENDING,
        });
      });

      it('should filter by userId for admin', async () => {
        mockOrdersService.findAllOrders.mockResolvedValue(mockPaginatedResult);

        await controller.getAllOrders({
          page: 1,
          limit: 10,
          userId: mockUserId.toString(),
        });

        expect(mockOrdersService.findAllOrders).toHaveBeenCalledWith({
          page: 1,
          limit: 10,
          userId: mockUserId.toString(),
        });
      });
    });

    describe('getOrderStats', () => {
      it('should return order statistics', async () => {
        const stats = {
          total: 100,
          pending: 10,
          processing: 5,
          shipped: 15,
          delivered: 65,
          cancelled: 5,
          totalRevenue: 5000000,
        };
        mockOrdersService.getOrderStats.mockResolvedValue(stats);

        const result = await controller.getOrderStats();

        expect(result).toEqual(stats);
        expect(mockOrdersService.getOrderStats).toHaveBeenCalled();
      });
    });

    describe('getOrderById', () => {
      it('should return order by ID for admin', async () => {
        mockOrdersService.findById.mockResolvedValue(mockOrder);

        const result = await controller.getOrderById(mockOrderId);

        expect(result).toEqual(mockOrder);
        expect(mockOrdersService.findById).toHaveBeenCalledWith(mockOrderId);
      });
    });

    describe('getOrderByNumber', () => {
      it('should return order by order number', async () => {
        mockOrdersService.findByOrderNumber.mockResolvedValue(mockOrder);

        const result = await controller.getOrderByNumber('GF250104001');

        expect(result).toEqual(mockOrder);
        expect(mockOrdersService.findByOrderNumber).toHaveBeenCalledWith(
          'GF250104001',
        );
      });
    });

    describe('updateOrderStatus', () => {
      it('should update order status', async () => {
        const updatedOrder = { ...mockOrder, status: OrderStatus.CONFIRMED };
        mockOrdersService.updateStatus.mockResolvedValue(updatedOrder);

        const result = await controller.updateOrderStatus(
          mockAdminUser,
          mockOrderId,
          { status: OrderStatus.CONFIRMED, note: 'Order confirmed' },
        );

        expect(result.status).toBe(OrderStatus.CONFIRMED);
        expect(mockOrdersService.updateStatus).toHaveBeenCalledWith(
          mockOrderId,
          { status: OrderStatus.CONFIRMED, note: 'Order confirmed' },
          mockAdminUser._id.toString(),
        );
      });
    });

    describe('cancelOrder', () => {
      it('should cancel order as admin', async () => {
        const cancelledOrder = { ...mockOrder, status: OrderStatus.CANCELLED };
        mockOrdersService.cancelOrder.mockResolvedValue(cancelledOrder);

        const result = await controller.cancelOrder(
          mockAdminUser,
          mockOrderId,
          { reason: 'Customer requested' },
        );

        expect(result.status).toBe(OrderStatus.CANCELLED);
        expect(mockOrdersService.cancelOrder).toHaveBeenCalledWith(
          mockOrderId,
          { reason: 'Customer requested' },
          mockAdminUser._id.toString(),
          true, // isAdmin
        );
      });
    });

    describe('updatePaymentStatus', () => {
      it('should update payment status', async () => {
        const updatedOrder = {
          ...mockOrder,
          payment: { ...mockOrder.payment, status: PaymentStatus.SUCCESS },
        };
        mockOrdersService.updatePaymentStatus.mockResolvedValue(updatedOrder);

        const result = await controller.updatePaymentStatus(mockOrderId, {
          status: PaymentStatus.SUCCESS,
          transactionId: 'TXN123',
        });

        expect(result.payment.status).toBe(PaymentStatus.SUCCESS);
        expect(mockOrdersService.updatePaymentStatus).toHaveBeenCalledWith(
          mockOrderId,
          { status: PaymentStatus.SUCCESS, transactionId: 'TXN123' },
        );
      });

      it('should update mpesa receipt number', async () => {
        const updatedOrder = {
          ...mockOrder,
          payment: {
            ...mockOrder.payment,
            status: PaymentStatus.SUCCESS,
            mpesaReceiptNumber: 'MPESA123',
          },
        };
        mockOrdersService.updatePaymentStatus.mockResolvedValue(updatedOrder);

        const result = await controller.updatePaymentStatus(mockOrderId, {
          status: PaymentStatus.SUCCESS,
          mpesaReceiptNumber: 'MPESA123',
        });

        expect(result.payment.mpesaReceiptNumber).toBe('MPESA123');
      });
    });

    describe('assignDelivery', () => {
      it('should assign delivery person', async () => {
        const deliveryUserId = new Types.ObjectId().toString();
        const updatedOrder = {
          ...mockOrder,
          assignedTo: new Types.ObjectId(deliveryUserId),
          trackingNumber: 'TRACK123',
        };
        mockOrdersService.assignDelivery.mockResolvedValue(updatedOrder);

        const result = await controller.assignDelivery(mockOrderId, {
          assignedTo: deliveryUserId,
          trackingNumber: 'TRACK123',
          estimatedDeliveryDate: '2025-01-10',
        });

        expect(result.assignedTo.toString()).toBe(deliveryUserId);
        expect(result.trackingNumber).toBe('TRACK123');
        expect(mockOrdersService.assignDelivery).toHaveBeenCalledWith(
          mockOrderId,
          {
            assignedTo: deliveryUserId,
            trackingNumber: 'TRACK123',
            estimatedDeliveryDate: '2025-01-10',
          },
        );
      });
    });

    describe('addAdminNotes', () => {
      it('should add admin notes to order', async () => {
        const updatedOrder = {
          ...mockOrder,
          adminNotes: 'Customer VIP',
        };
        mockOrdersService.addAdminNotes.mockResolvedValue(updatedOrder);

        const result = await controller.addAdminNotes(mockOrderId, {
          adminNotes: 'Customer VIP',
        });

        expect(result.adminNotes).toBe('Customer VIP');
        expect(mockOrdersService.addAdminNotes).toHaveBeenCalledWith(
          mockOrderId,
          'Customer VIP',
        );
      });
    });

    describe('downloadInvoice', () => {
      it('should download invoice for any order as admin', async () => {
        const mockPdfDoc = {
          pipe: jest.fn(),
        };

        const setHeaderMock = jest.fn();
        const mockRes = {
          setHeader: setHeaderMock,
        } as unknown as Response;

        mockOrdersService.findById.mockResolvedValue(mockOrder);
        mockInvoiceService.generateInvoice.mockReturnValue(mockPdfDoc);

        await controller.downloadInvoice(mockOrderId, mockRes);

        expect(mockOrdersService.findById).toHaveBeenCalledWith(mockOrderId);
        expect(mockInvoiceService.generateInvoice).toHaveBeenCalledWith(
          mockOrder,
        );
        expect(setHeaderMock).toHaveBeenCalledWith(
          'Content-Type',
          'application/pdf',
        );
        expect(setHeaderMock).toHaveBeenCalledWith(
          'Content-Disposition',
          `attachment; filename="invoice-${mockOrder.orderNumber}.pdf"`,
        );
        expect(mockPdfDoc.pipe).toHaveBeenCalledWith(mockRes);
      });
    });
  });
});
