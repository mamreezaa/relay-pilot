# To-do search (web) — Slice S1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A 'Search tasks' field in the React web app that filters the to-do list on the device as the person types.

**Architecture:** A pure `filterTasks(tasks, query)` in `src/search.ts` holds the match rule. `App.tsx` keeps the query in `useState` (never persisted), filters the output of `sortTasks(tasks)`, and renders empty state → no-match text → filtered list, in that precedence. A separate `<input type="search">` sits after the add `<form>` and outside it.

**Tech Stack:** TypeScript, React 19, Vite, Vitest + Testing Library (jsdom), Playwright (6 projects).

**Spec:** `specs/10-todo-search/spec.md` (slice S1 of `specs/10-todo-search/plan.md`)

## Global Constraints

- Code changes only in this repo (`relay-pilot`); no backend, no network call (R1, R11).
- Search field: `<input type="search">` with `placeholder="Search tasks"` and `aria-label="Search tasks"`, after the add `<form>`, outside it, directly before `ul[aria-label="Tasks"]` (R2).
- Match rule: `query.trim()`; if empty → all tasks. Else `title.toLowerCase().includes(trimmed.toLowerCase())` on the stored title as-is (line breaks included). Inner spaces kept. No diacritic folding, no `localeCompare`/`Intl`/`normalize` (R4).
- Open and done tasks both searched; order is the `sortTasks` output; done look (`li.task.done`) and tick/untick/delete unchanged (R5).
- No-match text exactly `No tasks match your search.`, shown instead of the `ul` (R6).
- Zero tasks → `Nothing to do. Add your first task.` whatever the query; never the no-match text (R8).
- Query is in-memory only: never written to localStorage (`todo-list.v1`) or anywhere else (R9).
- Add during a search keeps the query; focus returns to the 'Add a task' input (R2, R10).
- Out of scope: fuzzy matching, accent folding, `<mark>` highlighting, done/open filter, sort control, recent searches, a custom clear button (R13).
- Test titles start with `AC<n>:` (n from AC38). Every AC ID in a test NAME, not only a comment.
- Existing tests must keep passing (e.g. `src/App.test.tsx` AC26 counts `textbox` roles = 1 and all buttons start with `Delete `; `e2e/tick-delete.spec.ts` does the same). A `type="search"` input has role `searchbox`, so it doesn't change the textbox count; do not add any button.

## Review Focus

- Query of only whitespace/newline characters → full list, no no-match text (Task 1 AC50 unit test, Task 2 AC50 App test).
- A delete during a search that removes the last match while other tasks remain → no-match text (Task 2 test `AC48: deleting the last match shows the no-match text`).
- Pressing Enter in the search field must not add a task or submit anything (Task 2 & 3 AC40 tests).
- Query that is a regex/special-char string like `.*` or `(` must not throw and matches literally (Task 1 test `AC42: special characters match literally`).
- Tick/untick during a search keeps the filtered `sortTasks` order (Task 2 & 3 AC46 tests).

---

### Task 1: Pure filter `filterTasks`

**Files:**
- Create: `src/search.ts`
- Test: `src/search.test.ts`

**Interfaces:**
- Produces: `export function filterTasks<T extends { title: string }>(tasks: readonly T[], query: string): T[]` — returns a new array, same order as input, never mutates.

- [ ] **Step 1: Write failing tests** in `src/search.test.ts` (`describe('filterTasks', …)`), using a small helper `t(title, done = false)` that builds a `Task` (`id = title`, `createdAt: 0`, `completedAt: done ? 1 : null`). Tests (exact titles):
  - `AC42: milk matches only Buy milk` — `filterTasks([Buy milk, Call mom], 'milk')` titles → `['Buy milk']`.
  - `AC42: MILK matches only Buy milk (case-insensitive)` — query `'MILK'` → `['Buy milk']`.
  - `AC42: special characters match literally` — `filterTasks([t('a.b'), t('ab')], '.')` → `['a.b']`; `filterTasks([t('ab')], '(')` → `[]` (no throw).
  - `AC43: leading and trailing spaces are trimmed` — `'  milk  '` → `['Buy milk']`.
  - `AC43: inner spaces are kept` — `'buy  milk'` (two spaces) → `[]`.
  - `AC44: no accent folding` — `filterTasks([t('Café')], 'cafe')` → `[]`.
  - `AC44: matches the stored title with its line break` — title `'Buy\nmilk'`: query `'buy milk'` → `[]`; query `'milk'` → that task.
  - `AC45: done tasks are searched` — `[t('Buy milk', true), t('Call mom')]`, `'milk'` → the done 'Buy milk' task (same object).
  - `AC46: keeps the input order` — `[t('Buy bread'), t('Call mom'), t('Buy milk')]`, `'buy'` → `['Buy bread', 'Buy milk']`.
  - `AC50: empty or whitespace-only query returns every task` — `''`, `'   '`, `'\t\n '` each → all tasks in input order.
