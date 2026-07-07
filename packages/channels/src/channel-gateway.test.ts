import { describe, expect, it } from "vitest";
import type { ChannelGateway, OutboundMessage } from "@godai/channels";

describe("ChannelGateway", () => {
  it("mock adapter implements send contract", async () => {
    const mock: ChannelGateway = {
      async send(request: OutboundMessage) {
        return {
          providerMessageId: `mock-${request.idempotencyKey}`,
          status: "queued",
        };
      },
    };

    const result = await mock.send({
      idempotencyKey: "test-key",
      msisdn: "+254712345678",
      channel: "whatsapp",
      body: "Hello",
      priority: "transactional",
      correlationId: "corr-1",
    });

    expect(result.status).toBe("queued");
  });
});
