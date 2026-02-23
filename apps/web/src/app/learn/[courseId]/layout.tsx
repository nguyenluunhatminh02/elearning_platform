import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Learning',
};

export default function LearnLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="h-screen w-screen overflow-hidden bg-surface-900">
      {children}
    </div>
  );
}