- [ ] **Step 2:** `npx vitest run src/search.test.ts` → FAIL (module not found).
- [ ] **Step 3:** Implement `filterTasks` in `src/search.ts` per the Global Constraints match rule (`String.prototype.trim`, `toLowerCase` on both sides, `includes`). No regex.
- [ ] **Step 4:** `npx vitest run src/search.test.ts` → PASS; `npx tsc -b` → no errors.
- [ ] **Step 5: Commit** `git add src/search.ts src/search.test.ts && git commit -m "S1: filterTasks match rule for search (AC42-AC46, AC50)"`

### Task 2: Search field and list states in `App.tsx`

**Files:**
- Modify: `src/App.tsx` (search state, field after `</form>`, render precedence)
- Modify: `src/App.css` (style `input[type='search']` like the text input, with a small top margin)
- Test: `src/App.search.test.tsx` (new)

**Interfaces:**
- Consumes: `filterTasks` from `src/search.ts`.
- Produces: DOM contract used by Task 3 — `input[type=search]` (role `searchbox`, name `Search tasks`); text `No tasks match your search.` in a `<p>`; list `ul[aria-label="Tasks"]` unchanged.

- [ ] **Step 1: Write failing tests** in `src/App.search.test.tsx`, following `src/App.test.tsx` patterns (`render(<App />)`, `userEvent.setup()`, add tasks by typing into `getByRole('textbox', { name: 'New task' })` + `{Enter}`, read titles from `.task-title` in the `Tasks` list). Clear `localStorage` in `beforeEach`. Constants: `EMPTY = 'Nothing to do. Add your first task.'`, `NO_MATCH = 'No tasks match your search.'`. Tests:
  - `AC39: search field has placeholder and label, sits after the add input, outside the form, before the list` — with 'Buy milk' added: exactly one `input[type=search]`; `placeholder` and `aria-label` both `Search tasks`; `closest('form')` is null; `compareDocumentPosition` shows add input → search → `ul[aria-label="Tasks"]`.
  - `AC40: Enter in the search field adds nothing; after Add focus returns to the add input` — add 'Buy milk', 'Call mom'; type `milk{Enter}` in search → `JSON.parse(localStorage['todo-list.v1']).length === 2` and 'Buy milk' still the only shown; type `Call dad{Enter}` into add input → add input has focus.
  - `AC42: milk and MILK show only Buy milk`.
  - `AC43: '  milk  ' shows only Buy milk; 'buy  milk' shows the no-match text`.
  - `AC45: a done match stays struck through` — tick 'Buy milk', query 'milk' → one `li`, it has class `done`.
  - `AC46: filtered tasks keep sortTasks order and tick, untick, delete work` — add 'Buy milk', 'Buy bread', 'Call mom' (in that order); query 'buy' → `['Buy bread', 'Buy milk']`; tick 'Buy bread' → `['Buy milk', 'Buy bread']`, 'Buy bread' `li` has class `done`; untick → `['Buy bread', 'Buy milk']`; delete 'Buy milk' → `['Buy bread']`, search value still `buy`.
  - `AC48: no match shows the no-match text instead of the list` — 'xyz' → `NO_MATCH` shown, `queryByRole('list', { name: 'Tasks' })` null.
  - `AC48: deleting the last match shows the no-match text` — 'Buy milk', 'Call mom', query 'milk', delete 'Buy milk' → `NO_MATCH`, no list.
  - `AC49: clearing the field shows the full list` — 'milk' then `user.clear(search)` → both titles.
  - `AC50: a whitespace-only query shows the full list` — `'   '` → both titles, no `NO_MATCH`.
  - `AC51: with zero tasks the empty state wins` — query 'milk' → `EMPTY` shown, `NO_MATCH` absent.
  - `AC52: the query is not saved` — add both, query 'milk'; `Object.keys(localStorage)` equals `['todo-list.v1']`; stored value has exactly one occurrence of 'milk'; `unmount()` + `render(<App />)` → search value `''`, both titles.
  - `AC54: Add during a search keeps the query and hides a non-matching new task` — 'Buy milk', 'Call mom', query 'milk', add 'Call dad' → search value 'milk', titles `['Buy milk']`; clear search → 3 titles.
  - `AC55: Add with no match after it shows the no-match text` — no tasks, query 'milk', add 'Call dad' → `NO_MATCH`, search value 'milk'.
  - `AC59: no highlight, filter, sort or recent-search controls` — query 'milk' → no `mark` in the list; no `select`, `datalist`, `[role=listbox]`, `[role=radio]`, `[role=tab]`; every button's label starts with `Delete `; exactly one `searchbox`.
