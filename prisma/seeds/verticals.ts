import type { PrismaClient } from "@prisma/client";

export const FARM_OPS_SLUG = "farm-ops";

export async function seedVerticals(prisma: PrismaClient): Promise<string> {
  const vertical = await prisma.vertical.upsert({
    where: { slug: FARM_OPS_SLUG },
    update: { name: "Farm Ops", active: true },
    create: {
      slug: FARM_OPS_SLUG,
      name: "Farm Ops",
      active: true,
      menuConfigJson: { ussdLabel: "Run Business" },
    },
  });

  return vertical.id;
}
