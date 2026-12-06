# Where this repo overrides pstack

The working method comes from
[pstack](https://github.com/cursor/plugins/tree/main/pstack), through the
[pstack-claude](https://github.com/michael-denyer/pstack-claude) port (MIT),
which tracks cursor/plugins and translates it for Claude Code. The method is to
reproduce before you fix, settle the data shape before you write logic, and
prove the result on the real artifact. Its skills are vendored into
`.agents/skills/` and its agents into `.agents/agents/`, under plain names such
as `poteto-mode`, `how`, and `poteto-agent`. `.agents/pstack/UPSTREAM` pins the
version, and `.agents/pstack/MANIFEST` lists the vendored paths. Do not edit a
vendored file by hand, because the next sync overwrites it. Record a
disagreement in this file instead. To take a newer upstream, run
`.agents/pstack/sync.sh`. It commits the update on a `pstack-sync/<tag>`
branch, so the update lands as a reviewed PR. `.agents/` is excluded from
eslint and prettier, so vendored files stay as `sync.sh` writes them.

- Claude project thread sessions load neither `.claude/skills`,
  `.claude/agents` nor the SessionStart hooks, so the Skill tool answers
  "Unknown skill: poteto-mode" there and `poteto-agent` is missing. They do
  load the user-level `~/.claude/skills` and `~/.claude/agents`.
  `scripts/link-repo-skills.sh` symlinks every skill in `.agents/skills/` and
  every agent in `.agents/agents/` there. Run it from a cloud environment's
  setup script, before the session starts. A session that already runs does
  not pick up new links, so the fallback is
  `bash scripts/link-repo-skills.sh --copy`, which copies instead. Until the
  copies register, spawn `general-purpose` in place of `poteto-agent` and tell
  it to read poteto-mode's `SKILL.md` before any work. When even the copy
  fails, `CLAUDE.md` imports poteto-mode's `SKILL.md`, so it is in context from
  the start of every session anyway.
- `poteto-agent` is the subagent a playbook spawns for delegated work. It does
  not replace running poteto-mode yourself.
- poteto-mode's instructions are at `.agents/skills/poteto-mode/SKILL.md`, and
  its playbooks are in `.agents/skills/poteto-mode/playbooks/`. Read them there.
  Do not search the filesystem for them.
- Tell a code subagent which branch to work on. One that starts from `main`
  rediscovers failures the session already fixed.
- Triage every bug unrelated to your task, and keep working on your task. A bug
  needs evidence before you write it anywhere. Each finding ends as a fix PR, a
  commit in the current PR, an issue, or a "did not reproduce" line. Never drop
  one silently. A tiny finding (about 30 lines or fewer, one change, no product
  or design decision, provable now) is fixed in this session: in the current PR
  when it sits in files the PR already changes, otherwise in its own small PR
  off `main`. Anything larger or riskier becomes a GitHub issue with steps to
  reproduce, what was observed, and the root cause or what was ruled out.
- Every brief you give a subagent carries this line: "List every failure
  unrelated to this task under `## Unrelated findings`, with the surface, the
  state and the evidence. Do not fix or file them. The parent triages each."

pstack is a method and knows nothing about this codebase. Where a playbook
disagrees with [`AGENTS.md`](../../AGENTS.md) or a rule in `.agents/rules/`, the
repo wins. The table lists the conflicts known today.

| pstack says | This repo does |
| --- | --- |
| The session-start hook says to work directly on smaller tasks | Run `poteto-mode` in the main session for every task, a question or a one-line edit included, unless the user opts out. Copy the playbook's steps into the todolist, and mark each step you skip `skip: <reason>` |
| A PR body has the sections Why, What changed, Scope, Tradeoffs, Blast Radius, and Verification | Use the sections of `.github/PULL_REQUEST_TEMPLATE.md`: What's changed?, Why?, and How to test. pstack's advice on length and plain sentences still applies |
| Models default `strongest judgment` and one panel seat to `fable` | Never dispatch a subagent on Fable. [`pstack-models.md`](../pstack-models.md) maps those roles to `opus` and drops Fable from the arena, architect, and interrogate panels. `CLAUDE.md` loads it. Do not run `/setup-pstack`, which writes a second sheet with Fable defaults |
| `poteto-help` and `setup-pstack` send you to `/setup-pstack` to pick models | This repo's models come from [`pstack-models.md`](../pstack-models.md), as the row above says. Do not run `/setup-pstack` |
| Skills carry instructions for Codex, GitHub Copilot, and other runtimes | This repo runs only Claude Code. `sync.sh` keeps the Pi mapping as upstream ships it and drops every other runtime. `DROPPED_RUNTIMES` in `sync.sh` lists them |
| `correct` adds per-line lint exceptions and a rule table in the agent instruction file | Fix the code rather than disabling a lint rule per line. A new agent rule goes in `.agents/rules/` with a row in the rules index of [`AGENTS.md`](../../AGENTS.md) |
