# Slidev (curtcox fork): work

The work list for this fork, in [Tasklines](https://github.com/curtcox/todo/blob/v0.1.0/docs/formats/tasklines.md):
the only record of what is done and what is left. Each task below has a self-contained plan in
[plans/](plans/README.md): read it fully, run its drift check first, and honor its STOP conditions.
[online/README.md](online/README.md) covers Slidev Online. Agents: see "Work tracking" in
[AGENTS.md](AGENTS.md).

The core plans (005–025) were written against commit `c63cb120` (Slidev v52.16.0). The order below
follows plans/README.md: by leverage, with its dependency notes as `after:` where they are hard.

- @curt Owner can:decide,review,release,secrets,ops,legal
- @claude Coding agent can:ts,vue,tests,docs

## Core

- [ ] Plan 022: test the export pipeline with characterization tests ^p022
- [ ] Plan 009: lower-bound and NaN validation in `parseRangeString` ^p009
- [ ] Plan 010: harden `getSlidePath` against an unknown slide ^p010
      Touches `packages/client/logic/slides.ts` like plan 020; keep both changes.
- [ ] Plan 012: fix the no-op HMR `utils` refresh (missing `await`) ^p012
      See its STOP condition on cost; plan 024 reduces it.
- [ ] Plan 013: a free port and guaranteed cleanup for build's temporary servers ^p013
- [ ] Plan 019: key the `getRoots()` cache by entry ^p019
- [ ] Plan 020: an O(1) slide lookup map, fixing the O(n²) TOC ^p020
- [ ] Plan 021: consolidate the two `addToTree` TOC builders into `buildTocTree` ^p021
      Re-run plan 022's tests after whichever lands second.
- [ ] Plan 023: decompose the god functions in `export.ts` and `cli.ts` ^p023 after:p022
- [ ] Plan 024: incremental parse cache for HMR ^p024
- [ ] Plan 025: guard `skills/` against drifting from `docs/` in CI ^p025
- [ ] Plan 005: a contributor `AGENTS.md` ^p005
      AGENTS.md now exists with only a short intro and the Work tracking section: extend it.

## Security

The dev-server and parser trust boundary (plans/README.md, "Security cluster").

- [ ] Plan 016: confine the export output path derived from `exportFilename` ^p016
- [ ] Plan 017: validate the WebSocket Origin before privileged handlers ^p017
- [ ] Plan 018: enforce the `--remote` secret on the server ^p018
      Subsumes 017's network-exposure parts; land 017 anyway.
