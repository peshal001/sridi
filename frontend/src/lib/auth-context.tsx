'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { api, apiError } from './api';
import type { AuthUser, Role } from './types';
import { toast } from 'sonner';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (data: { email: string; password: string; fullName: string; role: 'BUYER' | 'SELLER'; phone?: string }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  requireRole: (...roles: Role[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const queryClient = useQueryClient();

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get<{ data: { user: AuthUser } }>('/auth/me');
      setUser(res.data.data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    const onUnauthorized = () => setUser(null);
    window.addEventListener('sridi:unauthorized', onUnauthorized);
    return () => window.removeEventListener('sridi:unauthorized', onUnauthorized);
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.post<{ data: { user: AuthUser } }>('/auth/login', { email, password });
    queryClient.clear();
    setUser(res.data.data.user);
    toast.success('Welcome back to Sridi');
    return res.data.data.user;
  }, [queryClient]);

  const register = useCallback(async (data: { email: string; password: string; fullName: string; role: 'BUYER' | 'SELLER'; phone?: string }) => {
    const res = await api.post<{ data: { user: AuthUser } }>('/auth/register', data);
    queryClient.clear();
    setUser(res.data.data.user);
    toast.success('Account created successfully');
    return res.data.data.user;
  }, [queryClient]);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore network errors during logout
    }
    queryClient.clear();
    setUser(null);
    toast.success('Signed out');
    router.push('/');
  }, [queryClient, router]);

  const requireRole = useCallback(
    (...roles: Role[]) => Boolean(user && roles.includes(user.role)),
    [user],
  );

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refreshUser, requireRole }),
    [user, loading, login, register, logout, refreshUser, requireRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function useRequireAuth(roles?: Role[]) {
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const rolesKey = roles?.join(',') ?? '';
  const rolesRef = useRef(roles);
  rolesRef.current = roles;

  useEffect(() => {
    if (auth.loading) return;
    if (!auth.user) {
      toast.error('Please sign in to continue');
      const search = typeof window !== 'undefined' ? window.location.search : '';
      router.replace(`/login?next=${encodeURIComponent(`${pathname}${search}`)}`);
    } else if (rolesRef.current && !rolesRef.current.includes(auth.user.role)) {
      toast.error('You do not have access to that area');
      router.replace('/dashboard/' + auth.user.role.toLowerCase());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.loading, auth.user?.id, auth.user?.role, pathname, rolesKey, router]);

  return auth;
}

export { apiError };
