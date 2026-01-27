import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DayOfWeek } from '../../common/enums';

export class TimeSlotDto {
  @ApiProperty({ example: '09:00' })
  @IsString()
  @Matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
  startTime: string;

  @ApiProperty({ example: '17:00' })
  @IsString()
  @Matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
  endTime: string;
}

export class WeeklyScheduleDto {
  @ApiProperty({ enum: DayOfWeek })
  @IsEnum(DayOfWeek)
  day: DayOfWeek;

  @ApiProperty({ type: [TimeSlotDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TimeSlotDto)
  timeSlots: TimeSlotDto[];

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  isAvailable?: boolean;
}

export class SetAvailabilityDto {
  @ApiProperty({ type: [WeeklyScheduleDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WeeklyScheduleDto)
  weeklySchedule: WeeklyScheduleDto[];

  @ApiPropertyOptional({ example: 3 })
  @IsNumber()
  @Min(1)
  @IsOptional()
  maxBookingsPerDay?: number;

  @ApiPropertyOptional({ example: 60 })
  @IsNumber()
  @Min(15)
  @IsOptional()
  sessionDurationMinutes?: number;
}

export class BlockDatesDto {
  @ApiProperty({ type: [String], example: ['2026-02-14', '2026-02-15'] })
  @IsArray()
  @IsDateString({}, { each: true })
  dates: string[];

  @ApiPropertyOptional({ example: 'Personal leave' })
  @IsString()
  @IsOptional()
  reason?: string;
}
