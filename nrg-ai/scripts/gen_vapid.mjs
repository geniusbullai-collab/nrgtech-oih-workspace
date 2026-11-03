// Makes a VAPID key pair for Web Push and prints it as two credentials.env lines. Run once:
//   node scripts/gen_vapid.mjs >> /Users/roozbeh/.config/nrgtech/credentials.env
// Then: set_secret.sh VAPID_PUBLIC_KEY @VAPID_PUBLIC_KEY ; set_secret.sh VAPID_PRIVATE_KEY @VAPID_PRIVATE_KEY
const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const pub = Buffer.from(await crypto.subtle.exportKey("raw", pair.publicKey)).toString("base64url");
const priv = (await crypto.subtle.exportKey("jwk", pair.privateKey)).d;
process.stdout.write("VAPID_PUBLIC_KEY=" + pub + "\nVAPID_PRIVATE_KEY=" + priv + "\n");
