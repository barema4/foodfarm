import {
  IsString,
  IsNumber,
  IsOptional,
  Min,
  IsNotEmpty,
  IsEnum,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum StockUpdateType {
  ADD = 'add',
  REMOVE = 'remove',
  SET = 'set',
}

export class StockUpdateDto {
  @ApiProperty({ enum: StockUpdateType, example: StockUpdateType.ADD })
  @IsEnum(StockUpdateType)
  type: StockUpdateType;

  @ApiProperty({ example: 50 })
  @IsNumber()
  @Min(0)
  quantity: number;

  @ApiPropertyOptional({ example: 'Received new shipment' })
  @IsString()
  @IsOptional()
  reason?: string;
}

export class AddBatchDto {
  @ApiProperty({ example: 'BATCH-2025-002' })
  @IsString()
  @IsNotEmpty()
  batchNumber: string;

  @ApiProperty({ example: 100 })
  @IsNumber()
  @Min(1)
  quantity: number;

  @ApiPropertyOptional({ example: '2025-01-15' })
  @IsOptional()
  manufacturingDate?: Date;

  @ApiPropertyOptional({ example: '2027-01-15' })
  @IsOptional()
  expiryDate?: Date;
}
