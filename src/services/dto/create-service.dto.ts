import {
  IsString,
  IsEnum,
  IsOptional,
  IsBoolean,
  IsNumber,
  IsArray,
  ValidateNested,
  IsNotEmpty,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ServiceType, ServiceCategory } from '../../common/enums';

export class PricingGuideDto {
  @ApiProperty({ example: 500000, description: 'Minimum price in UGX' })
  @IsNumber()
  @Min(0)
  minPrice: number;

  @ApiProperty({ example: 2000000, description: 'Maximum price in UGX' })
  @IsNumber()
  @Min(0)
  maxPrice: number;

  @ApiPropertyOptional({ example: 150000, description: 'Price per unit' })
  @IsNumber()
  @IsOptional()
  pricePerUnit?: number;

  @ApiPropertyOptional({ example: 'per acre' })
  @IsString()
  @IsOptional()
  unitDescription?: string;

  @ApiPropertyOptional({
    example: 'Prices may vary based on site conditions',
  })
  @IsString()
  @IsOptional()
  description?: string;
}

export class ServiceRequirementDto {
  @ApiProperty({ example: 'Minimum land size' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'At least 0.5 acres for drip irrigation' })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  isRequired?: boolean;
}

export class CreateServiceDto {
  @ApiProperty({ example: 'Drip Irrigation Installation' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'IRR-INSTALL-DRIP' })
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({
    example: 'Professional installation of drip irrigation systems...',
  })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiPropertyOptional({ example: 'Water-efficient irrigation for your farm' })
  @IsString()
  @IsOptional()
  shortDescription?: string;

  @ApiProperty({ enum: ServiceType, example: ServiceType.INSTALLATION })
  @IsEnum(ServiceType)
  serviceType: ServiceType;

  @ApiProperty({ enum: ServiceCategory, example: ServiceCategory.IRRIGATION })
  @IsEnum(ServiceCategory)
  category: ServiceCategory;

  @ApiProperty({ type: PricingGuideDto })
  @ValidateNested()
  @Type(() => PricingGuideDto)
  pricingGuide: PricingGuideDto;

  @ApiPropertyOptional({ type: [ServiceRequirementDto] })
  @ValidateNested({ each: true })
  @Type(() => ServiceRequirementDto)
  @IsOptional()
  requirements?: ServiceRequirementDto[];

  @ApiPropertyOptional({
    type: [String],
    example: ['Site survey', 'System design', 'Installation', 'Training'],
  })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  includedServices?: string[];

  @ApiPropertyOptional({ example: '3-5 days' })
  @IsString()
  @IsOptional()
  estimatedDuration?: string;

  @ApiPropertyOptional({ example: 'Central and Western Uganda' })
  @IsString()
  @IsOptional()
  coverageArea?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  images?: string[];

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
