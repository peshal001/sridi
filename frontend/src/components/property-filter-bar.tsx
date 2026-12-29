'use client';

import React, { useEffect, useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, RotateCcw, Search, SlidersHorizontal, X,
} from 'lucide-react';
import { api, apiError } from '@/lib/api';
import type { Amenity, ApiResponse, AreaUnit, Category, Property } from '@/lib/types';
import { areaLabel, cn, formatCompactNPR, fromSquareFeet, NEPAL_PROVINCES, toSquareFeet } from '@/lib/utils';
import {
  canonicalDistrict, canonicalProvince, districtOptionsFor, NEPAL_DISTRICTS, provinceOfDistrict,
} from '@/lib/nepal-locations';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/empty-state';
import { PropertyCard } from '@/components/property-card';
import { PropertyCardSkeleton } from '@/components/ui/skeleton';

export { NEPAL_DISTRICTS };

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'popular', label: 'Most viewed' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'area_desc', label: 'Area: large to small' },
  { value: 'area_asc', label: 'Area: small to large' },
];

const TYPE_OPTIONS = [
  { value: 'HOUSE', label: 'House' },
  { value: 'LAND', label: 'Land' },
  { value: 'APARTMENT', label: 'Apartment' },
  { value: 'COMMERCIAL', label: 'Commercial' },
];

const FURNISHING_OPTIONS = [
  { value: 'UNFURNISHED', label: 'Unfurnished' },
  { value: 'SEMI_FURNISHED', label: 'Semi-furnished' },
  { value: 'FURNISHED', label: 'Furnished' },
];

const LAND_USE_OPTIONS = [
  { value: 'RESIDENTIAL', label: 'Residential' },
  { value: 'COMMERCIAL', label: 'Commercial' },
  { value: 'AGRICULTURAL', label: 'Agricultural' },
  { value: 'MIXED_USE', label: 'Mixed use' },
  { value: 'INDUSTRIAL', label: 'Industrial' },
];

const ROAD_TYPE_OPTIONS = [
  { value: 'BLACKTOP', label: 'Blacktop' },
  { value: 'GRAVEL', label: 'Gravel' },
  { value: 'EARTH', label: 'Earth / mud' },
  { value: 'CONCRETE', label: 'Concrete' },
];

const STATUS_OPTIONS = [
  { value: 'APPROVED', label: 'Available (Approved)' },
  { value: 'RESERVED', label: 'Reserved' },
  { value: 'SOLD', label: 'Sold' },
];

const AREA_UNITS: AreaUnit[] = ['AANA', 'ROPANI', 'PAISA', 'DAAM', 'KATTHA', 'BIGHA', 'DHUR', 'SQFT', 'SQM'];

/** Built-in category slugs mapped to their property type (used for instant lock-safe URLs). */
const BUILTIN_CATEGORY_TYPE: Record<string, string> = {
  house: 'HOUSE',
  land: 'LAND',
  apartment: 'APARTMENT',
  commercial: 'COMMERCIAL',
};

const PROPERTY_QUERY_KEYS = [
  'q', 'category', 'type', 'province', 'district', 'municipality',
  'minPrice', 'maxPrice', 'minArea', 'maxArea', 'bedrooms', 'bathrooms',
  'roadAccess', 'parking', 'furnishing', 'listedAfter', 'sort',
  'featured', 'status', 'landUse', 'roadType', 'amenities',
  'page', 'limit',
] as const;

type CoreQueryKey = Exclude<(typeof PROPERTY_QUERY_KEYS)[number], 'page' | 'limit'>;

const CORE_QUERY_KEYS: CoreQueryKey[] = PROPERTY_QUERY_KEYS.filter(
  (k): k is CoreQueryKey => k !== 'page' && k !== 'limit',
);

export type LockedPropertyType = 'HOUSE' | 'LAND';

interface ParamsLike {
  get(name: string): string | null;
}

function cleanNumberParam(raw: string | null): string {
  if (!raw || !raw.trim()) return '';
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return '';
  return String(n);
}

