import type { NextFunction, Request, Response } from "express";
import {
  ForbiddenError,
  UnauthorizedError,
  isAdminRole,
  isConsoleRole,
} from "@godai/platform-kernel";

/**
 * Production gate used by admin/manual ops (S4-07 / S6-10+).
 * Non-production: access JWT only (caller still applies auth middleware).
 * Production: also requires `x-lesson-dispatch-key` === LESSON_DISPATCH_KEY.
 */
export function requireAdminDispatchKey(deps: {
  nodeEnv: string;
  dispatchKey?: string;
}): (req: Request, _res: Response, next: NextFunction) => void {
  return (req, _res, next) => {
    if (deps.nodeEnv === "production") {
      if (!deps.dispatchKey) {
        next(new UnauthorizedError("Admin dispatch is not configured for production"));
        return;
      }
      const key = req.header("x-lesson-dispatch-key");
      if (key !== deps.dispatchKey) {
        next(new UnauthorizedError("Invalid lesson dispatch key"));
        return;
      }
    }
    next();
  };
}

/**
 * S8-02 — require access JWT with `role=admin` (from `users.user_type`).
 * Use after `createAuthMiddleware` + `requireAccessToken` on full-admin `/v1/admin/*`.
 */
export function requireAdminRole(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth || req.auth.purpose !== "access") {
    next(new UnauthorizedError("Access token required"));
    return;
  }
  if (!isAdminRole(req.auth.role)) {
    next(new ForbiddenError("Admin role required"));
    return;
  }
  next();
}

/**
 * S10-04 — require access JWT with `role=admin` or `role=field_agent`.
 * Cohort routes still scope field agents to assigned learners.
 */
export function requireConsoleRole(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth || req.auth.purpose !== "access") {
    next(new UnauthorizedError("Access token required"));
    return;
  }
  if (!isConsoleRole(req.auth.role)) {
    next(new ForbiddenError("Console role required"));
    return;
  }
  next();
}
