/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { ServicesController } from './services.controller';
import { ServicesAdminController } from './services-admin.controller';
import { ServicesInstallerController } from './services-installer.controller';
import { ServicesService } from './services.service';
import {
  BookingStatus,
  ServiceType,
  ServiceCategory,
  PaymentStatus,
  PaymentMethod,
} from '../common/enums';

describe('ServicesController', () => {
  let controller: ServicesController;
  let servicesService: ServicesService;

  const mockUserId = new Types.ObjectId().toString();
  const mockServiceId = new Types.ObjectId().toString();
  const mockBookingId = new Types.ObjectId().toString();

  const mockService = {
    _id: mockServiceId,
    name: 'Drip Irrigation Installation',
    code: 'DIP-001',
    serviceType: ServiceType.INSTALLATION,
    category: ServiceCategory.IRRIGATION,
    isActive: true,
  };

  const mockBooking = {
    _id: mockBookingId,
    bookingNumber: 'SB250126001',
    serviceName: 'Drip Irrigation Installation',
    status: BookingStatus.REQUESTED,
  };

  const mockServicesService = {
    findActiveServices: jest.fn(),
    findServiceById: jest.fn(),
    createBooking: jest.fn(),
    findUserBookings: jest.fn(),
    findUserBookingById: jest.fn(),
    respondToQuote: jest.fn(),
    cancelBooking: jest.fn(),
    rateService: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ServicesController],
      providers: [
        {
          provide: ServicesService,
          useValue: mockServicesService,
        },
      ],
    }).compile();

    controller = module.get<ServicesController>(ServicesController);
    servicesService = module.get<ServicesService>(ServicesService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findActiveServices', () => {
    it('should return active services', async () => {
      const result = {
        data: [mockService],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      };
      mockServicesService.findActiveServices.mockResolvedValue(result);

      expect(await controller.findActiveServices({ page: 1, limit: 20 })).toBe(
        result,
      );
      expect(servicesService.findActiveServices).toHaveBeenCalled();
    });
  });

  describe('findServiceById', () => {
    it('should return a service by id', async () => {
      mockServicesService.findServiceById.mockResolvedValue(mockService);

      expect(await controller.findServiceById(mockServiceId)).toBe(mockService);
      expect(servicesService.findServiceById).toHaveBeenCalledWith(
        mockServiceId,
      );
    });
  });

  describe('createBooking', () => {
    it('should create a booking', async () => {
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
        contactName: 'John',
        contactPhone: '+256700000000',
      };

      mockServicesService.createBooking.mockResolvedValue(mockBooking);

      expect(await controller.createBooking(createBookingDto, mockUserId)).toBe(
        mockBooking,
      );
      expect(servicesService.createBooking).toHaveBeenCalledWith(
        mockUserId,
        createBookingDto,
      );
    });
  });

  describe('findUserBookings', () => {
    it('should return user bookings', async () => {
      const result = {
        data: [mockBooking],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      };
      mockServicesService.findUserBookings.mockResolvedValue(result);

      expect(
        await controller.findUserBookings({ page: 1, limit: 20 }, mockUserId),
      ).toBe(result);
      expect(servicesService.findUserBookings).toHaveBeenCalledWith(
        mockUserId,
        {
          page: 1,
          limit: 20,
        },
      );
    });
  });

  describe('findUserBookingById', () => {
    it('should return a specific user booking', async () => {
      mockServicesService.findUserBookingById.mockResolvedValue(mockBooking);

      expect(
        await controller.findUserBookingById(mockBookingId, mockUserId),
      ).toBe(mockBooking);
      expect(servicesService.findUserBookingById).toHaveBeenCalledWith(
        mockUserId,
        mockBookingId,
      );
    });
  });

  describe('respondToQuote', () => {
    it('should accept a quote', async () => {
      const quoteResponseDto = { accept: true };
      mockServicesService.respondToQuote.mockResolvedValue({
        ...mockBooking,
        status: BookingStatus.CONFIRMED,
      });

      const result = await controller.respondToQuote(
        mockBookingId,
        quoteResponseDto,
        mockUserId,
      );

      expect(result.status).toBe(BookingStatus.CONFIRMED);
      expect(servicesService.respondToQuote).toHaveBeenCalledWith(
        mockUserId,
        mockBookingId,
        quoteResponseDto,
      );
    });
  });

  describe('cancelBooking', () => {
    it('should cancel a booking', async () => {
      const cancelDto = { reason: 'Changed mind' };
      mockServicesService.cancelBooking.mockResolvedValue({
        ...mockBooking,
        status: BookingStatus.CANCELLED,
      });

      const result = await controller.cancelBooking(
        mockBookingId,
        cancelDto,
        mockUserId,
      );

      expect(result.status).toBe(BookingStatus.CANCELLED);
      expect(servicesService.cancelBooking).toHaveBeenCalledWith(
        mockBookingId,
        cancelDto,
        mockUserId,
        false,
      );
    });
  });

  describe('rateService', () => {
    it('should rate a completed service', async () => {
      const rateDto = { rating: 5, feedback: 'Excellent!' };
      mockServicesService.rateService.mockResolvedValue({
        ...mockBooking,
        rating: 5,
        feedback: 'Excellent!',
      });

      const result = await controller.rateService(
        mockBookingId,
        rateDto,
        mockUserId,
      );

      expect(result.rating).toBe(5);
      expect(servicesService.rateService).toHaveBeenCalledWith(
        mockUserId,
        mockBookingId,
        rateDto,
      );
    });
  });
});