/** Extracts and normalizes filter parameters shared by the filter bar and the results list. */
function coreParamsFromSource(source: ParamsLike, lockedType?: LockedPropertyType): URLSearchParams {
  const raw: Partial<Record<CoreQueryKey, string>> = {};
  for (const key of CORE_QUERY_KEYS) {
    const value = source.get(key);
    if (value !== null && value.trim() !== '') raw[key] = value.trim();
  }

  const result = new URLSearchParams();

  const province = canonicalProvince(raw.province);
  let district = raw.district ? canonicalDistrict(raw.district, province) : '';
  let resolvedProvince = province;
  if (district) {
    const owningProvince = provinceOfDistrict(district);
    if (resolvedProvince && owningProvince !== resolvedProvince) {
      district = '';
    } else if (!resolvedProvince && owningProvince) {
      resolvedProvince = owningProvince;
    }
  } else if (raw.district && !district) {
    // Unknown district string: pass through only when it does not contradict province.
    district = raw.district;
  }

  const effectiveType = (lockedType ?? raw.type?.toUpperCase() ?? '').toUpperCase();

  if (raw.q) result.set('q', raw.q);
  if (resolvedProvince) result.set('province', resolvedProvince);
  if (district) result.set('district', district);
  if (raw.municipality) result.set('municipality', raw.municipality);

  let category = raw.category ?? '';
  if (category) {
    const builtInType = BUILTIN_CATEGORY_TYPE[category.toLowerCase()];
    if (effectiveType && builtInType && builtInType !== effectiveType) category = '';
  }
  if (category) result.set('category', category);

  if (effectiveType) result.set('type', effectiveType);

  const minPrice = cleanNumberParam(raw.minPrice ?? null);
  const maxPrice = cleanNumberParam(raw.maxPrice ?? null);
  const minArea = cleanNumberParam(raw.minArea ?? null);
  const maxArea = cleanNumberParam(raw.maxArea ?? null);
  if (minPrice) result.set('minPrice', minPrice);
  if (maxPrice) result.set('maxPrice', maxPrice);
  if (minArea) result.set('minArea', minArea);
  if (maxArea) result.set('maxArea', maxArea);

  if (effectiveType !== 'LAND') {
    if (raw.bedrooms) result.set('bedrooms', raw.bedrooms);
    if (raw.bathrooms) result.set('bathrooms', raw.bathrooms);
    if (raw.furnishing) result.set('furnishing', raw.furnishing);
  }
  if (!effectiveType || effectiveType === 'LAND') {
    if (raw.landUse) result.set('landUse', raw.landUse.toUpperCase());
    if (raw.roadType) result.set('roadType', raw.roadType.toUpperCase());
  }

  if (raw.roadAccess === 'true' || raw.roadAccess === 'false') result.set('roadAccess', raw.roadAccess);
  if (raw.parking === 'true' || raw.parking === 'false') result.set('parking', raw.parking);
  if (raw.listedAfter) result.set('listedAfter', raw.listedAfter);
  if (raw.featured === 'true') result.set('featured', 'true');
  if (raw.status) result.set('status', raw.status.toUpperCase());

  if (raw.amenities) {
    const slugs = Array.from(new Set(raw.amenities.split(',').map((s) => s.trim()).filter(Boolean)));
    if (slugs.length) result.set('amenities', slugs.join(','));
  }

  if (raw.sort && raw.sort !== 'newest') result.set('sort', raw.sort);

  return result;
}

/** Builds a clean query string containing only parameters accepted by GET /properties. */
export function createPropertyParams(
  source: ParamsLike,
  options?: { lockedType?: LockedPropertyType; page?: number; limit?: number },
): URLSearchParams {
  const result = coreParamsFromSource(source, options?.lockedType);
  if (options?.page !== undefined) {
    if (Number.isInteger(options.page) && options.page >= 1) result.set('page', String(options.page));
  } else {
    const rawPage = Number(source.get('page'));
    if (Number.isInteger(rawPage) && rawPage >= 1) result.set('page', String(rawPage));
  }
  if (options?.limit !== undefined) {
    result.set('limit', String(options.limit));
  } else {
    const rawLimit = Number(source.get('limit'));
    if (Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 48) result.set('limit', String(rawLimit));
  }
  return result;
}

interface FormState {
  q: string;
  province: string;
  district: string;
  municipality: string;
  category: string;
  type: string;
  minPrice: string;
  maxPrice: string;
  minArea: string;
  maxArea: string;
  areaUnit: AreaUnit;
  bedrooms: string;
  bathrooms: string;
  sort: string;
  roadAccess: string;
  parking: string;
  furnishing: string;
  listedAfter: string;
  status: string;
  landUse: string;
  roadType: string;
  amenities: string;
  featured: string;
}

const EMPTY_FORM: FormState = {
  q: '', province: '', district: '', municipality: '', category: '', type: '',
  minPrice: '', maxPrice: '', minArea: '', maxArea: '', areaUnit: 'SQFT',
  bedrooms: '', bathrooms: '', sort: 'newest',
  roadAccess: '', parking: '', furnishing: '', listedAfter: '',
  status: '', landUse: '', roadType: '', amenities: '', featured: '',
};

function formFromParams(params: ParamsLike, lockedType?: LockedPropertyType, keepAreaUnit?: AreaUnit): FormState {
  const clean = coreParamsFromSource(params, lockedType);
  const areaUnit = keepAreaUnit ?? 'SQFT';
  const convertFromSqft = (raw: string | null): string => {
    if (!raw) return '';
    if (areaUnit === 'SQFT') return raw;
    return String(fromSquareFeet(Number(raw), areaUnit));
  };
  return {
    q: clean.get('q') ?? '',
    province: clean.get('province') ?? '',
    district: clean.get('district') ?? '',
    municipality: clean.get('municipality') ?? '',
    category: clean.get('category') ?? '',
    type: clean.get('type') ?? '',
    minPrice: clean.get('minPrice') ?? '',
    maxPrice: clean.get('maxPrice') ?? '',
    minArea: convertFromSqft(clean.get('minArea')),
    maxArea: convertFromSqft(clean.get('maxArea')),
    areaUnit,
    bedrooms: clean.get('bedrooms') ?? '',
    bathrooms: clean.get('bathrooms') ?? '',
    sort: clean.get('sort') ?? 'newest',
    roadAccess: clean.get('roadAccess') ?? '',
    parking: clean.get('parking') ?? '',
    furnishing: clean.get('furnishing') ?? '',
    listedAfter: clean.get('listedAfter') ?? '',
    status: clean.get('status') ?? '',
    landUse: clean.get('landUse') ?? '',
    roadType: clean.get('roadType') ?? '',
    amenities: clean.get('amenities') ?? '',
    featured: clean.get('featured') === 'true' ? 'true' : '',
  };
}

