'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  User,
  Mail,
  Lock,
  Bell,
  Shield,
  Save,
  Loader2,
  Camera,
  Eye,
  EyeOff,
} from 'lucide-react';
import { clsx } from 'clsx';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';

/* ─── Schemas ───────────────────────────────────────────────────────────────── */

const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  bio: z.string().max(500, 'Bio must be under 500 characters').optional(),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  });

type ProfileFormData = z.infer<typeof profileSchema>;
type PasswordFormData = z.infer<typeof passwordSchema>;

type SettingsTab = 'profile' | 'account' | 'notifications' | 'security';

/* ─── Page ──────────────────────────────────────────────────────────────────── */

export default function SettingsPage() {
  const { user, refreshUser } = useAuthStore();
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');

  const tabs: { value: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { value: 'profile', label: 'Profile', icon: User },
    { value: 'account', label: 'Account', icon: Mail },
    { value: 'notifications', label: 'Notifications', icon: Bell },
    { value: 'security', label: 'Security & MFA', icon: Shield },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-surface-900 dark:text-white">Settings</h1>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto rounded-lg bg-surface-100 p-1 dark:bg-surface-700/50">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.value}
              onClick={() => setActiveTab(tab.value)}
              className={clsx(
                'flex items-center gap-2 whitespace-nowrap rounded-md px-4 py-2 text-sm font-medium transition',
                activeTab === tab.value
                  ? 'bg-white text-surface-900 shadow-sm dark:bg-surface-600 dark:text-white'
                  : 'text-surface-500 hover:text-surface-700 dark:hover:text-surface-300',
              )}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="rounded-xl border border-surface-200 bg-white p-6 dark:border-surface-700 dark:bg-surface-800">
        {activeTab === 'profile' && <ProfileSection user={user} onSaved={refreshUser} />}
        {activeTab === 'account' && <AccountSection user={user} />}
        {activeTab === 'notifications' && <NotificationsSection />}
        {activeTab === 'security' && <SecuritySection user={user} />}
      </div>
    </div>
  );
}

/* ─── Profile Section ───────────────────────────────────────────────────────── */

