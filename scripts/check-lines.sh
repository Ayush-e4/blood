#!/bin/sh
# Fails if any tracked or new text file is longer than 300 lines.
# LICENSE is exempt because its text must not be changed.
set -eu
cd "$(dirname "$0")/.."
limit=300
bad=0
list=$(mktemp)
trap 'rm -f "$list"' EXIT
git ls-files --cached --others --exclude-standard > "$list"
while IFS= read -r file; do
  [ -f "$file" ] || continue
  case "$file" in package.lock|LICENSE) continue ;; esac
  lines=$(wc -l < "$file" | tr -d ' ')
  if [ "$lines" -gt "$limit" ]; then
    echo "$file has $lines lines (limit $limit)" >&2
    bad=1
  fi
done < "$list"
[ "$bad" -eq 0 ] && echo "line limit: ok"
exit "$bad"
