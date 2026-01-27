import { Test, TestingModule } from '@nestjs/testing';
import { ConsultancyAdminController } from './consultancy-admin.controller';
import { ConsultancyService } from './consultancy.service';

describe('ConsultancyAdminController', () => {
  let controller: ConsultancyAdminController;

  const mockService = {
    findAllConsultantsAdmin: jest
      .fn()
      .mockResolvedValue({ data: [], meta: {} }),
    approveConsultant: jest.fn().mockResolvedValue({ _id: 'id' }),
    suspendConsultant: jest.fn().mockResolvedValue({ _id: 'id' }),
    findAllBookingsAdmin: jest.fn().mockResolvedValue({ data: [], meta: {} }),
    getPlatformStats: jest.fn().mockResolvedValue({ totalConsultants: 0 }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ConsultancyAdminController],
      providers: [{ provide: ConsultancyService, useValue: mockService }],
    }).compile();

    controller = module.get<ConsultancyAdminController>(
      ConsultancyAdminController,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should find all consultants', async () => {
    await controller.findAllConsultants({});
    expect(mockService.findAllConsultantsAdmin).toHaveBeenCalled();
  });

  it('should approve consultant', async () => {
    await controller.approveConsultant('adminId', 'id');
    expect(mockService.approveConsultant).toHaveBeenCalledWith('id', 'adminId');
  });

  it('should suspend consultant', async () => {
    await controller.suspendConsultant('id');
    expect(mockService.suspendConsultant).toHaveBeenCalledWith('id');
  });

  it('should find all bookings', async () => {
    await controller.findAllBookings({});
    expect(mockService.findAllBookingsAdmin).toHaveBeenCalled();
  });

  it('should get platform stats', async () => {
    await controller.getPlatformStats();
    expect(mockService.getPlatformStats).toHaveBeenCalled();
  });
});
