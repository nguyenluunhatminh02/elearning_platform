import {
  IsString,
  IsNotEmpty,
  IsBoolean,
  IsOptional,
  IsInt,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class UpdateProgressDto {
  @ApiProperty({ description: 'User ID' })
  @IsString()
  @IsNotEmpty()
  userId!: string;

  @ApiProperty({ description: 'Lesson ID' })
  @IsString()
  @IsNotEmpty()
  lessonId!: string;

  @ApiProperty({ description: 'Course ID' })
  @IsString()
  @IsNotEmpty()
  courseId!: string;

  @ApiPropertyOptional({ description: 'Whether the lesson is completed' })
  @IsBoolean()
  @IsOptional()
  isCompleted?: boolean;

  @ApiPropertyOptional({ description: 'Watched duration in seconds', example: 120 })
  @IsInt()
  @Min(0)
  @IsOptional()
  @Type(() => Number)
  watchedDuration?: number;

  @ApiPropertyOptional({ description: 'Total duration of the lesson in seconds', example: 600 })
  @IsInt()
  @Min(0)
  @IsOptional()
  @Type(() => Number)
  totalDuration?: number;

  @ApiPropertyOptional({ description: 'Last playback position in seconds', example: 120 })
  @IsInt()
  @Min(0)
  @IsOptional()
  @Type(() => Number)
  lastPosition?: number;

  @ApiPropertyOptional({ description: 'Total lessons in the course' })
  @IsInt()
  @Min(0)
  @IsOptional()
  @Type(() => Number)
  totalLessonsInCourse?: number;
}
