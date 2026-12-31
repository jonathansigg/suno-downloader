# BloodSuno — build tasks

The v1 tasks, from [the plan](PLAN.md). This file is the task store: type, effort, priority and dependencies per task; issues come later, in this repo. Branches are `t<task>-<short-name>` until issues exist, then `issue-<number>-<short-name>`.

BloodSuno lives only in this private repo. The BloodApps repositories (`pkg/http`, `pkg/mcp`, `pkg/tls`, the guidelines) are read-only references and dependencies.

| # | Task | Type | Effort | Priority | Depends on |
|---|---|---|---|---|---|
| T1 | Scaffold the Blood package | Task | Medium | High | — |
| T2 | TLS spike: pick the TLS backend | Task | Small | High | — |
| T3 | Song extraction and file naming | Task | Medium | High | T1 |
| T4 | `download_suno_track` tool and MCP server | Task | Large | High | T2, T3 |
| T5 | Live end-to-end check and release notes | Task | Small | Medium | T4 |

Threads follow the project workflow: one implementer thread per task (sonnet), one review thread (opus) for T1, T3, T4; T2 and T5 are checked inline.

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

## T2 — TLS spike: pick the TLS backend

Answer the one open risk from the plan with a throwaway program, then delete it.

- Fetch `https://cdn2.suno.ai/image_large_183aa807-9fb6-410c-b0e9-0ea945232950.jpeg` and a CloudFront audio URL (from the song page) with each backend, in order:
  1. `tls.Unaudited` (pure Blood, no FFI) — preferred.
  2. `tls.awslc.Sys` + `tls.awslc.Live` (FFI, needs `allow_ffi: true`) — fallback.
  3. curl via `std.sys.Process` — last resort, only if 1 and 2 fail.
- Record which backend works in `docs/PLAN.md` (risks section) and set it in the scaffold's `main`.
- Acceptance: both URLs download byte-identical to curl's output; verification on (no skip).

Subagent brief: `pkg/tls` README, `pkg/http` README (backend choice), the two URLs above.

## T3 — Song extraction and file naming

Pure logic plus fixtures; no network in the tests.

- `suno` module: parse a song page and return title, handle, display name, audio URL, cover URL.
  - Anchor on the `"media_urls"` / clip-id JSON state in the page, handle the backslash-escaped quotes; never byte offsets.
  - Validate: `https` song URL `suno.com/song/<id>`; audio and cover hosts come from the page, never hardcoded.
- Filename: `<handle> - <title>`, sanitized (no `/`, control chars, leading dots/spaces; length-capped), collision suffix (`-2`, `-3`, …) when the target exists.
- `http.Client.Stub` fixtures: one saved song page (trimmed to the JSON state), tests for extraction, sanitizing, collision choice.
- Acceptance: `blood test -k suno` green; a fixture page with no `image_large_url` fails with a clear error, not a panic.

Subtasks: extraction from fixture · filename sanitize and collision · stub-client tests.

Subagent brief: blood skill, `docs/PLAN.md`, `/tmp/opencode/suno-research/song.html` (trimmed fixture), the `pkg/http` README.

## T4 — `download_suno_track` tool and MCP server

The user-visible tool.

- `pkg/mcp` stdio server: Runner/Session, Catalog, one tool `download_suno_track` with schema `{ url: string (required), dir: string (optional) }`, `call.decode<T>()`, `session.reply_tool`.
- Flow: parse/validate the song URL → fetch the page with a browser User-Agent → extract (T3) → GET audio (never HEAD; CloudFront answers 405) with `max_response_bytes` 96 MiB → GET cover → `make_dir_all` the target dir → write `<name>.m4a` and `<name>.jpeg` with collision suffixes → reply with the two paths and the title.
- `dir` default `~/Music/Suno`; `~` expanded; errors reply as tool errors with the reason (bad URL, page without media, cap hit, write failure).
- `http.Client.Host` provided in `main` with the TLS backend from T2.
- Acceptance: `blood test` covers the flow against the stub client (success, bad URL, missing media, cap hit, collision); the server answers `initialize` and `tools/list` over stdio by hand.

Subtasks: tool schema and decode · download flow with stub · stdio wiring and reply · error paths.

Subagent brief: blood skill, `docs/PLAN.md`, `pkg/mcp` README (minimal server example), `pkg/http` README, T3's module.

## T5 — Live end-to-end check and release notes

- Real run: `download_suno_track` on `https://suno.com/song/183aa807-9fb6-410c-b0e9-0ea945232950` into a temp dir; both files exist, m4a plays (duration matches the page), jpeg opens, names are `<handle> - <title>`.
- Second run into the same dir: collision suffix appears, no overwrite.
- CHANGELOG line under Unreleased; README set-up section verified against the real commands.
- Acceptance: the two runs done by hand, results named in the PR.

Subagent brief: none (inline check with the maintainer's go).

---

## Order

T1 and T2 run in parallel. Then T3. Then T4. Then T5. T2's result is a one-line decision recorded in the plan, not code that stays.