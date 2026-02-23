import Link from 'next/link';
import {
  GraduationCap,
  Facebook,
  Twitter,
  Instagram,
  Youtube,
  Linkedin,
  Mail,
  MapPin,
  Phone,
} from 'lucide-react';

const footerLinks = {
  Platform: [
    { label: 'Browse Courses', href: '/courses' },
    { label: 'Categories', href: '/categories' },
    { label: 'Become an Instructor', href: '/teach' },
    { label: 'Pricing', href: '/pricing' },
  ],
  Company: [
    { label: 'About Us', href: '/about' },
    { label: 'Careers', href: '/careers' },
    { label: 'Blog', href: '/blog' },
    { label: 'Press', href: '/press' },
  ],
  Support: [
    { label: 'Help Center', href: '/help' },
    { label: 'Contact Us', href: '/contact' },
    { label: 'Privacy Policy', href: '/privacy' },
    { label: 'Terms of Service', href: '/terms' },
  ],
};

const socialLinks = [
  { icon: Facebook, href: '#', label: 'Facebook' },
  { icon: Twitter, href: '#', label: 'Twitter' },
  { icon: Instagram, href: '#', label: 'Instagram' },
  { icon: Youtube, href: '#', label: 'YouTube' },
  { icon: Linkedin, href: '#', label: 'LinkedIn' },
];

export default function Footer() {
  return (
    <footer className="border-t border-surface-200 bg-surface-50 dark:border-surface-800 dark:bg-surface-900">
      {/* Main Footer */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-5">
          {/* Brand Column */}
          <div className="lg:col-span-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xl font-bold text-primary-600 dark:text-primary-400"
            >
              <GraduationCap className="h-8 w-8" />
              EduPlatform
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-surface-600 dark:text-surface-400">
              Empowering learners worldwide with high-quality courses from expert instructors.
              Start your learning journey today and unlock your potential.
            </p>

            {/* Contact Info */}
            <div className="mt-6 space-y-2 text-sm text-surface-500 dark:text-surface-400">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4" />
                <span>support@eduplatform.com</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4" />
                <span>+1 (555) 123-4567</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                <span>San Francisco, CA</span>
              </div>
            </div>

            {/* Social Links */}
            <div className="mt-6 flex gap-3">
              {socialLinks.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-surface-200 text-surface-400 transition-all hover:border-primary-300 hover:bg-primary-50 hover:text-primary-600 dark:border-surface-700 dark:hover:border-primary-700 dark:hover:bg-primary-900/20 dark:hover:text-primary-400"
                >
                  <social.icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          {/* Link Columns */}
          {Object.entries(footerLinks).map(([title, links]) => (
            <div key={title}>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-surface-900 dark:text-white">
                {title}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-surface-500 transition-colors hover:text-primary-600 dark:text-surface-400 dark:hover:text-primary-400"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="border-t border-surface-200 dark:border-surface-800">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-sm text-surface-500 sm:flex-row sm:px-6 lg:px-8 dark:text-surface-400">
          <p>&copy; {new Date().getFullYear()} EduPlatform. All rights reserved.</p>
          <div className="flex gap-6">
            <Link href="/privacy" className="hover:text-surface-700 dark:hover:text-surface-300">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-surface-700 dark:hover:text-surface-300">
              Terms
            </Link>
            <Link href="/cookies" className="hover:text-surface-700 dark:hover:text-surface-300">
              Cookies
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
