import { AppError } from './errors';

/**
 * Official 77 districts of Nepal grouped under their 7 provinces.
 * - Nawalpur is the Gandaki district (also known as Nawalparasi West / Paschim Nawalparasi).
 * - Nawalparasi East is in Lumbini (also known as Purba Nawalparasi / Parasi).
 * - Rukum East is in Lumbini; Rukum West is in Karnali.
 * - Gorkha belongs to Gandaki (not Bagmati); Chitwan belongs to Bagmati.
 */
export const NEPAL_PROVINCES = [
  'Bagmati',
  'Gandaki',
  'Koshi',
  'Madhesh',
  'Lumbini',
  'Karnali',
  'Sudurpashchim',
] as const;

export const NEPAL_DISTRICTS: Record<string, string[]> = {
  Bagmati: [
    'Bhaktapur', 'Chitwan', 'Dhading', 'Dolakha', 'Kavrepalanchok',
    'Kathmandu', 'Lalitpur', 'Makwanpur', 'Nuwakot', 'Ramechhap',
    'Rasuwa', 'Sindhuli', 'Sindhupalchok',
  ],
  Gandaki: [
    'Baglung', 'Gorkha', 'Kaski', 'Lamjung', 'Manang', 'Mustang',
    'Myagdi', 'Nawalpur', 'Parbat', 'Syangja', 'Tanahun',
  ],
  Koshi: [
    'Bhojpur', 'Dhankuta', 'Ilam', 'Jhapa', 'Khotang', 'Morang', 'Okhaldhunga',
    'Panchthar', 'Sankhuwasabha', 'Solukhumbu', 'Sunsari', 'Taplejung',
    'Terhathum', 'Udayapur',
  ],
  Madhesh: [
    'Bara', 'Dhanusha', 'Mahottari', 'Parsa', 'Rautahat', 'Saptari', 'Sarlahi', 'Siraha',
  ],
  Lumbini: [
    'Arghakhanchi', 'Banke', 'Bardiya', 'Dang', 'Gulmi', 'Kapilvastu',
    'Nawalparasi East', 'Palpa', 'Pyuthan', 'Rolpa', 'Rukum East', 'Rupandehi',
  ],
  Karnali: [
    'Dailekh', 'Dolpa', 'Humla', 'Jajarkot', 'Jumla', 'Kalikot', 'Mugu',
    'Rukum West', 'Salyan', 'Surkhet',
  ],
  Sudurpashchim: [
    'Achham', 'Baitadi', 'Bajhang', 'Bajura', 'Dadeldhura', 'Darchula',
    'Doti', 'Kailali', 'Kanchanpur',
  ],
};

const DISTRICT_TO_PROVINCE: Record<string, string> = {};
for (const [province, districts] of Object.entries(NEPAL_DISTRICTS)) {
  for (const district of districts) DISTRICT_TO_PROVINCE[district] = province;
}

/** Lowercase alternate spellings / legacy names mapped to canonical district names. */
const ALIAS_TO_CANONICAL: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const districts of Object.values(NEPAL_DISTRICTS)) {
    for (const d of districts) map[d.toLowerCase()] = d;
  }
  Object.assign(map, {
    kavre: 'Kavrepalanchok',
    'kavre palanchok': 'Kavrepalanchok',
    kavrepalanchowk: 'Kavrepalanchok',
    dhanusa: 'Dhanusha',
    'nawalparasi west': 'Nawalpur',
    'paschim nawalparasi': 'Nawalpur',
    'nawalparasi paschim': 'Nawalpur',
    'purba nawalparasi': 'Nawalparasi East',
    'nawalparasi purba': 'Nawalparasi East',
    parasi: 'Nawalparasi East',
    'eastern rukum': 'Rukum East',
    'purba rukum': 'Rukum East',
    'rukum purba': 'Rukum East',
    'western rukum': 'Rukum West',
    'paschim rukum': 'Rukum West',
    'rukum paschim': 'Rukum West',
    sindhupalchowk: 'Sindhupalchok',
  });
  return map;
})();

