import {
  IsString,
  IsOptional,
  IsNumber,
  IsArray,
  IsNotEmpty,
  ValidateNested,
  Min,
  Max,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class QuizQuestionDto {
  @ApiProperty({ description: 'Question text', example: 'What is TypeScript?' })
  @IsString()
  @IsNotEmpty()
  question!: string;

  @ApiPropertyOptional({ description: 'Question type', default: 'multiple_choice' })
  @IsString()
  @IsOptional()
  type?: string;

  @ApiProperty({
    description: 'Answer options',
    example: ['A compiled language', 'A superset of JavaScript', 'A database', 'A framework'],
  })
  @IsArray()
  options!: unknown[];

  @ApiProperty({
    description: 'Correct answer(s)',
    example: ['A superset of JavaScript'],
  })
  correctAnswer: unknown;

  @ApiPropertyOptional({ description: 'Explanation for the correct answer' })
  @IsString()
  @IsOptional()
  explanation?: string;

  @ApiPropertyOptional({ description: 'Points for this question', default: 1 })
  @IsNumber()
  @IsOptional()
  @Min(1)
  @Type(() => Number)
  points?: number;

  @ApiPropertyOptional({ description: 'Order position', default: 0 })
  @IsNumber()
  @IsOptional()
  @Min(0)
  @Type(() => Number)
  order?: number;
}

export class CreateQuizDto {
  @ApiProperty({ description: 'Lesson ID this quiz belongs to' })
  @IsString()
  @IsNotEmpty()
  lessonId!: string;

  @ApiProperty({ description: 'Quiz title', example: 'Chapter 1 Quiz' })
  @IsString()
  @IsNotEmpty()
  title!: string;

  @ApiPropertyOptional({ description: 'Time limit in minutes' })
  @IsNumber()
  @IsOptional()
  @Min(1)
  @Type(() => Number)
  timeLimit?: number;

  @ApiPropertyOptional({ description: 'Passing score percentage', default: 70 })
  @IsNumber()
  @IsOptional()
  @Min(0)
  @Max(100)
  @Type(() => Number)
  passingScore?: number;

  @ApiProperty({ description: 'Quiz questions', type: [QuizQuestionDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QuizQuestionDto)
  questions!: QuizQuestionDto[];
}

export class UpdateQuizDto {
  @ApiPropertyOptional({ description: 'Quiz title' })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiPropertyOptional({ description: 'Time limit in minutes' })
  @IsNumber()
  @IsOptional()
  @Min(1)
  @Type(() => Number)
  timeLimit?: number;

  @ApiPropertyOptional({ description: 'Passing score percentage' })
  @IsNumber()
  @IsOptional()
  @Min(0)
  @Max(100)
  @Type(() => Number)
  passingScore?: number;

  @ApiPropertyOptional({ description: 'Quiz questions', type: [QuizQuestionDto] })
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => QuizQuestionDto)
  questions?: QuizQuestionDto[];
}

export class SubmitQuizDto {
  @ApiProperty({
    description: 'Submitted answers keyed by question ID',
    example: { 'question-uuid-1': 'A superset of JavaScript' },
  })
  answers!: Record<string, unknown>;
}
