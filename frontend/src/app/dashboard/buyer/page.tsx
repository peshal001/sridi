'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Bell, Heart, MessageSquare, Search } from 'lucide-react';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth-context';
import { DashboardShell, Panel, StatCard } from '@/components/dashboard-shell';
import { BUYER_NAV } from '@/components/buyer/buyer-nav';
import { PropertyCard } from '@/components/property-card';
import { Button } from '@/components/ui/button';
import { PropertyCardSkeleton } from '@/components/ui/skeleton';
import type { Property } from '@/lib/types';

export default function BuyerDashboardPage() {
  useRequireAuth(['BUYER', 'ADMIN']);
  const stats = useQuery({
    queryKey: ['buyer-stats'],
    queryFn: async () => (await api.get('/buyer/stats')).data.data as {
      favorites: number; inquiries: number; openInquiries?: number; unreadMessages: number; unreadNotifications: number;
    },
  });
  const recommended = useQuery({ queryKey: ['recommended'], queryFn: async () => (await api.get('/properties?limit=4&sort=newest')).data.data as Property[] });

  return (
    <DashboardShell title="Buyer Dashboard" subtitle="Track saved homes, inquiries and messages in one place." nav={BUYER_NAV}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link href="/dashboard/buyer/favorites" className="block transition hover:-translate-y-0.5">
          <StatCard label="Saved properties" value={stats.data?.favorites ?? 0} icon={Heart} />
        </Link>
        <Link href="/dashboard/buyer/inquiries" className="block transition hover:-translate-y-0.5">
          <StatCard
            label="My inquiries"
            value={stats.data?.inquiries ?? 0}
            hint={`${stats.data?.openInquiries ?? 0} active (open / responded)`}
            icon={Search}
          />
        </Link>
        <Link href="/dashboard/buyer/messages" className="block transition hover:-translate-y-0.5">
          <StatCard label="Unread messages" value={stats.data?.unreadMessages ?? 0} hint="Click to open your inbox" icon={MessageSquare} />
        </Link>
        <Link href="/dashboard/buyer/notifications" className="block transition hover:-translate-y-0.5">
          <StatCard label="Unread notifications" value={stats.data?.unreadNotifications ?? 0} icon={Bell} />
        </Link>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Quick actions" description="Common buyer tasks">
          <div className="grid gap-3 sm:grid-cols-2">
            <Button asChild variant="outline" className="justify-start"><Link href="/properties">Browse all properties</Link></Button>
            <Button asChild variant="outline" className="justify-start"><Link href="/search">Advanced search</Link></Button>
            <Button asChild variant="outline" className="justify-start"><Link href="/dashboard/buyer/inquiries">View my inquiries</Link></Button>
            <Button asChild variant="outline" className="justify-start"><Link href="/dashboard/buyer/messages">Open messages</Link></Button>
            <Button asChild variant="outline" className="justify-start"><Link href="/dashboard/buyer/notifications">View notifications</Link></Button>
            <Button asChild variant="outline" className="justify-start"><Link href="/dashboard/buyer/favorites">View saved properties</Link></Button>
          </div>
        </Panel>
        <div className="xl:col-span-2">
          <Panel title="Recommended properties" description="Recently approved listings you may like" action={<Button asChild variant="ghost" size="sm"><Link href="/properties">See all</Link></Button>}>
            <div className="grid gap-4 md:grid-cols-2">
              {recommended.isLoading && Array.from({ length: 4 }).map((_, i) => <PropertyCardSkeleton key={i} />)}
              {recommended.data?.map((p) => <PropertyCard key={p.id} property={p} />)}
            </div>
          </Panel>
        </div>
      </div>
    </DashboardShell>
  );
}