const cleanText = (value?: string | null): string => (value ?? '').trim().replace(/\s+/g, ' ');

export function normalizeProvince(value?: string | null): string | null {
  const raw = cleanText(value).toLowerCase().replace(/\s+province$/, '');
  if (!raw) return null;
  const match = NEPAL_PROVINCES.find((p) => p.toLowerCase() === raw);
  return match ?? null;
}

export function provinceOfDistrict(district?: string | null, provinceHint?: string | null): string | null {
  const canonical = resolveDistrict(district, provinceHint);
  return canonical ? DISTRICT_TO_PROVINCE[canonical] ?? null : null;
}

export function resolveDistrict(district?: string | null, provinceHint?: string | null): string | null {
  const raw = cleanText(district);
  if (!raw) return null;
  const lower = raw.toLowerCase();
  const prov = normalizeProvince(provinceHint);
  if (lower === 'nawalparasi') {
    if (prov === 'Lumbini') return 'Nawalparasi East';
    if (prov === 'Gandaki') return 'Nawalpur';
    return null;
  }
  if (lower === 'rukum') {
    if (prov === 'Lumbini') return 'Rukum East';
    if (prov === 'Karnali') return 'Rukum West';
    return null;
  }
  return ALIAS_TO_CANONICAL[lower] ?? null;
}

export function districtBelongsToProvince(district: string, province: string): boolean {
  const canonical = resolveDistrict(district, province);
  return Boolean(canonical && NEPAL_DISTRICTS[province]?.includes(canonical));
}

/**
 * Values to match against the `district` column so canonical names also match
 * legacy rows stored under alternate spellings (e.g. "Kavre", "Nawalparasi West").
 */
export function districtMatchValues(input: string, provinceHint?: string | null): string[] {
  const raw = cleanText(input);
  const lower = raw.toLowerCase();
  const values = new Set<string>();
  if (raw) values.add(raw);
  if (lower === 'nawalparasi' && !normalizeProvince(provinceHint)) {
    values.add('Nawalpur').add('Nawalparasi East').add('Nawalparasi West');
    return Array.from(values);
  }
  if (lower === 'rukum' && !normalizeProvince(provinceHint)) {
    values.add('Rukum East').add('Rukum West');
    return Array.from(values);
  }
  const canonical = resolveDistrict(raw, provinceHint);
  if (canonical) {
    values.add(canonical);
    for (const [alias, target] of Object.entries(ALIAS_TO_CANONICAL)) {
      if (target === canonical && alias !== canonical.toLowerCase()) values.add(alias);
    }
  }
  return Array.from(values);
}

/**
 * Validates and canonicalizes a required province + district pair for listings.
 * Throws HTTP 422 with field-level errors on mismatch so bad combinations never enter search indexes.
 */
export function validateLocationPair(
  provinceInput?: string | null,
  districtInput?: string | null,
): { province: string; district: string } {
  const province = normalizeProvince(provinceInput);
  if (!province) {
    throw new AppError('Validation failed', 422, [
      { field: 'province', message: 'Select a valid province of Nepal' },
    ]);
  }
  const rawDistrict = cleanText(districtInput);
  if (!rawDistrict) {
    throw new AppError('Validation failed', 422, [
      { field: 'district', message: 'Select a district' },
    ]);
  }
  const district = resolveDistrict(rawDistrict, province);
  if (!district || !NEPAL_DISTRICTS[province].includes(district)) {
    const actualProvince = district ? DISTRICT_TO_PROVINCE[district] : null;
    throw new AppError('Validation failed', 422, [
      {
        field: 'district',
        message: actualProvince
          ? `${district} belongs to ${actualProvince} province, not ${province}`
          : `Select a valid district of ${province}`,
      },
    ]);
  }
  return { province, district };
}
