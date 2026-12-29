export const today = "2027-01-11";
export const targets = { POLICE_CERT: 10, APOSTILLE: 7, FINGERPRINT: 3 };
export const stages = [
  "RECEIVED",
  "DOCS_CHECKED",
  "SUBMITTED",
  "ISSUED",
  "DELIVERED",
] as const;
type Step = (typeof stages)[number];
export type Order = {
  reference: string;
  customerName: string;
  email: string;
  service: keyof typeof targets;
  receivedOn: string;
  stage: Step | "ON_HOLD";
  stageSince: string;
  neededBy: string | null;
  heldFrom: Step | null;
  holdReason: string | null;
  version: number;
};
export function addDays(start: string, count: number) {
  const date = new Date(start);
  while (count > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (date.getUTCDay() % 6 !== 0) count--;
  }
  return date.toISOString().slice(0, 10);
}
export function describe(o: Order) {
  const due = addDays(o.receivedOn, targets[o.service]);
  const risk =
    o.stage === "DELIVERED"
      ? "Complete"
      : due < today
        ? "Late"
        : due <= addDays(today, 2)
          ? "At risk"
          : "On track";
  const priority = o.neededBy && o.neededBy < due ? o.neededBy : due;
  return { ...o, due, risk, priority };
}
export type Row = ReturnType<typeof describe>;
export function morning(rows: Row[]) {
  return rows
    .filter((o) => o.stage !== "DELIVERED")
    .sort(
      (a, b) =>
        a.priority.localeCompare(b.priority) ||
        a.stageSince.localeCompare(b.stageSince) ||
        a.reference.localeCompare(b.reference),
    )
    .slice(0, 10);
}
export function next(o: Order) {
  if (o.stage === "ON_HOLD") return o.heldFrom;
  return stages[stages.indexOf(o.stage) + 1] ?? null;
}
export function change(o: Order, action: unknown, reason: unknown) {
  if (o.stage === "DELIVERED") return null;
  const update = { stageSince: today, version: o.version + 1 };
  if (
    action === "hold" &&
    o.stage !== "ON_HOLD" &&
    typeof reason === "string" &&
    reason.trim()
  ) {
    return {
      ...update,
      stage: "ON_HOLD",
      heldFrom: o.stage,
      holdReason: reason.trim(),
    };
  }
  const stage = next(o);
  if (stage && action === (o.stage === "ON_HOLD" ? "resume" : "advance")) {
    return { ...update, stage, heldFrom: null, holdReason: null };
  }
  return null;
}
