import {
  IsString,
  IsNumber,
  IsOptional,
  IsDateString,
  IsArray,
  ValidateNested,
  IsNotEmpty,
  IsMongoId,
  IsEmail,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SiteDetailsDto {
  @ApiProperty({ example: 'Plot 123, Farmers Lane' })
  @IsString()
  @IsNotEmpty()
  addressLine1: string;

  @ApiPropertyOptional({ example: 'Near Kira Town' })
  @IsString()
  @IsOptional()
  addressLine2?: string;

  @ApiProperty({ example: 'Kampala' })
  @IsString()
  @IsNotEmpty()
  city: string;

  @ApiProperty({ example: 'Wakiso' })
  @IsString()
  @IsNotEmpty()
  district: string;

  @ApiPropertyOptional({ example: 'Central Region' })
  @IsString()
  @IsOptional()
  region?: string;

  @ApiPropertyOptional({ example: 0.3476 })
  @IsNumber()
  @IsOptional()
  latitude?: number;

  @ApiPropertyOptional({ example: 32.5825 })
  @IsNumber()
  @IsOptional()
  longitude?: number;

  @ApiPropertyOptional({ example: 'Adjacent to Kira Primary School' })
  @IsString()
  @IsOptional()
  landmarkDescription?: string;

  @ApiProperty({ example: 2.5, description: 'Farm size in acres' })
  @IsNumber()
  @Min(0.1)
  farmSize: number;

  @ApiPropertyOptional({ example: 'borehole' })
  @IsString()
  @IsOptional()
  waterSourceType?: string;

  @ApiPropertyOptional({
    example: 50,
    description: 'Distance to water source in meters',
  })
  @IsNumber()
  @IsOptional()
  waterSourceDistance?: number;

  @ApiPropertyOptional({ example: 'loam' })
  @IsString()
  @IsOptional()
  soilType?: string;

  @ApiPropertyOptional({ type: [String], example: ['Storage tank', 'Pump'] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  existingInfrastructure?: string[];

  @ApiPropertyOptional({ type: [String], example: ['Tomatoes', 'Peppers'] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  cropTypes?: string[];

  @ApiPropertyOptional({
    example: 10,
    description: 'Number of livestock for biogas',
  })
  @IsNumber()
  @IsOptional()
  livestockCount?: number;

  @ApiPropertyOptional({ example: 'cattle' })
  @IsString()
  @IsOptional()
  livestockType?: string;

  @ApiPropertyOptional({ example: 'Hilly terrain, may need terracing' })
  @IsString()
  @IsOptional()
  additionalNotes?: string;
}

export class PreferredScheduleDto {
  @ApiProperty({ example: '2026-02-15', description: 'Preferred service date' })
  @IsDateString()
  preferredDate: string;

  @ApiPropertyOptional({ example: '2026-02-22' })
  @IsDateString()
  @IsOptional()
  alternateDate?: string;

  @ApiPropertyOptional({
    example: 'morning',
    enum: ['morning', 'afternoon', 'any'],
  })
  @IsString()
  @IsOptional()
  preferredTimeSlot?: string;

  @ApiPropertyOptional({ example: 'Weekdays preferred' })
  @IsString()
  @IsOptional()
  flexibilityNotes?: string;
}

export class CreateBookingDto {
  @ApiProperty({
    example: '507f1f77bcf86cd799439011',
    description: 'Service ID',
  })
  @IsMongoId()
  serviceId: string;

  @ApiProperty({ type: SiteDetailsDto })
  @ValidateNested()
  @Type(() => SiteDetailsDto)
  siteDetails: SiteDetailsDto;

  @ApiProperty({ type: PreferredScheduleDto })
  @ValidateNested()
  @Type(() => PreferredScheduleDto)
  preferredSchedule: PreferredScheduleDto;

  @ApiPropertyOptional({
    example: 'Please include training for 2 farm workers',
  })
  @IsString()
  @IsOptional()
  customerRequirements?: string;

  @ApiProperty({ example: 'John Mukasa' })
  @IsString()
  @IsNotEmpty()
  contactName: string;

  @ApiProperty({ example: '+256700123456' })
  @IsString()
  @IsNotEmpty()
  contactPhone: string;

  @ApiPropertyOptional({ example: 'john@example.com' })
  @IsEmail()
  @IsOptional()
  contactEmail?: string;
}