function ProfileSection({ user, onSaved }: { user: ReturnType<typeof useAuthStore>['user']; onSaved: () => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user?.avatar ?? null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user?.name ?? '', bio: '' },
  });

  const onSubmit = async (data: ProfileFormData) => {
    try {
      setSaving(true);
      await api.patch('/users/profile', data);
      await onSaved();
      toast.success('Profile updated!');
    } catch {
      toast.error('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setAvatarPreview(reader.result as string);
    reader.readAsDataURL(file);
    // In production, upload via API
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Avatar */}
      <div className="flex items-center gap-4">
        <div className="relative">
          <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-primary-100 text-2xl font-bold text-primary-700 dark:bg-primary-500/20 dark:text-primary-400">
            {avatarPreview ? (
              <img src={avatarPreview} alt="" className="h-full w-full object-cover" />
            ) : (
              user?.name?.charAt(0)?.toUpperCase() ?? 'U'
            )}
          </div>
          <label className="absolute -bottom-1 -right-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-primary-600 text-white shadow transition hover:bg-primary-700">
            <Camera className="h-3.5 w-3.5" />
            <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
          </label>
        </div>
        <div>
          <p className="text-sm font-semibold text-surface-900 dark:text-white">{user?.name}</p>
          <p className="text-xs text-surface-500">{user?.email}</p>
        </div>
      </div>

      {/* Name */}
      <div>
        <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
          Full Name
        </label>
        <input
          {...register('name')}
          className="w-full rounded-lg border border-surface-300 bg-white px-4 py-2.5 text-sm text-surface-900 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-surface-600 dark:bg-surface-700 dark:text-white"
        />
        {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
      </div>

      {/* Bio */}
      <div>
        <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
          Bio
        </label>
        <textarea
          {...register('bio')}
          rows={4}
          className="w-full resize-none rounded-lg border border-surface-300 bg-white px-4 py-2.5 text-sm text-surface-900 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-surface-600 dark:bg-surface-700 dark:text-white"
          placeholder="Tell us about yourself..."
        />
        {errors.bio && <p className="mt-1 text-xs text-red-500">{errors.bio.message}</p>}
      </div>

      <button
        type="submit"
        disabled={saving}
        className="flex items-center gap-2 rounded-lg bg-primary-600 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-primary-700 disabled:opacity-50"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        Save Changes
      </button>
    </form>
  );
}

/* ─── Account Section ───────────────────────────────────────────────────────── */

function AccountSection({ user }: { user: ReturnType<typeof useAuthStore>['user'] }) {
  const [saving, setSaving] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<PasswordFormData>({
    resolver: zodResolver(passwordSchema),
  });

  const onSubmit = async (data: PasswordFormData) => {
    try {
      setSaving(true);
      await api.patch('/users/password', {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      });
      toast.success('Password updated!');
      reset();
    } catch {
      toast.error('Failed to update password. Check your current password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Email */}
      <div>
        <h3 className="text-base font-semibold text-surface-900 dark:text-white">Email Address</h3>
        <p className="mt-1 text-sm text-surface-500">{user?.email}</p>
        <div className="mt-2 flex items-center gap-2">
          {user?.isEmailVerified ? (
            <span className="rounded-full bg-secondary-50 px-2.5 py-0.5 text-xs font-medium text-secondary-600 dark:bg-secondary-500/10 dark:text-secondary-400">
              Verified
            </span>
          ) : (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
              Not verified
            </span>
          )}
        </div>
      </div>

      {/* Password */}
      <div>
        <h3 className="text-base font-semibold text-surface-900 dark:text-white">Change Password</h3>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 max-w-md space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
              Current Password
            </label>
            <div className="relative">
              <input
                {...register('currentPassword')}
                type={showCurrent ? 'text' : 'password'}
                className="w-full rounded-lg border border-surface-300 bg-white px-4 py-2.5 pr-10 text-sm text-surface-900 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-surface-600 dark:bg-surface-700 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-surface-400"
              >
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.currentPassword && (
              <p className="mt-1 text-xs text-red-500">{errors.currentPassword.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
              New Password
            </label>
            <div className="relative">
              <input
                {...register('newPassword')}
                type={showNew ? 'text' : 'password'}
                className="w-full rounded-lg border border-surface-300 bg-white px-4 py-2.5 pr-10 text-sm text-surface-900 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-surface-600 dark:bg-surface-700 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-surface-400"
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.newPassword && (
              <p className="mt-1 text-xs text-red-500">{errors.newPassword.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300">
              Confirm New Password
            </label>
            <input
              {...register('confirmPassword')}
              type="password"
              className="w-full rounded-lg border border-surface-300 bg-white px-4 py-2.5 text-sm text-surface-900 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-surface-600 dark:bg-surface-700 dark:text-white"
            />
            {errors.confirmPassword && (
              <p className="mt-1 text-xs text-red-500">{errors.confirmPassword.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 rounded-lg bg-primary-600 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-primary-700 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}

/* ─── Notifications Section ─────────────────────────────────────────────────── */

function NotificationsSection() {
  const [prefs, setPrefs] = useState({
    emailNewCourse: true,
    emailProgress: true,
    emailPromotions: false,
    pushLessonReminder: true,
    pushCourseUpdates: true,
    pushAchievements: true,
  });

  const toggle = (key: keyof typeof prefs) => {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
    toast.success('Preference updated');
  };

  const items: { key: keyof typeof prefs; label: string; description: string }[] = [
    { key: 'emailNewCourse', label: 'New course recommendations', description: 'Get notified about new courses that match your interests' },
    { key: 'emailProgress', label: 'Progress reminders', description: 'Weekly progress reports and learning reminders' },
    { key: 'emailPromotions', label: 'Promotions & discounts', description: 'Receive info about sales and special offers' },
    { key: 'pushLessonReminder', label: 'Lesson reminders', description: 'Daily reminders to continue learning' },
    { key: 'pushCourseUpdates', label: 'Course updates', description: 'When an enrolled course adds new content' },
    { key: 'pushAchievements', label: 'Achievements', description: 'When you earn a new badge or certificate' },
  ];

  return (
    <div className="space-y-1">
      <h3 className="mb-4 text-base font-semibold text-surface-900 dark:text-white">
        Notification Preferences
      </h3>
      {items.map((item) => (
        <label
          key={item.key}
          className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-3 transition hover:bg-surface-50 dark:hover:bg-surface-700/30"
        >
          <div>
            <p className="text-sm font-medium text-surface-900 dark:text-surface-200">{item.label}</p>
            <p className="text-xs text-surface-500">{item.description}</p>
          </div>
          <button
            onClick={() => toggle(item.key)}
            className={clsx(
              'relative h-6 w-11 shrink-0 rounded-full transition',
              prefs[item.key] ? 'bg-primary-600' : 'bg-surface-300 dark:bg-surface-600',
            )}
          >
            <span
              className={clsx(
                'absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform',
                prefs[item.key] && 'translate-x-5',
              )}
            />
          </button>
        </label>
      ))}
    </div>
  );
}

/* ─── Security Section ──────────────────────────────────────────────────────── */

function SecuritySection({ user }: { user: ReturnType<typeof useAuthStore>['user'] }) {
  const [settingUp, setSettingUp] = useState(false);

  const handleMFAToggle = async () => {
    try {
      setSettingUp(true);
      if (user?.mfaEnabled) {
        await api.post('/auth/mfa/disable');
        toast.success('MFA disabled');
      } else {
        await api.post('/auth/mfa/enable');
        toast.success('MFA enabled! Check your authenticator app.');
      }
    } catch {
      toast.error('Failed to update MFA settings');
    } finally {
      setSettingUp(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold text-surface-900 dark:text-white">
          Two-Factor Authentication (MFA)
        </h3>
        <p className="mt-1 text-sm text-surface-500">
          Add an extra layer of security to your account.
        </p>

        <div className="mt-4 flex items-center gap-4">
          <span
            className={clsx(
              'rounded-full px-3 py-1 text-xs font-medium',
              user?.mfaEnabled
                ? 'bg-secondary-50 text-secondary-600 dark:bg-secondary-500/10 dark:text-secondary-400'
                : 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
            )}
          >
            {user?.mfaEnabled ? 'Enabled' : 'Disabled'}
          </span>

          <button
            onClick={handleMFAToggle}
            disabled={settingUp}
            className={clsx(
              'flex items-center gap-2 rounded-lg px-5 py-2 text-sm font-medium transition disabled:opacity-50',
              user?.mfaEnabled
                ? 'border border-red-300 text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10'
                : 'bg-primary-600 text-white hover:bg-primary-700',
            )}
          >
            {settingUp && <Loader2 className="h-4 w-4 animate-spin" />}
            {user?.mfaEnabled ? 'Disable MFA' : 'Enable MFA'}
          </button>
        </div>
      </div>

      <div>
        <h3 className="text-base font-semibold text-surface-900 dark:text-white">Active Sessions</h3>
        <p className="mt-1 text-sm text-surface-500">
          Manage your active sessions across devices.
        </p>
        <div className="mt-4 rounded-lg border border-surface-200 p-4 dark:border-surface-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-surface-900 dark:text-white">Current Session</p>
              <p className="text-xs text-surface-500">This device • Active now</p>
            </div>
            <span className="rounded-full bg-secondary-50 px-2 py-0.5 text-xs text-secondary-600 dark:bg-secondary-500/10 dark:text-secondary-400">
              Current
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
