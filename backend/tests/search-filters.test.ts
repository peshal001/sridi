import { describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import {
  districtMatchValues,
  districtBelongsToProvince,
  NEPAL_DISTRICTS,
  NEPAL_PROVINCES,
  provinceOfDistrict,
  resolveDistrict,
  validateLocationPair,
} from '../src/utils/locations';
import { propertyQuerySchema } from '../src/validators/schemas';
import { buildPropertyOrder, buildPropertyWhere } from '../src/services/propertyService';

describe('Nepal 77-district province map and aliases', () => {
  it('contains exactly 7 provinces and all 77 unique districts with official counts', () => {
    expect(NEPAL_PROVINCES).toHaveLength(7);
    const counts = Object.fromEntries(Object.entries(NEPAL_DISTRICTS).map(([p, list]) => [p, list.length]));
    expect(counts).toEqual({
      Bagmati: 13,
      Gandaki: 11,
      Koshi: 14,
      Madhesh: 8,
      Lumbini: 12,
      Karnali: 10,
      Sudurpashchim: 9,
    });
    const all = Object.values(NEPAL_DISTRICTS).flat();
    expect(all).toHaveLength(77);
    expect(new Set(all).size).toBe(77);
  });

  it('places historically misassigned districts in their true provinces', () => {
    expect(provinceOfDistrict('Gorkha')).toBe('Gandaki');
    expect(provinceOfDistrict('Chitwan')).toBe('Bagmati');
    expect(provinceOfDistrict('Dolpa')).toBe('Karnali');
    expect(provinceOfDistrict('Humla')).toBe('Karnali');
    expect(provinceOfDistrict('Jumla')).toBe('Karnali');
    expect(provinceOfDistrict('Mugu')).toBe('Karnali');
    expect(provinceOfDistrict('Nawalpur')).toBe('Gandaki');
    expect(provinceOfDistrict('Nawalparasi East')).toBe('Lumbini');
    expect(provinceOfDistrict('Rukum East')).toBe('Lumbini');
    expect(provinceOfDistrict('Rukum West')).toBe('Karnali');
    expect(districtBelongsToProvince('Gorkha', 'Bagmati')).toBe(false);
    expect(districtBelongsToProvince('Gorkha', 'Gandaki')).toBe(true);
  });

  it('resolves common legacy and alternate district spellings and aliases in search', () => {
    expect(resolveDistrict('kavre', 'Bagmati')).toBe('Kavrepalanchok');
    expect(resolveDistrict('Nawalparasi West')).toBe('Nawalpur');
    expect(resolveDistrict('Parasi', 'Lumbini')).toBe('Nawalparasi East');
    expect(resolveDistrict('Nawalparasi', 'Gandaki')).toBe('Nawalpur');
    expect(resolveDistrict('Nawalparasi', 'Lumbini')).toBe('Nawalparasi East');
    expect(resolveDistrict('Nawalparasi')).toBeNull();
    expect(districtMatchValues('Nawalparasi West')).toContain('Nawalpur');
    expect(districtMatchValues('Kavre')).toEqual(expect.arrayContaining(['Kavre', 'Kavrepalanchok']));
  });

  it('validates province/district pairs and rejects cross-province or unknown combinations with 422', () => {
    expect(validateLocationPair('bagmati', 'kavre')).toEqual({ province: 'Bagmati', district: 'Kavrepalanchok' });
    expect(() => validateLocationPair('Bagmati', 'Kaski')).toThrowError(
      expect.objectContaining({ statusCode: 422 }) as unknown as Error,
    );
    expect(() => validateLocationPair('Nowhere', 'Kathmandu')).toThrowError(
      expect.objectContaining({ statusCode: 422 }) as unknown as Error,
    );
    expect(() => validateLocationPair('Bagmati', 'Atlantis')).toThrowError(
      expect.objectContaining({ statusCode: 422 }) as unknown as Error,
    );
  });
});

describe('propertyQuerySchema validation', () => {
  it('normalizes case-insensitive type, status, furnishing and sort values', () => {
    const parsed = propertyQuerySchema.parse({ type: 'land', status: 'sold', sort: 'popular' });
    expect(parsed.type).toBe('LAND');
    expect(parsed.status).toBe('SOLD');
    expect(parsed.sort).toBe('popular');
  });

  it('rejects non-public statuses and unsupported sort values', () => {
    expect(propertyQuerySchema.safeParse({ status: 'DRAFT' }).success).toBe(false);
    expect(propertyQuerySchema.safeParse({ status: 'PENDING' }).success).toBe(false);
    expect(propertyQuerySchema.safeParse({ sort: 'random' }).success).toBe(false);
    expect(propertyQuerySchema.safeParse({ type: 'CASTLE' }).success).toBe(false);
  });

  it('enforces min <= max for price and area ranges', () => {
    expect(propertyQuerySchema.safeParse({ minPrice: 500, maxPrice: 100 }).success).toBe(false);
    expect(propertyQuerySchema.safeParse({ minArea: 2000, maxArea: 100 }).success).toBe(false);
    expect(propertyQuerySchema.safeParse({ minPrice: 100, maxPrice: 100, minArea: 50, maxArea: 50 }).success).toBe(true);
  });

  it('rejects non-numeric filter inputs and impossible calendar dates', () => {
    expect(propertyQuerySchema.safeParse({ minPrice: 'abc' }).success).toBe(false);
    expect(propertyQuerySchema.safeParse({ bedrooms: '2.5' }).success).toBe(false);
    expect(propertyQuerySchema.safeParse({ listedAfter: '2026-02-30' }).success).toBe(false);
    expect(propertyQuerySchema.safeParse({ listedAfter: '2026-12-15' }).success).toBe(true);
  });

  it('parses amenities from comma-separated strings, repeated params, JSON strings and arrays', () => {
    expect(propertyQuerySchema.parse({ amenities: 'parking, electricity, parking' }).amenities).toEqual(['parking', 'electricity']);
    expect(propertyQuerySchema.parse({ amenities: ['parking', 'solar'] }).amenities).toEqual(['parking', 'solar']);
    expect(propertyQuerySchema.parse({ amenities: '["parking","water-supply"]' }).amenities).toEqual(['parking', 'water-supply']);
    expect(propertyQuerySchema.parse({ amenities: '' }).amenities).toBeUndefined();
  });
});

describe('buildPropertyWhere and buildPropertyOrder semantics', () => {
  it('applies category and type together (AND) rather than letting category bypass type', () => {
    const where = buildPropertyWhere({ category: 'house', type: 'LAND' });
    expect(where.AND).toContainEqual({ category: { is: { slug: 'house', type: 'LAND' } } });
  });

  it('keeps default public statuses unless a specific public status is requested', () => {
    const def = buildPropertyWhere({});
    expect(def.AND).toContainEqual({ status: { in: ['APPROVED', 'RESERVED', 'SOLD'] } });
    const sold = buildPropertyWhere({ status: 'SOLD' });
    expect(sold.AND).toContainEqual({ status: 'SOLD' });
  });

  it('searches keyword across province, landmark, district (including aliases), municipality and category name', () => {
    const where = buildPropertyWhere({ q: 'Pokhara' });
    const orEntry = (where.AND as Prisma.PropertyWhereInput[]).find((c) => Array.isArray(c.OR))!;
    const serialized = JSON.stringify(orEntry.OR);
    for (const field of ['title', 'description', 'address', 'landmark', 'municipality', 'district', 'province', 'category']) {
      expect(serialized).toContain(`"${field}"`);
    }

    const aliasWhere = buildPropertyWhere({ q: 'Nawalparasi West' });
    expect(JSON.stringify(aliasWhere)).toContain('Nawalpur');
  });

  it('handles parking true/false symmetrically and featured=false without hiding featured rows', () => {
    const parkingTrue = JSON.stringify(buildPropertyWhere({ parking: 'true' }));
    const parkingFalse = JSON.stringify(buildPropertyWhere({ parking: 'false' }));
    expect(parkingTrue).toContain('"parkingSpaces":{"gte":1}');
    expect(parkingFalse).toContain('"NOT"');
    expect(parkingFalse).toContain('"parkingSpaces":{"gte":1}');
    expect(JSON.stringify(buildPropertyWhere({ parking: 'false' }))).toContain('"amenity":{"slug":"parking"}');

    const featuredFalse = buildPropertyWhere({ featured: 'false' });
    expect(JSON.stringify(featuredFalse)).not.toContain('isFeatured');
    expect(JSON.stringify(buildPropertyWhere({ featured: 'true' }))).toContain('"isFeatured":true');
  });

  it('uses Nepal local midnight (+05:45) for listedAfter', () => {
    const where = buildPropertyWhere({ listedAfter: '2026-12-15' });
    expect(where.AND).toContainEqual({ publishedAt: { gte: new Date('2026-12-14T18:15:00.000Z') } });
  });

  it('builds landDetail, amenity AND, municipality partial and canonical district filters', () => {
    const where = buildPropertyWhere({
      landUse: 'AGRICULTURAL',
      roadType: 'GRAVEL',
      amenities: ['parking', 'electricity'],
      municipality: 'Bharatpur',
      province: 'bagmati',
      district: 'Kavre',
    });
    const and = where.AND as Prisma.PropertyWhereInput[];
    expect(and).toContainEqual({ landDetail: { is: { landUseCategory: 'AGRICULTURAL', roadType: 'GRAVEL' } } });
    expect(and).toContainEqual({ municipality: { contains: 'Bharatpur' } });
    expect(and).toContainEqual({ province: { equals: 'Bagmati' } });
    expect(JSON.stringify(and)).toContain('Kavrepalanchok');
    const amenityClauses = and.filter((c) => c.amenities);
    expect(amenityClauses).toHaveLength(2);
  });

  it('orders popular by viewCount desc with deterministic tie-breakers', () => {
    expect(buildPropertyOrder('popular')).toEqual([{ viewCount: 'desc' }, { publishedAt: 'desc' }, { id: 'asc' }]);
  });
});
