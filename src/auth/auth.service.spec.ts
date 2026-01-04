import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import {
  UnauthorizedException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Types } from 'mongoose';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { EmailService } from '../email';
import { OtpPurpose } from '../users/schemas/otp.schema';
import { Role } from '../common/enums';

jest.mock('bcrypt');

describe('AuthService', () => {
  let service: AuthService;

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
    refreshToken: 'hashedRefreshToken',
    toObject: jest.fn().mockReturnValue({
      _id: mockUserId,
      email: 'test@example.com',
      phone: '+256700000000',
      firstName: 'Test',
      lastName: 'User',
      password: 'hashedPassword',
      refreshToken: 'hashedRefreshToken',
      roles: [Role.FARMER],
    }),
  };

  const mockUsersService = {
    create: jest.fn(),
    findByEmailOrPhone: jest.fn(),
    findById: jest.fn(),
    findByIdWithPassword: jest.fn(),
    updateRefreshToken: jest.fn(),
    updateLastLogin: jest.fn(),
    updatePassword: jest.fn(),
    createOtp: jest.fn(),
    verifyOtp: jest.fn(),
    checkIdentifierExists: jest.fn(),
  };

  const mockJwtService = {
    signAsync: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn(),
  };

  const mockEmailService = {
    sendOtpEmail: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: EmailService, useValue: mockEmailService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);

    jest.clearAllMocks();

    mockConfigService.get.mockImplementation((key: string) => {
      const config: Record<string, string> = {
        JWT_SECRET: 'test-secret',
        JWT_REFRESH_SECRET: 'test-refresh-secret',
        JWT_EXPIRES_IN: '15m',
        JWT_REFRESH_EXPIRES_IN: '7d',
        NODE_ENV: 'test',
      };
      return config[key];
    });

    mockJwtService.signAsync.mockResolvedValue('mock-token');
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('register', () => {
    const registerDto = {
      email: 'test@example.com',
      firstName: 'Test',
      lastName: 'User',
      password: 'password123',
    };

    it('should register a new user with email', async () => {
      mockUsersService.create.mockResolvedValue(mockUser);
      mockUsersService.updateRefreshToken.mockResolvedValue(undefined);

      const result = await service.register(registerDto);

      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(mockUsersService.create).toHaveBeenCalled();
    });

    it('should register a new user with phone', async () => {
      const phoneRegisterDto = {
        phone: '+256700000000',
        firstName: 'Test',
        lastName: 'User',
        password: 'password123',
      };
      mockUsersService.create.mockResolvedValue(mockUser);
      mockUsersService.updateRefreshToken.mockResolvedValue(undefined);

      const result = await service.register(phoneRegisterDto);

      expect(result).toHaveProperty('user');
      expect(mockUsersService.create).toHaveBeenCalled();
    });

    it('should throw BadRequestException if neither email nor phone provided', async () => {
      const invalidDto = {
        firstName: 'Test',
        lastName: 'User',
        password: 'password123',
      };

      await expect(
        service.register(
          invalidDto as unknown as Parameters<typeof service.register>[0],
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('initiateRegistration', () => {
    it('should initiate registration with email', async () => {
      mockUsersService.checkIdentifierExists.mockResolvedValue(false);
      mockUsersService.createOtp.mockResolvedValue('123456');
      mockEmailService.sendOtpEmail.mockResolvedValue(true);

      const result = await service.initiateRegistration({
        email: 'test@example.com',
      });

      expect(result.message).toContain('OTP sent');
      expect(result.identifier).toBe('test@example.com');
      expect(mockEmailService.sendOtpEmail).toHaveBeenCalledWith(
        'test@example.com',
        '123456',
        'registration',
      );
    });

    it('should initiate registration with phone', async () => {
      mockUsersService.checkIdentifierExists.mockResolvedValue(false);
      mockUsersService.createOtp.mockResolvedValue('123456');

      const result = await service.initiateRegistration({
        phone: '+256700000000',
      });

      expect(result.message).toContain('OTP sent');
      expect(result.identifier).toBe('+256700000000');
      expect(mockEmailService.sendOtpEmail).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException if neither email nor phone provided', async () => {
      await expect(
        service.initiateRegistration(
          {} as unknown as Parameters<typeof service.initiateRegistration>[0],
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException if identifier already exists', async () => {
      mockUsersService.checkIdentifierExists.mockResolvedValue(true);

      await expect(
        service.initiateRegistration({ email: 'test@example.com' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should include OTP in response in non-production environment', async () => {
      mockUsersService.checkIdentifierExists.mockResolvedValue(false);
      mockUsersService.createOtp.mockResolvedValue('123456');
      mockEmailService.sendOtpEmail.mockResolvedValue(true);

      const result = await service.initiateRegistration({
        email: 'test@example.com',
      });

      expect(result.otpCode).toBe('123456');
    });
  });

  describe('completeRegistration', () => {
    const completeDto = {
      identifier: 'test@example.com',
      otpCode: '123456',
      firstName: 'Test',
      lastName: 'User',
      password: 'password123',
      role: Role.FARMER,
    };

    it('should complete registration with valid OTP', async () => {
      mockUsersService.verifyOtp.mockResolvedValue(true);
      mockUsersService.create.mockResolvedValue(mockUser);
      mockUsersService.updateRefreshToken.mockResolvedValue(undefined);

      const result = await service.completeRegistration(completeDto);

      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('accessToken');
      expect(mockUsersService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'test@example.com',
          isEmailVerified: true,
        }),
      );
    });

    it('should complete registration with phone identifier', async () => {
      const phoneDto = { ...completeDto, identifier: '+256700000000' };
      mockUsersService.verifyOtp.mockResolvedValue(true);
      mockUsersService.create.mockResolvedValue(mockUser);
      mockUsersService.updateRefreshToken.mockResolvedValue(undefined);

      await service.completeRegistration(phoneDto);

      expect(mockUsersService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          phone: '+256700000000',
          isPhoneVerified: true,
        }),
      );
    });

    it('should throw BadRequestException for invalid OTP', async () => {
      mockUsersService.verifyOtp.mockResolvedValue(false);

      await expect(service.completeRegistration(completeDto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('login', () => {
    const loginDto = {
      email: 'test@example.com',
      password: 'password123',
    };

    it('should login with valid credentials', async () => {
      mockUsersService.findByEmailOrPhone.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockUsersService.updateLastLogin.mockResolvedValue(undefined);
      mockUsersService.updateRefreshToken.mockResolvedValue(undefined);

      const result = await service.login(loginDto);

      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });

    it('should login with phone', async () => {
      const phoneLoginDto = {
        phone: '+256700000000',
        password: 'password123',
      };
      mockUsersService.findByEmailOrPhone.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockUsersService.updateLastLogin.mockResolvedValue(undefined);
      mockUsersService.updateRefreshToken.mockResolvedValue(undefined);

      const result = await service.login(phoneLoginDto);

      expect(result).toHaveProperty('user');
    });

    it('should throw BadRequestException if neither email nor phone provided', async () => {
      await expect(
        service.login({ password: 'password123' } as unknown as Parameters<
          typeof service.login
        >[0]),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw UnauthorizedException if user not found', async () => {
      mockUsersService.findByEmailOrPhone.mockResolvedValue(null);

      await expect(service.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException if account is deactivated', async () => {
      mockUsersService.findByEmailOrPhone.mockResolvedValue({
        ...mockUser,
        isActive: false,
      });

      await expect(service.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException for invalid password', async () => {
      mockUsersService.findByEmailOrPhone.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(service.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('logout', () => {
    it('should logout successfully', async () => {
      mockUsersService.updateRefreshToken.mockResolvedValue(undefined);

      const result = await service.logout(mockUserId.toString());

      expect(result.message).toBe('Logged out successfully');
      expect(mockUsersService.updateRefreshToken).toHaveBeenCalledWith(
        mockUserId.toString(),
        null,
      );
    });
  });

  describe('refreshTokens', () => {
    it('should refresh tokens with valid refresh token', async () => {
      mockUsersService.findById.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockUsersService.updateRefreshToken.mockResolvedValue(undefined);

      const result = await service.refreshTokens(
        mockUserId.toString(),
        'valid-refresh-token',
      );

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });

    it('should throw UnauthorizedException if user not found', async () => {
      mockUsersService.findById.mockResolvedValue(null);

      await expect(
        service.refreshTokens(mockUserId.toString(), 'token'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if no stored refresh token', async () => {
      mockUsersService.findById.mockResolvedValue({
        ...mockUser,
        refreshToken: null,
      });

      await expect(
        service.refreshTokens(mockUserId.toString(), 'token'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if refresh token is invalid', async () => {
      mockUsersService.findById.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.refreshTokens(mockUserId.toString(), 'invalid-token'),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('requestPasswordReset', () => {
    it('should request password reset for existing user', async () => {
      mockUsersService.findByEmailOrPhone.mockResolvedValue(mockUser);
      mockUsersService.createOtp.mockResolvedValue('123456');
      mockEmailService.sendOtpEmail.mockResolvedValue(true);

      const result = await service.requestPasswordReset({
        email: 'test@example.com',
      });

      expect(result.message).toContain('OTP sent');
      expect(mockEmailService.sendOtpEmail).toHaveBeenCalledWith(
        'test@example.com',
        '123456',
        'password_reset',
      );
    });

    it('should return success message even if user not found', async () => {
      mockUsersService.findByEmailOrPhone.mockResolvedValue(null);

      const result = await service.requestPasswordReset({
        email: 'nonexistent@example.com',
      });

      expect(result.message).toContain('If an account exists');
    });

    it('should throw BadRequestException if neither email nor phone provided', async () => {
      await expect(
        service.requestPasswordReset(
          {} as unknown as Parameters<typeof service.requestPasswordReset>[0],
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should request password reset with phone', async () => {
      mockUsersService.findByEmailOrPhone.mockResolvedValue(mockUser);
      mockUsersService.createOtp.mockResolvedValue('123456');

      const result = await service.requestPasswordReset({
        phone: '+256700000000',
      });

      expect(result.message).toContain('OTP sent');
      expect(mockEmailService.sendOtpEmail).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    const resetDto = {
      identifier: 'test@example.com',
      otpCode: '123456',
      newPassword: 'newPassword123',
    };

    it('should reset password with valid OTP', async () => {
      mockUsersService.verifyOtp.mockResolvedValue(true);
      mockUsersService.findByEmailOrPhone.mockResolvedValue(mockUser);
      mockUsersService.updatePassword.mockResolvedValue(undefined);
      mockUsersService.updateRefreshToken.mockResolvedValue(undefined);

      const result = await service.resetPassword(resetDto);

      expect(result.message).toBe('Password reset successfully');
      expect(mockUsersService.updatePassword).toHaveBeenCalled();
      expect(mockUsersService.updateRefreshToken).toHaveBeenCalledWith(
        mockUserId.toString(),
        null,
      );
    });

    it('should throw BadRequestException for invalid OTP', async () => {
      mockUsersService.verifyOtp.mockResolvedValue(false);

      await expect(service.resetPassword(resetDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException if user not found', async () => {
      mockUsersService.verifyOtp.mockResolvedValue(true);
      mockUsersService.findByEmailOrPhone.mockResolvedValue(null);

      await expect(service.resetPassword(resetDto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('changePassword', () => {
    const changeDto = {
      currentPassword: 'currentPassword',
      newPassword: 'newPassword123',
    };

    it('should change password with valid current password', async () => {
      mockUsersService.findByIdWithPassword.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockUsersService.updatePassword.mockResolvedValue(undefined);

      const result = await service.changePassword(
        mockUserId.toString(),
        changeDto,
      );

      expect(result.message).toBe('Password changed successfully');
      expect(mockUsersService.updatePassword).toHaveBeenCalled();
    });

    it('should throw UnauthorizedException if user not found', async () => {
      mockUsersService.findByIdWithPassword.mockResolvedValue(null);

      await expect(
        service.changePassword(mockUserId.toString(), changeDto),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw BadRequestException for incorrect current password', async () => {
      mockUsersService.findByIdWithPassword.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.changePassword(mockUserId.toString(), changeDto),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('resendOtp', () => {
    it('should resend OTP for email', async () => {
      mockUsersService.createOtp.mockResolvedValue('654321');
      mockEmailService.sendOtpEmail.mockResolvedValue(true);

      const result = await service.resendOtp(
        'test@example.com',
        OtpPurpose.REGISTRATION,
      );

      expect(result.message).toContain('OTP resent');
      expect(mockEmailService.sendOtpEmail).toHaveBeenCalledWith(
        'test@example.com',
        '654321',
        'registration',
      );
    });

    it('should resend OTP for password reset', async () => {
      mockUsersService.createOtp.mockResolvedValue('654321');
      mockEmailService.sendOtpEmail.mockResolvedValue(true);

      await service.resendOtp('test@example.com', OtpPurpose.PASSWORD_RESET);

      expect(mockEmailService.sendOtpEmail).toHaveBeenCalledWith(
        'test@example.com',
        '654321',
        'password_reset',
      );
    });

    it('should resend OTP for email verification', async () => {
      mockUsersService.createOtp.mockResolvedValue('654321');
      mockEmailService.sendOtpEmail.mockResolvedValue(true);

      await service.resendOtp(
        'test@example.com',
        OtpPurpose.EMAIL_VERIFICATION,
      );

      expect(mockEmailService.sendOtpEmail).toHaveBeenCalledWith(
        'test@example.com',
        '654321',
        'email_verification',
      );
    });

    it('should resend OTP for phone without sending email', async () => {
      mockUsersService.createOtp.mockResolvedValue('654321');

      const result = await service.resendOtp(
        '+256700000000',
        OtpPurpose.REGISTRATION,
      );

      expect(result.message).toContain('OTP resent');
      expect(mockEmailService.sendOtpEmail).not.toHaveBeenCalled();
    });
  });

  describe('validateUser', () => {
    it('should return user for valid payload', async () => {
      mockUsersService.findById.mockResolvedValue(mockUser);

      const result = await service.validateUser({
        sub: mockUserId.toString(),
        roles: [Role.FARMER],
      });

      expect(result).toEqual(mockUser);
    });

    it('should return null if user not found', async () => {
      mockUsersService.findById.mockResolvedValue(null);

      const result = await service.validateUser({
        sub: mockUserId.toString(),
        roles: [Role.FARMER],
      });

      expect(result).toBeNull();
    });

    it('should return null if user is inactive', async () => {
      mockUsersService.findById.mockResolvedValue({
        ...mockUser,
        isActive: false,
      });

      const result = await service.validateUser({
        sub: mockUserId.toString(),
        roles: [Role.FARMER],
      });

      expect(result).toBeNull();
    });
  });

  describe('generateTokens (private method tested via public methods)', () => {
    it('should generate tokens with correct payload', async () => {
      mockUsersService.create.mockResolvedValue(mockUser);
      mockUsersService.updateRefreshToken.mockResolvedValue(undefined);

      await service.register({
        email: 'test@example.com',
        firstName: 'Test',
        lastName: 'User',
        password: 'password123',
      });

      expect(mockJwtService.signAsync).toHaveBeenCalledTimes(2);
      expect(mockJwtService.signAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          sub: mockUserId.toString(),
          email: 'test@example.com',
          roles: [Role.FARMER],
        }),
        expect.any(Object),
      );
    });
  });
});
