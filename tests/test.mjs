import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { randomBytes } from "node:crypto";
test("owner, privacy, validation, CSRF, pagination and logout", async (t) => {
  const dir = mkdtempSync("/tmp/lifelog-"),
    origin = "https://journal.example",
    setup = randomBytes(24).toString("hex"),
    base = "http://127.0.0.1:14827/api/";
  const child = spawn(process.execPath, ["server/index.ts"], {
    stdio: "inherit",
    env: {
      ...process.env,
      PORT: "14827",
      PROXY_MODE: "direct",
      ENTRY_KEY: randomBytes(32).toString("hex"),
      DATA_DIR: dir,
      ORIGIN: origin,
      BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
      SETUP_KEY: setup,
    },
  });
  t.after(() => {
    child.kill();
    rmSync(dir, { recursive: true, force: true });
  });
  for (let i = 0; i < 300; i++) {
    try {
      await fetch(base + "me");
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  let cookie = "",
    csrf = "";
  async function call(path, data, status = 200, extra = {}) {
    let requestCookie = cookie,
      token = csrf;
    if (path.startsWith("auth/sign-") && path !== "auth/sign-out") {
      const challenge = await fetch(base + "login-challenge", {
        headers: { "x-lifelog": "1" },
      });
      requestCookie = challenge.headers.getSetCookie()[0].split(";")[0];
      token = (await challenge.json()).token;
    }
    const r = await fetch(base + path, {
      method: data ? "POST" : "GET",
      headers: {
        cookie: requestCookie,
        origin,
        "content-type": "application/json",
        "x-lifelog": "1",
        "x-csrf": token,
        ...extra,
      },
      body: JSON.stringify(data),
    });
    const out = await r.json();
    assert.equal(r.status, status, "Unexpected API response");
    assert.equal(r.headers.get("cache-control"), "no-store");
    assert.match(r.headers.get("x-robots-tag"), /noarchive/);
    if (
      path.startsWith("auth/sign-") &&
      status === 200 &&
      path !== "auth/sign-out"
    ) {
      const set = r.headers
        .getSetCookie()
        .find((x) => x.includes("session_token"));
      assert.match(set, /HttpOnly/i);
      assert.match(set, /Secure/i);
      assert.match(set, /SameSite=Strict/i);
      cookie = set.split(";")[0];
    }
    return out;
  }
  const user = {
    name: "Tester",
    email: "test@example.org",
    password: randomBytes(18).toString("hex"),
    setup,
  };
  await call("auth/sign-up/email", user, 403, { "x-csrf": "bad" });
  await call("auth/sign-up/email", { ...user, setup: "bad" }, 403);
  await call("auth/sign-up/email", { ...user, email: "invalid" }, 400);
  await call("auth/sign-up/email", { ...user, password: "short" }, 400);
  await call("auth/sign-up/email", user);
  await call("auth/sign-up/email", user, 403);
  const e = {
    id: "",
    kind: "Note",
    title: "First",
    body: "**Hello**\nSecond line",
    clock: "13:25",
    day: "2026-02-01",
    shared: 0,
  };
  await call("entries", e, 403);
  csrf = (await call("me")).csrf;
  await call("entries", e, 403, { origin: "https://other.example" });
  await call("entries", { ...e, day: "2026-02-31" }, 400);
  for (let i = 0; i < 7; i++) await call("entries", e);
  const { rows, total } = await call("entries?year=2026");
  assert.equal(rows[0].clock, e.clock);
  assert.equal(rows[0].body, e.body);
  assert.equal((await call("entry/" + rows[0].id)).title, e.title);
  await call("entry/not-a-uuid", undefined, 404);
  assert.equal((await call("entries?year=2026&page=99")).page, 2);
  await call("entries?year=2026&page=0", undefined, 400);
  await call("entries?year=2026&year=2025", undefined, 400);
  await call("entries", { ...e, clock: "24:00" }, 400);
  await call("me", undefined, 403, { "sec-fetch-site": "cross-site" });
  assert.equal(total, 7);
  assert.equal(rows.length, 5);
  assert.equal((await call("entries?year=2026&page=2")).rows.length, 2);
  assert.equal((await call("year?year=2026"))[0].n, 7);
  const item = rows[0],
    link = "public/" + item.id;
  await call(link, undefined, 404);
  await call("entries", { ...item, shared: 1 });
  assert.equal(
    (await call(link, undefined, 200, { cookie: "" })).title,
    e.title,
  );
  await call("entries", item);
  await call(link, undefined, 404);
  await call("delete", item);
  assert.equal((await call("year?year=2026"))[0].n, 6);
  assert.equal("owner" in item, false);
  assert.equal("created" in item, false);
  assert.equal((await call("entries?year=2026&page=2")).page, 2);
  await call("entries", { ...e, title: "  " }, 400);
  await call("entries", { ...e, body: "x".repeat(5001) }, 400);
  await call("entries", { ...e, shared: "1" }, 400);
  await call("auth/sign-out", {}, 403, { "x-csrf": "invalid" });
  await call("auth/sign-out", {});
  await call("entries?year=2026", undefined, 401);
  await call(
    "auth/sign-in/email",
    { ...user, password: "incorrect-password" },
    401,
  );
  await call("auth/sign-in/email", user);
  csrf = (await call("me")).csrf;
  assert.equal((await call("entries?year=2026")).total, 6);
  for (const kind of ["Note", "Release", "Milestone", "Achievement"]) {
    if (kind !== "Note")
      for (let i = 0; i < 6; i++) await call("entries", { ...e, kind });
    const query = "entries?year=2026&kind=" + kind + "&day=" + e.day;
    const first = await call(query),
      last = await call(query + "&page=2");
    assert.equal(first.rows.length, 5);
    assert.equal(last.rows.length, 1);
    assert.equal(first.pages, 2);
    assert.equal(
      new Set([...first.rows, ...last.rows].map((row) => row.id)).size,
      6,
    );
    assert.ok(first.rows.every((row) => row.kind === kind));
    await call("delete", last.rows[0]);
    assert.equal((await call(query + "&page=2")).page, 1);
  }
});
