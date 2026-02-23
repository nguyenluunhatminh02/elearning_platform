import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/create-category.dto';
import slugify from 'slugify';

interface CategoryTreeNode {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  parentId: string | null;
  coursesCount: number;
  createdAt: Date;
  updatedAt: Date;
  children: CategoryTreeNode[];
}

@Injectable()
export class CategoriesService {
  private readonly logger = new Logger(CategoriesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createCategory(dto: CreateCategoryDto) {
    // Generate slug from name
    const slug = slugify(dto.name, { lower: true, strict: true });

    // Check for duplicate name or slug
    const existing = await this.prisma.category.findFirst({
      where: {
        OR: [{ name: dto.name }, { slug }],
      },
    });

    if (existing) {
      throw new ConflictException('A category with this name already exists');
    }

    // Validate parent exists if provided
    if (dto.parentId) {
      const parent = await this.prisma.category.findUnique({
        where: { id: dto.parentId },
      });
      if (!parent) {
        throw new BadRequestException('Parent category not found');
      }
    }

    const category = await this.prisma.category.create({
      data: {
        name: dto.name,
        slug,
        description: dto.description,
        icon: dto.icon,
        parentId: dto.parentId,
      },
      include: {
        parent: true,
        children: true,
      },
    });

    this.logger.log(`Category created: "${category.name}" (${category.id})`);
    return { message: 'Category created successfully', data: category };
  }

  async getCategories(flat: boolean = false) {
    const categories = await this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: {
        children: {
          orderBy: { name: 'asc' },
          include: {
            children: {
              orderBy: { name: 'asc' },
            },
          },
        },
      },
    });

    if (flat) {
      // Return flat list of all categories
      const allCategories = await this.prisma.category.findMany({
        orderBy: { name: 'asc' },
        include: { parent: true },
      });
      return { data: allCategories };
    }

    // Build tree structure — only root categories (no parent)
    const rootCategories = categories.filter((c: any) => !c.parentId);
    const tree = this.buildCategoryTree(rootCategories, categories);

    return { data: tree };
  }

  private buildCategoryTree(
    roots: Array<Record<string, unknown>>,
    allCategories: Array<Record<string, unknown>>,
  ): CategoryTreeNode[] {
    return roots.map((root) => ({
      id: root.id as string,
      name: root.name as string,
      slug: root.slug as string,
      description: root.description as string | null,
      icon: root.icon as string | null,
      parentId: root.parentId as string | null,
      coursesCount: root.coursesCount as number,
      createdAt: root.createdAt as Date,
      updatedAt: root.updatedAt as Date,
      children: this.buildCategoryTree(
        (root.children ?? []) as Array<Record<string, unknown>>,
        allCategories,
      ),
    }));
  }

  async getCategoryBySlug(slug: string) {
    const category = await this.prisma.category.findUnique({
      where: { slug },
      include: {
        parent: true,
        children: {
          orderBy: { name: 'asc' },
        },
        courses: {
          where: { status: 'PUBLISHED' },
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true,
            title: true,
            slug: true,
            shortDescription: true,
            thumbnail: true,
            price: true,
            discountPrice: true,
            level: true,
            totalStudents: true,
            averageRating: true,
            totalReviews: true,
            instructorId: true,
            createdAt: true,
          },
        },
      },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return { data: category };
  }

  async updateCategory(id: string, dto: UpdateCategoryDto) {
    const category = await this.prisma.category.findUnique({ where: { id } });
    if (!category) {
      throw new NotFoundException('Category not found');
    }

    const updateData: Record<string, unknown> = {};

    if (dto.name && dto.name !== category.name) {
      // Check for duplicate name
      const existing = await this.prisma.category.findFirst({
        where: { name: dto.name, id: { not: id } },
      });
      if (existing) {
        throw new ConflictException('A category with this name already exists');
      }
      updateData.name = dto.name;
      updateData.slug = slugify(dto.name, { lower: true, strict: true });
    }

    if (dto.description !== undefined) {
      updateData.description = dto.description;
    }

    if (dto.icon !== undefined) {
      updateData.icon = dto.icon;
    }

    if (dto.parentId !== undefined) {
      if (dto.parentId === id) {
        throw new BadRequestException('A category cannot be its own parent');
      }
      if (dto.parentId) {
        const parent = await this.prisma.category.findUnique({
          where: { id: dto.parentId },
        });
        if (!parent) {
          throw new BadRequestException('Parent category not found');
        }
      }
      updateData.parentId = dto.parentId;
    }

    const updated = await this.prisma.category.update({
      where: { id },
      data: updateData,
      include: {
        parent: true,
        children: true,
      },
    });

    this.logger.log(`Category updated: "${updated.name}" (${updated.id})`);
    return { message: 'Category updated successfully', data: updated };
  }

  async deleteCategory(id: string) {
    const category = await this.prisma.category.findUnique({
      where: { id },
      include: {
        courses: { select: { id: true }, take: 1 },
        children: { select: { id: true }, take: 1 },
      },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    if (category.courses.length > 0) {
      throw new BadRequestException(
        'Cannot delete a category that has courses assigned. Reassign or delete the courses first.',
      );
    }

    if (category.children.length > 0) {
      throw new BadRequestException(
        'Cannot delete a category that has subcategories. Delete subcategories first.',
      );
    }

    await this.prisma.category.delete({ where: { id } });

    this.logger.log(`Category deleted: "${category.name}" (${id})`);
    return { message: 'Category deleted successfully' };
  }
}
