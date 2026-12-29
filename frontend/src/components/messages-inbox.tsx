'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, Check, CheckCheck, Lock, Mail, MessageSquare, Phone, RotateCcw, Send,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useSocket } from '@/lib/realtime';
import { Panel } from '@/components/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatCompactNPR, formatMessageTime, statusLabel } from '@/lib/utils';
import type { Conversation, InquiryStatus, Message } from '@/lib/types';

type MessagePageData = { conversation: Conversation; messages: Message[] };

function statusBadgeVariant(status: InquiryStatus): 'warning' | 'success' | 'secondary' {
  if (status === 'RESPONDED') return 'success';
  if (status === 'CLOSED') return 'secondary';
  return 'warning';
}

export function MessagesInbox() {
  const { user } = useAuth();
  const socket = useSocket();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const qc = useQueryClient();
  const urlConversationId = search.get('conversation');
  const [activeId, setActiveId] = useState<string | null>(urlConversationId);
  const [draft, setDraft] = useState('');
  const autoSelectedRef = useRef(false);
  const lastMarkedRef = useRef('');
  const scrollRef = useRef<HTMLDivElement>(null);

  // Two-way sync with ?conversation= (notification deep links, back/forward, direct URL edits)
  useEffect(() => {
    setActiveId(urlConversationId);
  }, [urlConversationId]);

  const selectConversation = useCallback((id: string | null) => {
    setActiveId(id);
    const params = new URLSearchParams(search.toString());
    if (id) params.set('conversation', id);
    else params.delete('conversation');
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [pathname, router, search]);

  const conversations = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => (await api.get('/conversations')).data.data as Conversation[],
    refetchInterval: 15_000,
  });

  // Auto-open the latest thread once on desktop only (mobile shows the list first).
  useEffect(() => {
    if (autoSelectedRef.current || !conversations.data?.length) return;
    autoSelectedRef.current = true;
    if (!urlConversationId && typeof window !== 'undefined' && window.innerWidth >= 1024) {
      selectConversation(conversations.data[0].id);
    }
  }, [conversations.data, urlConversationId, selectConversation]);

  const messages = useQuery({
    queryKey: ['messages', activeId],
    queryFn: async () => (await api.get(`/conversations/${activeId}/messages`)).data.data as MessagePageData,
    enabled: Boolean(activeId),
    refetchInterval: 15_000,
  });

  // Join/leave the Socket.IO conversation room for the open thread, and re-join on reconnect.
  useEffect(() => {
    if (!socket || !activeId) return;
    const join = () => socket.emit('conversation:join', activeId);
    join();
    socket.on('connect', join);
    return () => {
      socket.off('connect', join);
      socket.emit('conversation:leave', activeId);
    };
  }, [socket, activeId]);

  // Mark incoming unread messages as read only when there are unread incoming messages
  // (signature guard prevents effect loops caused by cache updates / refetches).
  const unreadSignature = useMemo(() => {
    if (!activeId || !user?.id) return '';
    const unread = (messages.data?.messages ?? []).filter((m) => m.senderId !== user.id && !m.isRead);
    if (!unread.length) return '';
    return `${activeId}:${unread.length}:${unread[unread.length - 1].id}`;
  }, [activeId, messages.data?.messages, user?.id]);

  useEffect(() => {
    if (!activeId || !unreadSignature || !user?.id) return;
    if (lastMarkedRef.current === unreadSignature) return;
    lastMarkedRef.current = unreadSignature;
    const readerId = user.id;

    api.post(`/conversations/${activeId}/read`)
      .then(() => {
        qc.setQueryData<MessagePageData>(['messages', activeId], (old) => {
          if (!old) return old;
          return {
            ...old,
            messages: old.messages.map((m) => (m.senderId !== readerId ? { ...m, isRead: true } : m)),
          };
        });
        void qc.invalidateQueries({ queryKey: ['conversations'] });
        void qc.invalidateQueries({ queryKey: ['buyer-inquiries'] });
        void qc.invalidateQueries({ queryKey: ['seller-inquiries'] });
        void qc.invalidateQueries({ queryKey: ['buyer-stats'] });
        void qc.invalidateQueries({ queryKey: ['seller-stats'] });
      })
      .catch(() => {
        lastMarkedRef.current = '';
      });
  }, [activeId, unreadSignature, user?.id, qc]);

  const sendMessage = useMutation({
    mutationFn: async () => {
      if (!activeId || !draft.trim()) throw new Error('Write a message first');
      return (await api.post(`/conversations/${activeId}/messages`, { body: draft.trim() })).data as { data?: Message };
    },
    onSuccess: (res) => {
      const created = res?.data;
      setDraft('');
      if (created?.id && activeId) {
        qc.setQueryData<MessagePageData>(['messages', activeId], (old) => {
          if (!old || old.messages.some((m) => m.id === created.id)) return old;
          return { ...old, messages: [...old.messages, created] };
        });
      }
      void qc.invalidateQueries({ queryKey: ['messages', activeId] });
      void qc.invalidateQueries({ queryKey: ['conversations'] });
      void qc.invalidateQueries({ queryKey: ['buyer-inquiries'] });
      void qc.invalidateQueries({ queryKey: ['seller-inquiries'] });
      void qc.invalidateQueries({ queryKey: ['buyer-stats'] });
      void qc.invalidateQueries({ queryKey: ['seller-stats'] });
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const updateStatus = useMutation({
    mutationFn: async (status: InquiryStatus) => {
      const inquiryId = activeConversation?.inquiry?.id ?? activeConversation?.inquiryId;
      if (!inquiryId) throw new Error('Inquiry reference missing');
      return (await api.patch(`/inquiries/${inquiryId}/status`, { status })).data;
    },
    onSuccess: (_res, status) => {
      toast.success(status === 'CLOSED' ? 'Conversation closed' : status === 'OPEN' ? 'Conversation reopened / marked open' : 'Inquiry marked as responded');
      void qc.invalidateQueries({ queryKey: ['conversations'] });
      void qc.invalidateQueries({ queryKey: ['messages', activeId] });
      void qc.invalidateQueries({ queryKey: ['buyer-inquiries'] });
      void qc.invalidateQueries({ queryKey: ['seller-inquiries'] });
      void qc.invalidateQueries({ queryKey: ['inquiries'] });
      void qc.invalidateQueries({ queryKey: ['buyer-stats'] });
      void qc.invalidateQueries({ queryKey: ['seller-stats'] });
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const listConversation = conversations.data?.find((c) => c.id === activeId);
  const detailConversation = messages.data?.conversation;
  const activeConversation: Conversation | undefined = detailConversation
    ? { ...listConversation, ...detailConversation, unreadCount: listConversation?.unreadCount ?? detailConversation.unreadCount ?? 0 }
    : listConversation;

  const inquiryStatus: InquiryStatus =
    activeConversation?.inquiry?.status ?? activeConversation?.inquiryStatus ?? 'OPEN';
  const inquiryId = activeConversation?.inquiry?.id ?? activeConversation?.inquiryId ?? null;
  const isClosed = inquiryStatus === 'CLOSED';

  // Auto-scroll to the latest message when switching threads or receiving new messages.
  const messageCount = messages.data?.messages?.length ?? 0;
  const lastMessageId = messages.data?.messages?.[messageCount - 1]?.id;
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [activeId, messageCount, lastMessageId]);

  const counterpartyLabel = (c: Conversation) => {
    if (!user) return '';
    if (user.id === c.buyer.id) return `Seller: ${c.seller.profile?.fullName ?? c.seller.email}`;
    if (user.id === c.seller.id) return `Buyer: ${c.buyer.profile?.fullName ?? c.buyer.email}`;
    return `${c.buyer.profile?.fullName ?? c.buyer.email} (Buyer) · ${c.seller.profile?.fullName ?? c.seller.email} (Seller)`;
  };

  const isBuyerViewer = Boolean(activeConversation && user && (user.id === activeConversation.buyer.id || user.id === activeConversation.buyerId));
  const counterparty = activeConversation ? (isBuyerViewer ? activeConversation.seller : activeConversation.buyer) : undefined;
  const isParticipant = Boolean(activeConversation && user && (user.id === activeConversation.buyer.id || user.id === activeConversation.seller.id || activeConversation.buyerId === user.id || activeConversation.sellerId === user.id));

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
      <div className={cn(activeId ? 'hidden lg:block' : 'block')}>
        <Panel title="Conversations" description="Property-based buyer–seller threads">
          <div className="max-h-[560px] space-y-2 overflow-y-auto pr-1">
            {conversations.isLoading && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
            {!conversations.isLoading && (conversations.data?.length ?? 0) === 0 && (
              <p className="text-sm text-muted-foreground">
                No conversations yet. {user?.role === 'BUYER' ? 'Send an inquiry from any property page to start one.' : 'Buyer inquiries on your listings will appear here.'}
              </p>
            )}
            {conversations.data?.map((c) => {
              const status = c.inquiry?.status ?? c.inquiryStatus ?? 'OPEN';
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => selectConversation(c.id)}
                  className={`w-full rounded-md border p-3 text-left transition-colors hover:bg-secondary ${activeId === c.id ? 'border-primary bg-secondary' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium text-primary">{c.property.title}</p>
                    {(c.unreadCount ?? 0) > 0 ? (
                      <Badge variant="gold" className="shrink-0">{c.unreadCount} new</Badge>
                    ) : (
                      <Badge variant={statusBadgeVariant(status)} className="shrink-0 text-[10px]">{statusLabel(status)}</Badge>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">{counterpartyLabel(c)}</p>
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <p className="truncate">{c.lastMessage?.body ?? 'No messages yet'}</p>
                    {c.lastMessageAt && <span className="shrink-0 text-[10px]">{formatMessageTime(c.lastMessageAt)}</span>}
                  </div>
                </button>
              );
            })}
          </div>
        </Panel>
      </div>

      <div className={cn(!activeId ? 'hidden lg:block' : 'block')}>
        <Panel
          title={activeConversation?.property?.title ?? 'Conversation'}
          description={activeConversation ? counterpartyLabel(activeConversation) : 'Select a conversation to view messages'}
          action={activeConversation ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={statusBadgeVariant(inquiryStatus)}>{statusLabel(inquiryStatus)}</Badge>
              {activeConversation.property?.slug && (
                <Button asChild size="sm" variant="outline">
                  <Link href={`/properties/${activeConversation.property.slug}`}>View property</Link>
                </Button>
              )}
              {inquiryId && !isClosed && (
                <Button size="sm" variant="outline" onClick={() => updateStatus.mutate('CLOSED')} disabled={updateStatus.isPending}>
                  <Lock className="h-3.5 w-3.5" /> Close
                </Button>
              )}
              {inquiryId && isClosed && (
                <Button size="sm" onClick={() => updateStatus.mutate('OPEN')} disabled={updateStatus.isPending}>
                  <RotateCcw className="h-3.5 w-3.5" /> Reopen
                </Button>
              )}
            </div>
          ) : undefined}
        >
          {!activeId ? (
            <EmptyState title="Select a conversation" description="Choose a conversation from the list to view and reply to messages." />
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => selectConversation(null)}>
                  <ArrowLeft className="h-4 w-4" /> All conversations
                </Button>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  {activeConversation?.property?.priceNpr != null && (
                    <span className="font-medium text-primary">{formatCompactNPR(Number(activeConversation.property.priceNpr))}</span>
                  )}
                  {isParticipant && counterparty?.profile?.phone && (
                    <a href={`tel:${counterparty.profile.phone}`} className="inline-flex items-center gap-1 text-primary hover:underline">
                      <Phone className="h-3.5 w-3.5" /> {counterparty.profile.phone}
                    </a>
                  )}
                  {isParticipant && counterparty?.email && (
                    <a href={`mailto:${counterparty.email}`} className="inline-flex items-center gap-1 text-primary hover:underline">
                      <Mail className="h-3.5 w-3.5" /> {counterparty.email}
                    </a>
                  )}
                </div>
              </div>

              <div ref={scrollRef} className="max-h-[420px] min-h-[280px] space-y-3 overflow-y-auto rounded-md bg-secondary/30 p-4">
                {messages.isLoading && <p className="text-sm text-muted-foreground">Loading messages...</p>}
                {messages.isError && (
                  <div className="space-y-2 text-sm text-destructive">
                    <p>{apiError(messages.error)}</p>
                    <Button size="sm" variant="outline" onClick={() => messages.refetch()}>Retry</Button>
                  </div>
                )}
                {!messages.isLoading && !messages.isError && messageCount === 0 && (
                  <div className="flex flex-col items-center justify-center py-10 text-center text-sm text-muted-foreground">
                    <MessageSquare className="mb-2 h-6 w-6 text-muted-foreground/60" />
                    No messages in this thread yet.
                  </div>
                )}
                {messages.data?.messages?.map((m) => {
                  const mine = m.senderId === user?.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${mine ? 'bg-primary text-primary-foreground' : 'border bg-white'}`}>
                        {!mine && <p className="mb-0.5 text-xs font-semibold text-primary">{m.sender?.profile?.fullName ?? m.sender?.email ?? 'User'}</p>}
                        <p className="whitespace-pre-wrap break-words">{m.body}</p>
                        <div className={`mt-1 flex items-center justify-end gap-1.5 text-[10px] ${mine ? 'text-primary-foreground/75' : 'text-muted-foreground'}`}>
                          <span>{formatMessageTime(m.createdAt)}</span>
                          {mine && (
                            <span className="inline-flex items-center gap-0.5" title={m.isRead ? 'Read by recipient' : 'Sent'}>
                              {m.isRead ? <CheckCheck className="h-3 w-3" /> : <Check className="h-3 w-3" />}
                              {m.isRead ? 'Read' : 'Sent'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {isClosed ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                  <p>This conversation is closed. Reopen it to continue chatting with {isBuyerViewer ? 'the seller' : 'the buyer'}.</p>
                  {inquiryId && (
                    <Button size="sm" onClick={() => updateStatus.mutate('OPEN')} disabled={updateStatus.isPending}>
                      <RotateCcw className="h-4 w-4" /> Reopen conversation
                    </Button>
                  )}
                </div>
              ) : (
                <form
                  className="flex gap-2"
                  onSubmit={(e) => { e.preventDefault(); if (draft.trim() && activeId) sendMessage.mutate(); }}
                >
                  <Input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Type a message..."
                    maxLength={3000}
                    disabled={sendMessage.isPending}
                  />
                  <Button type="submit" disabled={sendMessage.isPending || !draft.trim()}>
                    <Send className="h-4 w-4" /> {sendMessage.isPending ? 'Sending…' : 'Send'}
                  </Button>
                </form>
              )}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
