import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { parseEnv } from "node:util";

test("setup protects secrets and refuses to overwrite an installation", (t) => {
  const cwd = mkdtempSync(resolve(tmpdir(), "lifelog-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const run = () =>
    spawnSync(process.execPath, [resolve("cli/setup.mjs")], {
      cwd,
      encoding: "utf8",
    });
  const result = run();
  assert.equal(result.status, 0);
  const file = resolve(cwd, ".env");
  const original = readFileSync(file, "utf8");
  const env = parseEnv(original);
  assert.equal(env.PORT, "4827");
  if (process.platform !== "win32")
    assert.equal(statSync(file).mode & 0o777, 0o600);
  const keys = [env.BETTER_AUTH_SECRET, env.SETUP_KEY, env.ENTRY_KEY];
  assert.equal(new Set(keys).size, 3);
  for (const key of keys) {
    assert.match(key, /^[a-f0-9]{64}$/);
    assert.equal((result.stdout + result.stderr).includes(key), false);
  }
  assert.notEqual(run().status, 0);
  assert.equal(readFileSync(file, "utf8"), original);
});
