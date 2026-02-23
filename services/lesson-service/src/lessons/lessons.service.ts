import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaService } from '../kafka/kafka.service';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto, ReorderLessonsDto } from './dto/update-lesson.dto';
import {
  extractYoutubeVideoId,
  encryptVideoId,
  decryptVideoId,
  generateVideoToken,
  verifyVideoToken,
  generateEmbedUrl,
  VideoTokenPayload,
} from './helpers/youtube.helper';

@Injectable()
export class LessonsService {
  private readonly logger = new Logger(LessonsService.name);
  private readonly encryptionKey: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly kafkaService: KafkaService,
    private readonly configService: ConfigService,
  ) {
    this.encryptionKey = this.configService.get<string>(
      'VIDEO_ENCRYPTION_KEY',
      'elearning-video-key-2024-secure-k',
    );
  }

  // ─── Create Lesson ───────────────────────────────────────────────────────

  async createLesson(dto: CreateLessonDto, userId: string) {
    const { youtubeUrl, ...rest } = dto;

    let youtubeVideoId: string | null = null;
    let encryptedVideoId: string | null = null;

    // Extract and encrypt YouTube video ID if a URL is provided
    if (youtubeUrl) {
      const extractedId = extractYoutubeVideoId(youtubeUrl);
      if (!extractedId) {
        throw new BadRequestException(
          'Invalid YouTube URL. Supported formats: youtube.com/watch?v=, youtu.be/, youtube.com/embed/, etc.',
        );
      }
      youtubeVideoId = extractedId;
      encryptedVideoId = encryptVideoId(extractedId, this.encryptionKey);
    }

    // Determine next order if not specified
    let order = dto.order ?? 0;
    if (order === 0) {
      const lastLesson = await this.prisma.lesson.findFirst({
        where: {
          courseId: dto.courseId,
          ...(dto.sectionId ? { sectionId: dto.sectionId } : {}),
        },
        orderBy: { order: 'desc' },
        select: { order: true },
      });
      order = lastLesson ? lastLesson.order + 1 : 0;
    }

    const lesson = await this.prisma.lesson.create({
      data: {
        title: rest.title,
        description: rest.description,
        courseId: rest.courseId,
        sectionId: rest.sectionId,
        order,
        type: rest.type ?? 'VIDEO',
        duration: rest.duration ?? 0,
        youtubeVideoId: encryptedVideoId, // Encrypted video ID stored
        youtubeUrl: youtubeUrl ? '***ENCRYPTED***' : null, // Never store raw URL
        content: rest.content,
        isPreview: rest.isPreview ?? false,
      },
      include: {
        resources: true,
      },
    });

    // Publish Kafka event
    await this.kafkaService.publish('lesson.created', {
      lessonId: lesson.id,
      courseId: lesson.courseId,
      sectionId: lesson.sectionId,
      title: lesson.title,
      type: lesson.type,
      order: lesson.order,
      createdBy: userId,
      createdAt: lesson.createdAt,
    });

    // Publish event for course service to update totalLessons count
    await this.kafkaService.publish('course.lesson.count.update', {
      courseId: lesson.courseId,
      action: 'INCREMENT',
    });

    this.logger.log(`Lesson created: ${lesson.id} for course ${lesson.courseId}`);

    return {
      success: true,
      data: this.sanitizeLesson(lesson),
      message: 'Lesson created successfully',
    };
  }

  // ─── Get Lessons By Course ────────────────────────────────────────────────

  async getLessonsByCourse(
    courseId: string,
    userId?: string,
    isEnrolled: boolean = false,
  ) {
    const where: Record<string, unknown> = {
      courseId,
      isPublished: true,
    };

    // If user is not enrolled, only show preview lessons
    if (!isEnrolled && !userId) {
      where.isPreview = true;
    }

    const lessons = await this.prisma.lesson.findMany({
      where,
      orderBy: [{ sectionId: 'asc' }, { order: 'asc' }],
      include: {
        resources: isEnrolled,
      },
    });

    // Group by section
    const grouped: Record<string, any[]> = {};
    const ungrouped: any[] = [];

    for (const lesson of lessons) {
      const sanitized = this.sanitizeLesson(lesson);
      if (lesson.sectionId) {
        if (!grouped[lesson.sectionId]) {
          grouped[lesson.sectionId] = [];
        }
        grouped[lesson.sectionId].push(sanitized);
      } else {
        ungrouped.push(sanitized);
      }
    }

    return {
      success: true,
      data: {
        courseId,
        totalLessons: lessons.length,
        sections: Object.entries(grouped).map(([sectionId, sectionLessons]) => ({
          sectionId,
          lessons: sectionLessons,
        })),
        ungroupedLessons: ungrouped,
      },
    };
  }

  // ─── Get Lesson By ID ────────────────────────────────────────────────────

  async getLessonById(id: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id },
      include: {
        resources: true,
      },
    });

    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }

    return {
      success: true,
      data: this.sanitizeLesson(lesson),
    };
  }

  // ─── Update Lesson ────────────────────────────────────────────────────────

  async updateLesson(id: string, dto: UpdateLessonDto, userId: string) {
    const existing = await this.prisma.lesson.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Lesson not found');
    }

    const { youtubeUrl, ...rest } = dto;
    const updateData: Record<string, unknown> = { ...rest };

    // Handle YouTube URL change
    if (youtubeUrl !== undefined) {
      if (youtubeUrl === null || youtubeUrl === '') {
        updateData.youtubeVideoId = null;
        updateData.youtubeUrl = null;
      } else {
        const extractedId = extractYoutubeVideoId(youtubeUrl);
        if (!extractedId) {
          throw new BadRequestException('Invalid YouTube URL');
        }
        updateData.youtubeVideoId = encryptVideoId(extractedId, this.encryptionKey);
        updateData.youtubeUrl = '***ENCRYPTED***';
      }
    }

    const lesson = await this.prisma.lesson.update({
      where: { id },
      data: updateData,
      include: {
        resources: true,
      },
    });

    // Publish Kafka event
    await this.kafkaService.publish('lesson.updated', {
      lessonId: lesson.id,
      courseId: lesson.courseId,
      updatedBy: userId,
      updatedFields: Object.keys(dto),
      updatedAt: lesson.updatedAt,
    });

    this.logger.log(`Lesson updated: ${lesson.id}`);

    return {
      success: true,
      data: this.sanitizeLesson(lesson),
      message: 'Lesson updated successfully',
    };
  }

  // ─── Delete Lesson ────────────────────────────────────────────────────────

  async deleteLesson(id: string, userId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id },
    });

    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }

    await this.prisma.lesson.delete({
      where: { id },
    });

    // Publish Kafka event
    await this.kafkaService.publish('lesson.deleted', {
      lessonId: id,
      courseId: lesson.courseId,
      sectionId: lesson.sectionId,
      deletedBy: userId,
      deletedAt: new Date(),
    });

    // Update course totalLessons count
    await this.kafkaService.publish('course.lesson.count.update', {
      courseId: lesson.courseId,
      action: 'DECREMENT',
    });

    this.logger.log(`Lesson deleted: ${id} from course ${lesson.courseId}`);

    return {
      success: true,
      message: 'Lesson deleted successfully',
    };
  }

  // ─── Reorder Lessons ─────────────────────────────────────────────────────

  async reorderLessons(dto: ReorderLessonsDto, userId: string) {
    const updates = dto.lessons.map((item) =>
      this.prisma.lesson.update({
        where: { id: item.id },
        data: { order: item.order },
      }),
    );

    await this.prisma.$transaction(updates);

    this.logger.log(`Lessons reordered by user ${userId}: ${dto.lessons.length} lessons`);

    return {
      success: true,
      message: 'Lessons reordered successfully',
    };
  }

  // ─── Generate Video Access Token ──────────────────────────────────────────

  async generateVideoAccess(
    lessonId: string,
    userId: string,
    isEnrolled: boolean = false,
  ) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
    });

    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }

    if (lesson.type !== 'VIDEO') {
      throw new BadRequestException('This lesson does not contain a video');
    }

    if (!lesson.youtubeVideoId) {
      throw new BadRequestException('No video is associated with this lesson');
    }

    // Preview lessons are accessible to everyone; otherwise, enrollment is required
    if (!lesson.isPreview && !isEnrolled) {
      throw new ForbiddenException(
        'You must be enrolled in this course to access this video',
      );
    }

    // Decrypt the stored video ID for token generation
    let videoId: string;
    try {
      videoId = decryptVideoId(lesson.youtubeVideoId, this.encryptionKey);
    } catch {
      this.logger.error(`Failed to decrypt video ID for lesson ${lessonId}`);
      throw new BadRequestException('Video data is corrupted');
    }

    // Generate a time-limited token (30 minutes)
    const expiryMs = 30 * 60 * 1000;
    const token = generateVideoToken(
      {
        videoId,
        userId,
        courseId: lesson.courseId,
        lessonId: lesson.id,
      },
      this.encryptionKey,
      expiryMs,
    );

    const expiresAt = new Date(Date.now() + expiryMs);

    return {
      success: true,
      data: {
        embedUrl: `/api/v1/lessons/embed/${token}`,
        token,
        expiresAt: expiresAt.toISOString(),
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        duration: lesson.duration,
      },
    };
  }

  // ─── Render Video Embed ───────────────────────────────────────────────────

  async renderVideoEmbed(token: string): Promise<string> {
    const payload = verifyVideoToken(token, this.encryptionKey);

    if (!payload) {
      return this.renderErrorPage('Video access token is invalid or has expired. Please go back and request a new video link.');
    }

    const embedUrl = generateEmbedUrl(payload.videoId);

    // Return an HTML page with the YouTube iframe.
    // The actual YouTube video ID is rendered server-side only in the iframe src.
    // Client-side JavaScript has NO access to the video ID.
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Video Player - E-Learning Platform</title>
  <meta http-equiv="X-Frame-Options" content="SAMEORIGIN">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; frame-src https://www.youtube-nocookie.com; style-src 'unsafe-inline';">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; overflow: hidden; background: #000; }
    .video-container {
      position: relative;
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .video-container iframe {
      width: 100%;
      height: 100%;
      border: none;
    }
    .watermark {
      position: absolute;
      top: 10px;
      right: 10px;
      color: rgba(255,255,255,0.15);
      font-size: 12px;
      font-family: Arial, sans-serif;
      pointer-events: none;
      user-select: none;
      z-index: 10;
    }
  </style>
</head>
<body>
  <div class="video-container">
    <iframe
      src="${embedUrl}"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowfullscreen
      referrerpolicy="strict-origin-when-cross-origin"
    ></iframe>
    <div class="watermark">${payload.userId.substring(0, 8)}</div>
  </div>
  <script>
    // Disable right-click context menu to deter casual copying
    document.addEventListener('contextmenu', function(e) { e.preventDefault(); });
    // Disable view source shortcuts
    document.addEventListener('keydown', function(e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'u' || e.key === 's')) {
        e.preventDefault();
      }
      if (e.key === 'F12') {
        e.preventDefault();
      }
    });
  </script>
