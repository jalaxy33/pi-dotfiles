# Maintenance conventions

Rules that apply when changing this repository.

## What may be written here

Every bullet must pass three tests at once:

1. It states a requirement: a concrete change either meets it or breaks it.
2. Compliance can be checked from the repository, a diff, a command, an explicit
   owner decision, or a review.
3. It constrains maintenance behavior rather than describing current layout or
   tool behavior; setting rationale belongs in `deliberate-choices.md`.

Format: one rule per bullet, imperative wording, no repeated rule. Name a path
only when the rule governs it; do not keep file inventories, counts, or current
configuration values in rules. A sentence that fails a test belongs in another
document or is deleted.

## Preservation

- Do not edit the built-in `CRITICAL` list in `bin/pi-clear`.
- Add any tracked path that must survive `pi-clear` and is not covered by
  `CRITICAL` or an existing `keep` entry to `pi-clear.json` `keep`; use a
  directory entry to preserve its whole subtree.
- Do not rely on `packageDirs` to preserve tracked files; `--all` removes them.
- Treat `.gitignore` and `agent/.gitignore` as the authoritative ignore lists;
  do not copy their patterns into documentation. Never commit secrets,
  sessions, caches, installed packages, or local state.
- Keep maintainer documentation under `docs/` and keep `"docs"` in
  `pi-clear.json` `keep`. Before committing changes to tracked paths or
  `pi-clear.json`, run `bin/pi-clear --dry-run --pi-dir .` and fix any tracked
  file listed for removal.

## Documentation

- Keep `README.md` user-facing; link maintainer documentation only in its final
  `For Maintainers` section. Do not duplicate `README.md` content in `docs/`.
- Do not put repository documentation or maintenance rules in
  `agent/APPEND_SYSTEM.md`; it is the appended system prompt for every session.
- Put checkable procedural rules in a skill under `agent/skills/` rather than
  in `agent/APPEND_SYSTEM.md`; keep `agent/APPEND_SYSTEM.md` to short
  session-wide defaults.
- Keep `agent/skills/rules-check/rules.md` and
  `agent/skills/rules-check/check.sh` in sync; do not rename a section heading
  quoted by `check.sh` without updating the checker.
- Treat `check.sh` output as candidates only; judge naming, comments, brevity,
  and problem verification and side effects manually against
  `agent/APPEND_SYSTEM.md`.
- Record only owner-confirmed choices in `docs/deliberate-choices.md`; do not
  turn it into a preference list or changelog. When changing a setting or
  extension described there, update or remove its entry in the same change.
- Title entries in `docs/deliberate-choices.md` with the setting key or
  extension name, not the current value; use `Where`, `Value`, `Why`, and
  `Note` bullets in the body.

## Checks

Run these from the repository root:

```sh
bash agent/skills/rules-check/check.sh
node agent/extensions/tests/run-tests.mjs
bin/pi-clear --dry-run --pi-dir .
```

Run the extension tests only when `@earendil-works/pi-coding-agent` resolves from
`agent/npm/node_modules`. After a Pi upgrade, run the extension tests and
`bin/pi-session-clean --dry-run` in an interactive terminal.
