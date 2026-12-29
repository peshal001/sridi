'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Bell, ChevronDown, LayoutDashboard, LogOut, Mail, Menu, Search, Settings, User, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import type { NotificationItem } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/properties', label: 'All Properties' },
  { href: '/houses', label: 'Houses' },
  { href: '/lands', label: 'Land' },
  { href: '/about', label: 'About' },
  { href: '/faq', label: 'FAQ' },
  { href: '/contact', label: 'Contact' },
];

function dashboardPath(role?: string) {
  if (role === 'ADMIN') return '/dashboard/admin';
  if (role === 'SELLER') return '/dashboard/seller';
  return '/dashboard/buyer';
}

function settingsPath(role?: string) {
  if (role === 'ADMIN') return '/dashboard/admin/settings';
  if (role === 'SELLER') return '/dashboard/seller/settings';
  return '/dashboard/buyer/settings';
}

export function SiteHeader() {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const notifications = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await api.get('/notifications')).data.data as { items: NotificationItem[]; unread: number },
    enabled: Boolean(user),
    refetchInterval: 30_000,
  });
  const unread = notifications.data?.unread ?? 0;

  // Dashboards use their own sidebar chrome
  if (pathname?.startsWith('/dashboard')) return null;

  const base = user ? `/dashboard/${user.role.toLowerCase()}` : '';

  return (
    <header className="sticky top-0 z-40 border-b bg-white/95 backdrop-blur">
      <div className="container flex h-[72px] items-center justify-between gap-4">
        <Link href="/" className="flex flex-col leading-none" aria-label="Sridi Real Estate home">
          <span className="font-serif text-2xl font-bold tracking-[0.18em] text-primary">SRIDI</span>
          <span className="mt-1 h-[2px] w-10 bg-gold" />
          <span className="mt-1 text-[9px] font-medium uppercase tracking-[0.26em] text-muted-foreground">
            Real Estate
          </span>
        </Link>

        <nav className="hidden items-center gap-7 lg:flex" aria-label="Main navigation">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                'text-sm font-medium transition-colors hover:text-primary',
                pathname === link.href ? 'text-primary' : 'text-foreground/75',
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Button asChild variant="ghost" size="icon" aria-label="Advanced search">
            <Link href="/search"><Search className="h-4 w-4" /></Link>
          </Button>
          {loading ? (
            <div className="h-9 w-24 animate-pulse rounded-md bg-muted" />
          ) : user ? (
            <>
              {user.role !== 'ADMIN' && (
                <Button asChild variant="ghost" size="icon" aria-label="Messages">
                  <Link href={`${base}/messages`}><Mail className="h-4 w-4" /></Link>
                </Button>
              )}
              <Button asChild variant="ghost" size="icon" aria-label={unread > 0 ? `Notifications (${unread} unread)` : 'Notifications'}>
                <Link href={`${base}/notifications`} className="relative">
                  <Bell className="h-4 w-4" />
                  {unread > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-[#0b2b20]">
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </Link>
              </Button>
              <div className="relative">
                <button
                  onClick={() => setAccountOpen((o) => !o)}
                  className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-secondary"
                  aria-expanded={accountOpen}
                >
                  <User className="h-4 w-4 text-primary" />
                  <span className="max-w-[130px] truncate">{user.profile?.fullName ?? user.email}</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {accountOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-md border bg-white p-1.5 shadow-lg" onMouseLeave={() => setAccountOpen(false)}>
                    <Link href={dashboardPath(user.role)} onClick={() => setAccountOpen(false)} className="flex items-center gap-2 rounded px-3 py-2 text-sm hover:bg-secondary">
                      <LayoutDashboard className="h-4 w-4" /> Dashboard
                    </Link>
                    <Link href={settingsPath(user.role)} onClick={() => setAccountOpen(false)} className="flex items-center gap-2 rounded px-3 py-2 text-sm hover:bg-secondary">
                      <Settings className="h-4 w-4" /> {user.role === 'ADMIN' ? 'Platform Settings' : 'Profile & Security'}
                    </Link>
                    <button onClick={() => { setAccountOpen(false); logout(); }} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-destructive hover:bg-red-50">
                      <LogOut className="h-4 w-4" /> Sign out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Button asChild variant="outline" size="sm"><Link href="/login">Sign In</Link></Button>
              <Button asChild size="sm"><Link href="/register">Register</Link></Button>
            </div>
          )}
        </div>

        <button
          className="rounded-md p-2 lg:hidden"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t bg-white px-5 pb-5 pt-3 lg:hidden">
          <nav className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setMobileOpen(false)} className="rounded px-3 py-2.5 text-sm font-medium hover:bg-secondary">
                {link.label}
              </Link>
            ))}
            <Link href="/search" onClick={() => setMobileOpen(false)} className="rounded px-3 py-2.5 text-sm font-medium hover:bg-secondary">Advanced Search</Link>
            <hr className="my-2" />
            {user ? (
              <>
                <Link href={dashboardPath(user.role)} onClick={() => setMobileOpen(false)} className="rounded px-3 py-2.5 text-sm font-medium text-primary">Dashboard</Link>
                {user.role !== 'ADMIN' && (
                  <Link href={`${base}/messages`} onClick={() => setMobileOpen(false)} className="rounded px-3 py-2.5 text-sm font-medium hover:bg-secondary">Messages</Link>
                )}
                <Link href={`${base}/notifications`} onClick={() => setMobileOpen(false)} className="flex items-center justify-between rounded px-3 py-2.5 text-sm font-medium hover:bg-secondary">
                  <span>Notifications</span>
                  {unread > 0 && <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-semibold text-[#0b2b20]">{unread}</span>}
                </Link>
                <Link href={settingsPath(user.role)} onClick={() => setMobileOpen(false)} className="rounded px-3 py-2.5 text-sm font-medium hover:bg-secondary">
                  {user.role === 'ADMIN' ? 'Platform Settings' : 'Profile & Security'}
                </Link>
                <button onClick={() => { setMobileOpen(false); logout(); }} className="rounded px-3 py-2.5 text-left text-sm text-destructive">Sign out</button>
              </>
            ) : (
              <div className="flex gap-2 pt-2">
                <Button asChild variant="outline" className="flex-1"><Link href="/login" onClick={() => setMobileOpen(false)}>Sign In</Link></Button>
                <Button asChild className="flex-1"><Link href="/register" onClick={() => setMobileOpen(false)}>Register</Link></Button>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
