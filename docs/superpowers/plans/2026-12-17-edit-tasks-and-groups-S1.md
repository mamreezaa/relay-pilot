# Edit tasks and groups (web): Slice S1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Correct a task title or a group name in place in the React web app, without losing its place, group or done state.

**Architecture:** `itemEdit.ts` holds the pure rule that judges the typed text. The hook `useItemEdit.ts`, used once in `App`, owns the single edit state and all focus moves. `EditForm.tsx` and `PencilButton.tsx` serve tasks and groups alike; `TaskList.tsx` and the new `GroupHeading.tsx` place them.

**Tech Stack:** TypeScript, React 19, Vite, Vitest + Testing Library (jsdom), Playwright (6 projects).

**Spec:** `specs/17-edit-tasks-and-groups/spec.md` (slice S1 of `specs/17-edit-tasks-and-groups/plan.md`)

## Global Constraints

- ACs of this slice: AC109-AC116, AC118-AC120, AC122-AC124, AC134-AC139, AC166 (web side only). Read their text and examples in the spec; they are binding.
- Exact copy: pencils `Edit <title>` and `Rename <name>`; fields `Task title` and `Group name`; buttons `Save` and `Cancel`; `Keep it under 200 characters.`; `Group name must be 1-50 characters`; `A group with this name already exists`.
- Only one item is in edit mode. Starting another edit drops the first. Nothing else ends an edit: no blur handler, and the state lives in `App`, so it survives a search that hides the row.
- The app moves focus only when a pencil is pressed (field focused and fully selected) and after Save or Cancel/Esc (the item's pencil, if it is on the page). A row that comes back after a search must not take focus.
- While the trimmed text is empty, Save is disabled, Enter does nothing and no message shows.
- An error shows under the field after Save or Enter, with `role="alert"`, `aria-invalid` and `aria-describedby`, like the add fields. While it shows, typing re-checks the text: it hides once the text is valid or empty, and switches if the problem changes. A hidden message comes back only on Save or Enter.
- An unchanged save closes the field and must not dispatch or set state for tasks or groups: any new array is written to storage.
- Storage keys and format stay. An edit changes only `title` or `name`; every other key and the array order stay.
- `li.task`, `.task-title`, `section` and the list labels stay. The search field stays outside every form.
- No non-test file in `src` may contain `fetch(`, `XMLHttpRequest`, `WebSocket`, `/todos` or `/groups`, also not as an import path.
- Look: this slice takes only placement and control order from the design; sizes, colours, font, the Delete icon and the exact 375px edit layout belong to slice S3 (AC147-AC154). Do not build them.
- Out of scope: deleting a group, moving a task, undo, edit history, editing several items at once.
- No new dependency.
- Every test of new behaviour starts its NAME with `AC<n>:`.
- Signed-off tests: only AC24, AC26, AC59 and AC108 (Vitest and Playwright) may change, in place, keeping AC ID and every check the pencil does not make impossible. Every other existing test passes unchanged.
- Code style: `*.ts` modules in `src` use semicolons, `*.tsx`, `search.ts` and e2e files do not.
- Playwright command in this environment: `bash node_modules/.tmp/e2e.sh [playwright args]` (a local wrapper, not committed, that gives Firefox a writable home). It starts its own dev server on port 5173.

## Review Focus

- An edit whose row is hidden and shown again by a search must not pull focus out of the search field (Task 2, AC114).
- Esc pressed while an input method is composing must not cancel the edit (Task 2, AC112).
- Two stored groups that already share a name: saving one unchanged must close the field, not report a duplicate (Task 1, AC135).
- A task and a group that share an id must not both go into edit mode (Task 3, AC113).
- A 200-character unbroken title or a 50 x 'W' group name in edit mode, with an error, must not scroll sideways at 375px (Task 5, AC116/AC118).

---

### Task 1: Pure rules: the title-edit action and the edit check

**Files:**
- Create: `src/itemEdit.ts`
- Modify: `src/tasks.ts`
- Test: `src/itemEdit.test.ts` (new), `src/tasks.test.ts` (add only)

**Interfaces:**
- Consumes: `checkTitle`, `normaliseTitle`, `TOO_LONG_MESSAGE` (`title.ts`); `checkGroupName`, `GROUP_NAME_LENGTH_MESSAGE`, `GROUP_NAME_TAKEN_MESSAGE` (`groupName.ts`); `Group` (`grouping.ts`); `Task` (`tasks.ts`).
- Produces:
  - `tasks.ts`: `TaskAction` gains `{ type: 'edit'; id: string; title: string }`. The reducer returns a new array in the same order where only that task's `title` differs (`{ ...t, title }`).
  - `itemEdit.ts`: `export type EditKind = 'task' | 'group'`
  - `itemEdit.ts`: `export interface ItemEdit { kind: EditKind; id: string; text: string; error: string | null }`
  - `itemEdit.ts`: `export type EditCheck = { kind: 'empty' } | { kind: 'unchanged' } | { kind: 'invalid'; message: string } | { kind: 'ok'; text: string }`
  - `itemEdit.ts`: `export function checkEdit(edit: Pick<ItemEdit, 'kind' | 'id' | 'text'>, tasks: readonly Task[], groups: readonly Group[]): EditCheck`

**Rules for `checkEdit`, in this order:** normalised text is `''` → `empty`. Equal to the normalised current title/name of the item → `unchanged`. Otherwise `checkTitle`, or `checkGroupName` against the groups without this id → `invalid` with the matching message, or `ok` with the normalised text.

- [ ] **Step 1: Write the failing tests.** In `itemEdit.test.ts`, with tasks `Buy milk` (id `t1`) and groups `Groceries` (`g1`), `Work` (`g2`):
  - `AC111: checkEdit trims the text`: `'  Oat milk  '` on `t1` → `{ kind: 'ok', text: 'Oat milk' }`
  - `AC115: empty and whitespace-only text is empty`: `''` and `'   '` for both kinds → `{ kind: 'empty' }`
  - `AC116: 201 characters are invalid and 200 thumbs-up are ok` (message `Keep it under 200 characters.`)
  - `AC118: a taken name is invalid, ignoring case and spaces`: `'Work'` and `' work '` on `g1` → `A group with this name already exists`; 51 x `a` → `Group name must be 1-50 characters`
  - `AC119: a group may change only its case, and accents count`: group `groceries` → `Groceries` is `ok`; groups `Cafe`, `Work`, rename `Work` to `Café` is `ok`
  - `AC135: unchanged text is unchanged`: `' Buy milk '` on `t1`, `' Groceries '` on `g1`, and one of two groups that are both named `Work` with the text `Work` → `{ kind: 'unchanged' }`
  In `tasks.test.ts`: `AC122: edit changes only the title and keeps the order`: three tasks, the middle one done with a `groupId`; after `edit` the result equals the input with only that title changed, the input is not mutated, and `Object.keys` of the edited task is in the same order.
- [ ] **Step 2:** `npx vitest run src/itemEdit.test.ts src/tasks.test.ts` → the new tests FAIL.
- [ ] **Step 3: Implement** the action and `checkEdit`.
- [ ] **Step 4:** `npx vitest run` and `npx tsc -b` → all pass.
- [ ] **Step 5: Commit** `feat: add the title-edit action and the edit check`.

---

### Task 2: Edit a task title in place

**Files:**
- Create: `src/useItemEdit.ts`, `src/EditForm.tsx`, `src/PencilButton.tsx`
- Modify: `src/App.tsx`, `src/TaskList.tsx`, `src/App.css`
- Test: `src/App.edit.test.tsx` (new); signed-off updates in `src/App.test.tsx`, `src/App.search.test.tsx`, `src/App.groups.test.tsx`, `e2e/tick-delete.spec.ts`, `e2e/search.spec.ts`, `e2e/groups.spec.ts`

**Interfaces:**
- Consumes: everything Task 1 produces; `useJoinedPaste(value, onChange): { inputRef, onPaste }`.
- Produces:
  - `itemEdit.ts` gains `export const EDIT_FIELD_ID = 'edit-field'` and `export function pencilId(kind: EditKind, id: string): string`, which returns `pencil-<kind>-<id>`.
  - `useItemEdit.ts`: `export interface ItemEditing { edit: ItemEdit | null; start(kind: EditKind, id: string, text: string): void; change(text: string): void; save(): void; cancel(): void }`
  - `useItemEdit.ts`: `export function useItemEdit(tasks: readonly Task[], groups: readonly Group[], onSave: (kind: EditKind, id: string, text: string) => void): ItemEditing`. `onSave` is called only for `ok`. A ref remembers the wanted focus target and a `useLayoutEffect` on `edit` uses it once (`document.getElementById`) and always clears it, so a hidden pencil is not focused later.
  - `EditForm.tsx`: `EditForm({ label, edit, editing }: { label: string; edit: ItemEdit; editing: ItemEditing })`: a `<form className="edit-form">` with, in this order, the text field (`id={EDIT_FIELD_ID}`, `aria-label={label}`), the submit button `Save`, the button `Cancel`, and the message `<p id="edit-error" className="title-error" role="alert">`. Esc on the form cancels, unless `nativeEvent.isComposing` or `keyCode === 229`. No `autoFocus`.
  - `PencilButton.tsx`: `PencilButton({ kind, id, text, editing }: { kind: EditKind; id: string; text: string; editing: ItemEditing })`: a `type="button"` with the id from `pencilId`, the accessible name `Edit <text>` or `Rename <text>`, and an `aria-hidden` 18px pencil SVG in `currentColor` with no visible text.
  - `TaskList` gains the prop `editing: ItemEditing`. A normal row is checkbox, `.task-title`, pencil, Delete. The row being edited is checkbox, `EditForm` with the label `Task title`; no title, pencil or Delete.

**CSS:** `.edit-form` fills the rest of the row (`flex: 1; min-width: 0; display: flex; flex-wrap: wrap`), the field grows and may shrink, the buttons do not, the message takes a full line under them. Nothing more: S3 owns the look.

- [ ] **Step 1: Write the failing tests** in `src/App.edit.test.tsx`, seeding `localStorage` as `App.groups.test.tsx` does, each with the values of its AC's example for a task:
  - `AC110: the pencil opens a focused, selected field with Save and Cancel` (typing `Oat milk` without clearing gives exactly `Oat milk`)
  - `AC111: Save and Enter save the trimmed title and close the field`
  - `AC112: Cancel and Esc bring back the old title`
  - `AC112: Esc while composing does not cancel` (`fireEvent.keyDown` with `key: 'Escape', isComposing: true`, and once with `keyCode: 229`: the field stays)
  - `AC113: editing another task drops the first edit`
  - `AC114: an open edit survives adding, creating a group, clicking elsewhere and searching`, which also asserts that after the search is cleared the search field still has focus, the field holds `Oat milk`, and the stored title is `Buy milk`
  - `AC115: an empty or blank title cannot be saved` (Save disabled, Enter leaves it open, no alert)
  - `AC116: a title over 200 characters shows the message and keeps the text; 200 thumbs-up are saved` (also `aria-invalid` and `aria-describedby="edit-error"`)
  - `AC120: the message stays at 201 and hides at 200 characters`
  - `AC122: an edited task keeps its place, group and done state`
  - `AC124: search uses the new title at once` (also: after the hidden save, focus is not on another control, and clearing the search does not focus the pencil)
  - `AC134: only the title changes in storage and it is there after reopening`
  - `AC135: an unchanged save closes the field and writes nothing` (old list without `groupId`; same raw string, and a `Storage.prototype.setItem` spy has no calls)
  - `AC136: pasted line breaks in the title field become spaces`
  - `AC137: Delete is hidden only on the task being edited`
  - `AC138: focus returns to the pencil after Enter, Save, Cancel and Esc`
  - `AC139: ticking a task being edited moves it and keeps the edit open`
- [ ] **Step 2:** `npx vitest run src/App.edit.test.tsx` → FAIL, no `Edit …` button.
- [ ] **Step 3: Implement.** `App` calls `useItemEdit` once; `onSave` for a task dispatches `edit`. For a group it maps `groups` with the new `name` (Task 3 shows the control).
- [ ] **Step 4: Update the signed-off tests**, changing only these expectations, in the Vitest and the Playwright version of each:
  - AC24: exactly two buttons name the task, in this order: `Edit Buy milk`, `Delete Buy milk`; still one checkbox.
  - AC26: the pattern of banned names stays, and the only buttons allowed to match `edit` are the pencils `Edit <title>`; the Vitest allow-list becomes `/^(Edit |Delete |Create group$)/`.
  - AC59: the allow-list also accepts names that start with `Edit `.
  - AC108: the pencil `Edit Buy milk` is allowed before `Delete Buy milk`; compare accessible names, and keep the Playwright check that Delete's visible text is `Delete`.
- [ ] **Step 5:** `npx vitest run`, `npx tsc -b` and `bash node_modules/.tmp/e2e.sh` → all pass.
- [ ] **Step 6: Commit** `feat: edit a task title in place`.

---

### Task 3: Rename a group in place

**Files:**
- Create: `src/GroupHeading.tsx`
- Modify: `src/App.tsx`, `src/App.css`
- Test: `src/App.edit.test.tsx`; signed-off AC108 in `src/App.groups.test.tsx` and `e2e/groups.spec.ts`

**Interfaces:**
- Consumes: `ItemEditing`, `EditForm`, `PencilButton` from Task 2, and the group branch of `onSave` in `App`.
- Produces: `GroupHeading({ group, editing }: { group: Group; editing: ItemEditing })`: a `<div className="group-heading">` with the `h2` and then the pencil next to it, not inside it. While this group is being renamed it shows `EditForm` with the label `Group name` instead of both. The task list or the empty-group text below does not change.

- [ ] **Step 1: Write the failing tests** in `src/App.edit.test.tsx` with the values of each AC's example for groups:
  - `AC109: every task and every group heading has exactly one pencil` (the four names in order, the heading's text is exactly `Groceries`, the pencil is not inside the heading)
  - `AC110: Rename opens a focused, selected Group name field`
  - `AC111: Save and Enter save the trimmed group name`
  - `AC112: Cancel and Esc bring back the old group name`
  - `AC113: renaming a group drops the open task edit` (the only edit field holds `Work`)
  - `AC113: a task and a group with the same id are edited separately`
  - `AC114: an open rename survives a search that hides the group`
  - `AC115: an empty or blank group name cannot be saved`
  - `AC118: a taken or too long group name is rejected and the text stays` (`Work`, ` work `, 51 x `a`)
  - `AC118: the message switches when a taken name becomes too long`
  - `AC119: a group may change only its case, and Café is allowed next to Cafe`
  - `AC123: a renamed group keeps its place, tasks and the picker choice` (then adding `Rice` puts it under `Food`)
  - `AC134: only the group name changes in storage`
  - `AC135: an unchanged rename closes the field and writes nothing`
  - `AC136: pasted line breaks in the group name field become spaces`
  - `AC137: both Delete buttons show while a group is renamed`
  - `AC138: focus returns to the group's pencil`
  - `AC166: the only buttons are Create group, Rename, Edit and Delete` (exact list, in order)
- [ ] **Step 2:** `npx vitest run src/App.edit.test.tsx` → the new tests FAIL.
- [ ] **Step 3: Implement** `GroupHeading`, use it in `App`, and add the CSS that puts the pencil right after the heading's text. A long name wraps and does not push the pencil off the page.
- [ ] **Step 4: Update AC108** (Vitest and Playwright): the buttons are exactly `Create group`, `Rename Groceries`, `Edit Buy milk`, `Delete Buy milk`. Its other checks stay.
- [ ] **Step 5:** `npx vitest run`, `npx tsc -b` and `bash node_modules/.tmp/e2e.sh` → all pass.
- [ ] **Step 6: Commit** `feat: rename a group in place`.

---

### Task 4: Playwright proof of the edit rules (AC109-AC120)

**Files:**
- Create: `e2e/edit.spec.ts`
- Modify (only if a test finds a defect): the source file that has it

**Interfaces:**
- Consumes: the finished app. Helpers in `e2e/groups.spec.ts` show the style; repeat the small ones you need, as the other e2e files do.
- Produces, for Task 5, in `e2e/edit.spec.ts`:
  - `async function seed(page: Page, tasks: object[], groups?: object[])` writes both storage keys and reloads
  - `async function proof(page: Page, testInfo: TestInfo, ac: string)` attaches the screenshot `qa-<ac>` by path, exactly: `const shot = testInfo.outputPath('qa-AC109.png'); await page.screenshot({ path: shot }); await testInfo.attach('qa-AC109', { path: shot, contentType: 'image/png' })` with the given AC
  - `editField(page)` (textbox `Task title`), `nameField(page)` (textbox `Group name`), `button(page, name)` (exact name), `titles(page)`, `headings(page)`, `stored(page, key)`

- [ ] **Step 1: Write one test per AC**, named `AC<n>: …`, with every value of the AC's example, for AC109, AC110, AC111, AC112, AC113, AC114, AC115, AC116, AC118, AC119 and AC120. Use real key presses (`press`, `pressSequentially`) where the AC is about typing, Enter or Esc, and `toBeFocused` for focus. AC114 also asserts that the search field keeps focus when the row comes back. AC116 and AC118 also assert that the message's box starts at or below the field's bottom edge.
- [ ] **Step 2: Call `proof`** in each test when the state that proves the AC is on screen, before the test changes it, with the part the AC is about scrolled into view.
- [ ] **Step 3:** `bash node_modules/.tmp/e2e.sh e2e/edit.spec.ts` → passes on all 6 projects. If a test finds a defect in the app, fix the app, not the test, and say so in the report.
- [ ] **Step 4: Look** at the AC109, AC110 and AC118 screenshots at both sizes: the pencil is right after the title or heading, and the field, Save and Cancel are in that order.
- [ ] **Step 5: Commit** `test: prove the edit rules in the browser`.

---

### Task 5: Playwright proof of state, storage, focus and scope; README

**Files:**
- Modify: `e2e/edit.spec.ts`, `README.md`

**Interfaces:**
- Consumes: the helpers Task 4 produces.

- [ ] **Step 1: Write one test per AC**, as in Task 4, for AC122, AC123, AC124, AC134, AC135, AC136, AC137, AC138, AC139 and AC166, each with `proof`.
  - AC122 also checks `text-decoration-line: line-through` on `Brown eggs`.
  - AC134 compares the parsed storage before and after: equal except for that one `title` and that one `name`.
  - AC135 compares the raw string.
  - AC136 pastes with the event helper of `e2e/title-rules.spec.ts`, over the selected text, in both fields.
- [ ] **Step 2: Add** `AC116: a 200-character title and an error do not scroll the page sideways in edit mode` and `AC118: a 50 x W group name and an error do not scroll the page sideways in edit mode` (`scrollWidth <= clientWidth`, all of field, Save and Cancel inside the viewport).
- [ ] **Step 3:** `bash node_modules/.tmp/e2e.sh e2e/edit.spec.ts` → passes on all 6 projects.
- [ ] **Step 4: README:** add a short section `## Editing` after `## Groups`: how to edit a title and rename a group, Save/Enter and Cancel/Esc, the limits, and that a search can hide an edited task. Plain, short sentences.
- [ ] **Step 5:** `npx vitest run`, `npx tsc -b` and `bash node_modules/.tmp/e2e.sh` → all pass.
- [ ] **Step 6: Commit** `test: prove saved edits, focus and scope; describe editing in the README`.
