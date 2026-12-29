import { describe, expect, it } from 'vitest';
import { AreaUnit } from '@prisma/client';
import { AREA_UNIT_LABELS, SQFT_PER_UNIT, fromSquareFeet, toSquareFeet } from '../src/utils/units';
import { slugify } from '../src/utils/errors';
import { createPropertySchema, registerSchema } from '../src/validators/schemas';

describe('Nepalese area unit conversion utilities', () => {
  it('converts Ropani to square feet (1 Ropani = 5476 sq ft)', () => {
    expect(toSquareFeet(1, 'ROPANI')).toBe(5476);
    expect(toSquareFeet(2.5, 'ROPANI')).toBe(13690);
  });

  it('converts Aana, Paisa and Daam hierarchically', () => {
    expect(toSquareFeet(1, 'AANA')).toBe(342.25);
    expect(toSquareFeet(16, 'AANA')).toBe(toSquareFeet(1, 'ROPANI'));
    expect(toSquareFeet(1, 'PAISA')).toBe(85.5625);
    expect(toSquareFeet(4, 'PAISA')).toBe(toSquareFeet(1, 'AANA'));
    expect(toSquareFeet(1, 'DAAM')).toBe(21.3906); // rounded to 4 decimal places (Decimal(14,4))
    expect(toSquareFeet(4, 'DAAM')).toBeCloseTo(toSquareFeet(1, 'PAISA'), 3);
  });

  it('converts Bigha, Kattha and Dhur Terai units', () => {
    expect(toSquareFeet(1, 'BIGHA')).toBe(65340);
    expect(toSquareFeet(1, 'KATTHA')).toBe(3267);
    expect(toSquareFeet(20, 'KATTHA')).toBe(toSquareFeet(1, 'BIGHA'));
    expect(toSquareFeet(1, 'DHUR')).toBe(163.35);
    expect(toSquareFeet(20, 'DHUR')).toBeCloseTo(toSquareFeet(1, 'KATTHA'), 4);
  });

  it('converts metric and imperial square units', () => {
    expect(toSquareFeet(100, 'SQFT')).toBe(100);
    expect(toSquareFeet(1, 'SQM')).toBeCloseTo(10.7639, 4);
  });

  it('round-trips square feet conversions for every area unit', () => {
    for (const unit of Object.keys(SQFT_PER_UNIT) as AreaUnit[]) {
      const converted = toSquareFeet(3, unit);
      expect(fromSquareFeet(converted, unit)).toBeCloseTo(3, 3);
      expect(AREA_UNIT_LABELS[unit]).toBeTruthy();
    }
  });

  it('rejects zero, negative and non-finite area values', () => {
    expect(() => toSquareFeet(0, 'AANA')).toThrow('positive');
    expect(() => toSquareFeet(-5, 'ROPANI')).toThrow('positive');
    expect(() => toSquareFeet(Number.NaN, 'SQFT')).toThrow('positive');
  });
});

describe('Slug and validation schemas', () => {
  it('slugifies Nepali real estate titles into URL-safe slugs', () => {
    expect(slugify('  3 BHK House in Lalitpur, Nepal! ')).toBe('3-bhk-house-in-lalitpur-nepal');
  });

  it('enforces password complexity on registration', () => {
    expect(registerSchema.safeParse({ email: 'A@Example.com', password: 'weakpass', fullName: 'Test User' }).success).toBe(false);
    const ok = registerSchema.parse({ email: 'A@Example.com', password: 'Strong123', fullName: 'Test User', role: 'SELLER' });
    expect(ok.email).toBe('a@example.com');
    expect(ok.role).toBe('SELLER');
  });

  it('parses JSON-string houseDetail, landDetail and amenityIds from multipart forms', () => {
    const parsed = createPropertySchema.parse({
      title: 'Spacious Family House',
      description: 'A well maintained family home near the main road with garden.',
      categoryId: 'cat-1',
      province: 'Bagmati',
      district: 'Lalitpur',
      municipality: 'Lalitpur Metropolitan City',
      address: 'Jawalakhel',
      priceNpr: '18500000',
      areaValue: '4',
      areaUnit: 'AANA',
      sellerContactName: 'Ram Shrestha',
      sellerContactPhone: '9800000001',
      sellerContactEmail: '',
      negotiable: 'true',
      roadAccess: 'false',
      houseDetail: '{"bedrooms":"4","bathrooms":"3","furnishingStatus":"SEMI_FURNISHED"}',
      landDetail: '{"roadType":"BLACKTOP","landUseCategory":"RESIDENTIAL"}',
      amenityIds: '["am-1","am-2"]',
    });

    expect(parsed.priceNpr).toBe(18500000);
    expect(parsed.negotiable).toBe(true);
    expect(parsed.roadAccess).toBe(false);
    expect(parsed.houseDetail?.bedrooms).toBe(4);
    expect(parsed.houseDetail?.bathrooms).toBe(3);
    expect(parsed.houseDetail?.parkingSpaces).toBe(0);
    expect(parsed.landDetail?.roadType).toBe('BLACKTOP');
    expect(parsed.amenityIds).toEqual(['am-1', 'am-2']);
  });

  it('rejects malformed property values with field-level issues', () => {
    const res = createPropertySchema.safeParse({
      title: 'abc',
      description: 'short',
      categoryId: '',
      province: 'B',
      district: '',
      municipality: '',
      address: 'x',
      priceNpr: -5,
      areaValue: 0,
      areaUnit: 'INVALID',
      sellerContactName: 'X',
      sellerContactPhone: '12',
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      const paths = res.error.issues.map((i) => i.path.join('.'));
      expect(paths).toContain('title');
      expect(paths).toContain('priceNpr');
      expect(paths).toContain('areaUnit');
    }
  });
});
