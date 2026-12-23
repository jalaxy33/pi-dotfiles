---
name: commit
description: Prepare Git commits or propose commit subjects for selected changes.
---

Inspect the requested version and the repository's conventions. Group changes by purpose, not by file. Keep supporting code, tests and docs together. Separate independent changes.

Give each commit one accurate English subject: <scope>: <verb> <change>, at most 72 characters, no body. Use an established scope from the relevant history, or a grounded new one for a new area. Apply these constraints to every alternative.

Advice does not authorize staging or committing. A local commit does not authorize pushing.

Before committing, check the exact content to include and what must remain staged or unstaged. Preserve applicable hooks. If the state changes, reassess before proceeding.

Verify the actual commit and remaining changes. Report unexpected effects, even if corrected.
