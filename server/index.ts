import { initializeJournal } from "./schema.ts";
import { queries } from "./queries.ts";
import { vault } from "./vault.ts";
import { Limiter, challenges, sessionGuard } from "./guard.ts";
import { clientAddress, proxyMode } from "./proxy.ts";
import { createServer } from "node:http";
import {
  readdirSync,
  mkdirSync,
  readFileSync,
  existsSync,
  statSync,
} from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { randomUUID, createHmac, timingSafeEqual } from "node:crypto";
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
process.umask(0o077);
const dev = process.argv.includes("--dev"),
  env = process.env,
  origin = env.ORIGIN || (dev ? "http://127.0.0.1:5173" : ""),
  secret = env.BETTER_AUTH_SECRET;
if (
  !secret ||
  secret.length < 32 ||
  new URL(origin).origin !== origin ||
  (!dev && !origin.startsWith("https://"))
)
  throw Error(
    "Set BETTER_AUTH_SECRET and canonical ORIGIN (HTTPS in production)",
  );
const entryKey = env.ENTRY_KEY;
if (
  !entryKey ||
  !/^[a-f0-9]{64}$/i.test(entryKey) ||
  entryKey === secret ||
  entryKey === env.SETUP_KEY
)
  throw Error("Set a separate ENTRY_KEY using cli setup for a fresh install.");
const mode = proxyMode(env);
const port = Number(env.PORT ?? 4827);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw Error("Invalid PORT");
const dir = env.DATA_DIR || "data";
mkdirSync(dir, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(dir + "/lifelog.sqlite");
db.exec(
  "PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=500; PRAGMA cache_size=-4096; PRAGMA synchronous=FULL",
);
const auth = betterAuth({
  logger: { disabled: true },
  database: db,
  baseURL: origin,
  secret,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12,
    maxPasswordLength: 100,
  },
  session: {
    expiresIn: 43200,
    disableSessionRefresh: true,
    cookieCache: { enabled: false },
  },
  advanced: {
    useSecureCookies: !dev,
    cookies: {
      session_token: {
        name: dev ? "lifelog.session_token" : "__Host-lifelog.session_token",
        attributes: {
          path: "/",
          secure: !dev,
          httpOnly: true,
          sameSite: "strict",
        },
      },
    },
    ipAddress: { disableIpTracking: true },
    defaultCookieAttributes: { sameSite: "strict", httpOnly: true },
  },
});
initializeJournal(db);
const { encrypt, decrypt } = vault(db, entryKey);
await (await getMigrations(auth.options)).runMigrations();
function matches(value: unknown, expected: string) {
  if (typeof value !== "string") return false;
  const digest = (v: string) =>
    createHmac("sha256", secret!).update(v).digest();
  return timingSafeEqual(digest(value), digest(expected));
}
function validDate(value: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}

const { prepare, annual, invalidate } = queries(db);
const active = sessionGuard(db);
const challenge = challenges(secret, dev);
const limits = new Limiter();
setInterval(() => limits.sweep(), 60000).unref();
let hashing = 0;
const hasOwner = () => !!prepare("SELECT 1 FROM user LIMIT 1").get();
let registering = false;
const staticFiles = new Map<string, Buffer>();
const assetNames = new Set(
  existsSync("dist/assets") ? readdirSync("dist/assets") : [],
);

