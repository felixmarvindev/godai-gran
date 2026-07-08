import {
  formatLocationLabel,
  normalizeLocationName,
  normalizeLocationSearchTerm,
} from "./location-normalize.js";

export const LOCATION_BROWSE_PAGE_SIZE = 6;
export const LOCATION_MAX_SEARCH_RESULTS = 6;
export const LOCATION_MIN_SEARCH_LENGTH = 2;
export const LOCATION_MAX_SEARCH_LENGTH = 30;

export interface LocationRecord {
  id: number;
  level: number;
  name: string;
  code: string | null;
  parentId: number | null;
}

export interface LocationMatch {
  id: number;
  name: string;
  code: string | null;
  label: string;
}

export type LocationSearchKind = "none" | "single" | "list" | "refine";

export interface LocationSearchResult {
  kind: LocationSearchKind;
  matches: LocationMatch[];
  hasMore: boolean;
}

export interface LocationDataSource {
  findCountyByCode(code: string): Promise<LocationRecord | null>;
  listByLevelAndParent(level: number, parentId: number | null): Promise<LocationRecord[]>;
}

function toMatch(record: LocationRecord): LocationMatch {
  return {
    id: record.id,
    name: record.name,
    code: record.code,
    label: formatLocationLabel(record),
  };
}

function emptyResult(): LocationSearchResult {
  return { kind: "none", matches: [], hasMore: false };
}

/** Parse county number input (1–47) to zero-padded DB code. */
export function parseCountyNumberInput(input: string): string | null {
  const trimmed = input.trim();
  if (!/^\d{1,2}$/.test(trimmed)) {
    return null;
  }
  const value = Number.parseInt(trimmed, 10);
  if (value < 1 || value > 47) {
    return null;
  }
  return String(value).padStart(3, "0");
}

function rankByNameSearch(records: LocationRecord[], rawTerm: string): LocationRecord[] {
  const term = normalizeLocationSearchTerm(rawTerm);
  if (term.length < LOCATION_MIN_SEARCH_LENGTH) {
    return [];
  }

  const scored = records
    .map((record) => {
      const normalizedName = normalizeLocationName(record.name);
      if (normalizedName.startsWith(term)) {
        return { record, score: 0 };
      }
      if (normalizedName.includes(term)) {
        return { record, score: 1 };
      }
      return null;
    })
    .filter((entry): entry is { record: LocationRecord; score: number } => entry !== null)
    .sort((a, b) => {
      if (a.score !== b.score) {
        return a.score - b.score;
      }
      return a.record.name.localeCompare(b.record.name);
    });

  return scored.map((entry) => entry.record);
}

function toSearchResult(matches: LocationRecord[]): LocationSearchResult {
  if (matches.length === 0) {
    return emptyResult();
  }
  if (matches.length === 1) {
    return { kind: "single", matches: [toMatch(matches[0]!)], hasMore: false };
  }
  if (matches.length <= LOCATION_MAX_SEARCH_RESULTS) {
    return {
      kind: "list",
      matches: matches.map(toMatch),
      hasMore: false,
    };
  }
  return {
    kind: "refine",
    matches: matches.slice(0, LOCATION_MAX_SEARCH_RESULTS).map(toMatch),
    hasMore: true,
  };
}

export class LocationSearchService {
  constructor(private readonly dataSource: LocationDataSource) {}

  async searchCounty(rawInput: string): Promise<LocationSearchResult> {
    const input = rawInput.trim();
    if (input.length === 0) {
      return emptyResult();
    }

    if (/^\d{1,2}$/.test(input)) {
      const code = parseCountyNumberInput(input);
      if (!code) {
        return emptyResult();
      }
      const county = await this.dataSource.findCountyByCode(code);
      if (!county) {
        return emptyResult();
      }
      return { kind: "single", matches: [toMatch(county)], hasMore: false };
    }

    if (input.length > LOCATION_MAX_SEARCH_LENGTH) {
      return emptyResult();
    }

    const counties = await this.dataSource.listByLevelAndParent(1, null);
    return toSearchResult(rankByNameSearch(counties, input));
  }

  async searchSubcounty(countyId: number, rawInput: string): Promise<LocationSearchResult> {
    return this.searchChildByName(2, countyId, rawInput);
  }

  async searchWard(subcountyId: number, rawInput: string): Promise<LocationSearchResult> {
    return this.searchChildByName(3, subcountyId, rawInput);
  }

  async browseCounties(page: number): Promise<LocationSearchResult> {
    return this.browseByLevel(1, null, page);
  }

  async browseSubcounties(countyId: number, page: number): Promise<LocationSearchResult> {
    return this.browseByLevel(2, countyId, page);
  }

  async browseWards(subcountyId: number, page: number): Promise<LocationSearchResult> {
    return this.browseByLevel(3, subcountyId, page);
  }

  private async searchChildByName(
    level: number,
    parentId: number,
    rawInput: string
  ): Promise<LocationSearchResult> {
    const input = rawInput.trim();
    if (input.length < LOCATION_MIN_SEARCH_LENGTH || input.length > LOCATION_MAX_SEARCH_LENGTH) {
      return emptyResult();
    }
    if (/^\d+$/.test(input)) {
      return emptyResult();
    }

    const children = await this.dataSource.listByLevelAndParent(level, parentId);
    return toSearchResult(rankByNameSearch(children, input));
  }

  private async browseByLevel(
    level: number,
    parentId: number | null,
    page: number
  ): Promise<LocationSearchResult> {
    const safePage = Math.max(0, page);
    const records = await this.dataSource.listByLevelAndParent(level, parentId);
    const offset = safePage * LOCATION_BROWSE_PAGE_SIZE;
    const slice = records.slice(offset, offset + LOCATION_BROWSE_PAGE_SIZE);

    if (slice.length === 0) {
      return emptyResult();
    }

    return {
      kind: "list",
      matches: slice.map(toMatch),
      hasMore: offset + LOCATION_BROWSE_PAGE_SIZE < records.length,
    };
  }
}
