'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, apiError } from '@/lib/api';
import { Panel } from '@/components/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime, statusLabel } from '@/lib/utils';
import type { Inquiry, ReportItem } from '@/lib/types';

interface ActivityLogRow {
  id: string;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: unknown;
  createdAt: string;
  admin?: { email: string; profile?: { fullName: string } | null } | null;
}

export function ReportsPanel() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [target, setTarget] = useState<ReportItem | null>(null);
  const [decision, setDecision] = useState<'REVIEWED' | 'DISMISSED' | 'ACTION_TAKEN'>('REVIEWED');
  const [remark, setRemark] = useState('');

  const reports = useQuery({
    queryKey: ['admin-reports', statusFilter],
    queryFn: async () => {
      const qs = statusFilter !== 'ALL' ? `?status=${statusFilter}` : '';
      return (await api.get(`/admin/reports${qs}`)).data.data as ReportItem[];
    },
  });

  const reviewMutation = useMutation({
    mutationFn: async () => {
      if (!target) return;
      return (await api.patch(`/admin/reports/${target.id}`, { status: decision, adminRemark: remark.trim() || undefined })).data;
    },
    onSuccess: () => {
      toast.success('Report review saved and reporter notified');
      setTarget(null);
      setRemark('');
      qc.invalidateQueries({ queryKey: ['admin-reports'] });
      qc.invalidateQueries({ queryKey: ['admin-stats'] });
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const rows = reports.data ?? [];

  return (
    <Panel
      title="Property reports & moderation"
      description="Review user complaints about listings and record moderation outcomes."
      action={
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44">
          <option value="ALL">All reports</option>
          <option value="PENDING">Pending</option>
          <option value="REVIEWED">Reviewed</option>
          <option value="DISMISSED">Dismissed</option>
          <option value="ACTION_TAKEN">Action taken</option>
        </Select>
      }
    >
      {reports.isLoading && <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>}
      {!reports.isLoading && rows.length === 0 && (
        <EmptyState title="No reports found" description="Reports submitted by users against listings will appear here." />
      )}

      <div className="space-y-4">
        {rows.map((r) => (
          <div key={r.id} className="rounded-md border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                {r.property ? (
                  <Link href={`/properties/${r.property.slug}`} target="_blank" className="font-semibold text-primary hover:underline">
                    {r.property.title}
                  </Link>
                ) : (
                  <span className="font-semibold">Property removed</span>
                )}
                <p className="mt-1 text-xs text-muted-foreground">
                  Reported by {r.reporter?.profile?.fullName ?? r.reporter?.email ?? 'Unknown user'} · {formatDateTime(r.createdAt)}
                </p>
              </div>
              <Badge variant={r.status === 'PENDING' ? 'warning' : r.status === 'ACTION_TAKEN' ? 'success' : 'secondary'}>{statusLabel(r.status)}</Badge>
            </div>
            <p className="mt-3 text-sm"><strong>Reason:</strong> {statusLabel(r.reason.replaceAll('_', ' '))}</p>
            {r.details && <p className="mt-1 text-sm text-muted-foreground">{r.details}</p>}
            {r.adminRemark && <p className="mt-2 rounded bg-secondary/50 px-3 py-2 text-xs text-muted-foreground"><strong>Admin remark:</strong> {r.adminRemark}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => { setTarget(r); setDecision('REVIEWED'); setRemark(''); }}>Review report</Button>
              {r.property && (
                <Button asChild size="sm" variant="ghost">
                  <Link href={`/properties/${r.property.slug}`} target="_blank">Inspect property</Link>
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      <Dialog open={!!target} onOpenChange={(open) => { if (!open) setTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resolve property report</DialogTitle>
            <DialogDescription>{target?.property?.title ?? 'Report'} — {target ? statusLabel(target.reason.replaceAll('_', ' ')) : ''}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="report-decision">Resolution status</Label>
              <Select id="report-decision" value={decision} onChange={(e) => setDecision(e.target.value as typeof decision)}>
                <option value="REVIEWED">Reviewed (checked, no removal needed)</option>
                <option value="DISMISSED">Dismiss (invalid report)</option>
                <option value="ACTION_TAKEN">Action taken (moderated listing/seller)</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="report-remark">Remark to reporter (optional)</Label>
              <Textarea id="report-remark" rows={3} value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="Explain the outcome of your review..." />
            </div>
            {decision === 'ACTION_TAKEN' && target?.property && (
              <p className="rounded-md bg-secondary/60 p-3 text-xs text-muted-foreground">
                Tip: to unpublish or reject the listing itself, open it and use Review in the Properties section or ask the seller to update it.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)}>Cancel</Button>
            <Button onClick={() => reviewMutation.mutate()} disabled={reviewMutation.isPending}>Save resolution</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}

export function AdminInquiriesPanel() {
  const [q, setQ] = useState('');
  const inquiries = useQuery({
    queryKey: ['admin-inquiries'],
    queryFn: async () => (await api.get('/admin/inquiries')).data.data as Inquiry[],
  });

  const rows = (inquiries.data ?? []).filter((i) => {
    if (!q.trim()) return true;
    const needle = q.toLowerCase();
    return (
      i.property?.title.toLowerCase().includes(needle) ||
      i.buyer?.email.toLowerCase().includes(needle) ||
      i.buyer?.profile?.fullName?.toLowerCase().includes(needle) ||
      i.seller?.email.toLowerCase().includes(needle) ||
      i.message.toLowerCase().includes(needle)
    );
  });

  return (
    <Panel
      title="Platform inquiries"
      description="Read-only oversight of buyer-to-seller inquiries across the platform."
      action={<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter inquiries..." className="h-9 rounded-md border px-3 text-sm" />}
    >
      {inquiries.isLoading && <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>}
      {!inquiries.isLoading && rows.length === 0 && <EmptyState title="No inquiries found" description="Inquiries will appear once buyers contact sellers." />}
      <div className="space-y-3">
        {rows.map((inq) => (
          <div key={inq.id} className="rounded-md border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link href={`/properties/${inq.property?.slug ?? inq.propertyId}`} target="_blank" className="font-medium text-primary hover:underline">
                {inq.property?.title ?? 'Property'}
              </Link>
              <div className="flex items-center gap-2">
                <Badge variant={inq.status === 'RESPONDED' ? 'success' : inq.status === 'CLOSED' ? 'secondary' : 'warning'}>{statusLabel(inq.status)}</Badge>
                <span className="text-xs text-muted-foreground">{formatDateTime(inq.createdAt)}</span>
              </div>
            </div>
            <p className="mt-2 text-sm">{inq.message}</p>
            <p className="mt-2 text-xs text-muted-foreground">
              Buyer: {inq.buyer?.profile?.fullName ?? inq.buyer?.email} ({inq.buyer?.email}) · Seller: {inq.seller?.profile?.fullName ?? inq.seller?.email} ({inq.seller?.email})
            </p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function ActivityLogsPanel() {
  const [page, setPage] = useState(1);
  const logs = useQuery({
    queryKey: ['admin-logs', page],
    queryFn: async () => {
      const res = await api.get(`/admin/activity-logs?page=${page}&limit=25`);
      return { items: res.data.data as ActivityLogRow[], meta: res.data.meta as { total: number; totalPages: number } | undefined };
    },
  });

  const rows = logs.data?.items ?? [];
  const totalPages = logs.data?.meta?.totalPages ?? 1;

  return (
    <Panel title="Admin activity logs" description="Immutable audit trail of administrative actions on Sridi.">
      {logs.isLoading ? (
        <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
      ) : rows.length === 0 ? (
        <EmptyState title="No activity logs" description="Admin actions such as approvals and suspensions are logged here." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2.5 pr-3">When</th>
                <th className="py-2.5 pr-3">Administrator</th>
                <th className="py-2.5 pr-3">Action</th>
                <th className="py-2.5 pr-3">Entity</th>
                <th className="py-2.5 pr-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((log) => (
                <tr key={log.id}>
                  <td className="py-3 pr-3 whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(log.createdAt)}</td>
                  <td className="py-3 pr-3">
                    <p className="font-medium">{log.admin?.profile?.fullName ?? 'Admin'}</p>
                    <p className="text-xs text-muted-foreground">{log.admin?.email}</p>
                  </td>
                  <td className="py-3 pr-3"><Badge variant="outline">{log.action}</Badge></td>
                  <td className="py-3 pr-3 text-xs">
                    <p>{log.entityType ?? '—'}</p>
                    {log.entityId && <p className="font-mono text-[10px] text-muted-foreground">{log.entityId.slice(-10)}</p>}
                  </td>
                  <td className="py-3 pr-3 max-w-xs truncate text-xs text-muted-foreground" title={log.metadata ? JSON.stringify(log.metadata) : ''}>
                    {log.metadata ? JSON.stringify(log.metadata) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-5 flex items-center justify-between text-sm text-muted-foreground">
        <span>Page {page} of {totalPages} · {logs.data?.meta?.total ?? 0} log entries</span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
          <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      </div>
    </Panel>
  );
}
