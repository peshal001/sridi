import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { AreaUnit, Role } from './types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const UPLOAD_URL = process.env.NEXT_PUBLIC_UPLOAD_URL ?? 'http://localhost:8000/uploads';

export function imageUrl(url?: string | null): string {
  if (!url) return '/images/property-1.jpg';
  if (url.startsWith('http')) return url;
  if (url.startsWith('/uploads/')) return `${UPLOAD_URL}${url.slice('/uploads'.length)}`;
  return url;
}

export function formatNPR(amount: number | string | null | undefined): string {
  const value = Number(amount ?? 0);
  if (!Number.isFinite(value)) return 'NPR 0';
  return `NPR ${new Intl.NumberFormat('en-NP', { maximumFractionDigits: 0 }).format(value)}`;
}

export function formatCompactNPR(amount: number): string {
  if (amount >= 10_000_000) return `NPR ${(amount / 10_000_000).toFixed(2)} Crore`;
  if (amount >= 100_000) return `NPR ${(amount / 100_000).toFixed(1)} Lakh`;
  return formatNPR(amount);
}

const AREA_LABELS: Record<AreaUnit, string> = {
  AANA: 'Aana', PAISA: 'Paisa', DAAM: 'Daam', ROPANI: 'Ropani',
  BIGHA: 'Bigha', KATTHA: 'Kattha', DHUR: 'Dhur', SQFT: 'sq. ft.', SQM: 'sq. m.',
};

export function areaLabel(unit: AreaUnit): string {
  return AREA_LABELS[unit] ?? unit;
}

export function formatArea(value: number | string, unit: AreaUnit): string {
  const n = Number(value);
  return `${Number.isInteger(n) ? n : n.toFixed(2)} ${areaLabel(unit)}`;
}

export function formatDate(date?: string | null): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(date));
}

export function formatDateTime(date?: string | null): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(date));
}

export function statusLabel(status: string): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

export { NEPAL_PROVINCES, NEPAL_DISTRICTS } from './nepal-locations';

/**
 * Nepalese unit conversion to square feet (mirrors backend/src/utils/units.ts)
 */
export const SQFT_PER_UNIT: Record<AreaUnit, number> = {
  AANA: 342.25, PAISA: 85.5625, DAAM: 21.390625, ROPANI: 5476,
  BIGHA: 65340, KATTHA: 3267, DHUR: 163.35, SQFT: 1, SQM: 10.7639104167,
};

export function toSquareFeet(value: number, unit: AreaUnit): number {
  return Number((value * SQFT_PER_UNIT[unit]).toFixed(4));
}

export function fromSquareFeet(sqft: number, unit: AreaUnit): number {
  return Number((sqft / SQFT_PER_UNIT[unit]).toFixed(4));
}

export function dashboardPathForRole(role?: Role | string): string {
  if (role === 'ADMIN') return '/dashboard/admin';
  if (role === 'SELLER') return '/dashboard/seller';
  return '/dashboard/buyer';
}

export function formatMessageTime(date?: string | null): string {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d);
}
