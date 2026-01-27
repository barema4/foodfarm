import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { DealersService } from './dealers.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import {
  ApproveApplicationDto,
  RejectApplicationDto,
  RequestAdditionalInfoDto,
  UpdateCreditLimitDto,
  UpdateCreditTermsDto,
  UpdateDealerTierDto,
  SuspendDealerDto,
  ReactivateDealerDto,
  RecordPaymentDto,
  ApplicationFilterDto,
  DealerFilterDto,
  PaymentFilterDto,
  StatementFilterDto,
} from './dto';

@ApiTags('Dealers - Admin')
@Controller('admin/dealers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class DealersAdminController {
  constructor(private readonly dealersService: DealersService) {}

  // ============ APPLICATION ENDPOINTS ============

  @Get('applications')
  @ApiOperation({ summary: 'List all dealer applications' })
  @ApiResponse({ status: 200, description: 'Applications retrieved' })
  async findAllApplications(@Query() filter: ApplicationFilterDto) {
    return this.dealersService.findAllApplications(filter);
  }

  @Get('applications/:id')
  @ApiOperation({ summary: 'Get application details' })
  @ApiParam({ name: 'id', description: 'Application ID' })
  @ApiResponse({ status: 200, description: 'Application retrieved' })
  @ApiResponse({ status: 404, description: 'Application not found' })
  async findApplicationById(@Param('id') id: string) {
    return this.dealersService.findApplicationById(id);
  }

  @Patch('applications/:id/approve')
  @ApiOperation({ summary: 'Approve dealer application' })
  @ApiParam({ name: 'id', description: 'Application ID' })
  @ApiResponse({ status: 200, description: 'Application approved' })
  @ApiResponse({ status: 400, description: 'Invalid application status' })
  @ApiResponse({ status: 404, description: 'Application not found' })
  async approveApplication(
    @Param('id') id: string,
    @Request() req: { user: { userId: string } },
    @Body() dto: ApproveApplicationDto,
  ) {
    return this.dealersService.approveApplication(id, req.user.userId, dto);
  }

  @Patch('applications/:id/reject')
  @ApiOperation({ summary: 'Reject dealer application' })
  @ApiParam({ name: 'id', description: 'Application ID' })
  @ApiResponse({ status: 200, description: 'Application rejected' })
  @ApiResponse({ status: 400, description: 'Invalid application status' })
  @ApiResponse({ status: 404, description: 'Application not found' })
  async rejectApplication(
    @Param('id') id: string,
    @Request() req: { user: { userId: string } },
    @Body() dto: RejectApplicationDto,
  ) {
    return this.dealersService.rejectApplication(id, req.user.userId, dto);
  }

  @Patch('applications/:id/request-info')
  @ApiOperation({ summary: 'Request additional info from applicant' })
  @ApiParam({ name: 'id', description: 'Application ID' })
  @ApiResponse({ status: 200, description: 'Request sent' })
  @ApiResponse({ status: 400, description: 'Invalid application status' })
  @ApiResponse({ status: 404, description: 'Application not found' })
  async requestAdditionalInfo(
    @Param('id') id: string,
    @Request() req: { user: { userId: string } },
    @Body() dto: RequestAdditionalInfoDto,
  ) {
    return this.dealersService.requestAdditionalInfo(id, req.user.userId, dto);
  }

  // ============ DEALER ENDPOINTS ============

  @Get()
  @ApiOperation({ summary: 'List all dealers' })
  @ApiResponse({ status: 200, description: 'Dealers retrieved' })
  async findAllDealers(@Query() filter: DealerFilterDto) {
    return this.dealersService.findAllDealers(filter);
  }

  @Get('overdue')
  @ApiOperation({ summary: 'Get dealers with overdue payments' })
  @ApiResponse({ status: 200, description: 'Overdue dealers retrieved' })
  async getOverdueDealers() {
    return this.dealersService.getOverdueDealers();
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get dealer statistics' })
  @ApiResponse({ status: 200, description: 'Statistics retrieved' })
  async getDealerStats() {
    return this.dealersService.getDealerStats();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get dealer details' })
  @ApiParam({ name: 'id', description: 'Dealer ID' })
  @ApiResponse({ status: 200, description: 'Dealer retrieved' })
  @ApiResponse({ status: 404, description: 'Dealer not found' })
  async findDealerById(@Param('id') id: string) {
    return this.dealersService.findDealerById(id);
  }

  @Patch(':id/credit-limit')
  @ApiOperation({ summary: 'Update dealer credit limit' })
  @ApiParam({ name: 'id', description: 'Dealer ID' })
  @ApiResponse({ status: 200, description: 'Credit limit updated' })
  @ApiResponse({ status: 404, description: 'Dealer not found' })
  async updateCreditLimit(
    @Param('id') id: string,
    @Request() req: { user: { userId: string } },
    @Body() dto: UpdateCreditLimitDto,
  ) {
    return this.dealersService.updateCreditLimit(id, req.user.userId, dto);
  }

  @Patch(':id/credit-terms')
  @ApiOperation({ summary: 'Update dealer credit terms' })
  @ApiParam({ name: 'id', description: 'Dealer ID' })
  @ApiResponse({ status: 200, description: 'Credit terms updated' })
  @ApiResponse({ status: 404, description: 'Dealer not found' })
  async updateCreditTerms(
    @Param('id') id: string,
    @Request() req: { user: { userId: string } },
    @Body() dto: UpdateCreditTermsDto,
  ) {
    return this.dealersService.updateCreditTerms(id, req.user.userId, dto);
  }

  @Patch(':id/tier')
  @ApiOperation({ summary: 'Update dealer tier' })
  @ApiParam({ name: 'id', description: 'Dealer ID' })
  @ApiResponse({ status: 200, description: 'Tier updated' })
  @ApiResponse({ status: 404, description: 'Dealer not found' })
  async updateDealerTier(
    @Param('id') id: string,
    @Request() req: { user: { userId: string } },
    @Body() dto: UpdateDealerTierDto,
  ) {
    return this.dealersService.updateDealerTier(id, req.user.userId, dto);
  }

  @Patch(':id/suspend')
  @ApiOperation({ summary: 'Suspend dealer' })
  @ApiParam({ name: 'id', description: 'Dealer ID' })
  @ApiResponse({ status: 200, description: 'Dealer suspended' })
  @ApiResponse({ status: 400, description: 'Dealer already suspended' })
  @ApiResponse({ status: 404, description: 'Dealer not found' })
  async suspendDealer(
    @Param('id') id: string,
    @Request() req: { user: { userId: string } },
    @Body() dto: SuspendDealerDto,
  ) {
    return this.dealersService.suspendDealer(id, req.user.userId, dto);
  }

  @Patch(':id/reactivate')
  @ApiOperation({ summary: 'Reactivate suspended dealer' })
  @ApiParam({ name: 'id', description: 'Dealer ID' })
  @ApiResponse({ status: 200, description: 'Dealer reactivated' })
  @ApiResponse({ status: 400, description: 'Dealer not suspended' })
  @ApiResponse({ status: 404, description: 'Dealer not found' })
  async reactivateDealer(
    @Param('id') id: string,
    @Request() req: { user: { userId: string } },
    @Body() dto: ReactivateDealerDto,
  ) {
    return this.dealersService.reactivateDealer(id, req.user.userId, dto);
  }

  // ============ PAYMENT ENDPOINTS ============

  @Post(':id/payments')
  @ApiOperation({ summary: 'Record payment for dealer' })
  @ApiParam({ name: 'id', description: 'Dealer ID' })
  @ApiResponse({ status: 201, description: 'Payment recorded' })
  @ApiResponse({ status: 404, description: 'Dealer not found' })
  async recordPayment(
    @Param('id') id: string,
    @Request() req: { user: { userId: string } },
    @Body() dto: RecordPaymentDto,
  ) {
    return this.dealersService.recordPayment(id, req.user.userId, dto);
  }

  @Get(':id/payments')
  @ApiOperation({ summary: 'Get dealer payments' })
  @ApiParam({ name: 'id', description: 'Dealer ID' })
  @ApiResponse({ status: 200, description: 'Payments retrieved' })
  async getDealerPayments(
    @Param('id') id: string,
    @Query() filter: PaymentFilterDto,
  ) {
    return this.dealersService.findPaymentsByDealer(id, filter);
  }

  @Get(':id/statement')
  @ApiOperation({ summary: 'Get dealer statement' })
  @ApiParam({ name: 'id', description: 'Dealer ID' })
  @ApiResponse({ status: 200, description: 'Statement retrieved' })
  @ApiResponse({ status: 404, description: 'Dealer not found' })
  async getDealerStatement(
    @Param('id') id: string,
    @Query() filter: StatementFilterDto,
  ) {
    return this.dealersService.getDealerStatement(id, filter);
  }
}
