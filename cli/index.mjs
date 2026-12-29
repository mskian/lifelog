import { num } from "../src/lib/format.ts";
import { DatabaseSync } from "node:sqlite";
import { hashPassword } from "better-auth/crypto";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { existsSync } from "node:fs";
import { join } from "node:path";
process.umask(0o077);
async function main() {
  const cmd = process.argv[2];
  if (cmd === "setup") return import("./setup.mjs");
  if (!["status", "reset-password"].includes(cmd)) {
    console.log(
      "LifeLog admin\n  setup           Generate .env once\n  status          Show account and entry totals\n  reset-password  Change owner password and revoke all sessions",
    );
    return;
  }
  const file = join(process.env.DATA_DIR || "data", "lifelog.sqlite");
  if (!existsSync(file)) throw Error("No database at " + file);
  const db = new DatabaseSync(file, { readOnly: cmd === "status" });
  try {
    const owner = db.prepare("SELECT id FROM user LIMIT 1").get();
    if (cmd === "status") {
      const totals = db
        .prepare(
          "SELECT count(*) entries,count(*) FILTER(WHERE shared=1) public FROM entry",
        )
        .get();
      console.log({
        owner: owner ? "Registered" : "Not registered",
        entries: num(totals.entries),
        public: num(totals.public),
      });
      return;
    }
    if (!owner || !process.stdin.isTTY)
      throw Error("Registered owner and interactive terminal required");
    console.log("Reset owner password and sign out all devices");
    const rl = createInterface({
      input: process.stdin,
      output: new Writable({
        write(_, __, done) {
          done();
        },
      }),
      terminal: true,
      historySize: 0,
    });
    async function read(prompt) {
      process.stdout.write(prompt);
      const value = await rl.question("");
      console.log();
      return value;
    }
    let password;
    try {
      password = await read("New password (12–100 characters): ");
      if (
        password.length < 12 ||
        password.length > 100 ||
        !password.trim() ||
        password !== (await read("Confirm password: "))
      )
        throw Error("Invalid or mismatched passwords");
    } finally {
      rl.close();
    }
    const hash = await hashPassword(password);
    db.exec("BEGIN IMMEDIATE");
    try {
      if (
        db
          .prepare(
            "UPDATE account SET password=?,updatedAt=? WHERE userId=? AND providerId='credential'",
          )
          .run(hash, new Date().toISOString(), owner.id).changes !== 1
      )
        throw Error("Expected one credential account");
      db.prepare("DELETE FROM session WHERE userId=?").run(owner.id);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    console.log("Password updated. All sessions revoked.");
  } finally {
    db.close();
  }
}
main().catch((e) => {
  console.error(
    "Command failed. Check the database, permissions and password requirements.",
  );
  process.exitCode = 1;
});
