"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AREA_UNIT_LABELS = exports.SQFT_PER_UNIT = void 0;
exports.toSquareFeet = toSquareFeet;
exports.fromSquareFeet = fromSquareFeet;
/**
 * Nepalese measurement units normalized to square feet (internal standard).
 * 1 Ropani = 16 Aana = 5476 sq ft
 * 1 Aana = 4 Paisa = 342.25 sq ft
 * 1 Paisa = 4 Daam = 85.5625 sq ft
 * 1 Bigha (Terai) = 20 Kattha = 65340 sq ft
 * 1 Kattha = 20 Dhur = 3267 sq ft
 * 1 sq m = 10.7639104167 sq ft
 */
exports.SQFT_PER_UNIT = {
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
function toSquareFeet(value, unit) {
    if (!Number.isFinite(value) || value <= 0) {
        throw new Error('Area value must be a positive number');
    }
    return Number((value * exports.SQFT_PER_UNIT[unit]).toFixed(4));
}
function fromSquareFeet(sqft, unit) {
    return Number((sqft / exports.SQFT_PER_UNIT[unit]).toFixed(4));
}
exports.AREA_UNIT_LABELS = {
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

