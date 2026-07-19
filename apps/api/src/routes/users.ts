import { Router } from "express";
import {
  ForbiddenError,
  isAdminRole,
  normalizeMsisdn,
  registerUserSchema,
  type IdentityService,
  type JwtService,
} from "@godai/platform-kernel";
import {
  createAuthMiddleware,
  requireAccessToken,
  requireRegistrationToken,
} from "../middleware/auth.js";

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

  /**
   * S8-03 — profile lookup requires access JWT; self MSISDN or admin role only.
   * USSD/webhooks call IdentityService.getByMsisdn directly (not this route).
   */
  router.get("/:msisdn", auth, requireAccessToken, async (req, res, next) => {
    try {
      const msisdn = normalizeMsisdn(decodeURIComponent(req.params.msisdn));
      const isSelf = req.auth!.msisdn === msisdn;
      if (!isSelf && !isAdminRole(req.auth!.role)) {
        throw new ForbiddenError("You may only look up your own profile");
      }
      const user = await identity.getByMsisdn(msisdn);
      res.json(user);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
