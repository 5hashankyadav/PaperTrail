import express from "express";
import { timingSafeEqual } from "node:crypto";
import { createApp } from "./app.ts";

const port = Number(process.env.PORT ?? 3000);
const password = process.env.REVIEWER_PASSWORD;
const hosted = process.env.RENDER || process.env.NODE_ENV === "production";
if (hosted && !password?.trim())
  throw new Error("Set REVIEWER_PASSWORD before deploying");

const server = express();
server.get("/healthz", (_, res) => res.sendStatus(200));
if (password) {
  const expected = Buffer.from(
    "Basic " + Buffer.from("reviewer:" + password).toString("base64"),
  );
  server.use((req, res, next) => {
    if (
      (req.method === "GET" &&
        (req.path === "/track" || /^\/assets\/[\w.-]+$/.test(req.path))) ||
      (req.method === "POST" && req.path === "/api/track")
    )
      return next();
    res.set("Cache-Control", "no-store");
    const value = Buffer.from(req.get("Authorization") ?? "");
    if (value.length !== expected.length || !timingSafeEqual(value, expected)) {
      res.set("WWW-Authenticate", 'Basic realm="PaperTrail staff"');
      return res.sendStatus(401);
    }
    if (req.method === "POST" && !req.is("application/json"))
      return res.sendStatus(415);
    next();
  });
}
server.use(createApp(process.env.DB_FILE ?? "papertrail.sqlite"));
server.listen(port, hosted ? "0.0.0.0" : "127.0.0.1", () =>
  console.log("http://localhost:" + port),
);
