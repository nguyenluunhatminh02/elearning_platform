import {
  IsString,
  IsOptional,
  IsNumber,
  IsEnum,
  IsBoolean,
  Min,
  MaxLength,
  MinLength,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { LessonTypeEnum } from './create-lesson.dto';

export class UpdateLessonDto {
  @ApiPropertyOptional({ description: 'Lesson title' })
  @IsString()
  @IsOptional()
  @MinLength(2)
  @MaxLength(300)
  title?: string;

  @ApiPropertyOptional({ description: 'Lesson description' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ description: 'Section ID within the course' })
  @IsString()
  @IsOptional()
  sectionId?: string;

  @ApiPropertyOptional({ description: 'Order position' })
  @IsNumber()
  @IsOptional()
  @Min(0)
  @Type(() => Number)
  order?: number;

  @ApiPropertyOptional({ description: 'Lesson type', enum: LessonTypeEnum })
  @IsEnum(LessonTypeEnum)
  @IsOptional()
  type?: LessonTypeEnum;

  @ApiPropertyOptional({ description: 'YouTube URL for video lessons' })
  @IsString()
  @IsOptional()
  youtubeUrl?: string;

  @ApiPropertyOptional({ description: 'Text content for text-type lessons' })
  @IsString()
  @IsOptional()
  content?: string;

  @ApiPropertyOptional({ description: 'Whether this lesson is a free preview' })
  @IsBoolean()
  @IsOptional()
  isPreview?: boolean;

  @ApiPropertyOptional({ description: 'Whether this lesson is published' })
  @IsBoolean()
  @IsOptional()
  isPublished?: boolean;

  @ApiPropertyOptional({ description: 'Lesson duration in seconds' })
  @IsNumber()
  @IsOptional()
  @Min(0)
  @Type(() => Number)
  duration?: number;
}

export class ReorderLessonItem {
  @IsString()
  id!: string;

  @IsNumber()
  @Min(0)
  @Type(() => Number)
  order!: number;
}

export class ReorderLessonsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReorderLessonItem)
  lessons!: ReorderLessonItem[];
}
