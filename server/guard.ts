import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
const rules = {
  api: [180, 60000],
  write: [45, 60000],
  signin: [6, 300000],
  signup: [6, 900000],
  global: [24, 300000],
  identity: [8, 900000],
  public: [60, 60000],
} as const;
export class Limiter {
  buckets = new Map<string, { balance: number; at: number }>();
  take(rule: keyof typeof rules, id: string, now = Date.now()) {
    const [capacity, period] = rules[rule],
      key = rule + ":" + id;
    const state = this.buckets.get(key);
    if (!state && this.buckets.size >= 20000) return 60;
    const available = state
      ? Math.min(
          capacity,
          state.balance + (Math.max(0, now - state.at) * capacity) / period,
        )
      : capacity;
    if (available < 1)
      return Math.max(
        1,
        Math.ceil(((1 - available) * period) / capacity / 1000),
      );
    this.buckets.set(key, { at: now, balance: available - 1 });
    return 0;
  }
  sweep() {
    const cutoff = Date.now() - 900000;
    for (const [key, v] of this.buckets)
      if (v.at <= cutoff) this.buckets.delete(key);
  }
}
export function challenges(secret: string, dev: boolean) {
  const name = dev ? "lifelog.login" : "__Host-lifelog.login";
  const signature = (nonce: string) =>
    createHmac("sha256", secret)
      .update("login-v1:" + nonce)
      .digest();
  function issue() {
    const nonce = Date.now() + "." + randomBytes(24).toString("hex");
    return {
      cookie:
        name +
        "=" +
        nonce +
        "; Path=/; HttpOnly; SameSite=Strict; Max-Age=900" +
        (dev ? "" : "; Secure"),
      token: signature(nonce).toString("hex"),
    };
  }
  function valid(cookie: string, token: unknown) {
    const nonce = cookie
      .split(/;\s*/)
      .find((c) => c.startsWith(name + "="))
      ?.slice(name.length + 1);
    if (
      !nonce ||
      !/^\d{13}\.[0-9a-f]{48}$/.test(nonce) ||
      typeof token !== "string" ||
      !/^[a-f0-9]{64}$/.test(token)
    )
      return false;
    const age = Date.now() - Number(nonce.split(".")[0]);
    return (
      age >= 0 &&
      age < 900000 &&
      timingSafeEqual(signature(nonce), Buffer.from(token, "hex"))
    );
  }
  return { issue, valid };
}
export function sessionGuard(db: DatabaseSync) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS activity(session_id TEXT PRIMARY KEY REFERENCES session(id) ON DELETE CASCADE,last_seen INTEGER NOT NULL) STRICT",
  );
  const seen = db.prepare("SELECT last_seen FROM activity WHERE session_id=?");
  const touch = db.prepare("INSERT OR REPLACE INTO activity VALUES(?,?)");
  const revoke = db.prepare("DELETE FROM session WHERE id=?");
  return (session: { id: string; createdAt: Date }, now = Date.now()) => {
    const started = session.createdAt.getTime();
    const last = Number(seen.get(session.id)?.last_seen ?? started);
    if (
      !Number.isFinite(started) ||
      now - started >= 43200000 ||
      now - last >= 1800000
    ) {
      revoke.run(session.id);
      return false;
    }
    if (now - last >= 30000) touch.run(session.id, now);
    return true;
  };
}
