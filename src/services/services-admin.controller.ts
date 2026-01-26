import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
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
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import {
  CreateQuoteDto,
  UpdateBookingStatusDto,
  ScheduleBookingDto,
  AssignTechnicianDto,
  UpdateBookingPaymentDto,
  CancelBookingDto,
  AdminNotesDto,
} from './dto/update-booking.dto';
import { BookingFilterDto } from './dto/booking-filter.dto';
import { ServiceFilterDto } from './dto/service-filter.dto';
import { JwtAuthGuard, RolesGuard } from '../auth/guards';
import { CurrentUser, Roles } from '../common/decorators';
import { Role } from '../common/enums';

@ApiTags('Admin - Services')
@Controller('admin/services')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class ServicesAdminController {
  constructor(private readonly servicesService: ServicesService) {}

  // ==================== SERVICE MANAGEMENT ====================

  @Post()
  @ApiOperation({ summary: 'Create a new service (Admin only)' })
  @ApiResponse({ status: 201, description: 'Service created successfully' })
  @ApiResponse({ status: 409, description: 'Service code already exists' })
  async createService(
    @Body() createServiceDto: CreateServiceDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.servicesService.createService(
      createServiceDto,
      userId?.toString(),
    );
  }

  @Get()
  @ApiOperation({
    summary: 'List all services including inactive (Admin only)',
  })
  @ApiResponse({ status: 200, description: 'Services retrieved' })
  async findAllServices(@Query() filterDto: ServiceFilterDto) {
    return this.servicesService.findAllServices(filterDto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get service by ID (Admin only)' })
  @ApiResponse({ status: 200, description: 'Service found' })
  @ApiResponse({ status: 404, description: 'Service not found' })
  @ApiParam({ name: 'id', description: 'Service ID' })
  async findServiceById(@Param('id') id: string) {
    return this.servicesService.findServiceById(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a service (Admin only)' })
  @ApiResponse({ status: 200, description: 'Service updated' })
  @ApiResponse({ status: 404, description: 'Service not found' })
  @ApiParam({ name: 'id', description: 'Service ID' })
  async updateService(
    @Param('id') id: string,
    @Body() updateServiceDto: UpdateServiceDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.servicesService.updateService(
      id,
      updateServiceDto,
      userId?.toString(),
    );
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Deactivate a service (Admin only)' })
  @ApiResponse({ status: 200, description: 'Service deactivated' })
  @ApiResponse({ status: 404, description: 'Service not found' })
  @ApiParam({ name: 'id', description: 'Service ID' })
  async deleteService(@Param('id') id: string) {
    await this.servicesService.deleteService(id);
    return { message: 'Service deactivated successfully' };
  }

  // ==================== BOOKING MANAGEMENT ====================

  @Get('bookings')
  @ApiOperation({ summary: 'List all bookings (Admin only)' })
  @ApiResponse({ status: 200, description: 'Bookings retrieved' })
  async findAllBookings(@Query() filterDto: BookingFilterDto) {
    return this.servicesService.findAllBookings(filterDto);
  }

  @Get('bookings/stats')
  @ApiOperation({ summary: 'Get booking statistics (Admin only)' })
  @ApiResponse({ status: 200, description: 'Statistics retrieved' })
  async getBookingStats() {
    return this.servicesService.getBookingStats();
  }

  @Get('bookings/:id')
  @ApiOperation({ summary: 'Get booking by ID (Admin only)' })
  @ApiResponse({ status: 200, description: 'Booking found' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async findBookingById(@Param('id') id: string) {
    return this.servicesService.findBookingById(id);
  }

  @Get('bookings/number/:bookingNumber')
  @ApiOperation({ summary: 'Get booking by booking number (Admin only)' })
  @ApiResponse({ status: 200, description: 'Booking found' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiParam({ name: 'bookingNumber', description: 'Booking number' })
  async findBookingByNumber(@Param('bookingNumber') bookingNumber: string) {
    return this.servicesService.findBookingByNumber(bookingNumber);
  }

  @Post('bookings/:id/quote')
  @ApiOperation({ summary: 'Create/send quote for booking (Admin only)' })
  @ApiResponse({ status: 200, description: 'Quote created' })
  @ApiResponse({ status: 400, description: 'Invalid booking status' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async createQuote(
    @Param('id') id: string,
    @Body() quoteDto: CreateQuoteDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.servicesService.createQuote(id, quoteDto, userId?.toString());
  }

  @Patch('bookings/:id/status')
  @ApiOperation({ summary: 'Update booking status (Admin only)' })
  @ApiResponse({ status: 200, description: 'Status updated' })
  @ApiResponse({ status: 400, description: 'Invalid status transition' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async updateBookingStatus(
    @Param('id') id: string,
    @Body() statusDto: UpdateBookingStatusDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.servicesService.updateBookingStatus(
      id,
      statusDto,
      userId?.toString(),
    );
  }

  @Patch('bookings/:id/schedule')
  @ApiOperation({ summary: 'Schedule booking (Admin only)' })
  @ApiResponse({ status: 200, description: 'Booking scheduled' })
  @ApiResponse({ status: 400, description: 'Invalid booking status' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async scheduleBooking(
    @Param('id') id: string,
    @Body() scheduleDto: ScheduleBookingDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.servicesService.scheduleBooking(
      id,
      scheduleDto,
      userId?.toString(),
    );
  }

  @Patch('bookings/:id/assign')
  @ApiOperation({ summary: 'Assign technician to booking (Admin only)' })
  @ApiResponse({ status: 200, description: 'Technician assigned' })
  @ApiResponse({ status: 400, description: 'User is not an installer' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async assignTechnician(
    @Param('id') id: string,
    @Body() assignDto: AssignTechnicianDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.servicesService.assignTechnician(
      id,
      assignDto,
      userId?.toString(),
    );
  }

  @Patch('bookings/:id/payment')
  @ApiOperation({ summary: 'Update booking payment status (Admin only)' })
  @ApiResponse({ status: 200, description: 'Payment status updated' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async updatePaymentStatus(
    @Param('id') id: string,
    @Body() paymentDto: UpdateBookingPaymentDto,
  ) {
    return this.servicesService.updatePaymentStatus(id, paymentDto);
  }

  @Patch('bookings/:id/cancel')
  @ApiOperation({ summary: 'Cancel booking (Admin only)' })
  @ApiResponse({ status: 200, description: 'Booking cancelled' })
  @ApiResponse({ status: 400, description: 'Cannot cancel in current status' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async cancelBooking(
    @Param('id') id: string,
    @Body() cancelDto: CancelBookingDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.servicesService.cancelBooking(
      id,
      cancelDto,
      userId?.toString(),
      true,
    );
  }

  @Patch('bookings/:id/notes')
  @ApiOperation({ summary: 'Add admin notes to booking (Admin only)' })
  @ApiResponse({ status: 200, description: 'Notes added' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async addAdminNotes(
    @Param('id') id: string,
    @Body() notesDto: AdminNotesDto,
  ) {
    return this.servicesService.addAdminNotes(id, notesDto);
  }
}
