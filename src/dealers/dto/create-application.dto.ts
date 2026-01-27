import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  Min,
  IsEnum,
  IsEmail,
  IsUrl,
} from 'class-validator';
import { CreditTerms } from '../../common/enums';

export class ApplicationDocumentsDto {
  @ApiPropertyOptional({
    description: 'URL to business registration certificate',
  })
  @IsOptional()
  @IsUrl()
  registrationCertificateUrl?: string;

  @ApiPropertyOptional({ description: 'URL to tax certificate' })
  @IsOptional()
  @IsUrl()
  taxCertificateUrl?: string;

  @ApiPropertyOptional({ description: 'URL to business license' })
  @IsOptional()
  @IsUrl()
  businessLicenseUrl?: string;

  @ApiPropertyOptional({ description: 'URL to additional supporting document' })
  @IsOptional()
  @IsUrl()
  additionalDocumentUrl?: string;
}

export class CreateApplicationDto {
  @ApiProperty({ description: 'Business name' })
  @IsString()
  @IsNotEmpty()
  businessName: string;

  @ApiProperty({ description: 'Type of business (e.g., Retailer, Wholesaler)' })
  @IsString()
  @IsNotEmpty()
  businessType: string;

  @ApiProperty({ description: 'Business registration number' })
  @IsString()
  @IsNotEmpty()
  registrationNumber: string;

  @ApiPropertyOptional({ description: 'Tax identification number' })
  @IsOptional()
  @IsString()
  taxId?: string;

  @ApiPropertyOptional({ description: 'Number of years in business' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  yearsInBusiness?: number;

  @ApiPropertyOptional({
    description: 'Estimated monthly purchase amount in UGX',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  estimatedMonthlyPurchase?: number;

  @ApiPropertyOptional({ description: 'Business address' })
  @IsOptional()
  @IsString()
  businessAddress?: string;

  @ApiPropertyOptional({ description: 'Business phone number' })
  @IsOptional()
  @IsString()
  businessPhone?: string;

  @ApiPropertyOptional({ description: 'Business email' })
  @IsOptional()
  @IsEmail()
  businessEmail?: string;

  @ApiPropertyOptional({ type: ApplicationDocumentsDto })
  @IsOptional()
  documents?: ApplicationDocumentsDto;

  @ApiPropertyOptional({ description: 'Requested credit limit in UGX' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  requestedCreditLimit?: number;

  @ApiPropertyOptional({
    enum: CreditTerms,
    description: 'Requested credit terms',
  })
  @IsOptional()
  @IsEnum(CreditTerms)
  requestedCreditTerms?: CreditTerms;
}
