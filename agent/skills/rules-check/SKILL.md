---
name: rules-check
description: Check this session's work against the working rules. Run it before a plan is presented, a commit is made, or work is reported done, and whenever the user asks; it reports each violation with the artifact it touches.
---
Run `bash <this skill's directory>/check.sh` from the project you are checking:
it takes the repository root from the working directory, not from its own path.
It lists this session's artifacts against the rules in `rules.md`, quoting the
rule each one touches. The rules change; this procedure does not.

For each candidate: the rule, the artifact (`path:line` or the commit subject),
and one sentence on what diverges. A candidate the quoted rule does not cover
gets "no" plus one word of why. The closing section names what the script cannot
see; judge those against this session's files and replies, or say in one line
that they cannot be checked.

Report only. Do not fix anything.
