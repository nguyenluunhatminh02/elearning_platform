import Link from 'next/link';
import Image from 'next/image';
import {
  GraduationCap,
  BookOpen,
  Users,
  Award,
  PlayCircle,
  ArrowRight,
  Star,
  Clock,
  TrendingUp,
  Globe,
  CheckCircle,
  Zap,
} from 'lucide-react';
import { FeaturedCourses } from '@/components/home/FeaturedCourses';
import { CategoriesSection } from '@/components/home/CategoriesSection';

const stats = [
  { label: 'Active Students', value: '50,000+', icon: Users, color: 'text-primary-500' },
  { label: 'Expert Courses', value: '2,500+', icon: BookOpen, color: 'text-secondary-500' },
  { label: 'Instructors', value: '500+', icon: GraduationCap, color: 'text-accent-500' },
  { label: 'Certificates Issued', value: '30,000+', icon: Award, color: 'text-purple-500' },
];

const features = [
  {
    icon: PlayCircle,
    title: 'Video Lessons',
    description: 'High-quality video content from industry experts you can watch at your own pace.',
    color: 'bg-primary-100 text-primary-600 dark:bg-primary-900/30 dark:text-primary-400',
  },
  {
    icon: CheckCircle,
    title: 'Quizzes & Assessments',
    description: 'Test your knowledge with interactive quizzes and get instant feedback.',
    color: 'bg-secondary-100 text-secondary-600 dark:bg-secondary-900/30 dark:text-secondary-400',
  },
  {
    icon: Award,
    title: 'Certificates',
    description: 'Earn certificates upon completion to showcase your skills to employers.',
    color: 'bg-accent-100 text-accent-600 dark:bg-accent-900/30 dark:text-accent-400',
  },
  {
    icon: Globe,
    title: 'Learn Anywhere',
    description: 'Access your courses from any device, anytime, anywhere in the world.',
    color: 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400',
  },
  {
    icon: TrendingUp,
    title: 'Track Progress',
    description: 'Monitor your learning journey with detailed progress tracking and analytics.',
    color: 'bg-pink-100 text-pink-600 dark:bg-pink-900/30 dark:text-pink-400',
  },
  {
    icon: Zap,
    title: 'Lifetime Access',
    description: 'Once enrolled, enjoy lifetime access to course materials and updates.',
    color: 'bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400',
  },
];

const testimonials = [
  {
    name: 'Sarah Johnson',
    role: 'Frontend Developer',
    avatar: '/testimonials/avatar1.jpg',
    content:
      'EduPlatform completely transformed my career. The courses are well-structured and the instructors are top-notch. I landed my dream job within 3 months!',
    rating: 5,
  },
  {
    name: 'Michael Chen',
    role: 'Data Scientist',
    avatar: '/testimonials/avatar2.jpg',
    content:
      'The data science track is excellent. Real-world projects and expert guidance helped me transition from marketing to data science seamlessly.',
    rating: 5,
  },
  {
    name: 'Emily Rodriguez',
    role: 'UX Designer',
    avatar: '/testimonials/avatar3.jpg',
    content:
      'I love the flexibility of learning at my own pace. The community and support are amazing. Best investment I have ever made in my education.',
    rating: 5,
  },
];

