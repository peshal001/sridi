'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { toast } from 'sonner';
import { api, SOCKET_URL } from './api';
import { useAuth } from './auth-context';
import type { Conversation, Message, NotificationItem } from './types';

const SocketContext = createContext<Socket | null>(null);

/** Access the live Socket.IO client for joining conversation rooms / emitting room events. */
export function useSocket(): Socket | null {
  return useContext(SocketContext);
}

/**
 * Maintains a single authenticated Socket.IO connection for the signed-in user and keeps
 * React Query caches synchronized via personal user-room and conversation-room events.
 * Polling fallbacks (15-30s) remain in individual panels for resilience when offline.
 */
export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();
  const userId = user?.id;
  const userRole = user?.role;
  const roleRef = useRef(userRole);
  roleRef.current = userRole;
  const routerRef = useRef(router);
  routerRef.current = router;

  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    if (!userId) {
      setSocket(null);
      return;
    }

    const s: Socket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnectionDelayMax: 15_000,
    });
    setSocket(s);

    // Coalesce bursts of related events (message + conversation + inquiry + notification)
    // into a single React Query invalidation pass after a short quiet window.
    const pendingKeys = new Set<string>();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const scheduleInvalidation = (keys: string[]) => {
      for (const key of keys) pendingKeys.add(key);
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        for (const key of pendingKeys) {
          void queryClient.invalidateQueries({ queryKey: [key] });
        }
        pendingKeys.clear();
      }, 150);
    };

    const invalidateChatAndStats = () => {
      scheduleInvalidation([
        'conversations', 'messages', 'buyer-inquiries', 'seller-inquiries',
        'inquiries', 'buyer-stats', 'seller-stats',
      ]);
    };

    const onConversationUpdate = () => {
      scheduleInvalidation(['conversations', 'buyer-stats', 'seller-stats']);
    };

    const onMessageNew = (_msg: Partial<Message>) => {
      invalidateChatAndStats();
    };

    const onInquiryUpdate = (_inq: unknown) => {
      invalidateChatAndStats();
    };

    const onMessagesRead = (payload: { conversationId?: string; readerId?: string }) => {
      if (payload?.conversationId && payload?.readerId) {
        const { conversationId, readerId } = payload;
        queryClient.setQueryData<{ conversation: Conversation; messages: Message[] } | undefined>(
          ['messages', conversationId],
          (old) => {
            if (!old?.messages) return old;
            return {
              ...old,
              messages: old.messages.map((m) => (m.senderId !== readerId ? { ...m, isRead: true } : m)),
            };
          },
        );
      }
      scheduleInvalidation(['conversations', 'buyer-stats', 'seller-stats']);
    };

    const isViewingLinkedThread = (link?: string | null): boolean => {
      if (typeof window === 'undefined' || !link) return false;
      if (!window.location.pathname.endsWith('/messages')) return false;
      const match = link.match(/[?&]conversation=([^&]+)/);
      if (!match) return false;
      const current = new URLSearchParams(window.location.search).get('conversation');
      return Boolean(current) && current === decodeURIComponent(match[1]);
    };

    const onNotificationNew = (payload?: Partial<NotificationItem> & { type?: string }) => {
      scheduleInvalidation([
        'notifications', 'buyer-stats', 'seller-stats', 'admin-stats',
        'admin-reports', 'admin-pending', 'my-properties', 'my-reports',
      ]);

      if (!payload || !payload.type || payload.type === 'SYNC') return;
      const title = payload.title;
      const body = payload.body;
      const link = payload.link && payload.link.startsWith('/') ? payload.link : undefined;
      const options = link
        ? {
            description: body,
            action: {
              label: 'Open',
              onClick: () => routerRef.current.push(link),
            },
          }
        : { description: body };

      switch (payload.type) {
        case 'NEW_INQUIRY':
          toast.info(title || 'New buyer inquiry', options);
          break;
        case 'NEW_MESSAGE':
          // Do not spam a toast for the thread the user is actively reading right now.
          if (!isViewingLinkedThread(payload.link)) {
            toast.info(title || 'New message', options);
          }
          break;
        case 'REPORT_RECEIVED':
          if (roleRef.current === 'ADMIN') {
            toast.info(title || 'New property report', options);
          }
          break;
        case 'REPORT_RESOLVED':
          toast.success(title || 'Your report has been reviewed', options);
          break;
        case 'LISTING_APPROVED':
          toast.success(title || 'Your listing is live', options);
          break;
        case 'LISTING_REJECTED':
          toast.info(title || 'Listing needs changes', options);
          break;
        case 'SYSTEM':
          toast.info(title || 'Notification update', options);
          break;
        default:
          break;
      }
    };

    // If the 15-minute access cookie expired, refresh once and reconnect the socket.
    let lastRefreshAttempt = 0;
    let refreshing: Promise<unknown> | null = null;
    const onConnectError = (err: Error) => {
      if (err?.message !== 'Unauthorized') return;
      const now = Date.now();
      if (now - lastRefreshAttempt < 60_000) return;
      lastRefreshAttempt = now;
      if (!refreshing) {
        refreshing = api.post('/auth/refresh').finally(() => { refreshing = null; });
      }
      refreshing
        .then(() => { s.connect(); })
        .catch(() => { /* remain disconnected; REST polling fallbacks keep UI functional */ });
    };

    s.on('conversation:update', onConversationUpdate);
    s.on('message:new', onMessageNew);
    s.on('inquiry:update', onInquiryUpdate);
    s.on('messages:read', onMessagesRead);
    s.on('notification:new', onNotificationNew);
    s.on('connect_error', onConnectError);

    return () => {
      if (timer) clearTimeout(timer);
      pendingKeys.clear();
      s.off('conversation:update', onConversationUpdate);
      s.off('message:new', onMessageNew);
      s.off('inquiry:update', onInquiryUpdate);
      s.off('messages:read', onMessagesRead);
      s.off('notification:new', onNotificationNew);
      s.off('connect_error', onConnectError);
      s.disconnect();
      setSocket(null);
    };
  }, [userId, queryClient]);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
}
