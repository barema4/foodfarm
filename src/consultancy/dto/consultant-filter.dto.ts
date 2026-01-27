import { IsEnum, IsOptional, IsNumber, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '../../common/dto';
import { ConsultationSpecialization } from '../../common/enums';

export class ConsultantFilterDto extends PaginationDto {
  @ApiPropertyOptional({ enum: ConsultationSpecialization })
  @IsEnum(ConsultationSpecialization)
  @IsOptional()
  specialization?: ConsultationSpecialization;

  @ApiPropertyOptional({ example: 4, description: 'Minimum rating' })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(5)
  @IsOptional()
  minRating?: number;

  @ApiPropertyOptional({ example: 'English' })
  @IsOptional()
  language?: string;
}
