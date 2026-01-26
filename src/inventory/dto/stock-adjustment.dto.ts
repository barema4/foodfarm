import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNumber, IsOptional, IsEnum, Min } from 'class-validator';

export enum AdjustmentReason {
  DAMAGE = 'damage',
  THEFT = 'theft',
  EXPIRY = 'expiry',
  INVENTORY_COUNT = 'inventory_count',
  RETURN = 'return',
  CORRECTION = 'correction',
  OTHER = 'other',
}

export class StockAdjustmentDto {
  @ApiProperty({ description: 'Quantity to adjust (positive or negative)' })
  @IsNumber()
  quantity: number;

  @ApiProperty({ enum: AdjustmentReason, description: 'Reason for adjustment' })
  @IsEnum(AdjustmentReason)
  reason: AdjustmentReason;

  @ApiPropertyOptional({ description: 'Additional notes' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({
    description: 'Batch number if adjusting specific batch',
  })
  @IsOptional()
  @IsString()
  batchNumber?: string;
}

export class BulkStockAdjustmentDto {
  @ApiProperty({ description: 'Product ID' })
  @IsString()
  productId: string;

  @ApiProperty({ description: 'Quantity to adjust' })
  @IsNumber()
  quantity: number;

  @ApiProperty({ enum: AdjustmentReason })
  @IsEnum(AdjustmentReason)
  reason: AdjustmentReason;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class LowStockThresholdDto {
  @ApiProperty({ description: 'New low stock threshold' })
  @IsNumber()
  @Min(0)
  threshold: number;
}
