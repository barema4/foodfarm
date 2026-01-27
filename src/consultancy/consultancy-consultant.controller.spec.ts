import { Test, TestingModule } from '@nestjs/testing';
import { ConsultancyConsultantController } from './consultancy-consultant.controller';
import { ConsultancyService } from './consultancy.service';
import {
  ConsultationSpecialization,
  ConsultationStatus,
  DayOfWeek,
} from '../common/enums';

describe('ConsultancyConsultantController', () => {
  let controller: ConsultancyConsultantController;

  const mockService = {
    createProfile: jest.fn().mockResolvedValue({ _id: 'id' }),
    getMyProfile: jest.fn().mockResolvedValue({ _id: 'id' }),
    updateProfile: jest.fn().mockResolvedValue({ _id: 'id' }),
    setAvailability: jest.fn().mockResolvedValue({ _id: 'id' }),
    blockDates: jest.fn().mockResolvedValue({ _id: 'id' }),
    getConsultantBookings: jest.fn().mockResolvedValue({ data: [], meta: {} }),
    updateBookingStatus: jest.fn().mockResolvedValue({ _id: 'id' }),
    cancelBooking: jest.fn().mockResolvedValue({ _id: 'id' }),
    createSessionNotes: jest.fn().mockResolvedValue({ _id: 'id' }),
    getConsultantNotes: jest.fn().mockResolvedValue({ data: [], meta: {} }),
    getConsultantStats: jest.fn().mockResolvedValue({ totalSessions: 0 }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ConsultancyConsultantController],
      providers: [{ provide: ConsultancyService, useValue: mockService }],
    }).compile();

    controller = module.get<ConsultancyConsultantController>(
      ConsultancyConsultantController,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should create profile', async () => {
    const dto = {
      specializations: [ConsultationSpecialization.CROP_MANAGEMENT],
      experienceYears: 5,
      bio: 'Test bio',
      hourlyRate: 50000,
    };
    await controller.createProfile('userId', dto);
    expect(mockService.createProfile).toHaveBeenCalledWith('userId', dto);
  });

  it('should get my profile', async () => {
    await controller.getMyProfile('userId');
    expect(mockService.getMyProfile).toHaveBeenCalledWith('userId');
  });

  it('should update profile', async () => {
    await controller.updateProfile('userId', { bio: 'Updated' });
    expect(mockService.updateProfile).toHaveBeenCalledWith('userId', {
      bio: 'Updated',
    });
  });

  it('should set availability', async () => {
    const dto = {
      weeklySchedule: [
        {
          day: DayOfWeek.MONDAY,
          timeSlots: [{ startTime: '09:00', endTime: '17:00' }],
        },
      ],
    };
    await controller.setAvailability('userId', dto);
    expect(mockService.setAvailability).toHaveBeenCalledWith('userId', dto);
  });

  it('should block dates', async () => {
    const dto = { dates: ['2026-02-14'], reason: 'Holiday' };
    await controller.blockDates('userId', dto);
    expect(mockService.blockDates).toHaveBeenCalledWith('userId', dto);
  });

  it('should get bookings', async () => {
    await controller.getBookings('userId', {});
    expect(mockService.getConsultantBookings).toHaveBeenCalled();
  });

  it('should confirm booking', async () => {
    await controller.confirmBooking('userId', 'id');
    expect(mockService.updateBookingStatus).toHaveBeenCalledWith(
      'id',
      ConsultationStatus.CONFIRMED,
      'userId',
    );
  });

  it('should start session', async () => {
    await controller.startSession('userId', 'id');
    expect(mockService.updateBookingStatus).toHaveBeenCalledWith(
      'id',
      ConsultationStatus.IN_PROGRESS,
      'userId',
    );
  });

  it('should complete session', async () => {
    await controller.completeSession('userId', 'id');
    expect(mockService.updateBookingStatus).toHaveBeenCalledWith(
      'id',
      ConsultationStatus.COMPLETED,
      'userId',
    );
  });

  it('should cancel booking', async () => {
    await controller.cancelBooking('userId', 'id', 'reason');
    expect(mockService.cancelBooking).toHaveBeenCalledWith(
      'id',
      'userId',
      'reason',
    );
  });

  it('should add session notes', async () => {
    const dto = {
      bookingId: 'id',
      summary: 'Summary',
      detailedNotes: 'Notes',
    };
    await controller.addSessionNotes('userId', dto);
    expect(mockService.createSessionNotes).toHaveBeenCalledWith('userId', dto);
  });

  it('should get session notes', async () => {
    await controller.getMyNotes('userId', 1, 10);
    expect(mockService.getConsultantNotes).toHaveBeenCalledWith(
      'userId',
      1,
      10,
    );
  });

  it('should get stats', async () => {
    await controller.getStats('userId');
    expect(mockService.getConsultantStats).toHaveBeenCalledWith('userId');
  });
});
