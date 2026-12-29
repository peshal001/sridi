'use client';

import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell, CheckCircle2, Flag, Info, Mail, MessageSquare, XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, apiError } from '@/lib/api';
import { Panel } from '@/components/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateTime, statusLabel } from '@/lib/utils';
import type { NotificationItem } from '@/lib/types';

type NotificationData = { items: NotificationItem[]; unread: number };

function typeMeta(type: string): {
  icon: React.ComponentType<{ className?: string }>;
  badge: 'default' | 'gold' | 'secondary' | 'outline' | 'success' | 'warning' | 'destructive';
} {
  switch (type) {
    case 'NEW_INQUIRY':
      return { icon: MessageSquare, badge: 'warning' };
    case 'NEW_MESSAGE':
      return { icon: Mail, badge: 'default' };
    case 'REPORT_RECEIVED':
      return { icon: Flag, badge: 'destructive' };
    case 'REPORT_RESOLVED':
      return { icon: CheckCircle2, badge: 'success' };
    case 'LISTING_APPROVED':
      return { icon: CheckCircle2, badge: 'success' };
    case 'LISTING_REJECTED':
      return { icon: XCircle, badge: 'destructive' };
    default:
      return { icon: Info, badge: 'secondary' };
  }
}

export function NotificationsPanel() {
  const qc = useQueryClient();
  const router = useRouter();
  const notifications = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await api.get('/notifications')).data.data as NotificationData,
    refetchInterval: 25_000,
  });

  const invalidateCounts = () => {
    void qc.invalidateQueries({ queryKey: ['notifications'] });
    void qc.invalidateQueries({ queryKey: ['buyer-stats'] });
    void qc.invalidateQueries({ queryKey: ['seller-stats'] });
    void qc.invalidateQueries({ queryKey: ['admin-stats'] });
  };

  const applyOptimisticRead = (id?: string) => {
    qc.setQueryData<NotificationData>(['notifications'], (old) => {
      if (!old) return old;
      if (id) {
        let delta = 0;
        const items = old.items.map((n) => {
          if (n.id === id && !n.isRead) {
            delta = 1;
            return { ...n, isRead: true };
          }
          return n;
        });
        return { items, unread: Math.max(0, old.unread - delta) };
      }
      return { items: old.items.map((n) => ({ ...n, isRead: true })), unread: 0 };
    });
  };

  const markOne = useMutation({
    mutationFn: async (id: string) => {
      applyOptimisticRead(id);
      return (await api.patch(`/notifications/${id}/read`)).data;
    },
    onSettled: invalidateCounts,
    onError: (err) => toast.error(apiError(err)),
  });

  const markAll = useMutation({
    mutationFn: async () => {
      applyOptimisticRead();
      return (await api.patch('/notifications/read-all')).data;
    },
    onSuccess: () => toast.success('All notifications marked as read'),
    onSettled: invalidateCounts,
    onError: (err) => toast.error(apiError(err)),
  });

  const openNotification = (n: NotificationItem) => {
    if (!n.isRead) {
      applyOptimisticRead(n.id);
      api.patch(`/notifications/${n.id}/read`)
        .then(() => invalidateCounts())
        .catch(() => invalidateCounts());
    }
    if (n.link && n.link.startsWith('/')) {
      router.push(n.link);
    }
  };

  const items = notifications.data?.items ?? [];
  const unreadCount = notifications.data?.unread ?? items.filter((n) => !n.isRead).length;

  return (
    <Panel
      title="Notifications"
      description={unreadCount > 0 ? `You have ${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}.` : 'You are all caught up.'}
      action={unreadCount > 0 ? (
        <Button variant="outline" size="sm" onClick={() => markAll.mutate()} disabled={markAll.isPending}>Mark all read</Button>
      ) : undefined}
    >
      {notifications.isLoading && <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>}
      {!notifications.isLoading && items.length === 0 && <EmptyState title="No notifications" description="Updates about listings, inquiries, messages and reports will appear here." />}
      <div className="space-y-3">
        {items.map((n) => {
          const meta = typeMeta(n.type);
          const Icon = meta.icon ?? Bell;
          const canOpen = Boolean(n.link && n.link.startsWith('/'));
          return (
            <div key={n.id} className={`rounded-md border p-4 ${n.isRead ? 'bg-white' : 'border-primary/25 bg-secondary/40'}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-secondary text-primary">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-primary">{n.title}</p>
                      <Badge variant={meta.badge}>{statusLabel(n.type.replaceAll('_', ' '))}</Badge>
                      {!n.isRead && <span className="h-2 w-2 rounded-full bg-gold" aria-label="Unread" />}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{n.body}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(n.createdAt)}</p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  {canOpen && (
                    <Button size="sm" variant="default" onClick={() => openNotification(n)}>Open</Button>
                  )}
                  {!n.isRead && <Button size="sm" variant="outline" onClick={() => markOne.mutate(n.id)} disabled={markOne.isPending}>Mark read</Button>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
