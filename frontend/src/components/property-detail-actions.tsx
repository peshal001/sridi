'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Flag, GitCompareArrows, Heart, Send } from 'lucide-react';
import { toast } from 'sonner';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useCompare } from '@/lib/compare-context';
import type { Property } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';

const REPORT_REASONS = [
  { value: 'INCORRECT_PRICE', label: 'Incorrect price' },
  { value: 'MISLEADING_PHOTOS', label: 'Misleading photographs' },
  { value: 'DUPLICATE_PROPERTY', label: 'Duplicate listing' },
  { value: 'SUSPICIOUS_ADVERTISEMENT', label: 'Suspicious advertisement' },
  { value: 'INAPPROPRIATE_CONTENT', label: 'Inappropriate content' },
  { value: 'OTHER', label: 'Other' },
];

export function PropertyDetailActions({
  property,
  initialFavorite = false,
}: {
  property: Property;
  initialFavorite?: boolean;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useAuth();
  const { addToCompare, removeFromCompare, isCompared } = useCompare();
  const [favorite, setFavorite] = useState(initialFavorite);
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState('INCORRECT_PRICE');
  const [details, setDetails] = useState('');

  const isOwner = Boolean(user && user.id === property.seller.id);
  const loginPath = `/login?next=${encodeURIComponent(`/properties/${property.slug}`)}`;
  const compared = isCompared(property.id);

  const favoriteMutation = useMutation({
    mutationFn: () => api.post<{ message?: string; data: { isFavorite: boolean } }>(`/favorites/${property.id}`),
    onSuccess: (res) => {
      setFavorite(res.data.data.isFavorite);
      toast.success(res.data.message);
      void qc.invalidateQueries({ queryKey: ['favorites'] });
      void qc.invalidateQueries({ queryKey: ['buyer-stats'] });
      void qc.invalidateQueries({ queryKey: ['property', property.slug] });
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const reportMutation = useMutation({
    mutationFn: () => api.post('/reports', { propertyId: property.id, reason, details: details.trim() || undefined }),
    onSuccess: (res) => {
      toast.success(res.data.message ?? 'Thank you. Your report has been submitted for review.');
      setReportOpen(false);
      setDetails('');
      setReason('INCORRECT_PRICE');
      void qc.invalidateQueries({ queryKey: ['my-reports'] });
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const requireSignIn = (message: string) => {
    toast.error(message);
    router.push(loginPath);
  };

  const onFavorite = () => {
    if (!user) return requireSignIn('Sign in to save properties');
    favoriteMutation.mutate();
  };

  const onCompare = () => {
    if (compared) {
      removeFromCompare(property.id);
      toast.success('Removed from comparison');
    } else {
      addToCompare(property);
      toast.success('Added to comparison (maximum 3 properties)');
    }
  };

  const onReportClick = () => {
    if (!user) return requireSignIn('Sign in to report a listing');
    if (isOwner) {
      toast.error('You cannot report your own property');
      return;
    }
    setReportOpen(true);
  };

  return (
    <>
      <div className="flex flex-wrap gap-2.5">
        <Button variant={favorite ? 'gold' : 'outline'} onClick={onFavorite} disabled={favoriteMutation.isPending}>
          <Heart className={`h-4 w-4 ${favorite ? 'fill-current' : ''}`} />
          {favorite ? 'Saved' : 'Save property'}
        </Button>
        <Button variant={compared ? 'default' : 'outline'} onClick={onCompare}>
          <GitCompareArrows className="h-4 w-4" />
          {compared ? 'In comparison' : 'Compare'}
        </Button>
        {!isOwner && (
          <Button variant="ghost" onClick={onReportClick} className="text-muted-foreground hover:text-destructive">
            <Flag className="h-4 w-4" /> Report listing
          </Button>
        )}
      </div>

      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report this listing</DialogTitle>
            <DialogDescription>
              Help administrators review inaccurate or suspicious demonstration content. Reports are reviewed by
              Sridi administrators and are not a legal complaint process.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              reportMutation.mutate();
            }}
            className="space-y-4"
          >
            <div>
              <Label htmlFor="report-reason" className="mb-1.5 block">Reason</Label>
              <Select id="report-reason" value={reason} onChange={(e) => setReason(e.target.value)}>
                {REPORT_REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="report-details" className="mb-1.5 block">Additional details (optional)</Label>
              <Textarea
                id="report-details"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                maxLength={2000}
                placeholder="Describe the issue so our administrators can review it."
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setReportOpen(false)}>Cancel</Button>
              <Button type="submit" variant="destructive" disabled={reportMutation.isPending}>
                <Send className="h-4 w-4" /> {reportMutation.isPending ? 'Submitting…' : 'Submit report'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
