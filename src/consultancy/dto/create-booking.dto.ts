import {
  IsString,
  IsEnum,
  IsDateString,
  IsNumber,
  IsArray,
  IsOptional,
  Min,
  IsMongoId,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ConsultationMode } from '../../common/enums';

export class CreateConsultationBookingDto {
  @ApiProperty({ example: '507f1f77bcf86cd799439011' })
  @IsMongoId()
  consultantId: string;

  @ApiProperty({ enum: ConsultationMode })
  @IsEnum(ConsultationMode)
  mode: ConsultationMode;

  @ApiProperty({ example: '2026-02-15' })
  @IsDateString()
  scheduledDate: string;

  @ApiProperty({ example: '10:00', description: 'Time in HH:mm format' })
  @IsString()
  @Matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
  scheduledTime: string;

  @ApiProperty({ example: 60, description: 'Duration in minutes' })
  @IsNumber()
  @Min(15)
  durationMinutes: number;

  @ApiProperty({ example: 'Pest management advice for tomatoes' })
  @IsString()
  topic: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ type: [String], example: ['Tomatoes', 'Peppers'] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  cropTypes?: string[];

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  farmLocation?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  contactPhone?: string;
}
