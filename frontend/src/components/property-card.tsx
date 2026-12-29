'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BedDouble, Heart, MapPin, Maximize2, Star } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import type { Property } from '@/lib/types';
import { formatArea, formatCompactNPR, imageUrl, statusLabel } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

export function PropertyCard({ property, isFavorite: initialFavorite = false }: { property: Property; isFavorite?: boolean }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [favorite, setFavorite] = useState(initialFavorite);

  const favoriteMutation = useMutation({
    mutationFn: () => api.post(`/favorites/${property.id}`),
    onSuccess: (res) => {
      setFavorite(Boolean(res.data.data.isFavorite));
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
      toast.success(res.data.message);
    },
    onError: (err) => toast.error(apiError(err)),
  });

  return (
    <article className="group overflow-hidden rounded-lg border bg-white transition-shadow hover:shadow-lg">
      <div className="relative h-52 overflow-hidden bg-muted">
        <Link href={`/properties/${property.slug}`}>
          <Image
            src={imageUrl(property.images[0]?.url)}
            alt={property.images[0]?.altText ?? property.title}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>
        <div className="absolute left-3 top-3 flex gap-2">
          {property.isFeatured && (
            <Badge variant="gold" className="gap-1"><Star className="h-3 w-3 fill-current" /> Featured</Badge>
          )}
          {property.status !== 'APPROVED' && <Badge variant="secondary">{statusLabel(property.status)}</Badge>}
        </div>
        <button
          type="button"
          onClick={() => (user ? favoriteMutation.mutate() : toast.error('Sign in to save properties'))}
          aria-label={favorite ? 'Remove from favourites' : 'Save property'}
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-foreground shadow-sm hover:text-destructive"
        >
          <Heart className={`h-4 w-4 ${favorite ? 'fill-red-500 text-red-500' : ''}`} />
        </button>
      </div>
      <div className="p-5">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="outline" className="text-primary">{property.category.name}</Badge>
          <span className="text-xs text-muted-foreground">{property.negotiable ? 'Negotiable' : 'Fixed price'}</span>
        </div>
        <Link href={`/properties/${property.slug}`} className="mt-3 block line-clamp-2 min-h-[44px] text-base font-semibold hover:text-primary">
          {property.title}
        </Link>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin className="h-4 w-4 shrink-0 text-gold" />
          <span className="truncate">{property.municipality}, {property.district}</span>
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-4 border-t pt-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><Maximize2 className="h-3.5 w-3.5" />{formatArea(property.areaValue, property.areaUnit)}</span>
          {property.houseDetail?.bedrooms != null && (
            <span className="flex items-center gap-1.5"><BedDouble className="h-3.5 w-3.5" />{property.houseDetail.bedrooms} Beds</span>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <p className="text-lg font-bold text-primary">{formatCompactNPR(property.priceNpr)}</p>
          <Link href={`/properties/${property.slug}`} className="text-sm font-medium text-gold hover:underline">View details →</Link>
        </div>
      </div>
    </article>
  );
}
