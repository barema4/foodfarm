import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  Res,
  ForbiddenException,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import {
  CreateOrderDto,
  UseAddressFromProfileDto,
  UpdateOrderStatusDto,
  CancelOrderDto,
  UpdatePaymentStatusDto,
  AssignDeliveryDto,
  OrderAdminNotesDto,
  OrderFilterDto,
} from './dto';
import { JwtAuthGuard, RolesGuard } from '../auth/guards';
import { CurrentUser, Roles } from '../common/decorators';
import { Role, OrderStatus, PaymentStatus } from '../common/enums';
import type { UserDocument } from '../users/schemas/user.schema';
import { InvoiceService } from '../invoice';

@ApiTags('Orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly invoiceService: InvoiceService,
  ) {}

  // ============ USER ENDPOINTS ============

  @Post()
  @ApiOperation({ summary: 'Create order from cart (checkout)' })
  @ApiResponse({ status: 201, description: 'Order created successfully' })
  @ApiResponse({ status: 400, description: 'Cart validation failed' })
  async createOrder(
    @CurrentUser() user: UserDocument,
    @Body() createOrderDto: CreateOrderDto,
  ) {
    return this.ordersService.createOrder(
      user._id.toString(),
      createOrderDto,
      user.roles,
    );
  }

  @Post('from-profile')
  @ApiOperation({ summary: 'Create order using address from user profile' })
  @ApiResponse({ status: 201, description: 'Order created successfully' })
  @ApiResponse({
    status: 400,
    description: 'Address not found or cart validation failed',
  })
  async createOrderFromProfile(
    @CurrentUser() user: UserDocument,
    @Body() dto: UseAddressFromProfileDto,
  ) {
    const { addressIndex, ...orderData } = dto;
    return this.ordersService.createOrderFromProfile(
      user._id.toString(),
      addressIndex,
      orderData,
      user.roles,
    );
  }

  @Get('my-orders')
  @ApiOperation({ summary: 'Get current user orders' })
  @ApiResponse({ status: 200, description: 'Orders retrieved' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  @ApiQuery({ name: 'status', required: false, enum: OrderStatus })
  @ApiQuery({ name: 'paymentStatus', required: false, enum: PaymentStatus })
  async getMyOrders(
    @CurrentUser() user: UserDocument,
    @Query() filterDto: OrderFilterDto,
  ) {
    return this.ordersService.findUserOrders(user._id.toString(), filterDto);
  }

  @Get('my-orders/:id')
  @ApiOperation({ summary: 'Get order details (user)' })
  @ApiResponse({ status: 200, description: 'Order found' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async getMyOrderById(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
  ) {
    const order = await this.ordersService.findById(id);
    if (order.user.toString() !== user._id.toString()) {
      throw new Error('Order not found');
    }
    return order;
  }

  @Patch('my-orders/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel order (user)' })
  @ApiResponse({ status: 200, description: 'Order cancelled' })
  @ApiResponse({ status: 400, description: 'Order cannot be cancelled' })
  async cancelMyOrder(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @Body() cancelDto: CancelOrderDto,
  ) {
    return this.ordersService.cancelOrder(
      id,
      cancelDto,
      user._id.toString(),
      false,
    );
  }

  @Get('my-orders/:id/invoice')
  @ApiOperation({ summary: 'Download invoice for order (PDF)' })
  @ApiResponse({ status: 200, description: 'Invoice PDF generated' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  @ApiResponse({ status: 403, description: 'Not authorized' })
  async downloadMyInvoice(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    // Get order and verify ownership
    const order = await this.ordersService.findById(id);
    if (order.user.toString() !== user._id.toString()) {
      throw new ForbiddenException('You can only download your own invoices');
    }

    // Generate PDF
    const pdfDoc = this.invoiceService.generateInvoice(order);

    // Set response headers
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="invoice-${order.orderNumber}.pdf"`,
    );

    // Pipe the PDF to response
    pdfDoc.pipe(res);
  }

  // ============ ADMIN ENDPOINTS ============

  @Get()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get all orders (Admin only)' })
  @ApiResponse({ status: 200, description: 'Orders retrieved' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  @ApiQuery({ name: 'status', required: false, enum: OrderStatus })
  @ApiQuery({ name: 'paymentStatus', required: false, enum: PaymentStatus })
  @ApiQuery({ name: 'userId', required: false })
  @ApiQuery({ name: 'fromDate', required: false })
  @ApiQuery({ name: 'toDate', required: false })
  async getAllOrders(@Query() filterDto: OrderFilterDto) {
    return this.ordersService.findAllOrders(filterDto);
  }

  @Get('stats')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get order statistics (Admin only)' })
  @ApiResponse({ status: 200, description: 'Stats retrieved' })
  async getOrderStats() {
    return this.ordersService.getOrderStats();
  }

  @Get(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get order by ID (Admin only)' })
  @ApiResponse({ status: 200, description: 'Order found' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async getOrderById(@Param('id') id: string) {
    return this.ordersService.findById(id);
  }

  @Get('number/:orderNumber')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get order by order number (Admin only)' })
  @ApiResponse({ status: 200, description: 'Order found' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async getOrderByNumber(@Param('orderNumber') orderNumber: string) {
    return this.ordersService.findByOrderNumber(orderNumber);
  }

  @Patch(':id/status')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update order status (Admin only)' })
  @ApiResponse({ status: 200, description: 'Status updated' })
  @ApiResponse({ status: 400, description: 'Invalid status transition' })
  async updateOrderStatus(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @Body() updateDto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateStatus(id, updateDto, user._id.toString());
  }

  @Patch(':id/cancel')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel order (Admin only)' })
  @ApiResponse({ status: 200, description: 'Order cancelled' })
  async cancelOrder(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @Body() cancelDto: CancelOrderDto,
  ) {
    return this.ordersService.cancelOrder(
      id,
      cancelDto,
      user._id.toString(),
      true,
    );
  }

  @Patch(':id/payment')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update payment status (Admin only)' })
  @ApiResponse({ status: 200, description: 'Payment status updated' })
  async updatePaymentStatus(
    @Param('id') id: string,
    @Body() updateDto: UpdatePaymentStatusDto,
  ) {
    return this.ordersService.updatePaymentStatus(id, updateDto);
  }

  @Patch(':id/assign')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Assign delivery person (Admin only)' })
  @ApiResponse({ status: 200, description: 'Delivery assigned' })
  async assignDelivery(
    @Param('id') id: string,
    @Body() assignDto: AssignDeliveryDto,
  ) {
    return this.ordersService.assignDelivery(id, assignDto);
  }

  @Patch(':id/notes')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Add admin notes to order (Admin only)' })
  @ApiResponse({ status: 200, description: 'Notes added' })
  async addAdminNotes(
    @Param('id') id: string,
    @Body() notesDto: OrderAdminNotesDto,
  ) {
    return this.ordersService.addAdminNotes(id, notesDto.adminNotes);
  }

  @Get(':id/invoice')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Download invoice for any order (Admin only)' })
  @ApiResponse({ status: 200, description: 'Invoice PDF generated' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async downloadInvoice(@Param('id') id: string, @Res() res: Response) {
    const order = await this.ordersService.findById(id);

    // Generate PDF
    const pdfDoc = this.invoiceService.generateInvoice(order);

    // Set response headers
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="invoice-${order.orderNumber}.pdf"`,
    );

    // Pipe the PDF to response
    pdfDoc.pipe(res);
  }
}
