import { Router } from "express";
import type { IdentityService } from "@godai/platform-kernel";
import { sendOtpSchema, verifyOtpSchema } from "@godai/platform-kernel";

export function createAuthRouter(identity: IdentityService): Router {
  const router = Router();

  router.post("/send-otp", async (req, res, next) => {
    try {
      const body = sendOtpSchema.parse(req.body);
      const result = await identity.sendOtp(body.msisdn);
      res.json({
        expiresIn: result.expiresInSeconds,
        ...(result.devOtp ? { devOtp: result.devOtp } : {}),
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/verify-otp", async (req, res, next) => {
    try {
      const body = verifyOtpSchema.parse(req.body);
      const token = await identity.verifyOtp(body.msisdn, body.otp);
      res.json({
        token: token.token,
        expiresIn: token.expiresIn,
        purpose: token.purpose,
        ...(token.role !== undefined ? { role: token.role } : {}),
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
