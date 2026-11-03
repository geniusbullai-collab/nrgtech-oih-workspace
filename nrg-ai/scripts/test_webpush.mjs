// Unit test for the Web Push crypto in src/b0_agent_app.js (between AG_WEBPUSH_START/END): a receiver-side decrypt
// (what the browser does) must read our payload back, and the VAPID JWT must verify against the public key.
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, "..", "src", "b0_agent_app.js"), "utf8");
const block = src.slice(src.indexOf("/* AG_WEBPUSH_START */"), src.indexOf("/* AG_WEBPUSH_END */"));
const helpers = 'function agB64(bytes) { let s = ""; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s); }\nfunction agUnB64(s) { return Uint8Array.from(atob(s), function(c) { return c.charCodeAt(0); }); }\n';
const lib = new Function(helpers + block + "\nreturn { agB64u, agUnB64u, agVapidAuth, agPushEncrypt, agHkdf, agConcat };")();
const enc = new TextEncoder(), dec = new TextDecoder();
// 1. keys as the owner would make them + a fake browser subscription
const vapid = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const env = { VAPID_PUBLIC_KEY: lib.agB64u(new Uint8Array(await crypto.subtle.exportKey("raw", vapid.publicKey))), VAPID_PRIVATE_KEY: (await crypto.subtle.exportKey("jwk", vapid.privateKey)).d };
const ua = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
const auth = crypto.getRandomValues(new Uint8Array(16));
const sub = { endpoint: "https://web.push.apple.com/QAbc123", p256dh: lib.agB64u(new Uint8Array(await crypto.subtle.exportKey("raw", ua.publicKey))), auth: lib.agB64u(auth) };
// 2. encrypt, then decrypt as the browser would (RFC 8291 receiver)
const payload = JSON.stringify({ title: "NRG Agent", body: "Reminder: call the Elm St lender at 2:00 pm — é ✓", url: "/" });
const body = await lib.agPushEncrypt(sub, payload);
const salt = body.slice(0, 16), rs = new DataView(body.buffer).getUint32(16), idlen = body[20], asPub = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
const asKey = await crypto.subtle.importKey("raw", asPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: asKey }, ua.privateKey, 256));
const uaPub = lib.agUnB64u(sub.p256dh);
const ikm = await lib.agHkdf(auth, shared, lib.agConcat([enc.encode("WebPush: info\0"), uaPub, asPub]), 32);
const cek = await lib.agHkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
const nonce = await lib.agHkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
const aes = await crypto.subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["decrypt"]);
const plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, aes, ct));
const got = dec.decode(plain.slice(0, plain.length - 1));
if (rs !== 4096 || idlen !== 65 || plain[plain.length - 1] !== 2 || got !== payload) throw new Error("decrypt mismatch: rs=" + rs + " idlen=" + idlen + " got=" + got);
console.log("aes128gcm round trip: OK (" + body.length + " bytes on the wire)");
// 3. VAPID header: verify the JWT with the public key and check its claims
const hdr = await lib.agVapidAuth(env, sub.endpoint);
const m = /^vapid t=([^,]+), k=(.+)$/.exec(hdr); if (!m || m[2] !== env.VAPID_PUBLIC_KEY) throw new Error("bad header: " + hdr);
const [h, c, sgn] = m[1].split(".");
const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, vapid.publicKey, lib.agUnB64u(sgn), enc.encode(h + "." + c));
const claims = JSON.parse(dec.decode(lib.agUnB64u(c)));
if (!ok || claims.aud !== "https://web.push.apple.com" || claims.sub !== "mailto:info@nrgtech.ca" || claims.exp < Date.now() / 1000 + 11 * 3600) throw new Error("VAPID verify failed: " + JSON.stringify({ ok, claims }));
console.log("VAPID ES256 JWT: verifies, aud=" + claims.aud + ", sub=" + claims.sub);
// 4. tampering must fail
try { await lib.agVapidAuth({ VAPID_PUBLIC_KEY: "AAAA", VAPID_PRIVATE_KEY: "x" }, sub.endpoint); throw new Error("accepted a bad public key"); } catch (e) { if (!/65-byte/.test(e.message)) throw e; console.log("bad VAPID public key: rejected"); }
console.log("ALL WEBPUSH TESTS PASSED");
