import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsNumber,
  Min,
  IsEnum,
  IsArray,
  ValidateNested,
  IsMongoId,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  DealerPaymentMethod,
  DealerPaymentType,
  DealerPaymentStatus,
} from '../../common/enums';

export class PaymentAllocationDto {
  @ApiProperty({ description: 'Order ID to allocate payment to' })
  @IsMongoId()
  orderId: string;

  @ApiProperty({ description: 'Amount to allocate to this order' })
  @IsNumber()
  @Min(0)
  amount: number;
}

export class RecordPaymentDto {
  @ApiProperty({ description: 'Payment amount in UGX' })
  @IsNumber()
  @Min(1)
  amount: number;

  @ApiProperty({ enum: DealerPaymentMethod, description: 'Payment method' })
  @IsEnum(DealerPaymentMethod)
  paymentMethod: DealerPaymentMethod;

  @ApiPropertyOptional({
    enum: DealerPaymentType,
    description: 'Type of payment',
  })
  @IsOptional()
  @IsEnum(DealerPaymentType)
  type?: DealerPaymentType;

  @ApiPropertyOptional({ description: 'Transaction reference number' })
  @IsOptional()
  @IsString()
  transactionReference?: string;

  @ApiPropertyOptional({
    type: [PaymentAllocationDto],
    description: 'Manual order allocations (if not provided, FIFO is used)',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentAllocationDto)
  allocations?: PaymentAllocationDto[];

  @ApiPropertyOptional({ description: 'Notes about the payment' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ description: 'URL to payment proof/receipt' })
  @IsOptional()
  @IsString()
  proofUrl?: string;
}

export class ConfirmPaymentDto {
  @ApiPropertyOptional({ description: 'Notes about confirmation' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class RejectPaymentDto {
  @ApiProperty({ description: 'Reason for rejection' })
  @IsString()
  reason: string;
}

export class UpdatePaymentStatusDto {
  @ApiProperty({ enum: DealerPaymentStatus, description: 'New payment status' })
  @IsEnum(DealerPaymentStatus)
  status: DealerPaymentStatus;

  @ApiPropertyOptional({ description: 'Reason for status change' })
  @IsOptional()
  @IsString()
  reason?: string;
}
