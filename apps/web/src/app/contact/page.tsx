'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, Phone, MapPin, Send, MessageSquare, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';

const contactSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email'),
  subject: z.string().min(5, 'Subject must be at least 5 characters'),
  message: z.string().min(20, 'Message must be at least 20 characters'),
});

type ContactFormData = z.infer<typeof contactSchema>;

const contactInfo = [
  { icon: Mail, label: 'Email', value: 'support@eduplatform.com', href: 'mailto:support@eduplatform.com' },
  { icon: Phone, label: 'Phone', value: '+1 (555) 123-4567', href: 'tel:+15551234567' },
  { icon: MapPin, label: 'Address', value: '123 Education St, San Francisco, CA 94105', href: null },
  { icon: Clock, label: 'Support Hours', value: 'Mon–Fri 9 AM – 6 PM (PST)', href: null },
];

export default function ContactPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
  });

  const onSubmit = async (data: ContactFormData) => {
    setIsSubmitting(true);
    try {
      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 1500));
      console.log('Contact form submitted:', data);
      toast.success('Message sent! We\'ll get back to you soon.');
      reset();
    } catch {
      toast.error('Failed to send message. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-4xl font-extrabold tracking-tight text-surface-900 dark:text-white sm:text-5xl">
          Get in Touch
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-surface-600 dark:text-surface-400">
          Have a question or feedback? We&apos;d love to hear from you. Fill out the form below or
          reach out through any of our channels.
        </p>
      </div>

      <div className="mt-16 grid gap-12 lg:grid-cols-5">
        {/* Contact Info */}
        <div className="lg:col-span-2">
          <h2 className="text-xl font-semibold text-surface-900 dark:text-white">
            Contact Information
          </h2>
          <p className="mt-2 text-sm text-surface-500 dark:text-surface-400">
            Reach out to us through any of the following channels.
          </p>

          <div className="mt-8 space-y-6">
            {contactInfo.map(({ icon: Icon, label, value, href }) => (
              <div key={label} className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600 dark:bg-primary-500/10 dark:text-primary-400">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-medium text-surface-900 dark:text-white">{label}</p>
                  {href ? (
                    <a
                      href={href}
                      className="text-sm text-primary-600 hover:underline dark:text-primary-400"
                    >
                      {value}
                    </a>
                  ) : (
                    <p className="text-sm text-surface-500 dark:text-surface-400">{value}</p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* FAQ prompt */}
          <div className="mt-10 rounded-xl border border-surface-200 bg-surface-50 p-5 dark:border-surface-700 dark:bg-surface-800/50">
            <div className="flex items-center gap-3">
              <MessageSquare className="h-5 w-5 text-primary-500" />
              <h3 className="text-sm font-semibold text-surface-900 dark:text-white">
                Check our FAQ
              </h3>
            </div>
            <p className="mt-2 text-xs text-surface-500 dark:text-surface-400">
              Find quick answers to common questions in our Help Center before reaching out.
            </p>
          </div>
        </div>

        {/* Form */}
        <div className="lg:col-span-3">
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="rounded-xl border border-surface-200 bg-white p-6 shadow-sm dark:border-surface-700 dark:bg-surface-800 sm:p-8"
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <Input
                label="Your Name"
                placeholder="John Doe"
                error={errors.name?.message}
                {...register('name')}
              />
              <Input
                label="Email Address"
                type="email"
                placeholder="john@example.com"
                error={errors.email?.message}
                {...register('email')}
              />
            </div>

            <div className="mt-5">
              <Input
                label="Subject"
                placeholder="How can we help?"
                error={errors.subject?.message}
                {...register('subject')}
              />
            </div>

            <div className="mt-5">
              <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
                Message
              </label>
              <textarea
                rows={5}
                placeholder="Tell us more about your inquiry..."
                className="block w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-sm text-surface-900 shadow-sm transition placeholder:text-surface-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20 dark:border-surface-600 dark:bg-surface-800 dark:text-white dark:placeholder:text-surface-500 dark:focus:border-primary-400"
                {...register('message')}
              />
              {errors.message && (
                <p className="mt-1.5 text-xs text-red-500 dark:text-red-400">
                  {errors.message.message}
                </p>
              )}
            </div>

            <div className="mt-6">
              <Button type="submit" isLoading={isSubmitting} leftIcon={<Send className="h-4 w-4" />}>
                Send Message
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
