import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'EduPlatform - Learn Anything, Anywhere',
    template: '%s | EduPlatform',
  },
  description:
    'Discover thousands of courses from expert instructors. Learn at your own pace with video lessons, quizzes, and hands-on projects. Start your learning journey today.',
  keywords: [
    'online learning',
    'courses',
    'education',
    'e-learning',
    'tutorials',
    'programming',
    'development',
  ],
  authors: [{ name: 'EduPlatform' }],
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://eduplatform.com',
    siteName: 'EduPlatform',
    title: 'EduPlatform - Learn Anything, Anywhere',
    description:
      'Discover thousands of courses from expert instructors. Start your learning journey today.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'EduPlatform - Learn Anything, Anywhere',
    description:
      'Discover thousands of courses from expert instructors. Start your learning journey today.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <Providers>
          <div className="flex min-h-screen flex-col">
            <Header />
            <main className="flex-1">{children}</main>
            <Footer />
          </div>
        </Providers>
      </body>
    </html>
  );
}
