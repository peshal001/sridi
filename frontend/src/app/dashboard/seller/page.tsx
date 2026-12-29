'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Bell, Building2, CheckCircle2, Clock3, Eye, Mail, MessageSquare, PlusCircle, XCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth-context';
import { DashboardShell, Panel, StatCard } from '@/components/dashboard-shell';
import { SELLER_NAV } from '@/components/seller/seller-nav';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { formatCompactNPR, formatDate, statusLabel } from '@/lib/utils';
import type { Property } from '@/lib/types';

interface SellerStats {
  total?: number;
  DRAFT?: number;
  PENDING?: number;
  APPROVED?: number;
  REJECTED?: number;
  RESERVED?: number;
  SOLD?: number;
  inquiries?: number;
  openInquiries?: number;
  unreadMessages?: number;
  unreadNotifications?: number;
  totalViews?: number;
}

export default function SellerDashboardPage() {
  useRequireAuth(['SELLER', 'ADMIN']);
  const stats = useQuery({ queryKey: ['seller-stats'], queryFn: async () => (await api.get('/properties/seller/stats')).data.data as SellerStats });
  const mine = useQuery({ queryKey: ['my-properties'], queryFn: async () => (await api.get('/properties/mine')).data.data as Property[] });
  const s = stats.data;

  return (
    <DashboardShell title="Seller Dashboard" subtitle="Manage your listings, approvals and buyer inquiries." nav={SELLER_NAV}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total listings" value={s?.total ?? 0} icon={Building2} />
        <StatCard label="Published" value={s?.APPROVED ?? 0} icon={CheckCircle2} />
        <StatCard label="Pending approval" value={s?.PENDING ?? 0} hint={`${s?.DRAFT ?? 0} drafts`} icon={Clock3} />
        <StatCard label="Rejected" value={s?.REJECTED ?? 0} icon={XCircle} />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link href="/dashboard/seller/inquiries" className="block transition hover:-translate-y-0.5">
          <StatCard
            label="Open inquiries"
            value={s?.openInquiries ?? 0}
            hint={`${s?.inquiries ?? 0} total inquiries · click to view`}
            icon={MessageSquare}
          />
        </Link>
        <Link href="/dashboard/seller/messages" className="block transition hover:-translate-y-0.5">
          <StatCard label="Unread messages" value={s?.unreadMessages ?? 0} hint="Click to open your inbox" icon={Mail} />
        </Link>
        <Link href="/dashboard/seller/notifications" className="block transition hover:-translate-y-0.5">
          <StatCard label="Unread notifications" value={s?.unreadNotifications ?? 0} icon={Bell} />
        </Link>
        <StatCard
          label="Total views"
          value={s?.totalViews ?? 0}
          hint={`${(s?.RESERVED ?? 0) + (s?.SOLD ?? 0)} reserved/sold`}
          icon={Eye}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Quick actions" description="Common seller tasks">
          <div className="grid gap-3">
            <Button asChild><Link href="/dashboard/seller/new"><PlusCircle className="h-4 w-4" /> Add new property</Link></Button>
            <Button asChild variant="outline"><Link href="/dashboard/seller/properties">Manage my properties</Link></Button>
            <Button asChild variant="outline"><Link href="/dashboard/seller/inquiries">View inquiries</Link></Button>
            <Button asChild variant="outline"><Link href="/dashboard/seller/messages">Open messages</Link></Button>
            <Button asChild variant="outline"><Link href="/dashboard/seller/notifications">View notifications</Link></Button>
          </div>
        </Panel>
        <div className="xl:col-span-2">
          <Panel title="Recent listings" description="Your latest property submissions" action={<Button asChild size="sm" variant="ghost"><Link href="/dashboard/seller/properties">View all</Link></Button>}>
            {(mine.data?.length ?? 0) === 0 ? <EmptyState title="No listings yet" description="Create your first property listing to get started." action={<Button asChild><Link href="/dashboard/seller/new">Create listing</Link></Button>} /> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2 pr-3">Title</th><th className="py-2 pr-3">Price</th><th className="py-2 pr-3">Status</th><th className="py-2">Created</th></tr></thead>
                  <tbody className="divide-y">
                    {mine.data?.slice(0, 6).map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-3 font-medium"><Link href={`/dashboard/seller/new?edit=${p.id}`} className="hover:text-primary hover:underline">{p.title}</Link></td>
                        <td className="py-3 pr-3">{formatCompactNPR(p.priceNpr)}</td>
                        <td className="py-3 pr-3"><Badge variant={p.status === 'APPROVED' ? 'success' : p.status === 'PENDING' ? 'warning' : p.status === 'REJECTED' ? 'destructive' : 'secondary'}>{statusLabel(p.status)}</Badge></td>
                        <td className="py-3">{formatDate(p.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </DashboardShell>
  );
}
