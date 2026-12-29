/**
 * Official 77 districts of Nepal grouped by their province.
 * Province-first cascading dropdowns use this map so only the selected province's
 * districts are ever shown. Keep in sync with backend/src/utils/locations.ts.
 */
export const NEPAL_PROVINCES = [
  'Bagmati', 'Gandaki', 'Koshi', 'Madhesh', 'Lumbini', 'Karnali', 'Sudurpashchim',
];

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

export function canonicalProvince(value?: string | null): string {
  const raw = (value ?? '').trim().toLowerCase().replace(/\s+province$/, '');
  if (!raw) return '';
  return NEPAL_PROVINCES.find((p) => p.toLowerCase() === raw) ?? '';
}

export function canonicalDistrict(value?: string | null, provinceHint?: string | null): string {
  const raw = (value ?? '').trim().replace(/\s+/g, ' ');
  if (!raw) return '';
  const lower = raw.toLowerCase();
  const prov = canonicalProvince(provinceHint);
  if (lower === 'nawalparasi') {
    if (prov === 'Lumbini') return 'Nawalparasi East';
    if (prov === 'Gandaki') return 'Nawalpur';
    return '';
  }
  if (lower === 'rukum') {
    if (prov === 'Lumbini') return 'Rukum East';
    if (prov === 'Karnali') return 'Rukum West';
    return '';
  }
  return ALIAS_TO_CANONICAL[lower] ?? '';
}

export function provinceOfDistrict(district?: string | null): string {
  const canonical = canonicalDistrict(district);
  return canonical ? DISTRICT_TO_PROVINCE[canonical] ?? '' : '';
}

export function districtsForProvince(province?: string | null): string[] {
  const canonical = canonicalProvince(province);
  return canonical ? [...(NEPAL_DISTRICTS[canonical] ?? [])] : [];
}

/**
 * Districts for a province, preserving a saved legacy/custom district value on edit forms
 * so existing listings never lose their stored district silently.
 */
export function districtOptionsFor(province: string, currentDistrict?: string): string[] {
  const list = districtsForProvince(province);
  const current = (currentDistrict ?? '').trim();
  if (current && !list.includes(current)) {
    const owner = provinceOfDistrict(current);
    if (!owner || owner === canonicalProvince(province)) list.push(current);
  }
  return list;
}
