'use client';

import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/lib/auth-context';
import { CompareProvider } from '@/lib/compare-context';
import { RealtimeProvider } from '@/lib/realtime';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 60_000, refetchOnWindowFocus: false, retry: 1 },
        },
      }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RealtimeProvider>
          <CompareProvider>
            {children}
            <Toaster position="top-right" richColors closeButton />
          </CompareProvider>
        </RealtimeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
