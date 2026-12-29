import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  CalendarDays,
  Sunrise,
  Search,
  ChevronRight,
  Pause,
  Clock3,
  CircleAlert,
  Inbox,
  ArrowUpRight,
  X,
  Check,
  FileText,
  Stamp,
  Fingerprint,
} from "lucide-react";
import { today, stages, next, morning, type Row } from "./rules.ts";
import "./style.css";
const labels = {
  RECEIVED: "Received",
  DOCS_CHECKED: "Documents checked",
  SUBMITTED: "Submitted",
  ISSUED: "Issued",
  DELIVERED: "Delivered",
  ON_HOLD: "On hold",
};
const services = {
  POLICE_CERT: "Police certificate",
  APOSTILLE: "Apostille",
  FINGERPRINT: "Fingerprinting",
};
const messages = {
  RECEIVED: "We received your order and will review your documents.",
  DOCS_CHECKED: "We checked your documents and are preparing your application.",
  SUBMITTED: "Your application is with the issuing authority for review.",
  ISSUED: "Your document is ready for delivery.",
  DELIVERED: "Your document has been delivered.",
  ON_HOLD:
    "Your order is paused. Please contact our support team for help with the next step.",
};
type Stage = keyof typeof labels;
type Entry = {
  id: number;
  reference: string;
  previous: Stage;
  current: Stage;
  actor: string;
  reason: string;
  at: string;
};
const date = (s: string) =>
  new Date(s).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const post = (url: string, body: object) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