function paramsFromForm(form: FormState, lockedType?: LockedPropertyType): URLSearchParams {
  const params = new URLSearchParams();
  const put = (key: string, value: string) => {
    if (value.trim()) params.set(key, value.trim());
  };
  put('q', form.q);
  if (form.province) put('province', form.province);
  if (form.district) put('district', form.district);
  put('municipality', form.municipality);
  put('category', form.category);
  const effectiveType = lockedType ?? form.type;
  if (effectiveType) params.set('type', effectiveType);

  put('minPrice', form.minPrice);
  put('maxPrice', form.maxPrice);
  if (form.minArea) {
    params.set('minArea', String(toSquareFeet(Number(form.minArea), form.areaUnit)));
  }
  if (form.maxArea) {
    params.set('maxArea', String(toSquareFeet(Number(form.maxArea), form.areaUnit)));
  }

  if (effectiveType !== 'LAND') {
    put('bedrooms', form.bedrooms);
    put('bathrooms', form.bathrooms);
    put('furnishing', form.furnishing);
  }
  if (!effectiveType || effectiveType === 'LAND') {
    put('landUse', form.landUse);
    put('roadType', form.roadType);
  }
  put('roadAccess', form.roadAccess);
  put('parking', form.parking);
  put('listedAfter', form.listedAfter);
  put('status', form.status);
  if (form.featured === 'true') params.set('featured', 'true');
  if (form.amenities) {
    const slugs = Array.from(new Set(form.amenities.split(',').map((s) => s.trim()).filter(Boolean)));
    if (slugs.length) params.set('amenities', slugs.join(','));
  }
  if (form.sort && form.sort !== 'newest') params.set('sort', form.sort);

  // Return in canonical key order so comparisons and URLs are stable.
  return coreParamsFromSource(params, lockedType);
}

