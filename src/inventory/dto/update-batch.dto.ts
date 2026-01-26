import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNumber,
  IsOptional,
  IsDateString,
  Min,
} from 'class-validator';

export class UpdateBatchDto {
  @ApiPropertyOptional({ description: 'Update batch quantity' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  quantity?: number;

  @ApiPropertyOptional({ description: 'Manufacturing date' })
  @IsOptional()
  @IsDateString()
  manufacturingDate?: string;

  @ApiPropertyOptional({ description: 'Expiry date' })
  @IsOptional()
  @IsDateString()
  expiryDate?: string;

  @ApiPropertyOptional({ description: 'Reason for update' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class RemoveBatchDto {
  @ApiProperty({ description: 'Reason for removing batch' })
  @IsString()
  reason: string;
}

export class ConsumeBatchDto {
  @ApiProperty({ description: 'Quantity to consume from batch' })
  @IsNumber()
  @Min(1)
  quantity: number;

  @ApiPropertyOptional({ description: 'Reference ID (e.g., order ID)' })
  @IsOptional()
  @IsString()
  referenceId?: string;

  @ApiPropertyOptional({ description: 'Reference type (e.g., order)' })
  @IsOptional()
  @IsString()
  referenceType?: string;

  @ApiPropertyOptional({ description: 'Reason for consumption' })
  @IsOptional()
  @IsString()
  reason?: string;
}
