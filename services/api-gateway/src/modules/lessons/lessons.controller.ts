import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { LessonsService } from './lessons.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser, CurrentUserPayload } from '../../common/decorators/current-user.decorator';
import { UserRole, LessonType } from '@elearning/shared';
import { IsString, IsOptional, IsNumber, IsEnum, IsBoolean, Min, IsNotEmpty } from 'class-validator';

// ─── DTOs ────────────────────────────────────────────────────────────────────

export class CreateLessonDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsNotEmpty()
  sectionId: string;

  @IsNumber()
  @Min(0)
  @IsOptional()
  order?: number;

  @IsEnum(LessonType)
  type: LessonType;

  @IsNumber()
  @Min(0)
  @IsOptional()
  duration?: number;

  @IsString()
  @IsOptional()
  videoUrl?: string;

  @IsString()
  @IsOptional()
  youtubeVideoId?: string;

  @IsString()
  @IsOptional()
  content?: string;

  @IsBoolean()
  @IsOptional()
  isPreview?: boolean;
}

export class UpdateLessonDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsNumber()
  @Min(0)
  @IsOptional()
  order?: number;

  @IsEnum(LessonType)
  @IsOptional()
  type?: LessonType;

  @IsNumber()
  @Min(0)
  @IsOptional()
  duration?: number;

  @IsString()
  @IsOptional()
  videoUrl?: string;

  @IsString()
  @IsOptional()
  youtubeVideoId?: string;

  @IsString()
  @IsOptional()
  content?: string;

  @IsBoolean()
  @IsOptional()
  isPreview?: boolean;
}

// ─── Controller ──────────────────────────────────────────────────────────────

@ApiTags('Lessons')
@Controller()
export class LessonsController {
  constructor(private readonly lessonsService: LessonsService) {}

  @Post('courses/:courseId/lessons')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a lesson in a course' })
  async create(
    @Param('courseId') courseId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateLessonDto,
  ) {
    return this.lessonsService.create(courseId, user.id, dto);
  }

  @Get('courses/:courseId/lessons')
  @ApiOperation({ summary: 'List lessons for a course' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async findAll(
    @Param('courseId') courseId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.lessonsService.findAll(courseId, { page, limit });
  }

  @Get('courses/:courseId/lessons/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get a specific lesson' })
  async findOne(
    @Param('courseId') courseId: string,
    @Param('id') id: string,
  ) {
    return this.lessonsService.findOne(courseId, id);
  }

  @Put('courses/:courseId/lessons/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update a lesson' })
  async update(
    @Param('courseId') courseId: string,
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: UpdateLessonDto,
  ) {
    return this.lessonsService.update(courseId, id, user.id, dto);
  }

  @Delete('courses/:courseId/lessons/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Delete a lesson' })
  async remove(
    @Param('courseId') courseId: string,
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.lessonsService.remove(courseId, id, user.id);
  }

  @Get('lessons/:id/video-url')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get protected YouTube embed URL for a lesson' })
  async getVideoUrl(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.lessonsService.getVideoUrl(id, user.id);
  }
}
