/* eslint-disable @typescript-eslint/unbound-method */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { DealersService } from './dealers.service';
import {
  DealerApplication,
  DealerApplicationDocument,
} from './schemas/dealer-application.schema';
import {
  DealerProfile,
  DealerProfileDocument,
} from './schemas/dealer-profile.schema';
import {
  DealerPayment,
  DealerPaymentDocument,
} from './schemas/dealer-payment.schema';
import { Order } from '../orders/schemas/order.schema';
import { UsersService } from '../users/users.service';
import { EmailService } from '../email/email.service';
import {
  ApplicationStatus,
  DealerStatus,
  DealerTier,
  CreditTerms,
  DealerPaymentMethod,
  Role,
} from '../common/enums';
import {
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

describe('DealersService', () => {
  let service: DealersService;
  let applicationModel: Model<DealerApplicationDocument>;
  let profileModel: Model<DealerProfileDocument>;
  let paymentModel: Model<DealerPaymentDocument>;
  let emailService: EmailService;

  const mockUserId = new Types.ObjectId();
  const mockAdminId = new Types.ObjectId();
  const mockApplicationId = new Types.ObjectId();
  const mockProfileId = new Types.ObjectId();
  const mockOrderId = new Types.ObjectId();

  const mockApplication = {
    _id: mockApplicationId,
    applicationNumber: 'DA250101001',
    user: mockUserId,
    businessName: 'Test Business',
    businessType: 'Retailer',
    registrationNumber: 'REG123',
    taxId: 'TAX123',
    status: ApplicationStatus.PENDING,
    statusHistory: [],
    save: jest.fn().mockResolvedValue(this),
  };

  const mockProfile = {
    _id: mockProfileId,
    dealerCode: 'DLR-000001',
    user: mockUserId,
    application: mockApplicationId,
    tier: DealerTier.BRONZE,
    status: DealerStatus.ACTIVE,
    creditAccount: {
      creditLimit: 5000000,
      availableCredit: 5000000,
      outstandingBalance: 0,
      overdueAmount: 0,
      terms: CreditTerms.NET_30,
    },
    creditLimitHistory: [],
    tierHistory: [],
    discountPercentage: 0,
    totalOrders: 0,
    totalPurchaseAmount: 0,
    totalCreditOrders: 0,
    totalCreditAmount: 0,
    save: jest.fn().mockResolvedValue(this),
  };

  const mockPayment = {
    _id: new Types.ObjectId(),
    paymentNumber: 'PAY-260101-0001',
    dealerProfile: mockProfileId,
    dealer: mockUserId,
    amount: 1000000,
    paymentMethod: DealerPaymentMethod.BANK_TRANSFER,
    status: 'CONFIRMED',
    balanceBefore: 1000000,
    balanceAfter: 0,
    allocations: [],
    save: jest.fn().mockResolvedValue(this),
  };

  const mockUser = {
    _id: mockUserId,
    firstName: 'Test',
    lastName: 'User',
    email: 'test@example.com',
    phone: '+256700000000',
    roles: [Role.FARMER],
  };

  const mockOrderDoc = {
    _id: mockOrderId,
    orderNumber: 'GF2601010001',
    user: mockUserId,
    totalAmount: 1000000,
    isCredit: true,
    creditDueDate: new Date(),
    amountPaid: 0,
    creditPaymentStatus: 'UNPAID',
    save: jest.fn().mockResolvedValue(this),
  };

  const createMockChain = (returnValue: unknown) => ({
    populate: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    exec: jest.fn().mockResolvedValue(returnValue),
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DealersService,
        {
          provide: getModelToken(DealerApplication.name),
          useValue: {
            new: jest.fn().mockResolvedValue(mockApplication),
            constructor: jest.fn().mockResolvedValue(mockApplication),
            find: jest.fn().mockReturnValue(createMockChain([mockApplication])),
            findOne: jest.fn().mockReturnValue(createMockChain(null)),
            findById: jest
              .fn()
              .mockReturnValue(createMockChain(mockApplication)),
            countDocuments: jest.fn().mockResolvedValue(1),
            create: jest.fn().mockResolvedValue(mockApplication),
            updateMany: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
          },
        },
        {
          provide: getModelToken(DealerProfile.name),
          useValue: {
            new: jest.fn().mockResolvedValue(mockProfile),
            constructor: jest.fn().mockResolvedValue(mockProfile),
            find: jest.fn().mockReturnValue(createMockChain([mockProfile])),
            findOne: jest.fn().mockReturnValue(createMockChain(null)),
            findById: jest.fn().mockReturnValue(createMockChain(mockProfile)),
            countDocuments: jest.fn().mockResolvedValue(1),
            aggregate: jest
              .fn()
              .mockResolvedValue([
                { totalOutstanding: 1000000, totalOverdue: 0 },
              ]),
          },
        },
        {
          provide: getModelToken(DealerPayment.name),
          useValue: {
            new: jest.fn().mockResolvedValue(mockPayment),
            constructor: jest.fn().mockResolvedValue(mockPayment),
            find: jest.fn().mockReturnValue(createMockChain([mockPayment])),
            findOne: jest.fn().mockReturnValue(createMockChain(mockPayment)),
            countDocuments: jest.fn().mockResolvedValue(1),
          },
        },
        {
          provide: getModelToken(Order.name),
          useValue: {
            find: jest.fn().mockReturnValue(createMockChain([mockOrderDoc])),
            findById: jest.fn().mockResolvedValue(mockOrderDoc),
          },
        },
        {
          provide: UsersService,
          useValue: {
            findById: jest.fn().mockResolvedValue(mockUser),
            updateRole: jest.fn().mockResolvedValue(mockUser),
            updateBusinessDetails: jest.fn().mockResolvedValue(mockUser),
          },
        },
        {
          provide: EmailService,
          useValue: {
            sendMail: jest.fn().mockResolvedValue(true),
          },
        },
      ],
    }).compile();

    service = module.get<DealersService>(DealersService);
    applicationModel = module.get<Model<DealerApplicationDocument>>(
      getModelToken(DealerApplication.name),
    );
    profileModel = module.get<Model<DealerProfileDocument>>(
      getModelToken(DealerProfile.name),
    );
    paymentModel = module.get<Model<DealerPaymentDocument>>(
      getModelToken(DealerPayment.name),
    );
    emailService = module.get<EmailService>(EmailService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createApplication', () => {
    it('should throw ConflictException if user has active application', async () => {
      jest
        .spyOn(applicationModel, 'findOne')
        .mockResolvedValue(mockApplication as any);

      await expect(
        service.createApplication(mockUserId.toString(), {
          businessName: 'Test',
          businessType: 'Retailer',
          registrationNumber: 'REG123',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('getMyApplication', () => {
    it('should return the user application', async () => {
      jest.spyOn(applicationModel, 'findOne').mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockApplication),
        }),
      } as any);

      const result = await service.getMyApplication(mockUserId.toString());

      expect(result).toEqual(mockApplication);
    });

    it('should return null if no application found', async () => {
      jest.spyOn(applicationModel, 'findOne').mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(null),
        }),
      } as any);

      const result = await service.getMyApplication(mockUserId.toString());

      expect(result).toBeNull();
    });
  });

  describe('findAllApplications', () => {
    it('should return paginated applications', async () => {
      jest.spyOn(applicationModel, 'find').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([mockApplication]),
      } as any);

      jest.spyOn(applicationModel, 'countDocuments').mockResolvedValue(1);

      const result = await service.findAllApplications({
        page: 1,
        limit: 20,
      });

      expect(result.applications).toHaveLength(1);
      expect(result.total).toBe(1);
    });

    it('should filter by status', async () => {
      jest.spyOn(applicationModel, 'find').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([mockApplication]),
      } as any);

      jest.spyOn(applicationModel, 'countDocuments').mockResolvedValue(1);

      const result = await service.findAllApplications({
        status: ApplicationStatus.PENDING,
        page: 1,
        limit: 20,
      });

      expect(result.applications).toHaveLength(1);
    });
  });

  describe('findApplicationById', () => {
    it('should return application by id', async () => {
      jest.spyOn(applicationModel, 'findById').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(mockApplication),
      } as any);

      const result = await service.findApplicationById(
        mockApplicationId.toString(),
      );

      expect(result).toEqual(mockApplication);
    });

    it('should throw NotFoundException if application not found', async () => {
      jest.spyOn(applicationModel, 'findById').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(null),
      } as any);

      await expect(
        service.findApplicationById(mockApplicationId.toString()),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('approveApplication', () => {
    it('should throw NotFoundException if application not found', async () => {
      jest.spyOn(applicationModel, 'findById').mockResolvedValue(null);

      await expect(
        service.approveApplication(
          mockApplicationId.toString(),
          mockAdminId.toString(),
          {
            creditLimit: 5000000,
            creditTerms: CreditTerms.NET_30,
          },
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if already approved', async () => {
      jest.spyOn(applicationModel, 'findById').mockResolvedValue({
        ...mockApplication,
        status: ApplicationStatus.APPROVED,
      } as any);

      await expect(
        service.approveApplication(
          mockApplicationId.toString(),
          mockAdminId.toString(),
          {
            creditLimit: 5000000,
            creditTerms: CreditTerms.NET_30,
          },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('rejectApplication', () => {
    it('should reject application', async () => {
      const pendingApp = {
        ...mockApplication,
        status: ApplicationStatus.PENDING,
        statusHistory: [],
        save: jest.fn().mockResolvedValue(mockApplication),
      };

      jest
        .spyOn(applicationModel, 'findById')
        .mockResolvedValue(pendingApp as any);

      await service.rejectApplication(
        mockApplicationId.toString(),
        mockAdminId.toString(),
        { reason: 'Incomplete documents' },
      );

      expect(pendingApp.save).toHaveBeenCalled();
      expect(emailService.sendMail).toHaveBeenCalled();
    });

    it('should throw BadRequestException if already approved', async () => {
      jest.spyOn(applicationModel, 'findById').mockResolvedValue({
        ...mockApplication,
        status: ApplicationStatus.APPROVED,
      } as any);

      await expect(
        service.rejectApplication(
          mockApplicationId.toString(),
          mockAdminId.toString(),
          { reason: 'test' },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getMyProfile', () => {
    it('should return dealer profile', async () => {
      jest.spyOn(profileModel, 'findOne').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(mockProfile),
      } as any);

      const result = await service.getMyProfile(mockUserId.toString());

      expect(result).toEqual(mockProfile);
    });
  });

  describe('findAllDealers', () => {
    it('should return paginated dealers', async () => {
      jest.spyOn(profileModel, 'find').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([mockProfile]),
      } as any);

      jest.spyOn(profileModel, 'countDocuments').mockResolvedValue(1);

      const result = await service.findAllDealers({ page: 1, limit: 20 });

      expect(result.dealers).toHaveLength(1);
      expect(result.total).toBe(1);
    });
  });

  describe('updateCreditLimit', () => {
    it('should update credit limit', async () => {
      const dealerProfile = {
        ...mockProfile,
        creditAccount: { ...mockProfile.creditAccount },
        creditLimitHistory: [...mockProfile.creditLimitHistory],
        save: jest.fn().mockResolvedValue(mockProfile),
      };

      jest
        .spyOn(profileModel, 'findById')
        .mockResolvedValue(dealerProfile as any);

      await service.updateCreditLimit(
        mockProfileId.toString(),
        mockAdminId.toString(),
        { creditLimit: 10000000, reason: 'Increased based on performance' },
      );

      expect(dealerProfile.save).toHaveBeenCalled();
    });

    it('should throw NotFoundException if dealer not found', async () => {
      jest.spyOn(profileModel, 'findById').mockResolvedValue(null);

      await expect(
        service.updateCreditLimit(
          mockProfileId.toString(),
          mockAdminId.toString(),
          { creditLimit: 10000000 },
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('suspendDealer', () => {
    it('should suspend dealer', async () => {
      const dealerProfile = {
        ...mockProfile,
        status: DealerStatus.ACTIVE,
        save: jest.fn().mockResolvedValue(mockProfile),
      };

      jest
        .spyOn(profileModel, 'findById')
        .mockResolvedValue(dealerProfile as any);

      await service.suspendDealer(
        mockProfileId.toString(),
        mockAdminId.toString(),
        { reason: 'Overdue payments' },
      );

      expect(dealerProfile.save).toHaveBeenCalled();
      expect(emailService.sendMail).toHaveBeenCalled();
    });

    it('should throw BadRequestException if already suspended', async () => {
      jest.spyOn(profileModel, 'findById').mockResolvedValue({
        ...mockProfile,
        status: DealerStatus.SUSPENDED,
      } as any);

      await expect(
        service.suspendDealer(
          mockProfileId.toString(),
          mockAdminId.toString(),
          { reason: 'test' },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('reactivateDealer', () => {
    it('should reactivate suspended dealer', async () => {
      const dealerProfile = {
        ...mockProfile,
        status: DealerStatus.SUSPENDED,
        save: jest.fn().mockResolvedValue(mockProfile),
      };

      jest
        .spyOn(profileModel, 'findById')
        .mockResolvedValue(dealerProfile as any);

      await service.reactivateDealer(
        mockProfileId.toString(),
        mockAdminId.toString(),
        {},
      );

      expect(dealerProfile.save).toHaveBeenCalled();
      expect(emailService.sendMail).toHaveBeenCalled();
    });

    it('should throw BadRequestException if not suspended', async () => {
      jest.spyOn(profileModel, 'findById').mockResolvedValue({
        ...mockProfile,
        status: DealerStatus.ACTIVE,
      } as any);

      await expect(
        service.reactivateDealer(
          mockProfileId.toString(),
          mockAdminId.toString(),
          {},
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('validateCreditForOrder', () => {
    it('should validate credit for order', async () => {
      const freshProfile = {
        ...mockProfile,
        creditAccount: {
          ...mockProfile.creditAccount,
          availableCredit: 5000000,
        },
      };
      jest
        .spyOn(profileModel, 'findOne')
        .mockResolvedValue(freshProfile as any);

      const result = await service.validateCreditForOrder(
        mockUserId.toString(),
        1000000,
      );

      expect(result.isValid).toBe(true);
      expect(result.availableCredit).toBe(5000000);
    });

    it('should return invalid if insufficient credit', async () => {
      jest.spyOn(profileModel, 'findOne').mockResolvedValue({
        ...mockProfile,
        creditAccount: {
          ...mockProfile.creditAccount,
          availableCredit: 100000,
        },
      } as any);

      const result = await service.validateCreditForOrder(
        mockUserId.toString(),
        1000000,
      );

      expect(result.isValid).toBe(false);
    });

    it('should return invalid if no dealer profile', async () => {
      jest.spyOn(profileModel, 'findOne').mockResolvedValue(null);

      const result = await service.validateCreditForOrder(
        mockUserId.toString(),
        1000000,
      );

      expect(result.isValid).toBe(false);
    });
  });

  describe('useCreditForOrder', () => {
    it('should use credit for order', async () => {
      const dealerProfile = {
        ...mockProfile,
        save: jest.fn().mockResolvedValue(mockProfile),
      };

      jest
        .spyOn(profileModel, 'findOne')
        .mockResolvedValue(dealerProfile as any);

      await service.useCreditForOrder(
        mockUserId.toString(),
        mockOrderId.toString(),
        1000000,
      );

      expect(dealerProfile.save).toHaveBeenCalled();
    });

    it('should throw BadRequestException if insufficient credit', async () => {
      jest.spyOn(profileModel, 'findOne').mockResolvedValue({
        ...mockProfile,
        creditAccount: {
          ...mockProfile.creditAccount,
          availableCredit: 100000,
        },
      } as any);

      await expect(
        service.useCreditForOrder(
          mockUserId.toString(),
          mockOrderId.toString(),
          1000000,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('releaseCreditForOrder', () => {
    it('should release credit for cancelled order', async () => {
      const dealerProfile = {
        ...mockProfile,
        creditAccount: {
          ...mockProfile.creditAccount,
          availableCredit: 4000000,
          outstandingBalance: 1000000,
        },
        save: jest.fn().mockResolvedValue(mockProfile),
      };

      jest
        .spyOn(profileModel, 'findOne')
        .mockResolvedValue(dealerProfile as any);

      await service.releaseCreditForOrder(mockUserId.toString(), 1000000);

      expect(dealerProfile.save).toHaveBeenCalled();
    });
  });

  describe('calculateDueDate', () => {
    it('should calculate due date for NET_30', () => {
      const dueDate = service.calculateDueDate(CreditTerms.NET_30);
      const expected = new Date();
      expected.setDate(expected.getDate() + 30);

      expect(dueDate.toDateString()).toBe(expected.toDateString());
    });

    it('should calculate due date for NET_60', () => {
      const dueDate = service.calculateDueDate(CreditTerms.NET_60);
      const expected = new Date();
      expected.setDate(expected.getDate() + 60);

      expect(dueDate.toDateString()).toBe(expected.toDateString());
    });
  });

  describe('recordPayment', () => {
    it('should throw NotFoundException if dealer not found', async () => {
      jest.spyOn(profileModel, 'findById').mockResolvedValue(null);

      await expect(
        service.recordPayment(
          mockProfileId.toString(),
          mockAdminId.toString(),
          {
            amount: 1000000,
            paymentMethod: DealerPaymentMethod.BANK_TRANSFER,
          },
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findPaymentsByDealer', () => {
    it('should return paginated payments', async () => {
      jest.spyOn(paymentModel, 'find').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([mockPayment]),
      } as any);

      jest.spyOn(paymentModel, 'countDocuments').mockResolvedValue(1);

      const result = await service.findPaymentsByDealer(
        mockProfileId.toString(),
        { page: 1, limit: 20 },
      );

      expect(result.payments).toHaveLength(1);
      expect(result.total).toBe(1);
    });
  });

  describe('getDealerStats', () => {
    it('should return dealer statistics', async () => {
      jest.spyOn(profileModel, 'countDocuments').mockResolvedValue(10);
      jest.spyOn(applicationModel, 'countDocuments').mockResolvedValue(5);
      jest
        .spyOn(profileModel, 'aggregate')
        .mockResolvedValue([
          { totalOutstanding: 5000000, totalOverdue: 1000000 },
        ]);

      const result = await service.getDealerStats();

      expect(result.totalDealers).toBe(10);
      expect(result.totalOutstanding).toBe(5000000);
      expect(result.totalOverdue).toBe(1000000);
    });
  });

  describe('getOverdueDealers', () => {
    it('should return dealers with overdue payments', async () => {
      jest.spyOn(profileModel, 'find').mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([mockProfile]),
      } as any);

      const result = await service.getOverdueDealers();

      expect(result).toHaveLength(1);
    });
  });
});
