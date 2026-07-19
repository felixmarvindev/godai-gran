import type { PrismaClient } from "@prisma/client";

const WASENDER_WHATSAPP_PROVIDER_ID = "wasender_whatsapp_primary";
const META_WHATSAPP_PROVIDER_ID = "meta_whatsapp_primary";

/** Seed Phase 1 channel providers (idempotent). */
export async function seedChannelProviders(prisma: PrismaClient): Promise<void> {
  await prisma.channelProvider.upsert({
    where: { id: WASENDER_WHATSAPP_PROVIDER_ID },
    create: {
      id: WASENDER_WHATSAPP_PROVIDER_ID,
      channelType: "whatsapp",
      vendor: "wasender",
      priority: 1,
      region: "ke",
      webhookPath: "/v1/webhooks/whatsapp/wasender",
      isActive: true,
    },
    update: {
      isActive: true,
      webhookPath: "/v1/webhooks/whatsapp/wasender",
      priority: 1,
    },
  });

  await prisma.channelProvider.upsert({
    where: { id: META_WHATSAPP_PROVIDER_ID },
    create: {
      id: META_WHATSAPP_PROVIDER_ID,
      channelType: "whatsapp",
      vendor: "meta",
      priority: 2,
      region: "ke",
      webhookPath: "/v1/webhooks/whatsapp/meta",
      isActive: true,
    },
    update: {
      isActive: true,
      webhookPath: "/v1/webhooks/whatsapp/meta",
      priority: 2,
    },
  });

  await prisma.channelProvider.upsert({
    where: { id: "africas_talking_ussd" },
    create: {
      id: "africas_talking_ussd",
      channelType: "ussd",
      vendor: "africas_talking",
      priority: 1,
      region: "ke",
      webhookPath: "/v1/webhooks/ussd/africas-talking",
      isActive: true,
    },
    update: {
      isActive: true,
    },
  });

  await prisma.channelProvider.upsert({
    where: { id: "vaspro_sms" },
    create: {
      id: "vaspro_sms",
      channelType: "sms",
      vendor: "vaspro",
      priority: 1,
      region: "ke",
      isActive: true,
    },
    update: {
      isActive: true,
    },
  });
}
