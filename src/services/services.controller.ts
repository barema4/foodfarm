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
import { ServicesService } from './services.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import {
  QuoteResponseDto,
  CancelBookingDto,
  RateServiceDto,
} from './dto/update-booking.dto';
import { BookingFilterDto } from './dto/booking-filter.dto';
import { ServiceFilterDto } from './dto/service-filter.dto';
import { JwtAuthGuard } from '../auth/guards';
import { CurrentUser } from '../common/decorators';

@ApiTags('Services')
@Controller('services')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  // ==================== SERVICE LISTING ====================

  @Get()
  @ApiOperation({ summary: 'List all active services' })
  @ApiResponse({ status: 200, description: 'Services retrieved successfully' })
  async findActiveServices(@Query() filterDto: ServiceFilterDto) {
    return this.servicesService.findActiveServices(filterDto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get service details by ID' })
  @ApiResponse({ status: 200, description: 'Service found' })
  @ApiResponse({ status: 404, description: 'Service not found' })
  @ApiParam({ name: 'id', description: 'Service ID' })
  async findServiceById(@Param('id') id: string) {
    return this.servicesService.findServiceById(id);
  }

  // ==================== BOOKING OPERATIONS ====================

  @Post('bookings')
  @ApiOperation({ summary: 'Create a new service booking' })
  @ApiResponse({ status: 201, description: 'Booking created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiResponse({ status: 404, description: 'Service not found' })
  async createBooking(
    @Body() createBookingDto: CreateBookingDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.servicesService.createBooking(
      userId?.toString(),
      createBookingDto,
    );
  }

  @Get('bookings/my-bookings')
  @ApiOperation({ summary: 'Get current user bookings' })
  @ApiResponse({ status: 200, description: 'Bookings retrieved successfully' })
  async findUserBookings(
    @Query() filterDto: BookingFilterDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.servicesService.findUserBookings(userId?.toString(), filterDto);
  }

  @Get('bookings/my-bookings/:id')
  @ApiOperation({ summary: 'Get user booking by ID' })
  @ApiResponse({ status: 200, description: 'Booking found' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async findUserBookingById(
    @Param('id') bookingId: string,
    @CurrentUser('_id') userId: string,
  ) {
    return this.servicesService.findUserBookingById(
      userId?.toString(),
      bookingId,
    );
  }

  @Post('bookings/:id/quote-response')
  @ApiOperation({ summary: 'Accept or reject a quote' })
  @ApiResponse({ status: 200, description: 'Quote response recorded' })
  @ApiResponse({ status: 400, description: 'Invalid state or expired quote' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async respondToQuote(
    @Param('id') bookingId: string,
    @Body() quoteResponseDto: QuoteResponseDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.servicesService.respondToQuote(
      userId?.toString(),
      bookingId,
      quoteResponseDto,
    );
  }

  @Patch('bookings/:id/cancel')
  @ApiOperation({ summary: 'Cancel a booking' })
  @ApiResponse({ status: 200, description: 'Booking cancelled' })
  @ApiResponse({ status: 400, description: 'Cannot cancel in current status' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async cancelBooking(
    @Param('id') bookingId: string,
    @Body() cancelDto: CancelBookingDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.servicesService.cancelBooking(
      bookingId,
      cancelDto,
      userId?.toString(),
      false,
    );
  }

  @Post('bookings/:id/rate')
  @ApiOperation({ summary: 'Rate a completed service' })
  @ApiResponse({ status: 200, description: 'Rating submitted' })
  @ApiResponse({ status: 400, description: 'Can only rate completed bookings' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async rateService(
    @Param('id') bookingId: string,
    @Body() rateDto: RateServiceDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.servicesService.rateService(
      userId?.toString(),
      bookingId,
      rateDto,
    );
  }
}
