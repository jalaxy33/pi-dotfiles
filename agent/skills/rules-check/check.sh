#!/bin/bash
# Mechanical candidates for the working rules. A script can see language, test
# placement, and whether a declared name predates the change; everything else
# needs a reader, so the closing section lists what is left to judge.
#
# Rule text is quoted from rules.md next to this file, so a report cannot drift
# from the rule it cites.
#
# usage: check.sh
set -u
here=$(cd "$(dirname "$0")" && pwd)
rdoc="$here/rules.md"

repo=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "not a git repository"; exit 0; }
cd "$repo" || exit 0

echo "repo: $repo"
echo "uncommitted:"
git status --short | sed 's/^/  /'
echo "last commits:"
git log --format='  %h %s' -n 3 2>/dev/null
echo

# Added lines carry file:line and the text. Untracked files count, because a
# file made in this session is exactly what a check must see.
added=$(git diff HEAD --unified=0 | awk '
  /^\+\+\+ / { file = substr($0, 7); next }
  /^@@ / { if (match($0, /\+[0-9]+/)) line = substr($0, RSTART + 1, RLENGTH - 1) + 0; next }
  /^\+/ { print file ":" line ": " substr($0, 2); line++ }
')
# A clean tree means the last commit is the only change worth reading. A dirty
# tree is read as is, even when it only deletes: falling back to HEAD there
# would report lines this session never wrote.
if [ -z "$(git status --porcelain)" ] && git rev-parse --verify -q HEAD >/dev/null; then
  added=$(git show HEAD --unified=0 | awk '
    /^\+\+\+ / { file = substr($0, 7); next }
    /^@@ / { if (match($0, /\+[0-9]+/)) line = substr($0, RSTART + 1, RLENGTH - 1) + 0; next }
    /^\+/ { print file ":" line ": " substr($0, 2); line++ }
  ')
fi
untracked=$(git ls-files --others --exclude-standard | while read -r f; do
  grep -n '' "$f" | sed "s|^|$f:|"
done)
added="$added
$untracked"
# Names a reader must be able to look up are the ones the change declares;
# every other word in the diff is the language's, not the author's.
declared=$(printf '%s\n' "$added" \
  | grep -oE '\b(function|const|let|var|class|interface|type|enum)[[:space:]]+[A-Za-z_$][A-Za-z0-9_$]*' \
  | awk '{ print $2 }' | sort -u)

section() { printf '\n== %s ==\n' "$1"; }
quote() {
  local out
  out=$(awk -v want="## $1" '$0 == want { inside = 1; next } /^## / { inside = 0 } inside && NF { print "  " $0 }' "$rdoc")
  # A renamed heading would otherwise look like a rule with no candidates.
  if [ -z "$out" ]; then
    printf '  (rules.md has no "## %s" section: check.sh is stale)\n' "$1"
  else
    printf '%s\n' "$out"
  fi
}
or_none() { [ -n "$1" ] && printf '%s\n' "$1" || printf '  (none)\n'; }

section "non-English text"
quote language
or_none "$(printf '%s\n' "$added" | LC_ALL=C.UTF-8 grep -P '[\x{3040}-\x{30ff}\x{3400}-\x{4dbf}\x{4e00}-\x{9fff}\x{ac00}-\x{d7af}]')"

section "test code outside a test file"
quote tests
changed=$(git status --porcelain | awk '{ print $NF }' | grep -vE '(\.test\.|\.spec\.|_tests?\.|(^|/)tests?(/|\.)|/__tests__/)')
or_none "$(for f in $changed; do
  [ -f "$f" ] || continue
  grep -nE '^[[:space:]]*((describe|it|test)(\.|\()|#\[([A-Za-z0-9_:]+::)?test(\]|\())' "$f" | sed "s|^|  $f:|"
done)"

section "terms that predate nothing"
quote terms
or_none "$(git rev-parse --verify -q HEAD >/dev/null && printf '%s\n' "$declared" \
  | while read -r word; do
      [ -n "$word" ] || continue
      git grep -qw -- "$word" HEAD -- . >/dev/null 2>&1 || echo "  $word"
    done | head -20)"

section "not checkable here"
quote "not checkable here"
