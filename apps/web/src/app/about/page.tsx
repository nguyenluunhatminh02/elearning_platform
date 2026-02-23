import { Users, BookOpen, Award, Globe, Target, Heart } from 'lucide-react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About Us',
  description: 'Learn about EduPlatform and our mission to make quality education accessible to everyone.',
};

const stats = [
  { label: 'Students', value: '50,000+', icon: Users },
  { label: 'Courses', value: '2,500+', icon: BookOpen },
  { label: 'Instructors', value: '500+', icon: Award },
  { label: 'Countries', value: '120+', icon: Globe },
];

const values = [
  {
    icon: Target,
    title: 'Accessibility',
    description: 'We believe quality education should be accessible to everyone, regardless of their background or location.',
  },
  {
    icon: Heart,
    title: 'Community',
    description: 'We foster a supportive community where learners and instructors can connect and grow together.',
  },
  {
    icon: Award,
    title: 'Excellence',
    description: 'We maintain high standards for our courses and continuously improve the learning experience.',
  },
];

const team = [
  { name: 'Alex Johnson', role: 'CEO & Co-Founder', avatar: 'AJ' },
  { name: 'Sarah Chen', role: 'CTO & Co-Founder', avatar: 'SC' },
  { name: 'Michael Park', role: 'Head of Education', avatar: 'MP' },
  { name: 'Emily Davis', role: 'Head of Design', avatar: 'ED' },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
      {/* Hero */}
      <section className="text-center">
        <h1 className="text-4xl font-extrabold tracking-tight text-surface-900 dark:text-white sm:text-5xl">
          About <span className="text-primary-600 dark:text-primary-400">EduPlatform</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-surface-600 dark:text-surface-400">
          We are on a mission to democratize education by providing world-class online learning
          experiences to students everywhere.
        </p>
      </section>

      {/* Stats */}
      <section className="mt-16 grid grid-cols-2 gap-6 md:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="rounded-xl border border-surface-200 bg-white p-6 text-center shadow-sm dark:border-surface-700 dark:bg-surface-800"
          >
            <Icon className="mx-auto h-8 w-8 text-primary-500" />
            <p className="mt-3 text-2xl font-bold text-surface-900 dark:text-white">{value}</p>
            <p className="mt-1 text-sm text-surface-500">{label}</p>
          </div>
        ))}
      </section>

      {/* Our Story */}
      <section className="mt-20">
        <h2 className="text-center text-3xl font-bold text-surface-900 dark:text-white">
          Our Story
        </h2>
        <div className="mx-auto mt-6 max-w-3xl space-y-4 text-surface-600 dark:text-surface-400 leading-relaxed">
          <p>
            EduPlatform was founded in 2023 with the simple idea that anyone, anywhere, should be
            able to learn new skills and advance their career. What started as a small project has
            grown into a thriving platform serving learners across the globe.
          </p>
          <p>
            Our platform connects passionate instructors with eager learners, offering courses in
            technology, business, design, and many more disciplines. We provide the tools and
            infrastructure so that instructors can focus on what they do best — teaching.
          </p>
          <p>
            Today, we continue to innovate with interactive lessons, real-time progress tracking,
            and a collaborative learning environment that helps students achieve their goals.
          </p>
        </div>
      </section>

      {/* Values */}
      <section className="mt-20">
        <h2 className="text-center text-3xl font-bold text-surface-900 dark:text-white">
          Our Values
        </h2>
        <div className="mt-10 grid gap-8 md:grid-cols-3">
          {values.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-xl border border-surface-200 bg-white p-6 shadow-sm dark:border-surface-700 dark:bg-surface-800"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-50 text-primary-600 dark:bg-primary-500/10 dark:text-primary-400">
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-surface-900 dark:text-white">{title}</h3>
              <p className="mt-2 text-sm text-surface-500 dark:text-surface-400">{description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Team */}
      <section className="mt-20">
        <h2 className="text-center text-3xl font-bold text-surface-900 dark:text-white">
          Meet Our Team
        </h2>
        <div className="mt-10 grid grid-cols-2 gap-6 md:grid-cols-4">
          {team.map(({ name, role, avatar }) => (
            <div key={name} className="text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-primary-100 text-xl font-bold text-primary-700 dark:bg-primary-500/20 dark:text-primary-400">
                {avatar}
              </div>
              <h3 className="mt-3 text-sm font-semibold text-surface-900 dark:text-white">{name}</h3>
              <p className="mt-0.5 text-xs text-surface-500">{role}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
