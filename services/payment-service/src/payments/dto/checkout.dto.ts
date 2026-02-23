import { IsString, IsNotEmpty, IsEnum, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum CheckoutMethod {
  STRIPE = 'STRIPE',
  PAYPAL = 'PAYPAL',
  PAYOS = 'PAYOS',
}

export class CheckoutDto {
  @ApiProperty({ description: 'Course ID to purchase', example: 'uuid-course-id' })
  @IsString()
  @IsNotEmpty()
  courseId!: string;

  @ApiProperty({ description: 'User ID', example: 'uuid-user-id' })
  @IsString()
  @IsNotEmpty()
  userId!: string;

  @ApiProperty({ description: 'Course title for display', example: 'TypeScript Masterclass' })
  @IsString()
  @IsNotEmpty()
  courseTitle!: string;

  @ApiProperty({ description: 'Amount to charge', example: 29.99 })
  amount!: number;

  @ApiPropertyOptional({ description: 'Currency', example: 'USD', default: 'USD' })
  @IsString()
  @IsOptional()
  currency?: string;

  @ApiProperty({ description: 'Success URL after payment', example: 'http://localhost:3000/payment/success' })
  @IsString()
  @IsNotEmpty()
  successUrl!: string;

  @ApiProperty({ description: 'Cancel URL after payment', example: 'http://localhost:3000/payment/cancel' })
  @IsString()
  @IsNotEmpty()
  cancelUrl!: string;
}
