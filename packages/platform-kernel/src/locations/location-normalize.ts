/** Normalize location names for USSD search (case, apostrophes, whitespace). */
export function normalizeLocationName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[''`’-]/g, "")
    .replace(/\s+/g, " ");
}

/** Normalize user search input per USSD location rules. */
export function normalizeLocationSearchTerm(term: string): string {
  return normalizeLocationName(term);
}

/** Display county code without leading zeros (021 → 21). */
export function formatCountyCode(code: string): string {
  return String(parseInt(code, 10));
}

export function formatLocationLabel(record: { name: string; code: string | null }): string {
  if (record.code) {
    return `${formatCountyCode(record.code)} ${record.name}`;
  }
  return record.name;
}
