import { randomUUID } from "node:crypto";
import express from "express";
import { createOtpService, IdentityService, JwtService } from "@godai/platform-kernel";
import { createAfricasTalkingUssdAdapter } from "@godai/channels";
import { loadEnv, type Env } from "./env.js";
import { prisma } from "./prisma.js";
import { errorHandler } from "./middleware/error-handler.js";
import { createAuthRouter } from "./routes/auth.js";
import { createUsersRouter } from "./routes/users.js";
import { createUssdWebhooksRouter } from "./routes/webhooks-ussd.js";
import { createUssdEngine } from "./ussd/create-ussd-engine.js";
import type { UssdEngine } from "@godai/channels";

export interface CreateAppOptions {
  ussdEngine?: UssdEngine;
}

export function createApp(envOverride?: Partial<Env>, options?: CreateAppOptions) {
  const baseEnv = loadEnv();
  const env = { ...baseEnv, ...envOverride };
  const jwtService = new JwtService(env.JWT_SECRET);
  const otpService = createOtpService(env.REDIS_URL, env.NODE_ENV);
  const identity = new IdentityService(prisma, otpService, jwtService);
  const ussdEngine =
    options?.ussdEngine ?? createUssdEngine({ prisma, identity, redisUrl: env.REDIS_URL });

  const app = express();
  app.use(express.json());

  app.use((req, res, next) => {
    const correlationId = (req.header("x-correlation-id") as string | undefined) ?? randomUUID();
    res.setHeader("x-correlation-id", correlationId);
    next();
  });

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  const v1 = express.Router();
  v1.use("/auth", createAuthRouter(identity));
  v1.use("/users", createUsersRouter(identity, jwtService));
  v1.use("/webhooks/ussd", createUssdWebhooksRouter(ussdEngine, createAfricasTalkingUssdAdapter()));
  app.use("/v1", v1);

  app.use(errorHandler);
  return app;
}
