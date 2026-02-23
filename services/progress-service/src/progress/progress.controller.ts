import {
  Controller,
  Get,
  Post,
  Body,
  Param,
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
} from '@nestjs/swagger';
import { ProgressService } from './progress.service';
import { UpdateProgressDto } from './dto/update-progress.dto';

@ApiTags('Progress')
@ApiBearerAuth('access-token')
@Controller('progress')
export class ProgressController {
  constructor(private readonly progressService: ProgressService) {}

  @Post('update')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update lesson progress' })
  @ApiResponse({ status: 200, description: 'Progress updated' })
  async updateProgress(@Body() dto: UpdateProgressDto) {
    return this.progressService.updateLessonProgress(dto);
  }

  @Get('course/:courseId/:userId')
  @ApiOperation({ summary: 'Get course progress for a user' })
  @ApiParam({ name: 'courseId', description: 'Course ID' })
  @ApiParam({ name: 'userId', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'Course progress retrieved' })
  async getCourseProgress(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.progressService.getCourseProgress(userId, courseId);
  }

  @Get('dashboard/:userId')
  @ApiOperation({ summary: 'Get learning dashboard stats' })
  @ApiParam({ name: 'userId', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'Dashboard data retrieved' })
  async getDashboard(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.progressService.getDashboard(userId);
  }

  @Get('lesson/:lessonId/:userId')
  @ApiOperation({ summary: 'Get lesson progress for a user' })
  @ApiParam({ name: 'lessonId', description: 'Lesson ID' })
  @ApiParam({ name: 'userId', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'Lesson progress retrieved' })
  async getLessonProgress(
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.progressService.getLessonProgress(userId, lessonId);
  }
}
