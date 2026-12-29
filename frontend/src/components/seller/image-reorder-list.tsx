'use client';

import React from 'react';
import { ArrowDown, ArrowUp, Star } from 'lucide-react';
import { imageUrl } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

export interface ReorderableImage {
  id: string;
  url: string;
}

export function ImageReorderList({
  images,
  onMove,
  disabled = false,
}: {
  images: ReorderableImage[];
  onMove: (from: number, to: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
      {images.map((image, index) => (
        <div key={image.id} className="overflow-hidden rounded-md border bg-white">
          <div className="relative h-32 bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl(image.url)} alt={`Listing photograph ${index + 1}`} className="h-full w-full object-cover" />
            {index === 0 && (
              <Badge variant="gold" className="absolute left-2 top-2 gap-1">
                <Star className="h-3 w-3 fill-current" /> Primary
              </Badge>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 px-3 py-2">
            <span className="text-xs font-medium text-muted-foreground">Photo {index + 1}</span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => onMove(index, index - 1)}
                disabled={disabled || index === 0}
                aria-label={`Move photo ${index + 1} up`}
                className="rounded border p-1.5 text-primary hover:bg-secondary disabled:opacity-40"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onMove(index, index + 1)}
                disabled={disabled || index === images.length - 1}
                aria-label={`Move photo ${index + 1} down`}
                className="rounded border p-1.5 text-primary hover:bg-secondary disabled:opacity-40"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
