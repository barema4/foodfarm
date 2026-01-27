import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { DealersService } from './dealers.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import {
  CreateApplicationDto,
  UpdateApplicationDto,
  PaymentFilterDto,
  StatementFilterDto,
} from './dto';

@ApiTags('Dealers')
@Controller('dealers')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class DealersController {
  constructor(private readonly dealersService: DealersService) {}

  @Post('apply')
  @ApiOperation({ summary: 'Submit dealer application' })
  @ApiResponse({
    status: 201,
    description: 'Application submitted successfully',
  })
  @ApiResponse({ status: 409, description: 'Application already exists' })
  async createApplication(
    @Request() req: { user: { userId: string } },
    @Body() dto: CreateApplicationDto,
  ) {
    return this.dealersService.createApplication(req.user.userId, dto);
  }

  @Get('my-application')
  @ApiOperation({ summary: 'Get my dealer application' })
  @ApiResponse({ status: 200, description: 'Application retrieved' })
  async getMyApplication(@Request() req: { user: { userId: string } }) {
    return this.dealersService.getMyApplication(req.user.userId);
  }

  @Patch('my-application')
  @ApiOperation({
    summary: 'Update my application (when additional info required)',
  })
  @ApiResponse({ status: 200, description: 'Application updated' })
  @ApiResponse({
    status: 404,
    description: 'No application requiring update found',
  })
  async updateMyApplication(
    @Request() req: { user: { userId: string } },
    @Body() dto: UpdateApplicationDto,
  ) {
    return this.dealersService.updateMyApplication(req.user.userId, dto);
  }

  @Get('my-profile')
  @Roles(Role.DEALER)
  @ApiOperation({ summary: 'Get my dealer profile' })
  @ApiResponse({ status: 200, description: 'Profile retrieved' })
  async getMyProfile(@Request() req: { user: { userId: string } }) {
    return this.dealersService.getMyProfile(req.user.userId);
  }

  @Get('my-credit')
  @Roles(Role.DEALER)
  @ApiOperation({ summary: 'Get my credit account details' })
  @ApiResponse({ status: 200, description: 'Credit details retrieved' })
  async getMyCreditDetails(@Request() req: { user: { userId: string } }) {
    const profile = await this.dealersService.getMyProfile(req.user.userId);
    if (!profile) {
      return {
        creditLimit: 0,
        availableCredit: 0,
        outstandingBalance: 0,
        overdueAmount: 0,
        terms: null,
      };
    }
    return {
      creditLimit: profile.creditAccount.creditLimit,
      availableCredit: profile.creditAccount.availableCredit,
      outstandingBalance: profile.creditAccount.outstandingBalance,
      overdueAmount: profile.creditAccount.overdueAmount,
      terms: profile.creditAccount.terms,
      tier: profile.tier,
      status: profile.status,
    };
  }

  @Get('my-payments')
  @Roles(Role.DEALER)
  @ApiOperation({ summary: 'Get my payment history' })
  @ApiResponse({ status: 200, description: 'Payments retrieved' })
  async getMyPayments(
    @Request() req: { user: { userId: string } },
    @Query() filter: PaymentFilterDto,
  ) {
    return this.dealersService.getMyPayments(req.user.userId, filter);
  }

  @Get('my-statement')
  @Roles(Role.DEALER)
  @ApiOperation({ summary: 'Get my account statement' })
  @ApiResponse({ status: 200, description: 'Statement retrieved' })
  async getMyStatement(
    @Request() req: { user: { userId: string } },
    @Query() filter: StatementFilterDto,
  ) {
    return this.dealersService.getMyStatement(req.user.userId, filter);
  }
}
