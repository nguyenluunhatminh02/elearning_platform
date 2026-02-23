'use client';

import { useState, createContext, useContext, useCallback } from 'react';
import { clsx } from 'clsx';

/* ─── Context ─────────────────────────────────────────────────────────────── */

interface TabsContextValue {
  activeTab: string;
  setActiveTab: (id: string) => void;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext() {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error('Tabs compound components must be used within <Tabs>');
  return ctx;
}

/* ─── Root ────────────────────────────────────────────────────────────────── */

interface TabsProps {
  defaultTab: string;
  children: React.ReactNode;
  className?: string;
  onChange?: (tabId: string) => void;
}

export function Tabs({ defaultTab, children, className, onChange }: TabsProps) {
  const [activeTab, setActiveTabState] = useState(defaultTab);

  const setActiveTab = useCallback(
    (id: string) => {
      setActiveTabState(id);
      onChange?.(id);
    },
    [onChange],
  );

  return (
    <TabsContext.Provider value={{ activeTab, setActiveTab }}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  );
}

/* ─── TabList ─────────────────────────────────────────────────────────────── */

interface TabListProps {
  children: React.ReactNode;
  className?: string;
}

export function TabList({ children, className }: TabListProps) {
  return (
    <div
      role="tablist"
      className={clsx(
        'flex gap-1 border-b border-surface-200 dark:border-surface-700',
        className,
      )}
    >
      {children}
    </div>
  );
}

/* ─── Tab ─────────────────────────────────────────────────────────────────── */

interface TabProps {
  id: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}

export function Tab({ id, children, icon, className }: TabProps) {
  const { activeTab, setActiveTab } = useTabsContext();
  const isActive = activeTab === id;

  return (
    <button
      role="tab"
      aria-selected={isActive}
      onClick={() => setActiveTab(id)}
      className={clsx(
        'inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors',
        isActive
          ? 'border-primary-600 text-primary-600 dark:border-primary-400 dark:text-primary-400'
          : 'border-transparent text-surface-500 hover:border-surface-300 hover:text-surface-700 dark:text-surface-400 dark:hover:text-surface-200',
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
}

/* ─── TabPanel ────────────────────────────────────────────────────────────── */

interface TabPanelProps {
  id: string;
  children: React.ReactNode;
  className?: string;
}

export function TabPanel({ id, children, className }: TabPanelProps) {
  const { activeTab } = useTabsContext();
  if (activeTab !== id) return null;

  return (
    <div role="tabpanel" className={clsx('py-4', className)}>
      {children}
    </div>
  );
}
