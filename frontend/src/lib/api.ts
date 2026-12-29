import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type { ApiResponse } from './types';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// Socket.IO connects to the server origin (without the /api/v1 REST prefix)
export const SOCKET_URL = API_URL.replace(/\/api\/v1\/?$/, '');

let refreshing: Promise<unknown> | null = null;

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiResponse<unknown>>) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !original.url?.includes('/auth/refresh') &&
      !original.url?.includes('/auth/login') &&
      !original.url?.includes('/auth/logout')
    ) {
      original._retry = true;
      try {
        if (!refreshing) {
          refreshing = api.post('/auth/refresh').finally(() => { refreshing = null; });
        }
        await refreshing;
        return api(original);
      } catch {
        if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('sridi:unauthorized'));
      }
    }
    return Promise.reject(error);
  },
);

export function apiError(error: unknown): string {
  if (axios.isAxiosError<ApiResponse<unknown>>(error)) {
    const data = error.response?.data;
    if (data?.message === 'Validation failed' && Array.isArray(data.errors) && data.errors.length > 0) {
      return data.errors[0].message || data.message;
    }
    return data?.message ?? error.message ?? 'Something went wrong';
  }
  return error instanceof Error ? error.message : 'Something went wrong';
}

export function apiFieldErrors(error: unknown): Record<string, string> {
  const err = error as AxiosError<ApiResponse<unknown>>;
  const errors = err?.response?.data?.errors;
  const result: Record<string, string> = {};
  if (Array.isArray(errors)) {
    for (const e of errors as { field: string; message: string }[]) {
      if (e && typeof e.field === 'string') result[e.field] = e.message;
    }
  }
  return result;
}
