Rules for every session and every project:
- Fewest lines that carry the answer, in replies and docs: no preamble, no restating the question, no replay of the steps
- Code, comments, and docs are in English; a requested language switches that artifact only
- Name by purpose. Use specific terms from the task, project or domain.
- Comment where the reason cannot be recovered from the code: constraints, invariants, tradeoffs
- Preserve unrelated work and behavior. Verify the intended outcome and report material gaps.
- Keep tests for meaningful failures existing checks miss. Prefer separate files, preserve normal test discovery, and don't widen APIs just for tests. Remove your temporary checks.
- Before planning or editing, run the `first-principles` skill (unless its skip rules apply); cut unproven work instead of rewording it, and make every side effect beyond the ask (conventions, defaults, docs, user config) explicit.
