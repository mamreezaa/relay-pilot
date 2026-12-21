# Share of tasks done, S1 (web) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The web app shows how many tasks are done as a count, a percentage and a bar under the 'To-do' title.

**Architecture:** A pure function `progressOf` counts all tasks. A small component `ProgressLine` shows the result between the `h1` and `.add-card`. `App.tsx` gives it `tasks`, not the searched `content`. Nothing is stored.

**Tech Stack:** TypeScript, React, Vite, Vitest, Playwright. No new dependency.

**Spec:** `specs/27-share-of-tasks-done/spec.md` (slice S1 of `specs/27-share-of-tasks-done/plan.md`)

## Global Constraints

- Every new test names its AC first in its title, as `AC233: …` (AC232 to AC262).
- New browser tests go in `e2e/progress.spec.ts`, which runs on 6 projects (3 browsers, 1280x800 and 375x667). A test with fixed sizes sets its own viewport.
- Each new browser test takes exactly one screenshot with a local `proof(page, testInfo, 'AC…')` helper (attachment `qa-<AC>`, as in `e2e/look.spec.ts`), while the state that proves the AC is on screen and before the test changes it, with the line in view.
- In existing tests, only the title-to-card check of AC147 in `e2e/look.spec.ts` changes. Any other failing test means the code is wrong.
- `package.json`, the storage keys (`todo-list.v1`, `todo-list.groups.v1`) and the saved format do not change.
- No file in `src` contains `/todos`, `/groups` or `fetch(`, also not as an import path.
- The line is not a `<section>`. It has no `aria-live`, no role `status` or `alert`, no transition or animation, and nothing in it takes the focus.
- Look: the line is 24px below the title and above the add card (from the 24px gap of `main`, no own margin) and as wide as the content. Count 15px, line height 22px, #5F5F66. Percentage 15px, line height 22px, weight 600, #1A1A1A, right-aligned. The bar is 8px below them, 8px high, radius 4px, track #DCDCD6, fill #2F5BEA. The texts share a baseline and stay at least 12px apart; the count wraps first.
- Default test data ('the 5 tasks'): 'Call mom' (open, no group), 'Buy milk' (open), 'Buy bread' (open), 'Eggs' (done) in 'Groceries', 'Email boss' (open) in 'Work'. A third group, 'Home', is empty.
- Run only the tests you touch, by name. Never the full suite.

## Review Focus

- A task whose group no longer exists still counts: AC235 (Task 1 unit, Task 2 browser).
- 100% goes back below 100% when a task is added after all are done: AC237 (Task 1).
- The question about deleting a group is open: the line keeps its count until 'Delete group': AC243 (Task 2).
- The last task goes while empty groups stay, and the line comes back with the next task: AC244 (Task 2).
- A search that hides every task leaves the line as it is: AC238 (Task 2).

---

### Task 1: The line with its count, percentage, bar and look

**Files:**
- Create: `src/progress.ts`, `src/progress.test.ts`, `src/ProgressLine.tsx`, `e2e/progress.spec.ts`
- Modify: `src/App.tsx`, `src/App.css`, `e2e/look.spec.ts` (AC147 only)

**Interfaces:**
- Consumes: `Task` from `src/tasks.ts`.
- Produces:
  - `src/progress.ts`: `export interface Progress { done: number; total: number; percent: number }` and `export function progressOf(tasks: readonly Task[]): Progress | null` (null without tasks).
  - `src/ProgressLine.tsx`: `export default function ProgressLine({ tasks }: { tasks: readonly Task[] })`, which renders nothing when `progressOf` gives null.
  - Classes: `.progress` (wrapper `<div>`), `.progress-texts` (`aria-hidden="true"`, count `<span>` then `.progress-percent` `<span>`), `.progress-bar` (the `progressbar`), `.progress-fill`.
  - `e2e/progress.spec.ts` helpers for Tasks 2 and 3: `seed(page, tasks, groups)`, `task(id, title, extra)`, `FIVE` and `GROUPS` (the default data), `near`, `box`, `proof`, and `expectLine(page, count, percent)`, which checks the text of the count, the text of `.progress-percent`, and `aria-valuenow` and `aria-valuetext` of the bar.

- [ ] **Step 1: Write the failing unit tests** in `src/progress.test.ts`
  - `AC236: the percentage is rounded down`: `it.each` for done/total → percent: 1/3 → 33, 2/3 → 66, 29/50 → 58, 1/200 → 0, 199/200 → 99, 200/200 → 100.
  - `AC235: every task counts, also one whose group no longer exists`: 5 default tasks → `{ done: 1, total: 5, percent: 20 }`; with a sixth, open task in an unknown group → `{ done: 1, total: 6, percent: 16 }`.
  - `AC244: without tasks there is no progress`: `progressOf([])` → `null`.
