'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ClipboardCheck, ExternalLink, Phone } from 'lucide-react';
import { api } from '@/lib/api';
import { Panel } from '@/components/dashboard-shell';
import { PropertyReviewDialog } from '@/components/admin/review-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { formatArea, formatCompactNPR, formatDateTime, imageUrl, statusLabel } from '@/lib/utils';
import type { Property } from '@/lib/types';

export function ApprovalsPanel() {
  const [reviewTarget, setReviewTarget] = useState<Property | null>(null);
  const pending = useQuery({
    queryKey: ['admin-pending'],
    queryFn: async () => (await api.get('/admin/approvals')).data.data as Property[],
  });

  const rows = pending.data ?? [];

  return (
    <Panel
      title="Approval queue"
      description="Review listing details and photographs before publishing to buyers. Oldest submissions appear first."
    >
      {pending.isLoading && <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-44 w-full" />)}</div>}
      {!pending.isLoading && rows.length === 0 && (
        <EmptyState icon={ClipboardCheck} title="Approval queue is clear" description="There are no listings waiting for administrator review right now." />
      )}

      <div className="space-y-5">
        {rows.map((p) => (
          <div key={p.id} className="rounded-lg border p-4">
            <div className="flex flex-col gap-5 lg:flex-row">
              <div className="grid w-full shrink-0 grid-cols-2 gap-2 lg:w-72">
                {(p.images.slice(0, 4).length ? p.images.slice(0, 4) : [{ id: 'placeholder', url: '' }]).map((img) => (
                  <div key={img.id} className={`relative overflow-hidden rounded bg-muted ${p.images.slice(0, 4).length <= 1 ? 'col-span-2 h-36' : 'h-20'}`}>
                    <Image src={imageUrl(img.url)} alt={p.title} fill sizes="150px" className="object-cover" />
                  </div>
                ))}
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold text-primary">{p.title}</h3>
                  <div className="flex items-center gap-2">
                    <Badge variant="warning">{statusLabel(p.status)}</Badge>
                    <span className="text-xs text-muted-foreground">Submitted {formatDateTime(p.createdAt)}</span>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">
                  {p.address}, {p.municipality}–{p.wardNumber ?? '—'}, {p.district}, {p.province} {p.landmark ? `(${p.landmark})` : ''}
                </p>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium text-primary">
                  <span>{formatCompactNPR(p.priceNpr)}{p.negotiable ? ' (Negotiable)' : ''}</span>
                  <span>{formatArea(p.areaValue, p.areaUnit)} · {Math.round(p.areaSqft).toLocaleString()} sq. ft.</span>
                  <span>{p.category.name} ({p.category.type})</span>
                </div>
                {p.houseDetail && (
                  <p className="text-xs text-muted-foreground">
                    Bedrooms: {p.houseDetail.bedrooms ?? '—'} · Bathrooms: {p.houseDetail.bathrooms ?? '—'} · Floors: {p.houseDetail.floors ?? '—'} · Parking: {p.houseDetail.parkingSpaces ?? 0} · Furnishing: {statusLabel(p.houseDetail.furnishingStatus ?? 'UNFURNISHED')}
                  </p>
                )}
                {p.landDetail && (
                  <p className="text-xs text-muted-foreground">
                    Land use: {statusLabel(p.landDetail.landUseCategory ?? 'RESIDENTIAL')} · Road: {p.landDetail.roadType ?? '—'} · Shape: {p.landDetail.landShape || '—'}
                  </p>
                )}
                <p className="line-clamp-2 text-sm text-muted-foreground">{p.description}</p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-muted-foreground">
                  <span>Seller: <strong className="text-foreground">{p.seller.fullName}</strong></span>
                  {p.sellerContactPhone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" /> {p.sellerContactPhone}</span>}
                  <span>{p.images.length} photo(s)</span>
                </div>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap justify-end gap-2 border-t pt-4">
              <Button asChild size="sm" variant="outline">
                <Link href={`/properties/${p.slug}`} target="_blank"><ExternalLink className="h-3.5 w-3.5" /> Open full preview</Link>
              </Button>
              <Button size="sm" onClick={() => setReviewTarget(p)}>Approve / Reject</Button>
            </div>
          </div>
        ))}
      </div>

      <PropertyReviewDialog property={reviewTarget} onClose={() => setReviewTarget(null)} />
    </Panel>
  );
}
