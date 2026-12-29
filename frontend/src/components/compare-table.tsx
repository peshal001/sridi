'use client';

import Link from 'next/link';
import { MapPin, Trash2, X } from 'lucide-react';
import type { Property } from '@/lib/types';
import { areaLabel, formatArea, formatCompactNPR, formatDate, formatNPR, imageUrl, statusLabel } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const statusBadgeVariant = (status: string): 'success' | 'warning' | 'secondary' => {
  if (status === 'APPROVED') return 'success';
  if (status === 'RESERVED') return 'warning';
  return 'secondary';
};

export function CompareTable({
  properties,
  onRemove,
}: {
  properties: Property[];
  onRemove?: (id: string) => void;
}) {
  const first = properties[0];
  const isLandOnly = properties.every((p) => p.category?.type === 'LAND');

  const rows: Array<{ label: string; render: (p: Property) => React.ReactNode }> = [
    {
      label: 'Price',
      render: (p) => (
        <div>
          <p className="font-semibold text-primary">{formatNPR(p.priceNpr)}</p>
          <p className="text-xs text-muted-foreground">{formatCompactNPR(p.priceNpr)}{p.negotiable ? ' · Negotiable' : ''}</p>
        </div>
      ),
    },
    {
      label: 'Listed area',
      render: (p) => (
        <div>
          <p className="font-medium">{formatArea(p.areaValue, p.areaUnit)}</p>
          <p className="text-xs text-muted-foreground">{Math.round(Number(p.areaSqft)).toLocaleString('en-NP')} sq. ft.</p>
        </div>
      ),
    },
    {
      label: 'Rate per sq. ft.',
      render: (p) => {
        const sqft = Number(p.areaSqft);
        return sqft > 0 ? formatNPR(Math.round(p.priceNpr / sqft)) : '—';
      },
    },
    {
      label: 'Status',
      render: (p) => <Badge variant={statusBadgeVariant(p.status)}>{statusLabel(p.status)}</Badge>,
    },
    {
      label: 'Location',
      render: (p) => (
        <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          <span>
            {p.address}{p.wardNumber ? `, Ward ${p.wardNumber}` : ''}, {p.municipality}, {p.district}, {p.province}
          </span>
        </p>
      ),
    },
    { label: 'Category', render: (p) => p.category?.name ?? '—' },
    ...(!isLandOnly
      ? [
          { label: 'Bedrooms', render: (p: Property) => (p.houseDetail?.bedrooms != null ? `${p.houseDetail.bedrooms} bed` : '—') },
          { label: 'Bathrooms', render: (p: Property) => (p.houseDetail?.bathrooms != null ? `${p.houseDetail.bathrooms} bath` : '—') },
          { label: 'Parking spaces', render: (p: Property) => String(p.houseDetail?.parkingSpaces ?? '—') },
          { label: 'Furnishing', render: (p: Property) => (p.houseDetail?.furnishingStatus ? statusLabel(p.houseDetail.furnishingStatus.replace(/_/g, ' ')) : '—') },
        ]
      : []),
    ...(isLandOnly
      ? [{ label: 'Road type', render: (p: Property) => (p.landDetail?.roadType ? statusLabel(p.landDetail.roadType) : '—') }]
      : []),
    {
      label: 'Road access',
      render: (p) => (p.roadAccess ? `Yes${p.roadWidth ? ` (${p.roadWidth} ft)` : ''}` : 'No direct road'),
    },
    {
      label: 'Amenities',
      render: (p) =>
        p.amenities?.length ? (
          <div className="flex flex-wrap gap-1">
            {p.amenities.slice(0, 5).map((a) => (
              <span key={a.id} className="rounded bg-secondary px-1.5 py-0.5 text-[11px] text-secondary-foreground">{a.name}</span>
            ))}
            {p.amenities.length > 5 && <span className="text-xs text-muted-foreground">+{p.amenities.length - 5} more</span>}
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    { label: 'Published', render: (p) => formatDate(p.publishedAt ?? p.createdAt) },
  ];

  void areaLabel;
  void first;

  return (
    <div className="min-w-0">
      <p className="mb-2 text-xs text-muted-foreground lg:hidden">Swipe horizontally to compare all columns →</p>
      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="w-full min-w-[560px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b bg-secondary/40">
              <th className="w-36 min-w-[132px] p-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:w-44 sm:p-4">Feature</th>
              {properties.map((property) => (
                <th key={property.id} className="min-w-[200px] p-3 align-top sm:min-w-[240px] sm:p-4">
                  <div className="space-y-2.5">
                    <Link href={`/properties/${property.slug}`} className="block overflow-hidden rounded-md bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={imageUrl(property.images?.[0]?.url)} alt={property.title} className="aspect-[4/3] w-full object-cover" />
                    </Link>
                    <Link href={`/properties/${property.slug}`} className="block break-words font-semibold leading-snug text-primary hover:underline">
                      {property.title}
                    </Link>
                    {onRemove && (
                      <button
                        type="button"
                        onClick={() => onRemove(property.id)}
                        className="inline-flex min-h-10 items-center gap-1 text-xs font-medium text-muted-foreground hover:text-destructive"
                      >
                        <X className="h-3.5 w-3.5" /> Remove
                      </button>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row) => (
              <tr key={row.label} className="align-top odd:bg-white even:bg-secondary/20">
                <th scope="row" className="p-3 text-xs font-semibold text-foreground sm:p-4 sm:text-sm">{row.label}</th>
                {properties.map((property) => (
                  <td key={property.id} className="p-3 text-xs sm:p-4 sm:text-sm">{row.render(property)}</td>
                ))}
              </tr>
            ))}
            <tr className="bg-white">
              <th scope="row" className="p-3 text-xs font-semibold text-muted-foreground sm:p-4">Actions</th>
              {properties.map((property) => (
                <td key={property.id} className="p-3 sm:p-4">
                  <div className="flex flex-col gap-2">
                    <Button asChild size="sm" className="w-full">
                      <Link href={`/properties/${property.slug}`}>View details</Link>
                    </Button>
                    {onRemove && (
                      <Button variant="outline" size="sm" className="w-full text-destructive hover:text-destructive" onClick={() => onRemove(property.id)}>
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </Button>
                    )}
                  </div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