- [ ] **Step 2:** `npx vitest run src/App.search.test.tsx` → FAIL.
- [ ] **Step 3:** In `App.tsx`: `const [query, setQuery] = useState('')`. After `</form>` render `<input type="search" aria-label="Search tasks" placeholder="Search tasks" value={query} onChange={(e) => setQuery(e.target.value)} />`. Compute `const shown = filterTasks(sortTasks(tasks), query)`. Render `tasks.length === 0` → existing `EMPTY` `<p>`; else `shown.length === 0` → `<p>No tasks match your search.</p>`; else the existing `ul` mapping `shown`. `handleSubmit` does not touch `query`. Query never reaches `saveTasks`. Add CSS for `input[type='search']` (same width/font/padding as the text input, `margin-top: 0.5rem`).
- [ ] **Step 4:** `npx vitest run` → all pass (including existing `src/App.test.tsx` AC26); `npx tsc -b` clean.
- [ ] **Step 5: Commit** `git add src/App.tsx src/App.css src/App.search.test.tsx && git commit -m "S1: search field, no-match and empty states in the web app"`

### Task 3: Playwright e2e for search and repo convention tests

**Files:**
- Create: `e2e/search.spec.ts`
- Modify: `tests/repo.test.ts` (add AC38 and AC60 tests)

**Interfaces:**
- Consumes: Task 2's DOM contract.

- [ ] **Step 1: Write `e2e/search.spec.ts`**, following `e2e/tick-delete.spec.ts` helpers (`titles(page)`, `addTask`, `checkbox`). `search(page) = page.getByRole('searchbox', { name: 'Search tasks' })`. Seed tasks through the UI ('Buy milk' added first, then 'Call mom') unless stated. Tests — the first five are the PRD examples and must use these exact titles:
  - `AC42: milk shows only Buy milk`
  - `AC42: MILK shows only Buy milk`
  - `AC45: done Buy milk matches milk and stays struck through` — tick 'Buy milk' first; query 'milk' → one `li.task.done`, title has `text-decoration-line: line-through`.
  - `AC48: xyz shows No tasks match your search. and no list` — `page.locator('ul[aria-label="Tasks"]')` count 0.
  - `AC49: clearing the search shows Buy milk and Call mom again`
  - `AC39: search field attributes and position` — one `input[type=search]`, placeholder/aria-label `Search tasks`, not inside `form` (`page.locator('form input[type=search]')` count 0), DOM order add input → search → `ul[aria-label="Tasks"]` (check via `evaluate` with `compareDocumentPosition`).
  - `AC40: Enter in search adds nothing and focus returns to the add input after Add` — stored `todo-list.v1` length 2 after `milk` + Enter; after adding 'Call dad', add input `toBeFocused()`.
  - `AC43: spaces around the query are trimmed, inner spaces are kept`
  - `AC46: filtered tasks keep order and tick, untick, delete work` — the spec AC46 example ('Buy milk', 'Buy bread', 'Call mom').
  - `AC50: three spaces show the full list`
  - `AC51: with no tasks, milk shows the empty state` — fresh page (no seeding).
  - `AC52: reload clears the query and localStorage holds only the tasks` — after reload search value `''`, both titles; `Object.keys(localStorage)` is `['todo-list.v1']`; value has exactly one 'milk'.
  - `AC54: adding Call dad during a milk search keeps the query and hides it` — then clearing shows 3.
  - `AC55: adding with no matching task shows the no-match text`
  - `AC59: no highlight, filter, sort or recent-search controls` — no `mark` in the 'Buy milk' row; no `select`, `datalist`, `[role=listbox]`; every button name starts with `Delete `.
- [ ] **Step 2:** In `tests/repo.test.ts` add:
  - `AC38: the web app makes no network call, so search needs no backend` — for every non-test `.ts`/`.tsx` file in `src/` (exclude `*.test.*`, `test-setup.ts`), the text contains none of `fetch(`, `XMLHttpRequest`, `WebSocket`, `/todos`.
  - `AC60: the e2e suite has the 5 search PRD example tests with AC titles` — collect e2e titles as the existing AC27 test does; assert each of `'AC42: milk shows only Buy milk'`, `'AC42: MILK shows only Buy milk'`, and titles starting `AC45:`, `AC48:`, `AC49:` exist; every title in `e2e/search.spec.ts` matches `/^AC(\d+):/` with the number ≥ 38.
- [ ] **Step 3:** `npx vitest run` → all pass. `npx playwright test` → all pass on all 6 projects (expected 6 × total tests).
- [ ] **Step 4: Commit** `git add e2e/search.spec.ts tests/repo.test.ts && git commit -m "S1: Playwright search tests and AC38/AC60 repo checks"`
