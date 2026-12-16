# To-do groups (web): Slice S1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create groups in the React web app, add tasks to them, and see each group's tasks under its heading, all saved on the device.

**Architecture:** Pure modules hold the rules: `groupName.ts` (name check), `grouping.ts` (tasks + groups + query → what the list area shows), `storage.ts` (two localStorage keys). `App.tsx` owns the state. `NewGroupForm.tsx` owns the typed name and its error. `TaskList.tsx` renders one `ul`.

**Tech Stack:** TypeScript, React 19, Vite, Vitest + Testing Library (jsdom), Playwright (6 projects).

**Spec:** `specs/13-todo-groups/spec.md` (slice S1 of `specs/13-todo-groups/plan.md`)

## Global Constraints

- ACs of this slice: AC62-AC66, AC68-AC72, AC74-AC79, AC91-AC93, AC101, AC103, AC105, AC108 (web side only).
- Exact copy: placeholder `New group`; button `Create group`; picker accessible name `Group`; first option `No group`; `Group name must be 1-50 characters`; `A group with this name already exists`; `No tasks in this group.`; `Nothing to do. Add your first task.`; `No tasks match your search.`
- Group name: line breaks become spaces, trimmed, 1-50 grapheme clusters. Duplicates compare trimmed names with plain `toLowerCase()`: no locale rules, no accent folding.
- Tasks stay a plain array in `todo-list.v1`; a task gains an optional `groupId`, left out when there is no group. Groups are saved in `todo-list.groups.v1`, written only once a group is created. Nothing is written on opening.
- The picker choice, typed group name and query are in memory only.
- No non-test file in `src` may contain `fetch(`, `XMLHttpRequest`, `WebSocket`, `/todos` or `/groups`. So **no source file may be named `groups.ts`** (an import of `./groups` contains `/groups`).
- Page order: task field and Group picker, New group field and Create group button, search field, list. The New group field has its own `<form>`. The search field stays outside every form.
- Out of scope: renaming, deleting, reordering, collapsing or nesting groups, moving a task, counts, colours, icons, searching group names, filtering by group.
- No new dependency.
- Every test of new behaviour starts its NAME with `AC<n>:`.
- Signed-off tests: only AC26 and AC59 (Vitest and Playwright) and Playwright AC40 may change, in place, keeping AC ID and intent. Every other existing test passes unchanged.
- Code style: `*.ts` modules use semicolons, `*.tsx`, `search.ts` and e2e files do not. Match the file you are in; new `.ts` modules use semicolons.
- Playwright command in this environment: `bash node_modules/.tmp/e2e.sh [playwright args]` (a local wrapper, not committed, that gives Firefox a writable home).

## Review Focus

- A saved task with a bad `groupId` (number, null, object) must not make `loadTasks` drop the whole list (Task 2, AC93).
- A whitespace-only query with empty groups must show those groups, not the no-match text (Task 1, AC78).
- While an error shows, editing from one bad name to another must never leave the wrong message on screen (Task 3, AC65).
- Reloading in Firefox, which restores form controls, must still leave the picker on 'No group' (Task 5, AC68).
- A 50 x 'W' group name must not widen the picker, heading or row past 375px (Task 5, AC103).

---

### Task 1: Pure rules: group names, grouping, `groupId` on tasks

**Files:**
- Create: `src/groupName.ts`, `src/grouping.ts`
- Modify: `src/tasks.ts`, `src/search.ts`
- Test: `src/groupName.test.ts`, `src/grouping.test.ts` (new), `src/tasks.test.ts` (add only)

