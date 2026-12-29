import express from "express";
import { DatabaseSync } from "node:sqlite";
import seed from "./orders.json" with { type: "json" };
import { change, describe, type Order } from "./rules.ts";

export function createApp(path: string) {
  const db = new DatabaseSync(path);
  db.exec(`CREATE TABLE IF NOT EXISTS orders(
 reference TEXT PRIMARY KEY,customerName TEXT,email TEXT,service TEXT,receivedOn TEXT,
 stage TEXT,stageSince TEXT,neededBy TEXT,heldFrom TEXT,holdReason TEXT,version INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY,reference TEXT REFERENCES orders(reference),
 previous TEXT,current TEXT,actor TEXT,reason TEXT,at TEXT DEFAULT CURRENT_TIMESTAMP);`);
  const insert = db.prepare(
    "INSERT OR IGNORE INTO orders VALUES(?,?,?,?,?,?,?,?,?,?,0)",
  );
  for (const o of seed)
    insert.run(
      o.reference,
      o.customerName,
      o.email.trim().toLowerCase(),
      o.service,
      o.receivedOn,
      o.stage,
      o.stageSince,
      o.neededBy,
      o.heldFrom,
      o.holdReason,
    );
  const app = express();
  app.use(express.json());
  app.use("/api", (_, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.post("/api/track", (req, res) => {
    const { reference, email } = req.body ?? {};
    const order =
      typeof reference === "string" &&
      typeof email === "string" &&
      db
        .prepare("SELECT stage FROM orders WHERE reference=? AND email=?")
        .get(reference.trim().toUpperCase(), email.trim().toLowerCase());
    if (!order) return res.sendStatus(404);
    res.json(order);
  });
  app.get("/api/orders", (_, res) => {
    const orders = db
      .prepare("SELECT * FROM orders ORDER BY reference")
      .all() as Order[];
    res.json({
      orders: orders.map(describe),
      history: db.prepare("SELECT * FROM history ORDER BY id DESC").all(),
    });
  });
  app.post("/api/orders/:ref", (req, res) => {
    const { actor, action, reason, version } = req.body ?? {};
    if (
      typeof actor !== "string" ||
      !actor.trim() ||
      Object.keys(req.body).some(
        (k) => !["actor", "action", "reason", "version"].includes(k),
      )
    )
      return res.sendStatus(400);
    const o = db
      .prepare("SELECT * FROM orders WHERE reference=?")
      .get(req.params.ref) as Order | undefined;
    if (!o) return res.sendStatus(404);
    if (o.version !== version) return res.sendStatus(409);
    const updated = change(o, action, reason);
    if (!updated) return res.sendStatus(400);
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = db
        .prepare(
          "UPDATE orders SET stage=?,stageSince=?,heldFrom=?,holdReason=?,version=? WHERE reference=? AND version=?",
        )
        .run(
          updated.stage,
          updated.stageSince,
          updated.heldFrom,
          updated.holdReason,
          updated.version,
          o.reference,
          version,
        );
      if (!result.changes) {
        db.exec("ROLLBACK");
        return res.sendStatus(409);
      }
      db.prepare(
        "INSERT INTO history(reference,previous,current,actor,reason) VALUES(?,?,?,?,?)",
      ).run(
        o.reference,
        o.stage,
        updated.stage,
        actor.trim(),
        updated.holdReason,
      );
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    res.sendStatus(204);
  });
  app.use(express.static("dist"));
  app.get("/track", (_, res) => res.sendFile("index.html", { root: "dist" }));
  return app;
}
