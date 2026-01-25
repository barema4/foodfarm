import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { Role } from '../common/enums';
import type { UserDocument } from './schemas/user.schema';

describe('UsersController', () => {
  let controller: UsersController;

  const mockUserId = new Types.ObjectId();

  const mockUser = {
    _id: mockUserId,
    email: 'test@example.com',
    phone: '+256700000000',
    firstName: 'Test',
    lastName: 'User',
    roles: [Role.FARMER],
    isActive: true,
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
  } as unknown as UserDocument;

  const mockPaginatedResult = {
    data: [mockUser],
    meta: {
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    },
  };

  const mockUsersService = {
    findById: jest.fn(),
    findAll: jest.fn(),
    updateProfile: jest.fn(),
    updateBusinessDetails: jest.fn(),
    addAddress: jest.fn(),
    updateAddress: jest.fn(),
    removeAddress: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
      ],
    }).compile();

    controller = module.get<UsersController>(UsersController);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('Profile Endpoints', () => {
    describe('getProfile', () => {
      it('should return current user profile', async () => {
        const result = await controller.getProfile(mockUser);

        expect(result).toEqual(mockUser);
      });
    });

    describe('updateProfile', () => {
      it('should update user profile', async () => {
        const updateDto = { firstName: 'Updated' };
        mockUsersService.updateProfile.mockResolvedValue({
          ...mockUser,
          firstName: 'Updated',
        });

        const result = await controller.updateProfile(
          mockUserId.toString(),
          updateDto,
        );

        expect(result.firstName).toBe('Updated');
        expect(mockUsersService.updateProfile).toHaveBeenCalledWith(
          mockUserId.toString(),
          updateDto,
        );
      });
    });

    describe('updateBusinessDetails', () => {
      it('should update business details', async () => {
        const businessDto = {
          businessName: 'Test Farm',
          businessType: 'farm',
        };
        mockUsersService.updateBusinessDetails.mockResolvedValue({
          ...mockUser,
          businessDetails: businessDto,
        });

        const result = await controller.updateBusinessDetails(
          mockUserId.toString(),
          businessDto,
        );

        expect(result.businessDetails).toEqual(businessDto);
        expect(mockUsersService.updateBusinessDetails).toHaveBeenCalledWith(
          mockUserId.toString(),
          businessDto,
        );
      });
    });
  });

  describe('Address Endpoints', () => {
    describe('getAddresses', () => {
      it('should return user addresses', async () => {
        const result = await controller.getAddresses(mockUser);

        expect(result).toEqual(mockUser.addresses);
      });

      it('should return empty array if no addresses', async () => {
        const userWithoutAddresses = {
          ...mockUser,
          addresses: undefined,
        } as unknown as UserDocument;

        const result = await controller.getAddresses(userWithoutAddresses);

        expect(result).toEqual([]);
      });
    });

    describe('addAddress', () => {
      it('should add a new address', async () => {
        const addressDto = {
          label: 'Work',
          addressLine1: '456 Office Street',
          city: 'Kampala',
          district: 'Kampala',
          country: 'Uganda',
          isDefault: false,
        };
        mockUsersService.addAddress.mockResolvedValue({
          ...mockUser,
          addresses: [...mockUser.addresses, addressDto],
        });

        const result = await controller.addAddress(
          mockUserId.toString(),
          addressDto,
        );

        expect(result.addresses.length).toBe(2);
        expect(mockUsersService.addAddress).toHaveBeenCalledWith(
          mockUserId.toString(),
          addressDto,
        );
      });
    });

    describe('updateAddress', () => {
      it('should update address by index', async () => {
        const updateAddressDto = { label: 'Updated Home' };
        mockUsersService.updateAddress.mockResolvedValue({
          ...mockUser,
          addresses: [{ ...mockUser.addresses[0], label: 'Updated Home' }],
        });

        const result = await controller.updateAddress(
          mockUserId.toString(),
          0,
          updateAddressDto,
        );

        expect(result.addresses[0].label).toBe('Updated Home');
        expect(mockUsersService.updateAddress).toHaveBeenCalledWith(
          mockUserId.toString(),
          0,
          updateAddressDto,
        );
      });
    });

    describe('removeAddress', () => {
      it('should remove address by index', async () => {
        mockUsersService.removeAddress.mockResolvedValue({
          ...mockUser,
          addresses: [],
        });

        const result = await controller.removeAddress(mockUserId.toString(), 0);

        expect(result.addresses.length).toBe(0);
        expect(mockUsersService.removeAddress).toHaveBeenCalledWith(
          mockUserId.toString(),
          0,
        );
      });
    });
  });

  describe('Admin Endpoints', () => {
    describe('getAllUsers', () => {
      it('should return paginated users', async () => {
        mockUsersService.findAll.mockResolvedValue(mockPaginatedResult);

        const result = await controller.getAllUsers({ page: 1, limit: 10 });

        expect(result).toEqual(mockPaginatedResult);
        expect(mockUsersService.findAll).toHaveBeenCalledWith({
          page: 1,
          limit: 10,
        });
      });

      it('should pass search parameter', async () => {
        mockUsersService.findAll.mockResolvedValue(mockPaginatedResult);

        await controller.getAllUsers({ page: 1, limit: 10, search: 'test' });

        expect(mockUsersService.findAll).toHaveBeenCalledWith({
          page: 1,
          limit: 10,
          search: 'test',
        });
      });

      it('should pass sort parameters', async () => {
        mockUsersService.findAll.mockResolvedValue(mockPaginatedResult);

        await controller.getAllUsers({
          page: 1,
          limit: 10,
          sortBy: 'firstName',
          sortOrder: 'asc',
        });

        expect(mockUsersService.findAll).toHaveBeenCalledWith({
          page: 1,
          limit: 10,
          sortBy: 'firstName',
          sortOrder: 'asc',
        });
      });
    });

    describe('getUserById', () => {
      it('should return user by ID', async () => {
        mockUsersService.findById.mockResolvedValue(mockUser);

        const result = await controller.getUserById(mockUserId.toString());

        expect(result).toEqual(mockUser);
        expect(mockUsersService.findById).toHaveBeenCalledWith(
          mockUserId.toString(),
        );
      });

      it('should throw NotFoundException if user not found', async () => {
        mockUsersService.findById.mockResolvedValue(null);

        await expect(controller.getUserById('nonexistent-id')).rejects.toThrow(
          NotFoundException,
        );
      });
    });
  });
});