describe('ServicesAdminController', () => {
  let controller: ServicesAdminController;
  let servicesService: ServicesService;

  const mockAdminId = new Types.ObjectId().toString();
  const mockServiceId = new Types.ObjectId().toString();
  const mockBookingId = new Types.ObjectId().toString();
  const mockInstallerId = new Types.ObjectId().toString();

  const mockService = {
    _id: mockServiceId,
    name: 'Drip Irrigation Installation',
    code: 'DIP-001',
    serviceType: ServiceType.INSTALLATION,
    category: ServiceCategory.IRRIGATION,
    isActive: true,
  };

  const mockBooking = {
    _id: mockBookingId,
    bookingNumber: 'SB250126001',
    serviceName: 'Drip Irrigation Installation',
    status: BookingStatus.REQUESTED,
  };

  const mockServicesService = {
    createService: jest.fn(),
    findAllServices: jest.fn(),
    findServiceById: jest.fn(),
    updateService: jest.fn(),
    deleteService: jest.fn(),
    findAllBookings: jest.fn(),
    getBookingStats: jest.fn(),
    findBookingById: jest.fn(),
    findBookingByNumber: jest.fn(),
    createQuote: jest.fn(),
    updateBookingStatus: jest.fn(),
    scheduleBooking: jest.fn(),
    assignTechnician: jest.fn(),
    updatePaymentStatus: jest.fn(),
    cancelBooking: jest.fn(),
    addAdminNotes: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ServicesAdminController],
      providers: [
        {
          provide: ServicesService,
          useValue: mockServicesService,
        },
      ],
    }).compile();

    controller = module.get<ServicesAdminController>(ServicesAdminController);
    servicesService = module.get<ServicesService>(ServicesService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createService', () => {
    it('should create a service', async () => {
      const createServiceDto = {
        name: 'Drip Irrigation Installation',
        code: 'DIP-001',
        serviceType: ServiceType.INSTALLATION,
        category: ServiceCategory.IRRIGATION,
      };

      mockServicesService.createService.mockResolvedValue(mockService);

      expect(
        await controller.createService(createServiceDto, mockAdminId),
      ).toBe(mockService);
      expect(servicesService.createService).toHaveBeenCalledWith(
        createServiceDto,
        mockAdminId,
      );
    });
  });

  describe('findAllServices', () => {
    it('should return all services including inactive', async () => {
      const result = {
        data: [mockService],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      };
      mockServicesService.findAllServices.mockResolvedValue(result);

      expect(await controller.findAllServices({ page: 1, limit: 20 })).toBe(
        result,
      );
    });
  });

  describe('updateService', () => {
    it('should update a service', async () => {
      const updateServiceDto = { name: 'Updated Name' };
      mockServicesService.updateService.mockResolvedValue({
        ...mockService,
        ...updateServiceDto,
      });

      const result = await controller.updateService(
        mockServiceId,
        updateServiceDto,
        mockAdminId,
      );

      expect(result.name).toBe('Updated Name');
    });
  });

  describe('deleteService', () => {
    it('should deactivate a service', async () => {
      mockServicesService.deleteService.mockResolvedValue(undefined);

      const result = await controller.deleteService(mockServiceId);

      expect(result.message).toBe('Service deactivated successfully');
    });
  });

  describe('findAllBookings', () => {
    it('should return all bookings', async () => {
      const result = {
        data: [mockBooking],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      };
      mockServicesService.findAllBookings.mockResolvedValue(result);

      expect(await controller.findAllBookings({ page: 1, limit: 20 })).toBe(
        result,
      );
    });
  });

  describe('getBookingStats', () => {
    it('should return booking statistics', async () => {
      const stats = {
        total: 100,
        byStatus: { requested: 20, completed: 50 },
        byCategory: [{ category: 'irrigation', count: 70 }],
        recentBookings: 15,
      };
      mockServicesService.getBookingStats.mockResolvedValue(stats);

      expect(await controller.getBookingStats()).toBe(stats);
    });
  });

  describe('createQuote', () => {
    it('should create a quote for booking', async () => {
      const quoteDto = {
        quotedAmount: 1500000,
        laborCost: 500000,
        materialsCost: 900000,
        validUntil: '2026-02-01',
      };
      mockServicesService.createQuote.mockResolvedValue({
        ...mockBooking,
        status: BookingStatus.QUOTED,
        quote: quoteDto,
      });

      const result = await controller.createQuote(
        mockBookingId,
        quoteDto,
        mockAdminId,
      );

      expect(result.status).toBe(BookingStatus.QUOTED);
    });
  });

  describe('updateBookingStatus', () => {
    it('should update booking status', async () => {
      const statusDto = { status: BookingStatus.QUOTED, note: 'Quote sent' };
      mockServicesService.updateBookingStatus.mockResolvedValue({
        ...mockBooking,
        status: BookingStatus.QUOTED,
      });

      const result = await controller.updateBookingStatus(
        mockBookingId,
        statusDto,
        mockAdminId,
      );

      expect(result.status).toBe(BookingStatus.QUOTED);
    });
  });

  describe('scheduleBooking', () => {
    it('should schedule a booking', async () => {
      const scheduleDto = {
        scheduledDate: '2026-02-20',
        scheduledTimeSlot: 'morning' as const,
      };
      mockServicesService.scheduleBooking.mockResolvedValue({
        ...mockBooking,
        status: BookingStatus.SCHEDULED,
        scheduledDate: new Date('2026-02-20'),
      });

      const result = await controller.scheduleBooking(
        mockBookingId,
        scheduleDto,
        mockAdminId,
      );

      expect(result.status).toBe(BookingStatus.SCHEDULED);
    });
  });

  describe('assignTechnician', () => {
    it('should assign technician to booking', async () => {
      const assignDto = { technicianId: mockInstallerId };
      mockServicesService.assignTechnician.mockResolvedValue({
        ...mockBooking,
        technicianAssignment: {
          technician: mockInstallerId,
          assignedAt: new Date(),
        },
      });

      const result = await controller.assignTechnician(
        mockBookingId,
        assignDto,
        mockAdminId,
      );

      expect(result.technicianAssignment).toBeDefined();
    });
  });

  describe('updatePaymentStatus', () => {
    it('should update payment status', async () => {
      const paymentDto = {
        status: PaymentStatus.SUCCESS,
        method: PaymentMethod.MPESA,
        transactionId: 'TXN123',
      };
      mockServicesService.updatePaymentStatus.mockResolvedValue({
        ...mockBooking,
        payment: paymentDto,
      });

      const result = await controller.updatePaymentStatus(
        mockBookingId,
        paymentDto,
      );

      expect(result.payment.status).toBe(PaymentStatus.SUCCESS);
    });
  });

  describe('cancelBooking (admin)', () => {
    it('should cancel a booking as admin', async () => {
      const cancelDto = { reason: 'Admin cancellation' };
      mockServicesService.cancelBooking.mockResolvedValue({
        ...mockBooking,
        status: BookingStatus.CANCELLED,
      });

      const result = await controller.cancelBooking(
        mockBookingId,
        cancelDto,
        mockAdminId,
      );

      expect(result.status).toBe(BookingStatus.CANCELLED);
      expect(servicesService.cancelBooking).toHaveBeenCalledWith(
        mockBookingId,
        cancelDto,
        mockAdminId,
        true,
      );
    });
  });

  describe('addAdminNotes', () => {
    it('should add admin notes to booking', async () => {
      const notesDto = { adminNotes: 'Customer VIP' };
      mockServicesService.addAdminNotes.mockResolvedValue({
        ...mockBooking,
        adminNotes: 'Customer VIP',
      });

      const result = await controller.addAdminNotes(mockBookingId, notesDto);

      expect(result.adminNotes).toBe('Customer VIP');
    });
  });
});

