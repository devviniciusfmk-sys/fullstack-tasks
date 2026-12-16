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

ls docs/screenshots/*.png >/dev/null 2>&1 || err "no real screenshot in docs/screenshots/"

# Every image the README shows must exist.
for img in $(grep -oE '\(docs/screenshots/[^)]+\.png\)' README.md | tr -d '()'); do
  [ -f "$img" ] || err "README shows a missing image: $img"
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
