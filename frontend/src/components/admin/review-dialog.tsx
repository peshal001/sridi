'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, apiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { Property } from '@/lib/types';

export function PropertyReviewDialog({
  property,
  onClose,
  onReviewed,
}: {
  property: Property | null;
  onClose: () => void;
  onReviewed?: () => void;
}) {
  const qc = useQueryClient();
  const [decision, setDecision] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [remarks, setRemarks] = useState('');

  useEffect(() => {
    setDecision('APPROVED');
    setRemarks('');
  }, [property?.id]);

  const review = useMutation({
    mutationFn: async () => {
      if (!property) return;
      if (decision === 'REJECTED' && remarks.trim().length < 3) {
        throw new Error('Please enter a clear rejection remark so the seller knows what to fix.');
      }
      return (await api.patch(`/admin/properties/${property.id}/review`, {
        status: decision,
        remarks: remarks.trim() || undefined,
      })).data;
    },
    onSuccess: () => {
      toast.success(decision === 'APPROVED' ? 'Property approved and published' : 'Property rejected with feedback');
      qc.invalidateQueries({ queryKey: ['admin-properties'] });
      qc.invalidateQueries({ queryKey: ['admin-pending'] });
      qc.invalidateQueries({ queryKey: ['admin-stats'] });
      onReviewed?.();
      onClose();
    },
    onError: (err) => toast.error(apiError(err) !== err.message ? apiError(err) : (err as Error).message),
  });

  return (
    <Dialog open={!!property} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Review listing</DialogTitle>
          <DialogDescription>{property?.title} — {property?.municipality}, {property?.district}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="review-decision">Decision</Label>
            <Select id="review-decision" value={decision} onChange={(e) => setDecision(e.target.value as 'APPROVED' | 'REJECTED')}>
              <option value="APPROVED">Approve &amp; publish listing</option>
              <option value="REJECTED">Reject listing (send back to seller)</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="review-remarks">
              Remarks {decision === 'REJECTED' ? '(required for rejection)' : '(optional note to seller)'}
            </Label>
            <Textarea
              id="review-remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder={decision === 'REJECTED' ? 'Explain what is missing or inaccurate...' : 'Looks good, listing approved.'}
              rows={4}
            />
          </div>
          <p className="rounded-md bg-secondary/50 p-3 text-xs text-muted-foreground">
            Reminder: approving a listing publishes it on Sridi. Administrative approval does not verify legal land ownership or government registration.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={review.isPending}>Cancel</Button>
          <Button variant={decision === 'REJECTED' ? 'destructive' : 'default'} onClick={() => review.mutate()} disabled={review.isPending}>
            {review.isPending ? 'Saving...' : decision === 'APPROVED' ? 'Approve property' : 'Reject property'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
