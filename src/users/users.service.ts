import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { User, UserDocument } from './schemas/user.schema';
import { Otp, OtpDocument, OtpPurpose } from './schemas/otp.schema';
import { Role } from '../common/enums';
import { PaginationDto, PaginatedResult } from '../common/dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Otp.name) private otpModel: Model<OtpDocument>,
  ) {}

  async create(createUserData: {
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    password: string;
    role?: Role;
    isEmailVerified?: boolean;
    isPhoneVerified?: boolean;
  }): Promise<UserDocument> {
    const {
      email,
      phone,
      password,
      role,
      isEmailVerified,
      isPhoneVerified,
      ...rest
    } = createUserData;

    // Check if user exists
    if (email) {
      const existingEmail = await this.userModel.findOne({ email });
      if (existingEmail) {
        throw new ConflictException('Email already registered');
      }
    }

    if (phone) {
      const existingPhone = await this.userModel.findOne({ phone });
      if (existingPhone) {
        throw new ConflictException('Phone number already registered');
      }
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = new this.userModel({
      ...rest,
      email,
      phone,
      password: hashedPassword,
      roles: role ? [role] : [Role.FARMER],
      isEmailVerified: isEmailVerified ?? false,
      isPhoneVerified: isPhoneVerified ?? false,
    });

    return user.save();
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email }).select('+password');
  }

  async findByPhone(phone: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ phone }).select('+password');
  }

  async findByEmailOrPhone(identifier: string): Promise<UserDocument | null> {
    return this.userModel
      .findOne({
        $or: [{ email: identifier }, { phone: identifier }],
      })
      .select('+password');
  }

  async findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id);
  }

  async findAll(
    paginationDto: PaginationDto,
  ): Promise<PaginatedResult<UserDocument>> {
    const {
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      search,
    } = paginationDto;

    const skip = (page - 1) * limit;

    // Build search query
    const query: Record<string, unknown> = {};
    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
      ];
    }

    // Build sort object
    const sort: Record<string, 1 | -1> = {
      [sortBy]: sortOrder === 'asc' ? 1 : -1,
    };

    const [data, total] = await Promise.all([
      this.userModel.find(query).sort(sort).skip(skip).limit(limit).exec(),
      this.userModel.countDocuments(query),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async findByIdWithPassword(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).select('+password');
  }

  async updateRefreshToken(
    userId: string,
    refreshToken: string | null,
  ): Promise<void> {
    const hashedToken = refreshToken
      ? await bcrypt.hash(refreshToken, 10)
      : null;
    await this.userModel.findByIdAndUpdate(userId, {
      refreshToken: hashedToken,
    });
  }

  async updateLastLogin(userId: string): Promise<void> {
    await this.userModel.findByIdAndUpdate(userId, {
      lastLoginAt: new Date(),
    });
  }

  async verifyEmail(userId: string): Promise<void> {
    await this.userModel.findByIdAndUpdate(userId, { isEmailVerified: true });
  }

  async verifyPhone(userId: string): Promise<void> {
    await this.userModel.findByIdAndUpdate(userId, { isPhoneVerified: true });
  }

  async updatePassword(userId: string, newPassword: string): Promise<void> {
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await this.userModel.findByIdAndUpdate(userId, {
      password: hashedPassword,
    });
  }

  async updateProfile(
    userId: string,
    updateData: Partial<User>,
  ): Promise<UserDocument> {
    const user = await this.userModel.findByIdAndUpdate(
      userId,
      { $set: updateData },
      { new: true },
    );

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async addAddress(
    userId: string,
    address: User['addresses'][0],
  ): Promise<UserDocument> {
    // If this is the default address, unset other defaults
    if (address.isDefault) {
      await this.userModel.findByIdAndUpdate(userId, {
        $set: { 'addresses.$[].isDefault': false },
      });
    }

    const user = await this.userModel.findByIdAndUpdate(
      userId,
      { $push: { addresses: address } },
      { new: true },
    );

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async updateAddress(
    userId: string,
    addressIndex: number,
    address: Partial<User['addresses'][0]>,
  ): Promise<UserDocument> {
    const updateFields: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(address)) {
      updateFields[`addresses.${addressIndex}.${key}`] = value;
    }

    const user = await this.userModel.findByIdAndUpdate(
      userId,
      { $set: updateFields },
      { new: true },
    );

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async removeAddress(
    userId: string,
    addressIndex: number,
  ): Promise<UserDocument> {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    user.addresses.splice(addressIndex, 1);
    return user.save();
  }

  async updateBusinessDetails(
    userId: string,
    businessDetails: User['businessDetails'],
  ): Promise<UserDocument> {
    const user = await this.userModel.findByIdAndUpdate(
      userId,
      { $set: { businessDetails } },
      { new: true },
    );

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async updateRole(userId: string, role: Role): Promise<UserDocument> {
    const user = await this.userModel.findById(userId);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Add role if not already present
    if (!user.roles.includes(role)) {
      user.roles.push(role);
      await user.save();
    }

    return user;
  }

  // OTP Methods
  async createOtp(
    identifier: string,
    purpose: OtpPurpose,
    userId?: Types.ObjectId,
  ): Promise<string> {
    // Invalidate existing OTPs for this identifier and purpose
    await this.otpModel.updateMany(
      { identifier, purpose, isUsed: false },
      { isUsed: true },
    );

    // Generate 6-digit OTP
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    const otp = new this.otpModel({
      userId,
      identifier,
      code,
      purpose,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
    });

    await otp.save();
    return code;
  }

  async verifyOtp(
    identifier: string,
    code: string,
    purpose: OtpPurpose,
  ): Promise<boolean> {
    const otp = await this.otpModel.findOne({
      identifier,
      code,
      purpose,
      isUsed: false,
      expiresAt: { $gt: new Date() },
    });

    if (!otp) {
      // Increment attempts on failed verification
      await this.otpModel.updateOne(
        { identifier, purpose, isUsed: false },
        { $inc: { attempts: 1 } },
      );
      return false;
    }

    // Mark OTP as used
    otp.isUsed = true;
    await otp.save();

    return true;
  }

  async checkIdentifierExists(identifier: string): Promise<boolean> {
    const user = await this.userModel.findOne({
      $or: [{ email: identifier }, { phone: identifier }],
    });
    return !!user;
  }
}
