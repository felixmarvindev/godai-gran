import type { AuthTokenPayload } from "@godai/platform-kernel";

declare module "express-serve-static-core" {
  interface Request {
    auth?: AuthTokenPayload;
  }
}
