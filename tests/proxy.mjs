import test from "node:test";
import assert from "node:assert/strict";
import { clientAddress, proxyMode } from "../server/proxy.ts";
import { num } from "../src/lib/format.ts";
test("proxy trust is opt-in and scoped to a single header", () => {
  const headers = {
    "cf-connecting-ip": "198.51.100.1",
    "x-real-ip": "192.0.2.1",
    "x-forwarded-for": "192.0.2.2",
  };
  const peer = "127.0.0.1";
  assert.equal(clientAddress(proxyMode({}), peer, headers), peer);
  assert.equal(proxyMode({ PROXY_MODE: "nginx" }), "nginx");
  assert.throws(() => proxyMode({ PROXY_MODE: "auto" }));
  for (const mode of ["nginx", "caddy", "cloudflare"]) {
    assert.equal(
      clientAddress(mode, peer, headers),
      mode === "cloudflare" ? "198.51.100.1" : "192.0.2.1",
    );
    assert.equal(clientAddress(mode, "192.0.2.11", headers), "192.0.2.11");
    assert.equal(clientAddress(mode, peer, {}), peer);
    assert.equal(
      clientAddress(mode, peer, {
        "cf-connecting-ip": "bad",
        "x-real-ip": "192.0.2.1, 192.0.2.2",
      }),
      peer,
    );
  }
  assert.equal(
    clientAddress("cloudflare", peer, { "cf-connecting-ip": "2001:0db8::1" }),
    "[2001:db8::1]",
  );
});
test("compact counts", () => {
  assert.deepEqual([0, 999, 1000, 1250, 2500000, 3000000000].map(num), [
    "0",
    "999",
    "1K",
    "1.3K",
    "2.5M",
    "3B",
  ]);
});
