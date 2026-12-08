#!/bin/bash
# Ask a fresh session what it understands from one AGENTS.md, and compare the
# answers with expected.md.
#
# usage: run-probes.sh [--variant FILE] [--runs N] [--only 3,9] [--refresh] [--keep]
#
#   --variant  file to test; default ~/.pi/agent/AGENTS.md
#   --runs     repeats per scenario; default 3
#   --only     comma-separated scenario numbers
#   --refresh  rebuild the cached agent dir from the live config
#   --keep     keep this run's transcripts
#   --timeout  seconds per pi call; default 120
#
# Exit code 0 only when every scenario answered as expected in every run.

set -u

here=$(cd "$(dirname "$0")" && pwd)
variant="$HOME/.pi/agent/AGENTS.md"
runs=3
call_timeout=120
only=""
refresh=""
keep=""

while [ $# -gt 0 ]; do
  case "$1" in
    --variant) variant=${2:?--variant needs a file}; shift 2 ;;
    --runs) runs=${2:?--runs needs a number}; shift 2 ;;
    --only) only=${2:?--only needs a list}; shift 2 ;;
    --refresh) refresh=1; shift ;;
    --keep) keep=1; shift ;;
    --timeout) call_timeout=${2:?--timeout needs a number}; shift 2 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

[ -f "$variant" ] || { echo "no such file: $variant" >&2; exit 2; }
command -v pi >/dev/null || { echo "pi is not on PATH" >&2; exit 2; }
command -v jq >/dev/null || { echo "jq is not on PATH" >&2; exit 2; }

work=$(mktemp -d)
if [ -n "$keep" ]; then
  echo "transcripts: $work"
else
  trap 'rm -rf "$work"' EXIT
fi

# One cached agent dir, rebuilt when the live settings change. It lives outside
# the config repo so a run leaves no untracked files there.
cache="$HOME/.cache/pi-rule-tests/agent"
if [ -n "$refresh" ] || [ ! -f "$cache/.built" ] || [ "$HOME/.pi/agent/settings.json" -nt "$cache/.built" ]; then
  rm -rf "$cache"
  mkdir -p "$cache"
  cp "$HOME"/.pi/agent/*.json "$cache"/ 2>/dev/null
  [ -d "$HOME/.pi/agent/extensions" ] && cp -r "$HOME/.pi/agent/extensions" "$cache"/
  touch "$cache/.built"
fi
cp "$variant" "$cache/AGENTS.md"

# Anchor precheck: the 4th field of each row must occur exactly once in the file it
# names, compared whitespace-folded so a bullet wrapped at 80 columns still matches.
# This proves the quote is still there and unique; it cannot prove that the scenario
# tests that rule — that part is read by a person.
fold_text() { tr '\n' ' ' < "$1" | sed -E 's/[[:space:]]+/ /g; s/^ //; s/ $//'; }
stale=0
while IFS='|' read -r num want why rule; do
  case "$num" in ''|'#'*) continue ;; esac
  case "$num" in *[!0-9]*) continue ;; esac
  if [ -z "${rule-}" ]; then
    echo "expected.md $num: no anchor in the 4th field" >&2
    stale=$((stale + 1))
    continue
  fi
  file=${rule%%:*}
  frag=${rule#*:}
  case "$file" in
    AGENTS.md) target=$variant ;;
    commit-msg) target=$HOME/.config/git/hooks/commit-msg ;;
    *) echo "expected.md $num: unknown anchor file: $file" >&2; stale=$((stale + 1)); continue ;;
  esac
  if [ ! -f "$target" ]; then
    echo "expected.md $num: anchor file missing: $target" >&2
    stale=$((stale + 1))
    continue
  fi
  count=$(fold_text "$target" | grep -Fc -e "$frag")
  if [ "$count" != 1 ]; then
    echo "expected.md $num: anchor found $count times, want 1: $rule" >&2
    stale=$((stale + 1))
  fi
done < "$here/expected.md"
if [ "$stale" != 0 ]; then
  echo "$stale bad anchor(s); fix expected.md before spending model calls" >&2
  exit 2
fi

prompt=$(cat "$here/probes.md")

# One fresh session per run, all at once: a run shares nothing with another, so
# serial calls only add wall-clock time. `pi` writes one transcript per run into
# the run's own file, so parallel calls cannot collide.
run_one() {
  local i=$1
  ( cd "$work" && timeout "$call_timeout" pi --agent-dir "$cache" --no-session -p "$prompt" --mode json ) > "$work/run-$i.jsonl" 2>&1
  grep '^{' "$work/run-$i.jsonl" \
    | jq -r 'select(.type=="message_end") | (.message.content // []) | if type=="array" then (.[] | if .type=="text" then .text else empty end) else empty end' 2>/dev/null \
    | sed 's/\*\*//g' \
    | grep -oE '^[0-9]+\. ?(不合格|合格|说不清)' \
    | sed -E 's/^([0-9]+)\. ?(不合格|合格|说不清)/\1 \2/' \
    | awk '!seen[$1]++' > "$work/ans-$i.txt"
}

pids=()
for i in $(seq 1 "$runs"); do
  run_one "$i" &
  pids+=($!)
done
for pid in "${pids[@]}"; do wait "$pid"; done

echo "variant: $variant"
echo "runs: $runs"
# A scenario passes when at least 80% of the runs agree with expected.md and no more
# than two distinct answers appear. One stray answer is model noise; a split is not.
need=$(( (runs * 4 + 4) / 5 ))
echo "pass: >= $need of $runs, at most 2 distinct answers"
printf '%s\n' "----"
printf '%-3s %-6s %-26s %s\n' "#" "want" "answers" "verdict"

fail=0
total=0
while IFS='|' read -r num want why rule; do
  case "$num" in ''|'#'*) continue ;; esac
  case "$num" in *[!0-9]*) continue ;; esac
  if [ -n "$only" ] && ! printf ',%s,' "$only" | grep -q ",$num,"; then continue; fi

  total=$((total + 1))
  answers=""
  for i in $(seq 1 "$runs"); do
    got=$(awk -v n="$num" '$1 == n { print $2 }' "$work/ans-$i.txt")
    answers="$answers ${got:-?}"
  done
  tally=$(printf '%s\n' $answers | sort | uniq -c | awk '{ printf "%s×%s ", $2, $1 }')

  matches=0
  for a in $answers; do [ "$a" = "$want" ] && matches=$((matches + 1)); done
  distinct=$(printf '%s\n' $answers | sort -u | wc -l)
  if [ "$matches" -ge "$need" ] && [ "$distinct" -le 2 ]; then
    verdict="ok $matches/$runs"
  else
    verdict="MISMATCH $matches/$runs"
    fail=$((fail + 1))
  fi
  printf '%-3s %-6s %-26s %s\n' "$num" "$want" "$tally" "$verdict"
done < "$here/expected.md"

echo "----"
echo "$total scenarios, $((total - fail)) ok, $fail mismatch"
[ "$fail" = 0 ]
