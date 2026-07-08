import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "@godai/platform-kernel";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- Express error handler arity
  _next: NextFunction
): void {
  const correlationId = res.getHeader("x-correlation-id") as string;

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request body",
        correlationId,
        details: err.flatten(),
      },
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        correlationId,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }

  console.error(JSON.stringify({ level: "error", message: "Unhandled error", correlationId, err }));
  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "Internal server error",
      correlationId,
    },
  });
}
