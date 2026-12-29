# Dotfiles for pi

Personal configuration and settings for [Pi Coding Agent](https://pi.dev/).

## Requirements

- [pi](https://pi.dev/)
- [bun](https://bun.sh) — the package installer pi uses (`npmCommand` in `agent/settings.json`)

For used extensions:

- [pi-markdown-preview](https://github.com/omaclaren/pi-markdown-preview#install) requires: [`pandoc`](https://pandoc.org/installing.html), any Chromium-based browser, [mermaid-cli](https://github.com/mermaid-js/mermaid-cli).

## Usage

1. (Optional) Backup existing `.pi` config folder:

   ```sh
   mv $HOME/.pi $HOME/.pi.bak
   ```

2. Clone remote configs to `$HOME/.pi`:

   ```sh
   git clone https://github.com/jalaxy33/pi-dotfiles $HOME/.pi
   ```

    <details><summary>Easier clone for CN user</summary>

   ```sh
   git clone https://gh-proxy.org/https://github.com/jalaxy33/pi-dotfiles $HOME/.pi
   ```

    </details>

### Extra Commands

Put `$HOME/.pi/bin` on `PATH`, then:

- `pi-clear`: delete unprotected files under `~/.pi`. Built-in paths and
  [configured keep entries](pi-clear.json) are always protected.

  ```text
  pi-clear            # clean caches, state and sessions
  pi-clear --dry-run  # list what would be removed
  pi-clear --all      # also remove agent/npm and agent/git
  ```

- `pi-session-clean`: interactively remove saved pi sessions and their
  matching pi-recall cache directories.

  ```text
  pi-session-clean            # select and remove sessions (+ matching/orphan recall caches)
  pi-session-clean --dry-run  # simulate removal
  ```

- `pi-update`: run `pi update`, optionally bypassing registry mirrors in `~/.npmrc`.

  ```text
  pi-update --all                        # same as pi update --all
  pi-update --no-mirror --all            # fetch directly from registry.npmjs.org
  pi-update --no-mirror npm:<package>    # update one package from official npm
  ```

## Design Philosophy

### Principles

- **Fit my workflow, not for everyone** — solve real needs, not chase universality
- **Restrained yet flexible safety** — keep safeguards proportionate to risk and minimize unnecessary interruptions
- **Avoid unnecessary global context** — whatever a task doesn't need stays out of the prompt:
  - low-frequency tools stay undeclared and are called from `codemode` scripts
- **Checkable workflows as skills** — put verifiable procedures in global skills (`agent/skills/`) rather than `AGENTS.md` or `APPEND_SYSTEM.md`: always-loaded rules get glossed over, while skills load on demand with scripts and explicit `/skill:<name>` triggers

### Personal Preferences

- **Project trust** — I set [`defaultProjectTrust`](agent/settings.json) to `"always"` so Pi can load project extensions without asking

## Skills

The model may load an advertised [skill](agent/skills/) when its description matches the task. Use `/skill:<name>` to load it explicitly.

| Skill | Purpose | When it applies |
| -- | -- | -- |
| [first-principles](agent/skills/first-principles/SKILL.md) | Break down a task to its real goal, verified facts, and minimal options before planning or editing | By default (skips pure lookup/explanation and verbatim literal edits) |
| [commit](agent/skills/commit/SKILL.md) | Group changes by purpose, propose Git subjects and verify local commits | When preparing commits or proposing subjects; use `/skill:commit` to load it explicitly |
| [rules-check](agent/skills/rules-check/SKILL.md) | Review the requested work against applicable requirements without editing | Explicit only, e.g. `/skill:rules-check staged` |

## Extension list

### Local extensions

<details>
<summary><strong>List</strong></summary><br>

| Extension | Purpose |
| -- | -- |
| [model-defaults](agent/extensions/model-defaults.ts) | Fill missing provider settings from `default.providers` in [models.json](agent/models.json) and copy model capabilities and costs with `inherit: "provider/model"`. |
| [model-overrides](agent/extensions/model-overrides.ts) | Apply shared model metadata overrides across providers using provider/model regex rules in [models.json](agent/models.json), preserving explicit provider overrides. |
| [cliproxyapi-compaction-patch](agent/extensions/cliproxyapi-compaction-patch.ts) | Make CLIProxyAPI extension honor per-model compaction overrides in [settings.json](agent/settings.json). |
| [private-models](agent/extensions/private-models.ts) | Load providers from the untracked `agent/models.private.json` and inherit model capabilities without copying endpoints, protocols, or headers. |
| [tool-policy](agent/extensions/tool-policy.ts) | Hide selected package tools from the model in interactive or headless sessions using [tool-policy.json](agent/tool-policy.json). |
| [tool-preview-lines](agent/extensions/tool-preview-lines.ts) | Shorten collapsed previews of shell commands, file writes, and tool results without changing what the model receives. |
| [changelog-version-file](agent/extensions/changelog-version-file.ts) | Store the last Pi changelog version shown in `agent/.changelog-version` instead of `settings.json`. |
| [no-ext-changelog](agent/extensions/no-ext-changelog.ts) | Suppress extension update notices at startup without hiding Pi’s own changelog. |

</details>

### Core

| Extension | Description |
| -- | -- |
| [pi-webtools](https://github.com/jalaxy33/pi-webtools) | Web search and page, document, and repository fetching |
| [pi-subagent](https://github.com/jalaxy33/pi-subagent) | Interactive subagents without external dependencies |
| [pi-p2p](https://github.com/jalaxy33/pi-p2p) | Session-to-session messaging on one machine or across machines over tcp+token or ssh |
| [pi-improve](https://github.com/jalaxy33/pi-improve) | Task-oriented workflows with goal clarification, interruption recovery, and result verification |

### Safety

| Extension | Description |
| -- | -- |
| [pi-permission](https://github.com/jalaxy33/pi-permission) | Permission gate for commands, paths and paths outside the workspace: run, ask or block |

### Context

| Extension | Description |
| -- | -- |
| [pi-recall](https://github.com/jalaxy33/pi-recall) | Per-session local history, lossless tool-output offload, and exact recall after compaction |
| [pi-context-view](https://github.com/dimk90/pi-context-view) | Show context usage map and inspect the hidden parts |

### UI

| Extension | Description |
| -- | -- |
| [pi-markdown-preview](https://github.com/omaclaren/pi-markdown-preview) | Preview Markdown responses in the terminal or browser and export PDFs. |
| [pi-tps-meter](https://github.com/vskrch/pi-tps-meter) | Show live tokens per second and per-message history |

### Multimodal

| Extension | Description |
| -- | -- |
| [pi-voice](https://github.com/tychenjiajun/pi-voice) | Speech-to-text for Pi, with optional LLM post-processing. |

> `pi-voice` is currently not installed; reinstall with `pi install npm:@tychenjiajun/pi-voice` when needed.

### Model

| Extension | Description |
| -- | -- |
| [pi-cliproxyapi-provider](https://github.com/router-for-me/pi-cliproxyapi-provider) | Discover CLIProxyAPI models (bundled TPS display disabled in favor of `pi-tps-meter`) |

## For Maintainers

Before changing any of this repo, check the following documents:

- [Design](docs/design.md)
- [Maintenance](docs/maintenance.md)
- [Verification](docs/verification.md)
