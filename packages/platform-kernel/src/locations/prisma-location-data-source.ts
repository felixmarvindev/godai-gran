import type { PrismaClient } from "@prisma/client";
import type { LocationDataSource, LocationRecord } from "./location-search-service.js";

export class PrismaLocationDataSource implements LocationDataSource {
  constructor(private readonly prisma: PrismaClient) {}

  async findCountyByCode(code: string): Promise<LocationRecord | null> {
    const location = await this.prisma.location.findUnique({ where: { code } });
    if (!location || location.level !== 1) {
      return null;
    }
    return location;
  }

  async listByLevelAndParent(level: number, parentId: number | null): Promise<LocationRecord[]> {
    return this.prisma.location.findMany({
      where: { level, parentId },
      orderBy: level === 1 ? { code: "asc" } : { name: "asc" },
    });
  }
}
