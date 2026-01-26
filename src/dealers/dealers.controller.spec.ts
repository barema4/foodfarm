/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { DealersController } from './dealers.controller';
import { DealersAdminController } from './dealers-admin.controller';
import { DealersService } from './dealers.service';
import {
  ApplicationStatus,
  DealerStatus,
  DealerTier,
  CreditTerms,
  DealerPaymentMethod,
} from '../common/enums';

describe('DealersController', () => {
  let controller: DealersController;
  let dealersService: DealersService;

  const mockUserId = new Types.ObjectId();
  const mockApplication = {
    _id: new Types.ObjectId(),
    applicationNumber: 'DA250101001',
    user: mockUserId,
    businessName: 'Test Business',
    businessType: 'Retailer',
    registrationNumber: 'REG123',
    status: ApplicationStatus.PENDING,
  };

  const mockProfile = {
    _id: new Types.ObjectId(),
    dealerCode: 'DLR-000001',
    user: mockUserId,
    tier: DealerTier.BRONZE,
    status: DealerStatus.ACTIVE,
    creditAccount: {
      creditLimit: 5000000,
      availableCredit: 5000000,
      outstandingBalance: 0,
      overdueAmount: 0,
      terms: CreditTerms.NET_30,
    },
  };

  const mockPayments = {
    payments: [],
    total: 0,
  };

  const mockStatement = {
    dealer: mockProfile,
    entries: [],
    openingBalance: 0,
    closingBalance: 0,
  };

  const mockDealersService = {
    createApplication: jest.fn().mockResolvedValue(mockApplication),
    getMyApplication: jest.fn().mockResolvedValue(mockApplication),
    updateMyApplication: jest.fn().mockResolvedValue(mockApplication),
    getMyProfile: jest.fn().mockResolvedValue(mockProfile),
    getMyPayments: jest.fn().mockResolvedValue(mockPayments),
    getMyStatement: jest.fn().mockResolvedValue(mockStatement),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DealersController],
      providers: [
        {
          provide: DealersService,
          useValue: mockDealersService,
        },
      ],
    }).compile();

    controller = module.get<DealersController>(DealersController);
    dealersService = module.get<DealersService>(DealersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createApplication', () => {
    it('should create a new dealer application', async () => {
      const dto = {
        businessName: 'Test Business',
        businessType: 'Retailer',
        registrationNumber: 'REG123',
      };

      const result = await controller.createApplication(
        { user: { userId: mockUserId.toString() } },
        dto,
      );

      expect(result).toEqual(mockApplication);
      expect(dealersService.createApplication).toHaveBeenCalledWith(
        mockUserId.toString(),
        dto,
      );
    });
  });

  describe('getMyApplication', () => {
    it('should return the user application', async () => {
      const result = await controller.getMyApplication({
        user: { userId: mockUserId.toString() },
      });

      expect(result).toEqual(mockApplication);
      expect(dealersService.getMyApplication).toHaveBeenCalledWith(
        mockUserId.toString(),
      );
    });
  });

  describe('updateMyApplication', () => {
    it('should update the application', async () => {
      const dto = { additionalInfoResponse: 'Updated info' };

      const result = await controller.updateMyApplication(
        { user: { userId: mockUserId.toString() } },
        dto,
      );

      expect(result).toEqual(mockApplication);
      expect(dealersService.updateMyApplication).toHaveBeenCalledWith(
        mockUserId.toString(),
        dto,
      );
    });
  });

  describe('getMyProfile', () => {
    it('should return dealer profile', async () => {
      const result = await controller.getMyProfile({
        user: { userId: mockUserId.toString() },
      });

      expect(result).toEqual(mockProfile);
      expect(dealersService.getMyProfile).toHaveBeenCalledWith(
        mockUserId.toString(),
      );
    });
  });

  describe('getMyCreditDetails', () => {
    it('should return credit details', async () => {
      const result = await controller.getMyCreditDetails({
        user: { userId: mockUserId.toString() },
      });

      expect(result.creditLimit).toBe(5000000);
      expect(result.availableCredit).toBe(5000000);
    });

    it('should return default values if no profile', async () => {
      mockDealersService.getMyProfile.mockResolvedValueOnce(null);

      const result = await controller.getMyCreditDetails({
        user: { userId: mockUserId.toString() },
      });

      expect(result.creditLimit).toBe(0);
      expect(result.availableCredit).toBe(0);
    });
  });

  describe('getMyPayments', () => {
    it('should return payment history', async () => {
      const result = await controller.getMyPayments(
        { user: { userId: mockUserId.toString() } },
        { page: 1, limit: 20 },
      );

      expect(result).toEqual(mockPayments);
      expect(dealersService.getMyPayments).toHaveBeenCalledWith(
        mockUserId.toString(),
        { page: 1, limit: 20 },
      );
    });
  });

  describe('getMyStatement', () => {
    it('should return account statement', async () => {
      const result = await controller.getMyStatement(
        { user: { userId: mockUserId.toString() } },
        {},
      );

      expect(result).toEqual(mockStatement);
      expect(dealersService.getMyStatement).toHaveBeenCalledWith(
        mockUserId.toString(),
        {},
      );
    });
  });
});

