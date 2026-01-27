import {
  IsString,
  IsNumber,
  IsArray,
  IsEnum,
  IsOptional,
  Min,
  ArrayMinSize,
  ValidateNested,
  IsUrl,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ConsultationSpecialization } from '../../common/enums';

export class QualificationDto {
  @ApiProperty({ example: 'BSc. Agriculture' })
  @IsString()
  title: string;

  @ApiProperty({ example: 'Makerere University' })
  @IsString()
  institution: string;

  @ApiPropertyOptional({ example: 2015 })
  @IsNumber()
  @IsOptional()
  yearObtained?: number;

  @ApiPropertyOptional()
  @IsUrl()
  @IsOptional()
  certificateUrl?: string;
}

export class CreateConsultantProfileDto {
  @ApiProperty({
    enum: ConsultationSpecialization,
    isArray: true,
    example: [
      ConsultationSpecialization.CROP_MANAGEMENT,
      ConsultationSpecialization.SOIL_HEALTH,
    ],
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(ConsultationSpecialization, { each: true })
  specializations: ConsultationSpecialization[];

  @ApiPropertyOptional({ type: [QualificationDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QualificationDto)
  @IsOptional()
  qualifications?: QualificationDto[];

  @ApiProperty({ example: 5 })
  @IsNumber()
  @Min(0)
  experienceYears: number;

  @ApiProperty({ example: 'Experienced agricultural consultant...' })
  @IsString()
  bio: string;

  @ApiProperty({ example: 50000, description: 'Hourly rate in UGX' })
  @IsNumber()
  @Min(0)
  hourlyRate: number;

  @ApiPropertyOptional({ type: [String], example: ['English', 'Luganda'] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  languages?: string[];

  @ApiPropertyOptional()
  @IsUrl()
  @IsOptional()
  profileImage?: string;

  @ApiPropertyOptional()
  @IsUrl()
  @IsOptional()
  videoCallLink?: string;
}
