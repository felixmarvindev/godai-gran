import { randomUUID } from "node:crypto";
import express from "express";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(express.json());

app.use((req, res, next) => {
  const correlationId =
    (req.header("x-correlation-id") as string | undefined) ?? randomUUID();
  res.setHeader("x-correlation-id", correlationId);
  next();
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.listen(port, () => {
  console.log(JSON.stringify({ level: "info", message: "godai-api listening", port }));
});
