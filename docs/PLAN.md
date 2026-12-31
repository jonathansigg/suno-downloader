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
- Resolution, no login required (verified live, Dec 2026):
  1. GET the song page with a browser User-Agent.
  2. The page embeds TanStack Query state (escaped JSON) with the clip: `title`,
     `display_name`, `handle`, `media_urls[0].url` (a `…cloudfront.net/1/clip/<id>.m4a`,
     downloadable without auth), `image_large_url` (`cdn2.suno.ai`, works with GET).
  3. Dead ends, ruled out by probing: no `og:audio` meta tag; legacy
     `cdn1.suno.ai/<id>.mp3` answers 403; `studio-api.prod.suno.com/api/get?clip_ids=`
     answers 404; the `audio_url` field is the literal `…/api/forbidden`.
- Saved per track: `<handle> - <title>.m4a` and `<handle> - <title>.jpeg`
  (filenames sanitized; collision-safe suffix if the file exists).
- Tool result: human-readable summary (title, artist, saved paths); JSON-RPC errors with a
  clear message for bad URL, page shape change, HTTP failure, or disk failure.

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
- **Accounts:** none — public song pages and CDN, no Suno login or API key.
- **Services and cost:** `suno.com` (song page), `*.cloudfront.net` (audio), `cdn2.suno.ai`
  (cover). Free, no rate-limit contract; a browser User-Agent is required (curl works
  without one, the server should send one anyway).
- **System rights:** `.Fs` (write under the download dir), `.Net` (HTTPS), `.Stdio` (MCP
  transport), `.Clock`/`.Random`/`.Scheduler` (pulled in by `pkg/http` grants).
- **Libraries:** `pkg/mcp` + `pkg/mcp/stdio` (server core and stdio transport), `pkg/http`
  (client; `Client.Host` in `main`), `pkg/tls` (backend, see Risks), `pkg/jsonrpc` (transitive).
  Std: `std.json`, `std.sys.Fs`, `std.sys.Stdio`, `std.path`.
- **Hardware:** none.

## Security and privacy

- **What leaves the device:** only HTTPS GETs to `suno.com`, the CloudFront distribution
  embedded in the song page, and `cdn2.suno.ai`. No tokens, no cookies, no telemetry.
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

- `blood check` and `blood test` pass; extraction is covered by offline tests with a saved
  song-page fixture and stubbed HTTP (`http.Client.Stub`).
- Built binary registered in an MCP client; calling `download_suno_track` with
  `https://suno.com/song/183aa807-9fb6-410c-b0e9-0ea945232950` saves a playable `.m4a`
  (verified by file size and `file` output) and a valid `.jpeg` under `~/Music/Suno`,
  named from the song's handle and title.
- Bad URL and a nonexistent song produce clear MCP tool errors, not crashes.

## Risks and open questions

1. **TLS backend (build-time spike).** `pkg/http` needs a `pkg/tls` backend:
   `tls.Unaudited` (pure Blood, explicitly "pre-alpha, unaudited") or `tls.awslc.Sys` +
   `tls.awslc.Live` (FFI to aws-lc, trusted native, needs `allow_ffi`). Spike both against
   `suno.com` and the CloudFront host first; prefer `tls.Unaudited` if the handshakes work,
   else `tls.awslc`. Last resort if both fail: shell out to `curl` via `std.sys.Process`.
2. **Page-shape drift.** Extraction parses escaped JSON inside the song page's script
   payload; Suno could restructure it. Mitigation: anchor on `"media_urls"` / the clip
   `id` rather than byte offsets, fail with a named error, keep the fixture test.
3. **CloudFront host may change.** Extract the full URL from the JSON; never hardcode
   `d2lwuy8qc234o3.cloudfront.net`.
4. **Response size.** `http.Client` buffers to `max_response_bytes` (default 8 MiB); a
   long track can exceed it. Set the request cap to 96 MiB.
5. **Filenames.** Titles are user-generated; sanitize to a safe character set, fall back to
   the song UUID if the title sanitizes to empty, add a numeric suffix on collision.

Open questions: none blocking. (Playlist support is deliberately deferred; the resolution
path for it is already known and recorded under "Later".)