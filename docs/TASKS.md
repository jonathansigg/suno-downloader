# BloodSuno — build tasks

The v1 tasks, from [the plan](PLAN.md). This file is the task store: type, effort, priority and dependencies per task; issues come later, in this repo. Branches are `t<task>-<short-name>` until issues exist, then `issue-<number>-<short-name>`.

BloodSuno lives only in this private repo. The BloodApps repositories (`pkg/http`, `pkg/mcp`, `pkg/tls`, the guidelines) are read-only references and dependencies.

| # | Task | Type | Effort | Priority | Depends on |
|---|---|---|---|---|---|
| T1 | Scaffold the Blood package | Task | Medium | High | — |
| T2 | TLS spike: pick the TLS backend | Task | Small | High | — |
| T3 | Song extraction and file naming | Task | Medium | High | T1 |
| T6 | Mango decryption (rights, unwrap, AES-CTR) | Task | Medium | High | T2 |
| T4 | `download_suno_track` tool and MCP server | Task | Large | High | T2, T3, T6 |
| T5 | Live end-to-end check and release notes | Task | Small | Medium | T4 |

Threads follow the project workflow: one implementer thread per task (sonnet), one review thread (opus) for T1, T3, T4, T6; T2 and T5 are checked inline.

**Status (Dec 2026):** T1 done — branch `t1-scaffold`, commit `6baf47b`; see its section for the forced decisions. T2 done — `tls.Unaudited`; see its section. T3 done — branch `t3-suno-extraction`, commit `0890b5f`; see its section. T6 done — Mango unwrap + pure-Blood AES-CTR; see its section. T4 done — `download_suno_track` stdio server; see its section. T5 done — live download of `183aa807-9fb6-410c-b0e9-0ea945232950`; see its section.

---

## T1 — Scaffold the Blood package

Create the package that everything else builds on.

- `blood new bloodsuno` (name `bloodsuno`, one word after Blood) in this repo.
- `package.blood`: dependencies on `pkg/http`, `pkg/mcp`, `pkg/tls` from the Blood repo; caps `[.Clock, .Fs, .Net, .Process, .Random, .Scheduler]`; grants http→schedule, http→tls, http→tls.io; `blood pkg lock` so the lock file is committed.
- Entry point `main` that builds and starts the stdio server (empty tool list is fine for now).
- `blood check` and `blood test` pass; `.githooks` check script and `.github/workflows/ci.yml` run check + test on push and PR (CI needs the repo public check to pass; a private repo runs it the same way).
- `.gitignore` for build output.

Subtasks: manifest and deps · entry point that compiles · check script and CI workflow.

Subagent brief: blood skill, `docs/PLAN.md`, the `pkg/http` and `pkg/mcp` READMEs, `blood guide packages`.

**Done** (branch `t1-scaffold`, commit `6baf47b`, `blood check`/`test` green, stdio `ping` answered). Forced decisions made during the build, recorded here:

- Package at the repo root, flat layout (`package.blood` + `main.blood`) — what `blood new` generates; no workspace needed for one package.
- `mcp.stdio` is a **separate package** (own `package.blood`, `caps: [.Stdio]`); `mcp` alone is the sans-I/O core. Added as a 4th dep.
- `.Stdio` added to caps (`main` declares `needs { std.sys.Stdio }`).
- The `http→tls` grant was **dropped**: with `tls` a direct dep, its authority stays on the Dep edge (`blood pkg lock` refuses the redundant grant). Net effect identical — tls still gets `.Fs`.
- `toolchain: "0.0.25"` pinned; CI uses `anomalyco/blood/.github/actions/setup-blood@v0.0.25`.
- `Dep`/`Grant` syntax came from `blood pkg add NAME --dry-run` (authoritative; `docs/guide/packages.md` shows a stale `source` field on `Grant` — upstream doc bug).

## T2 — TLS spike: pick the TLS backend

Answer the one open risk from the plan with a throwaway program, then delete it.

- Fetch `https://cdn2.suno.ai/image_large_183aa807-9fb6-410c-b0e9-0ea945232950.jpeg` and a CloudFront audio URL (from the song page) with each backend, in order:
  1. `tls.Unaudited` (pure Blood, no FFI) — preferred.
  2. `tls.awslc.Sys` + `tls.awslc.Live` (FFI, needs `allow_ffi: true`) — fallback.
  3. curl via `std.sys.Process` — last resort, only if 1 and 2 fail.
- Record which backend works in `docs/PLAN.md` (risks section) and set it in the scaffold's `main`.
- Acceptance: both URLs download byte-identical to curl's output; verification on (no skip).

