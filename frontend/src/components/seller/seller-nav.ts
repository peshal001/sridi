import { Bell, Building2, LayoutDashboard, Mail, MessageSquareText, PlusCircle, Settings } from 'lucide-react';
import type { DashboardNavItem } from '@/components/dashboard-shell';

export const SELLER_NAV: DashboardNavItem[] = [
  { key: 'overview', label: 'Overview', href: '/dashboard/seller', icon: LayoutDashboard },
  { key: 'properties', label: 'My Properties', href: '/dashboard/seller/properties', icon: Building2 },
  { key: 'new', label: 'Add Property', href: '/dashboard/seller/new', icon: PlusCircle },
  { key: 'inquiries', label: 'Inquiries', href: '/dashboard/seller/inquiries', icon: MessageSquareText },
  { key: 'messages', label: 'Messages', href: '/dashboard/seller/messages', icon: Mail },
  { key: 'notifications', label: 'Notifications', href: '/dashboard/seller/notifications', icon: Bell },
  { key: 'settings', label: 'Profile & Security', href: '/dashboard/seller/settings', icon: Settings },
];
