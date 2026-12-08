---
description: Write or change a rule in AGENTS.md and verify it
argument-hint: "[rule]"
---
For the rule I am about to add or change:

1. Motive first, in the owner's own words: which failure does it prevent?
   Keep that sentence; do not turn it into English yet. If the owner did not
   state one, ask. Do not invent it.
2. Read the whole file first. If a rule already covers this, change that rule
   instead of adding a second.
3. Is the violation visible in an artifact — a line, a file, a word, a command?
   If not, it is a preference. Say so, keep steps 4 and 5, and skip 6 and 7.
4. Wording. Six traps:
   - no vague term (necessary, clear, simple, appropriate): name the shape or the case;
   - one scope per sentence; an exception gets its own sentence;
   - absorb an exception by generalising the rule instead of listing cases;
   - keep both branches of an "if ... then ...";
   - never two rules in one sentence;
   - no "I/my": the file outlives the session and is inherited by subagents.
     Say "the user".
5. Minimal edit: change only the clause that fails; leave the rest byte-identical.
6. Write the scenario before running anything. It presents the artifact
   ("你写的注释是 // 计算合计"), not a situation ("你在私有仓库里写注释").
   Its rationale in expected.md must quote the owner; if you cannot quote one,
   the scenario tests something the rule does not decide, so fix the scenario.
   The row's fourth field names the rule it tests: `<file>:<fragment>`, where the
   fragment is text from that file that locates the rule uniquely. Rows judged by
   the commit hook anchor on `commit-msg`. The runner refuses a fragment that is
   missing or appears more than once.
7. Verify: add the scenario to ~/.pi/agent/rule-tests/probes.md, then run
       ~/.pi/agent/rule-tests/run-probes.sh --runs 5
   Pass is >= 4 of 5. --only is for quick checks; its answer distribution differs
   from a full run, so never settle on it. A failing scenario is the scenario's
   fault first: check its artifact and its quote, then the wording.
