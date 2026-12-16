---
name: first-principles
description: Deconstruct a problem to its real goal and verified facts, and test whether the problem itself is real before solving it. Run before acting on a complex, stuck, costly, or assumption-driven problem.
---
Analyze and verify only. Do not edit project files or start implementation during this check. Skip this skill for routine, obvious tasks unless the user invoked it.

Produce a brief in plain language with these exact sections:

1. `Deconstruct & Real Goal`: break the problem into its parts, ask "why" down to the layer you can actually change, and state the real goal in one sentence without prescribing a solution.
2. `Facts vs. Assumptions`: list the core beliefs behind the problem and tag each `[verified: <file:line | command output | user constraint>]` or `[unverified]`. Anything without direct evidence from this session—including habits, conventions, or guesses—is `[unverified]`.
3. `Is the Problem Real?`: take the central belief the problem rests on and answer each question briefly:
   - How do we know this is true?
   - Where did this belief or rule come from, and does that reason still hold?
   - How could it be proven wrong? (Run the cheapest read-only check now; if testing requires code changes, state the minimal test and stop.)
   - If it is not true, what would we do instead?
   End with a one-line verdict: **Real**, **Unverified**, or **False**.
4. `From-Scratch Path`: if the verdict is **Unverified** or **False**, stop—do not design a solution for an unproven problem; state only what would confirm it or recommend doing nothing. If **Real**, ignore the initial or conventional approach and build the smallest solution strictly from the `[verified]` facts.
