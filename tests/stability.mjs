import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { queries } from "../server/queries.ts";
import { Limiter } from "../server/guard.ts";
test("startup error does not print environment values", () => {
  const value = "private-value-canary";
  const r = spawnSync(process.execPath, ["server/start.mjs"], {
    encoding: "utf8",
    env: { ...process.env, ORIGIN: value, BETTER_AUTH_SECRET: value.repeat(4) },
  });
  assert.notEqual(r.status, 0);
  assert.ok(r.stderr.includes("could not start"));
  assert.ok(!(r.stdout + r.stderr).includes(value));
});
test("year cache is bounded, partitioned and invalidated after writes", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(
    "CREATE TABLE entry(owner TEXT,day TEXT,kind TEXT);INSERT INTO entry VALUES('one','2026-05-20','Note')",
  );
  const { annual, invalidate, prepare } = queries(db);
  const key = annual("one", "2026");
  assert.equal(key, annual("one", "2026"));
  assert.equal(annual("two", "2026").toString(), "[]");
  for (let i = 0; i < 6; i++) annual("one", String(2010 + i));
  assert.notEqual(annual("one", "2026"), key);
  prepare("DELETE FROM entry").run();
  invalidate();
  assert.equal(annual("one", "2026").toString(), "[]");
  db.close();
});
test("inactive rate limit state is released", () => {
  const limits = new Limiter();
  for (let i = 0; i < 20000; i++)
    limits.take("api", String(i), Date.now() - 960000);
  limits.sweep();
  assert.equal(limits.buckets.size, 0);
});
