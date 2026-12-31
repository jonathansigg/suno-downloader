# Suno Downloader — Plan

## Purpose

A Model Context Protocol server, written in Blood, that takes a `suno.com` song link and
downloads the track (audio + cover art) to disk, for use from any MCP client (Claude
Desktop, OpenCode, …).

## Features

**Version 1**

- One MCP tool, `download_suno_track`, over stdio:
  - `url` (required): a `https://suno.com/song/<uuid>` or `https://www.suno.com/song/<uuid>` link.
  - `dir` (optional): download directory; defaults to `~/Music/Suno` (created if missing).
  - `format` (optional): `m4a` (default), `wav`, or `mp3`.
- Resolution, no login required (verified live, Dec 2026):
  1. GET the song page with a browser User-Agent.
  2. The page embeds TanStack Query state (escaped JSON) with the clip: `title`,
     `display_name`, `handle`, `media_urls[0].url` (a `…cloudfront.net/1/clip/<id>.m4a`,
     downloadable without auth), `image_large_url` (`cdn2.suno.ai`, works with GET).
  3. Dead ends, ruled out by probing: no `og:audio` meta tag; legacy
     `cdn1.suno.ai/<id>.mp3` answers 403; `studio-api.prod.suno.com/api/get?clip_ids=`
     answers 404; the `audio_url` field is the literal `…/api/forbidden`.
- **Audio decryption — Suno's "Mango" DRM** (verified live end-to-end, Dec 2026):
  the CloudFront `.m4a` bytes are AES-CTR encrypted (no `ftyp` header). The scheme,
  recovered from the site's JS and proven against two real tracks:
  1. `POST https://studio-api.prod.suno.com/api/mango/rights` with body
     `{"content_params":{"content_id":"<clip id>","content_type":"clip"},"version":"1.0.0"}`
     (`version` = the `encoding` field on `media_urls[0]`, default `1.0.0`).
     **Anonymous — no cookies or auth** (200 verified from curl); response
     `{"key": <b64>, "iv": <b64>, "glt": <jwt>}`.
  2. Unwrap: the AES-GCM key is `SHA-256(glt)`; each blob is
     `AES-GCM(nonce=blob[0:12], aad=<clip id>, sealed=blob[12:])` → 16-byte audio key
     and 16-byte audio IV. (`glt` is the "guest token for anonymous playback", a
     rights.suno.com JWT valid one hour.)
  3. Decrypt the downloaded bytes with **AES-CTR** (128-bit counter, counter = audio IV).
  4. Verify: the decrypted head must show `ftyp` at offset 4 with a sane atom size;
     otherwise a named decryption error.
  Detection rule at runtime: download the bytes, check for `ftyp`; if absent, run the
  mango fetch + decrypt. (Every clip seen so far is encrypted; the check keeps a future
  plaintext delivery working.)
- **Formats.** Suno's own menu offers M4A / WAV / MP3, but WAV and MP3 are not URLs —
  the site decodes the decrypted m4a with WebAudio and re-encodes client-side (WAV 16-bit
  PCM, MP3 via lame). Server equivalents: decrypt the m4a, then transcode with `ffmpeg`
  when `format` is `wav` or `mp3` (`pcm_s16le` 44.1 kHz; `libmp3lame` VBR `-q:a 2`).
  `ffmpeg` is optional: missing binary → clear tool error, default `m4a` never needs it.
- Saved per track: `<handle> - <title>.<ext>` (from `format`) and `<handle> - <title>.jpeg`
  (filenames sanitized; collision-safe suffix if the file exists).
- Tool result: human-readable summary (title, artist, saved paths); JSON-RPC errors with a
  clear message for bad URL, page shape change, HTTP failure, decryption failure, or disk failure.

**Later (not v1)**

- Playlist support (`suno.com/playlist/<id>` via `studio-api.prod.suno.com/api/playlist/<id>/?page=N`
  — verified working, same clip shape with `media_urls`, needs a pagination loop).
- ID3 tag stamping, video download, more link forms (`/clip/`, share URLs with query strings).

**Not doing**

- Authentication / private tracks, batch downloads, resumable downloads, a GUI.

## Kind and platforms

A native stdio program — no screens, no network listener. Kind: MCP server binary.

- **System:** Linux x86-64 (the machine this runs on). A macOS build should work the same
  way but is not promised or tested.
- **Reach:** `blood build` produces the binary; the user registers it in the MCP client
  config (`command: /path/to/suno-downloader`). No store, no installer.
- **Build and test:** yes, locally — Blood 0.0.25 (`~/.blood/bin/blood`), `blood test`,
  `blood check`; live end-to-end test against the real site with one known song URL.
- Phase 2 (prototype/design) is skipped: no interface.

## Needs

- **Data:** song metadata and audio bytes fetched over HTTPS; written as two files under the
  download directory. No database, no state.
- **Accounts:** none — public song pages, CDN, and the anonymous mango-rights endpoint.
- **Services and cost:** `suno.com` (song page), `studio-api.prod.suno.com`
  (`/api/mango/rights`), `*.cloudfront.net` (audio), `cdn2.suno.ai` (cover). Free, no
  rate-limit contract; a browser User-Agent is required (curl works without one, the
  server should send one anyway).
