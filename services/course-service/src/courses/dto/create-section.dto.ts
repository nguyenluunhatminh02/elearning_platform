import { IsString, IsNotEmpty, IsOptional, IsInt, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class CreateSectionDto {
  @ApiProperty({ description: 'Section title', example: 'Getting Started' })
  @IsString()
  @IsNotEmpty()
  title!: string;

  @ApiPropertyOptional({ description: 'Section order (0-based)', example: 0 })
  @IsInt()
  @IsOptional()
  @Min(0)
  @Type(() => Number)
  order?: number;
}

export class UpdateSectionDto {
  @ApiPropertyOptional({ description: 'Section title' })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiPropertyOptional({ description: 'Section order' })
  @IsInt()
  @IsOptional()
  @Min(0)
  @Type(() => Number)
  order?: number;
}

export class ReorderSectionsDto {
  @ApiProperty({
    description: 'Ordered list of section IDs',
    example: ['section-uuid-1', 'section-uuid-2', 'section-uuid-3'],
    type: [String],
  })
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  sectionIds!: string[];
}
