import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ProgressService } from './progress.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import { IsString, IsNotEmpty, IsNumber, IsBoolean, IsOptional, Min } from 'class-validator';

// ─── DTOs ────────────────────────────────────────────────────────────────────

export class UpdateProgressDto {
  @IsString()
  @IsNotEmpty()
  lessonId: string;

  @IsString()
  @IsNotEmpty()
  courseId: string;

  @IsBoolean()
  @IsOptional()
  isCompleted?: boolean;

  @IsNumber()
  @Min(0)
  @IsOptional()
  watchedDuration?: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  totalDuration?: number;
}

// ─── Controller ──────────────────────────────────────────────────────────────

@ApiTags('Progress')
@Controller('progress')
export class ProgressController {
  constructor(private readonly progressService: ProgressService) {}

  @Post('update')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update learning progress' })
  async updateProgress(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: UpdateProgressDto,
  ) {
    return this.progressService.updateProgress(user.id, dto);
  }

  @Get('course/:courseId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get progress for a specific course' })
  async getCourseProgress(
    @Param('courseId') courseId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.progressService.getCourseProgress(user.id, courseId);
  }

  @Get('dashboard')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get learning dashboard overview' })
  async getDashboard(@CurrentUser() user: CurrentUserPayload) {
    return this.progressService.getDashboard(user.id);
  }
}
