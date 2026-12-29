import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
const key = () => randomBytes(32).toString("hex");
writeFileSync(
  ".env",
  `ORIGIN=
PORT=4827
PROXY_MODE=direct
TZ=Asia/Kolkata
BETTER_AUTH_SECRET=${key()}
SETUP_KEY=${key()}
ENTRY_KEY=${key()}
`,
  { flag: "wx", mode: 0o600 },
);
console.log("Saved .env. Use its SETUP_KEY on first registration.");
