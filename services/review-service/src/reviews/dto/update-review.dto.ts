import {
  IsString,
  IsOptional,
  IsInt,
  IsBoolean,
  Min,
  Max,
  MaxLength,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class UpdateReviewDto {
  @ApiPropertyOptional({ description: 'Updated rating (1-5)', example: 4 })
  @IsInt()
  @Min(1)
  @Max(5)
  @IsOptional()
  @Type(() => Number)
  rating?: number;

  @ApiPropertyOptional({ description: 'Updated comment' })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  comment?: string;

  @ApiPropertyOptional({ description: 'Approval status' })
  @IsBoolean()
  @IsOptional()
  isApproved?: boolean;
}
