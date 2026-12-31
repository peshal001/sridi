"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NEPAL_DISTRICTS = exports.NEPAL_PROVINCES = void 0;
exports.normalizeProvince = normalizeProvince;
exports.provinceOfDistrict = provinceOfDistrict;
exports.resolveDistrict = resolveDistrict;
exports.districtBelongsToProvince = districtBelongsToProvince;
exports.districtMatchValues = districtMatchValues;
exports.validateLocationPair = validateLocationPair;
const errors_1 = require("./errors");
/**
 * Official 77 districts of Nepal grouped under their 7 provinces.
 * - Nawalpur is the Gandaki district (also known as Nawalparasi West / Paschim Nawalparasi).
 * - Nawalparasi East is in Lumbini (also known as Purba Nawalparasi / Parasi).
 * - Rukum East is in Lumbini; Rukum West is in Karnali.
 * - Gorkha belongs to Gandaki (not Bagmati); Chitwan belongs to Bagmati.
 */
exports.NEPAL_PROVINCES = [
    'Bagmati',
    'Gandaki',
    'Koshi',
    'Madhesh',
    'Lumbini',
    'Karnali',
    'Sudurpashchim',
];
exports.NEPAL_DISTRICTS = {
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
const DISTRICT_TO_PROVINCE = {};
for (const [province, districts] of Object.entries(exports.NEPAL_DISTRICTS)) {
    for (const district of districts)
        DISTRICT_TO_PROVINCE[district] = province;
}
/** Lowercase alternate spellings / legacy names mapped to canonical district names. */
const ALIAS_TO_CANONICAL = (() => {
    const map = {};
    for (const districts of Object.values(exports.NEPAL_DISTRICTS)) {
        for (const d of districts)
            map[d.toLowerCase()] = d;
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
const cleanText = (value) => (value ?? '').trim().replace(/\s+/g, ' ');
function normalizeProvince(value) {
    const raw = cleanText(value).toLowerCase().replace(/\s+province$/, '');
    if (!raw)
        return null;
    const match = exports.NEPAL_PROVINCES.find((p) => p.toLowerCase() === raw);
    return match ?? null;
}
function provinceOfDistrict(district, provinceHint) {
    const canonical = resolveDistrict(district, provinceHint);
    return canonical ? DISTRICT_TO_PROVINCE[canonical] ?? null : null;
}
function resolveDistrict(district, provinceHint) {
    const raw = cleanText(district);
    if (!raw)
        return null;
    const lower = raw.toLowerCase();
    const prov = normalizeProvince(provinceHint);
    if (lower === 'nawalparasi') {
        if (prov === 'Lumbini')
            return 'Nawalparasi East';
        if (prov === 'Gandaki')
            return 'Nawalpur';
        return null;
    }
    if (lower === 'rukum') {
        if (prov === 'Lumbini')
            return 'Rukum East';
        if (prov === 'Karnali')
            return 'Rukum West';
        return null;
    }
    return ALIAS_TO_CANONICAL[lower] ?? null;
}
function districtBelongsToProvince(district, province) {
    const canonical = resolveDistrict(district, province);
    return Boolean(canonical && exports.NEPAL_DISTRICTS[province]?.includes(canonical));
}
/**
 * Values to match against the `district` column so canonical names also match
 * legacy rows stored under alternate spellings (e.g. "Kavre", "Nawalparasi West").
 */
function districtMatchValues(input, provinceHint) {
    const raw = cleanText(input);
    const lower = raw.toLowerCase();
    const values = new Set();
    if (raw)
        values.add(raw);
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
            if (target === canonical && alias !== canonical.toLowerCase())
                values.add(alias);
        }
    }
    return Array.from(values);
}
/**
 * Validates and canonicalizes a required province + district pair for listings.
 * Throws HTTP 422 with field-level errors on mismatch so bad combinations never enter search indexes.
 */
function validateLocationPair(provinceInput, districtInput) {
    const province = normalizeProvince(provinceInput);
    if (!province) {
        throw new errors_1.AppError('Validation failed', 422, [
            { field: 'province', message: 'Select a valid province of Nepal' },
        ]);
    }
    const rawDistrict = cleanText(districtInput);
    if (!rawDistrict) {
        throw new errors_1.AppError('Validation failed', 422, [
            { field: 'district', message: 'Select a district' },
        ]);
    }
    const district = resolveDistrict(rawDistrict, province);
    if (!district || !exports.NEPAL_DISTRICTS[province].includes(district)) {
        const actualProvince = district ? DISTRICT_TO_PROVINCE[district] : null;
        throw new errors_1.AppError('Validation failed', 422, [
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

