import { Test, TestingModule } from '@nestjs/testing';
import { ConsultancyController } from './consultancy.controller';
import { ConsultancyService } from './consultancy.service';
import { ConsultationMode } from '../common/enums';

describe('ConsultancyController', () => {
  let controller: ConsultancyController;

  const mockService = {
    findAllConsultants: jest.fn().mockResolvedValue({ data: [], meta: {} }),
    getProfile: jest.fn().mockResolvedValue({ _id: 'id' }),
    createBooking: jest.fn().mockResolvedValue({ _id: 'id' }),
    getMyBookings: jest.fn().mockResolvedValue({ data: [], meta: {} }),
    getBooking: jest.fn().mockResolvedValue({ _id: 'id' }),
    cancelBooking: jest.fn().mockResolvedValue({ _id: 'id' }),
    rateSession: jest.fn().mockResolvedValue({ _id: 'id' }),
    getMyNotes: jest.fn().mockResolvedValue({ data: [], meta: {} }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ConsultancyController],
      providers: [{ provide: ConsultancyService, useValue: mockService }],
    }).compile();

    controller = module.get<ConsultancyController>(ConsultancyController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should find consultants', async () => {
    await controller.findConsultants({});
    expect(mockService.findAllConsultants).toHaveBeenCalled();
  });

  it('should get consultant', async () => {
    await controller.getConsultant('id');
    expect(mockService.getProfile).toHaveBeenCalledWith('id');
  });

  it('should create booking', async () => {
    const dto = {
      consultantId: 'id',
      mode: ConsultationMode.VIDEO_CALL,
      scheduledDate: '2026-02-15',
      scheduledTime: '10:00',
      durationMinutes: 60,
      topic: 'Test',
    };
    await controller.createBooking('userId', dto);
    expect(mockService.createBooking).toHaveBeenCalledWith('userId', dto);
  });

  it('should get my bookings', async () => {
    await controller.getMyBookings('userId', {});
    expect(mockService.getMyBookings).toHaveBeenCalled();
  });

  it('should get booking', async () => {
    await controller.getBooking('id');
    expect(mockService.getBooking).toHaveBeenCalledWith('id');
  });

  it('should cancel booking', async () => {
    await controller.cancelBooking('userId', 'id', 'reason');
    expect(mockService.cancelBooking).toHaveBeenCalledWith(
      'id',
      'userId',
      'reason',
    );
  });

  it('should rate session', async () => {
    await controller.rateSession('userId', 'id', { rating: 5 });
    expect(mockService.rateSession).toHaveBeenCalledWith('id', 'userId', {
      rating: 5,
    });
  });

  it('should get my notes', async () => {
    await controller.getMyNotes('userId', 1, 10);
    expect(mockService.getMyNotes).toHaveBeenCalledWith('userId', 1, 10);
  });
});
