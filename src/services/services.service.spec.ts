import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import {
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { ServicesService } from './services.service';
import { Service } from './schemas/service.schema';
import { ServiceBooking } from './schemas/service-booking.schema';
import { UsersService } from '../users/users.service';
import { EmailService } from '../email/email.service';
import {
  BookingStatus,
  PaymentStatus,
  PaymentMethod,
  ServiceType,
  ServiceCategory,
  Role,
} from '../common/enums';

describe('ServicesService', () => {
  let service: ServicesService;

  const mockUserId = new Types.ObjectId().toString();
  const mockAdminId = new Types.ObjectId().toString();
  const mockInstallerId = new Types.ObjectId().toString();
  const mockServiceId = new Types.ObjectId().toString();
  const mockBookingId = new Types.ObjectId().toString();

  const mockService = {
    _id: new Types.ObjectId(mockServiceId),
    name: 'Drip Irrigation Installation',
    code: 'DIP-001',
    description: 'Complete drip irrigation system installation',
    serviceType: ServiceType.INSTALLATION,
    category: ServiceCategory.IRRIGATION,
    pricingGuide: {
      minPrice: 500000,
      maxPrice: 5000000,
      pricePerUnit: 100000,
      unitDescription: 'per acre',
    },
    isActive: true,
    bookingCount: 0,
    save: jest.fn().mockResolvedValue(this),
  };

  const mockBooking = {
    _id: new Types.ObjectId(mockBookingId),
    bookingNumber: 'SB250126001',
    user: new Types.ObjectId(mockUserId),
    service: new Types.ObjectId(mockServiceId),
    serviceName: 'Drip Irrigation Installation',
    serviceCode: 'DIP-001',
    siteDetails: {
      addressLine1: '123 Farm Road',
      city: 'Kampala',
      district: 'Kampala',
      country: 'Uganda',
      farmSize: 5,
      farmSizeUnit: 'acres',
      waterSourceType: 'borehole',
    },
    preferredSchedule: {
      preferredDate: new Date('2026-02-15'),
      preferredTimeSlot: 'morning',
    },
    contactName: 'John Farmer',
    contactPhone: '+256700000000',
    contactEmail: 'john@farm.com',
    status: BookingStatus.REQUESTED,
    statusHistory: [
      {
        status: BookingStatus.REQUESTED,
        timestamp: new Date(),
        note: 'Booking request submitted',
      },
    ],
    quote: undefined as
      | {
          quotedAmount: number;
          laborCost: number;
          materialsCost: number;
          validUntil: Date;
          quotedBy: Types.ObjectId;
          quotedAt: Date;
          includedItems: string[];
          excludedItems: string[];
        }
      | undefined,
    technicianAssignment: undefined as
      | {
          technician: Types.ObjectId;
          assignedAt: Date;
          assignedBy: Types.ObjectId;
        }
      | undefined,
    payment: undefined as
      | {
          status: PaymentStatus;
          method?: PaymentMethod;
          transactionId?: string;
          mpesaReceiptNumber?: string;
          depositAmount?: number;
          depositPaidAt?: Date;
          finalAmount?: number;
          finalPaidAt?: Date;
          totalPaid?: number;
        }
      | undefined,
    scheduledDate: undefined as Date | undefined,
    scheduledTimeSlot: undefined as string | undefined,
    startedAt: undefined as Date | undefined,
    completedAt: undefined as Date | undefined,
    completionNotes: undefined as string | undefined,
    completionPhotos: undefined as string[] | undefined,
    cancelReason: undefined as string | undefined,
    cancelledAt: undefined as Date | undefined,
    cancelledBy: undefined as Types.ObjectId | undefined,
    quoteAcceptedAt: undefined as Date | undefined,
    quoteRejectionReason: undefined as string | undefined,
    adminNotes: undefined as string | undefined,
    installerNotes: undefined as string | undefined,
    rating: undefined as number | undefined,
    feedback: undefined as string | undefined,
    save: jest.fn(),
  };

  const mockSavedBooking = {
    ...mockBooking,
    save: jest.fn(),
  };

  const MockServiceModel = jest.fn().mockImplementation(() => ({
    ...mockService,
    save: jest.fn().mockResolvedValue(mockService),
  }));
  Object.assign(MockServiceModel, {
    find: jest.fn(),
    findById: jest.fn(),
    findOne: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    countDocuments: jest.fn(),
  });

  const mockServiceModel = MockServiceModel as unknown as {
    find: jest.Mock;
    findById: jest.Mock;
    findOne: jest.Mock;
    findByIdAndUpdate: jest.Mock;
    countDocuments: jest.Mock;
  };

  const MockBookingModel = jest.fn().mockImplementation(() => mockSavedBooking);
  Object.assign(MockBookingModel, {
    find: jest.fn(),
    findById: jest.fn(),
    findOne: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    countDocuments: jest.fn(),
    aggregate: jest.fn(),
  });

  const mockBookingModel = MockBookingModel as unknown as {
    find: jest.Mock;
    findById: jest.Mock;
    findOne: jest.Mock;
    findByIdAndUpdate: jest.Mock;
    countDocuments: jest.Mock;
    aggregate: jest.Mock;
  };

  const mockUsersService = {
    findById: jest.fn(),
  };

  const mockEmailService = {
    sendMail: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ServicesService,
        {
          provide: getModelToken(Service.name),
          useValue: MockServiceModel,
        },
        {
          provide: getModelToken(ServiceBooking.name),
          useValue: MockBookingModel,
        },
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
        {
          provide: EmailService,
          useValue: mockEmailService,
        },
      ],
    }).compile();

    service = module.get<ServicesService>(ServicesService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ==================== SERVICE CRUD TESTS ====================

  describe('createService', () => {
    const createServiceDto = {
      name: 'Drip Irrigation Installation',
      code: 'DIP-001',
      description: 'Complete drip irrigation system installation',
      serviceType: ServiceType.INSTALLATION,
      category: ServiceCategory.IRRIGATION,
      pricingGuide: {
        minPrice: 500000,
        maxPrice: 5000000,
      },
    };

    it('should create a service successfully', async () => {
      mockServiceModel.findOne.mockResolvedValue(null);

      const result = await service.createService(createServiceDto, mockAdminId);

      expect(result).toBeDefined();
    });

    it('should throw ConflictException when code already exists', async () => {
      mockServiceModel.findOne.mockResolvedValue(mockService);

      await expect(
        service.createService(createServiceDto, mockAdminId),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findServiceById', () => {
    it('should return a service when found', async () => {
      mockServiceModel.findById.mockResolvedValue(mockService);

      const result = await service.findServiceById(mockServiceId);

      expect(result).toEqual(mockService);
      expect(mockServiceModel.findById).toHaveBeenCalledWith(mockServiceId);
    });

    it('should throw NotFoundException when service not found', async () => {
      mockServiceModel.findById.mockResolvedValue(null);

      await expect(service.findServiceById(mockServiceId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateService', () => {
    const updateServiceDto = {
      name: 'Updated Service Name',
    };

    it('should update a service successfully', async () => {
      mockServiceModel.findOne.mockResolvedValue(null);
      mockServiceModel.findByIdAndUpdate.mockResolvedValue({
        ...mockService,
        ...updateServiceDto,
      });

      const result = await service.updateService(
        mockServiceId,
        updateServiceDto,
        mockAdminId,
      );

      expect(result.name).toBe('Updated Service Name');
    });

    it('should throw NotFoundException when service not found', async () => {
      mockServiceModel.findOne.mockResolvedValue(null);
      mockServiceModel.findByIdAndUpdate.mockResolvedValue(null);

      await expect(
        service.updateService(mockServiceId, updateServiceDto, mockAdminId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when updating to existing code', async () => {
      mockServiceModel.findOne.mockResolvedValue(mockService);

      await expect(
        service.updateService(
          mockServiceId,
          { code: 'EXISTING-CODE' },
          mockAdminId,
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('deleteService', () => {
    it('should deactivate a service', async () => {
      mockServiceModel.findByIdAndUpdate.mockResolvedValue({
        ...mockService,
        isActive: false,
      });

      await service.deleteService(mockServiceId);

      expect(mockServiceModel.findByIdAndUpdate).toHaveBeenCalledWith(
        mockServiceId,
        { isActive: false },
        { new: true },
      );
    });

    it('should throw NotFoundException when service not found', async () => {
      mockServiceModel.findByIdAndUpdate.mockResolvedValue(null);

      await expect(service.deleteService(mockServiceId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findAllServices', () => {
    it('should return paginated services', async () => {
      const services = [mockService];
      const limitMock = jest.fn().mockResolvedValue(services);
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockServiceModel.find.mockReturnValue({ sort: sortMock });
      mockServiceModel.countDocuments.mockResolvedValue(1);

      const result = await service.findAllServices({ page: 1, limit: 10 });

      expect(result.data).toEqual(services);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
    });

    it('should filter by service type', async () => {
      const services = [mockService];
      const limitMock = jest.fn().mockResolvedValue(services);
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockServiceModel.find.mockReturnValue({ sort: sortMock });
      mockServiceModel.countDocuments.mockResolvedValue(1);

      await service.findAllServices({
        page: 1,
        limit: 10,
        serviceType: ServiceType.INSTALLATION,
      });

      expect(mockServiceModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          serviceType: ServiceType.INSTALLATION,
        }),
      );
    });
  });

  // ==================== BOOKING TESTS ====================

  describe('createBooking', () => {
    const createBookingDto = {
      serviceId: mockServiceId,
      siteDetails: {
        addressLine1: '123 Farm Road',
        city: 'Kampala',
        district: 'Kampala',
        farmSize: 5,
        farmSizeUnit: 'acres' as const,
      },
      preferredSchedule: {
        preferredDate: '2026-02-15',
        preferredTimeSlot: 'morning' as const,
      },
      contactName: 'John Farmer',
      contactPhone: '+256700000000',
    };

    it('should create a booking successfully', async () => {
      mockServiceModel.findById.mockResolvedValue(mockService);
      mockSavedBooking.save.mockResolvedValue(mockSavedBooking);
      mockServiceModel.findByIdAndUpdate.mockResolvedValue(mockService);
      mockUsersService.findById.mockResolvedValue({
        email: 'test@example.com',
        firstName: 'Test',
      });
      mockEmailService.sendMail.mockResolvedValue(true);

      const result = await service.createBooking(mockUserId, createBookingDto);

      expect(result).toBeDefined();
      expect(mockSavedBooking.save).toHaveBeenCalled();
    });

    it('should throw NotFoundException when service not found', async () => {
      mockServiceModel.findById.mockResolvedValue(null);

      await expect(
        service.createBooking(mockUserId, createBookingDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when service is inactive', async () => {
      mockServiceModel.findById.mockResolvedValue({
        ...mockService,
        isActive: false,
      });

      await expect(
        service.createBooking(mockUserId, createBookingDto),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('findUserBookings', () => {
    it('should return paginated user bookings', async () => {
      const bookings = [mockBooking];
      const execMock = jest.fn().mockResolvedValue(bookings);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      const populateMock = jest.fn().mockReturnValue({ sort: sortMock });

      mockBookingModel.find.mockReturnValue({ populate: populateMock });
      mockBookingModel.countDocuments.mockResolvedValue(1);

      const result = await service.findUserBookings(mockUserId, {
        page: 1,
        limit: 10,
      });

      expect(result.data).toEqual(bookings);
      expect(result.meta.total).toBe(1);
    });

    it('should filter by status', async () => {
      const bookings = [mockBooking];
      const execMock = jest.fn().mockResolvedValue(bookings);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      const populateMock = jest.fn().mockReturnValue({ sort: sortMock });

      mockBookingModel.find.mockReturnValue({ populate: populateMock });
      mockBookingModel.countDocuments.mockResolvedValue(1);

      await service.findUserBookings(mockUserId, {
        page: 1,
        limit: 10,
        status: BookingStatus.REQUESTED,
      });

      expect(mockBookingModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          status: BookingStatus.REQUESTED,
        }),
      );
    });

    it('should filter by date range', async () => {
      const bookings = [mockBooking];
      const execMock = jest.fn().mockResolvedValue(bookings);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      const populateMock = jest.fn().mockReturnValue({ sort: sortMock });

      mockBookingModel.find.mockReturnValue({ populate: populateMock });
      mockBookingModel.countDocuments.mockResolvedValue(1);

      await service.findUserBookings(mockUserId, {
        page: 1,
        limit: 10,
        fromDate: '2026-01-01',
        toDate: '2026-01-31',
      });

      expect(mockBookingModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          createdAt: expect.objectContaining({
            $gte: expect.any(Date),
            $lte: expect.any(Date),
          }),
        }),
      );
    });

    it('should filter by category', async () => {
      const bookings = [mockBooking];
      const execMock = jest.fn().mockResolvedValue(bookings);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      const populateMock = jest.fn().mockReturnValue({ sort: sortMock });

      mockBookingModel.find.mockReturnValue({ populate: populateMock });
      mockBookingModel.countDocuments.mockResolvedValue(1);

      // Mock the service.find for category lookup
      const selectMock = jest.fn().mockResolvedValue([{ _id: mockServiceId }]);
      mockServiceModel.find.mockReturnValue({ select: selectMock });

      await service.findUserBookings(mockUserId, {
        page: 1,
        limit: 10,
        category: ServiceCategory.IRRIGATION,
      });

      expect(mockServiceModel.find).toHaveBeenCalledWith({
        category: ServiceCategory.IRRIGATION,
      });
    });
  });

  describe('findUserBookingById', () => {
    it('should return booking when found', async () => {
      // Chain: findOne -> populate('service') -> populate('technicianAssignment...')
      const populateMock2 = jest.fn().mockResolvedValue(mockBooking);
      const populateMock1 = jest
        .fn()
        .mockReturnValue({ populate: populateMock2 });
      mockBookingModel.findOne.mockReturnValue({ populate: populateMock1 });

      const result = await service.findUserBookingById(
        mockUserId,
        mockBookingId,
      );

      expect(result).toEqual(mockBooking);
    });

    it('should throw NotFoundException when booking not found', async () => {
      const populateMock2 = jest.fn().mockResolvedValue(null);
      const populateMock1 = jest
        .fn()
        .mockReturnValue({ populate: populateMock2 });
      mockBookingModel.findOne.mockReturnValue({ populate: populateMock1 });

      await expect(
        service.findUserBookingById(mockUserId, mockBookingId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==================== QUOTE TESTS ====================

  describe('createQuote', () => {
    const quoteDto = {
      quotedAmount: 1500000,
      laborCost: 500000,
      materialsCost: 900000,
      transportCost: 100000,
      validUntil: '2026-02-01',
      includedItems: ['Pipes', 'Fittings'],
    };

    it('should create a quote successfully', async () => {
      const bookingToQuote = {
        ...mockBooking,
        status: BookingStatus.REQUESTED,
        statusHistory: [...mockBooking.statusHistory],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockBookingModel.findById.mockResolvedValue(bookingToQuote);
      mockUsersService.findById.mockResolvedValue({
        email: 'test@example.com',
        firstName: 'Test',
      });
      mockEmailService.sendMail.mockResolvedValue(true);

      await service.createQuote(mockBookingId, quoteDto, mockAdminId);

      expect(bookingToQuote.save).toHaveBeenCalled();
      expect(bookingToQuote.status).toBe(BookingStatus.QUOTED);
      expect(bookingToQuote.quote).toBeDefined();
    });

    it('should throw NotFoundException when booking not found', async () => {
      mockBookingModel.findById.mockResolvedValue(null);

      await expect(
        service.createQuote(mockBookingId, quoteDto, mockAdminId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when booking is not in REQUESTED status', async () => {
      mockBookingModel.findById.mockResolvedValue({
        ...mockBooking,
        status: BookingStatus.COMPLETED,
      });

      await expect(
        service.createQuote(mockBookingId, quoteDto, mockAdminId),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('respondToQuote', () => {
    it('should accept quote and update status to CONFIRMED', async () => {
      const bookingWithQuote = {
        ...mockBooking,
        status: BookingStatus.QUOTED,
        quote: {
          quotedAmount: 1500000,
          validUntil: new Date('2026-12-31'),
          quotedBy: new Types.ObjectId(mockAdminId),
          quotedAt: new Date(),
          laborCost: 500000,
          materialsCost: 900000,
          includedItems: [],
          excludedItems: [],
        },
        statusHistory: [...mockBooking.statusHistory],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockBookingModel.findOne.mockResolvedValue(bookingWithQuote);

      await service.respondToQuote(mockUserId, mockBookingId, { accept: true });

      expect(bookingWithQuote.status).toBe(BookingStatus.CONFIRMED);
      expect(bookingWithQuote.quoteAcceptedAt).toBeDefined();
    });

    it('should reject quote and cancel booking', async () => {
      const bookingWithQuote = {
        ...mockBooking,
        status: BookingStatus.QUOTED,
        quote: {
          quotedAmount: 1500000,
          validUntil: new Date('2026-12-31'),
          quotedBy: new Types.ObjectId(mockAdminId),
          quotedAt: new Date(),
          laborCost: 500000,
          materialsCost: 900000,
          includedItems: [],
          excludedItems: [],
        },
        statusHistory: [...mockBooking.statusHistory],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockBookingModel.findOne.mockResolvedValue(bookingWithQuote);

      await service.respondToQuote(mockUserId, mockBookingId, {
        accept: false,
        rejectionReason: 'Too expensive',
      });

      expect(bookingWithQuote.status).toBe(BookingStatus.CANCELLED);
      expect(bookingWithQuote.quoteRejectionReason).toBe('Too expensive');
    });

    it('should throw BadRequestException when quote has expired', async () => {
      const bookingWithExpiredQuote = {
        ...mockBooking,
        status: BookingStatus.QUOTED,
        quote: {
          quotedAmount: 1500000,
          validUntil: new Date('2020-01-01'), // Expired
          quotedBy: new Types.ObjectId(mockAdminId),
          quotedAt: new Date('2020-01-01'),
          laborCost: 500000,
          materialsCost: 900000,
          includedItems: [],
          excludedItems: [],
        },
      };

      mockBookingModel.findOne.mockResolvedValue(bookingWithExpiredQuote);

      await expect(
        service.respondToQuote(mockUserId, mockBookingId, { accept: true }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when booking not found', async () => {
      mockBookingModel.findOne.mockResolvedValue(null);

      await expect(
        service.respondToQuote(mockUserId, mockBookingId, { accept: true }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==================== CANCELLATION TESTS ====================

  describe('cancelBooking', () => {
    it('should allow user to cancel their own booking in REQUESTED status', async () => {
      const bookingToCancel = {
        ...mockBooking,
        status: BookingStatus.REQUESTED,
        user: new Types.ObjectId(mockUserId),
        statusHistory: [...mockBooking.statusHistory],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockBookingModel.findById.mockResolvedValue(bookingToCancel);

      await service.cancelBooking(
        mockBookingId,
        { reason: 'Changed my mind' },
        mockUserId,
        false,
      );

      expect(bookingToCancel.status).toBe(BookingStatus.CANCELLED);
      expect(bookingToCancel.cancelReason).toBe('Changed my mind');
    });

    it('should throw ForbiddenException when non-owner tries to cancel', async () => {
      const otherUserId = new Types.ObjectId().toString();
      const bookingToCancel = {
        ...mockBooking,
        status: BookingStatus.REQUESTED,
        user: new Types.ObjectId(mockUserId),
      };

      mockBookingModel.findById.mockResolvedValue(bookingToCancel);

      await expect(
        service.cancelBooking(
          mockBookingId,
          { reason: 'Test' },
          otherUserId,
          false,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should allow admin to cancel any booking', async () => {
      const bookingToCancel = {
        ...mockBooking,
        status: BookingStatus.SCHEDULED,
        user: new Types.ObjectId(mockUserId),
        statusHistory: [...mockBooking.statusHistory],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockBookingModel.findById.mockResolvedValue(bookingToCancel);

      await service.cancelBooking(
        mockBookingId,
        { reason: 'Admin cancellation' },
        mockAdminId,
        true, // isAdmin
      );

      expect(bookingToCancel.status).toBe(BookingStatus.CANCELLED);
    });

    it('should throw BadRequestException when user tries to cancel SCHEDULED booking', async () => {
      const bookingToCancel = {
        ...mockBooking,
        status: BookingStatus.SCHEDULED,
        user: new Types.ObjectId(mockUserId),
      };

      mockBookingModel.findById.mockResolvedValue(bookingToCancel);

      await expect(
        service.cancelBooking(
          mockBookingId,
          { reason: 'Test' },
          mockUserId,
          false,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when booking not found', async () => {
      mockBookingModel.findById.mockResolvedValue(null);

      await expect(
        service.cancelBooking(
          mockBookingId,
          { reason: 'Test' },
          mockUserId,
          false,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==================== INSTALLER OPERATIONS TESTS ====================

  describe('startBooking', () => {
    it('should start booking when installer is assigned', async () => {
      const bookingToStart = {
        ...mockBooking,
        status: BookingStatus.SCHEDULED,
        technicianAssignment: {
          technician: new Types.ObjectId(mockInstallerId),
          assignedAt: new Date(),
          assignedBy: new Types.ObjectId(mockAdminId),
        },
        statusHistory: [...mockBooking.statusHistory],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockBookingModel.findById.mockResolvedValue(bookingToStart);

      await service.startBooking(mockBookingId, mockInstallerId);

      expect(bookingToStart.status).toBe(BookingStatus.IN_PROGRESS);
      expect(bookingToStart.startedAt).toBeDefined();
    });

    it('should throw ForbiddenException when installer is not assigned', async () => {
      const bookingToStart = {
        ...mockBooking,
        status: BookingStatus.SCHEDULED,
        technicianAssignment: {
          technician: new Types.ObjectId(), // Different installer
          assignedAt: new Date(),
          assignedBy: new Types.ObjectId(mockAdminId),
        },
      };

      mockBookingModel.findById.mockResolvedValue(bookingToStart);

      await expect(
        service.startBooking(mockBookingId, mockInstallerId),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException when booking is not SCHEDULED', async () => {
      const bookingToStart = {
        ...mockBooking,
        status: BookingStatus.REQUESTED,
        technicianAssignment: {
          technician: new Types.ObjectId(mockInstallerId),
          assignedAt: new Date(),
          assignedBy: new Types.ObjectId(mockAdminId),
        },
      };

      mockBookingModel.findById.mockResolvedValue(bookingToStart);

      await expect(
        service.startBooking(mockBookingId, mockInstallerId),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('completeBooking', () => {
    it('should complete booking successfully', async () => {
      const bookingToComplete = {
        ...mockBooking,
        status: BookingStatus.IN_PROGRESS,
        technicianAssignment: {
          technician: new Types.ObjectId(mockInstallerId),
          assignedAt: new Date(),
          assignedBy: new Types.ObjectId(mockAdminId),
        },
        statusHistory: [...mockBooking.statusHistory],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockBookingModel.findById.mockResolvedValue(bookingToComplete);
      mockUsersService.findById.mockResolvedValue({
        email: 'test@example.com',
        firstName: 'Test',
      });
      mockEmailService.sendMail.mockResolvedValue(true);

      await service.completeBooking(
        mockBookingId,
        { completionNotes: 'Work completed successfully' },
        mockInstallerId,
      );

      expect(bookingToComplete.status).toBe(BookingStatus.COMPLETED);
      expect(bookingToComplete.completedAt).toBeDefined();
      expect(bookingToComplete.completionNotes).toBe(
        'Work completed successfully',
      );
    });

    it('should throw BadRequestException when booking is not IN_PROGRESS', async () => {
      const bookingToComplete = {
        ...mockBooking,
        status: BookingStatus.SCHEDULED,
        technicianAssignment: {
          technician: new Types.ObjectId(mockInstallerId),
          assignedAt: new Date(),
          assignedBy: new Types.ObjectId(mockAdminId),
        },
      };

      mockBookingModel.findById.mockResolvedValue(bookingToComplete);

      await expect(
        service.completeBooking(
          mockBookingId,
          { completionNotes: 'Done' },
          mockInstallerId,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ==================== ADMIN OPERATIONS TESTS ====================

  describe('assignTechnician', () => {
    it('should assign technician to booking', async () => {
      const bookingToAssign = {
        ...mockBooking,
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockBookingModel.findById.mockResolvedValue(bookingToAssign);
      mockUsersService.findById.mockResolvedValue({
        _id: mockInstallerId,
        firstName: 'John',
        lastName: 'Installer',
        email: 'installer@example.com',
        roles: [Role.INSTALLER],
      });
      mockEmailService.sendMail.mockResolvedValue(true);

      await service.assignTechnician(
        mockBookingId,
        { technicianId: mockInstallerId },
        mockAdminId,
      );

      expect(bookingToAssign.technicianAssignment).toBeDefined();
      expect(bookingToAssign.technicianAssignment.technician).toEqual(
        new Types.ObjectId(mockInstallerId),
      );
    });

    it('should throw BadRequestException when user is not an installer', async () => {
      mockBookingModel.findById.mockResolvedValue(mockBooking);
      mockUsersService.findById.mockResolvedValue({
        _id: mockUserId,
        firstName: 'Regular',
        lastName: 'User',
        roles: [Role.FARMER],
      });

      await expect(
        service.assignTechnician(
          mockBookingId,
          { technicianId: mockUserId },
          mockAdminId,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when booking not found', async () => {
      mockBookingModel.findById.mockResolvedValue(null);

      await expect(
        service.assignTechnician(
          mockBookingId,
          { technicianId: mockInstallerId },
          mockAdminId,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('scheduleBooking', () => {
    const scheduleDto = {
      scheduledDate: '2026-02-20',
      scheduledTimeSlot: 'morning' as const,
    };

    it('should schedule a confirmed booking', async () => {
      const bookingToSchedule = {
        ...mockBooking,
        status: BookingStatus.CONFIRMED,
        statusHistory: [...mockBooking.statusHistory],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockBookingModel.findById.mockResolvedValue(bookingToSchedule);

      await service.scheduleBooking(mockBookingId, scheduleDto, mockAdminId);

      expect(bookingToSchedule.status).toBe(BookingStatus.SCHEDULED);
      expect(bookingToSchedule.scheduledDate).toBeDefined();
    });

    it('should throw BadRequestException when booking is not CONFIRMED', async () => {
      mockBookingModel.findById.mockResolvedValue({
        ...mockBooking,
        status: BookingStatus.REQUESTED,
      });

      await expect(
        service.scheduleBooking(mockBookingId, scheduleDto, mockAdminId),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('updateBookingStatus', () => {
    it('should update status with valid transition', async () => {
      const bookingToUpdate = {
        ...mockBooking,
        status: BookingStatus.REQUESTED,
        statusHistory: [...mockBooking.statusHistory],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockBookingModel.findById.mockResolvedValue(bookingToUpdate);
      mockUsersService.findById.mockResolvedValue({
        email: 'test@example.com',
        firstName: 'Test',
      });
      mockEmailService.sendMail.mockResolvedValue(true);

      await service.updateBookingStatus(
        mockBookingId,
        { status: BookingStatus.QUOTED, note: 'Quote provided' },
        mockAdminId,
      );

      expect(bookingToUpdate.status).toBe(BookingStatus.QUOTED);
    });

    it('should throw BadRequestException for invalid status transition', async () => {
      const bookingToUpdate = {
        ...mockBooking,
        status: BookingStatus.COMPLETED,
      };

      mockBookingModel.findById.mockResolvedValue(bookingToUpdate);

      await expect(
        service.updateBookingStatus(
          mockBookingId,
          { status: BookingStatus.REQUESTED },
          mockAdminId,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('updatePaymentStatus', () => {
    it('should update payment status', async () => {
      const bookingToUpdate = {
        ...mockBooking,
        payment: undefined,
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockBookingModel.findById.mockResolvedValue(bookingToUpdate);

      await service.updatePaymentStatus(mockBookingId, {
        status: PaymentStatus.SUCCESS,
        method: PaymentMethod.MPESA,
        transactionId: 'TXN123',
      });

      expect(bookingToUpdate.payment).toBeDefined();
      expect(bookingToUpdate.payment.status).toBe(PaymentStatus.SUCCESS);
    });

    it('should throw NotFoundException when booking not found', async () => {
      mockBookingModel.findById.mockResolvedValue(null);

      await expect(
        service.updatePaymentStatus(mockBookingId, {
          status: PaymentStatus.SUCCESS,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should update existing payment with deposit amount', async () => {
      const bookingWithPayment = {
        ...mockBooking,
        payment: {
          status: PaymentStatus.PENDING,
          method: PaymentMethod.MPESA,
          totalPaid: 0,
        },
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockBookingModel.findById.mockResolvedValue(bookingWithPayment);

      await service.updatePaymentStatus(mockBookingId, {
        status: PaymentStatus.PARTIAL,
        depositAmount: 500000,
      });

      expect(bookingWithPayment.payment.depositAmount).toBe(500000);
      expect(bookingWithPayment.payment.totalPaid).toBe(500000);
    });

    it('should update payment with final amount', async () => {
      const bookingWithPartialPayment = {
        ...mockBooking,
        payment: {
          status: PaymentStatus.PARTIAL,
          method: PaymentMethod.MPESA,
          depositAmount: 500000,
          totalPaid: 500000,
        },
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockBookingModel.findById.mockResolvedValue(bookingWithPartialPayment);

      await service.updatePaymentStatus(mockBookingId, {
        status: PaymentStatus.SUCCESS,
        finalAmount: 1000000,
      });

      expect(bookingWithPartialPayment.payment.finalAmount).toBe(1000000);
      expect(bookingWithPartialPayment.payment.totalPaid).toBe(1500000);
    });
  });

  describe('scheduleBooking - additional cases', () => {
    it('should reschedule an in-progress booking', async () => {
      const inProgressBooking = {
        ...mockBooking,
        status: BookingStatus.IN_PROGRESS,
        scheduledDate: new Date('2026-02-15'),
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockBookingModel.findById.mockResolvedValue(inProgressBooking);

      await service.scheduleBooking(
        mockBookingId,
        {
          scheduledDate: '2026-02-25',
          scheduledTimeSlot: 'afternoon',
          estimatedCompletionDate: '2026-02-26',
        },
        mockAdminId,
      );

      // Status should remain IN_PROGRESS when rescheduling
      expect(inProgressBooking.status).toBe(BookingStatus.IN_PROGRESS);
      expect(inProgressBooking.scheduledDate).toEqual(new Date('2026-02-25'));
      expect(inProgressBooking.estimatedCompletionDate).toEqual(
        new Date('2026-02-26'),
      );
    });

    it('should throw NotFoundException when booking not found', async () => {
      mockBookingModel.findById.mockResolvedValue(null);

      await expect(
        service.scheduleBooking(
          mockBookingId,
          { scheduledDate: '2026-02-20', scheduledTimeSlot: 'morning' },
          mockAdminId,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==================== RATING TESTS ====================

  describe('rateService', () => {
    it('should rate a completed booking', async () => {
      const bookingToRate = {
        ...mockBooking,
        status: BookingStatus.COMPLETED,
        rating: undefined,
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockBookingModel.findOne.mockResolvedValue(bookingToRate);

      await service.rateService(mockUserId, mockBookingId, {
        rating: 5,
        feedback: 'Excellent service!',
      });

      expect(bookingToRate.rating).toBe(5);
      expect(bookingToRate.feedback).toBe('Excellent service!');
    });

    it('should throw BadRequestException when booking is not completed', async () => {
      mockBookingModel.findOne.mockResolvedValue({
        ...mockBooking,
        status: BookingStatus.IN_PROGRESS,
      });

      await expect(
        service.rateService(mockUserId, mockBookingId, { rating: 5 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when booking is already rated', async () => {
      mockBookingModel.findOne.mockResolvedValue({
        ...mockBooking,
        status: BookingStatus.COMPLETED,
        rating: 4,
      });

      await expect(
        service.rateService(mockUserId, mockBookingId, { rating: 5 }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('findAllBookings', () => {
    it('should return paginated bookings for admin', async () => {
      const bookings = [mockBooking];
      const execMock = jest.fn().mockResolvedValue(bookings);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      const populateMock3 = jest.fn().mockReturnValue({ sort: sortMock });
      const populateMock2 = jest
        .fn()
        .mockReturnValue({ populate: populateMock3 });
      const populateMock1 = jest
        .fn()
        .mockReturnValue({ populate: populateMock2 });

      mockBookingModel.find.mockReturnValue({ populate: populateMock1 });
      mockBookingModel.countDocuments.mockResolvedValue(1);

      const result = await service.findAllBookings({ page: 1, limit: 10 });

      expect(result.data).toEqual(bookings);
      expect(result.meta.total).toBe(1);
    });

    it('should filter by status and payment status', async () => {
      const bookings = [mockBooking];
      const execMock = jest.fn().mockResolvedValue(bookings);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      const populateMock3 = jest.fn().mockReturnValue({ sort: sortMock });
      const populateMock2 = jest
        .fn()
        .mockReturnValue({ populate: populateMock3 });
      const populateMock1 = jest
        .fn()
        .mockReturnValue({ populate: populateMock2 });

      mockBookingModel.find.mockReturnValue({ populate: populateMock1 });
      mockBookingModel.countDocuments.mockResolvedValue(1);

      await service.findAllBookings({
        page: 1,
        limit: 10,
        status: BookingStatus.REQUESTED,
        paymentStatus: PaymentStatus.PENDING,
      });

      expect(mockBookingModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          status: BookingStatus.REQUESTED,
          'payment.status': PaymentStatus.PENDING,
        }),
      );
    });

    it('should filter by userId, technicianId, serviceId, and district', async () => {
      const bookings = [mockBooking];
      const execMock = jest.fn().mockResolvedValue(bookings);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      const populateMock3 = jest.fn().mockReturnValue({ sort: sortMock });
      const populateMock2 = jest
        .fn()
        .mockReturnValue({ populate: populateMock3 });
      const populateMock1 = jest
        .fn()
        .mockReturnValue({ populate: populateMock2 });

      mockBookingModel.find.mockReturnValue({ populate: populateMock1 });
      mockBookingModel.countDocuments.mockResolvedValue(1);

      await service.findAllBookings({
        page: 1,
        limit: 10,
        userId: mockUserId,
        technicianId: mockInstallerId,
        serviceId: mockServiceId,
        district: 'Kampala',
      });

      expect(mockBookingModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          user: new Types.ObjectId(mockUserId),
          'technicianAssignment.technician': new Types.ObjectId(
            mockInstallerId,
          ),
          service: new Types.ObjectId(mockServiceId),
          'siteDetails.district': 'Kampala',
        }),
      );
    });

    it('should filter by date range and category', async () => {
      const bookings = [mockBooking];
      const execMock = jest.fn().mockResolvedValue(bookings);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      const populateMock3 = jest.fn().mockReturnValue({ sort: sortMock });
      const populateMock2 = jest
        .fn()
        .mockReturnValue({ populate: populateMock3 });
      const populateMock1 = jest
        .fn()
        .mockReturnValue({ populate: populateMock2 });

      mockBookingModel.find.mockReturnValue({ populate: populateMock1 });
      mockBookingModel.countDocuments.mockResolvedValue(1);

      const selectMock = jest.fn().mockResolvedValue([{ _id: mockServiceId }]);
      mockServiceModel.find.mockReturnValue({ select: selectMock });

      await service.findAllBookings({
        page: 1,
        limit: 10,
        fromDate: '2026-01-01',
        toDate: '2026-01-31',
        category: ServiceCategory.BIOGAS,
      });

      expect(mockBookingModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          createdAt: expect.objectContaining({
            $gte: expect.any(Date),
            $lte: expect.any(Date),
          }),
        }),
      );
    });
  });

  describe('findBookingById', () => {
    it('should return booking with all populated fields', async () => {
      const populateMock4 = jest.fn().mockResolvedValue(mockBooking);
      const populateMock3 = jest
        .fn()
        .mockReturnValue({ populate: populateMock4 });
      const populateMock2 = jest
        .fn()
        .mockReturnValue({ populate: populateMock3 });
      const populateMock1 = jest
        .fn()
        .mockReturnValue({ populate: populateMock2 });
      mockBookingModel.findById.mockReturnValue({ populate: populateMock1 });

      const result = await service.findBookingById(mockBookingId);

      expect(result).toEqual(mockBooking);
    });

    it('should throw NotFoundException when booking not found', async () => {
      const populateMock4 = jest.fn().mockResolvedValue(null);
      const populateMock3 = jest
        .fn()
        .mockReturnValue({ populate: populateMock4 });
      const populateMock2 = jest
        .fn()
        .mockReturnValue({ populate: populateMock3 });
      const populateMock1 = jest
        .fn()
        .mockReturnValue({ populate: populateMock2 });
      mockBookingModel.findById.mockReturnValue({ populate: populateMock1 });

      await expect(service.findBookingById(mockBookingId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findBookingByNumber', () => {
    it('should return booking by booking number', async () => {
      const populateMock3 = jest.fn().mockResolvedValue(mockBooking);
      const populateMock2 = jest
        .fn()
        .mockReturnValue({ populate: populateMock3 });
      const populateMock1 = jest
        .fn()
        .mockReturnValue({ populate: populateMock2 });
      mockBookingModel.findOne.mockReturnValue({ populate: populateMock1 });

      const result = await service.findBookingByNumber('SB250126001');

      expect(result).toEqual(mockBooking);
    });

    it('should throw NotFoundException when booking number not found', async () => {
      const populateMock3 = jest.fn().mockResolvedValue(null);
      const populateMock2 = jest
        .fn()
        .mockReturnValue({ populate: populateMock3 });
      const populateMock1 = jest
        .fn()
        .mockReturnValue({ populate: populateMock2 });
      mockBookingModel.findOne.mockReturnValue({ populate: populateMock1 });

      await expect(service.findBookingByNumber('INVALID')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findInstallerAssignments', () => {
    it('should return assigned bookings for installer', async () => {
      const bookings = [mockBooking];
      const execMock = jest.fn().mockResolvedValue(bookings);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      const populateMock2 = jest.fn().mockReturnValue({ sort: sortMock });
      const populateMock1 = jest
        .fn()
        .mockReturnValue({ populate: populateMock2 });

      mockBookingModel.find.mockReturnValue({ populate: populateMock1 });
      mockBookingModel.countDocuments.mockResolvedValue(1);

      const result = await service.findInstallerAssignments(mockInstallerId, {
        page: 1,
        limit: 10,
      });

      expect(result.data).toEqual(bookings);
      expect(result.meta.total).toBe(1);
    });

    it('should filter by status and date range', async () => {
      const bookings = [mockBooking];
      const execMock = jest.fn().mockResolvedValue(bookings);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      const populateMock2 = jest.fn().mockReturnValue({ sort: sortMock });
      const populateMock1 = jest
        .fn()
        .mockReturnValue({ populate: populateMock2 });

      mockBookingModel.find.mockReturnValue({ populate: populateMock1 });
      mockBookingModel.countDocuments.mockResolvedValue(1);

      await service.findInstallerAssignments(mockInstallerId, {
        page: 1,
        limit: 10,
        status: BookingStatus.SCHEDULED,
        fromDate: '2026-02-01',
        toDate: '2026-02-28',
      });

      expect(mockBookingModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          'technicianAssignment.technician': new Types.ObjectId(
            mockInstallerId,
          ),
          status: BookingStatus.SCHEDULED,
          scheduledDate: expect.objectContaining({
            $gte: expect.any(Date),
            $lte: expect.any(Date),
          }),
        }),
      );
    });
  });

  describe('addInstallerNotes', () => {
    it('should add installer notes to booking', async () => {
      const bookingToUpdate = {
        ...mockBooking,
        technicianAssignment: {
          technician: new Types.ObjectId(mockInstallerId),
          assignedAt: new Date(),
          assignedBy: new Types.ObjectId(mockAdminId),
        },
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockBookingModel.findById.mockResolvedValue(bookingToUpdate);

      await service.addInstallerNotes(
        mockBookingId,
        { installerNotes: 'Need extra equipment' },
        mockInstallerId,
      );

      expect(bookingToUpdate.installerNotes).toBe('Need extra equipment');
    });

    it('should throw NotFoundException when booking not found', async () => {
      mockBookingModel.findById.mockResolvedValue(null);

      await expect(
        service.addInstallerNotes(
          mockBookingId,
          { installerNotes: 'Test' },
          mockInstallerId,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('addAdminNotes', () => {
    it('should add admin notes to booking', async () => {
      mockBookingModel.findByIdAndUpdate.mockResolvedValue({
        ...mockBooking,
        adminNotes: 'Priority customer',
      });

      const result = await service.addAdminNotes(mockBookingId, {
        adminNotes: 'Priority customer',
      });

      expect(result.adminNotes).toBe('Priority customer');
    });

    it('should throw NotFoundException when booking not found', async () => {
      mockBookingModel.findByIdAndUpdate.mockResolvedValue(null);

      await expect(
        service.addAdminNotes(mockBookingId, { adminNotes: 'Test' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==================== STATISTICS TESTS ====================

  describe('getBookingStats', () => {
    it('should return booking statistics', async () => {
      mockBookingModel.countDocuments
        .mockResolvedValueOnce(50) // total
        .mockResolvedValueOnce(10); // recent
      mockBookingModel.aggregate
        .mockResolvedValueOnce([
          { _id: BookingStatus.REQUESTED, count: 10 },
          { _id: BookingStatus.COMPLETED, count: 30 },
          { _id: BookingStatus.IN_PROGRESS, count: 5 },
        ])
        .mockResolvedValueOnce([
          { _id: ServiceCategory.IRRIGATION, count: 35 },
          { _id: ServiceCategory.BIOGAS, count: 15 },
        ]);

      const result = await service.getBookingStats();

      expect(result.total).toBe(50);
      expect(result.byStatus[BookingStatus.REQUESTED]).toBe(10);
      expect(result.byStatus[BookingStatus.COMPLETED]).toBe(30);
      expect(result.byCategory).toHaveLength(2);
    });
  });

  // ==================== STATUS TRANSITION TESTS ====================

  describe('validateStatusTransition', () => {
    const validTransitions = [
      { from: BookingStatus.REQUESTED, to: BookingStatus.QUOTED, valid: true },
      {
        from: BookingStatus.REQUESTED,
        to: BookingStatus.CANCELLED,
        valid: true,
      },
      {
        from: BookingStatus.REQUESTED,
        to: BookingStatus.COMPLETED,
        valid: false,
      },
      { from: BookingStatus.QUOTED, to: BookingStatus.CONFIRMED, valid: true },
      { from: BookingStatus.QUOTED, to: BookingStatus.CANCELLED, valid: true },
      { from: BookingStatus.QUOTED, to: BookingStatus.SCHEDULED, valid: false },
      {
        from: BookingStatus.CONFIRMED,
        to: BookingStatus.SCHEDULED,
        valid: true,
      },
      {
        from: BookingStatus.CONFIRMED,
        to: BookingStatus.CANCELLED,
        valid: true,
      },
      {
        from: BookingStatus.SCHEDULED,
        to: BookingStatus.IN_PROGRESS,
        valid: true,
      },
      {
        from: BookingStatus.SCHEDULED,
        to: BookingStatus.CANCELLED,
        valid: true,
      },
      {
        from: BookingStatus.IN_PROGRESS,
        to: BookingStatus.COMPLETED,
        valid: true,
      },
      {
        from: BookingStatus.IN_PROGRESS,
        to: BookingStatus.SCHEDULED,
        valid: true,
      },
      {
        from: BookingStatus.IN_PROGRESS,
        to: BookingStatus.CANCELLED,
        valid: false,
      },
      {
        from: BookingStatus.COMPLETED,
        to: BookingStatus.CANCELLED,
        valid: false,
      },
      {
        from: BookingStatus.CANCELLED,
        to: BookingStatus.REQUESTED,
        valid: false,
      },
    ];

    validTransitions.forEach(({ from, to, valid }) => {
      it(`should ${valid ? 'allow' : 'reject'} transition from ${from} to ${to}`, async () => {
        const bookingToUpdate = {
          ...mockBooking,
          status: from,
          statusHistory: [...mockBooking.statusHistory],
          save: jest.fn().mockImplementation(function () {
            return Promise.resolve(this);
          }),
        };

        mockBookingModel.findById.mockResolvedValue(bookingToUpdate);
        mockUsersService.findById.mockResolvedValue({
          email: 'test@example.com',
          firstName: 'Test',
        });
        mockEmailService.sendMail.mockResolvedValue(true);

        if (valid) {
          await expect(
            service.updateBookingStatus(
              mockBookingId,
              { status: to },
              mockAdminId,
            ),
          ).resolves.toBeDefined();
        } else {
          await expect(
            service.updateBookingStatus(
              mockBookingId,
              { status: to },
              mockAdminId,
            ),
          ).rejects.toThrow(BadRequestException);
        }
      });
    });
  });
});
