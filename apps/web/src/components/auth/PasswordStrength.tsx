'use client';

import { useMemo } from 'react';
import { Check, X } from 'lucide-react';

interface PasswordStrengthProps {
  password: string;
}

interface Requirement {
  label: string;
  met: boolean;
}

export default function PasswordStrength({ password }: PasswordStrengthProps) {
  const requirements: Requirement[] = useMemo(
    () => [
      { label: 'At least 8 characters', met: password.length >= 8 },
      { label: 'Contains uppercase letter', met: /[A-Z]/.test(password) },
      { label: 'Contains lowercase letter', met: /[a-z]/.test(password) },
      { label: 'Contains a number', met: /[0-9]/.test(password) },
      { label: 'Contains special character', met: /[^A-Za-z0-9]/.test(password) },
    ],
    [password],
  );

  const score = requirements.filter((r) => r.met).length;

  const strengthLabel = useMemo(() => {
    if (score === 0) return '';
    if (score <= 2) return 'Weak';
    if (score <= 3) return 'Fair';
    if (score <= 4) return 'Good';
    return 'Strong';
  }, [score]);

  const barColor = useMemo(() => {
    if (score <= 2) return 'bg-red-500';
    if (score <= 3) return 'bg-yellow-500';
    if (score <= 4) return 'bg-blue-500';
    return 'bg-green-500';
  }, [score]);

  if (!password) return null;

  return (
    <div className="mt-2 space-y-3">
      {/* Strength bar */}
      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs font-medium text-gray-500">Password strength</span>
          <span
            className={`text-xs font-semibold ${
              score <= 2
                ? 'text-red-600'
                : score <= 3
                  ? 'text-yellow-600'
                  : score <= 4
                    ? 'text-blue-600'
                    : 'text-green-600'
            }`}
          >
            {strengthLabel}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${barColor}`}
            style={{ width: `${(score / 5) * 100}%` }}
          />
        </div>
      </div>

      {/* Individual requirements */}
      <ul className="space-y-1">
        {requirements.map((req) => (
          <li key={req.label} className="flex items-center gap-2 text-xs">
            {req.met ? (
              <Check className="h-3.5 w-3.5 flex-shrink-0 text-green-500" />
            ) : (
              <X className="h-3.5 w-3.5 flex-shrink-0 text-gray-400" />
            )}
            <span className={req.met ? 'text-green-700' : 'text-gray-500'}>{req.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