function sortedString(params: URLSearchParams): string {
  return Array.from(params.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join('&');
}

function validateRanges(form: FormState): { price?: string; area?: string } {
  const errors: { price?: string; area?: string } = {};
  const isValidNum = (s: string) => s.trim() === '' || (Number.isFinite(Number(s)) && Number(s) >= 0);

  if (!isValidNum(form.minPrice) || !isValidNum(form.maxPrice)) {
    errors.price = 'Price values must be valid numbers greater than or equal to 0.';
  } else if (form.minPrice !== '' && form.maxPrice !== '' && Number(form.minPrice) > Number(form.maxPrice)) {
    errors.price = 'Maximum price must be greater than or equal to minimum price.';
  }

  if (!isValidNum(form.minArea) || !isValidNum(form.maxArea)) {
    errors.area = 'Area values must be valid numbers greater than or equal to 0.';
  } else if (form.minArea !== '' && form.maxArea !== '') {
    const minSqft = toSquareFeet(Number(form.minArea), form.areaUnit);
    const maxSqft = toSquareFeet(Number(form.maxArea), form.areaUnit);
    if (minSqft > maxSqft) {
      errors.area = `Minimum area cannot exceed maximum area (in ${areaLabel(form.areaUnit)}).`;
    }
  }
  return errors;
}

function labelFrom(options: { value: string; label: string }[], value: string): string {
  return options.find((o) => o.value === value)?.label ?? value;
}

export function PropertyFilterBar({
  lockedType,
  defaultExpanded = false,
}: {
  lockedType?: LockedPropertyType;
  defaultExpanded?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? '/properties';
  const searchParams = useSearchParams();
  const municipalityListId = useId();
  const [form, setForm] = useState<FormState>(() => formFromParams(searchParams, lockedType));
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [errors, setErrors] = useState<{ price?: string; area?: string }>({});

  useEffect(() => {
    setForm((prev) => formFromParams(searchParams, lockedType, prev.areaUnit));
    setErrors({});
  }, [searchParams, lockedType]);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Category[]>>('/categories');
      return res.data.data;
    },
    staleTime: 10 * 60 * 1000,
  });

  const amenitiesQuery = useQuery({
    queryKey: ['amenities'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Amenity[]>>('/amenities');
      return res.data.data;
    },
    staleTime: 10 * 60 * 1000,
  });

  const locationsQuery = useQuery({
    queryKey: ['property-locations', form.province, form.district],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (form.province) params.province = form.province;
      if (form.district) params.district = form.district;
      const res = await api.get<ApiResponse<{ municipalities: string[] }>>('/properties/locations', { params });
      return res.data.data.municipalities;
    },
    staleTime: 60 * 1000,
  });

  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const amenities = amenitiesQuery.data ?? [];
  const effectiveType = lockedType ?? form.type;
  const isLand = effectiveType === 'LAND';

  const filteredCategories = useMemo(
    () => categories.filter((c) => !effectiveType || c.type === effectiveType),
    [categories, effectiveType],
  );

  const categoryOptions = useMemo(() => {
    const list = filteredCategories.map((c) => ({ value: c.slug, label: c.name }));
    if (form.category && !list.some((o) => o.value === form.category)) {
      const known = categories.find((c) => c.slug === form.category);
      list.push({ value: form.category, label: known ? `${known.name} (different type)` : form.category });
    }
    return list;
  }, [filteredCategories, form.category, categories]);

  // Self-heal incompatible category params in shared URLs (e.g. /lands?category=house).
  useEffect(() => {
    if (!categoriesQuery.data || !form.category) return;
    const selected = categoriesQuery.data.find((c) => c.slug === form.category);
    const activeType = lockedType ?? searchParams.get('type') ?? '';
    if (selected && activeType && selected.type !== activeType) {
      const next = coreParamsFromSource(searchParams, lockedType);
      next.delete('category');
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname);
    }
  }, [categoriesQuery.data, form.category, lockedType, searchParams, pathname, router]);

  // District options strictly follow selected province (preserving any legacy value in URL).
  const districtOptions = useMemo(
    () => districtOptionsFor(form.province, form.district),
    [form.province, form.district],
  );

  const appliedCore = useMemo(
    () => coreParamsFromSource(searchParams, lockedType),
    [searchParams, lockedType],
  );

  const isDirty = useMemo(
    () => sortedString(paramsFromForm(form, lockedType)) !== sortedString(appliedCore),
    [form, lockedType, appliedCore],
  );

  const selectedAmenitySlugs = useMemo(
    () => (form.amenities ? form.amenities.split(',').map((s) => s.trim()).filter(Boolean) : []),
    [form.amenities],
  );

  const update = (key: keyof FormState, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'province') {
        next.district = '';
        if (value !== prev.province) next.municipality = '';
      }
      if (key === 'type') {
        const nextEffective = lockedType ?? value;
        if (next.category) {
          const cat = categories.find((c) => c.slug === next.category);
          if (cat && nextEffective && cat.type !== nextEffective) next.category = '';
        }
        if (nextEffective === 'LAND') {
          next.bedrooms = '';
          next.bathrooms = '';
          next.furnishing = '';
        }
        if (nextEffective && nextEffective !== 'LAND') {
          next.landUse = '';
          next.roadType = '';
        }
      }
      if (key === 'district' && value !== prev.district) {
        // Municipality suggestions change with district; clear stale municipality if it was from another district.
        if (prev.district) next.municipality = '';
      }
      return next;
    });
    if (key === 'minPrice' || key === 'maxPrice') setErrors((e) => ({ ...e, price: undefined }));
    if (key === 'minArea' || key === 'maxArea' || key === 'areaUnit') setErrors((e) => ({ ...e, area: undefined }));
  };

  const changeAreaUnit = (newUnit: AreaUnit) => {
    setForm((prev) => {
      if (newUnit === prev.areaUnit) return prev;
      const convert = (s: string) => {
        if (!s.trim() || !Number.isFinite(Number(s))) return s;
        return String(fromSquareFeet(toSquareFeet(Number(s), prev.areaUnit), newUnit));
      };
      return { ...prev, areaUnit: newUnit, minArea: convert(prev.minArea), maxArea: convert(prev.maxArea) };
    });
    setErrors((e) => ({ ...e, area: undefined }));
  };

  const toggleAmenity = (slug: string) => {
    const next = selectedAmenitySlugs.includes(slug)
      ? selectedAmenitySlugs.filter((s) => s !== slug)
      : [...selectedAmenitySlugs, slug];
    update('amenities', next.join(','));
  };

  const navigateToParams = (params: URLSearchParams, mode: 'push' | 'replace' = 'push') => {
    const query = params.toString();
    const url = query ? `${pathname}?${query}` : pathname;
    if (mode === 'replace') router.replace(url);
    else router.push(url);
  };

  const applyWithForm = (nextForm: FormState) => {
    const validation = validateRanges(nextForm);
    if (validation.price || validation.area) {
      setErrors(validation);
      if (validation.area) setExpanded(true);
      toast.error(validation.price ?? validation.area ?? 'Please check your filter values');
      return;
    }
    navigateToParams(paramsFromForm(nextForm, lockedType));
  };

  const handleSortChange = (nextSort: string) => {
    const nextForm = { ...form, sort: nextSort };
    setForm(nextForm);
    applyWithForm(nextForm);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    applyWithForm(form);
  };

  const clearFilters = () => {
    setForm({ ...EMPTY_FORM, type: lockedType ?? '' });
    setErrors({});
    navigateToParams(new URLSearchParams());
  };

  const removeApplied = (keysToDelete: string[]) => {
    const next = new URLSearchParams(appliedCore.toString());
    for (const k of keysToDelete) next.delete(k);
    if (keysToDelete.includes('province')) next.delete('district');
    if (keysToDelete.includes('type')) {
      for (const k of ['category', 'bedrooms', 'bathrooms', 'furnishing', 'landUse', 'roadType']) next.delete(k);
    }
    navigateToParams(next);
  };

  const field = (label: string, key: string) => (
    <Label htmlFor={`filter-${key}`} className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {label}
    </Label>
  );

  interface ActiveChip { key: string; label: string; onRemove: () => void }
  const activeChips: ActiveChip[] = [];
  for (const [key, value] of appliedCore.entries()) {
    switch (key) {
      case 'q':
        activeChips.push({ key, label: `Keyword: "${value}"`, onRemove: () => removeApplied([key]) });
        break;
      case 'province':
        activeChips.push({ key, label: `Province: ${value}`, onRemove: () => removeApplied(['province']) });
        break;
      case 'district':
        activeChips.push({ key, label: `District: ${value}`, onRemove: () => removeApplied(['district']) });
        break;
      case 'municipality':
        activeChips.push({ key, label: `Municipality: ${value}`, onRemove: () => removeApplied([key]) });
        break;
      case 'category': {
        const name = categories.find((c) => c.slug === value)?.name ?? value;
        activeChips.push({ key, label: `Category: ${name}`, onRemove: () => removeApplied(['category']) });
        break;
      }
      case 'type':
        if (!lockedType) {
          activeChips.push({ key, label: `Type: ${labelFrom(TYPE_OPTIONS, value)}`, onRemove: () => removeApplied(['type']) });
        }
        break;
      case 'minPrice':
        activeChips.push({ key, label: `Min price: ${formatCompactNPR(Number(value))}`, onRemove: () => removeApplied([key]) });
        break;
      case 'maxPrice':
        activeChips.push({ key, label: `Max price: ${formatCompactNPR(Number(value))}`, onRemove: () => removeApplied([key]) });
        break;
      case 'minArea':
        activeChips.push({ key, label: `Min area: ${Number(value).toLocaleString('en-NP', { maximumFractionDigits: 1 })} sq. ft.`, onRemove: () => removeApplied([key]) });
        break;
      case 'maxArea':
        activeChips.push({ key, label: `Max area: ${Number(value).toLocaleString('en-NP', { maximumFractionDigits: 1 })} sq. ft.`, onRemove: () => removeApplied([key]) });
        break;
      case 'bedrooms':
        activeChips.push({ key, label: `${value}+ bedrooms`, onRemove: () => removeApplied([key]) });
        break;
      case 'bathrooms':
        activeChips.push({ key, label: `${value}+ bathrooms`, onRemove: () => removeApplied([key]) });
        break;
      case 'roadAccess':
        activeChips.push({ key, label: `Road access: ${value === 'true' ? 'Available' : 'None'}`, onRemove: () => removeApplied([key]) });
        break;
      case 'parking':
        activeChips.push({ key, label: `Parking: ${value === 'true' ? 'Available' : 'None'}`, onRemove: () => removeApplied([key]) });
        break;
      case 'furnishing':
        activeChips.push({ key, label: `Furnishing: ${labelFrom(FURNISHING_OPTIONS, value)}`, onRemove: () => removeApplied([key]) });
        break;
      case 'landUse':
        activeChips.push({ key, label: `Land use: ${labelFrom(LAND_USE_OPTIONS, value)}`, onRemove: () => removeApplied([key]) });
        break;
      case 'roadType':
        activeChips.push({ key, label: `Road type: ${labelFrom(ROAD_TYPE_OPTIONS, value)}`, onRemove: () => removeApplied([key]) });
        break;
      case 'status':
        activeChips.push({ key, label: `Status: ${labelFrom(STATUS_OPTIONS, value)}`, onRemove: () => removeApplied([key]) });
        break;
      case 'listedAfter':
        activeChips.push({ key, label: `Listed from: ${value}`, onRemove: () => removeApplied([key]) });
        break;
      case 'featured':
        activeChips.push({ key, label: 'Featured only', onRemove: () => removeApplied(['featured']) });
        break;
      case 'amenities':
        for (const slug of value.split(',').filter(Boolean)) {
          const amName = amenities.find((a) => a.slug === slug)?.name ?? slug;
          activeChips.push({
            key: `amenity-${slug}`,
            label: `Amenity: ${amName}`,
            onRemove: () => {
              const next = new URLSearchParams(appliedCore.toString());
              const remaining = (next.get('amenities') ?? '').split(',').filter((s) => s && s !== slug);
              if (remaining.length) next.set('amenities', remaining.join(','));
              else next.delete('amenities');
              navigateToParams(next);
            },
          });
        }
        break;
      default:
        break;
    }
  }

  const minSqftPreview = form.minArea && Number.isFinite(Number(form.minArea)) && Number(form.minArea) >= 0
    ? toSquareFeet(Number(form.minArea), form.areaUnit)
    : null;
  const maxSqftPreview = form.maxArea && Number.isFinite(Number(form.maxArea)) && Number(form.maxArea) >= 0
    ? toSquareFeet(Number(form.maxArea), form.areaUnit)
    : null;

  return (
    <div className="space-y-3">
      <form
        onSubmit={handleSubmit}
        className="rounded-lg border bg-white p-5 shadow-sm sm:p-6"
        aria-label="Property filters"
        noValidate
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-gold" />
            <h2 className="text-base font-semibold">Filter properties</h2>
            {activeChips.length > 0 && (
              <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                {activeChips.length} active
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground" disabled={activeChips.length === 0 && !isDirty}>
              <RotateCcw className="h-3.5 w-3.5" /> Clear all
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
              {expanded ? 'Fewer filters' : 'More filters'}
              {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </Button>
            <Button type="submit" size="sm" className={cn('gap-1.5', isDirty && 'ring-2 ring-gold ring-offset-1')}>
              <Search className="h-3.5 w-3.5" /> Apply filters
            </Button>
          </div>
        </div>

        {isDirty && (
          <p className="mt-3 text-xs font-medium text-amber-700">
            You have filter changes that are not applied yet. Click <span className="font-semibold">Apply filters</span> or press Enter to search.
          </p>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            {field('Keyword / location', 'q')}
            <div className="relative">
              <Input
                id="filter-q"
                value={form.q}
                onChange={(e) => update('q', e.target.value)}
                placeholder="Title, area, landmark, municipality, district..."
                className={form.q ? 'pr-9' : undefined}
              />
              {form.q && (
                <button
                  type="button"
                  onClick={() => update('q', '')}
                  aria-label="Clear keyword"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
          <div>
            {field('Province', 'province')}
            <Select id="filter-province" value={form.province} onChange={(e) => update('province', e.target.value)}>
              <option value="">All provinces</option>
              {NEPAL_PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
            </Select>
          </div>
          <div>
            {field('District', 'district')}
            <Select
              id="filter-district"
              value={form.district}
              onChange={(e) => update('district', e.target.value)}
              disabled={!form.province}
              aria-describedby="filter-district-hint"
            >
              <option value="">{form.province ? `All districts in ${form.province}` : 'Select province first'}</option>
              {districtOptions.map((d) => <option key={d} value={d}>{d}</option>)}
            </Select>
            <p id="filter-district-hint" className="mt-1 text-[11px] text-muted-foreground">
              {form.province ? `${districtOptions.length} districts in ${form.province}` : 'Choose a province to load its districts'}
            </p>
          </div>

          <div>
            {field('Category', 'category')}
            <Select id="filter-category" value={form.category} onChange={(e) => update('category', e.target.value)}>
              <option value="">All categories</option>
              {categoryOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
          </div>
          <div>
            {field(lockedType ? 'Property type (locked)' : 'Property type', 'type')}
            <Select
              id="filter-type"
              value={lockedType ?? form.type}
              onChange={(e) => update('type', e.target.value)}
              disabled={Boolean(lockedType)}
            >
              <option value="">All types</option>
              {TYPE_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </div>
          <div>
            {field('Municipality', 'municipality')}
            <div className="relative">
              <Input
                id="filter-municipality"
                list={municipalityListId}
                value={form.municipality}
                onChange={(e) => update('municipality', e.target.value)}
                placeholder={form.district ? `Municipality in ${form.district}` : form.province ? `Municipality in ${form.province}` : 'Type or pick a municipality'}
                autoComplete="off"
                className={form.municipality ? 'pr-9' : undefined}
              />
              {form.municipality && (
                <button
                  type="button"
                  onClick={() => update('municipality', '')}
                  aria-label="Clear municipality"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <datalist id={municipalityListId}>
              {(locationsQuery.data ?? []).map((m) => <option key={m} value={m}>{m}</option>)}
            </datalist>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {locationsQuery.data?.length
                ? `${locationsQuery.data.length} municipality suggestion${locationsQuery.data.length === 1 ? '' : 's'}`
                : 'Type a municipality or VDC name'}
            </p>
          </div>
          <div>
            {field('Sort by', 'sort')}
            <Select id="filter-sort" value={form.sort} onChange={(e) => handleSortChange(e.target.value)}>
              {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
          </div>

          <div>
            {field('Min price (NPR)', 'minPrice')}
            <Input
              id="filter-minPrice"
              type="number"
              min={0}
              step={100000}
              value={form.minPrice}
              onChange={(e) => update('minPrice', e.target.value)}
              placeholder="e.g. 5000000"
              aria-invalid={Boolean(errors.price)}
            />
            {form.minPrice && Number.isFinite(Number(form.minPrice)) && Number(form.minPrice) > 0 && (
              <p className="mt-1 text-[11px] text-muted-foreground">{formatCompactNPR(Number(form.minPrice))}</p>
            )}
          </div>
          <div>
            {field('Max price (NPR)', 'maxPrice')}
            <Input
              id="filter-maxPrice"
              type="number"
              min={0}
              step={100000}
              value={form.maxPrice}
              onChange={(e) => update('maxPrice', e.target.value)}
              placeholder="e.g. 25000000"
              aria-invalid={Boolean(errors.price)}
            />
            {form.maxPrice && Number.isFinite(Number(form.maxPrice)) && Number(form.maxPrice) > 0 && !errors.price && (
              <p className="mt-1 text-[11px] text-muted-foreground">{formatCompactNPR(Number(form.maxPrice))}</p>
            )}
            {errors.price && <p className="mt-1 text-xs text-destructive">{errors.price}</p>}
          </div>

          {!isLand ? (
            <>
              <div>
                {field('Bedrooms (min)', 'bedrooms')}
                <Select id="filter-bedrooms" value={form.bedrooms} onChange={(e) => update('bedrooms', e.target.value)}>
                  <option value="">Any</option>
                  {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={String(n)}>{n}+ bedrooms</option>)}
                </Select>
              </div>
              <div>
                {field('Bathrooms (min)', 'bathrooms')}
                <Select id="filter-bathrooms" value={form.bathrooms} onChange={(e) => update('bathrooms', e.target.value)}>
                  <option value="">Any</option>
                  {[1, 2, 3, 4, 5].map((n) => <option key={n} value={String(n)}>{n}+ bathrooms</option>)}
                </Select>
              </div>
            </>
          ) : (
            <>
              <div>
                {field('Land use', 'landUse')}
                <Select id="filter-landUse" value={form.landUse} onChange={(e) => update('landUse', e.target.value)}>
                  <option value="">Any land use</option>
                  {LAND_USE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Select>
              </div>
              <div>
                {field('Road type', 'roadType')}
                <Select id="filter-roadType" value={form.roadType} onChange={(e) => update('roadType', e.target.value)}>
                  <option value="">Any road type</option>
                  {ROAD_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Select>
              </div>
            </>
          )}
        </div>

        {expanded && (
          <div className="mt-5 space-y-5 border-t pt-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-gold">Detailed criteria</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                {field('Min area', 'minArea')}
                <Input
                  id="filter-minArea"
                  type="number"
                  min={0}
                  step="any"
                  value={form.minArea}
                  onChange={(e) => update('minArea', e.target.value)}
                  placeholder={form.areaUnit === 'SQFT' ? 'e.g. 500' : 'e.g. 4'}
                  aria-invalid={Boolean(errors.area)}
                />
              </div>
              <div>
                {field('Max area', 'maxArea')}
                <Input
                  id="filter-maxArea"
                  type="number"
                  min={0}
                  step="any"
                  value={form.maxArea}
                  onChange={(e) => update('maxArea', e.target.value)}
                  placeholder={form.areaUnit === 'SQFT' ? 'e.g. 5000' : 'e.g. 10'}
                  aria-invalid={Boolean(errors.area)}
                />
              </div>
              <div>
                {field('Area unit', 'areaUnit')}
                <Select id="filter-areaUnit" value={form.areaUnit} onChange={(e) => changeAreaUnit(e.target.value as AreaUnit)}>
                  {AREA_UNITS.map((u) => <option key={u} value={u}>{areaLabel(u)}{u === 'SQFT' ? ' (sq. ft.)' : ''}</option>)}
                </Select>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {minSqftPreview !== null || maxSqftPreview !== null
                    ? `≈ ${minSqftPreview ?? 0} – ${maxSqftPreview !== null ? maxSqftPreview.toLocaleString('en-NP') : '∞'} sq. ft.`
                    : 'Enter values in your preferred unit'}
                </p>
              </div>
              <div>
                {field('Road access', 'roadAccess')}
                <Select id="filter-roadAccess" value={form.roadAccess} onChange={(e) => update('roadAccess', e.target.value)}>
                  <option value="">Any</option>
                  <option value="true">Road access available</option>
                  <option value="false">No road access</option>
                </Select>
              </div>
              {errors.area && (
                <p className="text-xs text-destructive sm:col-span-2 lg:col-span-4 -mt-2">{errors.area}</p>
              )}

              <div>
                {field('Parking', 'parking')}
                <Select id="filter-parking" value={form.parking} onChange={(e) => update('parking', e.target.value)}>
                  <option value="">Any</option>
                  <option value="true">Parking available</option>
                  <option value="false">No parking</option>
                </Select>
              </div>
              {!isLand && (
                <div>
                  {field('Furnishing', 'furnishing')}
                  <Select id="filter-furnishing" value={form.furnishing} onChange={(e) => update('furnishing', e.target.value)}>
                    <option value="">Any</option>
                    {FURNISHING_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </Select>
                </div>
              )}
              <div>
                {field('Listing status', 'status')}
                <Select id="filter-status" value={form.status} onChange={(e) => update('status', e.target.value)}>
                  <option value="">All public statuses</option>
                  {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Select>
              </div>
              <div>
                {field('Listed after', 'listedAfter')}
                <Input id="filter-listedAfter" type="date" value={form.listedAfter} max={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => update('listedAfter', e.target.value)} />
              </div>

              {!isLand && (
                <>
                  <div>
                    {field('Land use (plots only)', 'landUse')}
                    <Select id="filter-landUse" value={form.landUse} onChange={(e) => update('landUse', e.target.value)}>
                      <option value="">Any land use</option>
                      {LAND_USE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </Select>
                  </div>
                  <div>
                    {field('Road surface (plots only)', 'roadType')}
                    <Select id="filter-roadType" value={form.roadType} onChange={(e) => update('roadType', e.target.value)}>
                      <option value="">Any road type</option>
                      {ROAD_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </Select>
                  </div>
                </>
              )}

              <div className="flex items-end">
                <label className="flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-md border border-input bg-white px-3 text-sm">
                  <input
                    type="checkbox"
                    checked={form.featured === 'true'}
                    onChange={(e) => update('featured', e.target.checked ? 'true' : '')}
                    className="h-4 w-4 accent-primary"
                  />
                  Featured listings only
                </label>
              </div>

              <div className="sm:col-span-2 lg:col-span-4">
                <Label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Amenities (must have all selected)
                </Label>
                {amenitiesQuery.isLoading ? (
                  <p className="text-xs text-muted-foreground">Loading amenities...</p>
                ) : amenities.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No amenities available.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {amenities.map((a) => {
                      const checked = selectedAmenitySlugs.includes(a.slug);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          aria-pressed={checked}
                          onClick={() => toggleAmenity(a.slug)}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                            checked
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-input bg-white text-foreground hover:bg-accent',
                          )}
                        >
                          {checked && <Check className="h-3 w-3" />}
                          {a.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </form>

      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-secondary/30 px-4 py-3" aria-label="Active filters">
          <span className="text-xs font-semibold text-muted-foreground">Active:</span>
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-white px-3 py-1 text-xs font-medium text-foreground shadow-sm transition-colors hover:bg-secondary"
              title="Remove this filter"
            >
              {chip.label}
              <X className="h-3 w-3 text-muted-foreground" />
            </button>
          ))}
          <button
            type="button"
            onClick={clearFilters}
            className="ml-1 text-xs font-semibold text-primary underline-offset-4 hover:underline"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}

/** Reusable server-paginated property catalogue with skeleton, error, empty and pagination states. */
export function PropertyResults({
  params,
  emptyTitle = 'No properties match your search',
  emptyDescription = 'Try broadening your filters or exploring all available listings.',
}: {
  params: URLSearchParams;
  lockedType?: LockedPropertyType;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? '/properties';
  const key = params.toString();
  const page = Number(params.get('page') ?? 1);

  const query = useQuery({
    queryKey: ['properties', key],
    queryFn: async () => {
      const res = await api.get<ApiResponse<Property[]>>('/properties', { params });
      return { items: res.data.data, meta: res.data.meta };
    },
    placeholderData: keepPreviousData,
  });

  const goToPage = (target: number) => {
    const next = new URLSearchParams(params);
    next.set('page', String(Math.max(1, target)));
    router.push(`${pathname}?${next.toString()}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (query.isLoading) {
    return (
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
        {Array.from({ length: 6 }).map((_, i) => <PropertyCardSkeleton key={i} />)}
      </div>
    );
  }

  if (query.isError) {
    return (
      <EmptyState
        title="Unable to load properties"
        description={apiError(query.error)}
        icon={Search}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => query.refetch()}>Try again</Button>
            <Button asChild variant="outline">
              <Link href={pathname}>Clear filters</Link>
            </Button>
          </div>
        }
      />
    );
  }

  const items = query.data?.items ?? [];
  const meta = query.data?.meta;
  const total = meta?.total ?? items.length;
  const totalPages = meta?.totalPages ?? 1;

  if (items.length === 0) {
    const outOfRange = total > 0 && page > totalPages;
    return (
      <EmptyState
        title={outOfRange ? `Page ${page} is beyond the last page` : emptyTitle}
        description={
          outOfRange
            ? `There ${total === 1 ? 'is' : 'are'} ${total} matching ${total === 1 ? 'property' : 'properties'} across ${totalPages} ${totalPages === 1 ? 'page' : 'pages'}.`
            : emptyDescription
        }
        action={
          outOfRange ? (
            <Button onClick={() => goToPage(totalPages)} variant="outline">Go to last page</Button>
          ) : (
            <Button asChild variant="outline">
              <Link href={pathname}>Clear filters</Link>
            </Button>
          )
        }
      />
    );
  }

  const start = (page - 1) * (meta?.limit ?? items.length) + 1;
  const end = Math.min(start + items.length - 1, total);

  const pageNumbers: number[] = [];
  const windowStart = Math.max(1, Math.min(page - 2, totalPages - 4));
  const windowEnd = Math.min(totalPages, windowStart + 4);
  for (let p = Math.max(1, windowStart); p <= windowEnd; p++) pageNumbers.push(p);

  return (
    <div className="space-y-8" aria-busy={query.isFetching}>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <p className="flex items-center gap-2">
          <span>
            Showing <span className="font-semibold text-foreground">{start}–{end}</span> of{' '}
            <span className="font-semibold text-foreground">{total}</span> {total === 1 ? 'property' : 'properties'}
          </span>
          {query.isFetching && <span className="text-xs font-medium text-gold">Updating...</span>}
        </p>
        <p className="text-xs">Administratively reviewed listings · not a guarantee of legal ownership</p>
      </div>

      <div className={cn('grid gap-6 transition-opacity duration-200 sm:grid-cols-2 lg:grid-cols-3', query.isFetching && 'opacity-60')}>
        {items.map((property) => <PropertyCard key={property.id} property={property} />)}
      </div>

      {totalPages > 1 && (
        <nav className="flex flex-wrap items-center justify-center gap-2" aria-label="Pagination">
          <Button variant="outline" size="sm" disabled={!meta?.hasPrev || query.isFetching} onClick={() => goToPage(page - 1)}>
            <ChevronLeft className="h-4 w-4" /> Previous
          </Button>
          {pageNumbers.map((p) => (
            <Button
              key={p}
              variant={p === page ? 'default' : 'outline'}
              size="sm"
              className={cn('min-w-9', p === page && 'border-primary')}
              onClick={() => goToPage(p)}
              aria-current={p === page ? 'page' : undefined}
              disabled={query.isFetching && p !== page}
            >
              {p}
            </Button>
          ))}
          <Button variant="outline" size="sm" disabled={!meta?.hasNext || query.isFetching} onClick={() => goToPage(page + 1)}>
            Next <ChevronRight className="h-4 w-4" />
          </Button>
        </nav>
      )}
    </div>
  );
}
