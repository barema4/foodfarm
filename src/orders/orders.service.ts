import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Order, OrderDocument, OrderItem } from './schemas/order.schema';
import { CartService } from '../cart/cart.service';
import { ProductsService } from '../products/products.service';
import { UsersService } from '../users/users.service';
import { InvoiceService } from '../invoice/invoice.service';
import { EmailService } from '../email/email.service';
import type { UserDocument } from '../users/schemas/user.schema';
import {
  CreateOrderDto,
  UpdateOrderStatusDto,
  CancelOrderDto,
  UpdatePaymentStatusDto,
  AssignDeliveryDto,
  OrderFilterDto,
} from './dto';
import { PaginatedResult } from '../common/dto';
import { OrderStatus, PaymentStatus, Role } from '../common/enums';
import { StockUpdateType } from '../products/dto/stock-update.dto';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);
  private readonly DELIVERY_FEE = 5000; // Default delivery fee in UGX

  constructor(
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    private cartService: CartService,
    private productsService: ProductsService,
    private usersService: UsersService,
    private invoiceService: InvoiceService,
    private emailService: EmailService,
  ) {}

  async createOrder(
    userId: string,
    createOrderDto: CreateOrderDto,
    userRoles: Role[] = [],
  ): Promise<OrderDocument> {
    // Validate cart
    const { valid, errors, cart } =
      await this.cartService.validateCartForCheckout(userId);

    if (!valid) {
      throw new BadRequestException({
        message: 'Cart validation failed',
        errors,
      });
    }

    // Check credit eligibility for dealers
    const isDealer = userRoles.includes(Role.DEALER);
    if (createOrderDto.useCredit && !isDealer) {
      throw new ForbiddenException(
        'Credit orders are only available for approved dealers',
      );
    }

    // Build order items from cart
    const orderItems: OrderItem[] = cart.items.map((item) => ({
      product: item.product,
      productName: item.productName,
      productSku: item.productSku,
      productImage: item.productImage,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      totalPrice: item.totalPrice,
      unit: item.unit,
    }));

    // Calculate totals
    const subtotal = cart.subtotal;
    const deliveryFee = this.DELIVERY_FEE;
    const discount = 0; // TODO: Implement discount code validation
    const totalAmount = subtotal + deliveryFee - discount;

    // Create order
    const order = new this.orderModel({
      user: new Types.ObjectId(userId),
      items: orderItems,
      deliveryAddress: {
        ...createOrderDto.deliveryAddress,
        country: createOrderDto.deliveryAddress.country || 'Uganda',
      },
      preferredDeliveryDate: createOrderDto.preferredDeliveryDate
        ? new Date(createOrderDto.preferredDeliveryDate)
        : undefined,
      deliveryNotes: createOrderDto.deliveryNotes,
      subtotal,
      deliveryFee,
      discount,
      discountCode: createOrderDto.discountCode,
      totalAmount,
      payment: {
        method: createOrderDto.paymentMethod,
        status: PaymentStatus.PENDING,
      },
      status: OrderStatus.PENDING,
      statusHistory: [
        {
          status: OrderStatus.PENDING,
          timestamp: new Date(),
          note: 'Order placed',
        },
      ],
      customerNotes: createOrderDto.customerNotes,
      isCredit: createOrderDto.useCredit || false,
    });

    // Save order
    const savedOrder = await order.save();

    // Deduct stock for each product
    for (const item of orderItems) {
      await this.productsService.updateStock(item.product.toString(), {
        type: StockUpdateType.REMOVE,
        quantity: item.quantity,
        reason: `Order ${savedOrder.orderNumber}`,
      });
    }

    // Clear the cart
    await this.cartService.clearCart(userId);

    // Send order confirmation email with invoice (async, don't wait)
    this.sendOrderConfirmationEmail(savedOrder, userId).catch((error) => {
      // Log error but don't fail the order creation
      this.logger.error(
        `Failed to send order confirmation email for order ${savedOrder.orderNumber}`,
        error.stack,
      );
    });

    return savedOrder;
  }

  async createOrderFromProfile(
    userId: string,
    addressIndex: number,
    orderData: Omit<CreateOrderDto, 'deliveryAddress'>,
    userRoles: Role[] = [],
  ): Promise<OrderDocument> {
    // Get user's address from profile
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (!user.addresses || !user.addresses[addressIndex]) {
      throw new BadRequestException('Address not found in profile');
    }

    const address = user.addresses[addressIndex];

    const createOrderDto: CreateOrderDto = {
      deliveryAddress: {
        label: address.label,
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2,
        city: address.city,
        district: address.district,
        region: address.region,
        country: address.country,
        postalCode: address.postalCode,
        latitude: address.latitude,
        longitude: address.longitude,
        contactPhone: user.phone,
        contactName: `${user.firstName} ${user.lastName}`,
      },
      ...orderData,
    };

    return this.createOrder(userId, createOrderDto, userRoles);
  }

  async findById(orderId: string): Promise<OrderDocument> {
    const order = await this.orderModel
      .findById(orderId)
      .populate('user', 'firstName lastName email phone');

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  async findByOrderNumber(orderNumber: string): Promise<OrderDocument> {
    const order = await this.orderModel
      .findOne({ orderNumber })
      .populate('user', 'firstName lastName email phone');

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  async findUserOrders(
    userId: string,
    filterDto: OrderFilterDto,
  ): Promise<PaginatedResult<OrderDocument>> {
    const {
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      status,
      paymentStatus,
      fromDate,
      toDate,
    } = filterDto;

    const skip = (page - 1) * limit;

    const query: Record<string, unknown> = {
      user: new Types.ObjectId(userId),
    };

    if (status) {
      query.status = status;
    }

    if (paymentStatus) {
      query['payment.status'] = paymentStatus;
    }

    if (fromDate || toDate) {
      query.createdAt = {};
      if (fromDate) {
        (query.createdAt as Record<string, unknown>).$gte = new Date(fromDate);
      }
      if (toDate) {
        (query.createdAt as Record<string, unknown>).$lte = new Date(toDate);
      }
    }

    const sort: Record<string, 1 | -1> = {
      [sortBy]: sortOrder === 'asc' ? 1 : -1,
    };

    const [data, total] = await Promise.all([
      this.orderModel.find(query).sort(sort).skip(skip).limit(limit).exec(),
      this.orderModel.countDocuments(query),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async findAllOrders(
    filterDto: OrderFilterDto,
  ): Promise<PaginatedResult<OrderDocument>> {
    const {
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      status,
      paymentStatus,
      fromDate,
      toDate,
      userId,
    } = filterDto;

    const skip = (page - 1) * limit;

    const query: Record<string, unknown> = {};

    if (userId) {
      query.user = new Types.ObjectId(userId);
    }

    if (status) {
      query.status = status;
    }

    if (paymentStatus) {
      query['payment.status'] = paymentStatus;
    }

    if (fromDate || toDate) {
      query.createdAt = {};
      if (fromDate) {
        (query.createdAt as Record<string, unknown>).$gte = new Date(fromDate);
      }
      if (toDate) {
        (query.createdAt as Record<string, unknown>).$lte = new Date(toDate);
      }
    }

    const sort: Record<string, 1 | -1> = {
      [sortBy]: sortOrder === 'asc' ? 1 : -1,
    };

    const [data, total] = await Promise.all([
      this.orderModel
        .find(query)
        .populate('user', 'firstName lastName email phone')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .exec(),
      this.orderModel.countDocuments(query),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async updateStatus(
    orderId: string,
    updateDto: UpdateOrderStatusDto,
    updatedByUserId: string,
  ): Promise<OrderDocument> {
    const order = await this.orderModel
      .findById(orderId)
      .populate('user', 'firstName lastName email');
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    // Store old status for email
    const oldStatus = order.status;

    // Validate status transition
    this.validateStatusTransition(order.status, updateDto.status);

    order.status = updateDto.status;
    order.statusHistory.push({
      status: updateDto.status,
      timestamp: new Date(),
      note: updateDto.note,
      updatedBy: new Types.ObjectId(updatedByUserId),
    });

    if (updateDto.status === OrderStatus.DELIVERED) {
      order.deliveredAt = new Date();
    }

    const savedOrder = await order.save();

    // Send status update email (async, don't wait)
    this.sendStatusUpdateEmail(savedOrder, oldStatus, updateDto.note).catch(
      (error) => {
        this.logger.error(
          `Failed to send status update email for order ${savedOrder.orderNumber}`,
          error.stack,
        );
      },
    );

    return savedOrder;
  }

  async cancelOrder(
    orderId: string,
    cancelDto: CancelOrderDto,
    userId: string,
    isAdmin: boolean = false,
  ): Promise<OrderDocument> {
    const order = await this.orderModel
      .findById(orderId)
      .populate('user', 'firstName lastName email');
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    // Check ownership
    if (!isAdmin && order.user.toString() !== userId) {
      throw new ForbiddenException('You can only cancel your own orders');
    }

    // Only pending or confirmed orders can be cancelled
    if (![OrderStatus.PENDING, OrderStatus.CONFIRMED].includes(order.status)) {
      throw new BadRequestException(
        'Only pending or confirmed orders can be cancelled',
      );
    }

    // Restore stock
    for (const item of order.items) {
      await this.productsService.updateStock(item.product.toString(), {
        type: StockUpdateType.ADD,
        quantity: item.quantity,
        reason: `Order ${order.orderNumber} cancelled`,
      });
    }

    const oldStatus = order.status;

    order.status = OrderStatus.CANCELLED;
    order.cancelReason = cancelDto.reason;
    order.cancelledAt = new Date();
    order.cancelledBy = new Types.ObjectId(userId);
    order.statusHistory.push({
      status: OrderStatus.CANCELLED,
      timestamp: new Date(),
      note: `Cancelled: ${cancelDto.reason}`,
      updatedBy: new Types.ObjectId(userId),
    });

    const savedOrder = await order.save();

    // Send cancellation email (async, don't wait)
    this.sendStatusUpdateEmail(
      savedOrder,
      oldStatus,
      `Cancelled: ${cancelDto.reason}`,
    ).catch((error) => {
      this.logger.error(
        `Failed to send cancellation email for order ${savedOrder.orderNumber}`,
        error.stack,
      );
    });

    return savedOrder;
  }

  async updatePaymentStatus(
    orderId: string,
    updateDto: UpdatePaymentStatusDto,
  ): Promise<OrderDocument> {
    const order = await this.orderModel.findById(orderId);
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    order.payment.status = updateDto.status;

    if (updateDto.transactionId) {
      order.payment.transactionId = updateDto.transactionId;
    }

    if (updateDto.mpesaReceiptNumber) {
      order.payment.mpesaReceiptNumber = updateDto.mpesaReceiptNumber;
    }

    if (updateDto.status === PaymentStatus.SUCCESS) {
      order.payment.paidAt = new Date();
      order.payment.paidAmount = order.totalAmount;

      // Auto-confirm order on successful payment
      if (order.status === OrderStatus.PENDING) {
        order.status = OrderStatus.CONFIRMED;
        order.statusHistory.push({
          status: OrderStatus.CONFIRMED,
          timestamp: new Date(),
          note: 'Payment received',
        });
      }
    }

    return order.save();
  }

  async assignDelivery(
    orderId: string,
    assignDto: AssignDeliveryDto,
  ): Promise<OrderDocument> {
    const order = await this.orderModel.findById(orderId);
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    order.assignedTo = new Types.ObjectId(assignDto.assignedTo);

    if (assignDto.estimatedDeliveryDate) {
      order.estimatedDeliveryDate = new Date(assignDto.estimatedDeliveryDate);
    }

    if (assignDto.trackingNumber) {
      order.trackingNumber = assignDto.trackingNumber;
    }

    return order.save();
  }

  async addAdminNotes(orderId: string, notes: string): Promise<OrderDocument> {
    const order = await this.orderModel.findById(orderId);
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    order.adminNotes = notes;
    return order.save();
  }

  async getOrderStats(): Promise<{
    total: number;
    pending: number;
    processing: number;
    shipped: number;
    delivered: number;
    cancelled: number;
    totalRevenue: number;
  }> {
    const [stats, revenueResult] = await Promise.all([
      this.orderModel.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
      this.orderModel.aggregate([
        {
          $match: {
            'payment.status': PaymentStatus.SUCCESS,
          },
        },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$totalAmount' },
          },
        },
      ]),
    ]);

    const statusCounts: Record<string, number> = stats.reduce(
      (acc: Record<string, number>, item: { _id: string; count: number }) => {
        acc[item._id] = item.count;
        return acc;
      },
      {},
    );

    const countValues: number[] = Object.values(statusCounts);
    const total: number = countValues.reduce((a, b) => a + b, 0);

    return {
      total,
      pending: statusCounts[OrderStatus.PENDING] || 0,
      processing: statusCounts[OrderStatus.PROCESSING] || 0,
      shipped: statusCounts[OrderStatus.SHIPPED] || 0,
      delivered: statusCounts[OrderStatus.DELIVERED] || 0,
      cancelled: statusCounts[OrderStatus.CANCELLED] || 0,
      totalRevenue: revenueResult[0]?.totalRevenue || 0,
    };
  }

  /**
   * Send order confirmation email with invoice attachment
   * @param order - The created order
   * @param userId - User ID to fetch user details
   */
  private async sendOrderConfirmationEmail(
    order: OrderDocument,
    userId: string,
  ): Promise<void> {
    try {
      // Get user details
      const user = await this.usersService.findById(userId);
      if (!user || !user.email) {
        this.logger.warn(
          `User email not found for userId ${userId}, skipping confirmation email`,
        );
        return;
      }

      // Generate invoice PDF as buffer
      const invoiceBuffer =
        await this.invoiceService.generateInvoiceBuffer(order);

      // Prepare order data for email
      const orderData = {
        orderNumber: order.orderNumber,
        customerName: `${user.firstName} ${user.lastName}`,
        totalAmount: order.totalAmount,
        itemCount: order.items.length,
        orderDate:
          (order as OrderDocument & { createdAt: Date }).createdAt ||
          new Date(),
      };

      // Send email
      await this.emailService.sendOrderConfirmationWithInvoice(
        user.email,
        orderData,
        invoiceBuffer,
      );
    } catch (error) {
      this.logger.error('Error sending order confirmation email', error.stack);
      throw error;
    }
  }

  /**
   * Send order status update email
   * @param order - The order with updated status (must be populated with user)
   * @param oldStatus - Previous order status
   * @param statusNote - Optional note about the status change
   */
  private async sendStatusUpdateEmail(
    order: OrderDocument,
    oldStatus: OrderStatus,
    statusNote?: string,
  ): Promise<void> {
    try {
      // Check if user is populated and has email
      // When populated, user will be a UserDocument instead of ObjectId
      const user = order.user as unknown as UserDocument;
      if (!user || typeof user === 'string' || !('email' in user)) {
        this.logger.warn(
          `User email not found for order ${order.orderNumber}, skipping status update email`,
        );
        return;
      }

      // Prepare status data for email
      const statusData = {
        orderNumber: order.orderNumber,
        customerName: `${user.firstName} ${user.lastName}`,
        oldStatus: oldStatus,
        newStatus: order.status,
        statusNote: statusNote,
        trackingNumber: order.trackingNumber,
        estimatedDeliveryDate: order.estimatedDeliveryDate,
      };

      // Send email
      await this.emailService.sendOrderStatusUpdate(user.email, statusData);
    } catch (error) {
      this.logger.error('Error sending status update email', error.stack);
      throw error;
    }
  }

  private validateStatusTransition(
    currentStatus: OrderStatus,
    newStatus: OrderStatus,
  ): void {
    const validTransitions: Record<OrderStatus, OrderStatus[]> = {
      [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
      [OrderStatus.CONFIRMED]: [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
      [OrderStatus.PROCESSING]: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
      [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED],
      [OrderStatus.DELIVERED]: [],
      [OrderStatus.CANCELLED]: [],
    };

    if (!validTransitions[currentStatus].includes(newStatus)) {
      throw new BadRequestException(
        `Cannot transition from ${currentStatus} to ${newStatus}`,
      );
    }
  }
}