</body>
</html>`;
  }

  // ─── Private Helpers ──────────────────────────────────────────────────────

  /**
   * Strip sensitive fields from a lesson before returning to the client.
   * The raw YouTube URL and encrypted video ID are NEVER exposed.
   */
  private sanitizeLesson(lesson: Record<string, unknown>): Record<string, unknown> {
    const sanitized = { ...lesson };
    // Remove encrypted video data - never expose to frontend
    delete sanitized.youtubeVideoId;
    delete sanitized.youtubeUrl;
    // Add a flag indicating whether the lesson has a video
    sanitized.hasVideo = !!(lesson.youtubeVideoId);
    return sanitized;
  }

  /**
   * Render an error page for invalid/expired tokens.
   */
  private renderErrorPage(message: string): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Video Error - E-Learning Platform</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #1a1a2e;
      color: #e0e0e0;
      font-family: Arial, sans-serif;
    }
    .error-container {
      text-align: center;
      padding: 40px;
    }
    .error-container h1 {
      font-size: 24px;
      margin-bottom: 16px;
      color: #e74c3c;
    }
    .error-container p {
      font-size: 16px;
      color: #bbb;
      max-width: 400px;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="error-container">
    <h1>Video Unavailable</h1>
    <p>${message}</p>
  </div>
</body>
</html>`;
  }
}
