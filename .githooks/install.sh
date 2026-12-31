#!/bin/sh
# Installs the hooks of this folder in this clone. Run it once per clone, and again when the hooks have changed:
#   sh .githooks/install.sh
# It copies them, so that they also run on branches that do not have this folder.
set -eu

from=$(cd "$(dirname "$0")" && pwd)
cd "$from/.."
to=$(git rev-parse --git-path hooks)
mkdir -p "$to"

if ! command -v perl >/dev/null 2>&1; then
	echo "Perl is missing. The check needs it, so please install it first." >&2
	exit 1
fi

if [ "$(cd "$to" && pwd)" = "$from" ]; then
	echo "git uses this folder directly, so there is nothing to install."
	exit 0
fi

for hook in pre-push commit-msg; do
	if [ -e "$to/$hook" ] && ! grep -q '\.githooks/install\.sh' "$to/$hook"; then
		echo "There is another $hook hook already: $to/$hook" >&2
		echo "Move it away, or call .githooks/$hook from it. Nothing was replaced." >&2
		echo "git gives the pre-push hook its list only once. With two hooks, save it first:" >&2
		echo '  list=$(cat); printf "%s\n" "$list" | sh .githooks/pre-push "$@" || exit 1; printf "%s\n" "$list" | <the other hook>' >&2
		exit 1
	fi
done
for hook in pre-push commit-msg; do
	cp "$from/$hook" "$to/$hook"
	chmod +x "$to/$hook"
done
echo "Installed in $to"

list=${XDG_CONFIG_HOME:-$HOME/.config}/suno-downloader/private-words.txt
if [ ! -e "$list" ]; then
	mkdir -p "$(dirname "$list")"
	(
		umask 077
		cat > "$list" <<'END'
# Words that must never get into a repository. One per line, upper and lower case do not matter.
# For example your last name, your street, your phone number, the name of your computer or of a private project.
# This file stays on this computer. Never copy it into a repository.
END
	)
fi
if ! grep -Eqv '^[[:space:]]*(#|$)' "$list"; then
	echo
	echo "One thing is left to do: write your own private words into"
	echo "  $list"
	echo "Names and streets have no pattern, so the check only finds them if they are in that list."
fi
