'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight, Building2, CheckCircle2, ClipboardCheck, Clock3, Flag,
  MessageSquare, ShieldAlert, Users, XCircle,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth-context';
import type { Role } from '@/lib/types';
import { DashboardShell, Panel, StatCard } from '@/components/dashboard-shell';
import { ADMIN_NAV } from '@/components/admin/admin-nav';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateTime, statusLabel } from '@/lib/utils';

const ADMIN_ROLES: Role[] = ['ADMIN'];

interface AdminStats {
  totalUsers: number;
  buyers: number;
  sellers: number;
  totalListings: number;
  pending: number;
  approved: number;
  rejected: number;
  sold: number;
  totalInquiries: number;
  openReports: number;
  statusBreakdown: Record<string, number>;
  recentLogs: {
    id: string;
    action: string;
    entityType?: string | null;
    createdAt: string;
    admin?: { email: string; profile?: { fullName: string } | null } | null;
  }[];
}

export default function AdminDashboardPage() {
  useRequireAuth(ADMIN_ROLES);
  const stats = useQuery({
    queryKey: ['admin-stats'],
    queryFn: async () => (await api.get('/admin/stats')).data.data as AdminStats,
  });
  const pending = useQuery({
    queryKey: ['admin-pending'],
    queryFn: async () => (await api.get('/admin/approvals')).data.data as { id: string; title: string; district: string; municipality: string; slug: string; seller: { fullName: string } }[],
  });

  const s = stats.data;
  const totalStatusCount = Math.max(1, Object.values(s?.statusBreakdown ?? {}).reduce((acc, n) => acc + n, 0));
  const statusColors: Record<string, string> = {
    APPROVED: 'bg-emerald-600',
    PENDING: 'bg-amber-500',
    DRAFT: 'bg-slate-400',
    REJECTED: 'bg-red-500',
    RESERVED: 'bg-amber-700',
    SOLD: 'bg-primary',
  };

  return (
    <DashboardShell title="Admin Dashboard" subtitle="Platform oversight, approvals and moderation." nav={ADMIN_NAV}>
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Pending approvals" value={s?.pending ?? 0} hint="Listings awaiting review" icon={Clock3} />
          <StatCard label="Total listings" value={s?.totalListings ?? 0} hint={`${s?.approved ?? 0} currently approved`} icon={Building2} />
          <StatCard label="Registered users" value={(s?.buyers ?? 0) + (s?.sellers ?? 0)} hint={`${s?.buyers ?? 0} buyers · ${s?.sellers ?? 0} sellers`} icon={Users} />
          <StatCard label="Open reports" value={s?.openReports ?? 0} hint={`${s?.totalInquiries ?? 0} total inquiries`} icon={Flag} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Approved listings" value={s?.approved ?? 0} icon={CheckCircle2} />
          <StatCard label="Rejected listings" value={s?.rejected ?? 0} icon={XCircle} />
          <StatCard label="Sold properties" value={s?.sold ?? 0} icon={Building2} />
          <StatCard label="Total inquiries" value={s?.totalInquiries ?? 0} icon={MessageSquare} />
        </div>

        <div className="grid gap-6 xl:grid-cols-3">
          <Panel
            title="Approval queue snapshot"
            description="Oldest pending submissions first"
            action={<Button asChild size="sm" variant="outline"><Link href="/dashboard/admin/approvals">Review queue <ArrowRight className="h-3.5 w-3.5" /></Link></Button>}
          >
            {(pending.data?.length ?? 0) === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">No listings are currently waiting for approval.</p>
            ) : (
              <ul className="space-y-3">
                {pending.data?.slice(0, 5).map((p) => (
                  <li key={p.id} className="rounded-md border p-3">
                    <Link href="/dashboard/admin/approvals" className="text-sm font-medium text-primary hover:underline">{p.title}</Link>
                    <p className="mt-0.5 text-xs text-muted-foreground">{p.municipality}, {p.district} · Seller: {p.seller.fullName}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Listings by status" description="Distribution across all non-deleted properties">
            {stats.isLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : (
              <div className="space-y-3">
                {Object.entries(s?.statusBreakdown ?? {}).map(([status, count]) => (
                  <div key={status}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium">{statusLabel(status)}</span>
                      <span className="text-muted-foreground">{count}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-secondary">
                      <div className={`h-full rounded-full ${statusColors[status] ?? 'bg-primary'}`} style={{ width: `${Math.max(4, (count / totalStatusCount) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel
            title="Recent admin activity"
            description="Latest audited administrative actions"
            action={<Button asChild size="sm" variant="ghost"><Link href="/dashboard/admin/logs">All logs</Link></Button>}
          >
            <ul className="space-y-3">
              {s?.recentLogs?.slice(0, 5).map((log) => (
                <li key={log.id} className="border-b pb-2 last:border-b-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">{log.action}</Badge>
                    <span className="text-[11px] text-muted-foreground">{formatDateTime(log.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{log.admin?.profile?.fullName ?? log.admin?.email} · {log.entityType ?? 'System'}</p>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          <Link href="/dashboard/admin/users" className="rounded-lg border bg-white p-5 transition-colors hover:bg-secondary/40">
            <Users className="h-5 w-5 text-primary" />
            <p className="mt-3 font-semibold text-primary">Manage users</p>
            <p className="mt-1 text-xs text-muted-foreground">Search accounts and suspend abusive sellers or buyers.</p>
          </Link>
          <Link href="/dashboard/admin/reports" className="rounded-lg border bg-white p-5 transition-colors hover:bg-secondary/40">
            <ShieldAlert className="h-5 w-5 text-primary" />
            <p className="mt-3 font-semibold text-primary">Moderate reports</p>
            <p className="mt-1 text-xs text-muted-foreground">Investigate user-flagged listings and record outcomes.</p>
          </Link>
          <Link href="/dashboard/admin/categories" className="rounded-lg border bg-white p-5 transition-colors hover:bg-secondary/40">
            <ClipboardCheck className="h-5 w-5 text-primary" />
            <p className="mt-3 font-semibold text-primary">Configure catalog</p>
            <p className="mt-1 text-xs text-muted-foreground">Maintain property categories and amenity options.</p>
          </Link>
        </div>

        <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Legal notice: Administrative approval publishes a listing on Sridi for discovery only. It does not verify legal land ownership, title deeds, or replace government land registration and transfer procedures.
        </p>
      </div>
    </DashboardShell>
  );
}
