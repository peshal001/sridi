'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { SlidersHorizontal } from 'lucide-react';
import { createPropertyParams, PropertyFilterBar, PropertyResults } from '@/components/property-filter-bar';
import { Skeleton } from '@/components/ui/skeleton';

function AdvancedSearchContent() {
  const searchParams = useSearchParams();
  const params = createPropertyParams(searchParams, { limit: 12 });

  return (
    <div className="container py-10">
      <div className="mb-8">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-gold">
          <SlidersHorizontal className="h-4 w-4" /> Detailed criteria
        </div>
        <h1 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">Advanced search</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Combine keyword, province and cascading district, municipality, category, price, area in Nepali or metric units,
          bedrooms, bathrooms, land use, road type, amenities and listing date to find the right demonstration listing. Filters are stored in the URL so you can
          bookmark or share your search.
        </p>
      </div>
      <div className="space-y-8">
        <PropertyFilterBar defaultExpanded />
        <PropertyResults
          params={params}
          emptyTitle="No properties match all criteria"
          emptyDescription="Remove one or more detailed criteria to see more demonstration listings."
        />
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="container space-y-6 py-10"><Skeleton className="h-20 w-full" /><Skeleton className="h-80 w-full" /></div>}>
      <AdvancedSearchContent />
    </Suspense>
  );
}
