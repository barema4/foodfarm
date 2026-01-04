import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { Types } from 'mongoose';
import { Request } from 'express';
import { JwtRefreshStrategy } from './jwt-refresh.strategy';
import { Role } from '../../common/enums';

describe('JwtRefreshStrategy', () => {
  let strategy: JwtRefreshStrategy;

  const mockConfigService = {
    get: jest.fn().mockReturnValue('test-refresh-secret'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtRefreshStrategy,
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    strategy = module.get<JwtRefreshStrategy>(JwtRefreshStrategy);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(strategy).toBeDefined();
  });

  describe('constructor', () => {
    it('should throw error if JWT_REFRESH_SECRET is not defined', () => {
      const configWithoutSecret = {
        get: jest.fn().mockReturnValue(undefined),
      };

      expect(() => {
        new JwtRefreshStrategy(configWithoutSecret as unknown as ConfigService);
      }).toThrow('JWT_REFRESH_SECRET is not defined');
    });
  });

  describe('validate', () => {
    const mockUserId = new Types.ObjectId();
    const payload = {
      sub: mockUserId.toString(),
      email: 'test@example.com',
      roles: [Role.FARMER],
    };

    it('should return payload with refresh token', async () => {
      const mockRequest = {
        get: jest.fn().mockReturnValue('Bearer test-refresh-token'),
      };

      const result = await strategy.validate(
        mockRequest as unknown as Request,
        payload,
      );

      expect(result).toEqual({
        ...payload,
        refreshToken: 'test-refresh-token',
      });
    });

    it('should handle missing Authorization header', async () => {
      const mockRequest = {
        get: jest.fn().mockReturnValue(undefined),
      };

      const result = await strategy.validate(
        mockRequest as unknown as Request,
        payload,
      );

      expect(result).toEqual({
        ...payload,
        refreshToken: undefined,
      });
    });
  });
});
