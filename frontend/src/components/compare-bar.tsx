'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, ChevronUp, GitCompareArrows, X } from 'lucide-react';
import { useCompare } from '@/lib/compare-context';
import { cn, imageUrl } from '@/lib/utils';

export function CompareBar() {
  const pathname = usePathname();
  const { compare, removeFromCompare, clearCompare } = useCompare();
  const [minimized, setMinimized] = useState(false);
  const [dismissedForCount, setDismissedForCount] = useState(0);

  // Dashboards already expose Compare in their sidebar; avoid covering dashboard action bars.
  if (pathname?.startsWith('/dashboard') || pathname === '/compare') return null;
  if (compare.length === 0 || dismissedForCount === compare.length) return null;

  if (minimized) {
    return (
      <div className="fixed bottom-3 right-3 z-40 max-w-[calc(100vw-1.5rem)]">
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-lg ring-2 ring-gold/50 transition hover:bg-primary/95"
        >
          <GitCompareArrows className="h-4 w-4 text-gold-soft" />
          Compare ({compare.length})
          <ChevronUp className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:px-6 sm:pb-4" role="region" aria-label="Property comparison bar">
      <div className="mx-auto flex max-w-4xl flex-col gap-3 rounded-xl border border-primary/20 bg-white/98 p-3 shadow-2xl backdrop-blur sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 text-sm font-semibold text-primary">
            <GitCompareArrows className="h-4 w-4 shrink-0 text-gold-ink" />
            <span className="truncate">Compare properties ({compare.length}/3)</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={clearCompare}
              className="min-h-10 rounded-md px-2.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={() => setMinimized(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary"
              aria-label="Minimize compare bar"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDismissedForCount(compare.length)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary"
              aria-label="Dismiss compare bar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
            {compare.map((property) => (
              <div key={property.id} className="flex w-44 shrink-0 items-center gap-2 rounded-lg border bg-secondary/40 p-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl(property.images?.[0]?.url)}
                  alt=""
                  className="h-11 w-11 shrink-0 rounded object-cover"
                />
                <p className="min-w-0 flex-1 truncate text-xs font-medium" title={property.title}>{property.title}</p>
                <button
                  type="button"
                  onClick={() => removeFromCompare(property.id)}
                  className={cn('inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-white hover:text-destructive')}
                  aria-label={`Remove ${property.title} from comparison`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
          <Link
            href="/compare"
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 sm:h-10"
          >
            Compare now ({compare.length})
          </Link>
        </div>
      </div>
    </div>
  );
}
