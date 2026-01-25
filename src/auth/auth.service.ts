import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { OtpPurpose } from '../users/schemas/otp.schema';
import { UserDocument } from '../users/schemas/user.schema';
import { EmailService } from '../email';
import {
  RegisterDto,
  InitiateRegistrationDto,
  CompleteRegistrationDto,
  LoginDto,
  RequestPasswordResetDto,
  ResetPasswordDto,
  ChangePasswordDto,
} from './dto';
import { Role } from '../common/enums';

export interface JwtPayload {
  sub: string;
  email?: string;
  phone?: string;
  roles: Role[];
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private emailService: EmailService,
  ) {}

  // Direct registration (for cases where OTP is not required)
  async register(registerDto: RegisterDto) {
    const { email, phone, ...rest } = registerDto;

    if (!email && !phone) {
      throw new BadRequestException('Either email or phone is required');
    }

    const user = await this.usersService.create({
      ...rest,
      email,
      phone,
    });

    const tokens = await this.generateTokens(user);
    await this.usersService.updateRefreshToken(
      user._id.toString(),
      tokens.refreshToken,
    );

    return {
      user: this.sanitizeUser(user),
      ...tokens,
    };
  }

  // Step 1: Initiate registration with OTP
  async initiateRegistration(dto: InitiateRegistrationDto) {
    const { email, phone } = dto;

    if (!email && !phone) {
      throw new BadRequestException('Either email or phone is required');
    }

    const identifier = email || phone;

    // Check if identifier already exists
    const exists = await this.usersService.checkIdentifierExists(identifier!);
    if (exists) {
      throw new ConflictException('This email or phone is already registered');
    }

    // Generate OTP
    const otpCode = await this.usersService.createOtp(
      identifier!,
      OtpPurpose.REGISTRATION,
    );

    // Send OTP via email if identifier is email
    const isEmail = identifier!.includes('@');
    if (isEmail) {
      await this.emailService.sendOtpEmail(
        identifier!,
        otpCode,
        'registration',
      );
    }
    // TODO: Send OTP via SMS if identifier is phone number

    return {
      message: `OTP sent to ${identifier}`,
      identifier,
      // Include OTP in response for development only
      ...(this.configService.get('NODE_ENV') !== 'production' && {
        otpCode,
      }),
    };
  }

  // Step 2: Complete registration after OTP verification
  async completeRegistration(dto: CompleteRegistrationDto) {
    const { identifier, otpCode, firstName, lastName, password, role } = dto;

    // Verify OTP
    const isValid = await this.usersService.verifyOtp(
      identifier,
      otpCode,
      OtpPurpose.REGISTRATION,
    );

    if (!isValid) {
      throw new BadRequestException('Invalid or expired OTP');
    }

    // Determine if identifier is email or phone
    const isEmail = identifier.includes('@');
    const userData = {
      firstName,
      lastName,
      password,
      role,
      ...(isEmail
        ? { email: identifier, isEmailVerified: true }
        : { phone: identifier, isPhoneVerified: true }),
    };

    const user = await this.usersService.create(userData);

    const tokens = await this.generateTokens(user);
    await this.usersService.updateRefreshToken(
      user._id.toString(),
      tokens.refreshToken,
    );

    return {
      user: this.sanitizeUser(user),
      ...tokens,
    };
  }

  // Login with email/phone and password
  async login(loginDto: LoginDto) {
    const { email, phone, password } = loginDto;

    if (!email && !phone) {
      throw new BadRequestException('Either email or phone is required');
    }

    const identifier = email || phone;
    const user = await this.usersService.findByEmailOrPhone(identifier!);

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Account is deactivated');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    await this.usersService.updateLastLogin(user._id.toString());

    const tokens = await this.generateTokens(user);
    await this.usersService.updateRefreshToken(
      user._id.toString(),
      tokens.refreshToken,
    );

    return {
      user: this.sanitizeUser(user),
      ...tokens,
    };
  }

  // Logout - invalidate refresh token
  async logout(userId: string) {
    await this.usersService.updateRefreshToken(userId, null);
    return { message: 'Logged out successfully' };
  }

  // Refresh access token
  async refreshTokens(userId: string, refreshToken: string) {
    const user = await this.usersService.findById(userId);

    if (!user || !user.refreshToken) {
      throw new UnauthorizedException('Access denied');
    }

    const isRefreshTokenValid = await bcrypt.compare(
      refreshToken,
      user.refreshToken,
    );

    if (!isRefreshTokenValid) {
      throw new UnauthorizedException('Access denied');
    }

    const tokens = await this.generateTokens(user);
    await this.usersService.updateRefreshToken(
      user._id.toString(),
      tokens.refreshToken,
    );

    return tokens;
  }

  // Request password reset
  async requestPasswordReset(dto: RequestPasswordResetDto) {
    const { email, phone } = dto;

    if (!email && !phone) {
      throw new BadRequestException('Either email or phone is required');
    }

    const identifier = email || phone;
    const user = await this.usersService.findByEmailOrPhone(identifier!);

    if (!user) {
      // Return success anyway to prevent user enumeration
      return { message: `If an account exists, an OTP has been sent` };
    }

    const otpCode = await this.usersService.createOtp(
      identifier!,
      OtpPurpose.PASSWORD_RESET,
      user._id,
    );

    // Send OTP via email if identifier is email
    const isEmail = identifier!.includes('@');
    if (isEmail) {
      await this.emailService.sendOtpEmail(
        identifier!,
        otpCode,
        'password_reset',
      );
    }
    // TODO: Send OTP via SMS if identifier is phone number

    return {
      message: `OTP sent to ${identifier}`,
      // Include OTP in response for development only
      ...(this.configService.get('NODE_ENV') !== 'production' && {
        otpCode,
      }),
    };
  }

  // Reset password with OTP
  async resetPassword(dto: ResetPasswordDto) {
    const { identifier, otpCode, newPassword } = dto;

    const isValid = await this.usersService.verifyOtp(
      identifier,
      otpCode,
      OtpPurpose.PASSWORD_RESET,
    );

    if (!isValid) {
      throw new BadRequestException('Invalid or expired OTP');
    }

    const user = await this.usersService.findByEmailOrPhone(identifier);
    if (!user) {
      throw new BadRequestException('User not found');
    }

    await this.usersService.updatePassword(user._id.toString(), newPassword);

    // Invalidate all sessions
    await this.usersService.updateRefreshToken(user._id.toString(), null);

    return { message: 'Password reset successfully' };
  }

  // Change password (for logged-in users)
  async changePassword(userId: string, dto: ChangePasswordDto) {
    const { currentPassword, newPassword } = dto;

    const user = await this.usersService.findByIdWithPassword(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const isCurrentPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password,
    );
    if (!isCurrentPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    await this.usersService.updatePassword(userId, newPassword);

    return { message: 'Password changed successfully' };
  }

  // Resend OTP
  async resendOtp(identifier: string, purpose: OtpPurpose) {
    const otpCode = await this.usersService.createOtp(identifier, purpose);

    // Send OTP via email if identifier is email
    const isEmail = identifier.includes('@');
    if (isEmail) {
      const emailPurpose =
        purpose === OtpPurpose.REGISTRATION
          ? 'registration'
          : purpose === OtpPurpose.PASSWORD_RESET
            ? 'password_reset'
            : 'email_verification';
      await this.emailService.sendOtpEmail(identifier, otpCode, emailPurpose);
    }
    // TODO: Send OTP via SMS if identifier is phone number

    return {
      message: `OTP resent to ${identifier}`,
      // Include OTP in response for development only
      ...(this.configService.get('NODE_ENV') !== 'production' && {
        otpCode,
      }),
    };
  }

  // Helper: Generate JWT tokens
  private async generateTokens(user: UserDocument): Promise<AuthTokens> {
    const payload: JwtPayload = {
      sub: user._id.toString(),
      email: user.email,
      phone: user.phone,
      roles: user.roles,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.configService.get('JWT_SECRET'),
        expiresIn: this.configService.get('JWT_EXPIRES_IN') || '15m',
      }),
      this.jwtService.signAsync(payload, {
        secret: this.configService.get('JWT_REFRESH_SECRET'),
        expiresIn: this.configService.get('JWT_REFRESH_EXPIRES_IN') || '7d',
      }),
    ]);

    return { accessToken, refreshToken };
  }

  // Helper: Remove sensitive fields from user object
  private sanitizeUser(user: UserDocument) {
    const {
      password: _password,
      refreshToken: _refreshToken,
      ...sanitized
    } = user.toObject();
    return sanitized;
  }

  // Validate user for JWT strategy
  async validateUser(payload: JwtPayload) {
    const user = await this.usersService.findById(payload.sub);
    if (!user || !user.isActive) {
      return null;
    }
    return user;
  }
}
