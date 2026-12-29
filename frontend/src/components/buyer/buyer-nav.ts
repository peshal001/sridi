import { Bell, Clock, GitCompareArrows, Heart, LayoutDashboard, Mail, MessageSquareText, Settings } from 'lucide-react';
import type { DashboardNavItem } from '@/components/dashboard-shell';

export const BUYER_NAV: DashboardNavItem[] = [
  { key: 'overview', label: 'Overview', href: '/dashboard/buyer', icon: LayoutDashboard },
  { key: 'favorites', label: 'Saved Properties', href: '/dashboard/buyer/favorites', icon: Heart },
  { key: 'compare', label: 'Compare', href: '/dashboard/buyer/compare', icon: GitCompareArrows },
  { key: 'recently-viewed', label: 'Recently Viewed', href: '/dashboard/buyer/recently-viewed', icon: Clock },
  { key: 'inquiries', label: 'Inquiries', href: '/dashboard/buyer/inquiries', icon: MessageSquareText },
  { key: 'messages', label: 'Messages', href: '/dashboard/buyer/messages', icon: Mail },
  { key: 'notifications', label: 'Notifications', href: '/dashboard/buyer/notifications', icon: Bell },
  { key: 'settings', label: 'Profile & Security', href: '/dashboard/buyer/settings', icon: Settings },
];
