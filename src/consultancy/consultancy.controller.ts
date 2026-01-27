import {
  Controller,
  Get,
  Post,
  Patch,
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
import { CreateConsultationBookingDto } from './dto/create-booking.dto';
import { BookingFilterDto } from './dto/booking-filter.dto';
import { ConsultantFilterDto } from './dto/consultant-filter.dto';
import { RateSessionDto } from './dto/rate-session.dto';
import { JwtAuthGuard } from '../auth/guards';
import { CurrentUser } from '../common/decorators';

@ApiTags('Consultancy')
@Controller('consultancy')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ConsultancyController {
  constructor(private readonly consultancyService: ConsultancyService) {}

  @Get('consultants')
  @ApiOperation({ summary: 'List active consultants' })
  @ApiResponse({ status: 200, description: 'Consultants retrieved' })
  async findConsultants(@Query() filterDto: ConsultantFilterDto) {
    return this.consultancyService.findAllConsultants(filterDto);
  }

  @Get('consultants/:id')
  @ApiOperation({ summary: 'Get consultant profile details' })
  @ApiParam({ name: 'id', description: 'Consultant profile ID' })
  async getConsultant(@Param('id') id: string) {
    return this.consultancyService.getProfile(id);
  }

  @Post('bookings')
  @ApiOperation({ summary: 'Book a consultation session' })
  @ApiResponse({ status: 201, description: 'Booking created' })
  async createBooking(
    @CurrentUser('_id') userId: string,
    @Body() dto: CreateConsultationBookingDto,
  ) {
    return this.consultancyService.createBooking(userId, dto);
  }

  @Get('bookings/my-bookings')
  @ApiOperation({ summary: 'Get my consultation bookings' })
  async getMyBookings(
    @CurrentUser('_id') userId: string,
    @Query() filterDto: BookingFilterDto,
  ) {
    return this.consultancyService.getMyBookings(userId, filterDto);
  }

  @Get('bookings/:id')
  @ApiOperation({ summary: 'Get booking details' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async getBooking(@Param('id') id: string) {
    return this.consultancyService.getBooking(id);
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

  @Post('bookings/:id/rate')
  @ApiOperation({ summary: 'Rate a completed session' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async rateSession(
    @CurrentUser('_id') userId: string,
    @Param('id') id: string,
    @Body() dto: RateSessionDto,
  ) {
    return this.consultancyService.rateSession(id, userId, dto);
  }

  @Get('my-notes')
  @ApiOperation({ summary: 'Get my session notes' })
  async getMyNotes(
    @CurrentUser('_id') userId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.consultancyService.getMyNotes(userId, page, limit);
  }
}
