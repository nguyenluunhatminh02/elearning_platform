'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import {
  CreditCard,
  ShieldCheck,
  BookOpen,
  ArrowLeft,
  Tag,
  X,
  Loader2,
  CheckCircle,
} from 'lucide-react';
import { clsx } from 'clsx';
import toast from 'react-hot-toast';

import api from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import type { CourseWithInstructor, PaymentMethod } from '@/types';

type PaymentMethodType = 'STRIPE' | 'PAYPAL' | 'PAYOS';

const PAYMENT_METHODS: {
  key: PaymentMethodType;
  label: string;
  icon: string;
  description: string;
}[] = [
  {
    key: 'STRIPE',
    label: 'Credit / Debit Card',
    icon: '💳',
    description: 'Pay securely with Stripe',
  },
  {
    key: 'PAYPAL',
    label: 'PayPal',
    icon: '🅿️',
    description: 'Pay with your PayPal account',
  },
  {
    key: 'PAYOS',
    label: 'PayOS',
    icon: '🏦',
    description: 'Pay via PayOS gateway',
  },
];

export default function CheckoutPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;
  const { isAuthenticated } = useAuthStore();

  const [course, setCourse] = useState<CourseWithInstructor | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodType>('STRIPE');
  const [couponCode, setCouponCode] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [couponLoading, setCouponLoading] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push(`/login?callbackUrl=/courses/${slug}/checkout`);
      return;
    }

    const fetchCourse = async () => {
      try {
        const { data } = await api.get(`/courses/${slug}`);
        setCourse(data.data || data);
      } catch {
        toast.error('Course not found');
        router.push('/courses');
      } finally {
        setLoading(false);
      }
    };
    fetchCourse();
  }, [slug, isAuthenticated, router]);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim() || !course) return;

    setCouponLoading(true);
    try {
      const { data } = await api.post('/payments/validate-coupon', {
        code: couponCode,
        courseId: course.id,
      });
      const discountAmount = data.data?.discount || 0;
      setDiscount(discountAmount);
      setCouponApplied(true);
      toast.success(`Coupon applied! $${discountAmount.toFixed(2)} off`);
    } catch {
      toast.error('Invalid or expired coupon code');
      setDiscount(0);
      setCouponApplied(false);
    } finally {
      setCouponLoading(false);
    }
  };

  const removeCoupon = () => {
    setCouponCode('');
    setCouponApplied(false);
    setDiscount(0);
  };

  const handleCheckout = async () => {
    if (!course) return;

    setProcessing(true);
    try {
      const { data } = await api.post('/payments/checkout', {
        courseId: course.id,
        method: selectedMethod,
        couponCode: couponApplied ? couponCode : undefined,
        successUrl: `${window.location.origin}/courses/${slug}/checkout/success`,
        cancelUrl: `${window.location.origin}/courses/${slug}/checkout/cancel`,
      });

      const redirectUrl = data.data?.url || data.url;
      if (redirectUrl) {
        window.location.href = redirectUrl;
      } else {
        // If payment is free / instant, redirect to success
        router.push(`/courses/${slug}/checkout/success`);
      }
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Checkout failed. Please try again.';
      toast.error(message);
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-5">
          <div className="lg:col-span-3 space-y-6">
            <div className="h-8 w-40 animate-pulse rounded bg-surface-200 dark:bg-surface-700" />
            <div className="h-48 animate-pulse rounded-xl bg-surface-200 dark:bg-surface-700" />
            <div className="h-32 animate-pulse rounded-xl bg-surface-200 dark:bg-surface-700" />
          </div>
          <div className="lg:col-span-2">
            <div className="h-80 animate-pulse rounded-xl bg-surface-200 dark:bg-surface-700" />
          </div>
        </div>
      </div>
    );
  }

  if (!course) return null;

  const basePrice = course.discountPrice ?? course.price;
  const total = Math.max(0, basePrice - discount);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      {/* Back link */}
      <Link
        href={`/courses/${slug}`}
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-surface-500 transition-colors hover:text-surface-700 dark:text-surface-400 dark:hover:text-surface-200"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to course
      </Link>

      <h1 className="mb-8 text-2xl font-bold text-surface-900 dark:text-white sm:text-3xl">
        Checkout
      </h1>

      <div className="grid gap-8 lg:grid-cols-5">
        {/* Left: Payment Method */}
        <div className="lg:col-span-3 space-y-6">
          {/* Payment Method Selection */}
          <div className="rounded-xl border border-surface-200 bg-white p-6 dark:border-surface-700 dark:bg-surface-800">
            <h2 className="mb-4 text-lg font-semibold text-surface-900 dark:text-white">
              Payment Method
            </h2>
            <div className="space-y-3">
              {PAYMENT_METHODS.map((method) => (
                <label
                  key={method.key}
                  className={clsx(
                    'flex cursor-pointer items-center gap-4 rounded-xl border-2 p-4 transition-all',
                    selectedMethod === method.key
                      ? 'border-primary-500 bg-primary-50/50 dark:border-primary-400 dark:bg-primary-900/10'
                      : 'border-surface-200 hover:border-surface-300 dark:border-surface-600 dark:hover:border-surface-500',
                  )}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value={method.key}
                    checked={selectedMethod === method.key}
                    onChange={(e) => setSelectedMethod(e.target.value as PaymentMethodType)}
                    className="h-4 w-4 border-surface-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="text-2xl">{method.icon}</span>
                  <div>
                    <p className="font-medium text-surface-900 dark:text-white">{method.label}</p>
                    <p className="text-sm text-surface-500 dark:text-surface-400">
                      {method.description}
                    </p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Coupon */}
          <div className="rounded-xl border border-surface-200 bg-white p-6 dark:border-surface-700 dark:bg-surface-800">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-surface-900 dark:text-white">
              <Tag className="h-5 w-5" />
              Coupon Code
            </h2>
            {couponApplied ? (
              <div className="flex items-center justify-between rounded-lg bg-secondary-50 p-3 dark:bg-secondary-900/10">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-secondary-500" />
                  <span className="font-medium text-secondary-700 dark:text-secondary-400">
                    {couponCode}
                  </span>
                  <span className="text-sm text-secondary-600 dark:text-secondary-400">
                    (−${discount.toFixed(2)})
                  </span>
                </div>
                <button
                  onClick={removeCoupon}
                  className="rounded p-1 text-surface-400 hover:bg-surface-100 dark:hover:bg-surface-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Enter coupon code"
                  className="input-field flex-1"
                />
                <button
                  onClick={handleApplyCoupon}
                  disabled={!couponCode.trim() || couponLoading}
                  className="btn-secondary shrink-0"
                >
                  {couponLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    'Apply'
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Security note */}
          <div className="flex items-start gap-3 rounded-xl bg-surface-50 p-4 dark:bg-surface-800/50">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-secondary-500" />
            <div className="text-sm text-surface-600 dark:text-surface-400">
              <p className="font-medium text-surface-900 dark:text-white">Secure Checkout</p>
              <p className="mt-0.5">
                Your payment information is encrypted and secure. We never store your card details.
              </p>
            </div>
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-2">
          <div className="sticky top-24 rounded-xl border border-surface-200 bg-white p-6 shadow-card dark:border-surface-700 dark:bg-surface-800">
            <h2 className="mb-4 text-lg font-semibold text-surface-900 dark:text-white">
              Order Summary
            </h2>

            {/* Course card */}
            <div className="flex gap-4 rounded-lg bg-surface-50 p-3 dark:bg-surface-800/50">
              <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-surface-200 dark:bg-surface-700">
                {course.thumbnail ? (
                  <Image
                    src={course.thumbnail}
                    alt={course.title}
                    fill
                    className="object-cover"
                    sizes="96px"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center bg-gradient-to-br from-primary-400 to-primary-600">
                    <BookOpen className="h-6 w-6 text-white/60" />
                  </div>
                )}
              </div>
              <div className="flex-1">
                <h3 className="line-clamp-2 text-sm font-semibold text-surface-900 dark:text-white">
                  {course.title}
                </h3>
                <p className="mt-0.5 text-xs text-surface-500 dark:text-surface-400">
                  {course.instructor?.name}
                </p>
              </div>
            </div>

            {/* Price breakdown */}
            <div className="mt-6 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-surface-600 dark:text-surface-400">Original Price</span>
                <span className="text-surface-900 dark:text-white">
                  ${course.price.toFixed(2)}
                </span>
              </div>
              {course.discountPrice !== null &&
                course.discountPrice !== undefined &&
                course.discountPrice < course.price && (
                  <div className="flex items-center justify-between text-secondary-600 dark:text-secondary-400">
                    <span>Discount</span>
                    <span>−${(course.price - course.discountPrice).toFixed(2)}</span>
                  </div>
                )}
              {couponApplied && discount > 0 && (
                <div className="flex items-center justify-between text-secondary-600 dark:text-secondary-400">
                  <span>Coupon ({couponCode})</span>
                  <span>−${discount.toFixed(2)}</span>
                </div>
              )}
              <div className="border-t border-surface-200 pt-3 dark:border-surface-700">
                <div className="flex items-center justify-between">
                  <span className="text-base font-bold text-surface-900 dark:text-white">
                    Total
                  </span>
                  <span className="text-xl font-bold text-surface-900 dark:text-white">
                    ${total.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {/* Checkout button */}
            <button
              onClick={handleCheckout}
              disabled={processing}
              className="btn-primary mt-6 flex w-full items-center justify-center gap-2"
            >
              {processing ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <CreditCard className="h-5 w-5" />
                  Complete Purchase
                </>
              )}
            </button>

            <p className="mt-3 text-center text-xs text-surface-400">
              30-day money-back guarantee
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
