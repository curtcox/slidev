# Implementation Plans

Open implementation plans for this repository. Completed plans are removed when shipped (history lives in git). Which plans are open, in what order, is tracked in [`TASKS.md`](../TASKS.md): one task per plan.

Each plan is a **self-contained handoff**: read the plan fully before starting, run its drift check and verification commands, honor its STOP conditions, and when done, remove the plan file and tick its task in `TASKS.md`.

Verification baseline for core Slidev packages:

```sh
pnpm verify      # build → typecheck → lint → test
pnpm size:check  # verify tracked files stay within size limits
```

For Slidev Online verification commands, see [`online/README.md`](../online/README.md).

## Open plans

Each plan is a task in [`TASKS.md`](../TASKS.md), with its priority order and the hard dependencies
below as `after:`. You may cherry-pick: only the edges in **Dependency notes** are hard requirements.

> **Note on core audit plans (005–025):** These plans were originally authored against commit `c63cb120` (Slidev v52.16.0). Always run each plan's drift check first against current `main`.

## Dependency notes

- **023 requires 022:** Do not refactor `exportSlides`/serve handlers until the export characterization tests exist (023's safety net).
- **021 ↔ 022:** 021 moves `addToTree` into `@slidev/parser` as `buildTocTree`; 022 tests the export TOC path. They can land in either order; re-run the other's tests afterward.
- **018 subsumes the network-exposure parts of 017:** Still land 017 (Origin validation) as defense-in-depth regardless.
- **012 ↔ 024:** 012 makes the per-HMR `utils` refresh actually run (`await`); 024 reduces the parse cost that makes per-HMR work expensive. See 012's STOP condition if cost proves high before 024 lands.
- **010 ↔ 020:** Both touch `packages/client/logic/slides.ts` (`getSlide`/`getSlidePath`). Preserve both changes when landing the second one.

## Security cluster

Plans **016, 017, and 018** continue hardening the **dev-server + parser trust boundary** (building on `vite/importGuard.ts` and already-shipped read/write path confinement): confining `exportFilename` output paths (016), validating WebSocket Origins (017), and enforcing `--remote` authentication server-side (018).

## Findings considered and rejected (do not re-audit)

- **`export.ts` Playwright-resolution fallback chain** — deliberate 4-location fallback ending in a helpful `throw`, not swallowed errors.
- **`importGuard.ts` skipping dynamic imports with `${` template specifiers** — accepted limitation; defense-in-depth atop Vite's `server.fs.strict`, does not widen `fs.allow`.
- **`resolver.ts` `catch {}` blocks** — deliberate best-effort resolution fallbacks.
- **prettier v2 (`packages/vscode`) vs v3 (root)** — documented decision (`taze.config.ts`).
- **PlantUML default egress to `plantuml.com`** (`packages/parser/src/config.ts`) — by-design and documented.
- **Minor version drift** (`@types/katex` vs `katex`, `@hedgedoc/markdown-it-plugins` patch, `@lillallol/outline-pdf`) — low leverage; monitor rather than dedicating a plan.
- **Global-install E2E disabled in `smoke.yml`** — documented pnpm limitation, not a defect.

## Direction findings (unplanned ideas)

- **D1:** Agent deck-authoring LM tools (write side of `packages/vscode/src/lmTools.ts`, over `@slidev/parser`'s `stringify`/`parseSlide`).
- **D2:** A `skills/` generator (`scripts/gen-skills.ts`) behind plan 025's drift guard.
- **D3:** Backend-agnostic deck introspection (extract `lmTools.ts` into CLI subcommands or an MCP server).
- **D4:** Finish per-image snapshot export (`packages/slidev/node/integrations/snapshots.ts` TODO).
