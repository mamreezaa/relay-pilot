# Plan: todo-list

- Status: approved
- Spec: `specs/todo-list/spec.md`
- Branch: `feature/todo-list`. Each slice is a PR stacked on it; the branch merges to `main` when the last slice is in.

## Approach

| Option | How | Trade-off |
|---|---|---|
| **A. Pure task module + React `useReducer` + thin storage adapter** | A framework-free TypeScript module holds the task model (`id`, `title`, `done`, `createdAt`, `completedAt`), the actions (add, tick, untick, delete), title normalisation and validation, and a `sortTasks` function that derives the display order from timestamps. React renders it through `useReducer`. A small adapter loads `todo-list.v1` once at start (wrapped in try/catch, falls back to an empty list) and writes the whole list after every change. | No extra dependencies. The rules (R5, R6, R11 to R13) get fast Vitest unit tests, separate from the UI. Display order is always rebuilt from timestamps, so untick (R13) and reopen (R15) come out right without extra work. It costs a little hand-written state code. |
| B. Order kept as array position | Move items within the array: insert at the top, move to the bottom on tick. | Simpler at first, but untick has to find the creation-time slot again (R13), and order after reload depends on how the array was saved. It is easy to get wrong. |
| C. State library with a persist plugin (e.g. Zustand `persist`) | The library owns state and writing to localStorage. | Adds a dependency for one small screen of state. It controls its own storage format and error handling, which makes R16 (bad data or no localStorage) and R17 (no live sync, last write wins) harder to guarantee. |

**Choice: A.** Deriving order from `createdAt` and `completedAt` meets R11 to R13 and R15 by design. Reading storage only at load, and never listening for the `storage` event, gives R17. A try/catch adapter gives R16. Nothing is added beyond the R2 stack.

**Effect on slices:**
- S1 is a walking skeleton. It scaffolds Vite, React and TypeScript, sets up Vitest, sets up Playwright with 6 projects (Chromium, Firefox and WebKit, each at 1280x800 and 375x667), and adds `ci/test.sh`. Then each later slice extends the task module, the UI and both test suites together.
- Persistence (S3) comes after tick and delete because its ACs need them: AC19 ticks a task and AC20 deletes one.
- AC27 needs all 4 PRD examples (Add, Tick, Reopen, 201 characters), so it goes in the last slice.

**Notes:**
- The repo is not quite empty, as the spec says. Besides `.git` it has `README.md` and `.github/workflows/ci.yml`.
  - CI runs on PRs to `feature/**` and `main` (Ubuntu, Node LTS). It runs `ci/test.sh` if that file exists, otherwise `npm test`.
  - S1 must add `ci/test.sh`. It installs the Playwright browsers with system dependencies (`npx playwright install --with-deps`), then runs `npx vitest run` and `npx playwright test`.
- The spec states no `Before:` lines and no Order and priority section. The order below comes from dependency, walking skeleton, value and risk only.
- No order clash was found.

## Slices

### S1: Open the app and add tasks that show newest first
- ACs: AC1, AC2, AC3, AC4, AC12, AC13, AC14
- Repo: mamreezaa/relay-pilot
- Depends on: none
- Why here: walking skeleton. This is a new system, and this is the thinnest end-to-end path: scaffold, dev server, input, Enter adds a task, ordered list, the empty-state text on first load, Vitest and the 6-project Playwright config, and `ci/test.sh` so CI runs both suites from the first PR.
- Size: M (~800 lines, including scaffold and config)

### S2: Tick, untick and delete tasks
- ACs: AC15, AC16, AC17, AC18, AC23, AC24, AC25, AC26
- Repo: mamreezaa/relay-pilot
- Depends on: S1
- Why here: urgency and value. Completing, undoing and removing tasks are PRD Requirements 2 to 4, the core use once adding works. Kept together because they share the task row:
  - the checkbox and delete button and their accessible names (AC24);
  - the one-action check across add, tick, untick and delete (AC25);
  - the empty state coming back after the last delete (AC23);
  - the no-edit-controls check on the finished row (AC26).
- Size: M (~500 lines)

### S3: Keep the list after closing and reopening the app
- ACs: AC19, AC20, AC21, AC22
- Repo: mamreezaa/relay-pilot
- Depends on: S2
- Why here: dependency. AC19 needs ticking and AC20 needs deleting, both from S2. It also ranks next on value: the Intent asks that the list is still there the next day. Contents:
  - the storage adapter for `todo-list.v1`, saving the whole list on every change;
  - in-memory fallback when stored data is unreadable or localStorage is unavailable;
  - no cross-tab listener, so the last write wins.
- Size: M (~400 lines)

### S4: Title rules for whitespace, line breaks and length, plus the full cross-browser gate
- ACs: AC5, AC6, AC7, AC8, AC9, AC10, AC11, AC27
- Repo: mamreezaa/relay-pilot
- Depends on: S3
- Why here: urgency and value. These guard rules matter less than the core flows in S1 to S3. AC5 to AC11 share one normalise-and-validate path:
  - line breaks become spaces, then the title is trimmed;
  - `Intl.Segmenter` counts grapheme clusters, with a 200 limit;
  - the error message shows and hides as AC10 describes;
  - the input has no `maxlength`.
  - AC27 is here by dependency: its Playwright run needs all 4 PRD examples, and '201 characters' lands only in this slice.
- Size: M (~500 lines)