- **System rights:** `.Fs` (write under the download dir), `.Net` (HTTPS), `.Stdio` (MCP
  transport), `.Process` (optional `ffmpeg` transcode), `.Clock`/`.Random`/`.Scheduler`
  (pulled in by `pkg/http` grants).
- **Libraries:** `pkg/mcp` + `pkg/mcp/stdio` (server core and stdio transport), `pkg/http`
  (client; `Client.Host` in `main`), `pkg/tls` (backend, see Risks), `pkg/jsonrpc` (transitive).
  Std: `std.json`, `std.crypto` (`sha256`, `aes_gcm_open` for the unwrap), `std.sys.Fs`,
  `std.sys.Stdio`, `std.path`. The one crypto gap: **AES-CTR is not public in `std.crypto`**
  (GCM only) — see T6 for the options.
- **Optional external:** `ffmpeg` on PATH for `wav`/`mp3` transcodes only.
- **Hardware:** none.

## Security and privacy

- **What leaves the device:** only HTTPS calls to `suno.com`, the CloudFront distribution
  embedded in the song page, `cdn2.suno.ai`, and `studio-api.prod.suno.com/api/mango/rights`
  (POST body: clip id, content type, version). No tokens, no cookies, no telemetry — the
  rights endpoint answers anonymously and the returned `glt` is used only to unwrap the
  audio key in memory.
- **Input handling:** the tool argument is a URL — validate before fetching:
  `https` scheme, host `suno.com` or `www.suno.com`, path `/song/<uuid>`, UUID shape
  checked. This keeps the fetch pinned to Suno hosts (no redirect target beyond Suno/CDN
  either: redirect following is bounded, `strip_sensitive_cross_origin` semantics).
- **What it writes:** only inside the chosen download directory; the directory argument is
  used as given (personal tool, single user).
- **Permissions asked:** the capability caps above, declared in `package.blood`.

## Languages

English: tool name, description, JSON schema, error and result messages, code comments.

## Done

- `blood check` and `blood test` pass; extraction, decryption, and the download flow are
  covered by offline tests with a saved song-page fixture and stubbed HTTP
  (`http.Client.Stub`).
- Built binary registered in an MCP client; calling `download_suno_track` with
  `https://suno.com/song/183aa807-9fb6-410c-b0e9-0ea945232950` saves a playable `.m4a`
  (verified by `ffprobe`: duration matches the page) and a valid `.jpeg` under
  `~/Music/Suno`, named from the song's handle and title. `wav`/`mp3` formats verified
  when `ffmpeg` is present.
- Bad URL, a nonexistent song, and a failed decryption produce clear MCP tool errors,
  not crashes.

## Risks and open questions

1. **TLS backend (build-time spike).** *Resolved: `tls.Unaudited`.* Spike in `spike/`
   (throwaway, never pushed) fetched the Suno cover and the CloudFront m4a with
   verification on; both byte-identical to curl (sha256 match) via
   `provide { http.Client.Host, tls.Unaudited }`. Fallback `tls.awslc.Sys` +
   `tls.awslc.Live` (FFI to aws-lc, `allow_ffi: true`) also passed both URLs, so the
   audited path stays available if Unaudited ever misbehaves. Notes: the `tls.Tls`
   seam exists from v0.0.27 on (the v0.0.25 tag bakes TLS into `pkg/http`);
   `pkg/tls/awslc` is not in the v0.0.27 tag — pin `.Git` at rev `89d6d0f` or later;
   0.0.27 manifests require `source:` on root `Grant`s. curl-via-`std.sys.Process`
   last resort not needed.
2. **AES-CTR gap in Blood.** The mango unwrap uses `std.crypto` (SHA-256, AES-GCM — both
   public), but the audio decryption needs AES-CTR, which `std.crypto` keeps private
   (GCM only; the CTR helper is an internal intrinsic). Options in order: rebind the
   `try_crypto_aes_ctr_xor` intrinsic from the package if the compiler allows it, else a
   small pure-Blood AES-128-CTR (NIST SP 800-38A test vectors), else `openssl` via
   `std.sys.Process`. Decided in T6.
3. **Mango scheme drift.** Suno could change the rights endpoint, key wrapping, or cipher.
   Mitigation: the `ftyp` head check turns silent corruption into a named error; the
   scheme is pinned by the fixture tests and the live check in T5.
4. **Page-shape drift.** Extraction parses escaped JSON inside the song page's script
   payload; Suno could restructure it. Mitigation: anchor on `"media_urls"` / the clip
   `id` rather than byte offsets, fail with a named error, keep the fixture test.
5. **CloudFront host may change.** Extract the full URL from the JSON; never hardcode
   `d2lwuy8qc234o3.cloudfront.net`.
6. **Response size.** `http.Client` buffers to `max_response_bytes` (default 8 MiB); a
   long track can exceed it. Set the request cap to 96 MiB.
7. **Filenames.** Titles are user-generated; sanitize to a safe character set, fall back to
   the song UUID if the title sanitizes to empty, add a numeric suffix on collision.

Open questions: none blocking. (Playlist support is deliberately deferred; the resolution
path for it is already known and recorded under "Later".)