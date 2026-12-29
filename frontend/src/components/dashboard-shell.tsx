'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Bell, LayoutDashboard, LogOut, Mail, Menu, User, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import type { NotificationItem } from '@/lib/types';
import { cn, imageUrl } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export interface DashboardNavItem {
  key: string;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function DashboardShell({
  title,
  subtitle,
  nav,
  children,
}: {
  title: string;
  subtitle?: string;
  nav: DashboardNavItem[];
  children: React.ReactNode;
}) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const notifications = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await api.get('/notifications')).data.data as { items: NotificationItem[]; unread: number },
    enabled: Boolean(user),
    refetchInterval: 30_000,
  });
  const buyerStats = useQuery({
    queryKey: ['buyer-stats'],
    queryFn: async () => (await api.get('/buyer/stats')).data.data as { unreadMessages?: number },
    enabled: user?.role === 'BUYER',
    refetchInterval: 30_000,
  });
  const sellerStats = useQuery({
    queryKey: ['seller-stats'],
    queryFn: async () => (await api.get('/properties/seller/stats')).data.data as { unreadMessages?: number },
    enabled: user?.role === 'SELLER',
    refetchInterval: 30_000,
  });

  const unreadNotifications = notifications.data?.unread ?? 0;
  const unreadMessages = user?.role === 'BUYER'
    ? buyerStats.data?.unreadMessages ?? 0
    : user?.role === 'SELLER'
      ? sellerStats.data?.unreadMessages ?? 0
      : 0;

  const itemBadge = (key: string): number => {
    if (key === 'messages') return unreadMessages;
    if (key === 'notifications') return unreadNotifications;
    return 0;
  };

  if (loading) {
    return <div className="container py-16"><div className="h-64 animate-pulse rounded-lg bg-muted" /></div>;
  }
  if (!user) {
    return (
      <div className="container py-20 text-center">
        <p className="text-muted-foreground">Redirecting to sign in...</p>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-[72px] items-center justify-between border-b px-5">
        <Link href="/" className="flex flex-col leading-none">
          <span className="font-serif text-xl font-bold tracking-[0.16em] text-white">SRIDI</span>
          <span className="mt-1 h-[2px] w-8 bg-gold" />
        </Link>
        <button className="text-white lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="px-5 py-4 text-xs uppercase tracking-wider text-white/50">{user.role} Workspace</div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4" aria-label="Dashboard navigation">
        {nav.map((item) => {
          const active = pathname === item.href || (item.href !== nav[0].href && pathname.startsWith(item.href));
          const Icon = item.icon;
          const badge = itemBadge(item.key);
          return (
            <Link
              key={item.key}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                active ? 'bg-white/15 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
              {badge > 0 && (
                <span className="ml-auto rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold leading-none text-[#0b2b20]">
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-4">
        <Link href="/" className="flex items-center gap-2 text-xs text-white/70 hover:text-white">
          <LayoutDashboard className="h-4 w-4" /> Back to public website
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F7F4]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 bg-primary lg:block">{sidebarContent}</aside>
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative h-full w-64 bg-primary">{sidebarContent}</aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b bg-white px-5 lg:px-8">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Open sidebar">
              <Menu className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-lg font-semibold text-primary">{title}</h1>
              {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {user.role !== 'ADMIN' && (
              <Button asChild variant="ghost" size="icon" aria-label="Unread messages">
                <Link href={`/dashboard/${user.role.toLowerCase()}/messages`} className="relative">
                  <Mail className="h-4 w-4" />
                  {unreadMessages > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-[#0b2b20]">
                      {unreadMessages > 99 ? '99+' : unreadMessages}
                    </span>
                  )}
                </Link>
              </Button>
            )}
            <Button asChild variant="ghost" size="icon" aria-label="Notifications">
              <Link href={`/dashboard/${user.role.toLowerCase()}/notifications`} className="relative">
                <Bell className="h-4 w-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-[#0b2b20]">
                    {unreadNotifications > 99 ? '99+' : unreadNotifications}
                  </span>
                )}
              </Link>
            </Button>
            <div className="hidden items-center gap-2 border-l pl-3 sm:flex">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-primary">
                {user.profile?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={imageUrl(user.profile.avatarUrl)} alt="" className="h-9 w-9 rounded-full object-cover" />
                ) : <User className="h-4 w-4" />}
              </div>
              <div className="text-right">
                <p className="text-sm font-medium leading-tight">{user.profile?.fullName ?? user.email}</p>
                <p className="text-xs text-muted-foreground">{user.role}</p>
              </div>
            </div>
            <Button variant="ghost" size="icon" aria-label="Sign out" onClick={() => logout()}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>
        <div className="p-5 lg:p-8">{children}</div>
      </div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: number | string;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-lg border bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-secondary text-primary">
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <p className="mt-3 text-2xl font-bold text-primary">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Panel({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <div>
          <h2 className="font-semibold text-primary">{title}</h2>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

export { toast };
