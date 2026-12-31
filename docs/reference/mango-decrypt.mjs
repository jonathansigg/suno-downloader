// Reference recipe for Suno's Mango DRM decryption — proven live Dec 2026 against
// clips 5753eb86-739e-46a7-9cd7-3fc1a51d6e15 (329.5 s) and 183aa807-9fb6-410c-b0e9-0ea945232950
// (213.9 s). The Blood port of this recipe is task T6 (docs/TASKS.md).
//
// Usage: node mango-decrypt.mjs <clip-id> <encrypted.m4a> [out.m4a]

import fs from "node:fs";

const [id, inFile, outFile = "dec.m4a"] = process.argv.slice(2);
if (!id || !inFile) {
  console.error("usage: node mango-decrypt.mjs <clip-id> <encrypted.m4a> [out.m4a]");
  process.exit(2);
}

const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";

// 1. Rights: anonymous, no cookies. `version` = media_urls[0].encoding (currently "1.0.0").
const r = await fetch("https://studio-api.prod.suno.com/api/mango/rights", {
  method: "POST",
  headers: { "Content-Type": "application/json", "User-Agent": UA, Origin: "https://suno.com" },
  body: JSON.stringify({
    content_params: { content_id: id, content_type: "clip" },
    version: "1.0.0",
  }),
});
if (r.status !== 200) {
  console.error("rights fetch failed:", r.status);
  process.exit(1);
}
const { key, iv, glt } = await r.json();

// 2. Unwrap: AES-GCM key = SHA-256(glt) (the guest token); each blob is
//    nonce(12 bytes) || ciphertext||tag, with the clip id as AAD.
const enc = new TextEncoder();
const unwrap = await crypto.subtle.importKey(
  "raw",
  await crypto.subtle.digest("SHA-256", enc.encode(glt)),
  "AES-GCM",
  false,
  ["decrypt"],
);
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const open = (blob) =>
  crypto.subtle.decrypt(
    { name: "AES-GCM", iv: blob.slice(0, 12), additionalData: enc.encode(id) },
    unwrap,
    blob.slice(12),
  );
const audioKeyRaw = await open(b64(key)); // 16 bytes
const audioIv = await open(b64(iv)); // 16 bytes
const audioKey = await crypto.subtle.importKey("raw", audioKeyRaw, "AES-CTR", false, ["decrypt"]);

// 3. Decrypt: AES-CTR, 128-bit counter, counter starts at audioIv.
const data = fs.readFileSync(inFile);
const out = await crypto.subtle.decrypt({ name: "AES-CTR", counter: audioIv, length: 128 }, audioKey, data);
fs.writeFileSync(outFile, Buffer.from(out));

// 4. Verify: `ftyp` magic at offset 4 with a sane atom size.
const b = Buffer.from(out);
const sane = b.length > 12 && b.readUInt32BE(0) >= 8 && b.slice(4, 8).toString("ascii") === "ftyp";
console.log(sane ? `ok: ${out.byteLength} bytes -> ${outFile}` : "FAIL: no ftyp header");
process.exit(sane ? 0 : 1);