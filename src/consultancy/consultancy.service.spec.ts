import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import {
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { ConsultancyService } from './consultancy.service';
import { ConsultantProfile } from './schemas/consultant-profile.schema';
import { ConsultationBooking } from './schemas/consultation-booking.schema';
import { SessionNotes } from './schemas/session-notes.schema';
import { UsersService } from '../users/users.service';
import { EmailService } from '../email/email.service';
import {
  ConsultationSpecialization,
  ConsultationMode,
  ConsultationStatus,
  DayOfWeek,
  Role,
} from '../common/enums';

describe('ConsultancyService', () => {
  let service: ConsultancyService;

  const mockUserId = new Types.ObjectId().toString();
  const mockConsultantUserId = new Types.ObjectId().toString();
  const mockAdminId = new Types.ObjectId().toString();
  const mockProfileId = new Types.ObjectId().toString();
  const mockBookingId = new Types.ObjectId().toString();
  const mockNotesId = new Types.ObjectId().toString();

  const mockProfile = {
    _id: new Types.ObjectId(mockProfileId),
    user: new Types.ObjectId(mockConsultantUserId),
    specializations: [ConsultationSpecialization.CROP_MANAGEMENT],
    qualifications: [],
    experienceYears: 5,
    bio: 'Experienced consultant',
    hourlyRate: 50000,
    languages: ['English'],
    weeklySchedule: [
      {
        day: DayOfWeek.MONDAY,
        timeSlots: [{ startTime: '09:00', endTime: '17:00' }],
        isAvailable: true,
      },
    ],
    blockedDates: [],
    maxBookingsPerDay: 3,
    sessionDurationMinutes: 60,
    averageRating: 4.5,
    totalRatings: 10,
    totalSessions: 20,
    completedSessions: 18,
    isActive: true,
    acceptingBookings: true,
    save: jest.fn(),
  };

  const mockBooking = {
    _id: new Types.ObjectId(mockBookingId),
    bookingNumber: 'CB260127001',
    farmer: new Types.ObjectId(mockUserId),
    consultant: new Types.ObjectId(mockProfileId),
    consultantName: 'John Consultant',
    mode: ConsultationMode.VIDEO_CALL,
    scheduledDate: new Date('2026-02-15'),
    scheduledTime: '10:00',
    durationMinutes: 60,
    topic: 'Pest control',
    status: ConsultationStatus.REQUESTED,
    statusHistory: [
      {
        status: ConsultationStatus.REQUESTED,
        timestamp: new Date(),
      },
    ],
    payment: { amount: 50000 },
    rating: undefined as number | undefined,
    review: undefined as string | undefined,
    ratedAt: undefined as Date | undefined,
    startedAt: undefined as Date | undefined,
    completedAt: undefined as Date | undefined,
    cancelledAt: undefined as Date | undefined,
    cancelledBy: undefined as Types.ObjectId | undefined,
    cancelReason: undefined as string | undefined,
    save: jest.fn(),
  };

  const MockProfileModel = jest.fn().mockImplementation(() => ({
    ...mockProfile,
    save: jest.fn().mockResolvedValue(mockProfile),
  }));
  Object.assign(MockProfileModel, {
    find: jest.fn(),
    findById: jest.fn(),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    countDocuments: jest.fn(),
    aggregate: jest.fn(),
  });

  const mockProfileModel = MockProfileModel as unknown as {
    find: jest.Mock;
    findById: jest.Mock;
    findOne: jest.Mock;
    findOneAndUpdate: jest.Mock;
    findByIdAndUpdate: jest.Mock;
    countDocuments: jest.Mock;
    aggregate: jest.Mock;
  };

  const MockBookingModel = jest.fn().mockImplementation(() => ({
    ...mockBooking,
    save: jest.fn().mockResolvedValue(mockBooking),
  }));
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

  const MockSessionNotesModel = jest.fn().mockImplementation(() => ({
    save: jest.fn().mockResolvedValue({ _id: mockNotesId }),
  }));
  Object.assign(MockSessionNotesModel, {
    find: jest.fn(),
    findById: jest.fn(),
    findOne: jest.fn(),
    countDocuments: jest.fn(),
  });

  const mockSessionNotesModel = MockSessionNotesModel as unknown as {
    find: jest.Mock;
    findById: jest.Mock;
    findOne: jest.Mock;
    countDocuments: jest.Mock;
  };

  const mockUsersService = {
    updateRole: jest.fn(),
  };

  const mockEmailService = {
    sendMail: jest.fn().mockResolvedValue(true),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConsultancyService,
        {
          provide: getModelToken(ConsultantProfile.name),
          useValue: MockProfileModel,
        },
        {
          provide: getModelToken(ConsultationBooking.name),
          useValue: MockBookingModel,
        },
        {
          provide: getModelToken(SessionNotes.name),
          useValue: MockSessionNotesModel,
        },
        { provide: UsersService, useValue: mockUsersService },
        { provide: EmailService, useValue: mockEmailService },
      ],
    }).compile();

    service = module.get<ConsultancyService>(ConsultancyService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ==================== CREATE PROFILE ====================

  describe('createProfile', () => {
    const dto = {
      specializations: [ConsultationSpecialization.CROP_MANAGEMENT],
      experienceYears: 5,
      bio: 'Experienced consultant',
      hourlyRate: 50000,
    };

    it('should create a consultant profile', async () => {
      mockProfileModel.findOne.mockResolvedValue(null);
      mockUsersService.updateRole.mockResolvedValue(undefined);

      const result = await service.createProfile(mockConsultantUserId, dto);
      expect(result).toBeDefined();
      expect(mockUsersService.updateRole).toHaveBeenCalledWith(
        mockConsultantUserId,
        Role.CONSULTANT,
      );
    });

    it('should throw ConflictException if profile exists', async () => {
      mockProfileModel.findOne.mockResolvedValue(mockProfile);

      await expect(
        service.createProfile(mockConsultantUserId, dto),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ==================== GET PROFILE ====================

  describe('getProfile', () => {
    it('should return a consultant profile', async () => {
      mockProfileModel.findById.mockReturnValue({
        populate: jest.fn().mockResolvedValue(mockProfile),
      });

      const result = await service.getProfile(mockProfileId);
      expect(result).toEqual(mockProfile);
    });

    it('should throw NotFoundException', async () => {
      mockProfileModel.findById.mockReturnValue({
        populate: jest.fn().mockResolvedValue(null),
      });

      await expect(service.getProfile(mockProfileId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getMyProfile', () => {
    it('should return own profile', async () => {
      mockProfileModel.findOne.mockReturnValue({
        populate: jest.fn().mockResolvedValue(mockProfile),
      });

      const result = await service.getMyProfile(mockConsultantUserId);
      expect(result).toEqual(mockProfile);
    });

    it('should throw NotFoundException', async () => {
      mockProfileModel.findOne.mockReturnValue({
        populate: jest.fn().mockResolvedValue(null),
      });

      await expect(service.getMyProfile(mockConsultantUserId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ==================== UPDATE PROFILE ====================

  describe('updateProfile', () => {
    it('should update profile', async () => {
      mockProfileModel.findOneAndUpdate.mockResolvedValue(mockProfile);

      const result = await service.updateProfile(mockConsultantUserId, {
        bio: 'Updated bio',
      });
      expect(result).toEqual(mockProfile);
    });

    it('should throw NotFoundException', async () => {
      mockProfileModel.findOneAndUpdate.mockResolvedValue(null);

      await expect(
        service.updateProfile(mockConsultantUserId, { bio: 'Updated' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==================== FIND ALL CONSULTANTS ====================

  describe('findAllConsultants', () => {
    it('should return paginated consultants', async () => {
      const mockData = [mockProfile];
      mockProfileModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue(mockData),
              }),
            }),
          }),
        }),
      });
      mockProfileModel.countDocuments.mockResolvedValue(1);

      const result = await service.findAllConsultants({ page: 1, limit: 10 });
      expect(result.data).toEqual(mockData);
      expect(result.meta.total).toBe(1);
    });

    it('should filter by specialization', async () => {
      mockProfileModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue([]),
              }),
            }),
          }),
        }),
      });
      mockProfileModel.countDocuments.mockResolvedValue(0);

      await service.findAllConsultants({
        specialization: ConsultationSpecialization.PEST_CONTROL,
      });
      expect(mockProfileModel.find).toHaveBeenCalled();
    });

    it('should filter by minRating and language', async () => {
      mockProfileModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue([]),
              }),
            }),
          }),
        }),
      });
      mockProfileModel.countDocuments.mockResolvedValue(0);

      await service.findAllConsultants({
        minRating: 4,
        language: 'English',
        search: 'organic',
      });
      expect(mockProfileModel.find).toHaveBeenCalled();
    });
  });

  // ==================== AVAILABILITY ====================

  describe('setAvailability', () => {
    it('should set weekly schedule', async () => {
      mockProfileModel.findOneAndUpdate.mockResolvedValue(mockProfile);

      const result = await service.setAvailability(mockConsultantUserId, {
        weeklySchedule: [
          {
            day: DayOfWeek.MONDAY,
            timeSlots: [{ startTime: '09:00', endTime: '17:00' }],
          },
        ],
        maxBookingsPerDay: 5,
        sessionDurationMinutes: 45,
      });
      expect(result).toEqual(mockProfile);
    });

    it('should throw NotFoundException', async () => {
      mockProfileModel.findOneAndUpdate.mockResolvedValue(null);

      await expect(
        service.setAvailability(mockConsultantUserId, {
          weeklySchedule: [],
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('blockDates', () => {
    it('should block dates', async () => {
      mockProfileModel.findOneAndUpdate.mockResolvedValue(mockProfile);

      const result = await service.blockDates(mockConsultantUserId, {
        dates: ['2026-02-14'],
        reason: 'Holiday',
      });
      expect(result).toEqual(mockProfile);
    });

    it('should throw NotFoundException', async () => {
      mockProfileModel.findOneAndUpdate.mockResolvedValue(null);

      await expect(
        service.blockDates(mockConsultantUserId, { dates: ['2026-02-14'] }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('checkAvailability', () => {
    it('should return false if profile not found', async () => {
      mockProfileModel.findById.mockResolvedValue(null);
      const result = await service.checkAvailability(
        mockProfileId,
        new Date('2026-02-10'), // Monday
        '10:00',
        60,
      );
      expect(result).toBe(false);
    });

    it('should return false if consultant inactive', async () => {
      mockProfileModel.findById.mockResolvedValue({
        ...mockProfile,
        isActive: false,
      });
      const result = await service.checkAvailability(
        mockProfileId,
        new Date('2026-02-10'),
        '10:00',
        60,
      );
      expect(result).toBe(false);
    });

    it('should return false if date is blocked', async () => {
      mockProfileModel.findById.mockResolvedValue({
        ...mockProfile,
        blockedDates: [{ date: new Date('2026-02-10'), reason: 'Off' }],
      });
      const result = await service.checkAvailability(
        mockProfileId,
        new Date('2026-02-10'),
        '10:00',
        60,
      );
      expect(result).toBe(false);
    });

    it('should return false if day not in schedule', async () => {
      mockProfileModel.findById.mockResolvedValue({
        ...mockProfile,
        weeklySchedule: [
          {
            day: DayOfWeek.TUESDAY,
            timeSlots: [{ startTime: '09:00', endTime: '17:00' }],
            isAvailable: true,
          },
        ],
      });
      // 2026-02-10 is a Tuesday actually, let's use a Monday
      // Need a date that is Sunday (day 0)
      const result = await service.checkAvailability(
        mockProfileId,
        new Date('2026-02-08'), // Sunday
        '10:00',
        60,
      );
      expect(result).toBe(false);
    });

    it('should return false if day is not available', async () => {
      mockProfileModel.findById.mockResolvedValue({
        ...mockProfile,
        weeklySchedule: [
          {
            day: DayOfWeek.MONDAY,
            timeSlots: [{ startTime: '09:00', endTime: '17:00' }],
            isAvailable: false,
          },
        ],
      });
      const result = await service.checkAvailability(
        mockProfileId,
        new Date('2026-02-09'), // Monday
        '10:00',
        60,
      );
      expect(result).toBe(false);
    });

    it('should return false if time does not fit slot', async () => {
      mockProfileModel.findById.mockResolvedValue({
        ...mockProfile,
        weeklySchedule: [
          {
            day: DayOfWeek.MONDAY,
            timeSlots: [{ startTime: '09:00', endTime: '10:00' }],
            isAvailable: true,
          },
        ],
      });
      mockBookingModel.countDocuments.mockResolvedValue(0);
      const result = await service.checkAvailability(
        mockProfileId,
        new Date('2026-02-09'), // Monday
        '09:30',
        60, // would end at 10:30, past slot end
      );
      expect(result).toBe(false);
    });

    it('should return false if max bookings reached', async () => {
      mockProfileModel.findById.mockResolvedValue({
        ...mockProfile,
        weeklySchedule: [
          {
            day: DayOfWeek.MONDAY,
            timeSlots: [{ startTime: '09:00', endTime: '17:00' }],
            isAvailable: true,
          },
        ],
      });
      mockBookingModel.countDocuments.mockResolvedValue(3);

      const result = await service.checkAvailability(
        mockProfileId,
        new Date('2026-02-09'), // Monday
        '10:00',
        60,
      );
      expect(result).toBe(false);
    });

    it('should return true when available', async () => {
      mockProfileModel.findById.mockResolvedValue({
        ...mockProfile,
        weeklySchedule: [
          {
            day: DayOfWeek.MONDAY,
            timeSlots: [{ startTime: '09:00', endTime: '17:00' }],
            isAvailable: true,
          },
        ],
      });
      mockBookingModel.countDocuments.mockResolvedValue(0);

      const result = await service.checkAvailability(
        mockProfileId,
        new Date('2026-02-09'), // Monday
        '10:00',
        60,
      );
      expect(result).toBe(true);
    });

    it('should return false if not accepting bookings', async () => {
      mockProfileModel.findById.mockResolvedValue({
        ...mockProfile,
        acceptingBookings: false,
      });
      const result = await service.checkAvailability(
        mockProfileId,
        new Date('2026-02-09'),
        '10:00',
        60,
      );
      expect(result).toBe(false);
    });
  });

  // ==================== BOOKINGS ====================

  describe('createBooking', () => {
    const dto = {
      consultantId: mockProfileId,
      mode: ConsultationMode.VIDEO_CALL,
      scheduledDate: '2026-02-09',
      scheduledTime: '10:00',
      durationMinutes: 60,
      topic: 'Pest control',
    };

    it('should throw NotFoundException if consultant not found', async () => {
      mockProfileModel.findById.mockReturnValue({
        populate: jest.fn().mockResolvedValue(null),
      });

      await expect(service.createBooking(mockUserId, dto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException if not accepting bookings', async () => {
      mockProfileModel.findById.mockReturnValue({
        populate: jest.fn().mockResolvedValue({
          ...mockProfile,
          acceptingBookings: false,
          user: { firstName: 'John', lastName: 'Doe', email: 'j@j.com' },
        }),
      });

      await expect(service.createBooking(mockUserId, dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException if not available', async () => {
      // Profile findById for createBooking (with populate)
      mockProfileModel.findById.mockReturnValueOnce({
        populate: jest.fn().mockResolvedValue({
          ...mockProfile,
          user: { firstName: 'John', lastName: 'Doe', email: 'j@j.com' },
        }),
      });
      // Profile findById for checkAvailability (without populate)
      mockProfileModel.findById.mockResolvedValueOnce({
        ...mockProfile,
        weeklySchedule: [], // No schedule = not available
      });

      await expect(service.createBooking(mockUserId, dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should create booking successfully', async () => {
      const populatedProfile = {
        ...mockProfile,
        _id: new Types.ObjectId(mockProfileId),
        user: { firstName: 'John', lastName: 'Doe', email: 'j@j.com' },
      };

      mockProfileModel.findById
        .mockReturnValueOnce({
          populate: jest.fn().mockResolvedValue(populatedProfile),
        })
        .mockResolvedValueOnce({
          ...mockProfile,
          weeklySchedule: [
            {
              day: DayOfWeek.MONDAY,
              timeSlots: [{ startTime: '09:00', endTime: '17:00' }],
              isAvailable: true,
            },
          ],
        });
      mockBookingModel.countDocuments.mockResolvedValue(0);
      mockProfileModel.findByIdAndUpdate.mockResolvedValue(mockProfile);

      const result = await service.createBooking(mockUserId, dto);
      expect(result).toBeDefined();
    });
  });

  describe('getBooking', () => {
    it('should return booking', async () => {
      mockBookingModel.findById.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue(mockBooking),
        }),
      });

      const result = await service.getBooking(mockBookingId);
      expect(result).toEqual(mockBooking);
    });

    it('should throw NotFoundException', async () => {
      mockBookingModel.findById.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue(null),
        }),
      });

      await expect(service.getBooking(mockBookingId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getMyBookings', () => {
    it('should return paginated bookings', async () => {
      mockBookingModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue([mockBooking]),
              }),
            }),
          }),
        }),
      });
      mockBookingModel.countDocuments.mockResolvedValue(1);

      const result = await service.getMyBookings(mockUserId, {});
      expect(result.data).toHaveLength(1);
      expect(result.meta.total).toBe(1);
    });

    it('should filter by status and date range', async () => {
      mockBookingModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue([]),
              }),
            }),
          }),
        }),
      });
      mockBookingModel.countDocuments.mockResolvedValue(0);

      await service.getMyBookings(mockUserId, {
        status: ConsultationStatus.COMPLETED,
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      });
      expect(mockBookingModel.find).toHaveBeenCalled();
    });
  });

  describe('getConsultantBookings', () => {
    it('should return consultant bookings', async () => {
      mockProfileModel.findOne.mockResolvedValue(mockProfile);
      mockBookingModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue([mockBooking]),
              }),
            }),
          }),
        }),
      });
      mockBookingModel.countDocuments.mockResolvedValue(1);

      const result = await service.getConsultantBookings(
        mockConsultantUserId,
        {},
      );
      expect(result.data).toHaveLength(1);
    });

    it('should throw NotFoundException if no profile', async () => {
      mockProfileModel.findOne.mockResolvedValue(null);

      await expect(
        service.getConsultantBookings(mockConsultantUserId, {}),
      ).rejects.toThrow(NotFoundException);
    });

    it('should filter by status and date range', async () => {
      mockProfileModel.findOne.mockResolvedValue(mockProfile);
      mockBookingModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue([]),
              }),
            }),
          }),
        }),
      });
      mockBookingModel.countDocuments.mockResolvedValue(0);

      await service.getConsultantBookings(mockConsultantUserId, {
        status: ConsultationStatus.CONFIRMED,
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      });
      expect(mockBookingModel.find).toHaveBeenCalled();
    });
  });

  // ==================== STATUS TRANSITIONS ====================

  describe('updateBookingStatus', () => {
    it('should update status from REQUESTED to CONFIRMED', async () => {
      const booking = {
        ...mockBooking,
        status: ConsultationStatus.REQUESTED,
        statusHistory: [...mockBooking.statusHistory],
        save: jest.fn().mockResolvedValue({
          ...mockBooking,
          status: ConsultationStatus.CONFIRMED,
        }),
      };
      mockBookingModel.findById.mockResolvedValue(booking);

      const result = await service.updateBookingStatus(
        mockBookingId,
        ConsultationStatus.CONFIRMED,
        mockConsultantUserId,
      );
      expect(result.status).toBe(ConsultationStatus.CONFIRMED);
    });

    it('should throw NotFoundException', async () => {
      mockBookingModel.findById.mockResolvedValue(null);

      await expect(
        service.updateBookingStatus(
          mockBookingId,
          ConsultationStatus.CONFIRMED,
          mockConsultantUserId,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid transition', async () => {
      const booking = {
        ...mockBooking,
        status: ConsultationStatus.COMPLETED,
      };
      mockBookingModel.findById.mockResolvedValue(booking);

      await expect(
        service.updateBookingStatus(
          mockBookingId,
          ConsultationStatus.REQUESTED,
          mockConsultantUserId,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should set startedAt on IN_PROGRESS', async () => {
      const booking = {
        ...mockBooking,
        status: ConsultationStatus.CONFIRMED,
        statusHistory: [...mockBooking.statusHistory],
        save: jest.fn().mockImplementation(function (this: typeof booking) {
          return Promise.resolve(this);
        }),
      };
      mockBookingModel.findById.mockResolvedValue(booking);

      await service.updateBookingStatus(
        mockBookingId,
        ConsultationStatus.IN_PROGRESS,
        mockConsultantUserId,
      );
      expect(booking.startedAt).toBeDefined();
    });

    it('should set completedAt and increment completedSessions on COMPLETED', async () => {
      const booking = {
        ...mockBooking,
        status: ConsultationStatus.IN_PROGRESS,
        startedAt: new Date(),
        statusHistory: [...mockBooking.statusHistory],
        save: jest.fn().mockImplementation(function (this: typeof booking) {
          return Promise.resolve(this);
        }),
      };
      mockBookingModel.findById.mockResolvedValue(booking);
      mockProfileModel.findByIdAndUpdate.mockResolvedValue(mockProfile);

      await service.updateBookingStatus(
        mockBookingId,
        ConsultationStatus.COMPLETED,
        mockConsultantUserId,
      );
      expect(booking.completedAt).toBeDefined();
      expect(mockProfileModel.findByIdAndUpdate).toHaveBeenCalled();
    });

    it('should set cancel fields on CANCELLED', async () => {
      const booking = {
        ...mockBooking,
        status: ConsultationStatus.REQUESTED,
        statusHistory: [...mockBooking.statusHistory],
        save: jest.fn().mockImplementation(function (this: typeof booking) {
          return Promise.resolve(this);
        }),
      };
      mockBookingModel.findById.mockResolvedValue(booking);

      await service.updateBookingStatus(
        mockBookingId,
        ConsultationStatus.CANCELLED,
        mockUserId,
        'Changed plans',
      );
      expect(booking.cancelledAt).toBeDefined();
      expect(booking.cancelReason).toBe('Changed plans');
    });
  });

  describe('cancelBooking', () => {
    it('should cancel a REQUESTED booking', async () => {
      const booking = {
        ...mockBooking,
        farmer: new Types.ObjectId(mockUserId),
        status: ConsultationStatus.REQUESTED,
        statusHistory: [...mockBooking.statusHistory],
        save: jest.fn().mockImplementation(function (this: typeof booking) {
          return Promise.resolve(this);
        }),
      };
      // First findById in cancelBooking, second in updateBookingStatus
      mockBookingModel.findById
        .mockResolvedValueOnce(booking)
        .mockResolvedValueOnce(booking);

      await service.cancelBooking(
        mockBookingId,
        mockUserId,
        'No longer needed',
      );
      expect(booking.save).toHaveBeenCalled();
    });

    it('should throw NotFoundException', async () => {
      mockBookingModel.findById.mockResolvedValue(null);

      await expect(
        service.cancelBooking(mockBookingId, mockUserId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if farmer tries to cancel IN_PROGRESS', async () => {
      const booking = {
        ...mockBooking,
        farmer: new Types.ObjectId(mockUserId),
        status: ConsultationStatus.IN_PROGRESS,
      };
      mockBookingModel.findById.mockResolvedValue(booking);

      await expect(
        service.cancelBooking(mockBookingId, mockUserId),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ==================== RATINGS ====================

  describe('rateSession', () => {
    it('should rate a completed session', async () => {
      const booking = {
        ...mockBooking,
        farmer: new Types.ObjectId(mockUserId),
        status: ConsultationStatus.COMPLETED,
        rating: undefined,
        save: jest.fn().mockResolvedValue({
          ...mockBooking,
          rating: 5,
          review: 'Great',
        }),
      };
      mockBookingModel.findById.mockResolvedValue(booking);
      mockBookingModel.aggregate.mockResolvedValue([
        { averageRating: 4.5, totalRatings: 11 },
      ]);
      mockProfileModel.findByIdAndUpdate.mockResolvedValue(mockProfile);

      const result = await service.rateSession(mockBookingId, mockUserId, {
        rating: 5,
        review: 'Great',
      });
      expect(result).toBeDefined();
    });

    it('should throw NotFoundException', async () => {
      mockBookingModel.findById.mockResolvedValue(null);

      await expect(
        service.rateSession(mockBookingId, mockUserId, { rating: 5 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if not farmer', async () => {
      const booking = {
        ...mockBooking,
        farmer: new Types.ObjectId(), // Different user
        status: ConsultationStatus.COMPLETED,
      };
      mockBookingModel.findById.mockResolvedValue(booking);

      await expect(
        service.rateSession(mockBookingId, mockUserId, { rating: 5 }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException if not completed', async () => {
      const booking = {
        ...mockBooking,
        farmer: new Types.ObjectId(mockUserId),
        status: ConsultationStatus.REQUESTED,
      };
      mockBookingModel.findById.mockResolvedValue(booking);

      await expect(
        service.rateSession(mockBookingId, mockUserId, { rating: 5 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException if already rated', async () => {
      const booking = {
        ...mockBooking,
        farmer: new Types.ObjectId(mockUserId),
        status: ConsultationStatus.COMPLETED,
        rating: 4,
      };
      mockBookingModel.findById.mockResolvedValue(booking);

      await expect(
        service.rateSession(mockBookingId, mockUserId, { rating: 5 }),
      ).rejects.toThrow(ConflictException);
    });

    it('should handle empty aggregation result', async () => {
      const booking = {
        ...mockBooking,
        farmer: new Types.ObjectId(mockUserId),
        status: ConsultationStatus.COMPLETED,
        rating: undefined,
        save: jest.fn().mockResolvedValue(mockBooking),
      };
      mockBookingModel.findById.mockResolvedValue(booking);
      mockBookingModel.aggregate.mockResolvedValue([]);

      await service.rateSession(mockBookingId, mockUserId, { rating: 5 });
      expect(mockProfileModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });
  });

  // ==================== SESSION NOTES ====================

  describe('createSessionNotes', () => {
    const dto = {
      bookingId: mockBookingId,
      summary: 'Good session',
      detailedNotes: 'Discussed pest control',
    };

    it('should throw NotFoundException if booking not found', async () => {
      mockBookingModel.findById.mockResolvedValue(null);

      await expect(
        service.createSessionNotes(mockConsultantUserId, dto),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if not completed', async () => {
      mockBookingModel.findById.mockResolvedValue({
        ...mockBooking,
        status: ConsultationStatus.REQUESTED,
      });

      await expect(
        service.createSessionNotes(mockConsultantUserId, dto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ForbiddenException if not the consultant', async () => {
      mockBookingModel.findById.mockResolvedValue({
        ...mockBooking,
        status: ConsultationStatus.COMPLETED,
        consultant: new Types.ObjectId(mockProfileId),
      });
      mockProfileModel.findOne.mockResolvedValue({
        _id: new Types.ObjectId(), // Different profile
      });

      await expect(
        service.createSessionNotes(mockConsultantUserId, dto),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException if no consultant profile', async () => {
      mockBookingModel.findById.mockResolvedValue({
        ...mockBooking,
        status: ConsultationStatus.COMPLETED,
      });
      mockProfileModel.findOne.mockResolvedValue(null);

      await expect(
        service.createSessionNotes(mockConsultantUserId, dto),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ConflictException if notes already exist', async () => {
      mockBookingModel.findById.mockResolvedValue({
        ...mockBooking,
        status: ConsultationStatus.COMPLETED,
        consultant: new Types.ObjectId(mockProfileId),
      });
      mockProfileModel.findOne.mockResolvedValue({
        _id: new Types.ObjectId(mockProfileId),
      });
      mockSessionNotesModel.findOne.mockResolvedValue({ _id: mockNotesId });

      await expect(
        service.createSessionNotes(mockConsultantUserId, dto),
      ).rejects.toThrow(ConflictException);
    });

    it('should create session notes successfully', async () => {
      mockBookingModel.findById.mockResolvedValue({
        ...mockBooking,
        status: ConsultationStatus.COMPLETED,
        consultant: new Types.ObjectId(mockProfileId),
        farmer: new Types.ObjectId(mockUserId),
      });
      mockProfileModel.findOne.mockResolvedValue({
        _id: new Types.ObjectId(mockProfileId),
      });
      mockSessionNotesModel.findOne.mockResolvedValue(null);

      const result = await service.createSessionNotes(
        mockConsultantUserId,
        dto,
      );
      expect(result).toBeDefined();
    });
  });

  describe('getSessionNotes', () => {
    it('should return session notes', async () => {
      mockSessionNotesModel.findById.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            populate: jest.fn().mockResolvedValue({ _id: mockNotesId }),
          }),
        }),
      });

      const result = await service.getSessionNotes(mockNotesId);
      expect(result).toBeDefined();
    });

    it('should throw NotFoundException', async () => {
      mockSessionNotesModel.findById.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            populate: jest.fn().mockResolvedValue(null),
          }),
        }),
      });

      await expect(service.getSessionNotes(mockNotesId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getMyNotes', () => {
    it('should return paginated notes', async () => {
      mockSessionNotesModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue([]),
              }),
            }),
          }),
        }),
      });
      mockSessionNotesModel.countDocuments.mockResolvedValue(0);

      const result = await service.getMyNotes(mockUserId);
      expect(result.meta.total).toBe(0);
    });
  });

  describe('getConsultantNotes', () => {
    it('should return consultant notes', async () => {
      mockProfileModel.findOne.mockResolvedValue(mockProfile);
      mockSessionNotesModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            sort: jest.fn().mockReturnValue({
              skip: jest.fn().mockReturnValue({
                limit: jest.fn().mockReturnValue({
                  exec: jest.fn().mockResolvedValue([]),
                }),
              }),
            }),
          }),
        }),
      });
      mockSessionNotesModel.countDocuments.mockResolvedValue(0);

      const result = await service.getConsultantNotes(mockConsultantUserId);
      expect(result.meta.total).toBe(0);
    });

    it('should throw NotFoundException if no profile', async () => {
      mockProfileModel.findOne.mockResolvedValue(null);

      await expect(
        service.getConsultantNotes(mockConsultantUserId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==================== ADMIN ====================

  describe('approveConsultant', () => {
    it('should approve consultant', async () => {
      mockProfileModel.findByIdAndUpdate.mockResolvedValue(mockProfile);

      const result = await service.approveConsultant(
        mockProfileId,
        mockAdminId,
      );
      expect(result).toEqual(mockProfile);
    });

    it('should throw NotFoundException', async () => {
      mockProfileModel.findByIdAndUpdate.mockResolvedValue(null);

      await expect(
        service.approveConsultant(mockProfileId, mockAdminId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('suspendConsultant', () => {
    it('should suspend consultant', async () => {
      mockProfileModel.findByIdAndUpdate.mockResolvedValue({
        ...mockProfile,
        isActive: false,
      });

      const result = await service.suspendConsultant(mockProfileId);
      expect(result.isActive).toBe(false);
    });

    it('should throw NotFoundException', async () => {
      mockProfileModel.findByIdAndUpdate.mockResolvedValue(null);

      await expect(service.suspendConsultant(mockProfileId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findAllConsultantsAdmin', () => {
    it('should return all consultants for admin', async () => {
      mockProfileModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue([mockProfile]),
              }),
            }),
          }),
        }),
      });
      mockProfileModel.countDocuments.mockResolvedValue(1);

      const result = await service.findAllConsultantsAdmin({});
      expect(result.data).toHaveLength(1);
    });

    it('should filter by specialization and search', async () => {
      mockProfileModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue([]),
              }),
            }),
          }),
        }),
      });
      mockProfileModel.countDocuments.mockResolvedValue(0);

      await service.findAllConsultantsAdmin({
        specialization: ConsultationSpecialization.IRRIGATION,
        search: 'expert',
      });
      expect(mockProfileModel.find).toHaveBeenCalled();
    });
  });

  describe('findAllBookingsAdmin', () => {
    it('should return all bookings for admin', async () => {
      mockBookingModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            sort: jest.fn().mockReturnValue({
              skip: jest.fn().mockReturnValue({
                limit: jest.fn().mockReturnValue({
                  exec: jest.fn().mockResolvedValue([mockBooking]),
                }),
              }),
            }),
          }),
        }),
      });
      mockBookingModel.countDocuments.mockResolvedValue(1);

      const result = await service.findAllBookingsAdmin({});
      expect(result.data).toHaveLength(1);
    });

    it('should filter by status and dates', async () => {
      mockBookingModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            sort: jest.fn().mockReturnValue({
              skip: jest.fn().mockReturnValue({
                limit: jest.fn().mockReturnValue({
                  exec: jest.fn().mockResolvedValue([]),
                }),
              }),
            }),
          }),
        }),
      });
      mockBookingModel.countDocuments.mockResolvedValue(0);

      await service.findAllBookingsAdmin({
        status: ConsultationStatus.COMPLETED,
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      });
      expect(mockBookingModel.find).toHaveBeenCalled();
    });
  });

  // ==================== STATS ====================

  describe('getConsultantStats', () => {
    it('should return consultant stats', async () => {
      mockProfileModel.findOne.mockResolvedValue(mockProfile);
      mockBookingModel.aggregate.mockResolvedValue([{ totalEarnings: 500000 }]);
      mockBookingModel.countDocuments.mockResolvedValue(3);

      const result = await service.getConsultantStats(mockConsultantUserId);
      expect(result.totalSessions).toBe(20);
      expect(result.totalEarnings).toBe(500000);
      expect(result.upcomingBookings).toBe(3);
    });

    it('should throw NotFoundException if no profile', async () => {
      mockProfileModel.findOne.mockResolvedValue(null);

      await expect(
        service.getConsultantStats(mockConsultantUserId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should handle empty earnings aggregate', async () => {
      mockProfileModel.findOne.mockResolvedValue(mockProfile);
      mockBookingModel.aggregate.mockResolvedValue([]);
      mockBookingModel.countDocuments.mockResolvedValue(0);

      const result = await service.getConsultantStats(mockConsultantUserId);
      expect(result.totalEarnings).toBe(0);
    });
  });

  describe('getPlatformStats', () => {
    it('should return platform stats', async () => {
      mockProfileModel.countDocuments
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(8);
      mockBookingModel.countDocuments
        .mockResolvedValueOnce(100)
        .mockResolvedValueOnce(75);
      mockBookingModel.aggregate
        .mockResolvedValueOnce([{ total: 5000000 }])
        .mockResolvedValueOnce([{ avg: 4.3 }]);

      const result = await service.getPlatformStats();
      expect(result.totalConsultants).toBe(10);
      expect(result.activeConsultants).toBe(8);
      expect(result.totalRevenue).toBe(5000000);
      expect(result.averagePlatformRating).toBe(4.3);
    });

    it('should handle empty aggregates', async () => {
      mockProfileModel.countDocuments
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);
      mockBookingModel.countDocuments
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);
      mockBookingModel.aggregate
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const result = await service.getPlatformStats();
      expect(result.totalRevenue).toBe(0);
      expect(result.averagePlatformRating).toBe(0);
    });
  });
});
