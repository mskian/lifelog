import { isIP } from "node:net";
import type { IncomingHttpHeaders } from "node:http";

export function proxyMode(env: NodeJS.ProcessEnv) {
  const mode = env.PROXY_MODE ?? "direct";
  if (!["direct", "nginx", "caddy", "cloudflare"].includes(mode))
    throw Error("Invalid PROXY_MODE");
  return mode;
}
export function clientAddress(
  mode: string,
  peer: string,
  headers: IncomingHttpHeaders,
) {
  if (mode === "direct" || peer !== "127.0.0.1") return peer;
  const raw = headers[mode === "cloudflare" ? "cf-connecting-ip" : "x-real-ip"];
  if (
    typeof raw !== "string" ||
    raw.length > 45 ||
    raw.includes("%") ||
    !isIP(raw)
  )
    return peer;
  if (isIP(raw) === 4) return raw;
  return new URL("http://[" + raw + "]/").hostname;
}
