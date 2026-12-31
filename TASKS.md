# Slidev (curtcox fork): work

The work list for this fork, in [Tasklines](https://github.com/curtcox/todo/blob/v0.2.0/docs/formats/tasklines.md):
the only record of what is done and what is left. Each task below has a self-contained plan in
[plans/](plans/README.md): read it fully, run its drift check first, and honor its STOP conditions.
[online/README.md](online/README.md) covers Slidev Online. Agents: see "Work tracking" in
[AGENTS.md](AGENTS.md).

The core plans (005–025) were written against commit `c63cb120` (Slidev v52.16.0). The order below
follows plans/README.md: by leverage, with its dependency notes as `after:` where they are hard.

- @curt Owner can:decide,review,release,secrets,ops,legal
- @claude Coding agent can:ts,vue,tests,docs
- @fragmentkit Fragment Kit, in ../Tools-for-pages-with-state-in-URL-fragments

## Core

- [ ] Plan 022: test the export pipeline with characterization tests ^p022
- [ ] Plan 009: lower-bound and NaN validation in `parseRangeString` ^p009
- [ ] Plan 010: harden `getSlidePath` against an unknown slide ^p010
      Touches `packages/client/logic/slides.ts` like plan 020; keep both changes.
- [x] Plan 012: fix the no-op HMR `utils` refresh (missing `await`) ^p012 done:2026-12-31
      See its STOP condition on cost; plan 024 reduces it.
  Done 2026-12-31. The refresh costs about 1 ms a save (highlighting and roots are cached), so the STOP condition on cost does not apply.
- [ ] Plan 013: a free port and guaranteed cleanup for build's temporary servers ^p013
- [ ] Plan 019: key the `getRoots()` cache by entry ^p019
- [x] Plan 020: an O(1) slide lookup map, fixing the O(n²) TOC ^p020 done:2026-12-31
  Done 2026-12-31: packages/client/logic/slideLookup.ts; the first slide keeps a repeated alias, as before.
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

## Diagnostics

- [x] Fragment Kit releases "Report a problem" (its ^diag-kit) ^diag-ready who:fragmentkit #external done:2026-12-27
  Fragment Kit v0.12.0 is released (2026-12-23) with it
  Finished in Tools-for-pages-with-state-in-URL-fragments as ^diag-kit on 2026-12-23 (tasklines audit --fix)
- [x] "Report a problem": send a diagnostic log through SubEtha ^diagnostics needs:tests after:diag-ready who:claude done:2026-12-23
  Owner decisions 2026-12-22. An app sends a log only when the person agrees: they press "Report a problem", or accept the offer made after an error. They see exactly what will be sent first. Tokens, keys and message contents are always removed. Reports are encrypted on the sender's device; only the topic's owner, and agents the owner gives a read-only key, can read them. Everyone can report, signed in or not. An unpaid user can send 5 reports an hour and 20 a day from one device; a report sent in parts counts once.
  Take it from the pinned Fragment Kit release, set this app's topic in its configuration (none in a fork until its owner sets one), and record this app's own steps and errors. Leave out the slides unless the person adds them. Test that reporting works signed out, that planted secrets are removed, and that nothing is sent without agreement. Disclose it where the app says what it sends.
  Claimed with --force: ^diag-ready is external and stays open here, but Fragment Kit v0.12.0 is released
  Held: Fragment Kit v0.12.0's feedback panel imports its QR reader (src/feedback/viewer.js, src/qr/scan.js, jsqr) as the editor starts, which online/tests/contracts/startup.spec.js refuses. The kit should load it when a report code is scanned. The rest is done, with the kit's report contracts passing in Chromium, on a local branch (problem-reports) that is not pushed
  Fragment Kit v0.12.1, which loads its QR code only when used, so startup.spec.js passes unchanged. The kit's problem report contracts pass in Chromium. Off until the owner runs subetha reports init @you/slidev-reports and sets feedback.problemReports in online/fragment-kit.config.json: online/docs/problem-reports.md
