import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ConflictException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UsersService } from './users.service';
import { User, UserDocument } from './schemas/user.schema';
import { Otp, OtpPurpose } from './schemas/otp.schema';
import { Role } from '../common/enums';

jest.mock('bcrypt');

describe('UsersService', () => {
  let service: UsersService;
  let userModel: Model<UserDocument>;

  const mockUserId = new Types.ObjectId();

  const mockUser = {
    _id: mockUserId,
    email: 'test@example.com',
    phone: '+256700000000',
    firstName: 'Test',
    lastName: 'User',
    password: 'hashedPassword',
    roles: [Role.FARMER],
    isActive: true,
    isEmailVerified: false,
    isPhoneVerified: false,
    addresses: [
      {
        label: 'Home',
        addressLine1: '123 Farm Road',
        city: 'Kampala',
        district: 'Kampala',
        country: 'Uganda',
        isDefault: true,
      },
    ],
    businessDetails: null,
    save: jest.fn().mockResolvedValue(this),
  };

  const mockOtp = {
    _id: new Types.ObjectId(),
    identifier: 'test@example.com',
    code: '123456',
    purpose: OtpPurpose.REGISTRATION,
    isUsed: false,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    save: jest.fn(),
  };

  const mockUserModel = {
    new: jest.fn().mockResolvedValue(mockUser),
    constructor: jest.fn().mockResolvedValue(mockUser),
    findOne: jest.fn(),
    findById: jest.fn(),
    find: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    countDocuments: jest.fn(),
    create: jest.fn(),
  };

  const mockOtpModel = {
    new: jest.fn().mockResolvedValue(mockOtp),
    constructor: jest.fn().mockResolvedValue(mockOtp),
    findOne: jest.fn(),
    updateMany: jest.fn(),
    updateOne: jest.fn(),
    create: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getModelToken(User.name),
          useValue: mockUserModel,
        },
        {
          provide: getModelToken(Otp.name),
          useValue: mockOtpModel,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    userModel = module.get<Model<UserDocument>>(getModelToken(User.name));

    jest.clearAllMocks();

    (bcrypt.hash as jest.Mock).mockResolvedValue('hashedPassword');
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const createUserData = {
      firstName: 'Test',
      lastName: 'User',
      email: 'test@example.com',
      password: 'password123',
    };

    it('should create a new user with email', async () => {
      mockUserModel.findOne.mockResolvedValue(null);

      const mockSave = jest.fn().mockResolvedValue(mockUser);
      jest.spyOn(userModel, 'constructor' as any).mockImplementation(() => ({
        save: mockSave,
      }));

      // We need to mock the class instantiation
      const MockUserModelClass = function (this: any, data: any) {
        Object.assign(this, data);
        this.save = mockSave;
        return this;
      } as any;
      MockUserModelClass.findOne = mockUserModel.findOne;
      MockUserModelClass.findById = mockUserModel.findById;
      MockUserModelClass.find = mockUserModel.find;
      MockUserModelClass.findByIdAndUpdate = mockUserModel.findByIdAndUpdate;
      MockUserModelClass.countDocuments = mockUserModel.countDocuments;

      const moduleRef = await Test.createTestingModule({
        providers: [
          UsersService,
          {
            provide: getModelToken(User.name),
            useValue: MockUserModelClass,
          },
          {
            provide: getModelToken(Otp.name),
            useValue: mockOtpModel,
          },
        ],
      }).compile();

      const testService = moduleRef.get<UsersService>(UsersService);
      MockUserModelClass.findOne.mockResolvedValue(null);

      const result = await testService.create(createUserData);

      expect(result).toBeDefined();
      expect(bcrypt.hash).toHaveBeenCalledWith('password123', 10);
    });

    it('should throw ConflictException if email already exists', async () => {
      mockUserModel.findOne.mockResolvedValue(mockUser);

      await expect(service.create(createUserData)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should throw ConflictException if phone already exists', async () => {
      mockUserModel.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockUser);

      await expect(
        service.create({
          ...createUserData,
          phone: '+256700000000',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findByEmail', () => {
    it('should find user by email', async () => {
      const mockSelect = jest.fn().mockResolvedValue(mockUser);
      mockUserModel.findOne.mockReturnValue({ select: mockSelect });

      const result = await service.findByEmail('test@example.com');

      expect(result).toEqual(mockUser);
      expect(mockUserModel.findOne).toHaveBeenCalledWith({
        email: 'test@example.com',
      });
    });

    it('should return null if user not found', async () => {
      const mockSelect = jest.fn().mockResolvedValue(null);
      mockUserModel.findOne.mockReturnValue({ select: mockSelect });

      const result = await service.findByEmail('nonexistent@example.com');

      expect(result).toBeNull();
    });
  });

  describe('findByPhone', () => {
    it('should find user by phone', async () => {
      const mockSelect = jest.fn().mockResolvedValue(mockUser);
      mockUserModel.findOne.mockReturnValue({ select: mockSelect });

      const result = await service.findByPhone('+256700000000');

      expect(result).toEqual(mockUser);
      expect(mockUserModel.findOne).toHaveBeenCalledWith({
        phone: '+256700000000',
      });
    });
  });

  describe('findByEmailOrPhone', () => {
    it('should find user by email or phone', async () => {
      const mockSelect = jest.fn().mockResolvedValue(mockUser);
      mockUserModel.findOne.mockReturnValue({ select: mockSelect });

      const result = await service.findByEmailOrPhone('test@example.com');

      expect(result).toEqual(mockUser);
      expect(mockUserModel.findOne).toHaveBeenCalledWith({
        $or: [{ email: 'test@example.com' }, { phone: 'test@example.com' }],
      });
    });
  });

  describe('findById', () => {
    it('should find user by ID', async () => {
      mockUserModel.findById.mockResolvedValue(mockUser);

      const result = await service.findById(mockUserId.toString());

      expect(result).toEqual(mockUser);
      expect(mockUserModel.findById).toHaveBeenCalledWith(
        mockUserId.toString(),
      );
    });

    it('should return null if user not found', async () => {
      mockUserModel.findById.mockResolvedValue(null);

      const result = await service.findById('nonexistent-id');

      expect(result).toBeNull();
    });
  });

  describe('findAll', () => {
    it('should return paginated users', async () => {
      const mockExec = jest.fn().mockResolvedValue([mockUser]);
      const mockLimit = jest.fn().mockReturnValue({ exec: mockExec });
      const mockSkip = jest.fn().mockReturnValue({ limit: mockLimit });
      const mockSort = jest.fn().mockReturnValue({ skip: mockSkip });
      mockUserModel.find.mockReturnValue({ sort: mockSort });
      mockUserModel.countDocuments.mockResolvedValue(1);

      const result = await service.findAll({ page: 1, limit: 10 });

      expect(result.data).toEqual([mockUser]);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(10);
    });

    it('should handle search parameter', async () => {
      const mockExec = jest.fn().mockResolvedValue([mockUser]);
      const mockLimit = jest.fn().mockReturnValue({ exec: mockExec });
      const mockSkip = jest.fn().mockReturnValue({ limit: mockLimit });
      const mockSort = jest.fn().mockReturnValue({ skip: mockSkip });
      mockUserModel.find.mockReturnValue({ sort: mockSort });
      mockUserModel.countDocuments.mockResolvedValue(1);

      await service.findAll({ page: 1, limit: 10, search: 'test' });

      expect(mockUserModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          $or: expect.arrayContaining([
            { firstName: { $regex: 'test', $options: 'i' } },
          ]),
        }),
      );
    });

    it('should handle custom sort', async () => {
      const mockExec = jest.fn().mockResolvedValue([mockUser]);
      const mockLimit = jest.fn().mockReturnValue({ exec: mockExec });
      const mockSkip = jest.fn().mockReturnValue({ limit: mockLimit });
      const mockSort = jest.fn().mockReturnValue({ skip: mockSkip });
      mockUserModel.find.mockReturnValue({ sort: mockSort });
      mockUserModel.countDocuments.mockResolvedValue(1);

      await service.findAll({
        page: 1,
        limit: 10,
        sortBy: 'firstName',
        sortOrder: 'asc',
      });

      expect(mockSort).toHaveBeenCalledWith({ firstName: 1 });
    });
  });

  describe('findByIdWithPassword', () => {
    it('should find user by ID with password', async () => {
      const mockSelect = jest.fn().mockResolvedValue(mockUser);
      mockUserModel.findById.mockReturnValue({ select: mockSelect });

      const result = await service.findByIdWithPassword(mockUserId.toString());

      expect(result).toEqual(mockUser);
      expect(mockSelect).toHaveBeenCalledWith('+password');
    });
  });

  describe('updateRefreshToken', () => {
    it('should update refresh token', async () => {
      mockUserModel.findByIdAndUpdate.mockResolvedValue(mockUser);

      await service.updateRefreshToken(mockUserId.toString(), 'new-token');

      expect(bcrypt.hash).toHaveBeenCalledWith('new-token', 10);
      expect(mockUserModel.findByIdAndUpdate).toHaveBeenCalledWith(
        mockUserId.toString(),
        { refreshToken: 'hashedPassword' },
      );
    });

    it('should set refresh token to null', async () => {
      mockUserModel.findByIdAndUpdate.mockResolvedValue(mockUser);

      await service.updateRefreshToken(mockUserId.toString(), null);

      expect(mockUserModel.findByIdAndUpdate).toHaveBeenCalledWith(
        mockUserId.toString(),
        { refreshToken: null },
      );
    });
  });

  describe('updateLastLogin', () => {
    it('should update last login timestamp', async () => {
      mockUserModel.findByIdAndUpdate.mockResolvedValue(mockUser);

      await service.updateLastLogin(mockUserId.toString());

      expect(mockUserModel.findByIdAndUpdate).toHaveBeenCalledWith(
        mockUserId.toString(),
        { lastLoginAt: expect.any(Date) },
      );
    });
  });

  describe('verifyEmail', () => {
    it('should verify email', async () => {
      mockUserModel.findByIdAndUpdate.mockResolvedValue(mockUser);

      await service.verifyEmail(mockUserId.toString());

      expect(mockUserModel.findByIdAndUpdate).toHaveBeenCalledWith(
        mockUserId.toString(),
        { isEmailVerified: true },
      );
    });
  });

  describe('verifyPhone', () => {
    it('should verify phone', async () => {
      mockUserModel.findByIdAndUpdate.mockResolvedValue(mockUser);

      await service.verifyPhone(mockUserId.toString());

      expect(mockUserModel.findByIdAndUpdate).toHaveBeenCalledWith(
        mockUserId.toString(),
        { isPhoneVerified: true },
      );
    });
  });

  describe('updatePassword', () => {
    it('should update password', async () => {
      mockUserModel.findByIdAndUpdate.mockResolvedValue(mockUser);

      await service.updatePassword(mockUserId.toString(), 'newPassword123');

      expect(bcrypt.hash).toHaveBeenCalledWith('newPassword123', 10);
      expect(mockUserModel.findByIdAndUpdate).toHaveBeenCalledWith(
        mockUserId.toString(),
        { password: 'hashedPassword' },
      );
    });
  });

  describe('updateProfile', () => {
    it('should update profile', async () => {
      mockUserModel.findByIdAndUpdate.mockResolvedValue({
        ...mockUser,
        firstName: 'Updated',
      });

      const result = await service.updateProfile(mockUserId.toString(), {
        firstName: 'Updated',
      });

      expect(result.firstName).toBe('Updated');
      expect(mockUserModel.findByIdAndUpdate).toHaveBeenCalledWith(
        mockUserId.toString(),
        { $set: { firstName: 'Updated' } },
        { new: true },
      );
    });

    it('should throw NotFoundException if user not found', async () => {
      mockUserModel.findByIdAndUpdate.mockResolvedValue(null);

      await expect(
        service.updateProfile(mockUserId.toString(), { firstName: 'Updated' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('addAddress', () => {
    it('should add address', async () => {
      const newAddress = {
        label: 'Work',
        addressLine1: '456 Office Street',
        city: 'Kampala',
        district: 'Kampala',
        country: 'Uganda',
        isDefault: false,
      };
      mockUserModel.findByIdAndUpdate.mockResolvedValue({
        ...mockUser,
        addresses: [...mockUser.addresses, newAddress],
      });

      const result = await service.addAddress(
        mockUserId.toString(),
        newAddress,
      );

      expect(result.addresses.length).toBe(2);
      expect(mockUserModel.findByIdAndUpdate).toHaveBeenCalledWith(
        mockUserId.toString(),
        { $push: { addresses: newAddress } },
        { new: true },
      );
    });

    it('should unset other default addresses when adding default address', async () => {
      const newAddress = {
        label: 'Work',
        addressLine1: '456 Office Street',
        city: 'Kampala',
        district: 'Kampala',
        country: 'Uganda',
        isDefault: true,
      };
      mockUserModel.findByIdAndUpdate
        .mockResolvedValueOnce(mockUser)
        .mockResolvedValueOnce({
          ...mockUser,
          addresses: [...mockUser.addresses, newAddress],
        });

      await service.addAddress(mockUserId.toString(), newAddress);

      expect(mockUserModel.findByIdAndUpdate).toHaveBeenNthCalledWith(
        1,
        mockUserId.toString(),
        { $set: { 'addresses.$[].isDefault': false } },
      );
    });

    it('should throw NotFoundException if user not found', async () => {
      mockUserModel.findByIdAndUpdate.mockResolvedValue(null);

      await expect(
        service.addAddress(mockUserId.toString(), {
          label: 'Work',
          addressLine1: '456 Office Street',
          city: 'Kampala',
          district: 'Kampala',
          country: 'Uganda',
          isDefault: false,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateAddress', () => {
    it('should update address by index', async () => {
      mockUserModel.findByIdAndUpdate.mockResolvedValue({
        ...mockUser,
        addresses: [{ ...mockUser.addresses[0], label: 'Updated Home' }],
      });

      await service.updateAddress(mockUserId.toString(), 0, {
        label: 'Updated Home',
      });

      expect(mockUserModel.findByIdAndUpdate).toHaveBeenCalledWith(
        mockUserId.toString(),
        { $set: { 'addresses.0.label': 'Updated Home' } },
        { new: true },
      );
    });

    it('should throw NotFoundException if user not found', async () => {
      mockUserModel.findByIdAndUpdate.mockResolvedValue(null);

      await expect(
        service.updateAddress(mockUserId.toString(), 0, { label: 'Updated' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('removeAddress', () => {
    it('should remove address by index', async () => {
      const userWithAddresses = {
        ...mockUser,
        addresses: [...mockUser.addresses],
        save: jest.fn().mockResolvedValue({
          ...mockUser,
          addresses: [],
        }),
      };
      mockUserModel.findById.mockResolvedValue(userWithAddresses);

      await service.removeAddress(mockUserId.toString(), 0);

      expect(userWithAddresses.save).toHaveBeenCalled();
    });

    it('should throw NotFoundException if user not found', async () => {
      mockUserModel.findById.mockResolvedValue(null);

      await expect(
        service.removeAddress(mockUserId.toString(), 0),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateBusinessDetails', () => {
    const businessDetails = {
      businessName: 'Test Farm',
      businessType: 'farm',
      registrationNumber: '12345',
    };

    it('should update business details', async () => {
      mockUserModel.findByIdAndUpdate.mockResolvedValue({
        ...mockUser,
        businessDetails,
      });

      const result = await service.updateBusinessDetails(
        mockUserId.toString(),
        businessDetails,
      );

      expect(result.businessDetails).toEqual(businessDetails);
      expect(mockUserModel.findByIdAndUpdate).toHaveBeenCalledWith(
        mockUserId.toString(),
        { $set: { businessDetails } },
        { new: true },
      );
    });

    it('should throw NotFoundException if user not found', async () => {
      mockUserModel.findByIdAndUpdate.mockResolvedValue(null);

      await expect(
        service.updateBusinessDetails(mockUserId.toString(), businessDetails),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('createOtp', () => {
    it('should create OTP', async () => {
      mockOtpModel.updateMany.mockResolvedValue({ modifiedCount: 0 });

      const MockOtpModelClass = function (this: any, data: any) {
        Object.assign(this, data);
        this.save = jest.fn().mockResolvedValue(this);
        return this;
      } as any;
      MockOtpModelClass.updateMany = mockOtpModel.updateMany;
      MockOtpModelClass.findOne = mockOtpModel.findOne;
      MockOtpModelClass.updateOne = mockOtpModel.updateOne;

      const moduleRef = await Test.createTestingModule({
        providers: [
          UsersService,
          {
            provide: getModelToken(User.name),
            useValue: mockUserModel,
          },
          {
            provide: getModelToken(Otp.name),
            useValue: MockOtpModelClass,
          },
        ],
      }).compile();

      const testService = moduleRef.get<UsersService>(UsersService);

      const result = await testService.createOtp(
        'test@example.com',
        OtpPurpose.REGISTRATION,
      );

      expect(result).toHaveLength(6);
      expect(MockOtpModelClass.updateMany).toHaveBeenCalled();
    });

    it('should invalidate existing OTPs', async () => {
      mockOtpModel.updateMany.mockResolvedValue({ modifiedCount: 1 });

      const MockOtpModelClass = function (this: any, data: any) {
        Object.assign(this, data);
        this.save = jest.fn().mockResolvedValue(this);
        return this;
      } as any;
      MockOtpModelClass.updateMany = mockOtpModel.updateMany;
      MockOtpModelClass.findOne = mockOtpModel.findOne;
      MockOtpModelClass.updateOne = mockOtpModel.updateOne;

      const moduleRef = await Test.createTestingModule({
        providers: [
          UsersService,
          {
            provide: getModelToken(User.name),
            useValue: mockUserModel,
          },
          {
            provide: getModelToken(Otp.name),
            useValue: MockOtpModelClass,
          },
        ],
      }).compile();

      const testService = moduleRef.get<UsersService>(UsersService);

      await testService.createOtp('test@example.com', OtpPurpose.REGISTRATION);

      expect(MockOtpModelClass.updateMany).toHaveBeenCalledWith(
        {
          identifier: 'test@example.com',
          purpose: OtpPurpose.REGISTRATION,
          isUsed: false,
        },
        { isUsed: true },
      );
    });
  });

  describe('verifyOtp', () => {
    it('should verify valid OTP', async () => {
      const otpWithSave = {
        ...mockOtp,
        save: jest.fn().mockResolvedValue(mockOtp),
      };
      mockOtpModel.findOne.mockResolvedValue(otpWithSave);

      const result = await service.verifyOtp(
        'test@example.com',
        '123456',
        OtpPurpose.REGISTRATION,
      );

      expect(result).toBe(true);
      expect(otpWithSave.isUsed).toBe(true);
      expect(otpWithSave.save).toHaveBeenCalled();
    });

    it('should return false for invalid OTP', async () => {
      mockOtpModel.findOne.mockResolvedValue(null);
      mockOtpModel.updateOne.mockResolvedValue({ modifiedCount: 1 });

      const result = await service.verifyOtp(
        'test@example.com',
        'wrong-code',
        OtpPurpose.REGISTRATION,
      );

      expect(result).toBe(false);
      expect(mockOtpModel.updateOne).toHaveBeenCalledWith(
        {
          identifier: 'test@example.com',
          purpose: OtpPurpose.REGISTRATION,
          isUsed: false,
        },
        { $inc: { attempts: 1 } },
      );
    });
  });

  describe('checkIdentifierExists', () => {
    it('should return true if identifier exists', async () => {
      mockUserModel.findOne.mockResolvedValue(mockUser);

      const result = await service.checkIdentifierExists('test@example.com');

      expect(result).toBe(true);
    });

    it('should return false if identifier does not exist', async () => {
      mockUserModel.findOne.mockResolvedValue(null);

      const result = await service.checkIdentifierExists(
        'nonexistent@example.com',
      );

      expect(result).toBe(false);
    });
  });
});
