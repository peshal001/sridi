'use client';

import Link from 'next/link';
import { GitCompareArrows, ShieldAlert } from 'lucide-react';
import { MAX_COMPARE, useCompare } from '@/lib/compare-context';
import { CompareTable } from '@/components/compare-table';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';

export default function ComparePage() {
  const { compare, removeFromCompare, clearCompare } = useCompare();

  return (
    <div className="container py-8 sm:py-12">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-ink">Side-by-side comparison</p>
          <h1 className="mt-1 text-2xl font-bold text-primary sm:text-3xl">Compare Properties</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Compare up to {MAX_COMPARE} properties at a time on price, area, rate per square foot, location and amenities.
          </p>
        </div>
        {compare.length > 0 && (
          <Button variant="outline" onClick={clearCompare}>Clear all ({compare.length})</Button>
        )}
      </div>

      {compare.length === 0 ? (
        <EmptyState
          icon={GitCompareArrows}
          title="No properties added to compare"
          description="Use the Compare button on any property card or listing page to add up to three properties and compare them side by side."
          action={<Button asChild><Link href="/properties">Browse properties</Link></Button>}
        />
      ) : (
        <CompareTable properties={compare} onRemove={removeFromCompare} />
      )}

      <div className="mt-6 flex items-start gap-2.5 rounded-lg border bg-secondary/40 p-4 text-xs leading-relaxed text-muted-foreground">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>
          Always verify land ownership, cadastral records (lalpurja), tax clearance and physical boundaries with official land registration offices before making payment. Administrative approval on Sridi does not verify legal ownership.
        </p>
      </div>
    </div>
  );
}
