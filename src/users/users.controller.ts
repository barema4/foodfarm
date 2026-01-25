import {
  Controller,
  Get,
  Patch,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
  NotFoundException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import {
  UpdateProfileDto,
  BusinessDetailsDto,
  AddressDto,
  UpdateAddressDto,
} from './dto';
import { JwtAuthGuard, RolesGuard } from '../auth/guards';
import { CurrentUser, Roles } from '../common/decorators';
import { Role } from '../common/enums';
import { PaginationDto } from '../common/dto';
import type { UserDocument } from './schemas/user.schema';
import { Address, BusinessDetails } from './schemas/user.schema';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({ status: 200, description: 'User profile retrieved' })
  async getProfile(@CurrentUser() user: UserDocument) {
    return user;
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update current user profile' })
  @ApiResponse({ status: 200, description: 'Profile updated successfully' })
  async updateProfile(
    @CurrentUser('_id') userId: string,
    @Body() updateProfileDto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(userId.toString(), updateProfileDto);
  }

  @Patch('me/business')
  @ApiOperation({ summary: 'Update business details' })
  @ApiResponse({
    status: 200,
    description: 'Business details updated successfully',
  })
  async updateBusinessDetails(
    @CurrentUser('_id') userId: string,
    @Body() businessDetailsDto: BusinessDetailsDto,
  ) {
    return this.usersService.updateBusinessDetails(
      userId.toString(),
      businessDetailsDto as BusinessDetails,
    );
  }

  // Address Management
  @Get('me/addresses')
  @ApiOperation({ summary: 'Get all addresses' })
  @ApiResponse({ status: 200, description: 'Addresses retrieved' })
  async getAddresses(@CurrentUser() user: UserDocument) {
    return user.addresses || [];
  }

  @Post('me/addresses')
  @ApiOperation({ summary: 'Add a new address' })
  @ApiResponse({ status: 201, description: 'Address added successfully' })
  async addAddress(
    @CurrentUser('_id') userId: string,
    @Body() addressDto: AddressDto,
  ) {
    return this.usersService.addAddress(
      userId.toString(),
      addressDto as Address,
    );
  }

  @Patch('me/addresses/:index')
  @ApiOperation({ summary: 'Update an address by index' })
  @ApiResponse({ status: 200, description: 'Address updated successfully' })
  async updateAddress(
    @CurrentUser('_id') userId: string,
    @Param('index', ParseIntPipe) index: number,
    @Body() updateAddressDto: UpdateAddressDto,
  ) {
    return this.usersService.updateAddress(
      userId.toString(),
      index,
      updateAddressDto as Partial<Address>,
    );
  }

  @Delete('me/addresses/:index')
  @ApiOperation({ summary: 'Remove an address by index' })
  @ApiResponse({ status: 200, description: 'Address removed successfully' })
  async removeAddress(
    @CurrentUser('_id') userId: string,
    @Param('index', ParseIntPipe) index: number,
  ) {
    return this.usersService.removeAddress(userId.toString(), index);
  }

  // Admin only endpoints
  @Get()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get all users (Admin only)' })
  @ApiResponse({ status: 200, description: 'Users retrieved with pagination' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  @ApiQuery({ name: 'sortBy', required: false, example: 'createdAt' })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['asc', 'desc'] })
  @ApiQuery({ name: 'search', required: false, example: 'john' })
  async getAllUsers(@Query() paginationDto: PaginationDto) {
    return this.usersService.findAll(paginationDto);
  }

  @Get(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get user by ID (Admin only)' })
  @ApiResponse({ status: 200, description: 'User retrieved' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async getUserById(@Param('id') id: string) {
    const user = await this.usersService.findById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }
}
