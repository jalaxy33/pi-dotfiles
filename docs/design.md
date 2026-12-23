# Design

This is a personal Pi setup. Optimize for work the owner actually does. A
reusable mechanism should work with a different policy, not anticipate every
possible workflow.

## Principles

- **Start with a failure.** Describe what goes wrong, who notices, and what
  would count as an improvement. Compare against doing nothing.
- **Separate mechanism from policy.** A tool can collect evidence or enforce
  a decision without choosing which policy applies. Keep project-specific
  judgments with the project.
- **Guide decisions before they are made.** Reserve permanent context for
  short, broadly useful defaults. For occasional guidance, account for the
  cost of advertising and loading it, and the risk of loading it too late.
- **Check the outcome.** A successful command can run zero tests. A loaded
  skill can go unused. Make missing evidence visible instead of reporting
  success.
- **Keep safeguards proportionate.** Ask for judgment where a wrong action
  matters. Prefer a reliable mechanical check for a hard constraint and
  review for questions that depend on intent.
- **Justify ongoing costs.** Include repeated requests, tool output, rework
  and upkeep. Verify as thoroughly as needed; keep only the checks that
  protect against a meaningful failure not already caught elsewhere.

## Decisions

### Commit guidance and review

[Commit](../agent/skills/commit/SKILL.md) is advertised so its conventions
can guide grouping and subject selection before a hook sees the message.
[Rules-check](../agent/skills/rules-check/SKILL.md) is explicit only. A
working tree diff cannot identify who made a change or show exactly what
is staged. Review the requested version instead of scanning every session.

Skills guide decisions, not permissions. The model can miss a skill when
the task changes mid-session. [Git permissions](../agent/permission.json)
also cover creating commit objects and updating refs directly: those
operations can change history without running `commit-msg`. Approval covers
the tool call, not a particular snapshot of the index.

### Project trust

The owner wants project resources to load without a trust prompt in the
usual working directories. The fallback is set in
[agent/settings.json](../agent/settings.json) under `defaultProjectTrust`.

This trades a review opportunity for convenience: a new checkout can supply
executable extensions. [Tool permissions](../agent/permission.json) govern
selected actions after startup, not which code Pi loads. Revisit the trust
default if working with unfamiliar repositories becomes routine.
