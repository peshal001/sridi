'use client';

import { Suspense, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, MessageSquare, Phone, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api, apiError } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth-context';
import { getRecentlyViewed, useCompare } from '@/lib/compare-context';
import { DashboardShell, Panel } from '@/components/dashboard-shell';
import { AccountSettings } from '@/components/account-settings';
import { MyReportsPanel } from '@/components/my-reports-panel';
import { BUYER_NAV } from '@/components/buyer/buyer-nav';
import { PropertyCard } from '@/components/property-card';
import { MessagesInbox } from '@/components/messages-inbox';
import { NotificationsPanel } from '@/components/notifications-panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton, PropertyCardSkeleton } from '@/components/ui/skeleton';
import { formatArea, formatCompactNPR, formatDateTime, statusLabel } from '@/lib/utils';
import type { Inquiry, Property } from '@/lib/types';

function titleFor(section: string) {
  const map: Record<string, string> = {
    favorites: 'Saved Properties',
    compare: 'Compare Properties',
    'recently-viewed': 'Recently Viewed',
    inquiries: 'My Inquiries',
    messages: 'Messages',
    notifications: 'Notifications',
    settings: 'Profile & Security',
  };
  return map[section] ?? 'Buyer Dashboard';
}

function BuyerSectionInner() {
  useRequireAuth(['BUYER', 'ADMIN']);
  const params = useParams<{ section: string }>();
  const section = params.section;
  const qc = useQueryClient();

  const favorites = useQuery({
    queryKey: ['favorites'],
    queryFn: async () => (await api.get('/favorites')).data.data as Property[],
    enabled: section === 'favorites',
  });
  const inquiries = useQuery({
    queryKey: ['buyer-inquiries'],
    queryFn: async () => (await api.get('/inquiries?as=buyer')).data.data as Inquiry[],
    enabled: section === 'inquiries',
  });
  const updateInquiry = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'OPEN' | 'CLOSED' }) =>
      (await api.patch(`/inquiries/${id}/status`, { status })).data,
    onSuccess: (_res, vars) => {
      toast.success(vars.status === 'CLOSED' ? 'Conversation closed' : 'Conversation reopened');
      qc.invalidateQueries({ queryKey: ['buyer-inquiries'] });
      qc.invalidateQueries({ queryKey: ['conversations'] });
      qc.invalidateQueries({ queryKey: ['buyer-stats'] });
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const toggleFav = useMutation({
    mutationFn: async (propertyId: string) => (await api.post(`/favorites/${propertyId}`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['favorites'] });
      qc.invalidateQueries({ queryKey: ['buyer-stats'] });
      toast.success('Saved properties updated');
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const { compare, removeFromCompare, clearCompare } = useCompare();
  const recentlyViewed = useMemo(() => (section === 'recently-viewed' ? getRecentlyViewed() : []), [section]);

  const comparisonRows: [string, (p: Property) => string | number | null | undefined][] = [
    ['Price', (p) => formatCompactNPR(p.priceNpr)],
    ['Location', (p) => `${p.municipality}, ${p.district}`],
    ['Category', (p) => p.category.name],
    ['Area', (p) => formatArea(p.areaValue, p.areaUnit)],
    ['Area (sq. ft.)', (p) => Math.round(p.areaSqft).toLocaleString()],
    ['Bedrooms', (p) => p.houseDetail?.bedrooms ?? '—'],
    ['Bathrooms', (p) => p.houseDetail?.bathrooms ?? '—'],
    ['Parking', (p) => p.houseDetail?.parkingSpaces ?? '—'],
    ['Road access', (p) => (p.roadAccess ? 'Yes' : 'No')],
    ['Status', (p) => statusLabel(p.status)],
  ];

  return (
    <DashboardShell title={titleFor(section)} subtitle="Buyer workspace" nav={BUYER_NAV}>
      {section === 'favorites' && (
        <Panel title="Saved properties" description="Properties you have bookmarked for later.">
          {favorites.isLoading && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <PropertyCardSkeleton key={i} />)}</div>}
          {!favorites.isLoading && (favorites.data?.length ?? 0) === 0 && (
            <EmptyState title="No saved properties yet" description="Browse listings and tap Save to keep them here." action={<Button asChild><Link href="/properties">Browse properties</Link></Button>} />
          )}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {favorites.data?.map((p) => (
              <div key={p.id} className="space-y-2">
                <PropertyCard property={p} isFavorite />
                <Button variant="outline" size="sm" className="w-full" onClick={() => toggleFav.mutate(p.id)}><Trash2 className="h-4 w-4" /> Remove from saved</Button>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {section === 'compare' && (
        <Panel
          title="Compare properties"
          description="Compare up to 3 selected properties side by side."
          action={compare.length > 0 ? <Button variant="outline" size="sm" onClick={clearCompare}>Clear all</Button> : undefined}
        >
          {compare.length === 0 ? (
            <EmptyState title="No properties to compare" description="Open a property and choose Compare to add it here (maximum 3)." action={<Button asChild><Link href="/properties">Find properties</Link></Button>} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-3 pr-4 font-medium">Feature</th>
                    {compare.map((p) => (
                      <th key={p.id} className="py-3 pr-4 font-medium">
                        <Link href={`/properties/${p.slug}`} className="text-primary hover:underline">{p.title}</Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {comparisonRows.map(([label, fn]) => (
                    <tr key={label}>
                      <td className="py-3 pr-4 font-medium text-muted-foreground">{label}</td>
                      {compare.map((p) => <td key={p.id} className="py-3 pr-4">{fn(p)}</td>)}
                    </tr>
                  ))}
                  <tr>
                    <td className="py-3 pr-4" />
                    {compare.map((p) => (
                      <td key={p.id} className="py-3 pr-4">
                        <Button variant="ghost" size="sm" onClick={() => removeFromCompare(p.id)}>Remove</Button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {section === 'recently-viewed' && (
        <Panel title="Recently viewed properties" description="Stored locally on this device for quick access.">
          {recentlyViewed.length === 0 ? (
            <EmptyState title="No recently viewed properties" description="Properties you open will appear here." action={<Button asChild><Link href="/properties">Browse properties</Link></Button>} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{recentlyViewed.map((p) => <PropertyCard key={p.id} property={p} />)}</div>
          )}
        </Panel>
      )}

      {section === 'inquiries' && (
        <Panel title="Inquiry history" description="Track your inquiries and seller responses.">
          {inquiries.isLoading && <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>}
          {!inquiries.isLoading && (inquiries.data?.length ?? 0) === 0 && (
            <EmptyState title="No inquiries yet" description="When you contact a seller from a property page, it will appear here." />
          )}
          <div className="space-y-3">
            {inquiries.data?.map((inq) => {
              const unread = inq.conversation?._count?.messages ?? 0;
              return (
                <div key={inq.id} className="flex flex-col gap-3 rounded-md border p-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/properties/${inq.property?.slug ?? inq.propertyId}`} className="font-medium text-primary hover:underline">{inq.property?.title ?? 'Property'}</Link>
                      <Badge variant={inq.status === 'RESPONDED' ? 'success' : inq.status === 'CLOSED' ? 'secondary' : 'warning'}>{statusLabel(inq.status)}</Badge>
                      {unread > 0 && <Badge variant="gold">{unread} unread</Badge>}
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{inq.message}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                      <span>Seller: {inq.seller?.profile?.fullName ?? inq.seller?.email}</span>
                      {inq.seller?.profile?.phone && (
                        <a href={`tel:${inq.seller.profile.phone}`} className="inline-flex items-center gap-1 text-primary hover:underline">
                          <Phone className="h-3 w-3" /> {inq.seller.profile.phone}
                        </a>
                      )}
                      <span>· {formatDateTime(inq.updatedAt)}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {inq.status !== 'CLOSED' ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => updateInquiry.mutate({ id: inq.id, status: 'CLOSED' })}
                        disabled={updateInquiry.isPending}
                      >
                        <Lock className="h-3.5 w-3.5" /> Close
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => updateInquiry.mutate({ id: inq.id, status: 'OPEN' })}
                        disabled={updateInquiry.isPending}
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Reopen
                      </Button>
                    )}
                    {inq.conversation?.id && (
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/dashboard/buyer/messages?conversation=${inq.conversation.id}`}>
                          <MessageSquare className="h-3.5 w-3.5" /> Open conversation
                        </Link>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      {section === 'messages' && <MessagesInbox />}

      {section === 'notifications' && <NotificationsPanel />}

      {section === 'settings' && (
        <div className="space-y-6">
          <AccountSettings />
          <MyReportsPanel />
        </div>
      )}

      {!['favorites', 'compare', 'recently-viewed', 'inquiries', 'messages', 'notifications', 'settings'].includes(section) && (
        <EmptyState title="Section not found" description="Use the sidebar to navigate the buyer dashboard." action={<Button asChild><Link href="/dashboard/buyer">Go to overview</Link></Button>} />
      )}
    </DashboardShell>
  );
}

export default function BuyerSectionPage() {
  return (
    <Suspense fallback={<div className="container py-20 text-center text-muted-foreground">Loading...</div>}>
      <BuyerSectionInner />
    </Suspense>
  );
}
