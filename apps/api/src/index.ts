import { randomUUID } from "node:crypto";
import express from "express";
import { createOtpService, IdentityService, JwtService } from "@godai/platform-kernel";
import { loadEnv } from "./env.js";
import { prisma } from "./prisma.js";
import { errorHandler } from "./middleware/error-handler.js";
import { createAuthRouter } from "./routes/auth.js";
import { createUsersRouter } from "./routes/users.js";

export function createApp() {
  const env = loadEnv();
  const jwtService = new JwtService(env.JWT_SECRET);
  const otpService = createOtpService(env.REDIS_URL, env.NODE_ENV);
  const identity = new IdentityService(prisma, otpService, jwtService);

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
  app.use("/v1", v1);

  app.use(errorHandler);
  return { app, env };
}

const { app, env } = createApp();
const port = env.PORT;

app.listen(port, () => {
  console.log(JSON.stringify({ level: "info", message: "godai-api listening", port }));
});