describe('DealersAdminController', () => {
  let controller: DealersAdminController;
  let dealersService: DealersService;

  const mockAdminId = new Types.ObjectId();
  const mockApplicationId = new Types.ObjectId();
  const mockProfileId = new Types.ObjectId();

  const mockApplication = {
    _id: mockApplicationId,
    applicationNumber: 'DA250101001',
    businessName: 'Test Business',
    status: ApplicationStatus.PENDING,
  };

  const mockProfile = {
    _id: mockProfileId,
    dealerCode: 'DLR-000001',
    tier: DealerTier.BRONZE,
    status: DealerStatus.ACTIVE,
    creditAccount: {
      creditLimit: 5000000,
      availableCredit: 5000000,
      outstandingBalance: 0,
      overdueAmount: 0,
      terms: CreditTerms.NET_30,
    },
  };

  const mockPayment = {
    _id: new Types.ObjectId(),
    paymentNumber: 'PAY-260101-0001',
    amount: 1000000,
    status: 'CONFIRMED',
  };

  const mockStats = {
    totalDealers: 10,
    activeDealers: 8,
    suspendedDealers: 2,
    pendingApplications: 5,
    totalOutstanding: 5000000,
    totalOverdue: 1000000,
    tierBreakdown: {
      [DealerTier.BRONZE]: 5,
      [DealerTier.SILVER]: 3,
      [DealerTier.GOLD]: 2,
      [DealerTier.PLATINUM]: 0,
    },
  };

  const mockDealersService = {
    findAllApplications: jest.fn().mockResolvedValue({
      applications: [mockApplication],
      total: 1,
    }),
    findApplicationById: jest.fn().mockResolvedValue(mockApplication),
    approveApplication: jest.fn().mockResolvedValue(mockProfile),
    rejectApplication: jest.fn().mockResolvedValue(mockApplication),
    requestAdditionalInfo: jest.fn().mockResolvedValue(mockApplication),
    findAllDealers: jest.fn().mockResolvedValue({
      dealers: [mockProfile],
      total: 1,
    }),
    findDealerById: jest.fn().mockResolvedValue(mockProfile),
    updateCreditLimit: jest.fn().mockResolvedValue(mockProfile),
    updateCreditTerms: jest.fn().mockResolvedValue(mockProfile),
    updateDealerTier: jest.fn().mockResolvedValue(mockProfile),
    suspendDealer: jest.fn().mockResolvedValue(mockProfile),
    reactivateDealer: jest.fn().mockResolvedValue(mockProfile),
    recordPayment: jest.fn().mockResolvedValue(mockPayment),
    findPaymentsByDealer: jest.fn().mockResolvedValue({
      payments: [mockPayment],
      total: 1,
    }),
    getDealerStatement: jest.fn().mockResolvedValue({
      dealer: mockProfile,
      entries: [],
      openingBalance: 0,
      closingBalance: 0,
    }),
    getOverdueDealers: jest.fn().mockResolvedValue([mockProfile]),
    getDealerStats: jest.fn().mockResolvedValue(mockStats),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DealersAdminController],
      providers: [
        {
          provide: DealersService,
          useValue: mockDealersService,
        },
      ],
    }).compile();

    controller = module.get<DealersAdminController>(DealersAdminController);
    dealersService = module.get<DealersService>(DealersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAllApplications', () => {
    it('should return paginated applications', async () => {
      const result = await controller.findAllApplications({
        page: 1,
        limit: 20,
      });

      expect(result.applications).toHaveLength(1);
      expect(result.total).toBe(1);
    });
  });

  describe('findApplicationById', () => {
    it('should return application by id', async () => {
      const result = await controller.findApplicationById(
        mockApplicationId.toString(),
      );

      expect(result).toEqual(mockApplication);
    });
  });

  describe('approveApplication', () => {
    it('should approve application', async () => {
      const dto = {
        creditLimit: 5000000,
        creditTerms: CreditTerms.NET_30,
      };

      const result = await controller.approveApplication(
        mockApplicationId.toString(),
        { user: { userId: mockAdminId.toString() } },
        dto,
      );

      expect(result).toEqual(mockProfile);
      expect(dealersService.approveApplication).toHaveBeenCalledWith(
        mockApplicationId.toString(),
        mockAdminId.toString(),
        dto,
      );
    });
  });

  describe('rejectApplication', () => {
    it('should reject application', async () => {
      const dto = { reason: 'Incomplete documents' };

      const result = await controller.rejectApplication(
        mockApplicationId.toString(),
        { user: { userId: mockAdminId.toString() } },
        dto,
      );

      expect(result).toEqual(mockApplication);
    });
  });

  describe('requestAdditionalInfo', () => {
    it('should request additional info', async () => {
      const dto = { request: 'Please provide tax certificate' };

      const result = await controller.requestAdditionalInfo(
        mockApplicationId.toString(),
        { user: { userId: mockAdminId.toString() } },
        dto,
      );

      expect(result).toEqual(mockApplication);
    });
  });

  describe('findAllDealers', () => {
    it('should return paginated dealers', async () => {
      const result = await controller.findAllDealers({
        page: 1,
        limit: 20,
      });

      expect(result.dealers).toHaveLength(1);
      expect(result.total).toBe(1);
    });
  });

  describe('findDealerById', () => {
    it('should return dealer by id', async () => {
      const result = await controller.findDealerById(mockProfileId.toString());

      expect(result).toEqual(mockProfile);
    });
  });

  describe('updateCreditLimit', () => {
    it('should update credit limit', async () => {
      const dto = { creditLimit: 10000000 };

      const result = await controller.updateCreditLimit(
        mockProfileId.toString(),
        { user: { userId: mockAdminId.toString() } },
        dto,
      );

      expect(result).toEqual(mockProfile);
    });
  });

  describe('updateCreditTerms', () => {
    it('should update credit terms', async () => {
      const dto = { creditTerms: CreditTerms.NET_60 };

      const result = await controller.updateCreditTerms(
        mockProfileId.toString(),
        { user: { userId: mockAdminId.toString() } },
        dto,
      );

      expect(result).toEqual(mockProfile);
    });
  });

  describe('updateDealerTier', () => {
    it('should update dealer tier', async () => {
      const dto = { tier: DealerTier.SILVER };

      const result = await controller.updateDealerTier(
        mockProfileId.toString(),
        { user: { userId: mockAdminId.toString() } },
        dto,
      );

      expect(result).toEqual(mockProfile);
    });
  });

  describe('suspendDealer', () => {
    it('should suspend dealer', async () => {
      const dto = { reason: 'Overdue payments' };

      const result = await controller.suspendDealer(
        mockProfileId.toString(),
        { user: { userId: mockAdminId.toString() } },
        dto,
      );

      expect(result).toEqual(mockProfile);
    });
  });

  describe('reactivateDealer', () => {
    it('should reactivate dealer', async () => {
      const result = await controller.reactivateDealer(
        mockProfileId.toString(),
        { user: { userId: mockAdminId.toString() } },
        {},
      );

      expect(result).toEqual(mockProfile);
    });
  });

  describe('recordPayment', () => {
    it('should record payment', async () => {
      const dto = {
        amount: 1000000,
        paymentMethod: DealerPaymentMethod.BANK_TRANSFER,
      };

      const result = await controller.recordPayment(
        mockProfileId.toString(),
        { user: { userId: mockAdminId.toString() } },
        dto,
      );

      expect(result).toEqual(mockPayment);
    });
  });

  describe('getDealerPayments', () => {
    it('should return dealer payments', async () => {
      const result = await controller.getDealerPayments(
        mockProfileId.toString(),
        { page: 1, limit: 20 },
      );

      expect(result.payments).toHaveLength(1);
      expect(result.total).toBe(1);
    });
  });

  describe('getDealerStatement', () => {
    it('should return dealer statement', async () => {
      const result = await controller.getDealerStatement(
        mockProfileId.toString(),
        {},
      );

      expect(result.dealer).toEqual(mockProfile);
    });
  });

  describe('getOverdueDealers', () => {
    it('should return overdue dealers', async () => {
      const result = await controller.getOverdueDealers();

      expect(result).toHaveLength(1);
    });
  });

  describe('getDealerStats', () => {
    it('should return dealer statistics', async () => {
      const result = await controller.getDealerStats();

      expect(result.totalDealers).toBe(10);
      expect(result.totalOutstanding).toBe(5000000);
    });
  });
});
