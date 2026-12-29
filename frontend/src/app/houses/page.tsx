'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Home } from 'lucide-react';
import { createPropertyParams, PropertyFilterBar, PropertyResults } from '@/components/property-filter-bar';
import { Skeleton } from '@/components/ui/skeleton';

function HousesContent() {
  const searchParams = useSearchParams();
  const params = createPropertyParams(searchParams, { lockedType: 'HOUSE', limit: 12 });

  return (
    <div className="container py-10">
      <div className="mb-8 flex flex-col gap-4 border-b pb-7 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-gold">
            <Home className="h-4 w-4" /> Demonstration catalogue
          </div>
          <h1 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">Houses for sale</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Explore houses across Nepal with bedrooms, bathrooms, parking, furnishing and road-access details.
            All listings shown are demonstration data for the Sridi academic project.
          </p>
        </div>
        <Link href="/properties" className="text-sm font-medium text-primary hover:underline">Browse all property types →</Link>
      </div>
      <div className="space-y-8">
        <PropertyFilterBar lockedType="HOUSE" />
        <PropertyResults
          params={params}
          lockedType="HOUSE"
          emptyTitle="No houses match these filters"
          emptyDescription="Try increasing your budget, widening the location, or clearing some filters."
        />
      </div>
    </div>
  );
}

export default function HousesPage() {
  return (
    <Suspense fallback={<div className="container space-y-6 py-10"><Skeleton className="h-20 w-full" /><Skeleton className="h-64 w-full" /></div>}>
      <HousesContent />
    </Suspense>
  );
}
