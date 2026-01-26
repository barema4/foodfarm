import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Service, ServiceDocument } from './schemas/service.schema';
import {
  ServiceBooking,
  ServiceBookingDocument,
} from './schemas/service-booking.schema';
import { BookingStatus, Role } from '../common/enums';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { CreateBookingDto } from './dto/create-booking.dto';
import {
  CreateQuoteDto,
  QuoteResponseDto,
  UpdateBookingStatusDto,
  ScheduleBookingDto,
  AssignTechnicianDto,
  UpdateBookingPaymentDto,
  CancelBookingDto,
  CompleteBookingDto,
  AdminNotesDto,
  InstallerNotesDto,
  RateServiceDto,
} from './dto/update-booking.dto';
import { BookingFilterDto } from './dto/booking-filter.dto';
import { ServiceFilterDto } from './dto/service-filter.dto';
import { UsersService } from '../users/users.service';
import { EmailService } from '../email';

@Injectable()
export class ServicesService {
  private readonly logger = new Logger(ServicesService.name);

  private readonly VALID_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
    [BookingStatus.REQUESTED]: [BookingStatus.QUOTED, BookingStatus.CANCELLED],
    [BookingStatus.QUOTED]: [
      BookingStatus.CONFIRMED,
      BookingStatus.CANCELLED,
      BookingStatus.REQUESTED,
    ],
    [BookingStatus.CONFIRMED]: [
      BookingStatus.SCHEDULED,
      BookingStatus.CANCELLED,
    ],
    [BookingStatus.SCHEDULED]: [
      BookingStatus.IN_PROGRESS,
      BookingStatus.CANCELLED,
    ],
    [BookingStatus.IN_PROGRESS]: [
      BookingStatus.COMPLETED,
      BookingStatus.SCHEDULED,
    ],
    [BookingStatus.COMPLETED]: [],
    [BookingStatus.CANCELLED]: [],
  };

  private readonly USER_CANCELLABLE_STATES = [
    BookingStatus.REQUESTED,
    BookingStatus.QUOTED,
  ];

  private readonly ADMIN_CANCELLABLE_STATES = [
    BookingStatus.REQUESTED,
    BookingStatus.QUOTED,
    BookingStatus.CONFIRMED,
    BookingStatus.SCHEDULED,
    BookingStatus.IN_PROGRESS,
  ];

  constructor(
    @InjectModel(Service.name)
    private serviceModel: Model<ServiceDocument>,
    @InjectModel(ServiceBooking.name)
    private bookingModel: Model<ServiceBookingDocument>,
    private usersService: UsersService,
    private emailService: EmailService,
  ) {}

  // ==================== SERVICE CRUD (Admin) ====================

  async createService(
    dto: CreateServiceDto,
    userId: string,
  ): Promise<ServiceDocument> {
    const existingService = await this.serviceModel.findOne({ code: dto.code });
    if (existingService) {
      throw new ConflictException('Service with this code already exists');
    }

    const service = new this.serviceModel({
      ...dto,
      createdBy: new Types.ObjectId(userId),
    });

    const savedService = await service.save();
    this.logger.log(`Service created: ${savedService.code}`);
    return savedService;
  }

  async updateService(
    id: string,
    dto: UpdateServiceDto,
    userId: string,
  ): Promise<ServiceDocument> {
    if (dto.code) {
      const existingService = await this.serviceModel.findOne({
        code: dto.code,
        _id: { $ne: new Types.ObjectId(id) },
      });
      if (existingService) {
        throw new ConflictException('Service with this code already exists');
      }
    }

    const service = await this.serviceModel.findByIdAndUpdate(
      id,
      { ...dto, updatedBy: new Types.ObjectId(userId) },
      { new: true },
    );

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    this.logger.log(`Service updated: ${service.code}`);
    return service;
  }

  async deleteService(id: string): Promise<void> {
    const service = await this.serviceModel.findByIdAndUpdate(
      id,
      { isActive: false },
      { new: true },
    );

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    this.logger.log(`Service deactivated: ${service.code}`);
  }

  async findServiceById(id: string): Promise<ServiceDocument> {
    const service = await this.serviceModel.findById(id);
    if (!service) {
      throw new NotFoundException('Service not found');
    }
    return service;
  }

  async findAllServices(filter: ServiceFilterDto): Promise<{
    data: ServiceDocument[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const { serviceType, category, isActive, page = 1, limit = 20 } = filter;

    const query: Record<string, unknown> = {};
    if (serviceType) query.serviceType = serviceType;
    if (category) query.category = category;
    if (isActive !== undefined) query.isActive = isActive;

    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.serviceModel
        .find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      this.serviceModel.countDocuments(query),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findActiveServices(filter: ServiceFilterDto): Promise<{
    data: ServiceDocument[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    return this.findAllServices({ ...filter, isActive: true });
  }

  // ==================== BOOKING - USER OPERATIONS ====================

  async createBooking(
    userId: string,
    dto: CreateBookingDto,
  ): Promise<ServiceBookingDocument> {
    const service = await this.serviceModel.findById(dto.serviceId);
    if (!service) {
      throw new NotFoundException('Service not found');
    }
    if (!service.isActive) {
      throw new BadRequestException('Service is not available');
    }

    const booking = new this.bookingModel({
      user: new Types.ObjectId(userId),
      service: new Types.ObjectId(dto.serviceId),
      serviceName: service.name,
      serviceCode: service.code,
      siteDetails: dto.siteDetails,
      preferredSchedule: {
        preferredDate: new Date(dto.preferredSchedule.preferredDate),
        alternateDate: dto.preferredSchedule.alternateDate
          ? new Date(dto.preferredSchedule.alternateDate)
          : undefined,
        preferredTimeSlot: dto.preferredSchedule.preferredTimeSlot,
        flexibilityNotes: dto.preferredSchedule.flexibilityNotes,
      },
      customerRequirements: dto.customerRequirements,
      contactName: dto.contactName,
      contactPhone: dto.contactPhone,
      contactEmail: dto.contactEmail,
      status: BookingStatus.REQUESTED,
      statusHistory: [
        {
          status: BookingStatus.REQUESTED,
          timestamp: new Date(),
          note: 'Booking request submitted',
        },
      ],
    });

    const savedBooking = await booking.save();

    // Increment service booking count
    await this.serviceModel.findByIdAndUpdate(dto.serviceId, {
      $inc: { bookingCount: 1 },
    });

    this.logger.log(`Booking created: ${savedBooking.bookingNumber}`);

    // Send confirmation email asynchronously
    this.sendBookingConfirmationEmail(savedBooking, userId).catch((err) =>
      this.logger.error('Failed to send booking confirmation email', err),
    );

    return savedBooking;
  }

  async findUserBookings(
    userId: string,
    filter: BookingFilterDto,
  ): Promise<{
    data: ServiceBookingDocument[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const { status, category, fromDate, toDate, page = 1, limit = 20 } = filter;

    const query: Record<string, unknown> = {
      user: new Types.ObjectId(userId),
    };

    if (status) query.status = status;
    if (fromDate || toDate) {
      query.createdAt = {};
      if (fromDate)
        (query.createdAt as Record<string, Date>).$gte = new Date(fromDate);
      if (toDate)
        (query.createdAt as Record<string, Date>).$lte = new Date(toDate);
    }

    const skip = (page - 1) * limit;

    let bookingsQuery = this.bookingModel
      .find(query)
      .populate('service', 'name code category serviceType')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    // Category filter requires join
    if (category) {
      const services = await this.serviceModel.find({ category }).select('_id');
      const serviceIds = services.map((s) => s._id);
      query.service = { $in: serviceIds };
      bookingsQuery = this.bookingModel
        .find(query)
        .populate('service', 'name code category serviceType')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);
    }

    const [data, total] = await Promise.all([
      bookingsQuery.exec(),
      this.bookingModel.countDocuments(query),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findUserBookingById(
    userId: string,
    bookingId: string,
  ): Promise<ServiceBookingDocument> {
    const booking = await this.bookingModel
      .findOne({
        _id: new Types.ObjectId(bookingId),
        user: new Types.ObjectId(userId),
      })
      .populate('service')
      .populate('technicianAssignment.technician', 'firstName lastName phone');

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    return booking;
  }

  async respondToQuote(
    userId: string,
    bookingId: string,
    dto: QuoteResponseDto,
  ): Promise<ServiceBookingDocument> {
    const booking = await this.bookingModel.findOne({
      _id: new Types.ObjectId(bookingId),
      user: new Types.ObjectId(userId),
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.status !== BookingStatus.QUOTED) {
      throw new BadRequestException('Booking is not in quoted status');
    }

    if (!booking.quote) {
      throw new BadRequestException('No quote available for this booking');
    }

    // Check quote validity
    if (new Date() > booking.quote.validUntil) {
      throw new BadRequestException('Quote has expired');
    }

    if (dto.accept) {
      booking.status = BookingStatus.CONFIRMED;
      booking.quoteAcceptedAt = new Date();
      booking.statusHistory.push({
        status: BookingStatus.CONFIRMED,
        timestamp: new Date(),
        note: 'Quote accepted by customer',
        updatedBy: new Types.ObjectId(userId),
      });
    } else {
      booking.quoteRejectionReason = dto.rejectionReason;
      booking.status = BookingStatus.CANCELLED;
      booking.cancelReason = dto.rejectionReason || 'Quote rejected';
      booking.cancelledAt = new Date();
      booking.cancelledBy = new Types.ObjectId(userId);
      booking.statusHistory.push({
        status: BookingStatus.CANCELLED,
        timestamp: new Date(),
        note: `Quote rejected: ${dto.rejectionReason || 'No reason provided'}`,
        updatedBy: new Types.ObjectId(userId),
      });
    }

    const updatedBooking = await booking.save();
    this.logger.log(
      `Quote ${dto.accept ? 'accepted' : 'rejected'} for booking: ${booking.bookingNumber}`,
    );

    return updatedBooking;
  }

  async cancelBooking(
    bookingId: string,
    dto: CancelBookingDto,
    userId: string,
    isAdmin: boolean,
  ): Promise<ServiceBookingDocument> {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    // Check ownership for non-admin users
    if (!isAdmin && booking.user.toString() !== userId) {
      throw new ForbiddenException('You can only cancel your own bookings');
    }

    // Check if status allows cancellation
    const allowedStates = isAdmin
      ? this.ADMIN_CANCELLABLE_STATES
      : this.USER_CANCELLABLE_STATES;

    if (!allowedStates.includes(booking.status)) {
      throw new BadRequestException(
        `Cannot cancel booking in ${booking.status} status`,
      );
    }

    booking.status = BookingStatus.CANCELLED;
    booking.cancelReason = dto.reason;
    booking.cancelledAt = new Date();
    booking.cancelledBy = new Types.ObjectId(userId);
    booking.statusHistory.push({
      status: BookingStatus.CANCELLED,
      timestamp: new Date(),
      note: `Cancelled: ${dto.reason}`,
      updatedBy: new Types.ObjectId(userId),
    });

    const updatedBooking = await booking.save();
    this.logger.log(`Booking cancelled: ${booking.bookingNumber}`);

    return updatedBooking;
  }

  async rateService(
    userId: string,
    bookingId: string,
    dto: RateServiceDto,
  ): Promise<ServiceBookingDocument> {
    const booking = await this.bookingModel.findOne({
      _id: new Types.ObjectId(bookingId),
      user: new Types.ObjectId(userId),
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.status !== BookingStatus.COMPLETED) {
      throw new BadRequestException('Can only rate completed bookings');
    }

    if (booking.rating) {
      throw new BadRequestException('Booking has already been rated');
    }

    booking.rating = dto.rating;
    booking.feedback = dto.feedback;

    const updatedBooking = await booking.save();
    this.logger.log(
      `Booking rated: ${booking.bookingNumber} - ${dto.rating}/5`,
    );

    return updatedBooking;
  }

  // ==================== BOOKING - ADMIN OPERATIONS ====================

  async findAllBookings(filter: BookingFilterDto): Promise<{
    data: ServiceBookingDocument[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const {
      status,
      paymentStatus,
      category,
      fromDate,
      toDate,
      userId,
      technicianId,
      serviceId,
      district,
      page = 1,
      limit = 20,
    } = filter;

    const query: Record<string, unknown> = {};

    if (status) query.status = status;
    if (paymentStatus) query['payment.status'] = paymentStatus;
    if (userId) query.user = new Types.ObjectId(userId);
    if (technicianId)
      query['technicianAssignment.technician'] = new Types.ObjectId(
        technicianId,
      );
    if (serviceId) query.service = new Types.ObjectId(serviceId);
    if (district) query['siteDetails.district'] = district;

    if (fromDate || toDate) {
      query.createdAt = {};
      if (fromDate)
        (query.createdAt as Record<string, Date>).$gte = new Date(fromDate);
      if (toDate)
        (query.createdAt as Record<string, Date>).$lte = new Date(toDate);
    }

    // Handle category filter
    if (category) {
      const services = await this.serviceModel.find({ category }).select('_id');
      const serviceIds = services.map((s) => s._id);
      query.service = { $in: serviceIds };
    }

    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.bookingModel
        .find(query)
        .populate('user', 'firstName lastName email phone')
        .populate('service', 'name code category serviceType')
        .populate('technicianAssignment.technician', 'firstName lastName phone')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.bookingModel.countDocuments(query),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findBookingById(bookingId: string): Promise<ServiceBookingDocument> {
    const booking = await this.bookingModel
      .findById(bookingId)
      .populate('user', 'firstName lastName email phone')
      .populate('service')
      .populate(
        'technicianAssignment.technician',
        'firstName lastName phone email',
      )
      .populate('statusHistory.updatedBy', 'firstName lastName');

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    return booking;
  }

  async findBookingByNumber(
    bookingNumber: string,
  ): Promise<ServiceBookingDocument> {
    const booking = await this.bookingModel
      .findOne({ bookingNumber })
      .populate('user', 'firstName lastName email phone')
      .populate('service')
      .populate('technicianAssignment.technician', 'firstName lastName phone');

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    return booking;
  }

  async createQuote(
    bookingId: string,
    dto: CreateQuoteDto,
    adminId: string,
  ): Promise<ServiceBookingDocument> {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (
      booking.status !== BookingStatus.REQUESTED &&
      booking.status !== BookingStatus.QUOTED
    ) {
      throw new BadRequestException(
        'Can only create quote for requested bookings',
      );
    }

    booking.quote = {
      quotedAmount: dto.quotedAmount,
      laborCost: dto.laborCost,
      materialsCost: dto.materialsCost,
      transportCost: dto.transportCost,
      includedItems: dto.includedItems || [],
      excludedItems: dto.excludedItems || [],
      validUntil: new Date(dto.validUntil),
      notes: dto.notes,
      quotedBy: new Types.ObjectId(adminId),
      quotedAt: new Date(),
    };

    booking.status = BookingStatus.QUOTED;
    booking.statusHistory.push({
      status: BookingStatus.QUOTED,
      timestamp: new Date(),
      note: `Quote provided: UGX ${dto.quotedAmount.toLocaleString()}`,
      updatedBy: new Types.ObjectId(adminId),
    });

    const updatedBooking = await booking.save();
    this.logger.log(`Quote created for booking: ${booking.bookingNumber}`);

    // Send quote notification email asynchronously
    this.sendQuoteNotificationEmail(updatedBooking).catch((err) =>
      this.logger.error('Failed to send quote notification email', err),
    );

    return updatedBooking;
  }

  async updateBookingStatus(
    bookingId: string,
    dto: UpdateBookingStatusDto,
    adminId: string,
  ): Promise<ServiceBookingDocument> {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    this.validateStatusTransition(booking.status, dto.status);

    const oldStatus = booking.status;
    booking.status = dto.status;
    booking.statusHistory.push({
      status: dto.status,
      timestamp: new Date(),
      note: dto.note,
      updatedBy: new Types.ObjectId(adminId),
    });

    // Handle special status transitions
    if (dto.status === BookingStatus.IN_PROGRESS) {
      booking.startedAt = new Date();
    } else if (dto.status === BookingStatus.COMPLETED) {
      booking.completedAt = new Date();
    }

    const updatedBooking = await booking.save();
    this.logger.log(
      `Booking status updated: ${booking.bookingNumber} - ${oldStatus} -> ${dto.status}`,
    );

    // Send status update email asynchronously
    this.sendStatusUpdateEmail(updatedBooking, oldStatus, dto.note).catch(
      (err) => this.logger.error('Failed to send status update email', err),
    );

    return updatedBooking;
  }

  async scheduleBooking(
    bookingId: string,
    dto: ScheduleBookingDto,
    adminId: string,
  ): Promise<ServiceBookingDocument> {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (
      booking.status !== BookingStatus.CONFIRMED &&
      booking.status !== BookingStatus.IN_PROGRESS
    ) {
      throw new BadRequestException(
        'Can only schedule confirmed or reschedule in-progress bookings',
      );
    }

    booking.scheduledDate = new Date(dto.scheduledDate);
    booking.scheduledTimeSlot = dto.scheduledTimeSlot;
    if (dto.estimatedCompletionDate) {
      booking.estimatedCompletionDate = new Date(dto.estimatedCompletionDate);
    }

    if (booking.status === BookingStatus.CONFIRMED) {
      booking.status = BookingStatus.SCHEDULED;
      booking.statusHistory.push({
        status: BookingStatus.SCHEDULED,
        timestamp: new Date(),
        note: `Scheduled for ${dto.scheduledDate}`,
        updatedBy: new Types.ObjectId(adminId),
      });
    }

    const updatedBooking = await booking.save();
    this.logger.log(`Booking scheduled: ${booking.bookingNumber}`);

    return updatedBooking;
  }

  async assignTechnician(
    bookingId: string,
    dto: AssignTechnicianDto,
    adminId: string,
  ): Promise<ServiceBookingDocument> {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    // Verify technician exists and has INSTALLER role
    const technician = await this.usersService.findById(dto.technicianId);
    if (!technician) {
      throw new NotFoundException('Technician not found');
    }
    if (!technician.roles.includes(Role.INSTALLER)) {
      throw new BadRequestException('User is not an installer');
    }

    booking.technicianAssignment = {
      technician: new Types.ObjectId(dto.technicianId),
      assignedAt: new Date(),
      assignedBy: new Types.ObjectId(adminId),
      notes: dto.notes,
    };

    const updatedBooking = await booking.save();
    this.logger.log(
      `Technician assigned to booking: ${booking.bookingNumber} - ${technician.firstName} ${technician.lastName}`,
    );

    // Send technician assignment email asynchronously
    this.sendTechnicianAssignmentEmail(updatedBooking, technician).catch(
      (err) =>
        this.logger.error('Failed to send technician assignment email', err),
    );

    return updatedBooking;
  }

  async updatePaymentStatus(
    bookingId: string,
    dto: UpdateBookingPaymentDto,
  ): Promise<ServiceBookingDocument> {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (!booking.payment) {
      booking.payment = {
        status: dto.status,
        method: dto.method,
        transactionId: dto.transactionId,
        mpesaReceiptNumber: dto.mpesaReceiptNumber,
      };
    } else {
      booking.payment.status = dto.status;
      if (dto.method) booking.payment.method = dto.method;
      if (dto.transactionId) booking.payment.transactionId = dto.transactionId;
      if (dto.mpesaReceiptNumber)
        booking.payment.mpesaReceiptNumber = dto.mpesaReceiptNumber;
    }

    if (dto.depositAmount) {
      booking.payment.depositAmount = dto.depositAmount;
      booking.payment.depositPaidAt = new Date();
      booking.payment.totalPaid =
        (booking.payment.totalPaid || 0) + dto.depositAmount;
    }

    if (dto.finalAmount) {
      booking.payment.finalAmount = dto.finalAmount;
      booking.payment.finalPaidAt = new Date();
      booking.payment.totalPaid =
        (booking.payment.totalPaid || 0) + dto.finalAmount;
    }

    const updatedBooking = await booking.save();
    this.logger.log(
      `Payment status updated: ${booking.bookingNumber} - ${dto.status}`,
    );

    return updatedBooking;
  }

  async addAdminNotes(
    bookingId: string,
    dto: AdminNotesDto,
  ): Promise<ServiceBookingDocument> {
    const booking = await this.bookingModel.findByIdAndUpdate(
      bookingId,
      { adminNotes: dto.adminNotes },
      { new: true },
    );

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    return booking;
  }

  async getBookingStats(): Promise<{
    total: number;
    byStatus: Record<string, number>;
    byCategory: { category: string; count: number }[];
    recentBookings: number;
  }> {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [total, statusCounts, categoryCounts, recentCount] =
      await Promise.all([
        this.bookingModel.countDocuments(),
        this.bookingModel.aggregate([
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        this.bookingModel.aggregate([
          {
            $lookup: {
              from: 'services',
              localField: 'service',
              foreignField: '_id',
              as: 'serviceInfo',
            },
          },
          { $unwind: '$serviceInfo' },
          { $group: { _id: '$serviceInfo.category', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ]),
        this.bookingModel.countDocuments({
          createdAt: { $gte: thirtyDaysAgo },
        }),
      ]);

    const byStatus: Record<string, number> = {};
    for (const item of statusCounts) {
      byStatus[item._id as string] = item.count as number;
    }

    return {
      total,
      byStatus,
      byCategory: categoryCounts.map((c) => ({
        category: c._id as string,
        count: c.count as number,
      })),
      recentBookings: recentCount,
    };
  }

  // ==================== BOOKING - INSTALLER OPERATIONS ====================

  async findInstallerAssignments(
    installerId: string,
    filter: BookingFilterDto,
  ): Promise<{
    data: ServiceBookingDocument[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const { status, fromDate, toDate, page = 1, limit = 20 } = filter;

    const query: Record<string, unknown> = {
      'technicianAssignment.technician': new Types.ObjectId(installerId),
    };

    if (status) query.status = status;
    if (fromDate || toDate) {
      query.scheduledDate = {};
      if (fromDate)
        (query.scheduledDate as Record<string, Date>).$gte = new Date(fromDate);
      if (toDate)
        (query.scheduledDate as Record<string, Date>).$lte = new Date(toDate);
    }

    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.bookingModel
        .find(query)
        .populate('user', 'firstName lastName phone')
        .populate('service', 'name code category')
        .sort({ scheduledDate: 1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.bookingModel.countDocuments(query),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async startBooking(
    bookingId: string,
    installerId: string,
  ): Promise<ServiceBookingDocument> {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    this.validateInstallerAssignment(booking, installerId);

    if (booking.status !== BookingStatus.SCHEDULED) {
      throw new BadRequestException('Can only start scheduled bookings');
    }

    booking.status = BookingStatus.IN_PROGRESS;
    booking.startedAt = new Date();
    booking.statusHistory.push({
      status: BookingStatus.IN_PROGRESS,
      timestamp: new Date(),
      note: 'Work started by technician',
      updatedBy: new Types.ObjectId(installerId),
    });

    const updatedBooking = await booking.save();
    this.logger.log(`Booking started: ${booking.bookingNumber}`);

    return updatedBooking;
  }

  async completeBooking(
    bookingId: string,
    dto: CompleteBookingDto,
    installerId: string,
  ): Promise<ServiceBookingDocument> {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    this.validateInstallerAssignment(booking, installerId);

    if (booking.status !== BookingStatus.IN_PROGRESS) {
      throw new BadRequestException('Can only complete in-progress bookings');
    }

    booking.status = BookingStatus.COMPLETED;
    booking.completedAt = new Date();
    booking.completionNotes = dto.completionNotes;
    booking.completionPhotos = dto.completionPhotos || [];
    booking.statusHistory.push({
      status: BookingStatus.COMPLETED,
      timestamp: new Date(),
      note: dto.completionNotes || 'Work completed',
      updatedBy: new Types.ObjectId(installerId),
    });

    const updatedBooking = await booking.save();
    this.logger.log(`Booking completed: ${booking.bookingNumber}`);

    // Send completion email asynchronously
    this.sendCompletionEmail(updatedBooking).catch((err) =>
      this.logger.error('Failed to send completion email', err),
    );

    return updatedBooking;
  }

  async addInstallerNotes(
    bookingId: string,
    dto: InstallerNotesDto,
    installerId: string,
  ): Promise<ServiceBookingDocument> {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    this.validateInstallerAssignment(booking, installerId);

    booking.installerNotes = dto.installerNotes;
    const updatedBooking = await booking.save();

    return updatedBooking;
  }

  // ==================== PRIVATE HELPERS ====================

  private validateStatusTransition(
    current: BookingStatus,
    next: BookingStatus,
  ): void {
    const validTransitions = this.VALID_TRANSITIONS[current];
    if (!validTransitions.includes(next)) {
      throw new BadRequestException(
        `Cannot transition from ${current} to ${next}`,
      );
    }
  }

  private validateInstallerAssignment(
    booking: ServiceBookingDocument,
    installerId: string,
  ): void {
    if (!booking.technicianAssignment) {
      throw new ForbiddenException('No technician assigned to this booking');
    }
    if (booking.technicianAssignment.technician.toString() !== installerId) {
      throw new ForbiddenException('You are not assigned to this booking');
    }
  }

  private async sendBookingConfirmationEmail(
    booking: ServiceBookingDocument,
    userId: string,
  ): Promise<void> {
    try {
      const user = await this.usersService.findById(userId);
      if (user && user.email) {
        await this.emailService.sendMail({
          to: user.email,
          subject: `Booking Request Received - ${booking.bookingNumber}`,
          html: `
            <h2>Your Booking Request Has Been Received</h2>
            <p>Dear ${user.firstName},</p>
            <p>Thank you for your service booking request.</p>
            <h3>Booking Details:</h3>
            <ul>
              <li><strong>Booking Number:</strong> ${booking.bookingNumber}</li>
              <li><strong>Service:</strong> ${booking.serviceName}</li>
              <li><strong>Preferred Date:</strong> ${booking.preferredSchedule.preferredDate.toDateString()}</li>
              <li><strong>Location:</strong> ${booking.siteDetails.district}, ${booking.siteDetails.city}</li>
            </ul>
            <p>Our team will review your request and provide a quote shortly.</p>
            <p>Best regards,<br>Good Farm Africa Team</p>
          `,
        });
      }
    } catch (error) {
      this.logger.error('Error sending booking confirmation email', error);
    }
  }

  private async sendQuoteNotificationEmail(
    booking: ServiceBookingDocument,
  ): Promise<void> {
    try {
      const user = await this.usersService.findById(booking.user.toString());
      if (user && user.email && booking.quote) {
        await this.emailService.sendMail({
          to: user.email,
          subject: `Quote Ready - ${booking.bookingNumber}`,
          html: `
            <h2>Your Service Quote is Ready</h2>
            <p>Dear ${user.firstName},</p>
            <p>We have prepared a quote for your service request.</p>
            <h3>Quote Details:</h3>
            <ul>
              <li><strong>Booking Number:</strong> ${booking.bookingNumber}</li>
              <li><strong>Service:</strong> ${booking.serviceName}</li>
              <li><strong>Quoted Amount:</strong> UGX ${booking.quote.quotedAmount.toLocaleString()}</li>
              <li><strong>Valid Until:</strong> ${booking.quote.validUntil.toDateString()}</li>
            </ul>
            <p>Please log in to your account to accept or discuss this quote.</p>
            <p>Best regards,<br>Good Farm Africa Team</p>
          `,
        });
      }
    } catch (error) {
      this.logger.error('Error sending quote notification email', error);
    }
  }

  private async sendStatusUpdateEmail(
    booking: ServiceBookingDocument,
    _oldStatus: BookingStatus,
    note?: string,
  ): Promise<void> {
    try {
      const user = await this.usersService.findById(booking.user.toString());
      if (user && user.email) {
        await this.emailService.sendMail({
          to: user.email,
          subject: `Booking Update - ${booking.bookingNumber}`,
          html: `
            <h2>Booking Status Update</h2>
            <p>Dear ${user.firstName},</p>
            <p>Your booking status has been updated.</p>
            <h3>Details:</h3>
            <ul>
              <li><strong>Booking Number:</strong> ${booking.bookingNumber}</li>
              <li><strong>Service:</strong> ${booking.serviceName}</li>
              <li><strong>New Status:</strong> ${booking.status.toUpperCase()}</li>
              ${note ? `<li><strong>Note:</strong> ${note}</li>` : ''}
            </ul>
            <p>Best regards,<br>Good Farm Africa Team</p>
          `,
        });
      }
    } catch (error) {
      this.logger.error('Error sending status update email', error);
    }
  }

  private async sendTechnicianAssignmentEmail(
    booking: ServiceBookingDocument,
    technician: { email?: string; firstName: string },
  ): Promise<void> {
    try {
      if (technician.email) {
        await this.emailService.sendMail({
          to: technician.email,
          subject: `New Assignment - ${booking.bookingNumber}`,
          html: `
            <h2>New Service Assignment</h2>
            <p>Dear ${technician.firstName},</p>
            <p>You have been assigned to a new service booking.</p>
            <h3>Booking Details:</h3>
            <ul>
              <li><strong>Booking Number:</strong> ${booking.bookingNumber}</li>
              <li><strong>Service:</strong> ${booking.serviceName}</li>
              <li><strong>Location:</strong> ${booking.siteDetails.district}, ${booking.siteDetails.city}</li>
              <li><strong>Contact:</strong> ${booking.contactName} - ${booking.contactPhone}</li>
              ${booking.scheduledDate ? `<li><strong>Scheduled Date:</strong> ${booking.scheduledDate.toDateString()}</li>` : ''}
            </ul>
            <p>Please log in to view full details.</p>
            <p>Best regards,<br>Good Farm Africa Team</p>
          `,
        });
      }
    } catch (error) {
      this.logger.error('Error sending technician assignment email', error);
    }
  }

  private async sendCompletionEmail(
    booking: ServiceBookingDocument,
  ): Promise<void> {
    try {
      const user = await this.usersService.findById(booking.user.toString());
      if (user && user.email) {
        await this.emailService.sendMail({
          to: user.email,
          subject: `Service Completed - ${booking.bookingNumber}`,
          html: `
            <h2>Service Completed</h2>
            <p>Dear ${user.firstName},</p>
            <p>Your service has been completed successfully.</p>
            <h3>Details:</h3>
            <ul>
              <li><strong>Booking Number:</strong> ${booking.bookingNumber}</li>
              <li><strong>Service:</strong> ${booking.serviceName}</li>
              <li><strong>Completed On:</strong> ${booking.completedAt?.toDateString()}</li>
            </ul>
            <p>We would appreciate if you could take a moment to rate your experience.</p>
            <p>Thank you for choosing Good Farm Africa!</p>
            <p>Best regards,<br>Good Farm Africa Team</p>
          `,
        });
      }
    } catch (error) {
      this.logger.error('Error sending completion email', error);
    }
  }
}
