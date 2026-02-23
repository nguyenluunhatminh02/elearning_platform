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
  ApiBody,
} from '@nestjs/swagger';
import { CoursesService } from './courses.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { QueryCoursesDto } from './dto/query-courses.dto';
import { CreateSectionDto, UpdateSectionDto, ReorderSectionsDto } from './dto/create-section.dto';

@ApiTags('Courses')
@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  // ─── Course Endpoints ────────────────────────────────────────────────────

  @Post()
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a new course (instructor)' })
  @ApiResponse({ status: 201, description: 'Course created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  async createCourse(
    @Body() dto: CreateCourseDto,
    @Headers('x-user-id') userId: string,
  ) {
    return this.coursesService.createCourse(dto, userId);
  }

  @Get()
  @ApiOperation({ summary: 'List published courses with search/filter/pagination' })
  @ApiResponse({ status: 200, description: 'Courses retrieved successfully' })
  async listCourses(@Query() query: QueryCoursesDto) {
    return this.coursesService.listCourses(query);
  }

  @Get('my')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: "Get instructor's own courses" })
  @ApiResponse({ status: 200, description: "Instructor's courses retrieved" })
  async getMyCourses(
    @Headers('x-user-id') userId: string,
    @Query() query: QueryCoursesDto,
  ) {
    return this.coursesService.getMyCourses(userId, query);
  }

  @Get(':idOrSlug')
  @ApiOperation({ summary: 'Get course by ID or slug' })
  @ApiParam({ name: 'idOrSlug', description: 'Course UUID or slug' })
  @ApiResponse({ status: 200, description: 'Course retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async getCourseByIdOrSlug(@Param('idOrSlug') idOrSlug: string) {
    return this.coursesService.getCourseByIdOrSlug(idOrSlug);
  }

  @Put(':id')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update a course (instructor/admin)' })
  @ApiParam({ name: 'id', description: 'Course UUID' })
  @ApiResponse({ status: 200, description: 'Course updated successfully' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async updateCourse(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCourseDto,
    @Headers('x-user-id') userId: string,
  ) {
    return this.coursesService.updateCourse(id, dto, userId);
  }

  @Delete(':id')
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft delete a course (admin)' })
  @ApiParam({ name: 'id', description: 'Course UUID' })
  @ApiResponse({ status: 200, description: 'Course archived successfully' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async deleteCourse(
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('x-user-id') userId: string,
  ) {
    return this.coursesService.deleteCourse(id, userId);
  }

  @Post(':id/publish')
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publish a course (change status to PUBLISHED)' })
  @ApiParam({ name: 'id', description: 'Course UUID' })
  @ApiResponse({ status: 200, description: 'Course published successfully' })
  @ApiResponse({ status: 400, description: 'Course cannot be published (no sections)' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async publishCourse(
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('x-user-id') userId: string,
  ) {
    return this.coursesService.publishCourse(id, userId);
  }

  // ─── Section Endpoints ───────────────────────────────────────────────────

  @Post(':id/sections')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Add a section to a course' })
  @ApiParam({ name: 'id', description: 'Course UUID' })
  @ApiResponse({ status: 201, description: 'Section created successfully' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async addSection(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateSectionDto,
    @Headers('x-user-id') userId: string,
  ) {
    return this.coursesService.addSection(id, dto, userId);
  }

  @Put(':id/sections/:sectionId')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update a section' })
  @ApiParam({ name: 'id', description: 'Course UUID' })
  @ApiParam({ name: 'sectionId', description: 'Section UUID' })
  @ApiResponse({ status: 200, description: 'Section updated successfully' })
  @ApiResponse({ status: 404, description: 'Section not found' })
  async updateSection(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Body() dto: UpdateSectionDto,
    @Headers('x-user-id') userId: string,
  ) {
    return this.coursesService.updateSection(id, sectionId, dto, userId);
  }

  @Delete(':id/sections/:sectionId')
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a section' })
  @ApiParam({ name: 'id', description: 'Course UUID' })
  @ApiParam({ name: 'sectionId', description: 'Section UUID' })
  @ApiResponse({ status: 200, description: 'Section deleted successfully' })
  @ApiResponse({ status: 404, description: 'Section not found' })
  async deleteSection(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Headers('x-user-id') userId: string,
  ) {
    return this.coursesService.deleteSection(id, sectionId, userId);
  }

  @Put(':id/sections/reorder')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Reorder sections within a course' })
  @ApiParam({ name: 'id', description: 'Course UUID' })
  @ApiResponse({ status: 200, description: 'Sections reordered successfully' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async reorderSections(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReorderSectionsDto,
    @Headers('x-user-id') userId: string,
  ) {
    return this.coursesService.reorderSections(id, dto, userId);
  }
}
