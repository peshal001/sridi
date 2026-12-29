'use client';

import { Suspense, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Eye, Home, MessageSquare, Pencil, Phone, PlusCircle, Send, Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, apiError } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth-context';
import { DashboardShell, Panel } from '@/components/dashboard-shell';
import { PropertyForm } from '@/components/seller/property-form';
import { AccountSettings } from '@/components/account-settings';
import { MyReportsPanel } from '@/components/my-reports-panel';
import { SELLER_NAV } from '@/components/seller/seller-nav';
import { MessagesInbox } from '@/components/messages-inbox';
import { NotificationsPanel } from '@/components/notifications-panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { formatArea, formatCompactNPR, formatDateTime, imageUrl, statusLabel } from '@/lib/utils';
import type { Inquiry, ListingStatus, Property } from '@/lib/types';

const STATUS_FILTERS: ('ALL' | ListingStatus)[] = ['ALL', 'DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'RESERVED', 'SOLD'];

function statusBadgeVariant(status: ListingStatus): 'success' | 'warning' | 'destructive' | 'secondary' | 'default' | 'gold' | 'outline' {
  switch (status) {
    case 'APPROVED': return 'success';
    case 'PENDING': return 'warning';
    case 'REJECTED': return 'destructive';
    case 'RESERVED': return 'gold';
    case 'SOLD': return 'default';
    default: return 'secondary';
  }
}

const titleMap: Record<string, string> = {
  properties: 'My Properties',
  new: 'Add / Edit Property',
  inquiries: 'Buyer Inquiries',
  messages: 'Messages',
  notifications: 'Notifications',
  settings: 'Profile & Security',
};

function SellerSectionInner() {
  useRequireAuth(['SELLER', 'ADMIN']);
  const params = useParams<{ section: string }>();
  const section = params.section;
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'ALL' | ListingStatus>('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const mine = useQuery({
    queryKey: ['my-properties'],
    queryFn: async () => (await api.get('/properties/mine')).data.data as Property[],
    enabled: section === 'properties',
  });

  const inquiries = useQuery({
    queryKey: ['seller-inquiries'],
    queryFn: async () => (await api.get('/inquiries?as=seller')).data.data as Inquiry[],
    enabled: section === 'inquiries',
  });

  const invalidateSellerData = () => {
    qc.invalidateQueries({ queryKey: ['my-properties'] });
    qc.invalidateQueries({ queryKey: ['seller-stats'] });
  };

  const submitProperty = useMutation({
    mutationFn: async (id: string) => (await api.post(`/properties/${id}/submit`)).data,
    onSuccess: () => { invalidateSellerData(); toast.success('Listing submitted for admin approval'); },
    onError: (err) => toast.error(apiError(err)),
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'RESERVED' | 'SOLD' | 'DRAFT' }) =>
      (await api.patch(`/properties/${id}/status`, { status })).data,
    onSuccess: (_res, vars) => { invalidateSellerData(); toast.success(`Listing marked as ${vars.status.toLowerCase()}`); },
    onError: (err) => toast.error(apiError(err)),
  });

  const deleteProperty = useMutation({
    mutationFn: async (id: string) => (await api.delete(`/properties/${id}`)).data,
    onSuccess: () => { invalidateSellerData(); setConfirmDeleteId(null); toast.success('Property removed from your listings'); },
    onError: (err) => toast.error(apiError(err)),
  });

  const updateInquiry = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'OPEN' | 'RESPONDED' | 'CLOSED' }) =>
      (await api.patch(`/inquiries/${id}/status`, { status })).data,
    onSuccess: () => {
      toast.success('Inquiry status updated');
      qc.invalidateQueries({ queryKey: ['seller-inquiries'] });
      qc.invalidateQueries({ queryKey: ['conversations'] });
      qc.invalidateQueries({ queryKey: ['seller-stats'] });
      qc.invalidateQueries({ queryKey: ['messages'] });
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const filteredMine = (mine.data ?? []).filter((p) => statusFilter === 'ALL' || p.status === statusFilter);

  return (
    <DashboardShell title={titleMap[section] ?? 'Seller Dashboard'} subtitle="Seller workspace" nav={SELLER_NAV}>
      {section === 'properties' && (
        <Panel
          title="My properties"
          description="Manage drafts, submit for approval, update sale status or remove listings."
          action={<Button asChild size="sm"><Link href="/dashboard/seller/new"><PlusCircle className="h-4 w-4" /> Add property</Link></Button>}
        >
          <div className="mb-5 flex flex-wrap gap-2">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${statusFilter === s ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-primary'}`}
              >
                {s === 'ALL' ? `All (${mine.data?.length ?? 0})` : statusLabel(s)}
              </button>
            ))}
          </div>

          {mine.isLoading && <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 w-full" />)}</div>}
          {!mine.isLoading && filteredMine.length === 0 && (
            <EmptyState
              title="No properties in this view"
              description="Create a new listing or switch the status filter."
              action={<Button asChild><Link href="/dashboard/seller/new">Create listing</Link></Button>}
            />
          )}

          <div className="space-y-4">
            {filteredMine.map((p) => {
              const isPublic = ['APPROVED', 'RESERVED', 'SOLD'].includes(p.status);
              return (
                <div key={p.id} className="rounded-lg border p-4">
                  <div className="flex flex-col gap-4 md:flex-row">
                    <div className="relative h-36 w-full shrink-0 overflow-hidden rounded-md bg-muted md:w-56">
                      <Image src={imageUrl(p.images[0]?.url)} alt={p.title} fill sizes="224px" className="object-cover" />
                    </div>
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/dashboard/seller/new?edit=${p.id}`} className="font-semibold text-primary hover:underline">{p.title}</Link>
                        <Badge variant={statusBadgeVariant(p.status)}>{statusLabel(p.status)}</Badge>
                        {p.isFeatured && <Badge variant="gold">Featured</Badge>}
                      </div>
                      <p className="text-sm text-muted-foreground">{p.municipality}, {p.district} · {p.category.name} · {formatArea(p.areaValue, p.areaUnit)}</p>
                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
                        <span className="font-semibold text-primary">{formatCompactNPR(p.priceNpr)}</span>
                        <span className="text-muted-foreground flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> {p.viewCount} views</span>
                        <span className="text-muted-foreground">{p.stats?.inquiries ?? 0} inquiries</span>
                        <span className="text-muted-foreground">{formatDateTime(p.createdAt)}</span>
                      </div>
                      {p.adminRemarks && p.status === 'REJECTED' && (
                        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
                          <strong>Admin feedback:</strong> {p.adminRemarks}
                        </div>
                      )}
                      {p.status === 'PENDING' && (
                        <p className="text-xs text-amber-700">Waiting for administrator review. You will be notified once approved or rejected.</p>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4">
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/dashboard/seller/new?edit=${p.id}`}><Pencil className="h-3.5 w-3.5" /> Edit</Link>
                    </Button>
                    {isPublic && (
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/properties/${p.slug}`} target="_blank"><Eye className="h-3.5 w-3.5" /> View live</Link>
                      </Button>
                    )}
                    {(p.status === 'DRAFT' || p.status === 'REJECTED') && (
                      <Button size="sm" onClick={() => submitProperty.mutate(p.id)} disabled={submitProperty.isPending}>
                        <Send className="h-3.5 w-3.5" /> {p.status === 'REJECTED' ? 'Resubmit for approval' : 'Submit for approval'}
                      </Button>
                    )}
                    {p.status === 'APPROVED' && (
                      <Button size="sm" variant="secondary" onClick={() => updateStatus.mutate({ id: p.id, status: 'RESERVED' })} disabled={updateStatus.isPending}>Mark reserved</Button>
                    )}
                    {(p.status === 'APPROVED' || p.status === 'RESERVED') && (
                      <Button size="sm" variant="secondary" onClick={() => updateStatus.mutate({ id: p.id, status: 'SOLD' })} disabled={updateStatus.isPending}>Mark sold</Button>
                    )}
                    {(p.status === 'RESERVED' || p.status === 'SOLD') && (
                      <Button size="sm" variant="ghost" onClick={() => updateStatus.mutate({ id: p.id, status: 'DRAFT' })} disabled={updateStatus.isPending}>Move back to draft</Button>
                    )}

                    <div className="ml-auto flex flex-wrap items-center gap-2">
                      {confirmDeleteId === p.id ? (
                        <>
                          <span className="text-xs text-destructive">Delete this listing?</span>
                          <Button size="sm" variant="destructive" onClick={() => deleteProperty.mutate(p.id)} disabled={deleteProperty.isPending}>Confirm delete</Button>
                          <Button size="sm" variant="ghost" onClick={() => setConfirmDeleteId(null)}>Cancel</Button>
                        </>
                      ) : (
                        <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirmDeleteId(p.id)}>
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      {section === 'new' && <PropertyForm />}

      {section === 'inquiries' && (
        <Panel title="Buyer inquiries" description="Respond to buyer questions and track inquiry progress.">
          {inquiries.isLoading && <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>}
          {!inquiries.isLoading && (inquiries.data?.length ?? 0) === 0 && (
            <EmptyState title="No inquiries received yet" description="Approved listings can receive inquiries from registered buyers." />
          )}
          <div className="space-y-4">
            {inquiries.data?.map((inq) => (
              <div key={inq.id} className="rounded-md border p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link href={`/properties/${inq.property?.slug ?? inq.propertyId}`} className="font-semibold text-primary hover:underline">
                      {inq.property?.title ?? 'Property'}
                    </Link>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm">
                      <span>From <span className="font-medium">{inq.buyer?.profile?.fullName ?? inq.buyer?.email}</span></span>
                      {inq.buyer?.email && <a href={`mailto:${inq.buyer.email}`} className="text-muted-foreground hover:underline">· {inq.buyer.email}</a>}
                      {inq.buyer?.profile?.phone && (
                        <a href={`tel:${inq.buyer.profile.phone}`} className="inline-flex items-center gap-1 text-primary hover:underline">
                          <Phone className="h-3 w-3" /> {inq.buyer.profile.phone}
                        </a>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">Updated {formatDateTime(inq.updatedAt)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(inq.conversation?._count?.messages ?? 0) > 0 && (
                      <Badge variant="gold">{inq.conversation?._count?.messages} unread</Badge>
                    )}
                    <Badge variant={inq.status === 'RESPONDED' ? 'success' : inq.status === 'CLOSED' ? 'secondary' : 'warning'}>{statusLabel(inq.status)}</Badge>
                  </div>
                </div>
                <p className="mt-3 rounded-md bg-secondary/40 p-3 text-sm">{inq.message}</p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    Status:
                    <Select
                      className="h-9 w-40"
                      value={inq.status}
                      onChange={(e) => updateInquiry.mutate({ id: inq.id, status: e.target.value as 'OPEN' | 'RESPONDED' | 'CLOSED' })}
                    >
                      <option value="OPEN">Open</option>
                      <option value="RESPONDED">Responded</option>
                      <option value="CLOSED">Closed</option>
                    </Select>
                  </label>
                  {inq.conversation?.id && (
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/dashboard/seller/messages?conversation=${inq.conversation.id}`}><MessageSquare className="h-3.5 w-3.5" /> Reply in chat</Link>
                    </Button>
                  )}
                  {inq.property?.slug && (
                    <Button asChild size="sm" variant="ghost">
                      <Link href={`/properties/${inq.property.slug}`}>View listing</Link>
                    </Button>
                  )}
                </div>
              </div>
            ))}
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

      {!Object.keys(titleMap).includes(section) && (
        <EmptyState title="Section not found" description="Use the sidebar to navigate the seller dashboard." action={<Button asChild><Link href="/dashboard/seller"><Home className="h-4 w-4" /> Go to overview</Link></Button>} />
      )}
    </DashboardShell>
  );
}

export default function SellerSectionPage() {
  return (
    <Suspense fallback={<div className="container py-20 text-center text-muted-foreground">Loading...</div>}>
      <SellerSectionInner />
    </Suspense>
  );
}
