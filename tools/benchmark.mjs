import { fork } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { vault } from "../server/vault.ts";
if (process.send && process.argv[2] === "worker") {
  await import("../server/index.ts");
  process.on("message", () => {
    global.gc();
    const { rss, heapUsed } = process.memoryUsage();
    const { user, system } = process.cpuUsage();
    process.send({ rss, heapUsed, cpu: user + system });
  });
} else {
  const dir = mkdtempSync(join(tmpdir(), "lifelog-run-")),
    key = () => randomBytes(32).toString("hex"),
    origin = "https://bench.example",
    setup = key(),
    entryKey = key(),
    port = "18427";
  const server = fork(new URL(import.meta.url), ["worker"], {
    execArgv: ["--expose-gc"],
    env: {
      ...process.env,
      PORT: port,
      DATA_DIR: dir,
      PROXY_MODE: "direct",
      ENTRY_KEY: entryKey,
      BETTER_AUTH_SECRET: key(),
      SETUP_KEY: setup,
      ORIGIN: origin,
    },
    silent: true,
  });
  let output = 0;
  for (const stream of [server.stdout, server.stderr])
    stream.on("data", (c) => (output += c.length));
  const base = "http://127.0.0.1:" + port + "/api/";
  async function sample() {
    const msg = once(server, "message", { signal: AbortSignal.timeout(10000) });
    server.send("sample");
    return (await msg)[0];
  }
  try {
    await sample();
    const headers = {
      origin,
      "x-lifelog": "1",
      "content-type": "application/json",
    };
    const challenge = await fetch(base + "login-challenge", { headers });
    headers.cookie = challenge.headers.getSetCookie()[0].split(";")[0];
    headers["x-csrf"] = (await challenge.json()).token;
    const signup = await fetch(base + "auth/sign-up/email", {
      method: "POST",
      headers,
      body: JSON.stringify({
        email: "bench@example.com",
        name: "Sample",
        password: key(),
        setup,
      }),
    });
    assert.equal(signup.status, 200);
    headers.cookie = signup.headers
      .getSetCookie()
      .find((s) => s.includes("session_token"))
      .split(";")[0];
    const db = new DatabaseSync(join(dir, "lifelog.sqlite")),
      owner = db.prepare("SELECT id FROM user").get().id;
    const { encrypt } = vault(db, entryKey);
    const insert = db.prepare(
      "INSERT INTO entry (id,owner,day,clock,kind,shared,title,body,created) VALUES(?,?,?,?,?,?,?,?,?)",
    );
    db.exec("BEGIN");
    for (let i = 0; i < 5000; i++) {
      const id = randomUUID(),
        day = new Date(Date.UTC(2026, 0, 1 + (i % 365)))
          .toISOString()
          .slice(0, 10),
        kind = ["Note", "Achievement", "Release", "Milestone"][i % 4];
      insert.run(
        id,
        owner,
        day,
        "10:30",
        kind,
        0,
        ...encrypt({
          id,
          owner,
          day,
          kind,
          clock: "10:30",
          shared: 0,
          title: "Sample " + i,
          body: "A release note. ".repeat(25),
        }),
        i,
      );
    }
    db.exec("COMMIT");
    db.close();
    async function batch() {
      for (let i = 0; i < 30; i++) {
        const r = await fetch(
          base +
            (i % 2 ? "year?year=2026" : "entries?year=2026&page=" + (i + 1)),
          { headers, signal: AbortSignal.timeout(10000) },
        );
        assert.equal(r.status, 200);
        const data = await r.json();
        assert.equal(
          i % 2 ? data.reduce((n, row) => n + row.n, 0) : data.total,
          5000,
        );
      }
    }
    await batch();
    const samples = [await sample()];
    for (let i = 0; i < 4; i++) {
      await batch();
      samples.push(await sample());
    }
    console.log({
      requests: 120,
      serverCpuMs: Math.round((samples.at(-1).cpu - samples[0].cpu) / 1000),
      heapMiB: samples.map((s) => +(s.heapUsed / 1048576).toFixed(2)),
      rssMiB: samples.map((s) => Math.round(s.rss / 1048576)),
      serverLogBytes: output,
    });
  } finally {
    if (server.exitCode === null && server.signalCode === null) {
      const ended = once(server, "exit");
      server.kill();
      await ended;
    }
    rmSync(dir, { recursive: true, force: true });
  }
}
