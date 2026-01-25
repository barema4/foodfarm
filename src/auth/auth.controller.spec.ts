import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OtpPurpose } from '../users/schemas/otp.schema';
import { Role } from '../common/enums';

describe('AuthController', () => {
  let controller: AuthController;

  const mockUserId = new Types.ObjectId();

  const mockUser = {
    _id: mockUserId,
    email: 'test@example.com',
    firstName: 'Test',
    lastName: 'User',
    roles: [Role.FARMER],
  };

  const mockTokens = {
    accessToken: 'mock-access-token',
    refreshToken: 'mock-refresh-token',
  };

  const mockAuthService = {
    register: jest.fn(),
    initiateRegistration: jest.fn(),
    completeRegistration: jest.fn(),
    login: jest.fn(),
    logout: jest.fn(),
    refreshTokens: jest.fn(),
    requestPasswordReset: jest.fn(),
    resetPassword: jest.fn(),
    changePassword: jest.fn(),
    resendOtp: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: mockAuthService,
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('register', () => {
    const registerDto = {
      email: 'test@example.com',
      firstName: 'Test',
      lastName: 'User',
      password: 'password123',
    };

    it('should register a new user', async () => {
      mockAuthService.register.mockResolvedValue({
        user: mockUser,
        ...mockTokens,
      });

      const result = await controller.register(registerDto);

      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(mockAuthService.register).toHaveBeenCalledWith(registerDto);
    });
  });

  describe('initiateRegistration', () => {
    it('should initiate registration with email', async () => {
      const dto = { email: 'test@example.com' };
      mockAuthService.initiateRegistration.mockResolvedValue({
        message: 'OTP sent to test@example.com',
        identifier: 'test@example.com',
        otpCode: '123456',
      });

      const result = await controller.initiateRegistration(dto);

      expect(result.message).toContain('OTP sent');
      expect(mockAuthService.initiateRegistration).toHaveBeenCalledWith(dto);
    });

    it('should initiate registration with phone', async () => {
      const dto = { phone: '+256700000000' };
      mockAuthService.initiateRegistration.mockResolvedValue({
        message: 'OTP sent to +256700000000',
        identifier: '+256700000000',
      });

      const result = await controller.initiateRegistration(dto);

      expect(result.message).toContain('OTP sent');
      expect(mockAuthService.initiateRegistration).toHaveBeenCalledWith(dto);
    });
  });

  describe('completeRegistration', () => {
    it('should complete registration with valid OTP', async () => {
      const dto = {
        identifier: 'test@example.com',
        otpCode: '123456',
        firstName: 'Test',
        lastName: 'User',
        password: 'password123',
        role: Role.FARMER,
      };
      mockAuthService.completeRegistration.mockResolvedValue({
        user: mockUser,
        ...mockTokens,
      });

      const result = await controller.completeRegistration(dto);

      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('accessToken');
      expect(mockAuthService.completeRegistration).toHaveBeenCalledWith(dto);
    });
  });

  describe('login', () => {
    it('should login with email and password', async () => {
      const loginDto = {
        email: 'test@example.com',
        password: 'password123',
      };
      mockAuthService.login.mockResolvedValue({
        user: mockUser,
        ...mockTokens,
      });

      const result = await controller.login(loginDto);

      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('accessToken');
      expect(mockAuthService.login).toHaveBeenCalledWith(loginDto);
    });

    it('should login with phone and password', async () => {
      const loginDto = {
        phone: '+256700000000',
        password: 'password123',
      };
      mockAuthService.login.mockResolvedValue({
        user: mockUser,
        ...mockTokens,
      });

      const result = await controller.login(loginDto);

      expect(result).toHaveProperty('user');
      expect(mockAuthService.login).toHaveBeenCalledWith(loginDto);
    });
  });

  describe('logout', () => {
    it('should logout successfully', async () => {
      mockAuthService.logout.mockResolvedValue({
        message: 'Logged out successfully',
      });

      const result = await controller.logout(mockUserId.toString());

      expect(result.message).toBe('Logged out successfully');
      expect(mockAuthService.logout).toHaveBeenCalledWith(
        mockUserId.toString(),
      );
    });
  });

  describe('refreshTokens', () => {
    it('should refresh tokens', async () => {
      mockAuthService.refreshTokens.mockResolvedValue(mockTokens);

      const result = await controller.refreshTokens(
        mockUserId.toString(),
        'refresh-token',
      );

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(mockAuthService.refreshTokens).toHaveBeenCalledWith(
        mockUserId.toString(),
        'refresh-token',
      );
    });
  });

  describe('requestPasswordReset', () => {
    it('should request password reset with email', async () => {
      const dto = { email: 'test@example.com' };
      mockAuthService.requestPasswordReset.mockResolvedValue({
        message: 'OTP sent to test@example.com',
      });

      const result = await controller.requestPasswordReset(dto);

      expect(result.message).toContain('OTP sent');
      expect(mockAuthService.requestPasswordReset).toHaveBeenCalledWith(dto);
    });

    it('should request password reset with phone', async () => {
      const dto = { phone: '+256700000000' };
      mockAuthService.requestPasswordReset.mockResolvedValue({
        message: 'OTP sent to +256700000000',
      });

      const result = await controller.requestPasswordReset(dto);

      expect(result.message).toContain('OTP sent');
      expect(mockAuthService.requestPasswordReset).toHaveBeenCalledWith(dto);
    });
  });

  describe('resetPassword', () => {
    it('should reset password with valid OTP', async () => {
      const dto = {
        identifier: 'test@example.com',
        otpCode: '123456',
        newPassword: 'newPassword123',
      };
      mockAuthService.resetPassword.mockResolvedValue({
        message: 'Password reset successfully',
      });

      const result = await controller.resetPassword(dto);

      expect(result.message).toBe('Password reset successfully');
      expect(mockAuthService.resetPassword).toHaveBeenCalledWith(dto);
    });
  });

  describe('changePassword', () => {
    it('should change password for logged-in user', async () => {
      const dto = {
        currentPassword: 'currentPassword',
        newPassword: 'newPassword123',
      };
      mockAuthService.changePassword.mockResolvedValue({
        message: 'Password changed successfully',
      });

      const result = await controller.changePassword(
        mockUserId.toString(),
        dto,
      );

      expect(result.message).toBe('Password changed successfully');
      expect(mockAuthService.changePassword).toHaveBeenCalledWith(
        mockUserId.toString(),
        dto,
      );
    });
  });

  describe('resendOtp', () => {
    it('should resend OTP for registration', async () => {
      mockAuthService.resendOtp.mockResolvedValue({
        message: 'OTP resent to test@example.com',
      });

      const result = await controller.resendOtp(
        'test@example.com',
        OtpPurpose.REGISTRATION,
      );

      expect(result.message).toContain('OTP resent');
      expect(mockAuthService.resendOtp).toHaveBeenCalledWith(
        'test@example.com',
        OtpPurpose.REGISTRATION,
      );
    });

    it('should resend OTP for password reset', async () => {
      mockAuthService.resendOtp.mockResolvedValue({
        message: 'OTP resent to test@example.com',
      });

      await controller.resendOtp('test@example.com', OtpPurpose.PASSWORD_RESET);

      expect(mockAuthService.resendOtp).toHaveBeenCalledWith(
        'test@example.com',
        OtpPurpose.PASSWORD_RESET,
      );
    });

    it('should resend OTP for email verification', async () => {
      mockAuthService.resendOtp.mockResolvedValue({
        message: 'OTP resent to test@example.com',
      });

      await controller.resendOtp(
        'test@example.com',
        OtpPurpose.EMAIL_VERIFICATION,
      );

      expect(mockAuthService.resendOtp).toHaveBeenCalledWith(
        'test@example.com',
        OtpPurpose.EMAIL_VERIFICATION,
      );
    });
  });
});
