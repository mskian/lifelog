import type { DatabaseSync } from "node:sqlite";
export function initializeJournal(db: DatabaseSync) {
  const tables = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('entry','vault_meta')",
    )
    .all();
  if (
    tables.length === 1 ||
    (tables.length === 2 &&
      !db
        .prepare("PRAGMA table_info(entry)")
        .all()
        .some((row) => row.name === "clock"))
  )
    throw Error("Incompatible database. Use a fresh data directory.");
  db.exec(`
 PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS entry(
 id TEXT PRIMARY KEY,
 owner TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
 day TEXT NOT NULL,
 clock TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('Note','Release','Achievement','Milestone')),
 title TEXT NOT NULL,
 body TEXT NOT NULL,
 shared INTEGER NOT NULL CHECK(shared IN (0,1)),
 created INTEGER NOT NULL
 ) STRICT;
 CREATE TABLE IF NOT EXISTS vault_meta(id INTEGER PRIMARY KEY CHECK(id=1),proof TEXT NOT NULL) STRICT;
 CREATE INDEX IF NOT EXISTS chronology ON entry(owner,day DESC,clock DESC,created DESC,id DESC);
 CREATE INDEX IF NOT EXISTS typed ON entry(owner,kind,day DESC,clock DESC,created DESC,id DESC);
 `);
}
