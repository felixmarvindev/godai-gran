import type { NextFunction, Request, Response } from "express";
import { JwtService, UnauthorizedError } from "@godai/platform-kernel";

export function createAuthMiddleware(jwtService: JwtService) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const header = req.header("authorization");
      if (!header?.startsWith("Bearer ")) {
        throw new UnauthorizedError("Missing bearer token");
      }
      const token = header.slice("Bearer ".length);
      req.auth = await jwtService.verifyToken(token);
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireRegistrationToken(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth || req.auth.purpose !== "registration") {
    next(new UnauthorizedError("Registration token required"));
    return;
  }
  next();
}

export function requireAccessToken(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth || req.auth.purpose !== "access") {
    next(new UnauthorizedError("Access token required"));
    return;
  }
  next();
}
