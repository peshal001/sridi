'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Panel } from '@/components/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateTime, statusLabel } from '@/lib/utils';
import type { ReportItem } from '@/lib/types';

export function MyReportsPanel() {
  const reports = useQuery({
    queryKey: ['my-reports'],
    queryFn: async () => (await api.get('/reports/mine')).data.data as ReportItem[],
    refetchInterval: 30_000,
  });

  return (
    <Panel
      title="My reports"
      description="Listing reports you have submitted and administrator outcomes."
      action={<Button asChild size="sm" variant="outline"><Link href="/properties">Browse listings</Link></Button>}
    >
      {reports.isLoading && <div className="space-y-3">{Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>}
      {!reports.isLoading && (reports.data?.length ?? 0) === 0 && (
        <EmptyState title="No reports submitted" description="Use Report listing on a property page to flag inaccurate or suspicious content." />
      )}
      <div className="space-y-3">
        {reports.data?.map((r) => (
          <div key={r.id} className="rounded-md border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {r.property?.slug ? (
                <Link href={`/properties/${r.property.slug}`} className="font-medium text-primary hover:underline">
                  {r.property.title}
                </Link>
              ) : (
                <p className="font-medium">{r.property?.title ?? 'Listing removed'}</p>
              )}
              <Badge variant={r.status === 'PENDING' ? 'warning' : r.status === 'ACTION_TAKEN' ? 'success' : 'secondary'}>
                {statusLabel(r.status.replaceAll('_', ' '))}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Reason: {statusLabel(r.reason.replaceAll('_', ' '))} · Submitted {formatDateTime(r.createdAt)}
            </p>
            {r.details && <p className="mt-1 text-sm">{r.details}</p>}
            {r.adminRemark ? (
              <p className="mt-2 rounded bg-secondary/60 px-3 py-2 text-sm text-foreground">
                <strong>Administrator response:</strong> {r.adminRemark}
              </p>
            ) : r.status === 'PENDING' ? (
              <p className="mt-1 text-xs text-muted-foreground">An administrator will review your report and notify you of the outcome.</p>
            ) : null}
          </div>
        ))}
      </div>
    </Panel>
  );
}
