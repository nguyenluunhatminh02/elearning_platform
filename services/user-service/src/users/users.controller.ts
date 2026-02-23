import {
  Controller,
  Get,
  Put,
  Post,
  Param,
  Body,
  Query,
  UploadedFile,
  UseInterceptors,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiConsumes,
  ApiBody,
  ApiQuery,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateRoleDto, Role } from './dto/update-role.dto';

@ApiTags('Users')
@ApiBearerAuth('access-token')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // ─── Profile Endpoints ───────────────────────────────────────────────────

  @Get('profile/:accountId')
  @ApiOperation({ summary: 'Get user profile by account ID' })
  @ApiParam({ name: 'accountId', description: 'The account ID from auth service' })
  @ApiResponse({ status: 200, description: 'Profile retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Profile not found' })
  async getProfile(@Param('accountId') accountId: string) {
    return this.usersService.getProfile(accountId);
  }

  @Put('profile/:accountId')
  @ApiOperation({ summary: 'Update user profile' })
  @ApiParam({ name: 'accountId', description: 'The account ID from auth service' })
  @ApiResponse({ status: 200, description: 'Profile updated successfully' })
  @ApiResponse({ status: 404, description: 'Profile not found' })
  async updateProfile(
    @Param('accountId') accountId: string,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(accountId, dto);
  }

  @Post('profile/:accountId/avatar')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('avatar', {
      limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    }),
  )
  @ApiOperation({ summary: 'Upload user avatar' })
  @ApiParam({ name: 'accountId', description: 'The account ID from auth service' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        avatar: {
          type: 'string',
          format: 'binary',
          description: 'Avatar image file (JPEG, PNG, WebP, GIF). Max 5MB.',
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Avatar uploaded successfully' })
  @ApiResponse({ status: 400, description: 'Invalid file' })
  @ApiResponse({ status: 404, description: 'Profile not found' })
  async uploadAvatar(
    @Param('accountId') accountId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.usersService.uploadAvatar(accountId, file);
  }

  // ─── Instructor Endpoints ────────────────────────────────────────────────

  @Get('instructors')
  @ApiTags('Instructors')
  @ApiOperation({ summary: 'List all instructors' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiResponse({ status: 200, description: 'Instructors list retrieved' })
  async listInstructors(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
  ) {
    return this.usersService.listInstructors({ page, limit, search });
  }

  @Get('instructors/:id')
  @ApiTags('Instructors')
  @ApiOperation({ summary: 'Get instructor details by ID' })
  @ApiParam({ name: 'id', description: 'Instructor profile ID' })
  @ApiResponse({ status: 200, description: 'Instructor details retrieved' })
  @ApiResponse({ status: 404, description: 'Instructor not found' })
  async getInstructorDetails(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.getInstructorDetails(id);
  }

  // ─── Admin Endpoints ─────────────────────────────────────────────────────

  @Get()
  @ApiOperation({ summary: 'List users with pagination and search (admin)' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'role', required: false, enum: Role })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  @ApiQuery({ name: 'sortBy', required: false, type: String })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['asc', 'desc'] })
  @ApiResponse({ status: 200, description: 'Users list retrieved' })
  async listUsers(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('role') role?: Role,
    @Query('isActive') isActive?: boolean,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ) {
    return this.usersService.listUsers({
      page,
      limit,
      search,
      role,
      isActive,
      sortBy,
      sortOrder,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get user by ID' })
  @ApiParam({ name: 'id', description: 'User profile ID' })
  @ApiResponse({ status: 200, description: 'User retrieved successfully' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async getUserById(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.getUserById(id);
  }

  @Put(':id/role')
  @ApiOperation({ summary: 'Update user role (admin)' })
  @ApiParam({ name: 'id', description: 'User profile ID' })
  @ApiResponse({ status: 200, description: 'Role updated successfully' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async updateUserRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.usersService.updateUserRole(id, dto.role);
  }
}
