import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Types } from 'mongoose';
import { JwtStrategy } from './jwt.strategy';
import { AuthService } from '../auth.service';
import { Role } from '../../common/enums';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;

  const mockUserId = new Types.ObjectId();

  const mockUser = {
    _id: mockUserId,
    email: 'test@example.com',
    firstName: 'Test',
    lastName: 'User',
    roles: [Role.FARMER],
    isActive: true,
  };

  const mockAuthService = {
    validateUser: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn().mockReturnValue('test-jwt-secret'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        { provide: AuthService, useValue: mockAuthService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    strategy = module.get<JwtStrategy>(JwtStrategy);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(strategy).toBeDefined();
  });

  describe('constructor', () => {
    it('should throw error if JWT_SECRET is not defined', () => {
      const configWithoutSecret = {
        get: jest.fn().mockReturnValue(undefined),
      };

      expect(() => {
        new JwtStrategy(
          configWithoutSecret as unknown as ConfigService,
          mockAuthService as unknown as AuthService,
        );
      }).toThrow('JWT_SECRET is not defined');
    });
  });

  describe('validate', () => {
    const payload = {
      sub: mockUserId.toString(),
      email: 'test@example.com',
      roles: [Role.FARMER],
    };

    it('should return user for valid payload', async () => {
      mockAuthService.validateUser.mockResolvedValue(mockUser);

      const result = await strategy.validate(payload);

      expect(result).toEqual(mockUser);
      expect(mockAuthService.validateUser).toHaveBeenCalledWith(payload);
    });

    it('should throw UnauthorizedException if user not found', async () => {
      mockAuthService.validateUser.mockResolvedValue(null);

      await expect(strategy.validate(payload)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
