'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Property } from './types';

export const MAX_COMPARE = 3;

export interface AddCompareResult {
  added: boolean;
  reason?: 'exists' | 'limit';
}

interface CompareContextValue {
  compare: Property[];
  addToCompare: (property: Property) => AddCompareResult;
  removeFromCompare: (id: string) => void;
  clearCompare: () => void;
  isCompared: (id: string) => boolean;
}

const CompareContext = createContext<CompareContextValue | null>(null);
const KEY = 'sridi_compare';
const RECENT_KEY = 'sridi_recent';

function writeStorage(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable or full (e.g. private mode) - keep state in memory only.
  }
}

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const [compare, setCompare] = useState<Property[]>([]);
  const compareRef = useRef<Property[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter((p) => p && typeof p.id === 'string').slice(0, MAX_COMPARE);
          compareRef.current = valid;
          setCompare(valid);
        }
      }
    } catch {
      // ignore malformed stored data
    }
  }, []);

  const persist = useCallback((items: Property[]) => {
    compareRef.current = items;
    setCompare(items);
    writeStorage(KEY, items);
  }, []);

  const addToCompare = useCallback((property: Property): AddCompareResult => {
    const current = compareRef.current;
    if (current.some((p) => p.id === property.id)) return { added: false, reason: 'exists' };
    if (current.length >= MAX_COMPARE) return { added: false, reason: 'limit' };
    persist([...current, property]);
    return { added: true };
  }, [persist]);

  const removeFromCompare = useCallback((id: string) => {
    persist(compareRef.current.filter((p) => p.id !== id));
  }, [persist]);

  const clearCompare = useCallback(() => persist([]), [persist]);

  const isCompared = useCallback((id: string) => compare.some((p) => p.id === id), [compare]);

  const value = useMemo(
    () => ({ compare, addToCompare, removeFromCompare, clearCompare, isCompared }),
    [compare, addToCompare, removeFromCompare, clearCompare, isCompared],
  );

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error('useCompare must be used within CompareProvider');
  return ctx;
}

export function recordRecentlyViewed(property: Property) {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const items: Property[] = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(items)) return;
    const next = [property, ...items.filter((p) => p && p.id !== property.id)].slice(0, 8);
    writeStorage(RECENT_KEY, next);
  } catch {
    // ignore storage errors
  }
}

export function getRecentlyViewed(): Property[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((p) => p && typeof p.id === 'string') : [];
  } catch {
    return [];
  }
}
