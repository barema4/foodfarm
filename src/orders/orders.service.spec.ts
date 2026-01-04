import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { OrdersService } from './orders.service';
import { Order, OrderDocument } from './schemas/order.schema';
import { CartService } from '../cart/cart.service';
import { ProductsService } from '../products/products.service';
import { UsersService } from '../users/users.service';
import { InvoiceService } from '../invoice/invoice.service';
import { EmailService } from '../email/email.service';
import {
  OrderStatus,
  PaymentStatus,
  PaymentMethod,
  Role,
} from '../common/enums';
import { StockUpdateType } from '../products/dto/stock-update.dto';

describe('OrdersService', () => {
  let service: OrdersService;
  let _orderModel: Model<OrderDocument>;
  let _cartService: CartService;
  let _productsService: ProductsService;
  let _usersService: UsersService;

  const mockUserId = new Types.ObjectId().toString();
  const mockOrderId = new Types.ObjectId().toString();
  const mockProductId = new Types.ObjectId();

  const mockCartItem = {
    product: mockProductId,
    productName: 'Test Fertilizer',
    productSku: 'FERT-001',
    productImage: 'image.jpg',
    quantity: 2,
    unitPrice: 50000,
    totalPrice: 100000,
    unit: 'kg',
  };

  const mockCart = {
    user: new Types.ObjectId(mockUserId),
    items: [mockCartItem],
    subtotal: 100000,
    itemCount: 2,
  };

  const mockOrder = {
    _id: new Types.ObjectId(mockOrderId),
    orderNumber: 'GF250104001',
    user: new Types.ObjectId(mockUserId),
    items: [mockCartItem],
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
      transactionId: undefined as string | undefined,
      mpesaReceiptNumber: undefined as string | undefined,
      paidAt: undefined as Date | undefined,
      paidAmount: undefined as number | undefined,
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
    assignedTo: undefined as Types.ObjectId | undefined,
    trackingNumber: undefined as string | undefined,
    estimatedDeliveryDate: undefined as Date | undefined,
    adminNotes: undefined as string | undefined,
    cancelReason: undefined as string | undefined,
    deliveredAt: undefined as Date | undefined,
    save: jest.fn().mockResolvedValue(this),
  };

  // Create a mock constructor function for the Order model
  const mockSavedOrder = {
    ...mockOrder,
    save: jest.fn(),
  };

  const MockOrderModel = jest.fn().mockImplementation(() => mockSavedOrder);
  Object.assign(MockOrderModel, {
    find: jest.fn(),
    findById: jest.fn(),
    findOne: jest.fn(),
    countDocuments: jest.fn(),
    aggregate: jest.fn(),
  });

  const mockOrderModel = MockOrderModel as unknown as {
    find: jest.Mock;
    findById: jest.Mock;
    findOne: jest.Mock;
    countDocuments: jest.Mock;
    aggregate: jest.Mock;
  };

  const mockCartService = {
    validateCartForCheckout: jest.fn(),
    clearCart: jest.fn(),
  };

  const mockProductsService = {
    updateStock: jest.fn(),
  };

  const mockUsersService = {
    findById: jest.fn(),
  };

  const mockInvoiceService = {
    generateInvoiceBuffer: jest.fn(),
  };

  const mockEmailService = {
    sendOrderConfirmationWithInvoice: jest.fn(),
    sendOrderStatusUpdate: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        {
          provide: getModelToken(Order.name),
          useValue: MockOrderModel,
        },
        {
          provide: CartService,
          useValue: mockCartService,
        },
        {
          provide: ProductsService,
          useValue: mockProductsService,
        },
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
        {
          provide: InvoiceService,
          useValue: mockInvoiceService,
        },
        {
          provide: EmailService,
          useValue: mockEmailService,
        },
      ],
    }).compile();

    service = module.get<OrdersService>(OrdersService);
    _orderModel = module.get<Model<OrderDocument>>(getModelToken(Order.name));
    _cartService = module.get<CartService>(CartService);
    _productsService = module.get<ProductsService>(ProductsService);
    _usersService = module.get<UsersService>(UsersService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createOrder', () => {
    const createOrderDto = {
      deliveryAddress: {
        label: 'Home',
        addressLine1: '123 Farm Road',
        city: 'Kampala',
        district: 'Kampala',
      },
      paymentMethod: PaymentMethod.MPESA,
    };

    it('should throw BadRequestException when cart validation fails', async () => {
      mockCartService.validateCartForCheckout.mockResolvedValue({
        valid: false,
        errors: ['Cart is empty'],
        cart: null,
      });

      await expect(
        service.createOrder(mockUserId, createOrderDto, []),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ForbiddenException when non-dealer uses credit', async () => {
      mockCartService.validateCartForCheckout.mockResolvedValue({
        valid: true,
        errors: [],
        cart: mockCart,
      });

      const dtoWithCredit = { ...createOrderDto, useCredit: true };

      await expect(
        service.createOrder(mockUserId, dtoWithCredit, [Role.FARMER]),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should allow dealer to use credit', async () => {
      mockCartService.validateCartForCheckout.mockResolvedValue({
        valid: true,
        errors: [],
        cart: mockCart,
      });

      mockProductsService.updateStock.mockResolvedValue({});
      mockCartService.clearCart.mockResolvedValue({});

      // This test verifies the ForbiddenException is NOT thrown for dealers
      const dtoWithCredit = { ...createOrderDto, useCredit: true };

      // The test verifies the service doesn't throw ForbiddenException for dealers
      try {
        await service.createOrder(mockUserId, dtoWithCredit, [Role.DEALER]);
      } catch (error) {
        // Should not be ForbiddenException
        expect(error).not.toBeInstanceOf(ForbiddenException);
      }
    });

    it('should create order successfully', async () => {
      mockCartService.validateCartForCheckout.mockResolvedValue({
        valid: true,
        errors: [],
        cart: mockCart,
      });

      mockSavedOrder.save.mockResolvedValue(mockSavedOrder);
      mockProductsService.updateStock.mockResolvedValue({});
      mockCartService.clearCart.mockResolvedValue({});
      mockUsersService.findById.mockResolvedValue({
        email: 'test@example.com',
        firstName: 'Test',
        lastName: 'User',
      });
      mockInvoiceService.generateInvoiceBuffer.mockResolvedValue(
        Buffer.from('pdf'),
      );
      mockEmailService.sendOrderConfirmationWithInvoice.mockResolvedValue(true);

      const result = await service.createOrder(mockUserId, createOrderDto, [
        Role.FARMER,
      ]);

      expect(result).toBeDefined();
      expect(mockSavedOrder.save).toHaveBeenCalled();
      expect(mockProductsService.updateStock).toHaveBeenCalled();
      expect(mockCartService.clearCart).toHaveBeenCalledWith(mockUserId);
    });

    it('should deduct stock for each order item', async () => {
      mockCartService.validateCartForCheckout.mockResolvedValue({
        valid: true,
        errors: [],
        cart: mockCart,
      });

      mockSavedOrder.save.mockResolvedValue(mockSavedOrder);
      mockProductsService.updateStock.mockResolvedValue({});
      mockCartService.clearCart.mockResolvedValue({});

      await service.createOrder(mockUserId, createOrderDto, [Role.FARMER]);

      expect(mockProductsService.updateStock).toHaveBeenCalledWith(
        mockProductId.toString(),
        expect.objectContaining({
          type: StockUpdateType.REMOVE,
          quantity: 2,
        }),
      );
    });

    it('should clear cart after order creation', async () => {
      mockCartService.validateCartForCheckout.mockResolvedValue({
        valid: true,
        errors: [],
        cart: mockCart,
      });

      mockSavedOrder.save.mockResolvedValue(mockSavedOrder);
      mockProductsService.updateStock.mockResolvedValue({});
      mockCartService.clearCart.mockResolvedValue({});

      await service.createOrder(mockUserId, createOrderDto, [Role.FARMER]);

      expect(mockCartService.clearCart).toHaveBeenCalledWith(mockUserId);
    });
  });

  describe('findById', () => {
    it('should return an order when found', async () => {
      const populateMock = jest.fn().mockResolvedValue(mockOrder);
      mockOrderModel.findById.mockReturnValue({ populate: populateMock });

      const result = await service.findById(mockOrderId);

      expect(result).toEqual(mockOrder);
      expect(mockOrderModel.findById).toHaveBeenCalledWith(mockOrderId);
    });

    it('should throw NotFoundException when order not found', async () => {
      const populateMock = jest.fn().mockResolvedValue(null);
      mockOrderModel.findById.mockReturnValue({ populate: populateMock });

      await expect(service.findById(mockOrderId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findByOrderNumber', () => {
    it('should return an order when found', async () => {
      const populateMock = jest.fn().mockResolvedValue(mockOrder);
      mockOrderModel.findOne.mockReturnValue({ populate: populateMock });

      const result = await service.findByOrderNumber('GF250104001');

      expect(result).toEqual(mockOrder);
      expect(mockOrderModel.findOne).toHaveBeenCalledWith({
        orderNumber: 'GF250104001',
      });
    });

    it('should throw NotFoundException when order not found', async () => {
      const populateMock = jest.fn().mockResolvedValue(null);
      mockOrderModel.findOne.mockReturnValue({ populate: populateMock });

      await expect(service.findByOrderNumber('INVALID')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findUserOrders', () => {
    it('should return paginated orders for user', async () => {
      const orders = [mockOrder];
      const execMock = jest.fn().mockResolvedValue(orders);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockOrderModel.find.mockReturnValue({ sort: sortMock });
      mockOrderModel.countDocuments.mockResolvedValue(1);

      const result = await service.findUserOrders(mockUserId, {
        page: 1,
        limit: 10,
      });

      expect(result.data).toEqual(orders);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
      expect(result.meta.totalPages).toBe(1);
    });

    it('should filter by status', async () => {
      const orders = [mockOrder];
      const execMock = jest.fn().mockResolvedValue(orders);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockOrderModel.find.mockReturnValue({ sort: sortMock });
      mockOrderModel.countDocuments.mockResolvedValue(1);

      await service.findUserOrders(mockUserId, {
        page: 1,
        limit: 10,
        status: OrderStatus.PENDING,
      });

      expect(mockOrderModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          status: OrderStatus.PENDING,
        }),
      );
    });

    it('should filter by payment status', async () => {
      const orders = [mockOrder];
      const execMock = jest.fn().mockResolvedValue(orders);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockOrderModel.find.mockReturnValue({ sort: sortMock });
      mockOrderModel.countDocuments.mockResolvedValue(1);

      await service.findUserOrders(mockUserId, {
        page: 1,
        limit: 10,
        paymentStatus: PaymentStatus.SUCCESS,
      });

      expect(mockOrderModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          'payment.status': PaymentStatus.SUCCESS,
        }),
      );
    });
  });

  describe('findAllOrders', () => {
    it('should return paginated orders for admin', async () => {
      const orders = [mockOrder];
      const execMock = jest.fn().mockResolvedValue(orders);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      const populateMock = jest.fn().mockReturnValue({ sort: sortMock });

      mockOrderModel.find.mockReturnValue({ populate: populateMock });
      mockOrderModel.countDocuments.mockResolvedValue(1);

      const result = await service.findAllOrders({ page: 1, limit: 10 });

      expect(result.data).toEqual(orders);
      expect(result.meta.total).toBe(1);
    });

    it('should filter by userId for admin', async () => {
      const orders = [mockOrder];
      const execMock = jest.fn().mockResolvedValue(orders);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      const populateMock = jest.fn().mockReturnValue({ sort: sortMock });

      mockOrderModel.find.mockReturnValue({ populate: populateMock });
      mockOrderModel.countDocuments.mockResolvedValue(1);

      await service.findAllOrders({
        page: 1,
        limit: 10,
        userId: mockUserId,
      });

      expect(mockOrderModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          user: expect.any(Types.ObjectId),
        }),
      );
    });
  });

  describe('updateStatus', () => {
    it('should update order status with valid transition', async () => {
      const orderToUpdate = {
        ...mockOrder,
        status: OrderStatus.PENDING,
        statusHistory: [...mockOrder.statusHistory],
        save: jest.fn().mockResolvedValue({
          ...mockOrder,
          status: OrderStatus.CONFIRMED,
        }),
      };

      mockOrderModel.findById.mockReturnValue({
        populate: jest.fn().mockResolvedValue(orderToUpdate),
      });

      await service.updateStatus(
        mockOrderId,
        { status: OrderStatus.CONFIRMED, note: 'Order confirmed' },
        mockUserId,
      );

      expect(orderToUpdate.save).toHaveBeenCalled();
      expect(orderToUpdate.status).toBe(OrderStatus.CONFIRMED);
    });

    it('should throw NotFoundException when order not found', async () => {
      mockOrderModel.findById.mockReturnValue({
        populate: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.updateStatus(
          mockOrderId,
          { status: OrderStatus.CONFIRMED },
          mockUserId,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid status transition', async () => {
      const orderToUpdate = {
        ...mockOrder,
        status: OrderStatus.DELIVERED,
        save: jest.fn(),
      };

      mockOrderModel.findById.mockReturnValue({
        populate: jest.fn().mockResolvedValue(orderToUpdate),
      });

      await expect(
        service.updateStatus(
          mockOrderId,
          { status: OrderStatus.PENDING },
          mockUserId,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should set deliveredAt when status is DELIVERED', async () => {
      const orderToUpdate = {
        ...mockOrder,
        status: OrderStatus.SHIPPED,
        statusHistory: [...mockOrder.statusHistory],
        deliveredAt: undefined,
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockOrderModel.findById.mockReturnValue({
        populate: jest.fn().mockResolvedValue(orderToUpdate),
      });

      await service.updateStatus(
        mockOrderId,
        { status: OrderStatus.DELIVERED },
        mockUserId,
      );

      expect(orderToUpdate.deliveredAt).toBeDefined();
    });
  });

  describe('cancelOrder', () => {
    it('should cancel order and restore stock', async () => {
      const orderToCancel = {
        ...mockOrder,
        status: OrderStatus.PENDING,
        user: new Types.ObjectId(mockUserId),
        items: [mockCartItem],
        statusHistory: [...mockOrder.statusHistory],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockOrderModel.findById.mockReturnValue({
        populate: jest.fn().mockResolvedValue(orderToCancel),
      });
      mockProductsService.updateStock.mockResolvedValue({});

      await service.cancelOrder(
        mockOrderId,
        { reason: 'Changed mind' },
        mockUserId,
        false,
      );

      expect(mockProductsService.updateStock).toHaveBeenCalledWith(
        mockProductId.toString(),
        expect.objectContaining({
          type: StockUpdateType.ADD,
          quantity: 2,
        }),
      );
      expect(orderToCancel.status).toBe(OrderStatus.CANCELLED);
      expect(orderToCancel.cancelReason).toBe('Changed mind');
    });

    it('should throw NotFoundException when order not found', async () => {
      mockOrderModel.findById.mockReturnValue({
        populate: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.cancelOrder(mockOrderId, { reason: 'Test' }, mockUserId, false),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when non-owner tries to cancel', async () => {
      const otherUserId = new Types.ObjectId().toString();
      const orderToCancel = {
        ...mockOrder,
        status: OrderStatus.PENDING,
        user: new Types.ObjectId(mockUserId),
      };

      mockOrderModel.findById.mockReturnValue({
        populate: jest.fn().mockResolvedValue(orderToCancel),
      });

      await expect(
        service.cancelOrder(
          mockOrderId,
          { reason: 'Test' },
          otherUserId,
          false,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should allow admin to cancel any order', async () => {
      const otherUserId = new Types.ObjectId().toString();
      const orderToCancel = {
        ...mockOrder,
        status: OrderStatus.PENDING,
        user: new Types.ObjectId(mockUserId),
        items: [mockCartItem],
        statusHistory: [...mockOrder.statusHistory],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockOrderModel.findById.mockReturnValue({
        populate: jest.fn().mockResolvedValue(orderToCancel),
      });
      mockProductsService.updateStock.mockResolvedValue({});

      await service.cancelOrder(
        mockOrderId,
        { reason: 'Admin cancel' },
        otherUserId,
        true, // isAdmin
      );

      expect(orderToCancel.status).toBe(OrderStatus.CANCELLED);
    });

    it('should throw BadRequestException when order cannot be cancelled', async () => {
      const orderToCancel = {
        ...mockOrder,
        status: OrderStatus.SHIPPED,
        user: new Types.ObjectId(mockUserId),
      };

      mockOrderModel.findById.mockReturnValue({
        populate: jest.fn().mockResolvedValue(orderToCancel),
      });

      await expect(
        service.cancelOrder(
          mockOrderId,
          { reason: 'Too late' },
          mockUserId,
          false,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('updatePaymentStatus', () => {
    it('should update payment status', async () => {
      const orderToUpdate = {
        ...mockOrder,
        payment: { ...mockOrder.payment },
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockOrderModel.findById.mockResolvedValue(orderToUpdate);

      await service.updatePaymentStatus(mockOrderId, {
        status: PaymentStatus.SUCCESS,
        transactionId: 'TXN123',
      });

      expect(orderToUpdate.payment.status).toBe(PaymentStatus.SUCCESS);
      expect(orderToUpdate.payment.transactionId).toBe('TXN123');
    });

    it('should auto-confirm order on successful payment', async () => {
      const orderToUpdate = {
        ...mockOrder,
        status: OrderStatus.PENDING,
        payment: { ...mockOrder.payment },
        statusHistory: [...mockOrder.statusHistory],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockOrderModel.findById.mockResolvedValue(orderToUpdate);

      await service.updatePaymentStatus(mockOrderId, {
        status: PaymentStatus.SUCCESS,
      });

      expect(orderToUpdate.status).toBe(OrderStatus.CONFIRMED);
      expect(orderToUpdate.payment.paidAt).toBeDefined();
    });

    it('should throw NotFoundException when order not found', async () => {
      mockOrderModel.findById.mockResolvedValue(null);

      await expect(
        service.updatePaymentStatus(mockOrderId, {
          status: PaymentStatus.SUCCESS,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should set mpesaReceiptNumber when provided', async () => {
      const orderToUpdate = {
        ...mockOrder,
        payment: { ...mockOrder.payment },
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockOrderModel.findById.mockResolvedValue(orderToUpdate);

      await service.updatePaymentStatus(mockOrderId, {
        status: PaymentStatus.SUCCESS,
        mpesaReceiptNumber: 'MPESA123',
      });

      expect(orderToUpdate.payment.mpesaReceiptNumber).toBe('MPESA123');
    });
  });

  describe('assignDelivery', () => {
    it('should assign delivery person to order', async () => {
      const deliveryUserId = new Types.ObjectId().toString();
      const orderToUpdate = {
        ...mockOrder,
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockOrderModel.findById.mockResolvedValue(orderToUpdate);

      await service.assignDelivery(mockOrderId, {
        assignedTo: deliveryUserId,
        estimatedDeliveryDate: '2025-01-10',
        trackingNumber: 'TRACK123',
      });

      expect(orderToUpdate.assignedTo).toEqual(
        new Types.ObjectId(deliveryUserId),
      );
      expect(orderToUpdate.trackingNumber).toBe('TRACK123');
    });

    it('should throw NotFoundException when order not found', async () => {
      mockOrderModel.findById.mockResolvedValue(null);

      await expect(
        service.assignDelivery(mockOrderId, {
          assignedTo: new Types.ObjectId().toString(),
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('addAdminNotes', () => {
    it('should add admin notes to order', async () => {
      const orderToUpdate = {
        ...mockOrder,
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockOrderModel.findById.mockResolvedValue(orderToUpdate);

      await service.addAdminNotes(mockOrderId, 'Customer requested callback');

      expect(orderToUpdate.adminNotes).toBe('Customer requested callback');
    });

    it('should throw NotFoundException when order not found', async () => {
      mockOrderModel.findById.mockResolvedValue(null);

      await expect(service.addAdminNotes(mockOrderId, 'Notes')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getOrderStats', () => {
    it('should return order statistics', async () => {
      mockOrderModel.aggregate
        .mockResolvedValueOnce([
          { _id: OrderStatus.PENDING, count: 5 },
          { _id: OrderStatus.CONFIRMED, count: 3 },
          { _id: OrderStatus.DELIVERED, count: 10 },
        ])
        .mockResolvedValueOnce([{ _id: null, totalRevenue: 5000000 }]);

      const result = await service.getOrderStats();

      expect(result.total).toBe(18);
      expect(result.pending).toBe(5);
      expect(result.delivered).toBe(10);
      expect(result.totalRevenue).toBe(5000000);
    });

    it('should return zeros when no orders exist', async () => {
      mockOrderModel.aggregate
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const result = await service.getOrderStats();

      expect(result.total).toBe(0);
      expect(result.pending).toBe(0);
      expect(result.totalRevenue).toBe(0);
    });
  });

  describe('createOrderFromProfile', () => {
    it('should throw NotFoundException when user not found', async () => {
      mockUsersService.findById.mockResolvedValue(null);

      await expect(
        service.createOrderFromProfile(
          mockUserId,
          0,
          { paymentMethod: PaymentMethod.MPESA },
          [],
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when address index is invalid', async () => {
      mockUsersService.findById.mockResolvedValue({
        _id: mockUserId,
        addresses: [],
      });

      await expect(
        service.createOrderFromProfile(
          mockUserId,
          0,
          { paymentMethod: PaymentMethod.MPESA },
          [],
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should create order using user profile address', async () => {
      const mockUserWithAddress = {
        _id: mockUserId,
        firstName: 'Test',
        lastName: 'User',
        email: 'test@example.com',
        phone: '+256700000000',
        addresses: [
          {
            label: 'Home',
            addressLine1: '123 Test Road',
            addressLine2: 'Apt 1',
            city: 'Kampala',
            district: 'Kampala',
            region: 'Central',
            country: 'Uganda',
            postalCode: '00000',
            latitude: 0.3476,
            longitude: 32.5825,
          },
        ],
      };

      mockUsersService.findById.mockResolvedValue(mockUserWithAddress);
      mockCartService.validateCartForCheckout.mockResolvedValue({
        valid: true,
        errors: [],
        cart: mockCart,
      });
      mockSavedOrder.save.mockResolvedValue(mockSavedOrder);
      mockProductsService.updateStock.mockResolvedValue({});
      mockCartService.clearCart.mockResolvedValue({});

      const result = await service.createOrderFromProfile(
        mockUserId,
        0,
        { paymentMethod: PaymentMethod.MPESA },
        [Role.FARMER],
      );

      expect(result).toBeDefined();
      expect(mockUsersService.findById).toHaveBeenCalledWith(mockUserId);
    });
  });

  describe('validateStatusTransition', () => {
    const testTransitions = [
      {
        from: OrderStatus.PENDING,
        to: OrderStatus.CONFIRMED,
        valid: true,
      },
      {
        from: OrderStatus.PENDING,
        to: OrderStatus.CANCELLED,
        valid: true,
      },
      {
        from: OrderStatus.PENDING,
        to: OrderStatus.SHIPPED,
        valid: false,
      },
      {
        from: OrderStatus.CONFIRMED,
        to: OrderStatus.PROCESSING,
        valid: true,
      },
      {
        from: OrderStatus.PROCESSING,
        to: OrderStatus.SHIPPED,
        valid: true,
      },
      {
        from: OrderStatus.SHIPPED,
        to: OrderStatus.DELIVERED,
        valid: true,
      },
      {
        from: OrderStatus.DELIVERED,
        to: OrderStatus.CANCELLED,
        valid: false,
      },
      {
        from: OrderStatus.CANCELLED,
        to: OrderStatus.PENDING,
        valid: false,
      },
    ];

    testTransitions.forEach(({ from, to, valid }) => {
      it(`should ${valid ? 'allow' : 'reject'} transition from ${from} to ${to}`, async () => {
        const orderToUpdate = {
          ...mockOrder,
          status: from,
          statusHistory: [...mockOrder.statusHistory],
          save: jest.fn().mockImplementation(function () {
            return Promise.resolve(this);
          }),
        };

        mockOrderModel.findById.mockReturnValue({
          populate: jest.fn().mockResolvedValue(orderToUpdate),
        });

        if (valid) {
          await expect(
            service.updateStatus(mockOrderId, { status: to }, mockUserId),
          ).resolves.toBeDefined();
        } else {
          await expect(
            service.updateStatus(mockOrderId, { status: to }, mockUserId),
          ).rejects.toThrow(BadRequestException);
        }
      });
    });
  });
});
