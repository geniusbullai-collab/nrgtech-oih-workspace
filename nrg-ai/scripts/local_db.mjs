import { DatabaseSync } from "node:sqlite"; import os from "os"; import path from "path"; import crypto from "crypto";
const db = new DatabaseSync(path.join(os.tmpdir(), "nrg-agent-local.sqlite"));
const [cmd, ...a] = process.argv.slice(2);
if (cmd === "code") { const em = a[0], code = a[1]; db.prepare("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)").run(em, crypto.createHash("sha256").update(em + ":" + code).digest("hex"), new Date(Date.now() + 600000).toISOString(), new Date().toISOString()); console.log("code inserted for " + em); }
else if (cmd === "sql") { const params = a[1] ? JSON.parse(a[1]) : []; /* optional JSON array of bind params (journey_test.py --local-agent) */ try { console.log(JSON.stringify(db.prepare(a[0]).all(...params), null, 1)); } catch (e) { console.log("RUN:", JSON.stringify(db.prepare(a[0]).run(...params))); } }