const server = createServer(
  {
    maxHeaderSize: 16384,
    headersTimeout: 10000,
    requestTimeout: 15000,
    connectionsCheckingInterval: 5000,
  },
  async (req, res) => {
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; img-src 'self' data:",
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=()",
    );
    if (!dev) res.setHeader("Strict-Transport-Security", "max-age=31536000");
    function send(status: number, value: unknown) {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(value));
    }
    function fail(code = 400, message = "Check your input") {
      send(code, { message });
    }
    try {
      if (
        !req.url?.startsWith("/") ||
        req.url.startsWith("//") ||
        req.url.length > 2048
      )
        return fail();
      const url = new URL(req.url!, origin),
        path = url.pathname,
        q = url.searchParams,
        method = req.method;
      if (url.origin !== origin) return fail();
      if (path === "/api/reachable" && (method === "HEAD" || method === "GET")) {
        res.setHeader("X-LifeLog-Ready", "1");
        res.writeHead(204);
        return res.end();
      }
      if (!path.startsWith("/api/")) {
        if (method !== "GET" && method !== "HEAD") return fail(405);
        const asset = /^\/assets\/[\w.-]+\.(css|js|woff2)$/.exec(path);
        if (asset && !assetNames.has(path.slice(8))) return fail(404);
        const fixed: Record<string, string> = {
          "/manifest.webmanifest": "application/manifest+json",
          "/sw.js": "text/javascript",
          "/offline.html": "text/html",
          "/offline.css": "text/css",
          "/offline.js": "text/javascript",
          "/favicon.ico": "image/x-icon",
          "/icons/mark.svg": "image/svg+xml",
        };
        const special =
          fixed[path] ||
          (/^\/icons\/(16|32|48|180|192|512|maskable)\.png$/.test(path)
            ? "image/png"
            : "");
        if (
          !asset &&
          !special &&
          path !== "/" &&
          !/^\/p\/[a-f0-9-]{36}$/.test(path)
        )
          return fail(404);
        const file = asset || special ? "dist" + path : "dist/index.html";
        if (!staticFiles.has(file)) {
          if (!existsSync(file) || !statSync(file).isFile())
            return fail(404, "Page unavailable");
          staticFiles.set(file, readFileSync(file));
        }
        if (asset)
          res.setHeader("Cache-Control", "public,max-age=31536000,immutable");
        res.setHeader(
          "Content-Type",
          special ||
            (asset
              ? (
                  {
                    js: "text/javascript",
                    css: "text/css",
                    woff2: "font/woff2",
                  } as Record<string, string>
                )[asset[1]]
              : "text/html"),
        );
        return res.end(staticFiles.get(file));
      }
      if (
        (req.headers["sec-fetch-site"] &&
          !["same-origin", "none"].includes(
            String(req.headers["sec-fetch-site"]),
          )) ||
        (req.headers.origin && req.headers.origin !== origin)
      )
        return fail(403);
      if (
        url.origin !== origin ||
        req.headers["content-encoding"] ||
        url.search.length > 256
      )
        return fail();
      if (
        [...q.keys()].some(
          (k) =>
            !["year", "day", "kind", "page"].includes(k) ||
            q.getAll(k).length !== 1,
        )
      )
        return fail();
      const login = path.startsWith("/api/auth/");
      const address = clientAddress(
        mode,
        req.socket.remoteAddress || "unknown",
        req.headers,
      );
      function limited(seconds: number) {
        res.setHeader("Retry-After", String(seconds));
        return fail(429, "Too many requests. Try again later.");
      }
      const signup = path === "/api/auth/sign-up/email",
        signin = path === "/api/auth/sign-in/email";
      const delay =
        limits.take("api", address) ||
        (path.startsWith("/api/public/")
          ? limits.take("public", address)
          : 0) ||
        (method === "POST" && !login ? limits.take("write", address) : 0);
      if (delay) return limited(delay);
      if (method === "GET" && path === "/api/login-challenge") {
        if (url.search || req.headers["x-lifelog"] !== "1") return fail(403);
        const { cookie, token } = challenge.issue();
        res.setHeader("Set-Cookie", cookie);
        return send(200, { token });
      }
      if (method !== "GET" && method !== "POST") return fail(405);
      if (method === "POST" && url.search) return fail();
      if (
        method === "POST" &&
        !login &&
        !["/api/entries", "/api/delete"].includes(path)
      )
        return fail(404);
      if (
        method === "GET" &&
        q.size &&
        path !== "/api/entries" &&
        path !== "/api/year"
      )
        return fail();
      if (path === "/api/year" && [...q.keys()].some((k) => k !== "year"))
        return fail();
      const budget = login ? 4096 : 64000;
      if (Number(req.headers["content-length"]) > budget) return fail(413);
      if (
        (signin || signup) &&
        !challenge.valid(req.headers.cookie || "", req.headers["x-csrf"])
      )
        return fail(403);
      if (signin || signup) {
        const retry = limits.take(signin ? "signin" : "signup", address);
        if (retry) return limited(retry);
      }
      const headers = new Headers({ cookie: req.headers.cookie || "" });
      let raw = "";
      let bytes = 0;
      if (method !== "GET") {
        if (
          method !== "POST" ||
          req.headers.origin !== origin ||
          !/^application\/json(?:;\s*charset=utf-8)?$/i.test(
            req.headers["content-type"] || "",
          ) ||
          req.headers["x-lifelog"] !== "1"
        )
          return fail(403, "Invalid request origin or headers");
        headers.set("origin", origin);
        headers.set("content-type", "application/json");
        const decoder = new TextDecoder("utf-8", { fatal: true });
        for await (const chunk of req) {
          bytes += chunk.length;
          raw += decoder.decode(chunk, { stream: true });
          if (bytes > budget) return fail(413, "Entry too large");
        }
        raw += decoder.decode();
      }
      if (login && url.search) return fail();
      if (
        method === "POST" &&
        (!raw.trimStart().startsWith("{") || !raw.trimEnd().endsWith("}"))
      )
        return fail();
      if (path === "/api/auth/sign-out") {
        const current = await auth.api.getSession({
          headers,
          query: { disableRefresh: true },
        });
        if (
          !current ||
          !matches(
            req.headers["x-csrf"],
            createHmac("sha256", secret!)
              .update(current.session.token)
              .digest("hex"),
          )
        )
          return fail(403);
      }
      if (login) {
        if (
          method !== "POST" ||
          (!signup &&
            !["/api/auth/sign-in/email", "/api/auth/sign-out"].includes(path))
        )
          return fail(404);
        const fields = JSON.parse(raw);
        if (!fields || typeof fields !== "object" || Array.isArray(fields))
          return fail();
        const { email, password, name, setup } = fields;
        if (
          Object.keys(fields).some(
            (k) => !["email", "name", "password", "setup"].includes(k),
          )
        )
          return fail();
        if (
          path !== "/api/auth/sign-out" &&
          (typeof email !== "string" ||
            email.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            typeof password !== "string" ||
            password.length > 100 ||
            password.length < 12 ||
            !password.trim())
        )
          return fail();
        if (
          signup &&
          (typeof name !== "string" ||
            /[\x00-\x1f]/.test(name) ||
            !name.trim() ||
            name.length > 60)
        )
          return fail();
        if (signin || signup) {
          if (signup && hasOwner())
            return fail(403, "Setup unavailable or incorrect setup key");
          const identity = createHmac("sha256", secret)
            .update(email.trim().toLowerCase())
            .digest("hex");
          const wait =
            limits.take("identity", identity) || limits.take("global", "auth");
          if (wait) return limited(wait);
          if (hashing >= 2) return limited(3);
        }
        if (signup) {
          if (
            registering ||
            hasOwner() ||
            !env.SETUP_KEY ||
            env.SETUP_KEY.length < 24 ||
            !matches(setup, env.SETUP_KEY)
          )
            return fail(403, "Setup unavailable or incorrect setup key");
          registering = true;
        }
        if (signup || signin) hashing++;
        try {
          const result = await auth.handler(
            new Request(origin + path, {
              method: "POST",
              headers,
              body: JSON.stringify(
                signup
                  ? { email, password, name: name.trim() }
                  : path.endsWith("sign-out")
                    ? {}
                    : { email, password },
              ),
            }),
          );
          if (!result.ok)
            return fail(
              result.status,
              "Check your credentials and password length.",
            );
          res.setHeader("Set-Cookie", result.headers.getSetCookie());
          return send(200, true);
        } finally {
          if (signup || signin) hashing--;
          if (signup) registering = false;
        }
      }
      const cols = "id,owner,day,clock,kind,title,body,shared";
      if (method === "GET" && path.startsWith("/api/public/")) {
        if (!/^\/api\/public\/[a-f0-9-]{36}$/.test(path) || url.search)
          return fail(404);
        const row = prepare(
          "SELECT " + cols + " FROM entry WHERE shared=1 AND id=?",
        ).get(path.slice(12));
        return row ? send(200, decrypt(row)) : fail(404, "Entry unavailable");
      }
      let session = await auth.api.getSession({
        headers,
        query: { disableRefresh: true },
      });
      if (session && !active(session.session)) session = null;
      const owner = session?.user.id,
        csrf =
          session &&
          createHmac("sha256", secret)
            .update(session.session.token)
            .digest("hex");
      if (path === "/api/me" && method === "GET")
        return send(200, {
          name: session?.user.name,
          csrf,
          setup: !hasOwner(),
        });
      if (!owner) return fail(401, "Please sign in again");
      if (method === "POST" && !matches(req.headers["x-csrf"], csrf!))
        return fail(403, "Refresh and try again");
      const kinds = ["Note", "Release", "Achievement", "Milestone"];
      if (method === "GET") {
        if (path.startsWith("/api/entry/")) {
          if (
            !/^\/api\/entry\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(
              path,
            ) ||
            url.search
          )
            return fail(404);
          const row = prepare(
            "SELECT " + cols + " FROM entry WHERE owner=? AND id=?",
          ).get(owner, path.slice(11));
          return row
            ? send(200, decrypt(row))
            : fail(404, "Entry unavailable");
        }
        const year = q.get("year") || "",
          day = q.get("day"),
          kind = q.get("kind"),
          page = Number(q.get("page") || 1);
        if (
          !/^\d{4}$/.test(year) ||
          year < "1900" ||
          !/^([1-9]\d*)$/.test(q.get("page") ?? "1") ||
          !Number.isSafeInteger(page) ||
          page < 1 ||
          page > 1000000 ||
          (kind && !kinds.includes(kind)) ||
          (day && (!validDate(day) || !day.startsWith(year + "-")))
        )
          return fail();
        const args = [owner, year + "-01-01", year + "-12-31"];
        let where = " FROM entry WHERE owner=? AND day BETWEEN ? AND ?";
        if (path === "/api/year") {
          const payload = annual(owner, year);
          res.writeHead(200, {
            "Content-Type": "application/json",
            "Content-Length": payload.length,
          });
          return res.end(payload);
        }
        if (path !== "/api/entries") return fail(404);
        if (kind) {
          where += " AND kind=?";
          args.push(kind);
        }
        if (day) {
          where += " AND day=?";
          args.push(day);
        }
        const total = Number(
          prepare("SELECT count(*) total" + where).get(...args)?.total,
        );
        const pageSize = 5,
          pages = Math.ceil(total / pageSize),
          current = Math.min(page, Math.max(1, pages));
        return send(200, {
          total,
          page: current,
          pageSize,
          pages,
          rows: prepare(
            "SELECT " +
              cols +
              where +
              " ORDER BY day DESC,clock DESC,created DESC,id DESC LIMIT ? OFFSET ?",
          )
            .all(...args, pageSize, (current - 1) * pageSize)
            .map(decrypt),
        });
      }
      const input = JSON.parse(raw);
      if (
        !input ||
        typeof input !== "object" ||
        Array.isArray(input) ||
        Object.keys(input).some(
          (k) =>
            !["id", "day", "clock", "kind", "title", "body", "shared"].includes(
              k,
            ),
        )
      )
        return fail();
      const { id, day, clock = "00:00", kind, title, body, shared } = input;
      if (
        typeof id !== "string" ||
        (id !== "" && !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id))
      )
        return fail();
      if (path === "/api/delete" && !id) return fail();
      if (path === "/api/delete") {
        if (
          !prepare("DELETE FROM entry WHERE owner=? AND id=?").run(owner, id)
            .changes
        )
          return fail(404);
        invalidate();
        return send(200, true);
      }
      if (
        path !== "/api/entries" ||
        typeof clock !== "string" ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(clock) ||
        typeof day !== "string" ||
        !/^\d{4}-\d\d-\d\d$/.test(day) ||
        day < "1900" ||
        !Number.isFinite(Date.parse(day)) ||
        new Date(day).toISOString().slice(0, 10) !== day ||
        !kinds.includes(kind) ||
        typeof title !== "string" ||
        !title.isWellFormed() ||
        !title.trim() ||
        /[\x00-\x1f]/.test(title) ||
        title.length > 120 ||
        typeof body !== "string" ||
        !body.isWellFormed() ||
        body.includes("\0") ||
        body.length > 5000 ||
        ![0, 1].includes(shared)
      )
        return fail();
      const recordId = id || randomUUID();
      const values = [
        day,
        clock,
        kind,
        ...encrypt({
          id: recordId,
          owner,
          day,
          clock,
          kind,
          title: title.trim(),
          body,
          shared,
        }),
        shared,
        owner,
      ];
      if (id) {
        if (
          !prepare(
            "UPDATE entry SET day=?,clock=?,kind=?,title=?,body=?,shared=? WHERE owner=? AND id=?",
          ).run(...values, id).changes
        )
          return fail(404);
      } else
        prepare(
          "INSERT INTO entry(day,clock,kind,title,body,shared,owner,id,created) VALUES(?,?,?,?,?,?,?,?,?)",
        ).run(...values, recordId, Date.now());
      invalidate();
      send(200, true);
    } catch (e) {
      if (res.destroyed || res.headersSent) return;
      if (
        e instanceof SyntaxError ||
        e instanceof TypeError ||
        e instanceof URIError
      )
        return fail();
      if ((e as { errcode?: number })?.errcode === 5) {
        res.setHeader("Retry-After", "2");
        return fail(503, "Please retry shortly.");
      }

      fail(500, "Server error");
    }
  },
);
server.maxConnections = 256;
server.headersTimeout = 10000;
server.maxHeadersCount = 80;
server.maxRequestsPerSocket = 200;
server.requestTimeout = 15000;
server.on("error", () => {
  process.stderr.write(
    "LifeLog listener unavailable. Verify the port and local permissions.\n",
  );
  process.exitCode = 1;
  if (!server.listening) process.exit(1);
});
server.listen(port, "127.0.0.1");
if (!dev) {
  let stopping = false;
  function shutdown() {
    if (stopping) return;
    stopping = true;
    server.close(() => {
      db.close();
      process.exit(0);
    });
    setTimeout(() => server.closeAllConnections(), 10000).unref();
  }
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}
if (dev) {
  const vite = await (await import("vite")).createServer();
  await vite.listen();
  vite.printUrls();
}