- [ ] **Step 2: Run** `npx vitest run src/progress.test.ts`. Expected: FAIL, the module is missing.
- [ ] **Step 3: Implement `progressOf`.** The percentage is `Math.floor((done * 100) / total)`; dividing first gives 57 for 29 of 50.
- [ ] **Step 4: Run it again.** Expected: PASS.
- [ ] **Step 5: Write the failing browser tests** in `e2e/progress.spec.ts`, with the 5 tasks unless stated
  - `AC232: the line is between the title and the New task field`: the box of `.progress` starts below the `h1` and ends above the 'New task' field.
  - `AC233: the line shows the count, the percentage and a bar`: `1 of 5 tasks done`, `20%`; the count starts at the left edge of the line, the percentage ends at its right edge; the fill starts at the left edge of the bar and is one fifth of its width.
  - `AC234: with one task the text is in the singular`: only 'Call mom', open: `0 of 1 task done`, `0%`, fill width 0. Tick it: `1 of 1 task done`, `100%`, the fill is as wide as the bar.
  - `AC237: the bar is filled to the rounded percentage and is full only at 100%`: at 1280x800 with 2 of 3 done the fill is 475px and the bar 720px. Tick the third: 720px. Add 'Rice': `3 of 4 tasks done`, `75%`, 540px. Sizes within 1px (`near`). The 475px and 480px differ by more than that, so the check is real.
  - `AC254: at 1280x800 the line matches the design`: the line from 280 to 1000, top 112; the font values and colours above; the percentage ends at 1000; the bar's top 142, 720x8, radius 4px, track colour; the fill 144px wide with its colour, `transition-duration` 0s and `animation-name` none; the top of `.add-card` 174.
  - `AC255: at 375x667 the line has the same sizes and gaps`: the line from 24 to 351, top 112; the bar 327x8; the fill 65px; the top of `.add-card` 174; no sideways scroll.
  - `AC257: the logo and the task rows keep their size`: the logo 40x40 with its top at 48; the 'Call mom' row's `.task` 64px high.
  - In `AC147` of `e2e/look.spec.ts`, replace the check 'title to card' by title to `.progress` 24 and `.progress` to card 24. Change nothing else there.
- [ ] **Step 6: Run** `npx playwright test e2e/progress.spec.ts` and `npx playwright test e2e/look.spec.ts -g AC147`. Expected: FAIL, there is no `.progress`.
- [ ] **Step 7: Implement `ProgressLine`, its CSS and its place in `App.tsx`**, directly after the `h1`.
  - The count is `${done} of ${total} tasks done`, with `task` when the total is 1.
  - The bar: `role="progressbar"`, `aria-label="Tasks done"`, `aria-valuemin` 0, `aria-valuemax` 100, `aria-valuenow` the percentage, `aria-valuetext` such as `20%, 1 of 5 tasks done`.
  - The width of the fill is the percentage, as an inline style.
  - New custom property `--track: #DCDCD6`. The other colours exist: `--icon`, `--text`, `--accent`.
- [ ] **Step 8: Run both commands of Step 6 and** `npx tsc -b`. Expected: PASS on all 6 projects.
- [ ] **Step 9: Commit** `feat: show the share of tasks done under the title`

---

### Task 2: The line follows every change

**Files:**
- Test: `e2e/progress.spec.ts`
- Modify: `src` only if a test shows a defect

**Interfaces:**
- Consumes: the helpers and classes of Task 1.

Task 1 already derives the line from `tasks`, so these tests can pass at once. For AC238 and AC244, prove that the test can fail: make a temporary change (give the line the searched tasks; show it also without tasks), see the test fail, and take the change back.

