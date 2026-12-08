---
name: rules-check
description: Use before reporting work as done, or when the user asks whether the working rules were followed. Lists mechanical candidates from the working tree and quotes the rule each one touches.
---
Run `bash <this skill's directory>/check.sh` from the project you are checking:
it takes the repository root from the working directory, not from its own path.
It prints candidates and the rule text they touch; judging is yours.

For each candidate: the rule it breaks, the artifact (`path:line` or the commit
subject), and one sentence on what diverges. A candidate the quoted rule does not
actually cover gets "no" plus one word of why. Then the closing section lists
what the script cannot see — judge those against this session's files and
replies, or say in one line that they are not checkable here.

Report only. Do not fix anything.