**Interfaces:**
- Consumes: `normaliseTitle`, `countGraphemes` from `src/title.ts`; `sortTasks` from `src/tasks.ts`; `filterTasks` from `src/search.ts`.
- Produces:
  - `tasks.ts`: `Task` gains `groupId?: string`. The `add` action gains `groupId?: string`. The reducer puts `groupId` on the new task only when it is defined (the key is absent otherwise).
  - `search.ts`: `export function isSearching(query: string): boolean`, true when the trimmed query is not empty. `filterTasks` uses it; its behaviour does not change.
  - `grouping.ts`: `export interface Group { id: string; name: string }`
  - `grouping.ts`: `export interface GroupSection { group: Group; tasks: Task[] }`
  - `grouping.ts`: `export type ListContent = { kind: 'empty' } | { kind: 'no-match' } | { kind: 'list'; ungrouped: Task[]; sections: GroupSection[] }`
  - `grouping.ts`: `export function listContent(tasks: readonly Task[], groups: readonly Group[], query: string): ListContent`
  - `groupName.ts`: `export const MAX_GROUP_NAME_LENGTH = 50`, `GROUP_NAME_LENGTH_MESSAGE`, `GROUP_NAME_TAKEN_MESSAGE` (exact copy above)
  - `groupName.ts`: `export type GroupNameCheck = { kind: 'empty' } | { kind: 'too-long' } | { kind: 'duplicate' } | { kind: 'ok'; name: string }`
  - `groupName.ts`: `export function checkGroupName(raw: string, groups: readonly { name: string }[]): GroupNameCheck`

**Rules for `listContent`:** no tasks and no groups → `empty`, whatever the query. Otherwise sort with `sortTasks`, filter with `filterTasks`. While searching: nothing matches → `no-match`; sections with no matching task are left out. Not searching: every group has a section, empty ones too. Sections keep the order of `groups`. A task whose `groupId` is missing or names no group is in `ungrouped`.

- [ ] **Step 1: Write failing tests** (exact titles)
  - `groupName.test.ts`
    - `AC62: the name is trimmed`: `'  Work  '` → `{ kind: 'ok', name: 'Work' }`.
    - `AC62: line breaks become spaces`: `'Home\nchores'` → name `'Home chores'`.
    - `AC63: 50 thumbs-up are accepted and 51 are too long`.
    - `AC64: empty and whitespace-only names are empty`: `''`, `'   '`, `'\n'`.
    - `AC65: 51 letters are too long and 50 are fine`; also 50 x 'a' with spaces around is ok.
    - `AC66: a duplicate ignores case and outer spaces`: groups `[Groceries]`, `' groceries '` → `duplicate`.
    - `AC66: accents are not ignored`: groups `[Cafe]`, `'Café'` → ok.
  - `grouping.test.ts`
    - `AC70: ungrouped tasks come first, then groups oldest first`: the AC70 example, checking `ungrouped` titles and `[name, titles]` per section.
    - `AC71: a task whose group is gone is ungrouped`: `groupId: 'gone'`.
    - `AC72: tasks in a group are open newest first, then done`.
    - `AC74: a group with no tasks has an empty section`.
    - `AC75: no tasks and no groups is empty, whatever the query`: `''` and `'milk'`.
    - `AC75: one group and no tasks is a list`.
    - `AC76: a search covers all groups and hides groups with no match`: the AC76 example; also an ungrouped match stays in `ungrouped`.
    - `AC77: nothing matching is no-match, also with groups and no tasks`.
    - `AC78: group names are not searched`: 'groceries' → `no-match`.
    - `AC78: three spaces show every group, including empty ones`.
  - `tasks.test.ts`
    - `AC69: add puts the task in the given group`.
    - `AC69: add without a group leaves groupId out`: `'groupId' in task` is false.
    - `AC72: tick and untick keep the group`.
- [ ] **Step 2:** `npx vitest run src/groupName.test.ts src/grouping.test.ts src/tasks.test.ts` → FAIL (modules not found).
- [ ] **Step 3:** Implement to the interfaces and rules above.
- [ ] **Step 4:** `npx vitest run` → all pass; `npx tsc -b` → no errors.
- [ ] **Step 5: Commit** `S1: group name, grouping and groupId rules`

### Task 2: Save groups on the device, and never lose tasks

**Files:**
- Modify: `src/storage.ts`
- Test: `src/storage.test.ts` (add only)

