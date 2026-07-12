import { describe, expect, it, vi } from "vitest";
import { createVasproSmsAdapter, toVasproRecipient } from "./vaspro-adapter.js";

describe("toVasproRecipient", () => {
  it("converts E.164 to local 07 format", () => {
    expect(toVasproRecipient("+254712345678")).toBe("0712345678");
  });
});

describe("VasproSmsAdapter", () => {
  it("POSTs transactional payload to /v3/BulkSMS/api/create", async () => {
    const fetchImpl = vi.fn(async (): Promise<Response> =>
      Response.json({ messageId: "vp-1", status: "success" }, { status: 200 })
    );

    const adapter = createVasproSmsAdapter({
      apiKey: "test-key",
      senderId: "GRAN",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const result = await adapter.send({
      toMsisdn: "+254712345678",
      body: "Your OTP is 1234",
      uniqueId: "otp-1",
    });

    expect(result.providerMessageId).toBe("vp-1");
    expect(fetchImpl).toHaveBeenCalledOnce();
    const call = fetchImpl.mock.calls[0];
    expect(call).toBeDefined();
    expect(call![0]).toBe("https://api.vaspro.co.ke/v3/BulkSMS/api/create");
    const body = JSON.parse(String(call![1]?.body));
    expect(body).toMatchObject({
      apiKey: "test-key",
      shortCode: "GRAN",
      recipient: "0712345678",
      enqueue: 1,
      message: "Your OTP is 1234",
    });
  });
});
