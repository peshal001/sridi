'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Building2 } from 'lucide-react';
import { createPropertyParams, PropertyFilterBar, PropertyResults } from '@/components/property-filter-bar';
import { Skeleton } from '@/components/ui/skeleton';

function CatalogueContent() {
  const searchParams = useSearchParams();
  const params = createPropertyParams(searchParams, { limit: 12 });

  return (
    <div className="container py-10">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Demonstration catalogue</p>
        <h1 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">All properties</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Browse approved, reserved and sold demonstration listings from across Nepal. Adjust the filters below to
          narrow results; every listing is subject to the ownership disclaimer on its detail page.
        </p>
        <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted-foreground">
          <Link href="/houses" className="font-medium text-primary hover:underline">Houses only →</Link>
          <Link href="/lands" className="font-medium text-primary hover:underline">Land only →</Link>
          <Link href="/search" className="font-medium text-primary hover:underline">Advanced search →</Link>
        </div>
      </div>
      <div className="space-y-8">
        <PropertyFilterBar />
        <PropertyResults params={params} />
      </div>
    </div>
  );
}

export default function PropertiesPage() {
  return (
    <Suspense fallback={<div className="container space-y-6 py-10"><Skeleton className="h-20 w-full" /><Skeleton className="h-64 w-full" /></div>}>
      <CatalogueContent />
    </Suspense>
  );
}
