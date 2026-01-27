import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsNumber,
  Min,
  IsEnum,
  IsNotEmpty,
} from 'class-validator';
import { CreditTerms, DealerTier } from '../../common/enums';

export class ApproveApplicationDto {
  @ApiProperty({ description: 'Initial credit limit in UGX' })
  @IsNumber()
  @Min(0)
  creditLimit: number;

  @ApiProperty({ enum: CreditTerms, description: 'Credit terms' })
  @IsEnum(CreditTerms)
  creditTerms: CreditTerms;

  @ApiPropertyOptional({ enum: DealerTier, description: 'Initial dealer tier' })
  @IsOptional()
  @IsEnum(DealerTier)
  tier?: DealerTier;

  @ApiPropertyOptional({ description: 'Discount percentage for this dealer' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  discountPercentage?: number;

  @ApiPropertyOptional({ description: 'Admin notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class RejectApplicationDto {
  @ApiProperty({ description: 'Reason for rejection' })
  @IsString()
  @IsNotEmpty()
  reason: string;

  @ApiPropertyOptional({ description: 'Admin notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class RequestAdditionalInfoDto {
  @ApiProperty({ description: 'Information requested from the applicant' })
  @IsString()
  @IsNotEmpty()
  request: string;

  @ApiPropertyOptional({ description: 'Admin notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateApplicationDto {
  @ApiPropertyOptional({ description: 'Response to additional info request' })
  @IsOptional()
  @IsString()
  additionalInfoResponse?: string;

  @ApiPropertyOptional({ description: 'Updated business name' })
  @IsOptional()
  @IsString()
  businessName?: string;

  @ApiPropertyOptional({ description: 'Updated business address' })
  @IsOptional()
  @IsString()
  businessAddress?: string;

  @ApiPropertyOptional({ description: 'Updated business phone' })
  @IsOptional()
  @IsString()
  businessPhone?: string;

  @ApiPropertyOptional({ description: 'Updated registration certificate URL' })
  @IsOptional()
  @IsString()
  registrationCertificateUrl?: string;

  @ApiPropertyOptional({ description: 'Updated tax certificate URL' })
  @IsOptional()
  @IsString()
  taxCertificateUrl?: string;

  @ApiPropertyOptional({ description: 'Updated business license URL' })
  @IsOptional()
  @IsString()
  businessLicenseUrl?: string;

  @ApiPropertyOptional({ description: 'Additional document URL' })
  @IsOptional()
  @IsString()
  additionalDocumentUrl?: string;
}
