# To-do list S4 — CI fix: AC6 paste e2e in Firefox

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the CI check `check` green again for slice S4 without new scope.

**Spec:** `specs/1-todo-list/spec.md` (slice S4 of `specs/1-todo-list/plan.md`; this fix touches AC6 only).

## Diagnosis

- CI (`ci/test.sh`) runs `npx vitest run` then `npx playwright test` on 6 projects. Vitest passes locally (78/78) and `tsc -b` is clean, so the failure is in Playwright.
- The new test `AC6: pasted line breaks become spaces` in `e2e/title-rules.spec.ts` builds a synthetic paste with `new ClipboardEvent('paste', { clipboardData: dt, ... })` and only patches `clipboardData` when it is `null`.
- Gecko (Firefox) ignores the `clipboardData` member of `ClipboardEventInit`: its constructor makes its own `DataTransfer` filled from the non-standard `dataType` / `data` members (empty here). So in Firefox `ev.clipboardData` is non-null but empty, the fallback never runs, `getData('text')` returns `''`, the app's paste handler returns early, and the box stays empty. `AC6` fails on `firefox-desktop` and `firefox-mobile` (deterministically, so the CI retry does not help).

## Global Constraints

- Fix only the test helper; the app code (`src/App.tsx`) handles real pastes correctly and is covered by `src/App.title.test.tsx`.
- Do not change `playwright.config.ts` or `ci/test.sh`.
- Sandbox: `export npm_config_cache="$TMPDIR/npm-cache"` before `npm`/`npx`. Playwright browsers cannot be downloaded and local ports cannot be bound, so `npx playwright test` cannot run here; `npx playwright test --list`, `npx vitest run` and `npx tsc -b` can.

### Task 1: Always attach the test DataTransfer to the synthetic paste event

**Files:**
- Modify: `e2e/title-rules.spec.ts` (the `paste` helper only)

- [ ] In `paste()`, always define `clipboardData` on the event instance with `Object.defineProperty(ev, 'clipboardData', { value: dt })`, not only when it is `null`, so every engine's handler reads the `DataTransfer` the test filled. Add a one-line comment that Firefox ignores `clipboardData` in the init dict.
- [ ] Keep the test name `AC6: pasted line breaks become spaces` and its assertions unchanged.
- [ ] Run `npx tsc -b`, `npx vitest run` and `npx playwright test --list` (all must succeed).
- [ ] Commit: `fix(S4): attach clipboard data to the synthetic paste in every browser`.
