#!/usr/bin/env sh
# Runs every check of the Blood code, the same way in CI and by hand: check and test.
# Needs the Blood toolchain on PATH, or ~/.blood/bin/blood as a fallback.
set -eu
cd "$(dirname "$0")"
if ! command -v blood >/dev/null 2>&1; then
	PATH="$HOME/.blood/bin:$PATH"
fi
blood check
blood test