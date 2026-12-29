'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useRequireAuth } from '@/lib/auth-context';
import type { Role } from '@/lib/types';
import { DashboardShell } from '@/components/dashboard-shell';
import { ADMIN_NAV } from '@/components/admin/admin-nav';
import { UsersPanel } from '@/components/admin/users-panel';
import { PropertiesPanel } from '@/components/admin/properties-panel';
import { ApprovalsPanel } from '@/components/admin/approvals-panel';
import { CategoriesPanel, AmenitiesPanel } from '@/components/admin/catalog-panels';
import { ActivityLogsPanel, AdminInquiriesPanel, ReportsPanel } from '@/components/admin/moderation-panels';
import { AdminSettingsPanel } from '@/components/admin/settings-panel';
import { NotificationsPanel } from '@/components/notifications-panel';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

const ADMIN_ROLES: Role[] = ['ADMIN'];

const TITLES: Record<string, string> = {
  users: 'User Management',
  properties: 'Property Listings',
  approvals: 'Property Approvals',
  categories: 'Categories',
  amenities: 'Amenities',
  featured: 'Featured Listings',
  reports: 'Reports & Moderation',
  inquiries: 'Platform Inquiries',
  logs: 'Admin Activity Logs',
  notifications: 'Notifications',
  settings: 'Platform Settings',
};

function AdminSectionInner() {
  useRequireAuth(ADMIN_ROLES);
  const params = useParams<{ section: string }>();
  const section = params.section;

  return (
    <DashboardShell title={TITLES[section] ?? 'Admin Dashboard'} subtitle="Administrator workspace" nav={ADMIN_NAV}>
      {section === 'users' && <UsersPanel />}
      {section === 'properties' && <PropertiesPanel />}
      {section === 'approvals' && <ApprovalsPanel />}
      {section === 'categories' && <CategoriesPanel />}
      {section === 'amenities' && <AmenitiesPanel />}
      {section === 'featured' && <PropertiesPanel featuredOnly />}
      {section === 'reports' && <ReportsPanel />}
      {section === 'inquiries' && <AdminInquiriesPanel />}
      {section === 'logs' && <ActivityLogsPanel />}
      {section === 'notifications' && <NotificationsPanel />}
      {section === 'settings' && <AdminSettingsPanel />}
      {!Object.keys(TITLES).includes(section) && (
        <EmptyState
          title="Section not found"
          description="Use the sidebar to navigate the admin dashboard."
          action={<Button asChild><Link href="/dashboard/admin">Go to overview</Link></Button>}
        />
      )}
    </DashboardShell>
  );
}

export default function AdminSectionPage() {
  return (
    <Suspense fallback={<div className="container py-20 text-center text-muted-foreground">Loading...</div>}>
      <AdminSectionInner />
    </Suspense>
  );
}