describe('ServicesInstallerController', () => {
  let controller: ServicesInstallerController;
  let servicesService: ServicesService;

  const mockInstallerId = new Types.ObjectId().toString();
  const mockBookingId = new Types.ObjectId().toString();

  const mockBooking = {
    _id: mockBookingId,
    bookingNumber: 'SB250126001',
    serviceName: 'Drip Irrigation Installation',
    status: BookingStatus.SCHEDULED,
  };

  const mockServicesService = {
    findInstallerAssignments: jest.fn(),
    findBookingById: jest.fn(),
    startBooking: jest.fn(),
    completeBooking: jest.fn(),
    addInstallerNotes: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ServicesInstallerController],
      providers: [
        {
          provide: ServicesService,
          useValue: mockServicesService,
        },
      ],
    }).compile();

    controller = module.get<ServicesInstallerController>(
      ServicesInstallerController,
    );
    servicesService = module.get<ServicesService>(ServicesService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAssignedBookings', () => {
    it('should return assigned bookings for installer', async () => {
      const result = {
        data: [mockBooking],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      };
      mockServicesService.findInstallerAssignments.mockResolvedValue(result);

      expect(
        await controller.findAssignedBookings(
          { page: 1, limit: 20 },
          mockInstallerId,
        ),
      ).toBe(result);
      expect(servicesService.findInstallerAssignments).toHaveBeenCalledWith(
        mockInstallerId,
        { page: 1, limit: 20 },
      );
    });
  });

  describe('findBookingById', () => {
    it('should return booking when installer is assigned', async () => {
      const bookingWithAssignment = {
        ...mockBooking,
        technicianAssignment: {
          technician: new Types.ObjectId(mockInstallerId),
        },
      };
      mockServicesService.findBookingById.mockResolvedValue(
        bookingWithAssignment,
      );

      const result = await controller.findBookingById(
        mockBookingId,
        mockInstallerId,
      );

      expect(result).toBe(bookingWithAssignment);
    });

    it('should return error when installer is not assigned', async () => {
      const bookingWithDifferentAssignment = {
        ...mockBooking,
        technicianAssignment: {
          technician: new Types.ObjectId(),
        },
      };
      mockServicesService.findBookingById.mockResolvedValue(
        bookingWithDifferentAssignment,
      );

      const result = await controller.findBookingById(
        mockBookingId,
        mockInstallerId,
      );

      expect(result).toEqual({ error: 'You are not assigned to this booking' });
    });
  });

  describe('startBooking', () => {
    it('should start a booking', async () => {
      mockServicesService.startBooking.mockResolvedValue({
        ...mockBooking,
        status: BookingStatus.IN_PROGRESS,
        startedAt: new Date(),
      });

      const result = await controller.startBooking(
        mockBookingId,
        mockInstallerId,
      );

      expect(result.status).toBe(BookingStatus.IN_PROGRESS);
      expect(servicesService.startBooking).toHaveBeenCalledWith(
        mockBookingId,
        mockInstallerId,
      );
    });
  });

  describe('completeBooking', () => {
    it('should complete a booking', async () => {
      const completeDto = { completionNotes: 'Work completed' };
      mockServicesService.completeBooking.mockResolvedValue({
        ...mockBooking,
        status: BookingStatus.COMPLETED,
        completedAt: new Date(),
        completionNotes: 'Work completed',
      });

      const result = await controller.completeBooking(
        mockBookingId,
        completeDto,
        mockInstallerId,
      );

      expect(result.status).toBe(BookingStatus.COMPLETED);
      expect(servicesService.completeBooking).toHaveBeenCalledWith(
        mockBookingId,
        completeDto,
        mockInstallerId,
      );
    });
  });

  describe('addInstallerNotes', () => {
    it('should add installer notes', async () => {
      const notesDto = { installerNotes: 'Site requires ladder' };
      mockServicesService.addInstallerNotes.mockResolvedValue({
        ...mockBooking,
        installerNotes: 'Site requires ladder',
      });

      const result = await controller.addInstallerNotes(
        mockBookingId,
        notesDto,
        mockInstallerId,
      );

      expect(result.installerNotes).toBe('Site requires ladder');
      expect(servicesService.addInstallerNotes).toHaveBeenCalledWith(
        mockBookingId,
        notesDto,
        mockInstallerId,
      );
    });
  });
});