Subagent brief: `pkg/tls` README, `pkg/http` README (backend choice), the two URLs above.

**Done** — decision: **`tls.Unaudited`**. The spike (rebuilt in-repo at `spike/`, gitignored, throwaway) fetched the cover (222,233 B) and the CloudFront m4a (2,572,638 B) with verification on; byte-identical to curl (sha256) in 0.63 s via `provide { http.Client.Host, tls.Unaudited }`. `tls.awslc.Sys` + `tls.awslc.Live` (FFI) also passed both URLs — the audited fallback is proven; curl was never needed.

Notes carried into T4:

- The `tls.Tls` backend seam exists from v0.0.27 on; the v0.0.25 tag bakes TLS into `pkg/http`, and the bare `Client.Host` works there too (also proven byte-identical). The scaffold stays on 0.0.25 unless T4 has a reason to move; only the awslc fallback would force a `.Git` pin (awslc is absent from the v0.0.27 tag; proven at rev `89d6d0f`).
- 0.0.27 grammar: root `Grant`s require `source:` (0.0.25 rejects it) — the `packages.md` doc describes 0.0.27.
- `Client.execute` caps at 8 MiB by default → keep `with_max_response_bytes(96 * 1024 * 1024)`; `execute` is single-hop (`execute_with_redirects` exists); no timeouts set in the spike.

## T3 — Song extraction and file naming

Pure logic plus fixtures; no network in the tests.

- `suno` module: parse a song page and return title, handle, display name, audio URL, cover URL.
  - Anchor on the `"media_urls"` / clip-id JSON state in the page, handle the backslash-escaped quotes; never byte offsets.
  - Validate: `https` song URL `suno.com/song/<id>`; audio and cover hosts come from the page, never hardcoded.
- Filename: `<handle> - <title>`, sanitized (no `/`, control chars, leading dots/spaces; length-capped), collision suffix (`-2`, `-3`, …) when the target exists.
- `http.Client.Stub` fixtures: one saved song page (trimmed to the JSON state), tests for extraction, sanitizing, collision choice.
- Acceptance: `blood test -k suno` green; a fixture page with no `image_large_url` fails with a clear error, not a panic.

Subtasks: extraction from fixture · filename sanitize and collision · stub-client tests.

Subagent brief: blood skill, `docs/PLAN.md`, `.references/page.html` (full song page for `5753eb86…`, trim to a fixture; the older `/tmp` fixture was lost to a reboot wipe), the `pkg/http` README.

**Done** — branch `t3-suno-extraction`, commit `0890b5f` (code + fixtures); `blood test -k suno` green (11 tests), no network in any test. Decisions recorded here:

