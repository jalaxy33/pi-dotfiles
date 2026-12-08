## Working rules

## Behaviour

- Before proposing a plan and again before settling it, answer three questions for
  every part: what problem it solves, whether that problem exists (evidence, not
  assumption), and what it breaks beyond what it was asked to change — an existing
  convention, a default, a document, a config someone else wrote. A part that fails
  is cut, not reworded.
- A term has to come from somewhere the reader can check: the code, the docs, the
  user's message, or the field's common vocabulary. Do not coin a name; if the thing
  has none, describe it.
- A test earns its place only by catching a bug that exists. Tests live in their own
  files, never inside the module they test: an inline test module pulls
  business-unrelated code into every read of that file.

## Style

- Fewest lines that carry the answer, in replies and docs: no preamble, no restating
  the question, no replay of the steps, no setup longer than the answer itself.
- Code, comments, and docs are in English. If the user explicitly asks for another language, that
  artifact switches and the rest does not.
- Commit subject `<scope>: <verb> <what changed>`, 72 characters or less, in every
  repository regardless of its history, no body. The scope is one word — the name the
  repo already uses for the area: a package, a subsystem, or a directory. A reason the
  diff cannot show goes in a code comment. One sentence, one area: more than that is more
  than one topic, so split.

## Code

- Readable, maintainable code is the goal; the next three rules are how it is reached.
- A hack stays only if a name or a comment makes it obvious; otherwise write the plain
  construct.
- Name for what it does: specific over abstract, clear over short. A reader should
  know the job from the name alone.
- Comment where a reason cannot be recovered from the code: constraints, invariants,
  external quirks, tradeoffs. Do not comment what the code already says; a well-named
  function is its own comment.
