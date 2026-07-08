import { describe, expect, it } from "vitest";
import { formatLocationLabel, normalizeLocationName } from "./location-normalize.js";
import { parseCountyNumberInput } from "./location-search-service.js";
import { LocationSearchService, type LocationRecord } from "./location-search-service.js";

class InMemoryLocationDataSource {
  constructor(private readonly records: LocationRecord[]) {}

  async findCountyByCode(code: string): Promise<LocationRecord | null> {
    return this.records.find((r) => r.level === 1 && r.code === code) ?? null;
  }

  async listByLevelAndParent(level: number, parentId: number | null): Promise<LocationRecord[]> {
    return this.records
      .filter((r) => r.level === level && r.parentId === parentId)
      .sort((a, b) => {
        if (level === 1 && a.code && b.code) {
          return a.code.localeCompare(b.code);
        }
        return a.name.localeCompare(b.name);
      });
  }
}

const fixture: LocationRecord[] = [
  { id: 1, level: 1, name: "Mombasa", code: "001", parentId: null },
  { id: 21, level: 1, name: "Murang'a", code: "021", parentId: null },
  { id: 30, level: 1, name: "Kisii", code: "030", parentId: null },
  { id: 31, level: 1, name: "Kilifi", code: "031", parentId: null },
  { id: 2101, level: 2, name: "KANDARA", code: null, parentId: 21 },
  { id: 2102, level: 2, name: "KIGUMO", code: null, parentId: 21 },
  { id: 210101, level: 3, name: "Ithanga", code: null, parentId: 2101 },
];

describe("location-normalize", () => {
  it("normalizes apostrophes and case", () => {
    expect(normalizeLocationName("Murang'a")).toBe("muranga");
    expect(normalizeLocationName("  KI  ")).toBe("ki");
  });

  it("parses county numbers 1–47", () => {
    expect(parseCountyNumberInput("21")).toBe("021");
    expect(parseCountyNumberInput("9")).toBe("009");
    expect(parseCountyNumberInput("48")).toBeNull();
    expect(parseCountyNumberInput("0")).toBeNull();
  });

  it("formats county labels", () => {
    expect(formatLocationLabel({ name: "Murang'a", code: "021" })).toBe("21 Murang'a");
  });
});

describe("LocationSearchService", () => {
  const service = new LocationSearchService(new InMemoryLocationDataSource(fixture));

  it("TC-25: county number 21 → Murang'a", async () => {
    const result = await service.searchCounty("21");
    expect(result.kind).toBe("single");
    expect(result.matches[0]?.label).toBe("21 Murang'a");
    expect(result.matches[0]?.id).toBe(21);
  });

  it("TC-26: invalid county number 48 → no match", async () => {
    const result = await service.searchCounty("48");
    expect(result.kind).toBe("none");
  });

  it("TC-21: name muranga → single Murang'a match", async () => {
    const result = await service.searchCounty("muranga");
    expect(result.kind).toBe("single");
    expect(result.matches[0]?.name).toBe("Murang'a");
  });

  it("TC-22: name ki → multiple counties", async () => {
    const result = await service.searchCounty("ki");
    expect(result.kind).toBe("list");
    expect(result.matches.length).toBeGreaterThan(1);
    expect(result.matches.map((m) => m.name)).toEqual(expect.arrayContaining(["Kisii", "Kilifi"]));
  });

  it("TC-23: name zzzz → no results", async () => {
    const result = await service.searchCounty("zzzz");
    expect(result.kind).toBe("none");
  });

  it("TC-24: sub-county search scoped to county parent", async () => {
    const result = await service.searchSubcounty(21, "kand");
    expect(result.kind).toBe("single");
    expect(result.matches[0]?.name).toBe("KANDARA");

    const otherCounty = await service.searchSubcounty(1, "kand");
    expect(otherCounty.kind).toBe("none");
  });

  it("searches ward under sub-county", async () => {
    const result = await service.searchWard(2101, "ith");
    expect(result.kind).toBe("single");
    expect(result.matches[0]?.name).toBe("Ithanga");
  });

  it("browse counties paginates with hasMore", async () => {
    const page0 = await service.browseCounties(0);
    expect(page0.matches).toHaveLength(4);
    expect(page0.hasMore).toBe(false);

    const bigFixture = new LocationSearchService(
      new InMemoryLocationDataSource(
        Array.from({ length: 8 }, (_, i) => ({
          id: i + 1,
          level: 1,
          name: `County ${i + 1}`,
          code: String(i + 1).padStart(3, "0"),
          parentId: null,
        }))
      )
    );
    const first = await bigFixture.browseCounties(0);
    expect(first.matches).toHaveLength(6);
    expect(first.hasMore).toBe(true);

    const second = await bigFixture.browseCounties(1);
    expect(second.matches).toHaveLength(2);
    expect(second.hasMore).toBe(false);
  });
});
