import {
  IsString,
  IsArray,
  IsOptional,
  IsDateString,
  IsMongoId,
  ValidateNested,
  IsNumber,
  IsEnum,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RecommendationType } from '../../common/enums';

export class FollowUpActionDto {
  @ApiProperty({ example: 'Apply organic pesticide' })
  @IsString()
  action: string;

  @ApiPropertyOptional({ example: '2026-02-28' })
  @IsDateString()
  @IsOptional()
  dueDate?: string;
}

export class ProductRecommendationDto {
  @ApiPropertyOptional({ example: '507f1f77bcf86cd799439011' })
  @IsMongoId()
  @IsOptional()
  product?: string;

  @ApiProperty({ example: 'Neem Oil Pesticide' })
  @IsString()
  productName: string;

  @ApiPropertyOptional({ example: 2 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  quantity?: number;

  @ApiPropertyOptional({ example: 'Apply 5ml per litre of water' })
  @IsString()
  @IsOptional()
  applicationInstructions?: string;

  @ApiPropertyOptional({ enum: RecommendationType })
  @IsEnum(RecommendationType)
  @IsOptional()
  type?: RecommendationType;

  @ApiPropertyOptional({ example: 'high' })
  @IsString()
  @IsOptional()
  priority?: string;

  @ApiPropertyOptional({ example: 25000 })
  @IsNumber()
  @IsOptional()
  estimatedCost?: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  expectedBenefit?: string;

  @ApiPropertyOptional({ example: 'Within 2 weeks' })
  @IsString()
  @IsOptional()
  timeframe?: string;
}

export class CreateSessionNotesDto {
  @ApiProperty({ example: '507f1f77bcf86cd799439011' })
  @IsMongoId()
  bookingId: string;

  @ApiProperty({ example: 'Discussed pest control strategies for tomato crop' })
  @IsString()
  summary: string;

  @ApiProperty({
    example: 'Farmer reported aphid infestation on tomato plants...',
  })
  @IsString()
  detailedNotes: string;

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  keyObservations?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  recommendations?: string[];

  @ApiPropertyOptional({ type: [ProductRecommendationDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductRecommendationDto)
  @IsOptional()
  productRecommendations?: ProductRecommendationDto[];

  @ApiPropertyOptional({ type: [FollowUpActionDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FollowUpActionDto)
  @IsOptional()
  followUpActions?: FollowUpActionDto[];

  @ApiPropertyOptional({ example: '2026-03-15' })
  @IsDateString()
  @IsOptional()
  nextFollowUpDate?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  attachments?: string[];
}