- Extraction is two passes over the raw page: `unescape_payload` converts the flight escapes (`\"` `\\` `\/`, control letters, `\uXXXX` with surrogate pairs; lone surrogates → U+FFFD) for the whole page, then anchored string scans (`find_from`/`rfind`) locate each field relative to the `"media_urls":` anchor — never byte offsets, no `std.json.Cursor`.
- Field placement (from the real page): `title` and `id` are the **last** occurrences before the anchor; `handle` the **first** after it; `display_name` the **last** before the handle (two model-badge hits precede it); audio `url`, `encoding`, and `image_large_url` the **first** after it. The clip's top-level `"audio_url"` (`…/api/forbidden` dead end) sits before the anchor and is never consulted.
- Anchors include the value's opening quote (`"title":"`), so `read_json_string` starts at `anchor.len() - 1` — at the quote itself. It decodes the value's own escapes while scanning, so a title with quotes ends unambiguously.
- `parse_song_url` is plain string parsing (not `http.parse_url`), returning the canonical 36-char UUID; host limited to `suno.com`/`www.suno.com`. Audio and cover hosts come from the page, never hardcoded.
- One `SunoError` enum in the `fails` rows: `InvalidSongUrl { url }`, `MissingMediaUrls`, `MissingId`, `MissingTitle`, `MissingHandle`, `MissingDisplayName`, `MissingAudioUrl`, `MissingCoverUrl`. The no-cover fixture fails with `MissingCoverUrl`, not a panic.
- `song_filename` returns the **stem** (no extension — T4's job); an empty sanitized title falls back to the clip id, keeping the `<handle> - <id>` shape. `unique_path(dir, name)` returns the full path and puts the collision suffix **before** the extension (`song-2.m4a`).
- Char-literal trap: `'\\'` compared against `s.byte(i)` never matched at runtime — escape comparisons use numeric byte values (`0x5C`) throughout.
- Fixtures: `.references/page.html` (untracked) trimmed to `testdata/suno-song-page.json` (4,345 B, the escaped query state) and `suno-song-page-no-cover.json` (4,246 B, `image_large_url` field removed).

Carried into T4: `fetch_song_page` is the stub-tested page fetch (browser UA, 8 MiB cap); the audio GET keeps T2's 96 MiB cap. T4 passes `song_filename`'s stem plus extension to `unique_path` and gets the full path back.

## T4 — `download_suno_track` tool and MCP server

The user-visible tool.

- `pkg/mcp` stdio server: Runner/Session, Catalog, one tool `download_suno_track` with schema `{ url: string (required), dir: string (optional), format: "m4a" | "wav" | "mp3" (optional, default "m4a") }`, `call.decode<T>()`, `session.reply_tool`.
- Flow: parse/validate the song URL → fetch the page with a browser User-Agent → extract (T3) → GET audio (never HEAD; CloudFront answers 405) with `max_response_bytes` 96 MiB → if the bytes have no `ftyp` at offset 4, decrypt via T6 (rights → unwrap → AES-CTR → `ftyp` re-check) → transcode with `ffmpeg` when `format` ≠ `m4a` (wav: `pcm_s16le` 44.1 kHz; mp3: `libmp3lame -q:a 2`; missing binary → clear tool error) → GET cover → `make_dir_all` the target dir → write `<name>.<ext>` and `<name>.jpeg` with collision suffixes → reply with the paths and the title.
- `dir` default `~/Music/Suno`; `~` expanded; errors reply as tool errors with the reason (bad URL, page without media, cap hit, decryption failure, missing ffmpeg, write failure).
- `http.Client.Host` provided in `main` with the TLS backend from T2.
- Acceptance: `blood test` covers the flow against the stub client (success, bad URL, missing media, cap hit, collision, encrypted-bytes→decrypt path, bad format value); the server answers `initialize` and `tools/list` over stdio by hand.

Subtasks: tool schema and decode · download flow with stub · mango/decrypt wiring · ffmpeg transcode · stdio wiring and reply · error paths.

Subagent brief: blood skill, `docs/PLAN.md` (Mango section), `pkg/mcp` README (minimal server example), `pkg/http` README, T3's module, T6's module.

**Done** — `download.blood` + `main.blood` on the working tree (`blood test` stub coverage, stdio `initialize`/`tools/list` by hand). Forced decisions:

- `http.Client.Host` is provided in `main`; on toolchain 0.0.25 TLS is baked into `pkg/http`, so `tls.Unaudited` is not a separate provide (and that seam is 0.0.27+). Caps gained `.Env` so `$HOME` can resolve the default `~/Music/Suno`.
- Audio GET uses `execute_with_redirects` and a 96 MiB cap. Bytes without `ftyp` at offset 4 go through `mango.rights` → `unwrap` → `decrypt_ctr` → `ftyp` re-check.
- `wav`/`mp3` write a hidden `.bloodsuno-<id>.m4a` beside the destination, run `ffmpeg` (`pcm_s16le` 44.1 kHz / `libmp3lame -q:a 2`), then delete the temp. Missing `ffmpeg` is a named tool error.
- Stub tests cover success, bad URL, missing media, cap hit, collision suffix, encrypted decrypt, decrypt failure on garbage rights, bad `format`, and a missing cover URL.

## T5 — Live end-to-end check and release notes

- Real run: `download_suno_track` on `https://suno.com/song/183aa807-9fb6-410c-b0e9-0ea945232950` into a temp dir; both files exist, m4a plays (`ffprobe`: duration matches the page — 213.9 s), jpeg opens, names are `<handle> - <title>`.
- Format runs: same track with `format: "wav"` and `"mp3"` (ffmpeg present on this machine); outputs play, durations match.
- Second run into the same dir: collision suffix appears, no overwrite.
- CHANGELOG line under Unreleased; README set-up section verified against the real commands.
- Acceptance: the runs done by hand, results named in the PR.

Subagent brief: none (inline check with the maintainer's go).

**Done** — live MCP runs against `https://suno.com/song/183aa807-9fb6-410c-b0e9-0ea945232950` (title `Brighter Flicker Free Day`, handle `apocalypticscreamo330`):

- Temp-dir `m4a` + `.jpeg`: files named `apocalypticscreamo330 - Brighter Flicker Free Day.{m4a,jpeg}`; `ffprobe` duration `213.889` s; JPEG 1024×1024, magic `FFD8FF`, EOI `FFD9`.
- `format: "wav"` → `213.894` s; `format: "mp3"` → `213.894` s.
- Second `m4a` into the same dir wrote `…-2.m4a` (no overwrite).
- Default dir (omit `dir`): files under `~/Music/Suno`.
- Bad URL `https://example.com/song/x` returned tool error `bad song URL: …`. A missing clip UUID returned tool error `song page: HTTP 404`. A stub decrypt with garbage mango rights fails with a named decrypt error.
- README set-up (`blood pkg fetch`, `blood build -o bloodsuno`) matches the commands used; CHANGELOG Unreleased lists the tool, Mango decrypt, and optional `ffmpeg` formats.

## T6 — Mango decryption (rights, unwrap, AES-CTR)

The crypto module behind encrypted `media_urls` (plan: "Audio decryption — Suno's Mango DRM"). Pure logic plus fixtures; live rights fetch verified once at the end.

- `mango` module:
  - `rights(client, content_id, version) -> {key, iv, glt}`: `POST https://studio-api.prod.suno.com/api/mango/rights`, JSON body `{"content_params":{"content_id":…,"content_type":"clip"},"version":…}`, browser User-Agent + `Origin: https://suno.com`. Anonymous (verified live). `version` comes from `media_urls[0].encoding` (currently `"1.0.0"`); default `1.0.0`.
  - `unwrap(key_blob, iv_blob, glt, content_id) -> (audio_key[16], audio_iv[16])`: standard base64 decode (blobs use `+` `/`); AES-GCM key = `std.crypto.sha256(glt)`; each blob opens with `std.crypto.aes_gcm_open(key, nonce=blob[0:12], aad=content_id, sealed=blob[12:])`.
  - `decrypt_ctr(data, key, iv) -> data`: **AES-CTR, 128-bit counter, counter starts at iv.** The gap — `std.crypto` exposes GCM only. Resolve in order:
    1. Rebind the intrinsic: declare `@intrinsic("try_crypto_aes_ctr_xor")` (or the AES-NI block intrinsic) in the package and compile a probe; expanded-key material via the public `AesGcmKey` API if the intrinsic accepts it.
    2. Pure-Blood AES-128/256 block + CTR wrapper, tested against NIST SP 800-38A CTR-AES vectors.
    3. `openssl enc -d -aes-128-ctr -K … -iv …` via `std.sys.Process` (last resort).
  - `verify_ftyp(head) -> bool`: `ftyp` magic at offset 4 with a sane atom size; the decrypt path fails with a named error when this misses.
- Tests (offline): NIST CTR vectors for whichever AES path is chosen; unwrap round-trip using `std.crypto.aes_gcm_seal` (public) to build fixture blobs; `verify_ftyp` accept/reject; rights request shape against an `http.Client.Stub` (method, URL, body).
- Live check (once): rights + decrypt for clip `5753eb86-739e-46a7-9cd7-3fc1a51d6e15`; result `ftyp`-valid (`ffprobe` shows ~329.5 s). Reference implementation: `docs/reference/mango-decrypt.mjs` (proven in Node); encrypted samples and the song page in `.references/` (untracked).
- Acceptance: `blood test -k mango` green; the live decrypt produces a playable m4a.

Subtasks: rights fetch + stub test · unwrap with public GCM · AES-CTR path decision and implementation · ftyp verify and wiring contract for T4.

Subagent brief: blood skill, `docs/PLAN.md` (Mango section, risk 2), `docs/guide/ffi.md` + `std/crypto/aes_gcm.blood` public API (intrinsic probe), NIST SP 800-38A vectors, `docs/reference/mango-decrypt.mjs`.

**Done** — `mango/` module. Path chosen: **pure-Blood AES-128-CTR** (option 2). `try_crypto_aes_ctr_xor` is GCM `inc32` and the VM declines a rebind from this package. `unwrap` takes a `MangoRights` struct plus the clip id (lint: four consecutive `str`s were swappable). AES round keys are indexed as `16 * round`, not `4 * round`. `blood test -k mango` is offline; the live clip `5753eb86-739e-46a7-9cd7-3fc1a51d6e15` decrypted to a playable m4a, `ffprobe` 329.52 s, matching the Node reference byte-for-byte (sha256 `7194dcabbd11e1225cbebf6f1b66f1c9bdf43d621c724a4f83007295adb7adba`).

---

## Order

T1 and T2 run in parallel (T1 done). Then T3 and T6 in parallel — different modules, and T6's logic is stub-testable with its single live check. Then T4. Then T5. T2's result is a one-line decision recorded in the plan, not code that stays.