export default function HomePage() {
  return (
    <>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary-50 via-white to-secondary-50 dark:from-surface-900 dark:via-surface-950 dark:to-surface-900">
        {/* Background Decoration */}
        <div className="absolute inset-0 -z-10">
          <div className="absolute -top-40 right-0 h-[500px] w-[500px] rounded-full bg-primary-200/30 blur-3xl dark:bg-primary-900/20" />
          <div className="absolute -bottom-40 left-0 h-[500px] w-[500px] rounded-full bg-secondary-200/30 blur-3xl dark:bg-secondary-900/20" />
        </div>

        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8 lg:py-36">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div className="max-w-2xl">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary-200 bg-primary-50 px-4 py-1.5 text-sm font-medium text-primary-700 dark:border-primary-800 dark:bg-primary-900/30 dark:text-primary-400">
                <Zap className="h-4 w-4" />
                New courses added weekly
              </div>
              <h1 className="text-4xl font-extrabold tracking-tight text-surface-900 sm:text-5xl lg:text-6xl dark:text-white">
                Learn Without{' '}
                <span className="gradient-text">Limits</span>
              </h1>
              <p className="mt-6 text-lg leading-relaxed text-surface-600 dark:text-surface-400">
                Discover thousands of courses from world-class instructors. Build new skills,
                advance your career, and explore new passions — all at your own pace.
              </p>
              <div className="mt-8 flex flex-wrap gap-4">
                <Link href="/courses" className="btn-primary gap-2 px-8 py-3 text-base">
                  Start Learning Today
                  <ArrowRight className="h-5 w-5" />
                </Link>
                <Link href="/about" className="btn-secondary gap-2 px-8 py-3 text-base">
                  <PlayCircle className="h-5 w-5" />
                  How It Works
                </Link>
              </div>
              <div className="mt-10 flex items-center gap-6">
                <div className="flex -space-x-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-primary-400 to-primary-600 text-xs font-semibold text-white dark:border-surface-900"
                    >
                      {String.fromCharCode(64 + i)}
                    </div>
                  ))}
                </div>
                <div>
                  <div className="flex items-center gap-1">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="mt-0.5 text-sm text-surface-500 dark:text-surface-400">
                    Trusted by <strong className="text-surface-700 dark:text-surface-200">50,000+</strong> students
                  </p>
                </div>
              </div>
            </div>

            {/* Hero Visual */}
            <div className="relative hidden lg:block">
              <div className="relative mx-auto w-full max-w-lg">
                {/* Main card */}
                <div className="card overflow-hidden p-0">
                  <div className="aspect-video bg-gradient-to-br from-primary-500 to-primary-700 p-8 text-white">
                    <PlayCircle className="mb-4 h-16 w-16 opacity-80" />
                    <h3 className="text-xl font-bold">Complete Web Development</h3>
                    <p className="mt-1 text-sm text-primary-100">12 hours · 48 lessons</p>
                  </div>
                  <div className="p-5">
                    <div className="mb-3 flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-primary-100 dark:bg-primary-900" />
                      <div>
                        <p className="text-sm font-semibold text-surface-900 dark:text-white">John Doe</p>
                        <p className="text-xs text-surface-500">Senior Developer</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                        <span className="text-sm font-medium text-surface-700 dark:text-surface-300">4.9</span>
                        <span className="text-xs text-surface-400">(2.3k)</span>
                      </div>
                      <span className="text-lg font-bold text-primary-600 dark:text-primary-400">$49.99</span>
                    </div>
                  </div>
                </div>

                {/* Floating card - stats */}
                <div className="absolute -left-8 bottom-24 card flex items-center gap-3 px-5 py-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary-100 dark:bg-secondary-900/30">
                    <TrendingUp className="h-5 w-5 text-secondary-600 dark:text-secondary-400" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-surface-900 dark:text-white">89%</p>
                    <p className="text-xs text-surface-500">Completion Rate</p>
                  </div>
                </div>

                {/* Floating card - enrolled */}
                <div className="absolute -right-4 top-8 card flex items-center gap-3 px-5 py-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-100 dark:bg-accent-900/30">
                    <Users className="h-5 w-5 text-accent-600 dark:text-accent-400" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-surface-900 dark:text-white">1,200+</p>
                    <p className="text-xs text-surface-500">Students Enrolled</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="border-y border-surface-200 bg-white dark:border-surface-800 dark:bg-surface-900">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label} className="text-center">
                <stat.icon className={`mx-auto h-8 w-8 ${stat.color}`} />
                <p className="mt-3 text-3xl font-extrabold text-surface-900 dark:text-white">
                  {stat.value}
                </p>
                <p className="mt-1 text-sm text-surface-500 dark:text-surface-400">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Courses */}
      <section className="bg-surface-50 py-20 dark:bg-surface-950">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="section-heading">Featured Courses</h2>
            <p className="section-subheading mx-auto max-w-2xl">
              Explore our most popular courses chosen by thousands of students worldwide
            </p>
          </div>
          <div className="mt-12">
            <FeaturedCourses />
          </div>
          <div className="mt-10 text-center">
            <Link href="/courses" className="btn-secondary gap-2">
              Browse All Courses
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="bg-white py-20 dark:bg-surface-900">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="section-heading">Explore Categories</h2>
            <p className="section-subheading mx-auto max-w-2xl">
              Find the perfect course in your area of interest
            </p>
          </div>
          <div className="mt-12">
            <CategoriesSection />
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="bg-surface-50 py-20 dark:bg-surface-950">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="section-heading">Why Choose EduPlatform?</h2>
            <p className="section-subheading mx-auto max-w-2xl">
              Everything you need for an exceptional learning experience
            </p>
          </div>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <div key={feature.title} className="card p-6">
                <div
                  className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ${feature.color}`}
                >
                  <feature.icon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-surface-900 dark:text-white">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-surface-600 dark:text-surface-400">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="bg-white py-20 dark:bg-surface-900">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="section-heading">What Our Students Say</h2>
            <p className="section-subheading mx-auto max-w-2xl">
              Join thousands of satisfied learners who have transformed their careers
            </p>
          </div>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {testimonials.map((testimonial) => (
              <div key={testimonial.name} className="card p-6">
                <div className="flex items-center gap-1">
                  {[...Array(testimonial.rating)].map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-surface-600 dark:text-surface-400">
                  &ldquo;{testimonial.content}&rdquo;
                </p>
                <div className="mt-6 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-primary-400 to-primary-600 text-sm font-bold text-white">
                    {testimonial.name.charAt(0)}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-surface-900 dark:text-white">
                      {testimonial.name}
                    </p>
                    <p className="text-xs text-surface-500 dark:text-surface-400">
                      {testimonial.role}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative overflow-hidden bg-gradient-to-r from-primary-600 to-primary-800 py-20 dark:from-primary-800 dark:to-primary-950">
        <div className="absolute inset-0 -z-10">
          <div className="absolute right-0 top-0 h-[300px] w-[300px] rounded-full bg-white/10 blur-3xl" />
          <div className="absolute bottom-0 left-0 h-[300px] w-[300px] rounded-full bg-white/10 blur-3xl" />
        </div>
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-3xl font-extrabold text-white sm:text-4xl lg:text-5xl">
            Ready to Start Your Learning Journey?
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-primary-100">
            Join over 50,000 students already learning on EduPlatform. Get access to thousands
            of courses and start building your future today.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-lg bg-white px-8 py-3 text-base font-semibold text-primary-700 shadow-sm transition-all hover:bg-primary-50 hover:shadow-md"
            >
              Get Started Free
              <ArrowRight className="h-5 w-5" />
            </Link>
            <Link
              href="/courses"
              className="inline-flex items-center gap-2 rounded-lg border border-white/30 px-8 py-3 text-base font-semibold text-white transition-all hover:bg-white/10"
            >
              Browse Courses
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
