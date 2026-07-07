import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { PrismaClient } from "@prisma/client";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "data", "kenya");

/** Counties + sub-counties: https://github.com/kmacharia/kenyanCounties */
const COUNTY_CSV = "county.csv";
const SUBCOUNTY_CSV = "subcounties.csv";

/** Wards: https://github.com/samAricha/Counties-County-Sub-county-wards-in-Kenya */
const WARDS_CSV = "counties-constituencies-wards.csv";

interface WardRow {
  countyCode: string;
  constituency: string;
  ward: string;
}

function normalizeName(value: string): string {
  return value.trim().replace(/''/g, "'");
}

/** Case-insensitive match key; strips parentheticals (e.g. MVITA (MOMBASA) → MVITA). */
function locationMatchKey(name: string): string {
  return normalizeName(name)
    .toUpperCase()
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/[/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function padCountyCode(code: string): string {
  return code.trim().padStart(3, "0");
}

function parseCountyCsv(content: string): Array<{ code: string; name: string }> {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [rawCode, ...nameParts] = line.split(",");
      const code = padCountyCode(rawCode ?? "");
      const name = normalizeName(nameParts.join(","));
      return { code, name };
    });
}

function parseSubcountyCsv(
  content: string,
): Array<{ countyCode: string; name: string }> {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [rawCode, , subcountyName] = line.split(",");
      return {
        countyCode: padCountyCode(rawCode ?? ""),
        name: normalizeName(subcountyName ?? ""),
      };
    })
    .filter((row) => row.name.length > 0);
}

function parseWardsCsv(content: string): WardRow[] {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const rows: WardRow[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const parts = lines[i]?.split(",").map((part) => part.trim()) ?? [];
    if (parts.length < 4) continue;

    const rawCountyCode = parts[1];
    const constituency = parts[2];
    const ward = parts.slice(3).join(",").trim();

    if (!rawCountyCode || !constituency || !ward) continue;

    rows.push({
      countyCode: padCountyCode(rawCountyCode),
      constituency: normalizeName(constituency),
      ward: normalizeName(ward),
    });
  }

  return rows;
}

function subcountyMapKey(countyCode: string, name: string): string {
  return `${countyCode}:${locationMatchKey(name)}`;
}

export async function seedLocations(prisma: PrismaClient): Promise<{
  counties: number;
  subcounties: number;
  wards: number;
  constituenciesAdded: number;
}> {
  const counties = parseCountyCsv(
    readFileSync(join(dataDir, COUNTY_CSV), "utf8"),
  );
  const subcounties = parseSubcountyCsv(
    readFileSync(join(dataDir, SUBCOUNTY_CSV), "utf8"),
  );
  const wards = parseWardsCsv(readFileSync(join(dataDir, WARDS_CSV), "utf8"));

  const countyIdByCode = new Map<string, number>();

  for (const county of counties) {
    const existing = await prisma.location.findFirst({
      where: { level: 1, code: county.code },
    });

    const record = existing
      ? await prisma.location.update({
          where: { id: existing.id },
          data: { name: county.name },
        })
      : await prisma.location.create({
          data: {
            level: 1,
            code: county.code,
            name: county.name,
          },
        });

    countyIdByCode.set(county.code, record.id);
  }

  await prisma.location.deleteMany({ where: { level: 3 } });
  await prisma.location.deleteMany({ where: { level: 2 } });

  const subcountyIdByKey = new Map<string, number>();

  for (const subcounty of subcounties) {
    const countyId = countyIdByCode.get(subcounty.countyCode);
    if (!countyId) continue;

    const record = await prisma.location.create({
      data: {
        level: 2,
        name: subcounty.name,
        parentId: countyId,
      },
    });

    subcountyIdByKey.set(
      subcountyMapKey(subcounty.countyCode, subcounty.name),
      record.id,
    );
  }

  let constituenciesAdded = 0;

  for (const row of wards) {
    const key = subcountyMapKey(row.countyCode, row.constituency);
    if (subcountyIdByKey.has(key)) continue;

    const countyId = countyIdByCode.get(row.countyCode);
    if (!countyId) continue;

    const record = await prisma.location.create({
      data: {
        level: 2,
        name: row.constituency,
        parentId: countyId,
      },
    });

    subcountyIdByKey.set(key, record.id);
    constituenciesAdded += 1;
  }

  const wardCreates: Array<{ level: number; name: string; parentId: number }> =
    [];

  for (const row of wards) {
    const parentId = subcountyIdByKey.get(
      subcountyMapKey(row.countyCode, row.constituency),
    );
    if (!parentId) continue;

    wardCreates.push({
      level: 3,
      name: row.ward,
      parentId,
    });
  }

  const chunkSize = 500;
  for (let i = 0; i < wardCreates.length; i += chunkSize) {
    await prisma.location.createMany({
      data: wardCreates.slice(i, i + chunkSize),
    });
  }

  return {
    counties: counties.length,
    subcounties: subcounties.length,
    wards: wardCreates.length,
    constituenciesAdded,
  };
}
