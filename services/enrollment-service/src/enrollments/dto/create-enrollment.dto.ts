import { IsString, IsNotEmpty, IsOptional, IsDateString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateEnrollmentDto {
  @ApiProperty({ description: 'User ID', example: 'uuid-user-id' })
  @IsString()
  @IsNotEmpty()
  userId!: string;

  @ApiProperty({ description: 'Course ID', example: 'uuid-course-id' })
  @IsString()
  @IsNotEmpty()
  courseId!: string;

  @ApiPropertyOptional({ description: 'Payment ID if paid course' })
  @IsString()
  @IsOptional()
  paymentId?: string;

  @ApiPropertyOptional({ description: 'Enrollment expiry date' })
  @IsDateString()
  @IsOptional()
  expiresAt?: string;
}
