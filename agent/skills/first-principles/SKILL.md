---
name: first-principles
description: Deconstruct a task to its real goal, verified facts, and rebuilt options before planning or editing. Run by default; skip only for pure lookup/explanation or verbatim literal edits.
---
Run this breakdown before proposing a plan or editing files. Whether to proceed into implementation afterward is up to the task and user request, not this skill.

Skip only when the entire task is:
- lookup, reading, or explanation, or
- an exact literal edit or single named command specified verbatim by the user (e.g. typo fix, formatting, running one known command).

Write a brief in plain language (any place you rely on jargon or vague phrasing is not yet broken down) with these sections:

1. `Deconstruct & Real Goal`: split the problem into parts, ask "why" down to the layer you can change directly, and state the real goal in one sentence without naming any solution.
2. `Facts vs. Assumptions`: list the key beliefs behind the request and current setup; tag each `[verified: <file:line | command output | user constraint>]` or `[unverified]`, and mark real limits vs. inherited habits. Anything without direct evidence from this session is `[unverified]`.
3. `Verify Core Assumptions`: test the 1–2 critical assumptions the task depends on:
   - How do we know this is true?
   - Where did this belief or rule come from (and whose incentive/context does it serve, if applicable), and does that reason still hold?
   - What would prove it wrong? (Run the cheapest check that does not edit project files; if testing requires edits, state the minimal test.)
   - If it is not true, what would we do instead?
   End with a one-line verdict: **Real**, **Unverified**, or **False**.
4. `Rebuild From Facts`:
   - If **False**: do not design a solution; recommend doing nothing or reframing the goal.
   - If **Unverified**: do not build on it or shelve it as **False**; state the cheapest follow-up research or test (unless a verified path bypasses it or checking isn't worth the cost). After checking, record **Real**/**False** with evidence, or still **Unverified** with the blocker and remaining check.
   - If **Real**: state the smallest version from scratch and cut any unproven part instead of rewording it. When more than one viable approach exists, sketch 2–3 distinct paths built strictly from `[verified]` facts (compare with convention only afterward) and pick the smallest. Name any side effects beyond the ask (conventions, defaults, docs, user config), and if the chosen plan still relies on an unverified assumption, state its cheapest test before committing.

This skill is adapted from *How to Use First Principles Thinking to Solve Any Problem*; read `references/booklet-summary.md` if any step's intent is unclear.
