#!/usr/bin/env bash
# Fails if the repo does not follow the documentation standard:
# required files and README sections, a Mermaid diagram, real screenshots,
# no template placeholders and no marketing words. Only tracked files count.
set -u
cd "$(dirname "$0")/.."
fail=0
err() { echo "x $1"; fail=1; }

for f in README.md AGENTS.md CHANGELOG.md LICENSE docs/ARCHITECTURE.md docs/DECISIONS.md; do
  [ -s "$f" ] || err "missing $f"
done

for h in "## The problem" "## Stack" "## Architecture" "## Run it" "## Tests" "## How I built it" "## Roadmap"; do
  grep -qF "$h" README.md || err "README has no section: $h"
done

grep -q '```mermaid' README.md || err "README has no Mermaid diagram"

shots=$(git ls-files 'docs/screenshots/*.png')
[ -n "$shots" ] || err "no screenshot committed in docs/screenshots/"

# Each committed screenshot must really be a PNG, not an empty or renamed file.
for img in $shots; do
  [ "$(head -c 8 "$img" | od -An -tx1 | tr -d ' \n')" = "89504e470d0a1a0a" ] ||
    err "not a PNG image: $img"
done

# Every image the README shows must be committed, not just on this disk.
for img in $(grep -oE '\(docs/screenshots/[^)]+\.png\)' README.md | tr -d '()'); do
  git ls-files --error-unmatch "$img" >/dev/null 2>&1 || err "README shows an image that is not committed: $img"
done

docs=$(git ls-files '*.md' | grep -v '^\.github/')
leftovers=$(echo "$docs" | xargs grep -ln '{{' 2>/dev/null)
[ -z "$leftovers" ] || err "template placeholders left in: $(echo $leftovers)"

hype=$(echo "$docs" | grep -v '^AGENTS.md$' | xargs grep -niE 'production-grade|production-ready|blazing|revolutionary|seamless|cutting-edge|world-class' 2>/dev/null)
[ -z "$hype" ] || err "marketing words found:
$hype"

git ls-files | grep -qE '(^|/)\.env$' && err ".env is committed"

[ $fail -eq 0 ] && echo "ok: docs follow the standard"
exit $fail
