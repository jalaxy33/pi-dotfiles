# Maintenance

These rules govern changes to this repository. See [Design](design.md) for
tradeoffs and [Verification](verification.md) for evaluating a proposed change.

## Changes

- Before changing README.md or a working rule, present the proposed
  wording, reason and consequences for owner approval. Approval covers
  only the reviewed change, including changes to this requirement.
- Keep secrets, sessions, installed packages, caches and machine-local state
  out of commits. Check the staged diff, not just the working tree.
  [Root](../.gitignore) and [agent](../agent/.gitignore) ignore rules are the
  authority for ignored paths.
- Leave the built-in `CRITICAL` list in [pi-clear](../bin/pi-clear) alone.
  Add any other tracked path that must survive cleanup to `keep` in
  [pi-clear.json](../pi-clear.json). A directory protects its subtree.
  Keep `docs` and `eval` there. Do not rely on `packageDirs`: `--all` removes them.
- Keep repository instructions out of the global system prompt. Reserve
  [APPEND_SYSTEM.md](../agent/APPEND_SYSTEM.md) for short session defaults;
  put reusable, checkable agent procedures in [skills](../agent/skills/).
- When changing [commit guidance](../agent/skills/commit/SKILL.md) or
  the local `commit-msg` hook, check that their subject conventions agree.

## Documentation

- Write [README](../README.md) for users. Link maintainer documents only
  under **For Maintainers**. Keep them in this directory.
- Explain owner-confirmed choices in [Design](design.md) only when the
  configuration does not explain why. Update or remove the explanation
  when a choice changes.
- State each maintenance requirement once, as an action that can be checked
  in a diff, by a command, or by review. Link to the source instead of
  copying inventories, values or ignore patterns.

## Checks

Run from the repository root. Before committing tracked changes or changes to
`pi-clear.json`, run:

```sh
git diff --cached
bin/pi-clear --dry-run --pi-dir .
```

Review the staged changes against the request and applicable rules.
For a separate review, use `/skill:rules-check staged`. Resolve any cleanup
entry that is a tracked path **or contains one**.

When the Pi SDK resolves from `agent/npm/node_modules`, run:

```sh
node agent/extensions/tests/run-tests.mjs
```

After upgrading Pi, run the extension tests and exercise
`bin/pi-session-clean --dry-run` in an interactive terminal. Report any
unavailable checks as such.