**Interfaces:**
- Consumes: `Group` from `src/grouping.ts`; `Task.groupId?: string`.
- Produces: `export const GROUPS_KEY = 'todo-list.groups.v1'`; `export function loadGroups(storage?: Storage | null): Group[]`; `export function saveGroups(groups: readonly Group[], storage?: Storage | null): void`. Same storage-argument and never-throw behaviour as `loadTasks` / `saveTasks`; share the read and write code instead of copying it.

**Rules:** `loadGroups` returns `[]` unless the value is an array whose items all have a string `id` and a string `name`. `loadTasks` never rejects a task because of its `groupId`: a `groupId` that is not a string is left out of the returned task; a string is kept even if no group has it.

- [ ] **Step 1: Write failing tests** (exact titles)
  - `AC91: groups round-trip in order under todo-list.groups.v1`.
  - `AC91: a task keeps its groupId through save and load`.
  - `AC92: a list saved without groupId loads unchanged`: `toEqual` the old tasks, no `groupId` key, and loading leaves `localStorage` as it was (no groups key).
  - `AC93: unreadable group data loads as no groups`: `'not json{'`, `'{}'`, `'null'`, `'[1]'`, `'[{"id":1,"name":"A"}]'`, `'[{"id":"1"}]'`.
  - `AC93: a groupId that is not a string never removes tasks`: one task each with `42`, `null`, `{}`, plus a valid one; all four load, and the bad ones have no `groupId` key.
  - `AC93: unavailable storage gives no groups and saving does not throw`.
