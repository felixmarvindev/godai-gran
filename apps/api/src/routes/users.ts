import { Router } from "express";
import type { IdentityService, JwtService } from "@godai/platform-kernel";
import { registerUserSchema } from "@godai/platform-kernel";
import { createAuthMiddleware, requireRegistrationToken } from "../middleware/auth.js";

export function createUsersRouter(identity: IdentityService, jwtService: JwtService): Router {
  const router = Router();
  const auth = createAuthMiddleware(jwtService);

  router.post("/register", auth, requireRegistrationToken, async (req, res, next) => {
    try {
      const body = registerUserSchema.parse(req.body);
      const user = await identity.register(body, req.auth!.msisdn);
      res.status(201).json(user);
    } catch (error) {
      next(error);
    }
  });

  router.get("/:msisdn", async (req, res, next) => {
    try {
      const msisdn = decodeURIComponent(req.params.msisdn);
      const user = await identity.getByMsisdn(msisdn);
      res.json(user);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
