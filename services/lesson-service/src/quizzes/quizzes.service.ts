import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaService } from '../kafka/kafka.service';
import { CreateQuizDto, UpdateQuizDto } from './dto/create-quiz.dto';

@Injectable()
export class QuizzesService {
  private readonly logger = new Logger(QuizzesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly kafkaService: KafkaService,
  ) {}

  // ─── Create Quiz ─────────────────────────────────────────────────────────

  async createQuiz(dto: CreateQuizDto, userId: string) {
    // Verify the lesson exists
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: dto.lessonId },
    });

    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }

    // Check if a quiz already exists for this lesson
    const existing = await this.prisma.quiz.findUnique({
      where: { lessonId: dto.lessonId },
    });

    if (existing) {
      throw new ConflictException('A quiz already exists for this lesson. Use PUT to update it.');
    }

    const quiz = await this.prisma.quiz.create({
      data: {
        lessonId: dto.lessonId,
        title: dto.title,
        timeLimit: dto.timeLimit,
        passingScore: dto.passingScore ?? 70,
        questions: {
          create: dto.questions.map((q, index) => ({
            question: q.question,
            type: q.type ?? 'multiple_choice',
            options: q.options as object,
            correctAnswer: q.correctAnswer as object,
            explanation: q.explanation,
            points: q.points ?? 1,
            order: q.order ?? index,
          })),
        },
      },
      include: {
        questions: {
          orderBy: { order: 'asc' },
        },
      },
    });

    // Publish Kafka event
    await this.kafkaService.publish('quiz.created', {
      quizId: quiz.id,
      lessonId: quiz.lessonId,
      courseId: lesson.courseId,
      questionCount: quiz.questions.length,
      createdBy: userId,
      createdAt: quiz.createdAt,
    });

    this.logger.log(`Quiz created: ${quiz.id} for lesson ${quiz.lessonId}`);

    return {
      success: true,
      data: this.sanitizeQuiz(quiz),
      message: 'Quiz created successfully',
    };
  }

  // ─── Get Quiz By Lesson ID ────────────────────────────────────────────────

  async getQuizByLessonId(lessonId: string, includeAnswers: boolean = false) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { lessonId },
      include: {
        questions: {
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!quiz) {
      throw new NotFoundException('Quiz not found for this lesson');
    }

    if (includeAnswers) {
      return {
        success: true,
        data: quiz,
      };
    }

    return {
      success: true,
      data: this.sanitizeQuiz(quiz),
    };
  }

  // ─── Update Quiz ─────────────────────────────────────────────────────────

  async updateQuiz(id: string, dto: UpdateQuizDto, userId: string) {
    const existing = await this.prisma.quiz.findUnique({
      where: { id },
      include: { questions: true },
    });

    if (!existing) {
      throw new NotFoundException('Quiz not found');
    }

    // If questions are provided, replace them all (delete old, create new)
    if (dto.questions && dto.questions.length > 0) {
      await this.prisma.$transaction(async (tx) => {
        // Delete old questions
        await tx.quizQuestion.deleteMany({
          where: { quizId: id },
        });

        // Update quiz and create new questions
        await tx.quiz.update({
          where: { id },
          data: {
            title: dto.title ?? existing.title,
            timeLimit: dto.timeLimit !== undefined ? dto.timeLimit : existing.timeLimit,
            passingScore: dto.passingScore ?? existing.passingScore,
            questions: {
              create: dto.questions!.map((q, index) => ({
                question: q.question,
                type: q.type ?? 'multiple_choice',
                options: q.options as object,
                correctAnswer: q.correctAnswer as object,
                explanation: q.explanation,
                points: q.points ?? 1,
                order: q.order ?? index,
              })),
            },
          },
        });
      });
    } else {
      // Update quiz metadata only
      await this.prisma.quiz.update({
        where: { id },
        data: {
          title: dto.title,
          timeLimit: dto.timeLimit,
          passingScore: dto.passingScore,
        },
      });
    }

    const updatedQuiz = await this.prisma.quiz.findUnique({
      where: { id },
      include: {
        questions: {
          orderBy: { order: 'asc' },
        },
      },
    });

    // Publish Kafka event
    await this.kafkaService.publish('quiz.updated', {
      quizId: id,
      lessonId: existing.lessonId,
      updatedBy: userId,
      updatedAt: new Date(),
    });

    this.logger.log(`Quiz updated: ${id}`);

    return {
      success: true,
      data: this.sanitizeQuiz(updatedQuiz!),
      message: 'Quiz updated successfully',
    };
  }

  // ─── Submit Quiz ──────────────────────────────────────────────────────────

  async submitQuiz(
    quizId: string,
    answers: Record<string, unknown>,
    userId: string,
  ) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        questions: {
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }

    // Grade the quiz
    let totalPoints = 0;
    let earnedPoints = 0;
    const results: Array<{
      questionId: string;
      question: string;
      correct: boolean;
      userAnswer: unknown;
      correctAnswer: unknown;
      explanation: string | null;
      points: number;
      earnedPoints: number;
    }> = [];

    for (const question of quiz.questions) {
      totalPoints += question.points;
      const userAnswer = answers[question.id];
      const correctAnswer = question.correctAnswer;

      // Compare answers - handle various formats
      const isCorrect = this.compareAnswers(userAnswer, correctAnswer);
      const qEarned = isCorrect ? question.points : 0;
      earnedPoints += qEarned;

      results.push({
        questionId: question.id,
        question: question.question,
        correct: isCorrect,
        userAnswer,
        correctAnswer: question.correctAnswer,
        explanation: question.explanation,
        points: question.points,
        earnedPoints: qEarned,
      });
    }

    const scorePercentage = totalPoints > 0
      ? Math.round((earnedPoints / totalPoints) * 100)
      : 0;
    const passed = scorePercentage >= quiz.passingScore;

    // Publish Kafka event for progress tracking
    await this.kafkaService.publish('quiz.submitted', {
      quizId: quiz.id,
      lessonId: quiz.lessonId,
      userId,
      score: scorePercentage,
      passed,
      earnedPoints,
      totalPoints,
      submittedAt: new Date(),
    });

    this.logger.log(
      `Quiz ${quizId} submitted by user ${userId}: ${scorePercentage}% (${passed ? 'PASSED' : 'FAILED'})`,
    );

    return {
      success: true,
      data: {
        quizId: quiz.id,
        lessonId: quiz.lessonId,
        score: scorePercentage,
        passed,
        passingScore: quiz.passingScore,
        earnedPoints,
        totalPoints,
        totalQuestions: quiz.questions.length,
        correctAnswers: results.filter((r) => r.correct).length,
        results,
      },
    };
  }

  // ─── Private Helpers ──────────────────────────────────────────────────────

  /**
   * Compare user's answer with the correct answer.
   * Handles string, number, array, and object comparisons.
   */
  private compareAnswers(userAnswer: unknown, correctAnswer: unknown): boolean {
    if (userAnswer === undefined || userAnswer === null) return false;

    // Normalize for comparison
    const normalizeValue = (val: unknown): string => {
      if (Array.isArray(val)) {
        return JSON.stringify(val.map((v) => String(v).trim().toLowerCase()).sort());
      }
      return String(val).trim().toLowerCase();
    };

    return normalizeValue(userAnswer) === normalizeValue(correctAnswer);
  }

  /**
   * Remove correct answers from quiz data when returning to students.
   */
  private sanitizeQuiz(
    quiz: Record<string, unknown> & { questions?: Array<Record<string, unknown>> },
  ): Record<string, unknown> {
    const sanitized = { ...quiz };
    if (sanitized.questions && Array.isArray(sanitized.questions)) {
      sanitized.questions = sanitized.questions.map((q: Record<string, unknown>) => {
        const { correctAnswer, explanation, ...rest } = q;
        return rest;
      });
    }
    return sanitized;
  }
}