- [ ] **Step 2:** `npx vitest run src/storage.test.ts` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npx vitest run` → all pass; `npx tsc -b` → no errors.
- [ ] **Step 5: Commit** `S1: save groups in their own key`

### Task 3: Create groups and show tasks under them

**Files:**
- Create: `src/useJoinedPaste.ts`, `src/NewGroupForm.tsx`, `src/TaskList.tsx`
- Modify: `src/App.tsx`, `src/App.css`
- Test: `src/App.groups.test.tsx` (new); `src/App.test.tsx` AC26, `src/App.search.test.tsx` AC59, `e2e/tick-delete.spec.ts` AC26, `e2e/search.spec.ts` AC40 and AC59 (in place)

**Interfaces:**
- Consumes: `listContent`, `Group` (`grouping.ts`); `checkGroupName` and the two messages (`groupName.ts`); `loadGroups`, `saveGroups` (`storage.ts`).
- Produces:
  - `useJoinedPaste(value: string, onChange: (next: string) => void): { inputRef: RefObject<HTMLInputElement | null>; onPaste: (event: ClipboardEvent<HTMLInputElement>) => void }`. This is today's paste and caret code from `App.tsx`, moved, not copied. `App` uses it for the task field.
  - `NewGroupForm({ groups, onCreate }: { groups: readonly Group[]; onCreate: (name: string) => void })`
  - `TaskList({ label, tasks, dispatch }: { label: string; tasks: readonly Task[]; dispatch: Dispatch<TaskAction> })`: today's `ul` and `li` markup, moved unchanged, with `aria-label={label}`.

**Behaviour:**
- `NewGroupForm` is a `<form>` after the add form and before the search field: `input type="text"`, `aria-label` and `placeholder` `New group`, then `<button type="submit">Create group</button>`. The error is a `<p id="group-error" role="alert">` under the field, linked with `aria-invalid` and `aria-describedby` like the title error.
- Submit: `empty` does nothing. `too-long` and `duplicate` show their message and keep the text. `ok` calls `onCreate(name)`, clears the field and the error, and focuses the field.
- Edit while an error shows: check again and show the message that now applies, or none when the name is ok or empty. Edit while no error shows: never show one.
- `App` keeps groups in state, loaded with `loadGroups()`. A new group is appended with `crypto.randomUUID()`. Save after a change only, the way tasks do it (no write on opening).
- List area from `listContent(tasks, groups, query)`. Empty and no-match texts as today. Otherwise: `TaskList` labelled `Tasks` only when `ungrouped` is not empty, then per section an `<h2>` with the name and either a `TaskList` labelled with the group name or `<p>No tasks in this group.</p>`.
- CSS: New group row is a flex row with the field taking the free space; `h2` uses `overflow-wrap: anywhere`; the group error looks like the title error.

- [ ] **Step 1: Write failing tests** in `App.groups.test.tsx` (exact titles). Seed tasks in groups through `localStorage`, because the picker comes in Task 4.
  - `AC62: Create group trims the name, adds it below the others and clears the field`.
  - `AC62: a pasted line break in a group name becomes a space`.
  - `AC63: 50 thumbs-up create a group and 51 show the length message`: set the value with `fireEvent.change`.
  - `AC64: empty and whitespace-only names do nothing`: no heading, no alert, no groups key.
  - `AC65: a long name shows the message under the field, keeps the text, and editing hides it`.
  - `AC65: editing a long name into a duplicate shows the duplicate message`.
  - `AC66: a duplicate name is rejected and the text stays`, then `AC66: Café is created next to Cafe`.
  - `AC70: ungrouped tasks come first with no heading, then groups oldest first`: compare the document order of titles and headings.
  - `AC71: a task whose group is gone shows above the groups`.
  - `AC74: a new group shows the empty-group text, and deleting its last task shows it again`.
  - `AC75: the empty state shows only with no tasks and no groups`: the AC75 example.
  - `AC91: groups, tasks, order and done states are the same after reopening`: unmount and render again.
  - `AC92: an old list opens ungrouped with nothing written until a group is created`: the raw `todo-list.v1` string is unchanged before and after creating the group.
  - `AC93: unreadable groups leave Buy milk ungrouped, and groupId 42 still shows`.
  - `AC101: Enter in New group creates only a group and keeps focus; Enter in the task field adds only a task`.
- [ ] **Step 2:** `npx vitest run src/App.groups.test.tsx` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Update the signed-off tests in place: AC26 (both suites) expects 2 text boxes; where AC26 or AC59 checks that every button is a Delete button, `Create group` is allowed too; Playwright AC40 targets the form that holds the `New task` field. Nothing else in them changes.
- [ ] **Step 5:** `npx vitest run`, `npx tsc -b` and `bash node_modules/.tmp/e2e.sh` → all pass.
- [ ] **Step 6: Commit** `S1: create groups and show tasks under them`

### Task 4: Group picker, and adding tasks to the picked group

**Files:**
- Modify: `src/App.tsx`, `src/App.css`
- Test: `src/App.groups.test.tsx` (add); `src/App.test.tsx` AC26, `src/App.search.test.tsx` AC59, `e2e/tick-delete.spec.ts` AC26, `e2e/search.spec.ts` AC59 (in place)

**Interfaces:**
- Consumes: `add` action with `groupId?: string`; the groups state in `App`.
- Produces: a native `<select aria-label="Group">` in the add form, right after the task field. Options: `No group` (value `''`), then every group, oldest first (value = group ID).

**Behaviour:** starts on `No group`; the choice is `useState` only; it stays after Add and is not changed by creating a group; Add sends `groupId` only when a group is picked; focus still returns to the task field after Add. CSS: field and picker share a flex row; the field takes the free space (`min-width: 0`); the picker is at most 40% wide with `font-size: 1rem`; the title error stays under the row.

- [ ] **Step 1: Write failing tests** (exact titles)
  - `AC68: the picker lists No group then groups oldest first and creating a group does not change it`: option texts, value after creating, also when 'Groceries' is picked and 'Work' is then created.
  - `AC68: reopening the app puts the picker back on No group`: and the choice is in no storage key.
  - `AC69: new tasks go into the picked group and the picker keeps its choice`.
  - `AC72: tasks in a group keep order and controls and stay in their group`: the full AC72 example.
  - `AC74: adding to an empty group hides the text and deleting the task shows it again`.
  - `AC76: a search shows only the group with a match`.
  - `AC77: nothing matching shows only the no-match text`: no `h2`, both AC77 cases.
  - `AC78: group names are not searched and three spaces show every group`.
  - `AC79: adding a task and creating a group keep the query and stay hidden until it is cleared`.
  - `AC108: no control renames, deletes, collapses, reorders or moves`: with 'Buy milk' in 'Groceries', the buttons are exactly `Create group` and `Delete Buy milk`, the only select is `Group`, the heading text is exactly `Groceries`, and there is no `details`, `[draggable=true]` or `[contenteditable]`.
- [ ] **Step 2:** `npx vitest run src/App.groups.test.tsx` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Update AC26 and AC59 (both suites) in place: exactly one `select`, and it is the `Group` picker; every other forbidden control is still forbidden.
- [ ] **Step 5:** `npx vitest run`, `npx tsc -b` and `bash node_modules/.tmp/e2e.sh` → all pass.
- [ ] **Step 6: Commit** `S1: pick a group for new tasks`

### Task 5: Browser proof, no-network check and README

**Files:**
- Create: `e2e/groups.spec.ts`
- Modify: `tests/repo.test.ts` (add one test), `README.md`
- Modify only if a browser test finds a defect: `src/App.css`, `src/App.tsx`

**Interfaces:** Consumes the finished UI from Tasks 3 and 4. Use role and label locators as the other e2e files do.

- [ ] **Step 1: Write the Playwright tests** (exact titles), each following its AC example in the spec
  - `AC62: creating Work adds it below Groceries and clears the field`
  - `AC63: 50 thumbs-up create a group and 51 do not`
  - `AC64: empty and whitespace-only names do nothing`
  - `AC65: a 51-letter name shows the message under the field and deleting one letter hides it`: also the message is below the field (`boundingBox`).
  - `AC66: a duplicate is rejected and Café is allowed next to Cafe`
  - `AC68: picker options, start value, and No group again after a reload`
  - `AC69: tasks go into the picked group and the picker keeps its choice`
  - `AC70: ungrouped tasks come first, then groups oldest first`
  - `AC71: a task whose group is gone shows above the groups`
  - `AC72: order, tick, untick and delete inside a group`: the done title has `text-decoration-line: line-through`.
  - `AC74: the empty-group text hides and comes back`
  - `AC75: the empty state shows only with no tasks and no groups`
  - `AC76: milk shows only Groceries with Buy milk`
  - `AC77: xyz shows only the no-match text`
  - `AC78: group names are not searched and three spaces show everything`
  - `AC79: adding and creating during a search keep the query`
  - `AC91: groups, tasks and done states survive a reload`
  - `AC92: an old list opens ungrouped and nothing is written`
  - `AC93: unreadable group data keeps Buy milk`
  - `AC101: page order, and Enter acts only on its own field`: document order by `compareDocumentPosition`, and the New group field, search field and list each start below the previous one (`boundingBox`).
  - `AC103: a 50 x W group name causes no sideways scroll`: heading visible, option present and picked, no horizontal scroll with an empty group and with a task in it.
  - `AC108: no out-of-scope group controls exist`
- [ ] **Step 2: Add to `tests/repo.test.ts`** `AC105: no source file makes a network call or names an API path`: every non-test `.ts` or `.tsx` file under `src`, recursively, contains none of `fetch(`, `XMLHttpRequest`, `WebSocket`, `/todos`, `/groups`. Leave the AC38 test as it is.
- [ ] **Step 3:** Run `bash node_modules/.tmp/e2e.sh e2e/groups.spec.ts`. These tests prove finished behaviour, so they can pass at once. To show that they can fail, break one AC on purpose (for example the picker's `max-width` for AC103), see the test go red, and undo it. Record it in the report.
- [ ] **Step 4: README:** add a short section on what the app does with groups and which two `localStorage` keys it uses, and that it makes no network call.
- [ ] **Step 5:** `npx vitest run`, `npx tsc -b`, `npx vite build` and `bash node_modules/.tmp/e2e.sh` → all pass. Remove build output that git does not ignore.
- [ ] **Step 6: Commit** `S1: browser tests for groups and README`
