import {
  Controller,
  Get,
  Patch,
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
import { ConsultantFilterDto } from './dto/consultant-filter.dto';
import { BookingFilterDto } from './dto/booking-filter.dto';
import { JwtAuthGuard, RolesGuard } from '../auth/guards';
import { CurrentUser, Roles } from '../common/decorators';
import { Role } from '../common/enums';

@ApiTags('Admin - Consultancy')
@Controller('admin/consultancy')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class ConsultancyAdminController {
  constructor(private readonly consultancyService: ConsultancyService) {}

  @Get('consultants')
  @ApiOperation({ summary: 'List all consultants' })
  @ApiResponse({ status: 200, description: 'Consultants retrieved' })
  async findAllConsultants(@Query() filterDto: ConsultantFilterDto) {
    return this.consultancyService.findAllConsultantsAdmin(filterDto);
  }

  @Patch('consultants/:id/approve')
  @ApiOperation({ summary: 'Approve a consultant' })
  @ApiParam({ name: 'id', description: 'Consultant profile ID' })
  async approveConsultant(
    @CurrentUser('_id') adminId: string,
    @Param('id') id: string,
  ) {
    return this.consultancyService.approveConsultant(id, adminId);
  }

  @Patch('consultants/:id/suspend')
  @ApiOperation({ summary: 'Suspend a consultant' })
  @ApiParam({ name: 'id', description: 'Consultant profile ID' })
  async suspendConsultant(@Param('id') id: string) {
    return this.consultancyService.suspendConsultant(id);
  }

  @Get('bookings')
  @ApiOperation({ summary: 'List all consultation bookings' })
  async findAllBookings(@Query() filterDto: BookingFilterDto) {
    return this.consultancyService.findAllBookingsAdmin(filterDto);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get platform consultancy statistics' })
  async getPlatformStats() {
    return this.consultancyService.getPlatformStats();
  }
}
