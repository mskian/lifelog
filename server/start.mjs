try {
  await import("./index.ts");
} catch (error) {
  const detail = error instanceof Error ? error.message : "";
  const message = detail.includes("ENTRY_KEY")
    ? "Check ENTRY_KEY and the database backup. Never replace the key for an existing encrypted journal."
    : detail.includes("PORT")
      ? "Check PORT."
      : detail.includes("PROXY_MODE")
        ? "Check PROXY_MODE."
        : "Check ORIGIN, BETTER_AUTH_SECRET, database access and available space.";
  process.stderr.write("LifeLog could not start. " + message + "\n");
  process.exit(1);
}
