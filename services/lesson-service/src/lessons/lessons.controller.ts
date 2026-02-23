import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Headers,
  Res,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { Response } from 'express';
import { LessonsService } from './lessons.service';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto, ReorderLessonsDto } from './dto/update-lesson.dto';

@ApiTags('Lessons')
@Controller('lessons')
export class LessonsController {
  constructor(private readonly lessonsService: LessonsService) {}

  // ─── Create Lesson ───────────────────────────────────────────────────────

  @Post()
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a new lesson (instructor)' })
  @ApiResponse({ status: 201, description: 'Lesson created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input or YouTube URL' })
  async createLesson(
    @Body() dto: CreateLessonDto,
    @Headers('x-user-id') userId: string,
  ) {
    return this.lessonsService.createLesson(dto, userId);
  }

  // ─── Get Lessons By Course ────────────────────────────────────────────────

  @Get('course/:courseId')
  @ApiOperation({ summary: 'Get all lessons for a course (grouped by section)' })
  @ApiParam({ name: 'courseId', description: 'Course UUID' })
  @ApiQuery({ name: 'enrolled', required: false, description: 'Whether user is enrolled' })
  @ApiResponse({ status: 200, description: 'Lessons retrieved successfully' })
  async getLessonsByCourse(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Headers('x-user-id') userId: string,
    @Query('enrolled') enrolled?: string,
  ) {
    const isEnrolled = enrolled === 'true';
    return this.lessonsService.getLessonsByCourse(courseId, userId, isEnrolled);
  }

  // ─── Reorder Lessons (must be before :id route) ──────────────────────────

  @Put('reorder')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Reorder lessons within a course/section' })
  @ApiResponse({ status: 200, description: 'Lessons reordered successfully' })
  async reorderLessons(
    @Body() dto: ReorderLessonsDto,
    @Headers('x-user-id') userId: string,
  ) {
    return this.lessonsService.reorderLessons(dto, userId);
  }

  // ─── Render Video Embed (token-based, no auth header needed) ─────────────

  @Get('embed/:token')
  @ApiOperation({
    summary: 'Render secure video embed page (token-validated, returns HTML)',
  })
  @ApiParam({ name: 'token', description: 'Time-limited video access token' })
  @ApiResponse({ status: 200, description: 'HTML page with YouTube iframe' })
  @ApiResponse({ status: 403, description: 'Token invalid or expired' })
  async renderVideoEmbed(
    @Param('token') token: string,
    @Res() res: Response,
  ) {
    const html = await this.lessonsService.renderVideoEmbed(token);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; frame-src https://www.youtube-nocookie.com; style-src 'unsafe-inline'; script-src 'unsafe-inline'",
    );
    res.send(html);
  }

  // ─── Get Lesson By ID ────────────────────────────────────────────────────

  @Get(':id')
  @ApiOperation({ summary: 'Get lesson details by ID' })
  @ApiParam({ name: 'id', description: 'Lesson UUID' })
  @ApiResponse({ status: 200, description: 'Lesson retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Lesson not found' })
  async getLessonById(@Param('id', ParseUUIDPipe) id: string) {
    return this.lessonsService.getLessonById(id);
  }

  // ─── Update Lesson ────────────────────────────────────────────────────────

  @Put(':id')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update a lesson (instructor/admin)' })
  @ApiParam({ name: 'id', description: 'Lesson UUID' })
  @ApiResponse({ status: 200, description: 'Lesson updated successfully' })
  @ApiResponse({ status: 404, description: 'Lesson not found' })
  async updateLesson(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLessonDto,
    @Headers('x-user-id') userId: string,
  ) {
    return this.lessonsService.updateLesson(id, dto, userId);
  }

  // ─── Delete Lesson ────────────────────────────────────────────────────────

  @Delete(':id')
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a lesson' })
  @ApiParam({ name: 'id', description: 'Lesson UUID' })
  @ApiResponse({ status: 200, description: 'Lesson deleted successfully' })
  @ApiResponse({ status: 404, description: 'Lesson not found' })
  async deleteLesson(
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('x-user-id') userId: string,
  ) {
    return this.lessonsService.deleteLesson(id, userId);
  }

  // ─── Generate Video Access Token ──────────────────────────────────────────

  @Get(':id/video-access')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Generate a time-limited video access token for secure playback',
    description:
      'Verifies enrollment, generates a 30-minute signed token, and returns a proxied embed URL. ' +
      'The actual YouTube video ID is never exposed to the client.',
  })
  @ApiParam({ name: 'id', description: 'Lesson UUID' })
  @ApiQuery({ name: 'enrolled', required: false, description: 'Whether user is enrolled (verified by API gateway)' })
  @ApiResponse({
    status: 200,
    description: 'Video access token generated',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        data: {
          type: 'object',
          properties: {
            embedUrl: { type: 'string', example: '/api/v1/lessons/embed/{token}' },
            token: { type: 'string' },
            expiresAt: { type: 'string', format: 'date-time' },
            lessonId: { type: 'string' },
            lessonTitle: { type: 'string' },
            duration: { type: 'number' },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 403, description: 'Not enrolled in this course' })
  @ApiResponse({ status: 404, description: 'Lesson not found' })
  async generateVideoAccess(
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('x-user-id') userId: string,
    @Query('enrolled') enrolled?: string,
  ) {
    const isEnrolled = enrolled === 'true';
    return this.lessonsService.generateVideoAccess(id, userId, isEnrolled);
  }
}
