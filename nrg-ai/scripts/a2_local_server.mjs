// Local preview of nrgtech-site: serves src/worker.js through Node on 127.0.0.1:8790, reloading it when the file changes.
// No bindings (no DB, no secrets): pages that need D1 will error; the /preview/* site pages do not.
import http from "http";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
// Minimal D1 stand-in (node:sqlite) so signed-in screens can be tested locally. Local data only, file in the OS temp dir.
import { DatabaseSync } from "node:sqlite";
const sqlite = new DatabaseSync(path.join(os.tmpdir(), "nrg-agent-local.sqlite"));
const plain = (o) => o ? Object.assign({}, o) : null;
function d1Statement(sql, args) {
  return {
    bind: (...a) => d1Statement(sql, a),
    first: async () => plain(sqlite.prepare(sql).get(...(args || []))) || null,
    all: async () => ({ results: sqlite.prepare(sql).all(...(args || [])).map(plain) }),
    run: async () => { const r = sqlite.prepare(sql).run(...(args || [])); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; }
  };
}
const LOCAL_DB = { prepare: (sql) => d1Statement(sql, []) };
const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(here, "..", "src", "worker.js");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "nrgtech-local-"));
let cached = null, cachedMtime = 0;
async function app() {
  const m = fs.statSync(SRC).mtimeMs;
  if (!cached || m !== cachedMtime) {
    const f = path.join(TMP, "w-" + m + ".mjs");
    fs.copyFileSync(SRC, f);
    cached = (await import(pathToFileURL(f).href)).default;
    cachedMtime = m;
  }
  return cached;
}
// Sandbox Stripe key for local checkout tests: read from the credentials file, never printed. Only rk_test_/sk_test_ keys are accepted.
const LOCAL_STRIPE = (() => { try { const m = fs.readFileSync(path.join(os.homedir(), ".config/nrgtech/credentials.env"), "utf8").match(/^STRIPE_ADMIN_KEY=((rk|sk)_test_[A-Za-z0-9]+)$/m); return m ? m[1] : undefined; } catch (e) { return undefined; } })();
const PORT = parseInt(process.argv[2] || "8790", 10), HOST = process.argv[3] || "nrgtech.ca";
// Throwaway VAPID pair for local runs (new every start; real keys live only on the Worker)
const b64u = (b) => Buffer.from(b).toString("base64url");
const vapidPair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const LOCAL_VAPID = { pub: b64u(await crypto.subtle.exportKey("raw", vapidPair.publicKey)), priv: (await crypto.subtle.exportKey("jwk", vapidPair.privateKey)).d };
const env = { DB: process.env.NO_LOCAL_DB ? undefined : LOCAL_DB, VAPID_PUBLIC_KEY: LOCAL_VAPID.pub, VAPID_PRIVATE_KEY: LOCAL_VAPID.priv, STRIPE_SECRET_KEY: LOCAL_STRIPE, CALENDLY_EVENT_URL: "https://calendly.com/ottawaidealhomes/nrgtech-demo-call", ANTHROPIC_API_KEY: "local-render-only", AG_TOKEN_KEY: "local-dev-only-not-a-real-key" };
http.createServer(async (req, res) => {
  try {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const r = await (await app()).fetch(new Request("https://" + HOST + req.url, { method: req.method, headers: Object.assign({}, req.headers, req.headers.origin && /^http:\/\/(localhost|127\.0\.0\.1)/.test(req.headers.origin) ? { origin: "https://" + HOST } : {}), body: req.method === "GET" || req.method === "HEAD" ? undefined : body }), env, { waitUntil() {} });
    const h = {};
    r.headers.forEach((v, k) => { h[k] = k === "location" ? v.replace("https://" + HOST, "") : (k === "set-cookie" ? v.replace("; Secure", "") : v); });
    res.writeHead(r.status, h);
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    res.writeHead(500, { "content-type": "text/plain" });
    res.end(String(e && e.stack || e));
  }
}).listen(PORT, "127.0.0.1", () => console.log("nrgtech local preview for " + HOST + " on http://127.0.0.1:" + PORT + "/"));
