import { initializeJournal } from "../server/schema.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { vault } from "../server/vault.ts";
import { Limiter, sessionGuard, challenges } from "../server/guard.ts";
test("encrypted storage, reopen, metadata binding and key check", (t) => {
  const dir = mkdtempSync("/tmp/lifelog-migrate-"),
    file = dir + "/journal.sqlite",
    key = randomBytes(32).toString("hex");
  let db = new DatabaseSync(file);
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  db.exec(
    "CREATE TABLE user(id TEXT PRIMARY KEY); INSERT INTO user VALUES('one')",
  );
  initializeJournal(db);
  const first = vault(db, key);
  const sample = {
    id: "entry1",
    owner: "one",
    day: "2026-12-28",
    clock: "15:30",
    kind: "Note",
    title: "Private test title",
    body: "Personal memory\nவணக்கம்",
    shared: 0,
  };
  const [title, body] = first.encrypt(sample);
  db.prepare(
    "INSERT INTO entry(id,owner,day,clock,kind,title,body,shared,created) VALUES(?,?,?,?,?,?,?,?,?)",
  ).run(
    sample.id,
    sample.owner,
    sample.day,
    sample.clock,
    sample.kind,
    title,
    body,
    0,
    1,
  );
  const row = db.prepare("SELECT * FROM entry").get();
  assert.equal(first.decrypt(row).title, "Private test title");
  assert.throws(() => first.decrypt({ ...row, shared: 1 }));
  assert.throws(() => first.decrypt({ ...row, id: "id1" }));
  assert.throws(() => first.decrypt({ ...row, body: row.title }));
  assert.notEqual(
    first.encrypt({ ...row, title: "repeat" })[0],
    first.encrypt({ ...row, title: "repeat" })[0],
  );
  db.close();
  assert.ok(!readFileSync(file).includes("Private test title"));
  db = new DatabaseSync(file);
  assert.throws(() => vault(db, randomBytes(32).toString("hex")));
  const again = vault(db, key);
  for (const item of db.prepare("SELECT * FROM entry").all())
    assert.equal(again.decrypt(item).body, "Personal memory\nவணக்கம்");
});
test("token buckets isolate clients and refill gradually", () => {
  const l = new Limiter();
  for (let i = 0; i < 6; i++) assert.equal(l.take("signin", "one", 59000), 0);
  assert.equal(l.take("signin", "one", 60000), 49);
  assert.equal(l.take("signin", "two", 60000), 0);
  assert.equal(l.take("signin", "one", 109000), 0);
  assert.equal(l.take("signin", "one", 109000), 50);
});
test("signed pre-login challenge is tied to a browser cookie", () => {
  const c = challenges("test", false),
    a = c.issue(),
    b = c.issue();
  assert.match(a.cookie, /Secure/);
  assert.equal(c.valid(a.cookie, a.token), true);
  assert.equal(c.valid(a.cookie, b.token), false);
  assert.equal(c.valid("", a.token), false);
});
test("inactivity and absolute expiry remove sessions", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(
    "PRAGMA foreign_keys=ON; CREATE TABLE session(id TEXT PRIMARY KEY);INSERT INTO session VALUES('a'),('b')",
  );
  const active = sessionGuard(db),
    a = { id: "a", createdAt: new Date(0) },
    b = { id: "b", createdAt: new Date(0) };
  assert.ok(active(a, 60000));
  assert.equal(active(a, 1860000), false);
  for (let i = 0; i < 12 * 60; i += 15) assert.ok(active(b, i * 60000));
  assert.equal(active(b, 43200000), false);
  assert.equal(db.prepare("SELECT count(*) n FROM session").get().n, 0);
  db.close();
});
test("an incompatible journal is rejected without rewriting entries", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE entry(title TEXT);INSERT INTO entry VALUES('keep')");
  assert.throws(() => initializeJournal(db));
  assert.equal(db.prepare("SELECT title FROM entry").get().title, "keep");
  db.close();
});
