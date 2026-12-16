# Working rules

The sections below are quoted by `check.sh` from this file, so a report never
says something the rule does not.

## language
Code, comments, and docs are in English. If the user explicitly asks for another
language, that artifact switches and the rest does not.

## tests
- Delete throwaway verification tests before finishing.
- Keep a test only if it guards a past bug, a non-obvious invariant, or a failure that would otherwise go unnoticed—never trivial wiring or internal details.
- Each test must cover a distinct failure mode; combine input variations into one test instead of stacking near-duplicate tests.
- Put tests in separate files when the public API suffices.
- Allow inline tests only where the language's convention uses them for private access; move them to an out-of-line test file once the file's inline test block exceeds ~50 lines in total or needs fixtures, mocks, or helpers.

## terms
A term has to come from somewhere the reader can check: the code, the docs, the
user's message, or the field's common vocabulary. Do not coin a name.

## commits
The subject names one area — the name the repo already uses for it — and one area
only. Format, length and the empty body belong to the git hook, not to this check.

## not checkable here
These already sit in the system prompt of every session, so they are not repeated
here. Judge them against this session's files and replies, or say in one line that
they cannot be checked.

- naming, comments, brevity, and problem verification and side effects: `APPEND_SYSTEM.md`
