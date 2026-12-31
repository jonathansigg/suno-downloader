# Changelog

All notable changes to Suno Downloader are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.0.0] - 2026-12-31

### Added

- MCP tool `download_suno_track`: download a public Suno song and its cover from a `https://suno.com/song/<uuid>` link, with optional `dir` and `format` (`m4a`, `wav`, or `mp3`).
- Local Mango decryption of encrypted CloudFront audio, then an `ftyp` check before the file is written.
- Optional `ffmpeg` transcode for `wav` (16-bit PCM, 44.1 kHz) and `mp3` (LAME VBR `-q:a 2`). Default `m4a` does not need `ffmpeg`.

### Changed

- The project is named Suno Downloader and is released as its own application under the MIT license, with copyright held by Suno Downloader.
