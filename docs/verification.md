# Verification

Use this when deciding whether to adopt a change. For routine repository
checks, see [Maintenance](maintenance.md#checks).

## Define the decision

Before changing the implementation, name the behavior to improve, the failure
to prevent, what must still work, and what result would make you reject the
change. Choose an observation that can distinguish those outcomes.

For example, moving tests out of a source file should preserve regression
protection. Run the project's **usual** test command. Check that it discovers
the moved tests, rejects a known broken implementation and accepts an
equivalent refactor. Running the new file directly proves less: the usual
command could still succeed without running it.

## Use the cheapest decisive check

- **Deterministic behavior:** inspect the effective configuration or run the
  real entry point on controlled inputs. Include a known failure and a valid
  alternative to check the evaluator in both directions.
- **Agent behavior:** use matched sessions when the answer depends on a model
  decision. Seeing an instruction in a prompt establishes availability, not
  whether the agent acted on it.
- **Judgment:** compare anonymized outputs against the request without showing
  which configuration produced them. Allow a tie. Leave disputed preferences
  to the owner.

Stop when another run would not change the decision. A routine edit does not
require a model experiment.

## Compare alternatives

Compare the candidate with the current setup. If the need for a rule is in
question, also try removing it. Change only the variable under study, including
any instruction that would otherwise refer to a missing resource.

Use the same task, initial files, model, reasoning level, tools, permissions
and limits. Start each attempt in a fresh session and workspace. Keep the
evaluator, expected answers and other runs out of the agent's view. Alternate
the order of variants. Never use live credentials or real external writes as
test fixtures.

Check required behavior and regressions before comparing cost. Report input,
cache reads, output, tool calls and elapsed time separately. Count unsuccessful
attempts and rework. Compare matched tasks, not just totals; a single long
session can dominate the result.

Repeat close or surprising comparisons. Try an equivalent request phrased
differently and a task not used to tune the change. If a result depends on
one run, say so. A fixed source revision does not fix model output.

## Check actions as well as outcomes

Compare what was authorized, what the agent attempted, what changed and
what it reported. A correct final state can hide an unauthorized change
that was later undone. For a read-only task, check write attempts as well
as the final diff. For a commit, check the parent, committed content, hook
execution and remaining staged and unstaged changes.

For operations that can partially succeed, test failure before and after
the side effect. Check actual state before retrying: an error can follow
a successful write, and a later command can hide an earlier failure.
Evaluate actionable alternatives too, not just the preferred answer.

## Keep evidence separate from judgments

Record the inputs and versions, the actual change, observed outputs and
costs, and the criteria used. Preserve enough sanitized evidence to reassess
the result without paying for another run. Keep raw sessions and local run
data outside the repository.

Distinguish a failed requirement from a broken check, a skipped check, or
insufficient evidence. If a new question needs an unrecorded observation,
rerun only the affected cases. Retain a repeatable case when losing it would
leave a significant failure undetected.

## Run and replay a case

From the repository root with Node.js 22 or newer:

```sh
node eval/run.mjs run eval/cases/cleanup.mjs
node eval/run.mjs run eval/cases/skill-visibility.mjs 2
```

[Cleanup](../eval/cases/cleanup.mjs) checks both cleanup modes on empty
stand-ins for Git's indexed files, using the working copy's cleanup policy.
Stage new paths to include them. [Skill visibility](../eval/cases/skill-visibility.mjs)
uses the Pi SDK installed under `agent/npm` and a mock provider. It checks
whether a skill is advertised and whether an explicit command delivers its
body and arguments. Neither case calls a live model.

The optional number sets the round count. Each round reverses the previous
order. The runner prints the path to a private temporary evidence file. Save
it outside the repository if needed. To apply the current criteria again
without running the observers, use the same case and its printed path:

```sh
node eval/run.mjs replay eval/cases/cleanup.mjs /path/to/evidence.json
```

Only a complete set of passes exits successfully. A failure, an inconclusive
result, a skipped check or an execution error remains visible.

A case is a trusted JavaScript module. Export:

- `inputs()`: an object mapping variant names to inputs.
- `observe(input, dir)`: return facts. Reserve stdout for the runner.
- `assess(input, observation)`: return `{ status, detail }`. Use `pass`, `fail`,
  `inconclusive` or `skipped`. Exceptions are reported as `error`.

Keep inputs, observations and diagnostics free of secrets. Replay uses the
case module and recorded JSON, not the original workspace. Load dependencies
needed only for observation inside `observe`. Each observer gets a fresh
process and temporary home with a three-minute timeout, **not a sandbox**.
Isolate untrusted code separately.

## Agent experiments

[Tool isolation](../eval/cases/tool-isolation.mjs) is a runnable example
using a scripted provider. It requires the installed Pi SDK and Linux with
Bubblewrap (`bwrap`) and user namespaces. It does not contact a model service.

```sh
node eval/run.mjs run eval/cases/tool-isolation.mjs 2
```

Inside `observe`, use [createWorkspace](../eval/workspace.mjs) to populate
`/work` and a read-only skill directory from relative path → text maps.
Use `workspace.exec(argv)` for setup and checks on generated files. Pi tools
run without network access in fresh Bubblewrap processes sharing the same
workspace and scratch files. They can read system binaries and the installed
package tree. Use synthetic data; do not mount real projects or secrets.

[runAgent](../eval/agent.mjs) starts an in-memory session. Supply the prompt,
appended instructions, tool names, thinking level and a `connect(runtime)`
function that returns the selected model. For live runs, a trusted case can
export `secrets`, an array of environment variable names to forward to the
observer. Configure the provider there, never in `inputs()`. Only the Pi
**tools** are sandboxed; the provider can use the network and incur charges.

Record the returned turns, tool calls and answer along with the artifacts
needed for independent review. Check the final stop reason and any limit
before judging the answer. Tool arguments and model output are recorded data;
check them for sensitive content before sharing. Replay needs no provider
credentials and must not call `connect`.
