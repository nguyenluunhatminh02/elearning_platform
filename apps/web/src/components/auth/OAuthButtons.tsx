'use client';

import { FcGoogle } from 'react-icons/fc';
import { FaGithub, FaMicrosoft } from 'react-icons/fa';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api';

const providers = [
  {
    name: 'Google',
    icon: FcGoogle,
    href: `${API_BASE}/v1/auth/oauth/google`,
    className:
      'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 hover:shadow-sm',
  },
  {
    name: 'GitHub',
    icon: FaGithub,
    href: `${API_BASE}/v1/auth/oauth/github`,
    className:
      'bg-gray-900 text-white border border-gray-900 hover:bg-gray-800',
  },
  {
    name: 'Microsoft',
    icon: FaMicrosoft,
    href: `${API_BASE}/v1/auth/oauth/microsoft`,
    className:
      'bg-[#2f2f2f] text-white border border-[#2f2f2f] hover:bg-[#1a1a1a]',
  },
] as const;

export default function OAuthButtons() {
  return (
    <div className="space-y-3">
      {providers.map((provider) => {
        const Icon = provider.icon;
        return (
          <a
            key={provider.name}
            href={provider.href}
            className={`flex w-full items-center justify-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium transition-all duration-200 ${provider.className}`}
          >
            <Icon className="h-5 w-5" />
            Continue with {provider.name}
          </a>
        );
      })}
    </div>
  );
}
