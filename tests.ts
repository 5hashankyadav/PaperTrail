import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "./app.ts";
import {
  addDays,
  describe,
  morning,
  change,
  stages,
  type Order,
} from "./rules.ts";
import seed from "./orders.json" with { type: "json" };
const orders = seed.map((o) => ({ ...o, version: 0 }) as Order);
test("skip weekends, count Jan 1 and exclude receipt", () => {
  assert.equal(addDays("2027-01-02", 1), "2027-01-04");
  assert.equal(addDays("2026-12-24", 10), "2027-01-07");
  assert.equal(addDays("2027-01-08", 3), "2027-01-13");
});
test("due today and two days out are at risk, closed orders exempt", () => {
  assert.deepEqual(
    orders.map((o) => describe(o).risk),
    [
      "Late",
      "At risk",
      "At risk",
      "On track",
      "Complete",
      "On track",
      "At risk",
      "At risk",
      "Late",
      "Late",
      "On track",
      "Late",
    ],
  );
});
test("morning includes early customer needs and both Priya orders", () => {
  assert.deepEqual(
    morning(orders.map(describe)).map((o) => o.reference.slice(-2)),
    ["09", "01", "12", "10", "02", "03", "07", "08", "11", "06"],
  );
});
test("only valid transitions at every stage", () => {
  for (const [i, stage] of stages.entries()) {
    const o = { ...orders[0], stage };
    assert.equal(change(o, "advance", null)?.stage, stages[i + 1]);
    const held = change(o, "hold", "test");
    if (stage === "DELIVERED") {
      assert.equal(held, null);
      continue;
    }
    const paused = { ...o, ...held } as Order;
    assert.equal(change(paused, "resume", null)?.stage, stage);
    assert.equal(change(paused, "hold", "another"), null);
    assert.equal(change(paused, "advance", null), null);
  }
});
test("direct API validation, stale writes, audit and private lookup", async (t) => {
  const server = createApp(":memory:").listen(0);
  t.after(() => {
    server.close();
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = "http://localhost:" + address.port + "/api/";
  const post = (path: string, data: object) =>
    fetch(base + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
  const move = (data: object) =>
    post("orders/PT-1003", {
      actor: "Jan",
      version: 0,
      action: "advance",
      ...data,
    });
  for (const data of [
    { actor: " " },
    { action: "resume" },
    { stage: "DELIVERED" },
    { action: "hold", reason: " " },
  ])
    assert.equal((await move(data)).status, 400);
  assert.equal(
    (await move({ action: "hold", reason: "internal" })).status,
    204,
  );
  assert.equal((await move({})).status, 409);
  const lookup = (email: string) =>
    post("track", { reference: "pt-1003", email });
  assert.equal((await lookup("wrong@example.com")).status, 404);
  assert.deepEqual(await (await lookup(" MEI.tanaka@example.com ")).json(), {
    stage: "ON_HOLD",
  });
  const { history } = await (await fetch(base + "orders")).json();
  assert.equal(history.length, 1);
  assert.equal(history[0].actor, "Jan");
  assert.equal(history[0].reason, "internal");
});
