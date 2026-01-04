import {
  IsString,
  IsNumber,
  IsEnum,
  IsOptional,
  IsBoolean,
  IsDateString,
  ValidateNested,
  IsNotEmpty,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod } from '../../common/enums';

export class DeliveryAddressDto {
  @ApiProperty({ example: 'Home' })
  @IsString()
  @IsNotEmpty()
  label: string;

  @ApiProperty({ example: '123 Farm Road' })
  @IsString()
  @IsNotEmpty()
  addressLine1: string;

  @ApiPropertyOptional({ example: 'Block B' })
  @IsString()
  @IsOptional()
  addressLine2?: string;

  @ApiProperty({ example: 'Kampala' })
  @IsString()
  @IsNotEmpty()
  city: string;

  @ApiProperty({ example: 'Central' })
  @IsString()
  @IsNotEmpty()
  district: string;

  @ApiPropertyOptional({ example: 'Central Region' })
  @IsString()
  @IsOptional()
  region?: string;

  @ApiPropertyOptional({ example: 'Uganda' })
  @IsString()
  @IsOptional()
  country?: string;

  @ApiPropertyOptional({ example: '00100' })
  @IsString()
  @IsOptional()
  postalCode?: string;

  @ApiPropertyOptional({ example: 0.3476 })
  @IsNumber()
  @IsOptional()
  latitude?: number;

  @ApiPropertyOptional({ example: 32.5825 })
  @IsNumber()
  @IsOptional()
  longitude?: number;

  @ApiPropertyOptional({ example: '+256700000000' })
  @IsString()
  @IsOptional()
  contactPhone?: string;

  @ApiPropertyOptional({ example: 'John Doe' })
  @IsString()
  @IsOptional()
  contactName?: string;
}

export class CreateOrderDto {
  @ApiProperty({ type: DeliveryAddressDto })
  @ValidateNested()
  @Type(() => DeliveryAddressDto)
  deliveryAddress: DeliveryAddressDto;

  @ApiPropertyOptional({ example: '2026-01-10' })
  @IsDateString()
  @IsOptional()
  preferredDeliveryDate?: string;

  @ApiPropertyOptional({ example: 'Please deliver in the morning' })
  @IsString()
  @IsOptional()
  deliveryNotes?: string;

  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.MPESA })
  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @ApiPropertyOptional({ example: 'DISCOUNT10' })
  @IsString()
  @IsOptional()
  discountCode?: string;

  @ApiPropertyOptional({ example: 'Please include receipt' })
  @IsString()
  @IsOptional()
  customerNotes?: string;

  @ApiPropertyOptional({
    example: false,
    description: 'For approved dealers only',
  })
  @IsBoolean()
  @IsOptional()
  useCredit?: boolean;
}

export class UseAddressFromProfileDto {
  @ApiProperty({ example: 0, description: 'Index of address in user profile' })
  @IsNumber()
  addressIndex: number;

  @ApiPropertyOptional({ example: '2026-01-10' })
  @IsDateString()
  @IsOptional()
  preferredDeliveryDate?: string;

  @ApiPropertyOptional({ example: 'Please deliver in the morning' })
  @IsString()
  @IsOptional()
  deliveryNotes?: string;

  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.MPESA })
  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @ApiPropertyOptional({ example: 'DISCOUNT10' })
  @IsString()
  @IsOptional()
  discountCode?: string;

  @ApiPropertyOptional({ example: 'Please include receipt' })
  @IsString()
  @IsOptional()
  customerNotes?: string;

  @ApiPropertyOptional({ example: false })
  @IsBoolean()
  @IsOptional()
  useCredit?: boolean;
}
