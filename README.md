# Dotfiles for pi

Personal configuration and settings for [Pi Coding Agent](https://pi.dev/).

## Requirements

- [pi](https://pi.dev/)
- [bun](https://bun.sh) — the package installer pi uses (`npmCommand` in `agent/settings.json`)
- [tmux](https://github.com/tmux/tmux) — `pi-tmux-subagent`
- [pandoc](https://pandoc.org/installing.html), any Chromium-based browser, [mermaid-cli](https://github.com/mermaid-js/mermaid-cli) — `pi-markdown-preview`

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

3. (Optional) If you want to use the same [skills I'm using](https://github.com/jalaxy33/skills-using):

   ```sh
   # (optional) backup $HOME/.agents
   mv $HOME/.agents $HOME/.agents-bak

   # clone skills repo
   git clone https://github.com/jalaxy33/skills-using $HOME/.agents

   # update skills to latest
   npx skills update -g
   ```

   Skills in `$HOME/.agents/skills/` are not auto-loaded; use `pi --skill <path>` when needed.

4. (Only if you maintain this repo) Enable the commit message hook:

   ```sh
   git config core.hooksPath .githooks
   ```

   `.githooks/commit-msg` rejects vague or sprawling subjects.

### Extra Commands

- `pi-clear`: remove everything under `~/.pi` that `pi-clear.json` does not
  list.

  ```
  $HOME/.pi/bin/pi-clear            # clean caches, state and sessions
  $HOME/.pi/bin/pi-clear --dry-run  # list what would be removed
  $HOME/.pi/bin/pi-clear --all      # also remove agent/npm and agent/git
  ```

## Design Philosophy

### Principles

- **Fit my workflow, not for everyone** — solve real needs, not chase universality
- **Restrained yet flexible safety** — guard only irreversible operations (git push, delete), no noisy prompts
- **Avoid unnecessary global context** — whatever a task doesn't need stays out of the prompt:
  - `$HOME/.agents/skills/` are not auto-loaded, passed in with `pi --skill` when a task needs them
  - low-frequency tools stay undeclared and are called from `codemode` scripts

### Deliberately Unused

- **Plan mode** — no need to lock agent in read-only. Write plans to files, execute with the subagent extension and workflows
- **Goal mode** — not useful enough
- **Background bash** — barely used

## Extension list

### Core

| Extension | Description |
| -- | -- |
| [pi-webtools](https://github.com/jalaxy33/pi-webtools) | Web search and page, document, and repository fetching |
| [pi-tmux-subagent](https://github.com/jalaxy33/pi-tmux-subagent) | Observable persistent subagents in tmux, each with its own Pi session (fork of [badlogic/pi-subagent](https://github.com/badlogic/pi-subagent); requires: [tmux](https://github.com/tmux/tmux)) |
| [pi-p2p](https://github.com/jalaxy33/pi-p2p) | Session-to-session messaging on one machine or across machines over tcp+token or ssh |

### Safety

| Extension | Description |
| -- | -- |
| [pi-permission](https://github.com/jalaxy33/pi-permission) | Permission gate for commands, paths and paths outside the workspace: run, ask or block |

### Context

| Extension | Description |
| -- | -- |
| [pi-context-view](https://github.com/dimk90/pi-context-view) | Show context usage map and inspect the hidden parts |

### UI

| Extension | Description |
| -- | -- |
| [pi-markdown-preview](https://github.com/omaclaren/pi-markdown-preview) | Preview conversation output with richer rendering (requires: [pandoc](https://pandoc.org/installing.html), any Chromium-based browser, [mermaid-cli](https://github.com/mermaid-js/mermaid-cli)) |
| [pi-tps-meter](https://github.com/vskrch/pi-tps-meter) | Show live tokens per second and per-message history |

### Config Utils

| Extension | Description |
| -- | -- |
| [pi-model-inherit](https://github.com/jalaxy33/pi-model-inherit) | Simplify model customization by inheriting configs from existing models |
| [pi-private-models](https://github.com/jalaxy33/pi-private-models) | Hide private model configs from revealing to public |
