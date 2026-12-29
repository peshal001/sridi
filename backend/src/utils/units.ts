import { AreaUnit } from '@prisma/client';

/**
 * Nepalese measurement units normalized to square feet (internal standard).
 * 1 Ropani = 16 Aana = 5476 sq ft
 * 1 Aana = 4 Paisa = 342.25 sq ft
 * 1 Paisa = 4 Daam = 85.5625 sq ft
 * 1 Bigha (Terai) = 20 Kattha = 65340 sq ft
 * 1 Kattha = 20 Dhur = 3267 sq ft
 * 1 sq m = 10.7639104167 sq ft
 */
export const SQFT_PER_UNIT: Record<AreaUnit, number> = {
  AANA: 342.25,
  PAISA: 85.5625,
  DAAM: 21.390625,
  ROPANI: 5476,
  BIGHA: 65340,
  KATTHA: 3267,
  DHUR: 163.35,
  SQFT: 1,
  SQM: 10.7639104167,
};

export function toSquareFeet(value: number, unit: AreaUnit): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error('Area value must be a positive number');
  }
  return Number((value * SQFT_PER_UNIT[unit]).toFixed(4));
}

export function fromSquareFeet(sqft: number, unit: AreaUnit): number {
  return Number((sqft / SQFT_PER_UNIT[unit]).toFixed(4));
}

export const AREA_UNIT_LABELS: Record<AreaUnit, string> = {
  AANA: 'Aana',
  PAISA: 'Paisa',
  DAAM: 'Daam',
  ROPANI: 'Ropani',
  BIGHA: 'Bigha',
  KATTHA: 'Kattha',
  DHUR: 'Dhur',
  SQFT: 'sq. ft.',
  SQM: 'sq. m.',
};
