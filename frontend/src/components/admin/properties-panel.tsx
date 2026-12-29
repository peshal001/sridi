'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Star } from 'lucide-react';
import { toast } from 'sonner';
import { api, apiError } from '@/lib/api';
import { Panel } from '@/components/dashboard-shell';
import { PropertyReviewDialog } from '@/components/admin/review-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { formatArea, formatCompactNPR, formatDate, imageUrl, statusLabel } from '@/lib/utils';
import type { ListingStatus, Property } from '@/lib/types';

const STATUS_OPTIONS: ('ALL' | ListingStatus)[] = ['ALL', 'DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'RESERVED', 'SOLD'];

export function PropertiesPanel({ featuredOnly = false }: { featuredOnly?: boolean }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<'ALL' | ListingStatus>('ALL');
  const [onlyFeatured, setOnlyFeatured] = useState(featuredOnly);
  const [qInput, setQInput] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [reviewTarget, setReviewTarget] = useState<Property | null>(null);

  const properties = useQuery({
    queryKey: ['admin-properties', status, page, featuredOnly],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(featuredOnly ? 1 : page),
        limit: featuredOnly ? '48' : '15',
      });
      if (featuredOnly) params.set('status', 'APPROVED');
      else if (status !== 'ALL') params.set('status', status);
      const res = await api.get(`/admin/properties?${params.toString()}`);
      return { items: res.data.data as Property[], meta: res.data.meta as { total: number; totalPages: number } | undefined };
    },
  });

  const featureMutation = useMutation({
    mutationFn: async ({ id, isFeatured }: { id: string; isFeatured: boolean }) =>
      (await api.patch(`/admin/properties/${id}/feature`, { isFeatured })).data,
    onSuccess: (_d, vars) => {
      toast.success(vars.isFeatured ? 'Property added to featured listings' : 'Property removed from featured');
      qc.invalidateQueries({ queryKey: ['admin-properties'] });
      qc.invalidateQueries({ queryKey: ['featured-properties'] });
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const allItems = properties.data?.items ?? [];
  const matchesQuery = (p: Property) =>
    !q ||
    p.title.toLowerCase().includes(q.toLowerCase()) ||
    p.municipality.toLowerCase().includes(q.toLowerCase()) ||
    p.district.toLowerCase().includes(q.toLowerCase()) ||
    p.seller.fullName.toLowerCase().includes(q.toLowerCase());
  const items = featuredOnly
    ? allItems.filter((p) => matchesQuery(p) && (!onlyFeatured || p.isFeatured))
    : allItems.filter(matchesQuery);

  const totalPages = properties.data?.meta?.totalPages ?? 1;

  return (
    <Panel
      title={featuredOnly ? 'Featured listings management' : 'All property listings'}
      description={featuredOnly
        ? 'Feature approved listings to highlight them on the Sridi homepage and featured collections.'
        : 'Monitor every listing on the platform, review status and feature approved properties.'}
    >
      <form className="mb-5 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setQ(qInput.trim()); }}>
        {!featuredOnly && (
          <div className="w-44 space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Status filter</label>
            <Select value={status} onChange={(e) => { setStatus(e.target.value as 'ALL' | ListingStatus); setPage(1); }}>
              {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s === 'ALL' ? 'All statuses' : statusLabel(s)}</option>)}
            </Select>
          </div>
        )}
        <div className="w-full max-w-xs space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Filter results</label>
          <Input value={qInput} onChange={(e) => { setQInput(e.target.value); setQ(e.target.value.trim()); }} placeholder="Title, municipality or seller..." />
        </div>
        {featuredOnly && (
          <label className="flex h-10 items-center gap-2 text-sm">
            <input type="checkbox" checked={onlyFeatured} onChange={(e) => setOnlyFeatured(e.target.checked)} className="h-4 w-4 accent-emerald-800" />
            Show featured only ({allItems.filter((p) => p.isFeatured).length})
          </label>
        )}
      </form>

      {properties.isLoading ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2.5 pr-3">Listing</th>
                <th className="py-2.5 pr-3">Seller</th>
                <th className="py-2.5 pr-3">Price / Area</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 pr-3">Featured</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {items.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-3">
                      <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded bg-muted">
                        <Image src={imageUrl(p.images[0]?.url)} alt="" fill sizes="64px" className="object-cover" />
                      </div>
                      <div className="max-w-[260px]">
                        <p className="font-medium text-primary line-clamp-1">{p.title}</p>
                        <p className="text-xs text-muted-foreground">{p.municipality}, {p.district} · {p.category.name} · {formatDate(p.createdAt)}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-3">
                    <p className="text-xs font-medium">{p.seller.fullName}</p>
                    {p.sellerContactPhone && <p className="text-xs text-muted-foreground">{p.sellerContactPhone}</p>}
                  </td>
                  <td className="py-3 pr-3">
                    <p className="font-medium">{formatCompactNPR(p.priceNpr)}</p>
                    <p className="text-xs text-muted-foreground">{formatArea(p.areaValue, p.areaUnit)}</p>
                  </td>
                  <td className="py-3 pr-3">
                    <Badge variant={p.status === 'APPROVED' ? 'success' : p.status === 'PENDING' ? 'warning' : p.status === 'REJECTED' ? 'destructive' : 'secondary'}>
                      {statusLabel(p.status)}
                    </Badge>
                  </td>
                  <td className="py-3 pr-3">
                    <Button
                      size="sm"
                      variant={p.isFeatured ? 'gold' : 'outline'}
                      disabled={featureMutation.isPending || (!p.isFeatured && p.status !== 'APPROVED')}
                      onClick={() => featureMutation.mutate({ id: p.id, isFeatured: !p.isFeatured })}
                    >
                      <Star className="h-3.5 w-3.5" /> {p.isFeatured ? 'Featured' : 'Feature'}
                    </Button>
                  </td>
                  <td className="py-3 text-right">
                    <div className="flex justify-end gap-1.5">
                      <Button size="sm" variant="ghost" onClick={() => setReviewTarget(p)}>Review</Button>
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/properties/${p.slug}`} target="_blank"><ExternalLink className="h-3.5 w-3.5" /></Link>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr><td colSpan={6} className="py-10 text-center text-muted-foreground">No listings match the current filter.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {!featuredOnly && (
        <div className="mt-5 flex items-center justify-between text-sm text-muted-foreground">
          <span>Page {page} of {totalPages} · {properties.data?.meta?.total ?? 0} listing(s)</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      )}

      <PropertyReviewDialog property={reviewTarget} onClose={() => setReviewTarget(null)} />
    </Panel>
  );
}
