import {
  Activity, Bell, Building2, ClipboardCheck, Flag, FolderTree, LayoutDashboard,
  MessageSquare, Settings, Sparkles, Tags, Users,
} from 'lucide-react';
import type { DashboardNavItem } from '@/components/dashboard-shell';

export const ADMIN_NAV: DashboardNavItem[] = [
  { key: 'overview', label: 'Overview', href: '/dashboard/admin', icon: LayoutDashboard },
  { key: 'users', label: 'Users', href: '/dashboard/admin/users', icon: Users },
  { key: 'properties', label: 'Properties', href: '/dashboard/admin/properties', icon: Building2 },
  { key: 'approvals', label: 'Approvals', href: '/dashboard/admin/approvals', icon: ClipboardCheck },
  { key: 'categories', label: 'Categories', href: '/dashboard/admin/categories', icon: FolderTree },
  { key: 'amenities', label: 'Amenities', href: '/dashboard/admin/amenities', icon: Tags },
  { key: 'featured', label: 'Featured Listings', href: '/dashboard/admin/featured', icon: Sparkles },
  { key: 'reports', label: 'Reports', href: '/dashboard/admin/reports', icon: Flag },
  { key: 'inquiries', label: 'Inquiries', href: '/dashboard/admin/inquiries', icon: MessageSquare },
  { key: 'logs', label: 'Activity Logs', href: '/dashboard/admin/logs', icon: Activity },
  { key: 'notifications', label: 'Notifications', href: '/dashboard/admin/notifications', icon: Bell },
  { key: 'settings', label: 'Platform Settings', href: '/dashboard/admin/settings', icon: Settings },
];
