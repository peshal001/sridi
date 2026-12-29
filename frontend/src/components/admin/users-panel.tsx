'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, ShieldBan, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { api, apiError } from '@/lib/api';
import { Panel } from '@/components/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime, statusLabel } from '@/lib/utils';
import type { AuthUser, UserProfile } from '@/lib/types';

type AdminUserRow = AuthUser & {
  isActive: boolean;
  isSuspended: boolean;
  suspensionReason?: string | null;
  profile?: UserProfile | null;
  _count?: { properties: number; buyerInquiries: number };
};

export function UsersPanel() {
  const qc = useQueryClient();
  const [role, setRole] = useState('ALL');
  const [q, setQ] = useState('');
  const [qInput, setQInput] = useState('');
  const [page, setPage] = useState(1);
  const [suspendTarget, setSuspendTarget] = useState<AdminUserRow | null>(null);
  const [reason, setReason] = useState('');

  const users = useQuery({
    queryKey: ['admin-users', role, q, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '15' });
      if (role !== 'ALL') params.set('role', role);
      if (q) params.set('q', q);
      const res = await api.get(`/admin/users?${params.toString()}`);
      return { items: res.data.data as AdminUserRow[], meta: res.data.meta as { total: number; totalPages: number } | undefined };
    },
  });

  const suspendMutation = useMutation({
    mutationFn: async ({ id, isSuspended, reasonText }: { id: string; isSuspended: boolean; reasonText?: string }) =>
      (await api.patch(`/admin/users/${id}/status`, { isSuspended, reason: reasonText })).data,
    onSuccess: (_data, vars) => {
      toast.success(vars.isSuspended ? 'User suspended' : 'User reactivated');
      setSuspendTarget(null);
      setReason('');
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      qc.invalidateQueries({ queryKey: ['admin-stats'] });
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const rows = users.data?.items ?? [];
  const totalPages = users.data?.meta?.totalPages ?? 1;

  return (
    <Panel title="User management" description="Search registered buyers and sellers, review accounts and manage suspensions.">
      <form
        className="mb-5 flex flex-wrap items-end gap-3"
        onSubmit={(e) => { e.preventDefault(); setPage(1); setQ(qInput.trim()); }}
      >
        <div className="w-full max-w-xs space-y-1.5">
          <Label htmlFor="user-search">Search name or email</Label>
          <Input id="user-search" value={qInput} onChange={(e) => setQInput(e.target.value)} placeholder="e.g. Sita or @example" />
        </div>
        <div className="w-40 space-y-1.5">
          <Label htmlFor="user-role">Role</Label>
          <Select id="user-role" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
            <option value="ALL">All roles</option>
            <option value="BUYER">Buyers</option>
            <option value="SELLER">Sellers</option>
            <option value="ADMIN">Admins</option>
          </Select>
        </div>
        <Button type="submit" variant="outline"><Search className="h-4 w-4" /> Search</Button>
        {q && <Button type="button" variant="ghost" onClick={() => { setQ(''); setQInput(''); setPage(1); }}>Clear</Button>}
      </form>

      {users.isLoading ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2.5 pr-3">User</th>
                <th className="py-2.5 pr-3">Role</th>
                <th className="py-2.5 pr-3">Activity</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 pr-3">Joined / Last login</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 pr-3">
                    <p className="font-medium text-primary">{u.profile?.fullName ?? u.fullName ?? '—'}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                    {u.profile?.phone && <p className="text-xs text-muted-foreground">{u.profile.phone}</p>}
                  </td>
                  <td className="py-3 pr-3"><Badge variant={u.role === 'ADMIN' ? 'gold' : u.role === 'SELLER' ? 'default' : 'secondary'}>{u.role}</Badge></td>
                  <td className="py-3 pr-3 text-xs text-muted-foreground">
                    {u.role === 'SELLER' ? `${u._count?.properties ?? 0} listings` : `${u._count?.buyerInquiries ?? 0} inquiries`}
                  </td>
                  <td className="py-3 pr-3">
                    {u.isSuspended ? (
                      <div>
                        <Badge variant="destructive">Suspended</Badge>
                        {u.suspensionReason && <p className="mt-1 max-w-[200px] text-xs text-muted-foreground">{u.suspensionReason}</p>}
                      </div>
                    ) : u.isActive ? <Badge variant="success">Active</Badge> : <Badge variant="secondary">Inactive</Badge>}
                  </td>
                  <td className="py-3 pr-3 text-xs text-muted-foreground">
                    <p>{formatDateTime(u.createdAt)}</p>
                    <p>Last login: {formatDateTime(u.lastLoginAt)}</p>
                  </td>
                  <td className="py-3 text-right">
                    {u.role !== 'ADMIN' && (
                      u.isSuspended ? (
                        <Button size="sm" variant="outline" onClick={() => suspendMutation.mutate({ id: u.id, isSuspended: false })} disabled={suspendMutation.isPending}>
                          <ShieldCheck className="h-3.5 w-3.5" /> Reactivate
                        </Button>
                      ) : (
                        <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => { setSuspendTarget(u); setReason(''); }}>
                          <ShieldBan className="h-3.5 w-3.5" /> Suspend
                        </Button>
                      )
                    )}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={6} className="py-10 text-center text-muted-foreground">No users match {statusLabel(role.toLowerCase())} filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-5 flex items-center justify-between text-sm text-muted-foreground">
        <span>Page {page} of {totalPages} · {users.data?.meta?.total ?? 0} user(s)</span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
          <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      </div>

      <Dialog open={!!suspendTarget} onOpenChange={(open) => { if (!open) setSuspendTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Suspend user account</DialogTitle>
            <DialogDescription>
              Suspending {suspendTarget?.profile?.fullName ?? suspendTarget?.email} revokes their active sessions immediately.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="suspend-reason">Suspension reason (recorded for audit)</Label>
            <Textarea id="suspend-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Repeatedly posting misleading property advertisements" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSuspendTarget(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={suspendMutation.isPending}
              onClick={() => suspendTarget && suspendMutation.mutate({ id: suspendTarget.id, isSuspended: true, reasonText: reason.trim() || undefined })}
            >
              Suspend account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
