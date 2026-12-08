# Working rules

The sections below are quoted by `check.sh` from this file, so a report never
says something the rule does not.

## language
Code, comments, and docs are in English. If the user explicitly asks for another
language, that artifact switches and the rest does not.

## tests
Tests live in their own files, never inside the module they test. A test earns
its place only by catching a bug that exists.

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

- naming, comments, brevity, and the plan questions: `APPEND_SYSTEM.md`
