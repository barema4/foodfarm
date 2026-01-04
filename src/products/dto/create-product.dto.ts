import {
  IsString,
  IsNumber,
  IsEnum,
  IsBoolean,
  IsOptional,
  IsArray,
  ValidateNested,
  Min,
  IsNotEmpty,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProductCategory, ProductUnit } from '../../common/enums';

export class ProductImageDto {
  @ApiProperty({ example: 'https://example.com/image.jpg' })
  @IsString()
  @IsNotEmpty()
  url: string;

  @ApiPropertyOptional({ example: 'DAP Fertilizer 50kg bag' })
  @IsString()
  @IsOptional()
  alt?: string;

  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  isPrimary?: boolean;
}

export class BatchInfoDto {
  @ApiProperty({ example: 'BATCH-2025-001' })
  @IsString()
  @IsNotEmpty()
  batchNumber: string;

  @ApiProperty({ example: 100 })
  @IsNumber()
  @Min(0)
  quantity: number;

  @ApiPropertyOptional({ example: '2025-01-01' })
  @IsOptional()
  manufacturingDate?: Date;

  @ApiPropertyOptional({ example: '2027-01-01' })
  @IsOptional()
  expiryDate?: Date;
}

export class DosageInfoDto {
  @ApiPropertyOptional({ example: '50kg/hectare' })
  @IsString()
  @IsOptional()
  applicationRate?: string;

  @ApiPropertyOptional({ example: '1:100' })
  @IsString()
  @IsOptional()
  dilutionRatio?: string;

  @ApiPropertyOptional({
    example: 'Apply during early morning or late evening',
  })
  @IsString()
  @IsOptional()
  instructions?: string;

  @ApiPropertyOptional({
    example: ['Keep away from children', 'Store in cool dry place'],
  })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  safetyPrecautions?: string[];

  @ApiPropertyOptional({ example: ['Gloves', 'Mask', 'Goggles'] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  ppeRequired?: string[];
}

export class PricingTierDto {
  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(1)
  minQuantity: number;

  @ApiProperty({ example: 45000 })
  @IsNumber()
  @Min(0)
  price: number;

  @ApiPropertyOptional({ example: 'Wholesale' })
  @IsString()
  @IsOptional()
  label?: string;
}

export class DimensionsDto {
  @ApiPropertyOptional({ example: 50 })
  @IsNumber()
  @IsOptional()
  length?: number;

  @ApiPropertyOptional({ example: 30 })
  @IsNumber()
  @IsOptional()
  width?: number;

  @ApiPropertyOptional({ example: 10 })
  @IsNumber()
  @IsOptional()
  height?: number;
}

export class CreateProductDto {
  @ApiProperty({ example: 'DAP Fertilizer 50kg' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'FERT-DAP-50KG' })
  @IsString()
  @IsNotEmpty()
  sku: string;

  @ApiProperty({
    example: 'Di-ammonium Phosphate (DAP) fertilizer for enhanced crop growth',
  })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiPropertyOptional({ example: 'Premium DAP fertilizer - 50kg bag' })
  @IsString()
  @IsOptional()
  shortDescription?: string;

  @ApiProperty({ enum: ProductCategory, example: ProductCategory.FERTILIZERS })
  @IsEnum(ProductCategory)
  category: ProductCategory;

  @ApiPropertyOptional({ type: [ProductImageDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductImageDto)
  @IsOptional()
  images?: ProductImageDto[];

  @ApiProperty({ example: 50000 })
  @IsNumber()
  @Min(0)
  price: number;

  @ApiPropertyOptional({ example: 45000 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  dealerPrice?: number;

  @ApiPropertyOptional({ type: [PricingTierDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PricingTierDto)
  @IsOptional()
  pricingTiers?: PricingTierDto[];

  @ApiProperty({ enum: ProductUnit, example: ProductUnit.BAG })
  @IsEnum(ProductUnit)
  unit: ProductUnit;

  @ApiProperty({ example: 100 })
  @IsNumber()
  @Min(0)
  stockQuantity: number;

  @ApiPropertyOptional({ example: 10 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  lowStockThreshold?: number;

  @ApiPropertyOptional({ type: [BatchInfoDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BatchInfoDto)
  @IsOptional()
  batches?: BatchInfoDto[];

  @ApiPropertyOptional({ example: false })
  @IsBoolean()
  @IsOptional()
  isOrganic?: boolean;

  @ApiPropertyOptional({ type: DosageInfoDto })
  @ValidateNested()
  @Type(() => DosageInfoDto)
  @IsOptional()
  dosageInfo?: DosageInfoDto;

  @ApiPropertyOptional({ example: 'Yara International' })
  @IsString()
  @IsOptional()
  manufacturer?: string;

  @ApiPropertyOptional({ example: 'Yara' })
  @IsString()
  @IsOptional()
  brand?: string;

  @ApiPropertyOptional({ example: ['fertilizer', 'dap', 'phosphate'] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  tags?: string[];

  @ApiPropertyOptional({ example: ['Apply during planting', 'Mix with soil'] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  usageInstructions?: string[];

  @ApiPropertyOptional({
    example: ['Avoid contact with skin', 'Wash hands after use'],
  })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  safetyInfo?: string[];

  @ApiPropertyOptional({ example: 50000, description: 'Weight in grams' })
  @IsNumber()
  @IsOptional()
  weight?: number;

  @ApiPropertyOptional({ type: DimensionsDto })
  @ValidateNested()
  @Type(() => DimensionsDto)
  @IsOptional()
  dimensions?: DimensionsDto;

  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsBoolean()
  @IsOptional()
  isFeatured?: boolean;
}
