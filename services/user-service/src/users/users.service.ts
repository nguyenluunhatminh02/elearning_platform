import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaService } from '../kafka/kafka.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { Role } from './dto/update-role.dto';
import { KAFKA_TOPICS } from '@elearning/shared';
import sharp from 'sharp';
import * as path from 'path';
import * as fs from 'fs';
import { v4 as uuidv4 } from 'uuid';

interface CreateProfilePayload {
  accountId: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role?: string;
}

interface ListUsersQuery {
  page?: number;
  limit?: number;
  search?: string;
  role?: Role;
  isActive?: boolean;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);
  private readonly uploadsDir: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly kafkaService: KafkaService,
  ) {
    this.uploadsDir = path.resolve(process.cwd(), 'uploads', 'avatars');
    this.ensureUploadsDirExists();
  }

  async onModuleInit(): Promise<void> {
    await this.subscribeToKafkaEvents();
  }

  // ─── Kafka Consumer ──────────────────────────────────────────────────────

  private async subscribeToKafkaEvents(): Promise<void> {
    try {
      await this.kafkaService.subscribe(
        [KAFKA_TOPICS.USER_CREATED],
        async ({ topic, message }) => {
          this.logger.log(`Received Kafka message on topic "${topic}"`);

          if (topic === KAFKA_TOPICS.USER_CREATED) {
            const payload = message as unknown as CreateProfilePayload;
            await this.createProfile(payload);
          }
        },
      );
      this.logger.log('Subscribed to Kafka USER_CREATED topic');
    } catch (error) {
      this.logger.error('Failed to subscribe to Kafka events', error);
    }
  }

  // ─── Profile CRUD ────────────────────────────────────────────────────────

  async createProfile(payload: CreateProfilePayload): Promise<void> {
    const { accountId, email, firstName, lastName, role } = payload;

    try {
      const existing = await this.prisma.userProfile.findUnique({
        where: { accountId },
      });

      if (existing) {
        this.logger.warn(
          `Profile already exists for accountId "${accountId}", skipping creation`,
        );
        return;
      }

      const displayName = firstName && lastName
        ? `${firstName} ${lastName}`
        : email.split('@')[0];

      await this.prisma.userProfile.create({
        data: {
          accountId,
          email,
          firstName: firstName ?? null,
          lastName: lastName ?? null,
          displayName,
          role: (role as Role) ?? Role.STUDENT,
        },
      });

      this.logger.log(`Created profile for accountId "${accountId}"`);
    } catch (error) {
      this.logger.error(
        `Failed to create profile for accountId "${accountId}"`,
        error,
      );
    }
  }

  async getProfile(accountId: string) {
    const profile = await this.prisma.userProfile.findUnique({
      where: { accountId },
    });

    if (!profile) {
      throw new NotFoundException(
        `Profile not found for accountId "${accountId}"`,
      );
    }

    return profile;
  }

  async updateProfile(accountId: string, dto: UpdateProfileDto) {
    const profile = await this.prisma.userProfile.findUnique({
      where: { accountId },
    });

    if (!profile) {
      throw new NotFoundException(
        `Profile not found for accountId "${accountId}"`,
      );
    }

    const updated = await this.prisma.userProfile.update({
      where: { accountId },
      data: {
        ...(dto.firstName !== undefined && { firstName: dto.firstName }),
        ...(dto.lastName !== undefined && { lastName: dto.lastName }),
        ...(dto.displayName !== undefined && { displayName: dto.displayName }),
        ...(dto.bio !== undefined && { bio: dto.bio }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.website !== undefined && { website: dto.website }),
        ...(dto.expertise !== undefined && { expertise: dto.expertise }),
        ...(dto.socialLinks !== undefined && { socialLinks: dto.socialLinks }),
      },
    });

    // Publish user updated event
    await this.kafkaService.publish(KAFKA_TOPICS.USER_UPDATED, {
      accountId: updated.accountId,
      email: updated.email,
      firstName: updated.firstName,
      lastName: updated.lastName,
      displayName: updated.displayName,
      role: updated.role,
      updatedAt: updated.updatedAt.toISOString(),
    });

    return updated;
  }

  // ─── Avatar Upload ────────────────────────────────────────────────────────

  async uploadAvatar(
    accountId: string,
    file: Express.Multer.File,
  ) {
    const profile = await this.prisma.userProfile.findUnique({
      where: { accountId },
    });

    if (!profile) {
      throw new NotFoundException(
        `Profile not found for accountId "${accountId}"`,
      );
    }

    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    // Validate file type
    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedMimeTypes.includes(file.mimetype)) {
      throw new BadRequestException(
        'Invalid file type. Allowed: JPEG, PNG, WebP, GIF',
      );
    }

    // Validate file size (max 5MB)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      throw new BadRequestException('File size exceeds 5MB limit');
    }

    // Delete old avatar if exists
    if (profile.avatar) {
      const oldPath = path.resolve(process.cwd(), profile.avatar);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
        this.logger.debug(`Deleted old avatar: ${oldPath}`);
      }
    }

    // Process and save avatar
    const filename = `${accountId}-${uuidv4()}.webp`;
    const filepath = path.join(this.uploadsDir, filename);

    await sharp(file.buffer)
      .resize(300, 300, { fit: 'cover', position: 'centre' })
      .webp({ quality: 80 })
      .toFile(filepath);

    const avatarPath = `uploads/avatars/${filename}`;

    const updated = await this.prisma.userProfile.update({
      where: { accountId },
      data: { avatar: avatarPath },
    });

    this.logger.log(`Avatar uploaded for accountId "${accountId}": ${avatarPath}`);

    return { avatar: updated.avatar };
  }

  // ─── Admin: List Users ────────────────────────────────────────────────────

  async listUsers(query: ListUsersQuery) {
    const {
      page = 1,
      limit = 10,
      search,
      role,
      isActive,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const safePage = Math.max(page, 1);
    const skip = (safePage - 1) * safeLimit;

    const where: Record<string, unknown> = {};

    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { displayName: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (role) {
      where.role = role;
    }

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    const allowedSortFields = [
      'createdAt',
      'updatedAt',
      'email',
      'firstName',
      'lastName',
      'displayName',
    ];
    const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';

    const [users, total] = await Promise.all([
      this.prisma.userProfile.findMany({
        where,
        skip,
        take: safeLimit,
        orderBy: { [safeSortBy]: sortOrder },
      }),
      this.prisma.userProfile.count({ where }),
    ]);

    return {
      data: users,
      meta: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }

  // ─── Get User By ID ──────────────────────────────────────────────────────

  async getUserById(id: string) {
    const user = await this.prisma.userProfile.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException(`User not found with id "${id}"`);
    }

    return user;
  }

  // ─── Admin: Update Role ───────────────────────────────────────────────────

  async updateUserRole(id: string, role: Role) {
    const user = await this.prisma.userProfile.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException(`User not found with id "${id}"`);
    }

    const updated = await this.prisma.userProfile.update({
      where: { id },
      data: { role },
    });

    // Publish role update event
    await this.kafkaService.publish(KAFKA_TOPICS.USER_UPDATED, {
      accountId: updated.accountId,
      email: updated.email,
      role: updated.role,
      updatedAt: updated.updatedAt.toISOString(),
    });

    this.logger.log(
      `Updated role for user "${id}" to "${role}"`,
    );

    return updated;
  }

  // ─── Instructors ──────────────────────────────────────────────────────────

  async listInstructors(query: { page?: number; limit?: number; search?: string }) {
    const { page = 1, limit = 10, search } = query;

    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const safePage = Math.max(page, 1);
    const skip = (safePage - 1) * safeLimit;

    const where: Record<string, unknown> = {
      role: Role.INSTRUCTOR,
      isActive: true,
    };

    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { displayName: { contains: search, mode: 'insensitive' } },
        { expertise: { hasSome: [search] } },
      ];
    }

    const [instructors, total] = await Promise.all([
      this.prisma.userProfile.findMany({
        where,
        skip,
        take: safeLimit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          accountId: true,
          email: true,
          firstName: true,
          lastName: true,
          displayName: true,
          avatar: true,
          bio: true,
          expertise: true,
          socialLinks: true,
          website: true,
          createdAt: true,
        },
      }),
      this.prisma.userProfile.count({ where }),
    ]);

    return {
      data: instructors,
      meta: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }

  async getInstructorDetails(id: string) {
    const instructor = await this.prisma.userProfile.findFirst({
      where: {
        id,
        role: Role.INSTRUCTOR,
        isActive: true,
      },
      select: {
        id: true,
        accountId: true,
        email: true,
        firstName: true,
        lastName: true,
        displayName: true,
        avatar: true,
        bio: true,
        expertise: true,
        socialLinks: true,
        website: true,
        createdAt: true,
      },
    });

    if (!instructor) {
      throw new NotFoundException(`Instructor not found with id "${id}"`);
    }

    return instructor;
  }

  // ─── Private Helpers ──────────────────────────────────────────────────────

  private ensureUploadsDirExists(): void {
    if (!fs.existsSync(this.uploadsDir)) {
      fs.mkdirSync(this.uploadsDir, { recursive: true });
      this.logger.log(`Created uploads directory: ${this.uploadsDir}`);
    }
  }
}
