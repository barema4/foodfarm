import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { ConsultancyService } from './consultancy.service';
import { CreateConsultantProfileDto } from './dto/create-consultant-profile.dto';
import { UpdateConsultantProfileDto } from './dto/update-consultant-profile.dto';
import { SetAvailabilityDto, BlockDatesDto } from './dto/availability.dto';
import { BookingFilterDto } from './dto/booking-filter.dto';
import { CreateSessionNotesDto } from './dto/create-session-notes.dto';
import { JwtAuthGuard, RolesGuard } from '../auth/guards';
import { CurrentUser, Roles } from '../common/decorators';
import { Role, ConsultationStatus } from '../common/enums';

@ApiTags('Consultant')
@Controller('consultant')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.CONSULTANT, Role.ADMIN)
@ApiBearerAuth()
export class ConsultancyConsultantController {
  constructor(private readonly consultancyService: ConsultancyService) {}

  @Post('profile')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Create consultant profile' })
  @ApiResponse({ status: 201, description: 'Profile created' })
  async createProfile(
    @CurrentUser('_id') userId: string,
    @Body() dto: CreateConsultantProfileDto,
  ) {
    return this.consultancyService.createProfile(userId, dto);
  }

  @Get('profile')
  @ApiOperation({ summary: 'Get my consultant profile' })
  async getMyProfile(@CurrentUser('_id') userId: string) {
    return this.consultancyService.getMyProfile(userId);
  }

  @Patch('profile')
  @ApiOperation({ summary: 'Update my consultant profile' })
  async updateProfile(
    @CurrentUser('_id') userId: string,
    @Body() dto: UpdateConsultantProfileDto,
  ) {
    return this.consultancyService.updateProfile(userId, dto);
  }

  @Put('availability')
  @ApiOperation({ summary: 'Set weekly availability schedule' })
  async setAvailability(
    @CurrentUser('_id') userId: string,
    @Body() dto: SetAvailabilityDto,
  ) {
    return this.consultancyService.setAvailability(userId, dto);
  }

  @Post('availability/block-dates')
  @ApiOperation({ summary: 'Block specific dates' })
  async blockDates(
    @CurrentUser('_id') userId: string,
    @Body() dto: BlockDatesDto,
  ) {
    return this.consultancyService.blockDates(userId, dto);
  }

  @Get('bookings')
  @ApiOperation({ summary: 'Get my consultation bookings' })
  async getBookings(
    @CurrentUser('_id') userId: string,
    @Query() filterDto: BookingFilterDto,
  ) {
    return this.consultancyService.getConsultantBookings(userId, filterDto);
  }

  @Patch('bookings/:id/confirm')
  @ApiOperation({ summary: 'Confirm a booking' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async confirmBooking(
    @CurrentUser('_id') userId: string,
    @Param('id') id: string,
  ) {
    return this.consultancyService.updateBookingStatus(
      id,
      ConsultationStatus.CONFIRMED,
      userId,
    );
  }

  @Patch('bookings/:id/start')
  @ApiOperation({ summary: 'Start a session' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async startSession(
    @CurrentUser('_id') userId: string,
    @Param('id') id: string,
  ) {
    return this.consultancyService.updateBookingStatus(
      id,
      ConsultationStatus.IN_PROGRESS,
      userId,
    );
  }

  @Patch('bookings/:id/complete')
  @ApiOperation({ summary: 'Complete a session' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async completeSession(
    @CurrentUser('_id') userId: string,
    @Param('id') id: string,
  ) {
    return this.consultancyService.updateBookingStatus(
      id,
      ConsultationStatus.COMPLETED,
      userId,
    );
  }

  @Patch('bookings/:id/cancel')
  @ApiOperation({ summary: 'Cancel a booking' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async cancelBooking(
    @CurrentUser('_id') userId: string,
    @Param('id') id: string,
    @Body('reason') reason?: string,
  ) {
    return this.consultancyService.cancelBooking(id, userId, reason);
  }

  @Post('bookings/:id/notes')
  @ApiOperation({ summary: 'Add session notes' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async addSessionNotes(
    @CurrentUser('_id') userId: string,
    @Body() dto: CreateSessionNotesDto,
  ) {
    return this.consultancyService.createSessionNotes(userId, dto);
  }

  @Get('session-notes')
  @ApiOperation({ summary: 'Get my session notes' })
  async getMyNotes(
    @CurrentUser('_id') userId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.consultancyService.getConsultantNotes(userId, page, limit);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get my consultant statistics' })
  async getStats(@CurrentUser('_id') userId: string) {
    return this.consultancyService.getConsultantStats(userId);
  }
}
