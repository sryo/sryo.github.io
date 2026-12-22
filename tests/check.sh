#!/usr/bin/env bash
# The everyday check: does the site build, with no broken local links?
# tests/run.sh covers build.sh itself, tests/site.mjs the pages in a browser.
set -uo pipefail
cd "$(dirname "$0")/.."

log=$(mktemp)
trap 'rm -f "$log"' EXIT
if ! bash build.sh > "$log" 2>&1; then
    tail -20 "$log"
    echo "✗ the build failed"
    exit 1
fi
grep '^warn:' "$log"

bad=0
for page in works.html work/*/index.html; do
    dir=$(dirname "$page")
    while IFS= read -r link; do
        [ -e "$dir/$link" ] || { echo "✗ $page links to $link, which doesn't exist"; bad=1; }
    done < <(grep -oE '<[a-z]+ [^<>]*(href|src)="[^"]+"' "$page" | sed -E 's/.*(href|src)="//; s/"$//; s/[?#].*//' |
        grep -vE '^$|^/|^[a-z]+:|&' | sort -u)
done
[ "$bad" -eq 0 ] && echo "✓ builds, and every local link resolves"
exit "$bad"
