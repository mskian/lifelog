import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
type Row = Record<string, unknown>;
export function vault(db: DatabaseSync, hex: string) {
  if (!/^[a-f0-9]{64}$/i.test(hex))
    throw Error("Set ENTRY_KEY to 32 random bytes encoded as hex");
  const key = Buffer.from(hex, "hex");
  function seal(text: string, context: string) {
    const iv = randomBytes(12),
      cipher = createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(Buffer.from(context));
    return Buffer.concat([
      iv,
      cipher.update(text, "utf8"),
      cipher.final(),
      cipher.getAuthTag(),
    ]).toString("base64");
  }
  function open(value: unknown, context: string) {
    const bytes = Buffer.from(String(value), "base64");
    if (bytes.length < 28) throw Error("Invalid encrypted record");
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key,
      bytes.subarray(0, 12),
    );
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(bytes.subarray(-16));
    return Buffer.concat([
      decipher.update(bytes.subarray(12, -16)),
      decipher.final(),
    ]).toString("utf8");
  }
  function aad(row: Row, field: string) {
    return JSON.stringify([
      "entry-v1",
      row.id,
      row.owner,
      row.day,
      row.clock,
      row.kind,
      row.shared,
      field,
    ]);
  }
  function encrypt(row: Row) {
    return [
      seal(String(row.title), aad(row, "title")),
      seal(String(row.body), aad(row, "body")),
    ];
  }
  function decrypt(row: Row) {
    const { owner, ...data } = row;
    return {
      ...data,
      title: open(row.title, aad(row, "title")),
      body: open(row.body, aad(row, "body")),
    };
  }
  const marker = db.prepare("SELECT proof FROM vault_meta WHERE id=1").get();
  if (marker) {
    if (open(marker.proof, "lifelog-key-check") !== "v1")
      throw Error("Check ENTRY_KEY");
  } else {
    if (db.prepare("SELECT 1 FROM entry LIMIT 1").get())
      throw Error("Missing vault metadata");
    db.prepare("INSERT INTO vault_meta VALUES(1,?)").run(
      seal("v1", "lifelog-key-check"),
    );
  }
  return { encrypt, decrypt };
}
