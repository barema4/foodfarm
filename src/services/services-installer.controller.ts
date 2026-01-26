import {
  Controller,
  Get,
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
import {
  CompleteBookingDto,
  InstallerNotesDto,
} from './dto/update-booking.dto';
import { BookingFilterDto } from './dto/booking-filter.dto';
import { JwtAuthGuard, RolesGuard } from '../auth/guards';
import { CurrentUser, Roles } from '../common/decorators';
import { Role } from '../common/enums';

@ApiTags('Installer - Bookings')
@Controller('installer/bookings')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.INSTALLER)
@ApiBearerAuth()
export class ServicesInstallerController {
  constructor(private readonly servicesService: ServicesService) {}

  @Get()
  @ApiOperation({ summary: 'Get assigned bookings (Installer only)' })
  @ApiResponse({ status: 200, description: 'Bookings retrieved' })
  async findAssignedBookings(
    @Query() filterDto: BookingFilterDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.servicesService.findInstallerAssignments(
      userId?.toString(),
      filterDto,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get assigned booking details (Installer only)' })
  @ApiResponse({ status: 200, description: 'Booking found' })
  @ApiResponse({ status: 403, description: 'Not assigned to this booking' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async findBookingById(
    @Param('id') id: string,
    @CurrentUser('_id') userId: string,
  ) {
    const booking = await this.servicesService.findBookingById(id);
    // Verify installer is assigned
    if (
      !booking.technicianAssignment ||
      booking.technicianAssignment.technician.toString() !== userId?.toString()
    ) {
      return { error: 'You are not assigned to this booking' };
    }
    return booking;
  }

  @Patch(':id/start')
  @ApiOperation({ summary: 'Start work on booking (Installer only)' })
  @ApiResponse({ status: 200, description: 'Work started' })
  @ApiResponse({ status: 400, description: 'Cannot start - invalid status' })
  @ApiResponse({ status: 403, description: 'Not assigned to this booking' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async startBooking(
    @Param('id') id: string,
    @CurrentUser('_id') userId: string,
  ) {
    return this.servicesService.startBooking(id, userId?.toString());
  }

  @Patch(':id/complete')
  @ApiOperation({ summary: 'Complete booking (Installer only)' })
  @ApiResponse({ status: 200, description: 'Booking completed' })
  @ApiResponse({ status: 400, description: 'Cannot complete - invalid status' })
  @ApiResponse({ status: 403, description: 'Not assigned to this booking' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async completeBooking(
    @Param('id') id: string,
    @Body() completeDto: CompleteBookingDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.servicesService.completeBooking(
      id,
      completeDto,
      userId?.toString(),
    );
  }

  @Patch(':id/notes')
  @ApiOperation({ summary: 'Add installer notes (Installer only)' })
  @ApiResponse({ status: 200, description: 'Notes added' })
  @ApiResponse({ status: 403, description: 'Not assigned to this booking' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @ApiParam({ name: 'id', description: 'Booking ID' })
  async addInstallerNotes(
    @Param('id') id: string,
    @Body() notesDto: InstallerNotesDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.servicesService.addInstallerNotes(
      id,
      notesDto,
      userId?.toString(),
    );
  }
}
