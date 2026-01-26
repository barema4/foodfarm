import {
  IsString,
  IsEnum,
  IsOptional,
  IsDateString,
  IsMongoId,
  IsNumber,
  IsArray,
  IsBoolean,
  Min,
  Max,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  BookingStatus,
  PaymentStatus,
  PaymentMethod,
} from '../../common/enums';

export class CreateQuoteDto {
  @ApiProperty({ example: 1500000, description: 'Total quoted amount in UGX' })
  @IsNumber()
  @Min(0)
  quotedAmount: number;

  @ApiPropertyOptional({ example: 500000 })
  @IsNumber()
  @IsOptional()
  laborCost?: number;

  @ApiPropertyOptional({ example: 800000 })
  @IsNumber()
  @IsOptional()
  materialsCost?: number;

  @ApiPropertyOptional({ example: 200000 })
  @IsNumber()
  @IsOptional()
  transportCost?: number;

  @ApiPropertyOptional({
    type: [String],
    example: ['Drip lines', 'Connectors', 'Filter', 'Installation'],
  })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  includedItems?: string[];

  @ApiPropertyOptional({
    type: [String],
    example: ['Water pump', 'Storage tank'],
  })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  excludedItems?: string[];

  @ApiProperty({ example: '2026-02-28', description: 'Quote validity date' })
  @IsDateString()
  validUntil: string;

  @ApiPropertyOptional({ example: 'Price includes 1 year warranty' })
  @IsString()
  @IsOptional()
  notes?: string;
}

export class QuoteResponseDto {
  @ApiProperty({
    example: true,
    description: 'Accept (true) or reject (false) quote',
  })
  @IsBoolean()
  accept: boolean;

  @ApiPropertyOptional({ example: 'Price too high for my budget' })
  @IsString()
  @IsOptional()
  rejectionReason?: string;
}

export class UpdateBookingStatusDto {
  @ApiProperty({ enum: BookingStatus, example: BookingStatus.SCHEDULED })
  @IsEnum(BookingStatus)
  status: BookingStatus;

  @ApiPropertyOptional({ example: 'Scheduled for site visit' })
  @IsString()
  @IsOptional()
  note?: string;
}

export class ScheduleBookingDto {
  @ApiProperty({ example: '2026-02-20' })
  @IsDateString()
  scheduledDate: string;

  @ApiPropertyOptional({ example: 'morning' })
  @IsString()
  @IsOptional()
  scheduledTimeSlot?: string;

  @ApiPropertyOptional({ example: '2026-02-22' })
  @IsDateString()
  @IsOptional()
  estimatedCompletionDate?: string;
}

export class AssignTechnicianDto {
  @ApiProperty({
    example: '507f1f77bcf86cd799439011',
    description: 'Installer user ID',
  })
  @IsMongoId()
  technicianId: string;

  @ApiPropertyOptional({
    example: 'Experienced with large-scale irrigation',
  })
  @IsString()
  @IsOptional()
  notes?: string;
}

export class UpdateBookingPaymentDto {
  @ApiProperty({ enum: PaymentStatus, example: PaymentStatus.SUCCESS })
  @IsEnum(PaymentStatus)
  status: PaymentStatus;

  @ApiPropertyOptional({ enum: PaymentMethod, example: PaymentMethod.MPESA })
  @IsEnum(PaymentMethod)
  @IsOptional()
  method?: PaymentMethod;

  @ApiPropertyOptional({ example: 'TXN123456789' })
  @IsString()
  @IsOptional()
  transactionId?: string;

  @ApiPropertyOptional({ example: 'QWE123ABC' })
  @IsString()
  @IsOptional()
  mpesaReceiptNumber?: string;

  @ApiPropertyOptional({ example: 500000, description: 'Deposit amount' })
  @IsNumber()
  @IsOptional()
  depositAmount?: number;

  @ApiPropertyOptional({
    example: 1000000,
    description: 'Final payment amount',
  })
  @IsNumber()
  @IsOptional()
  finalAmount?: number;
}

export class CancelBookingDto {
  @ApiProperty({ example: 'No longer needed' })
  @IsString()
  reason: string;
}

export class CompleteBookingDto {
  @ApiPropertyOptional({
    example: 'Installed 500m of drip lines covering 2 acres',
  })
  @IsString()
  @IsOptional()
  completionNotes?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'URLs of completion photos',
  })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  completionPhotos?: string[];
}

export class AdminNotesDto {
  @ApiProperty({ example: 'VIP customer, prioritize this booking' })
  @IsString()
  adminNotes: string;
}

export class InstallerNotesDto {
  @ApiProperty({
    example: 'Site requires additional pump, discussed with customer',
  })
  @IsString()
  installerNotes: string;
}

export class RateServiceDto {
  @ApiProperty({ example: 5, description: 'Rating from 1-5' })
  @IsNumber()
  @Min(1)
  @Max(5)
  rating: number;

  @ApiPropertyOptional({
    example: 'Excellent work, very professional team!',
  })
  @IsString()
  @IsOptional()
  feedback?: string;
}
