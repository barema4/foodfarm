import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsNumber, Min, IsEnum } from 'class-validator';
import { CreditTerms, DealerTier, DealerStatus } from '../../common/enums';

export class UpdateCreditLimitDto {
  @ApiProperty({ description: 'New credit limit in UGX' })
  @IsNumber()
  @Min(0)
  creditLimit: number;

  @ApiPropertyOptional({ description: 'Reason for change' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class UpdateCreditTermsDto {
  @ApiProperty({ enum: CreditTerms, description: 'New credit terms' })
  @IsEnum(CreditTerms)
  creditTerms: CreditTerms;

  @ApiPropertyOptional({ description: 'Reason for change' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class UpdateDealerTierDto {
  @ApiProperty({ enum: DealerTier, description: 'New dealer tier' })
  @IsEnum(DealerTier)
  tier: DealerTier;

  @ApiPropertyOptional({ description: 'Reason for change' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class UpdateDealerStatusDto {
  @ApiProperty({ enum: DealerStatus, description: 'New dealer status' })
  @IsEnum(DealerStatus)
  status: DealerStatus;

  @ApiPropertyOptional({ description: 'Reason for status change' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class SuspendDealerDto {
  @ApiProperty({ description: 'Reason for suspension' })
  @IsString()
  reason: string;
}

export class ReactivateDealerDto {
  @ApiPropertyOptional({ description: 'Notes about reactivation' })
  @IsOptional()
  @IsString()
  notes?: string;
}
