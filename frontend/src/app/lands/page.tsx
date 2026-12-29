'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { LandPlot } from 'lucide-react';
import { createPropertyParams, PropertyFilterBar, PropertyResults } from '@/components/property-filter-bar';
import { Skeleton } from '@/components/ui/skeleton';

function LandsContent() {
  const searchParams = useSearchParams();
  const params = createPropertyParams(searchParams, { lockedType: 'LAND', limit: 12 });

  return (
    <div className="container py-10">
      <div className="mb-8 flex flex-col gap-4 border-b pb-7 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-gold">
            <LandPlot className="h-4 w-4" /> Demonstration catalogue
          </div>
          <h1 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">Land & plots</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Search residential, commercial and agricultural plots with area in local units and square feet,
            road access and road-type details. All listings are demonstration data.
          </p>
        </div>
        <Link href="/properties" className="text-sm font-medium text-primary hover:underline">Browse all property types →</Link>
      </div>
      <div className="space-y-8">
        <PropertyFilterBar lockedType="LAND" />
        <PropertyResults
          params={params}
          lockedType="LAND"
          emptyTitle="No land plots match these filters"
          emptyDescription="Try widening your area range, changing the district or clearing some filters."
        />
      </div>
    </div>
  );
}

export default function LandsPage() {
  return (
    <Suspense fallback={<div className="container space-y-6 py-10"><Skeleton className="h-20 w-full" /><Skeleton className="h-64 w-full" /></div>}>
      <LandsContent />
    </Suspense>
  );
}
