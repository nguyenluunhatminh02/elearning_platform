import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Headers,
  Query,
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
import { QuizzesService } from './quizzes.service';
import { CreateQuizDto, UpdateQuizDto, SubmitQuizDto } from './dto/create-quiz.dto';

@ApiTags('Quizzes')
@Controller('quizzes')
export class QuizzesController {
  constructor(private readonly quizzesService: QuizzesService) {}

  // ─── Create Quiz ─────────────────────────────────────────────────────────

  @Post()
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a quiz for a lesson (instructor)' })
  @ApiResponse({ status: 201, description: 'Quiz created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiResponse({ status: 404, description: 'Lesson not found' })
  @ApiResponse({ status: 409, description: 'Quiz already exists for this lesson' })
  async createQuiz(
    @Body() dto: CreateQuizDto,
    @Headers('x-user-id') userId: string,
  ) {
    return this.quizzesService.createQuiz(dto, userId);
  }

  // ─── Get Quiz By Lesson ID ────────────────────────────────────────────────

  @Get(':lessonId')
  @ApiOperation({ summary: 'Get quiz by lesson ID' })
  @ApiParam({ name: 'lessonId', description: 'Lesson UUID' })
  @ApiQuery({
    name: 'includeAnswers',
    required: false,
    description: 'Include correct answers (instructor only)',
  })
  @ApiResponse({ status: 200, description: 'Quiz retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Quiz not found' })
  async getQuizByLessonId(
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Query('includeAnswers') includeAnswers?: string,
  ) {
    return this.quizzesService.getQuizByLessonId(
      lessonId,
      includeAnswers === 'true',
    );
  }

  // ─── Update Quiz ─────────────────────────────────────────────────────────

  @Put(':id')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update a quiz (instructor)' })
  @ApiParam({ name: 'id', description: 'Quiz UUID' })
  @ApiResponse({ status: 200, description: 'Quiz updated successfully' })
  @ApiResponse({ status: 404, description: 'Quiz not found' })
  async updateQuiz(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateQuizDto,
    @Headers('x-user-id') userId: string,
  ) {
    return this.quizzesService.updateQuiz(id, dto, userId);
  }

  // ─── Submit Quiz ──────────────────────────────────────────────────────────

  @Post(':id/submit')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Submit quiz answers for grading' })
  @ApiParam({ name: 'id', description: 'Quiz UUID' })
  @ApiResponse({
    status: 201,
    description: 'Quiz graded successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        data: {
          type: 'object',
          properties: {
            quizId: { type: 'string' },
            score: { type: 'number' },
            passed: { type: 'boolean' },
            passingScore: { type: 'number' },
            earnedPoints: { type: 'number' },
            totalPoints: { type: 'number' },
            totalQuestions: { type: 'number' },
            correctAnswers: { type: 'number' },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Quiz not found' })
  async submitQuiz(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitQuizDto,
    @Headers('x-user-id') userId: string,
  ) {
    return this.quizzesService.submitQuiz(id, dto.answers, userId);
  }
}
