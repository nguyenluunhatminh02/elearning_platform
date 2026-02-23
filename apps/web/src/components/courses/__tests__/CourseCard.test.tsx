import React from 'react';
import { render, screen } from '@testing-library/react';
import CourseCard from '../CourseCard';
import type { CourseWithInstructor } from '@/types';
import { CourseLevel, CourseStatus } from '@elearning/shared';

// ─── Mocks ───────────────────────────────────────────────────────────────────

jest.mock('next/link', () => {
  return ({ children, href, ...rest }: { children: React.ReactNode; href: string; [key: string]: unknown }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  );
});

jest.mock('next/image', () => {
  return ({ alt, src, ...rest }: { alt: string; src: string; [key: string]: unknown }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={alt} src={src} {...rest} />
  );
});

jest.mock('lucide-react', () => ({
  BookOpen: (props: Record<string, unknown>) => <svg data-testid="book-open" {...props} />,
  Clock: (props: Record<string, unknown>) => <svg data-testid="clock" {...props} />,
  Users: (props: Record<string, unknown>) => <svg data-testid="users" {...props} />,
  Star: (props: Record<string, unknown>) => <svg data-testid="star" {...props} />,
}));

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeCourse(overrides: Partial<CourseWithInstructor> = {}): CourseWithInstructor {
  const base = {
    id: 'c1',
    title: 'React Masterclass',
    slug: 'react-masterclass',
    description: 'Learn React from scratch.',
    shortDescription: 'A React course.',
    thumbnail: 'https://img.example.com/thumb.jpg',
    price: 49.99,
    discountPrice: null,
    currency: 'USD',
    categoryId: 'cat1',
    instructorId: 'inst1',
    level: CourseLevel.INTERMEDIATE,
    status: CourseStatus.PUBLISHED,
    language: 'en',
    requirements: [] as string[],
    whatYouWillLearn: [] as string[],
    totalLessons: 42,
    totalDuration: 120,
    totalStudents: 1500,
    averageRating: 4.5,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-06-01'),
    instructor: {
      id: 'inst1',
      name: 'John Doe',
      avatar: null,
    },
    category: {
      id: 'cat1',
      name: 'Web Development',
      slug: 'web-development',
    },
  } as CourseWithInstructor;

  return { ...base, ...overrides } as CourseWithInstructor;
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('CourseCard', () => {
  it('should render course title, instructor, and price', () => {
    render(<CourseCard course={makeCourse()} />);

    expect(screen.getByText('React Masterclass')).toBeInTheDocument();
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('$49.99')).toBeInTheDocument();
  });

  it('should show discount price with strikethrough on original', () => {
    const course = makeCourse({ price: 49.99, discountPrice: 19.99 } as Partial<CourseWithInstructor>);
    render(<CourseCard course={course} />);

    // Discounted price should show
    expect(screen.getByText('$19.99')).toBeInTheDocument();
    // Original price with line-through
    const original = screen.getByText('$49.99');
    expect(original).toBeInTheDocument();
    expect(original).toHaveClass('line-through');
  });

  it('should show "Free" for zero price courses', () => {
    const course = makeCourse({ price: 0, discountPrice: null } as Partial<CourseWithInstructor>);
    render(<CourseCard course={course} />);

    expect(screen.getByText('Free')).toBeInTheDocument();
  });

  it('should render rating correctly', () => {
    render(<CourseCard course={makeCourse({ averageRating: 4.5 } as Partial<CourseWithInstructor>)} />);

    expect(screen.getByText('4.5')).toBeInTheDocument();
  });

  it('should link to course detail page', () => {
    render(<CourseCard course={makeCourse({ slug: 'react-masterclass' } as Partial<CourseWithInstructor>)} />);

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/courses/react-masterclass');
  });

  it('should show level badge', () => {
    render(<CourseCard course={makeCourse({ level: CourseLevel.INTERMEDIATE } as Partial<CourseWithInstructor>)} />);

    expect(screen.getByText('INTERMEDIATE')).toBeInTheDocument();
  });

  it('should show category badge', () => {
    render(<CourseCard course={makeCourse()} />);

    expect(screen.getByText('Web Development')).toBeInTheDocument();
  });

  it('should show discount percentage badge when discounted', () => {
    const course = makeCourse({ price: 100, discountPrice: 25 } as Partial<CourseWithInstructor>);
    render(<CourseCard course={course} />);

    expect(screen.getByText('75% OFF')).toBeInTheDocument();
  });

  it('should display total students count', () => {
    render(<CourseCard course={makeCourse({ totalStudents: 1500 } as Partial<CourseWithInstructor>)} />);

    // toLocaleString renders 1,500 (or 1.500 depending on locale)
    expect(screen.getAllByText(/1[,.]500/).length).toBeGreaterThan(0);
  });

  it('should display lesson count', () => {
    render(<CourseCard course={makeCourse({ totalLessons: 42 } as Partial<CourseWithInstructor>)} />);

    expect(screen.getByText('42 lessons')).toBeInTheDocument();
  });

  it('should format duration correctly', () => {
    render(<CourseCard course={makeCourse({ totalDuration: 120 } as Partial<CourseWithInstructor>)} />);
    expect(screen.getByText('2h')).toBeInTheDocument();
  });

  it('should render placeholder when no thumbnail', () => {
    render(<CourseCard course={makeCourse({ thumbnail: null } as Partial<CourseWithInstructor>)} />);

    const icons = screen.getAllByTestId('book-open');
    // The large placeholder icon (h-12 w-12) should be present
    const placeholder = icons.find((el) => el.getAttribute('class')?.includes('h-12'));
    expect(placeholder).toBeTruthy();
  });
});
