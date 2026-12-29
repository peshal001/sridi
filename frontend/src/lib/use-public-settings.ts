'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export interface PublicSettings {
  siteName: string;
  contactEmail: string;
  contactPhone: string;
  officeAddress: string;
  disclaimer: string;
  supportHours?: string;
  officeHours?: string;
  [key: string]: string | undefined;
}

export const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  siteName: 'Sridi Real Estate',
  contactEmail: 'info@sridi.example',
  contactPhone: '+977-9800000000',
  officeAddress: 'Lalitpur, Nepal',
  disclaimer:
    'Sridi is a property discovery platform. Administrative listing approval does not verify legal ownership or replace official government land registration and transfer procedures.',
};

export function usePublicSettings() {
  return useQuery<PublicSettings>({
    queryKey: ['public-settings'],
    queryFn: async () => {
      const res = await api.get('/settings/public');
      return { ...DEFAULT_PUBLIC_SETTINGS, ...(res.data?.data ?? {}) };
    },
    staleTime: 5 * 60_000,
    retry: 1,
  });
}
