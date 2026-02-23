import {
  IsString,
  IsOptional,
  IsNumber,
  IsEnum,
  IsNotEmpty,
  IsBoolean,
  Min,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export enum LessonTypeEnum {
  VIDEO = 'VIDEO',
  TEXT = 'TEXT',
  QUIZ = 'QUIZ',
}

export class CreateLessonDto {
  @ApiProperty({ description: 'Lesson title', example: 'Introduction to Variables' })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(300)
  title!: string;

  @ApiPropertyOptional({ description: 'Lesson description' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ description: 'Course ID this lesson belongs to' })
  @IsString()
  @IsNotEmpty()
  courseId!: string;

  @ApiPropertyOptional({ description: 'Section ID within the course' })
  @IsString()
  @IsOptional()
  sectionId?: string;

  @ApiPropertyOptional({ description: 'Order position within the section/course', default: 0 })
  @IsNumber()
  @IsOptional()
  @Min(0)
  @Type(() => Number)
  order?: number;

  @ApiPropertyOptional({
    description: 'Lesson type',
    enum: LessonTypeEnum,
    default: LessonTypeEnum.VIDEO,
  })
  @IsEnum(LessonTypeEnum)
  @IsOptional()
  type?: LessonTypeEnum;

  @ApiPropertyOptional({
    description: 'YouTube URL for video lessons (various formats supported)',
    example: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  })
  @IsString()
  @IsOptional()
  youtubeUrl?: string;

  @ApiPropertyOptional({ description: 'Text content for text-type lessons' })
  @IsString()
  @IsOptional()
  content?: string;

  @ApiPropertyOptional({ description: 'Whether this lesson is a free preview', default: false })
  @IsBoolean()
  @IsOptional()
  isPreview?: boolean;

  @ApiPropertyOptional({ description: 'Lesson duration in seconds', default: 0 })
  @IsNumber()
  @IsOptional()
  @Min(0)
  @Type(() => Number)
  duration?: number;
}