- [ ] **Step 1: Write the tests**, with the 5 tasks unless stated
  - `AC235: a task whose group is gone counts, and groups do not`: 5 tasks and 3 groups: `1 of 5 tasks done`. Seed a sixth, open task 'Rice' with an unknown `groupId`: `1 of 6 tasks done`, `16%`.
  - `AC238: a search does not change the line`: search 'milk': only 'Buy milk' shows, the line says `1 of 5 tasks done`, `20%`. Search 'zzz': 'No tasks match your search.' shows, the line says the same.
  - `AC239: adding a task updates the line`: add 'Rice': `1 of 6 tasks done`, `16%`.
  - `AC240: ticking a task updates the line`: tick 'Buy milk': `2 of 5 tasks done`, `40%`, the fill is two fifths of the bar.
  - `AC241: unticking a task updates the line`: tick 'Buy milk' (`2 of 5 tasks done`), untick it: `1 of 5 tasks done`, `20%`.
  - `AC242: deleting an open or a done task updates the line`: delete 'Call mom': `1 of 4 tasks done`, `25%`. Delete 'Eggs': `0 of 3 tasks done`, `0%`.
  - `AC243: deleting a group updates the line and Cancel does not`: 'Delete Groceries': while the question is open, and after 'Cancel', `1 of 5 tasks done`. 'Delete Groceries' and 'Delete group': `0 of 2 tasks done`, `0%`. The page is inert while the question is open, so find the line by class there, not by role.
  - `AC244: without tasks the line is hidden and the empty texts stay`: only 'Call mom' and the empty group 'Home'. Delete 'Call mom': no `.progress`, and 'No tasks in this group.' shows (screenshot here). Delete 'Home': 'Nothing to do. Add your first task.' shows, no `.progress`. Add 'Rice': `0 of 1 task done`.
  - `AC245: the hidden line takes no space`: without tasks, once without groups and once with the empty group 'Home': the `h1` ends 24px above `.add-card`, whose top is at 112.
  - `AC249: the line is right after a reload and the saved data keeps its format`: tick 'Buy milk', reload: `2 of 5 tasks done`, `40%`. The storage keys are exactly the two known ones. Every saved task has only `id`, `title`, `done`, `createdAt`, `completedAt` and `groupId`, every group only `id` and `name`.
- [ ] **Step 2: Run** `npx playwright test e2e/progress.spec.ts -g "AC(235|238|239|240|241|242|243|244|245|249):"`. Expected: PASS on all 6 projects.
- [ ] **Step 3: Commit** `test: the line follows every change of the tasks`

---

### Task 3: Reading only, scope, and the README

**Files:**
- Test: `e2e/progress.spec.ts`, `tests/repo.test.ts`
- Modify: `README.md`; `src` only if a test shows a defect

**Interfaces:**
- Consumes: the helpers and classes of Task 1.

- [ ] **Step 1: Write the browser tests**, with the 5 tasks
  - `AC246: screen readers get exactly one item for the line`: one `progressbar`, with the name 'Tasks done', `aria-valuetext` `20%, 1 of 5 tasks done`, now 20, min 0, max 100. The aria snapshot of `.progress` holds only that item, so the two texts are not in it. Nothing on the page is labelled 'Progress'.
  - `AC247: changes are not announced`: after ticking 'Buy milk', neither `.progress`, nor anything in it, nor any element around it has `aria-live` or the role `status` or `alert`.
  - `AC248: the line is no control`: click the count, the percentage and the bar: the line, the task titles, the ticks and `todo-list.v1` stay the same. On a fresh load, the first Tab goes to the 'New task' field.
  - `AC262: nothing out of scope is added`: one `progressbar`; one element whose own text matches a percentage, inside `.progress` and none in a `section`; the buttons are exactly 'Create group', and rename and delete for each of the 3 groups, and edit and delete for each of the 5 tasks; one combobox, no link, no `switch`, 5 checkboxes.
- [ ] **Step 2: Run** `npx playwright test e2e/progress.spec.ts -g "AC(246|247|248|262):"`. Expected: PASS on all 6 projects, because Task 1 built the behaviour. See AC246 fail once with a temporary change (no `aria-hidden`).
- [ ] **Step 3: Write the repo tests** in `tests/repo.test.ts`, in the style of AC229 and AC230 there
  - `AC259: every progress test names an AC of its spec`: all titles in `e2e/progress.spec.ts` and `src/progress.test.ts` start with an AC from 232 to 262, and every browser test calls `proof` with its own AC.
  - `AC260: AC147 checks the gaps around the line, and AC222 is unchanged`: the body of AC147 has the two 24px checks and the body of AC222 still has the 112 check.
  - `AC261: the README describes the line`: the section `## Progress` names the count, the percentage, the bar, rounding down, the search and the hidden line.
- [ ] **Step 4: Run** `npx vitest run tests/repo.test.ts -t "AC(259|260|261):"`. Expected: AC261 FAILS.
- [ ] **Step 5: Add `## Progress` to `README.md`**, after `## Deleting`: a line under the title shows how many tasks are done as a count, a percentage and a bar. All tasks count, in a group or not. The percentage is rounded down, so 100% shows only when every task is done. A search does not change it. It is hidden without tasks.
- [ ] **Step 6: Run Step 4 again.** Expected: PASS.
- [ ] **Step 7: Commit** `test: the line is for reading only; describe it in the README`
