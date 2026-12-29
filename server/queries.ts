import type { DatabaseSync, StatementSync } from "node:sqlite";
export function queries(db: DatabaseSync) {
  const statements = new Map<string, StatementSync>();
  function prepare(sql: string) {
    const hit = statements.get(sql);
    if (hit) return hit;
    const statement = db.prepare(sql);
    if (statements.size < 32) statements.set(sql, statement);
    return statement;
  }
  const summaries = new Map<string, Buffer>();
  const version = prepare("PRAGMA data_version");
  let generation = version.get()?.data_version;
  const aggregate = prepare(
    "SELECT day,kind,count(*) n FROM entry WHERE owner=? AND day BETWEEN ? AND ? GROUP BY day,kind ORDER BY day",
  );
  function annual(owner: string, year: string) {
    const current = version.get()?.data_version;
    if (current !== generation) {
      summaries.clear();
      generation = current;
    }
    const key = JSON.stringify([owner, year]);
    const cached = summaries.get(key);
    if (cached) return cached;
    const result = Buffer.from(
      JSON.stringify(aggregate.all(owner, year + "-01-01", year + "-12-31")),
    );
    if (summaries.size >= 4) summaries.delete(summaries.keys().next().value!);
    summaries.set(key, result);
    return result;
  }
  return { prepare, annual, invalidate: () => summaries.clear() };
}