function Track() {
  const [stage, set] = useState<Stage>();
  const [error, fail] = useState("");
  return (
    <form
      className="track"
      onChange={() => {
        set(undefined);
        fail("");
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = Object.fromEntries(new FormData(form));
        try {
          const response = await post("/api/track", data);
          if (
            JSON.stringify(data) !==
            JSON.stringify(Object.fromEntries(new FormData(form)))
          )
            return;
          if (!response.ok)
            return fail("No matching order. Check both details.");
          set((await response.json()).stage);
        } catch {
          fail("Connection failed. Try again.");
        }
      }}
    >
      <h1>Track your order</h1>
      <p>Enter the details from your confirmation email.</p>
      <label>
        Order reference
        <input required name="reference" placeholder="PT-1001" />
      </label>
      <label>
        Email address
        <input required type="email" name="email" />
      </label>
      <button className="primary">Check status</button>
      <section aria-live="polite">
        {error}
        {stage && (
          <>
            <h2>{labels[stage]}</h2>
            {messages[stage]}
          </>
        )}
      </section>
    </form>
  );
}
function Dashboard() {
  const [orders, load] = useState<Row[]>([]),
    [history, log] = useState<Entry[]>([]);
  const [filter, choose] = useState(""),
    [stage, pick] = useState(""),
    [query, search] = useState(""),
    [focus, toggle] = useState(false);
  const [ref, open] = useState(""),
    [actor, name] = useState(""),
    [holding, hold] = useState(false),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  async function refresh() {
    const data = await (await fetch("/api/orders")).json();
    load(data.orders);
    log(data.history);
  }
  useEffect(() => {
    refresh().catch(() => fail("Unable to load orders. Refresh to retry."));
  }, []);
  function select(id: string) {
    open(id);
    hold(false);
    fail("");
  }
  const current = orders.find((o) => o.reference === ref);
  const matches = (o: Row, key: string) =>
    !key || o.risk === key || o.stage === key;
  const visible = (focus ? morning(orders) : orders).filter(
    (o) =>
      matches(o, filter) &&
      matches(o, stage) &&
      (o.reference + " " + o.customerName)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const cards = [
    ["", "All orders", Inbox],
    ["Late", "Late", CircleAlert],
    ["At risk", "At risk", Clock3],
    ["ON_HOLD", "On hold", Pause],
  ] as const;
  function reset() {
    choose("");
    pick("");
    search("");
  }
  return (
    <main>
      <div className="line">
        <h1>Orders</h1>
        <span>
          <CalendarDays />
          {new Date(today).toLocaleDateString("en-GB", {
            weekday: "long",
            timeZone: "UTC",
          })}
          , {date(today)}
        </span>
      </div>
      <div className="cards">
        {cards.map(([key, title, Icon]) => (
          <button
            key={key}
            aria-pressed={!focus && filter === key}
            onClick={() => {
              reset();
              toggle(false);
              choose(key);
            }}
          >
            <i>
              <Icon />
            </i>
            <div>
              {title}
              <strong>{orders.filter((o) => matches(o, key)).length}</strong>
            </div>
          </button>
        ))}
      </div>
      <article>
        <div className="tabs">
          <button
            aria-pressed={!focus}
            onClick={() => {
              toggle(false);
              reset();
            }}
          >
            All orders
          </button>
          <button
            aria-pressed={focus}
            onClick={() => {
              toggle(true);
              reset();
            }}
          >
            <Sunrise />
            Morning 10
          </button>
        </div>
        {focus && (
          <aside>
            Ranked by the earlier of the due date and customer need. Ties go to
            orders waiting longest in their stage.
          </aside>
        )}
        <div className="tools">
          <span>
            <Search />
            <input
              aria-label="Search"
              placeholder="Search by name or reference"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </span>
          <select
            aria-label="Stage"
            value={stage}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="">All stages</option>
            {Object.entries(labels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select
            aria-label="Status"
            value={filter}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">All statuses</option>
            {["Late", "At risk", "On track", "Complete"].map((k) => (
              <option key={k}>{k}</option>
            ))}
            <option value="ON_HOLD">On hold</option>
          </select>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Reference",
                  "Customer",
                  "Service",
                  "Stage",
                  "Due date",
                  focus ? "Prioritized by" : "Status",
                  "",
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((o) => {
                const Icon = {
                  POLICE_CERT: FileText,
                  APOSTILLE: Stamp,
                  FINGERPRINT: Fingerprint,
                }[o.service];
                return (
                  <tr key={o.reference} onClick={() => select(o.reference)}>
                    <td>
                      <button>{o.reference}</button>
                    </td>
                    <td>{o.customerName}</td>
                    <td>
                      <span>
                        <Icon />
                        {services[o.service]}
                      </span>
                    </td>
                    <td>
                      <span className={o.stage}>
                        {o.stage === "ON_HOLD" ? (
                          <Pause />
                        ) : o.stage === "DELIVERED" ? (
                          <Check />
                        ) : (
                          <b
                            style={{
                              background:
                                "linear-gradient(to right,#5067bc " +
                                (stages.indexOf(o.stage) + 1) * 20 +
                                "%,#dee3f1 0)",
                            }}
                          />
                        )}
                        {labels[o.stage]}
                      </span>
                    </td>
                    <td>{date(o.due)}</td>
                    <td>
                      {focus && (
                        <small>
                          {o.priority === o.due ? "Due" : "Needed"}{" "}
                          {date(o.priority)}
                        </small>
                      )}
                      <em data-status={o.risk}>{o.risk}</em>
                    </td>
                    <td>
                      <ChevronRight />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!visible.length && (
          <p style={{ padding: 20 }}>
            No matching orders. <button onClick={reset}>Clear filters</button>
          </p>
        )}
      </article>
      {!current && error}
      {current && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => select("")}
        >
          <div className="line">
            <h2>{ref}</h2>
            <button aria-label="Close" onClick={() => select("")}>
              <X />
            </button>
          </div>
          <h3>{current.customerName}</h3>
          {services[current.service]} · Received {date(current.receivedOn)}
          <p>
            Due {date(current.due)}{" "}
            {current.neededBy && " · Needed " + date(current.neededBy)}
          </p>
          <aside>
            {labels[current.stage]} since {date(current.stageSince)}
            {current.heldFrom && (
              <p>
                Paused at {labels[current.heldFrom]} ·{" "}
                {current.holdReason || "Reason missing at import"}
              </p>
            )}
          </aside>
          {next(current) && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                lock(true);
                const action = holding
                  ? "hold"
                  : current.heldFrom
                    ? "resume"
                    : "advance";
                const reason = new FormData(e.currentTarget).get("reason");
                try {
                  const response = await post("/api/orders/" + ref, {
                    action,
                    actor,
                    reason,
                    version: current.version,
                  });
                  await refresh();
                  hold(false);
                  fail(
                    response.ok
                      ? ""
                      : response.status === 409
                        ? "Order changed. Review before retrying."
                        : "Check your name and hold reason.",
                  );
                } catch {
                  fail("Connection error. Refresh before retrying.");
                } finally {
                  lock(false);
                }
              }}
            >
              <label>
                Your name
                <input
                  required
                  pattern=".*\S.*"
                  value={actor}
                  onChange={(e) => name(e.target.value)}
                />
              </label>
              {holding && (
                <label>
                  Hold reason
                  <input required name="reason" pattern=".*\S.*" />
                </label>
              )}
              <span>
                <button disabled={busy} className="primary">
                  {holding
                    ? "Confirm hold"
                    : (current.heldFrom ? "Resume at " : "Move to ") +
                      labels[next(current)!]}
                </button>
                {!current.heldFrom && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => hold(!holding)}
                  >
                    {holding ? "Cancel" : "Put on hold"}
                  </button>
                )}
              </span>
            </form>
          )}
          <p role="alert">{error}</p>
          <h3>Order history</h3>
          {history
            .filter((h) => h.reference === ref)
            .map((h) => (
              <p key={h.id}>
                {labels[h.previous]} → {labels[h.current]}{" "}
                {h.reason && " · " + h.reason}
                <small>
                  {h.actor} · {h.at} UTC
                </small>
              </p>
            ))}
          <small>Imported from spreadsheet</small>
        </dialog>
      )}
    </main>
  );
}
const tracking = location.pathname === "/track";
createRoot(document.getElementById("root")!).render(
  <>
    <header>
      <nav>
        <span>
          <Layers />
          PaperTrail
        </span>
        {!tracking && (
          <a href="/track">
            Customer tracking <ArrowUpRight />
          </a>
        )}
      </nav>
    </header>
    {tracking ? <Track /> : <Dashboard />}
  </>,
);
