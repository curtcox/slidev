# Slidev (curtcox fork)

curtcox's fork of [Slidev](https://github.com/slidevjs/slidev), a pnpm monorepo (see CONTRIBUTING.md
for its layout), plus Slidev Online in `online/` (see online/README.md). Open work has a plan in
`plans/`; plans/README.md says how to carry one out.

| Command           | What it does                                        |
| ----------------- | --------------------------------------------------- |
| `pnpm verify`     | build, typecheck, lint, test (tests need the build) |
| `pnpm size:check` | tracked files stay within size limits               |

Plan 005 (`plans/005-agents-md.md`) extends this file with the repository's conventions.

## Work tracking

Work is tracked in [TASKS.md](TASKS.md), a
[Tasklines](https://github.com/curtcox/todo/blob/v0.2.0/docs/formats/tasklines.md) list:
the only record of what is done, in progress and left.
Plans in `plans/` hold the design; each task names its plan.
Run the command line as `npx --yes github:curtcox/todo#v0.2.0` (below as `tl`).
Use it instead of editing the list by hand when it can make the change: its edits are read back and refused if anything else would change.

1. At the start, `tl next --who claude` lists what you can do (a hook prints it).
   `tl show REF` explains a task.
2. Before working on a listed task, claim it: `tl start REF --who claude`. Commit
   the claim on its own.
3. Add a note for the next session only when there is something it needs:
   `tl note REF "…"`, one line.
4. Finish with evidence, in the commit with the work: `tl done REF --note "…"`.
   Or give it back with a reason: `tl release REF --who claude --note "…"`. Name
   the task's `^id` in the commit message.
5. New work found along the way: `tl add "Title" [fields]`, with `after:` or
   `needs:` if it waits on something. Don't start it unless asked.

- When the owner answers a decision task in a session, tick it and quote the answer. "Not now"
  is an answer too: `tl defer REF --until DATE`, or `--after NAME` for what it waits for.
- `[/]` means someone is working on it now. When work stops, release it and say what is left.
- Put notes in single quotes, or the shell replaces `$` and backquotes.
- Never tick a task assigned to someone else, or tagged `#external`; add a note
  instead. Tasks needing secrets, dashboards, payment or legal decisions are
  `who:curt`: prepare what can be prepared in code, then say what is left.
- Never use `--force` to get past a refusal without saying why in a note.
- Steps within one session stay in the session's own todo list, not here.
- Never put secrets in the list. Name what is needed: `needs:"npm token"`.
- CI runs `tl check --strict`, so the list must stay free of warnings.
- `pnpm lint` formats Markdown, TASKS.md included: after a `tl` edit, run `npx eslint --fix TASKS.md`.
  The list still parses after formatting.
