import { describe, expect, it } from "vitest";
import express from "express";
import { randomUUID } from "node:crypto";
import request from "supertest";
import {
  createAfricasTalkingUssdAdapter,
  createRegistrationEntryResolver,
  MemoryUssdSessionStore,
  RegistrationUssdHandler,
  SCREEN1_PROMPT,
  UssdEngine,
  type UssdRegistrationIdentityPort,
} from "@godai/channels";
import { LocationSearchService, type LocationRecord } from "@godai/platform-kernel";
import { createApp } from "./app.js";
import { createUssdWebhooksRouter } from "./routes/webhooks-ussd.js";

class InMemoryLocationDataSource {
  constructor(private readonly records: LocationRecord[]) {}

  async findCountyByCode(code: string): Promise<LocationRecord | null> {
    return this.records.find((r) => r.level === 1 && r.code === code) ?? null;
  }

  async listByLevelAndParent(level: number, parentId: number | null): Promise<LocationRecord[]> {
    return this.records.filter((r) => r.level === level && r.parentId === parentId);
  }
}

const mockIdentity: UssdRegistrationIdentityPort = {
  sendRegistrationOtp: async () => {},
  verifyOtpAndRegister: async () => ({ userId: "user-test" }),
};

function createTestUssdEngine(): UssdEngine {
  return new UssdEngine({
    sessions: new MemoryUssdSessionStore(),
    entryResolver: createRegistrationEntryResolver(),
    handlers: [
      new RegistrationUssdHandler(
        new LocationSearchService(new InMemoryLocationDataSource([])),
        mockIdentity
      ),
    ],
  });
}

describe("POST /v1/webhooks/ussd/africas-talking", () => {
  it("returns 200 text/plain CON on first dial", async () => {
    const app = createApp({ NODE_ENV: "test" }, { ussdEngine: createTestUssdEngine() });

    const res = await request(app)
      .post("/v1/webhooks/ussd/africas-talking")
      .set("Content-Type", "application/x-www-form-urlencoded")
      .send("sessionId=at-sess-1&phoneNumber=%2B254712345678&serviceCode=%2A384%23&text=")
      .expect(200);

    expect(res.headers["content-type"]).toMatch(/text\/plain/);
    expect(res.text).toBe(`CON ${SCREEN1_PROMPT}`);
    expect(res.headers["x-correlation-id"]).toBeTruthy();
  });

  it("returns END when user declines registration", async () => {
    const app = createApp({ NODE_ENV: "test" }, { ussdEngine: createTestUssdEngine() });

    await request(app).post("/v1/webhooks/ussd/africas-talking").type("form").send({
      sessionId: "at-sess-2",
      phoneNumber: "+254712345679",
      serviceCode: "*384#",
      text: "",
    });

    const res = await request(app)
      .post("/v1/webhooks/ussd/africas-talking")
      .type("form")
      .send({
        sessionId: "at-sess-2",
        phoneNumber: "+254712345679",
        serviceCode: "*384#",
        text: "2",
      })
      .expect(200);

    expect(res.text).toMatch(/^END /);
    expect(res.text).toContain("cancelled");
  });

  it("echoes inbound x-correlation-id on response", async () => {
    const adapter = createAfricasTalkingUssdAdapter();
    const app = expressAppWithRouter(createTestUssdEngine(), adapter);

    const res = await request(app)
      .post("/v1/webhooks/ussd/africas-talking")
      .set("x-correlation-id", "corr-ussd-123")
      .type("form")
      .send({
        sessionId: "at-sess-3",
        phoneNumber: "+254712345680",
        serviceCode: "*384#",
        text: "",
      })
      .expect(200);

    expect(res.headers["x-correlation-id"]).toBe("corr-ussd-123");
  });

  it("returns END for invalid payload", async () => {
    const app = createApp({ NODE_ENV: "test" }, { ussdEngine: createTestUssdEngine() });

    const res = await request(app)
      .post("/v1/webhooks/ussd/africas-talking")
      .type("form")
      .send({ phoneNumber: "+254712345681" })
      .expect(200);

    expect(res.text).toBe("END Invalid request.");
  });
});

function expressAppWithRouter(
  engine: UssdEngine,
  adapter: ReturnType<typeof createAfricasTalkingUssdAdapter>
) {
  const app = express();
  app.use((req, res, next) => {
    const correlationId = (req.header("x-correlation-id") as string | undefined) ?? randomUUID();
    res.setHeader("x-correlation-id", correlationId);
    next();
  });
  app.use("/v1/webhooks/ussd", createUssdWebhooksRouter(engine, adapter));
  return app;
}
