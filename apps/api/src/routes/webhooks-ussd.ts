import { Router, type Response } from "express";
import express from "express";
import { ValidationError } from "@godai/platform-kernel";
import type { AfricasTalkingUssdAdapter, UssdEngine } from "@godai/channels";

function correlationIdFrom(res: Response): string {
  return (res.getHeader("x-correlation-id") as string | undefined) ?? "unknown";
}

function ussdEnd(message: string): string {
  return `END ${message}`;
}

export function createUssdWebhooksRouter(
  engine: UssdEngine,
  adapter: AfricasTalkingUssdAdapter
): Router {
  const router = Router();
  router.use(express.urlencoded({ extended: false }));

  router.post("/africas-talking", async (req, res) => {
    const correlationId = correlationIdFrom(res);
    res.type("text/plain");

    try {
      const inbound = adapter.parseInbound(req.body);
      console.info(
        JSON.stringify({
          level: "info",
          message: "ussd webhook received",
          correlationId,
          provider: "africas-talking",
          sessionId: inbound.sessionId,
          serviceCode: inbound.serviceCode,
        })
      );

      const outbound = await engine.handle(inbound);
      const body = adapter.formatOutbound(outbound);

      console.info(
        JSON.stringify({
          level: "info",
          message: "ussd webhook responded",
          correlationId,
          provider: "africas-talking",
          sessionId: inbound.sessionId,
          continueSession: outbound.continueSession,
        })
      );

      res.status(200).send(body);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error(
        JSON.stringify({
          level: "error",
          message: "ussd webhook failed",
          correlationId,
          provider: "africas-talking",
          error: message,
        })
      );

      if (error instanceof ValidationError) {
        res.status(200).send(ussdEnd("Invalid request."));
        return;
      }

      res.status(200).send(ussdEnd("Service temporarily unavailable. Try again."));
    }
  });

  return router;
}
