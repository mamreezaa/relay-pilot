# Delete tasks and groups in the web app: Slice S2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every task and group heading gets a trash button, and a dialog asks before a group with tasks is deleted.

**Architecture:** One `TrashButton` serves tasks and headings. A hook, `useGroupDelete`, holds the open question; `DeleteDialog` is hand-built and stands next to `<main>`, which is `inert` while it is open. `App` owns the state changes of a group delete.

**Tech Stack:** TypeScript, React 19, Vite, plain CSS, Vitest, Playwright (6 projects).

**Spec:** `specs/21-delete-tasks-and-groups/spec.md` (slice S2 of `specs/21-delete-tasks-and-groups/plan.md`)

## Global Constraints

- ACs of this slice, web side only: AC167-AC181, AC189-AC193, AC202-AC205, AC210, AC212. Their text and examples in the spec are binding. Sizes are within 1px.
- Copy, exactly: title `Delete "<name>"?`; text `Its 3 tasks will be deleted too. This can't be undone.` or `Its 1 task will be deleted too. This can't be undone.`; buttons `Cancel`, then `Delete group`; trash names `Delete <title>` / `Delete <name>`.
- Storage keys `todo-list.v1` and `todo-list.groups.v1` and their format do not change. Any new array is written to storage, so state that doesn't change must keep its array.
- No file in `src` may contain `fetch(`, `XMLHttpRequest`, `WebSocket`, `/todos` or `/groups` (also not in an import path).
- After a delete, the app moves the focus nowhere. Only opening the dialog and Cancel/Esc move it.
- A repeated Enter (`event.repeat`) never presses a button, as in `src/PencilButton.tsx`.
- Colours are custom properties at the top of `src/App.css`; never raw colours in rules. Focus outlines stay: never `outline: none`.
- Out of scope: undo, restore, native `<dialog>` or `window.confirm`, logo, clickable titles, new dependencies.
- Every new test's NAME starts with `AC<n>:`. In signed-off tests only the expectations this slice makes impossible change; each keeps its AC ID and its other checks.
- Each AC gets exactly one screenshot named `qa-AC<n>` from its Playwright test, through the `proof` helper, while the state that proves it is on screen and in view, before anything changes it. AC210 has no UI and needs none.
- Code style: `*.tsx`, e2e and unit test files have no semicolons, single quotes, 2 spaces. Existing `.ts` files with semicolons keep them.
- Playwright command here: `bash node_modules/.tmp/e2e.sh <file> -g "<pattern>"` (local wrapper, not committed, that gives Firefox a writable home). It starts its own server on port 5173.
- Run only the tests you touch, by name; never the full suite.

**Seed for the tests (the spec's example list):** groups Groceries `g1`, Home `g2`; tasks Buy milk `t1` (g1, createdAt 3), Buy bread `t2` (g1, createdAt 2), Eggs `t3` (g1, done), Call mom `t4` (no group). On screen: Call mom, then Groceries with Buy milk, Buy bread, Eggs, then Home.

## Review Focus

- Pressing the mouse on the dialog's text or on the dimmed page, then Esc or Tab: the keys must still work (Task 2, AC191).
- Holding Enter on Cancel: the dialog closes and the repeats must not open it again from the trash button (Task 2, AC192).
- A group whose only tasks are done still asks, with those tasks counted (Task 2, AC171).
- Deleting an empty group must not write the task list to storage (Task 1, AC169).
- Renaming one group while another one, with tasks, is deleted: the rename stays open with its unsaved text (Task 4, AC176).

---

### Task 1: Trash button on tasks and headings

**Files:**
- Create: `src/TrashButton.tsx`, `e2e/delete.spec.ts`, `src/App.delete.test.tsx`
- Modify: `src/TaskList.tsx`, `src/GroupHeading.tsx`, `src/App.tsx`, `src/tasks.ts`, `src/App.css`
- Test: the two new files, `src/tasks.test.ts`, `e2e/look.spec.ts`, `tests/repo.test.ts`, and the signed-off tests listed below

**Interfaces (produces):**
- `TrashButton({ text, onDelete, id }: { text: string; onDelete: () => void; id?: string })`: `icon-button`, `aria-label={`Delete ${text}`}`, ignores a repeated Enter. Svg attributes as in `PencilButton`, one path `M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5`.
- `TaskAction` gets `{ type: 'delete-group'; groupId: string }`: removes every task with that `groupId`, open and done.
- `App`: `function deleteGroup(id: string)`: dispatches `delete-group` only when a task has that group, and removes the group from `groups`.
- `GroupHeading` gets the prop `onDelete: () => void`.
- `e2e/delete.spec.ts` helpers: `seed` (the list above by default), `proof`, `button(page, name)` (exact), `trash(page)` (all buttons named `/^Delete /`), `titles`, `headings`, `stored(page, key)`, `addTask`.

**Decided:** in this task a heading's trash calls `deleteGroup` straight away, also for a group with tasks. Task 2 puts the question in front of it.

- [ ] **Step 1: Failing Playwright tests** in `e2e/delete.spec.ts`
  - `AC167: every task and group heading has one trash button, right after its pencil`: the trash names in order are exactly Delete Call mom, Delete Groceries, Delete Buy milk, Delete Buy bread, Delete Eggs, Delete Home. In the list of all buttons each one directly follows its `Edit …`/`Rename …`, and its box starts at the pencil's right edge with the same top.
  - `AC168: one click deletes an open and a done task with no question`: click Delete Buy milk, then Delete Eggs; after each, no `alertdialog` and no native dialog event; the Groceries list shows only Buy bread.
  - `AC169: an empty group is deleted with no question`: click Delete Home; no `alertdialog`; headings are `['Groceries']`; its 3 tasks stay in order.
  - `AC175: the item being edited has no pencil and no trash button`: both halves of the spec's example; after Cancel the trash button is back.
  - `AC212: no out-of-scope control exists`: with only Buy milk in Groceries the buttons are exactly Create group, Rename Groceries, Delete Groceries, Edit Buy milk, Delete Buy milk; the `h1` is 'To-do' and the page has no `img`, and no `svg` in or before the `h1`. After Delete Buy milk the buttons are exactly Create group, Rename Groceries, Delete Groceries, and no text matches `/undo|restore/i`.
- [ ] **Step 2: Failing Playwright test** in `e2e/look.spec.ts`
  - `AC202: the trash button matches the design`: for Delete Buy milk and Delete Groceries: 44x44, svg 18x18 and centred, the path above, `stroke-width` 2, stroke `#5F5F66`; pencil to trash 0px; the name's text to its pencil 4px (measure with a Range, as AC150 does); no `path` in the page has `d="M6 6l12 12M18 6L6 18"`.
- [ ] **Step 3: Failing Vitest tests**
  - `src/tasks.test.ts` `AC170: delete-group removes the open and done tasks of that group only`.
  - `src/App.delete.test.tsx` `AC169: deleting an empty group does not write the task list`: spy on `Storage.prototype.setItem`; only `todo-list.groups.v1` is written, and `todo-list.v1` holds the same string.
- [ ] **Step 4: Run them; they fail** because no trash button exists on headings.
- [ ] **Step 5: Implement.** The heading's pencil and trash button share a wrapper `.heading-buttons` (`display: flex; flex: none`), so the 4px gap stays after the name only. `.icon-button.delete` goes away: the trash icon uses `--icon` like the pencil.
- [ ] **Step 6: Update the signed-off tests in place**, nothing else in them:
  - AC108 in `src/App.groups.test.tsx` and `e2e/groups.spec.ts`: 'Delete Groceries' after 'Rename Groceries'; counts 3 and 4 become 4 and 5.
  - AC166 in `src/App.edit.test.tsx` and `e2e/edit.spec.ts`: 'Delete Groceries' after 'Rename Groceries'.
  - AC137 in `e2e/edit.spec.ts`: while Buy milk is edited the Delete buttons are 'Delete Groceries', 'Delete Buy bread'.
  - AC150 in `e2e/look.spec.ts`: Delete's colour is `ICON`.
- [ ] **Step 7:** `tests/repo.test.ts` `AC210: the changed signed-off tests keep their AC IDs, and AC166 expects the five buttons`: the titles of the files in Step 6 still hold those AC IDs, and AC166 in both files lists exactly 'Create group', 'Rename Groceries', 'Delete Groceries', 'Edit Buy milk', 'Delete Buy milk'.
- [ ] **Step 8: Run** the new and changed tests by name, AC149 in `e2e/look.spec.ts`, and `npm run typecheck`. All pass.
- [ ] **Step 9: Commit** `feat: trash button on tasks and group headings`

### Task 2: The question before a group with tasks is deleted

**Files:**
- Create: `src/DeleteDialog.tsx`, `src/useGroupDelete.ts`
- Modify: `src/App.tsx`, `src/App.css` (only what makes it an overlay: fixed, `inset: 0`, above the page; Task 3 does the look)
- Test: `e2e/delete.spec.ts`, `src/App.delete.test.tsx`

**Interfaces:**
- Consumes: `TrashButton` (its `id`), `deleteGroup(id)`.
- Produces:
  - `DeleteDialog({ name, count, onCancel, onDelete }: { name: string; count: number; onCancel: () => void; onDelete: () => void })`. Classes `.dialog-layer` (dimmed layer), `.dialog` (the `role="alertdialog"` card), `.dialog-buttons`, `.dialog-cancel`, `.dialog-delete`. The title is an `h2`, the text a `p`.
  - `useGroupDelete(tasks: readonly Task[], onDelete: (groupId: string) => void): { question: DeleteQuestion | null; ask(group: Group): void; cancel(): void; confirm(): void }` with `DeleteQuestion { groupId: string; name: string; count: number }`, and `trashId(groupId: string): string`.

**Decided:**
- `ask` counts in all tasks, not the filtered list. At 0 it calls `onDelete` straight away.
- `App` returns a fragment: `<main inert={question !== null}>`, then the dialog. `aria-modal="true"`, `aria-labelledby`, `aria-describedby`.
- Cancel gets the focus in a layout effect of the dialog. The focus goes back to the trash button in a layout effect of the hook that runs after the commit in which `inert` went away (same pattern as `focusIdRef` in `useItemEdit`), and only for Cancel and Esc.
- The layer handles the keys: Tab and Shift+Tab are prevented and move the focus to the other button by hand, because WebKit skips buttons on Tab; Esc is prevented and cancels; a repeated Enter is prevented.
- `mousedown` anywhere on the layer is prevented, so a press never takes the focus out. A click on the layer does nothing.

- [ ] **Step 1: Failing Playwright tests** in `e2e/delete.spec.ts`
  - `AC170: a group with tasks is deleted only after the question is confirmed`: title, text and both buttons in that order; all 4 tasks still visible behind it; after Delete group only Call mom and Home are left.
  - `AC171: with one task the text is in the singular`: group Work with Email boss. Second test `AC171: done tasks count too`: Work with only a done task asks with 'Its 1 task …'.
  - `AC172: during a search the number includes the hidden tasks`: the spec's example, to the end.
  - `AC173: Cancel changes nothing`: headings, titles in order, and both stored strings are the same as before.
  - `AC190: the dialog opens with the focus on Cancel and keeps it inside`: Tab, Tab, Shift+Tab, Shift+Tab as in the example. After each of 6 more Tabs the focus is inside the dialog.
  - `AC191: Cancel and Esc close the dialog and return the focus, and a click behind does nothing`: the example; the click is at (2, 2). Second test `AC191: a press on the page behind or on the text keeps the keys working`: press on each, then Tab moves between the buttons and Esc closes.
  - `AC192: a held Enter does not answer the question`: `keyboard.down('Enter')` 3 times, after each the dialog is open with Cancel focused; `up`, `press` → closed, nothing deleted. Second test `AC192: holding Enter on Cancel does not open the question again`.
  - `AC193: the dialog is announced with its title and text`: one `alertdialog` with that accessible name and description.
- [ ] **Step 2: Failing Vitest test** in `src/App.delete.test.tsx`: `AC170: the question marks the page inert and confirming writes each key once`: `main` has `inert` only while the dialog is open; after Delete group each key is written once, with the right content.
- [ ] **Step 3: Run; they fail** because the group is deleted without a question.
- [ ] **Step 4: Implement**, then run the same tests and AC169 again, and `npm run typecheck`. All pass in the 3 browsers.
- [ ] **Step 5: Commit** `feat: ask before deleting a group with tasks`

### Task 3: The dialog's look

**Files:**
- Modify: `src/App.css`
- Test: `e2e/look.spec.ts`

**Interfaces:** consumes the classes of `DeleteDialog` from Task 2.

**Values (design):**
- `.dialog-layer`: fixed, `inset: 0`, rgba(26, 26, 26, 0.45), scrolls by itself (`overflow: auto`), flex, centred, `align-items: flex-start`, padding 240px 24px 24px.
- `.dialog`: width 100%, max 440px, `--card`, radius 16px, padding 24px, a column with gap 8px.
- Title 18px / 26px, 600, `--text`, margin 0, `overflow-wrap: anywhere`. Text 15px / 22px, #55554F, margin 0.
- `.dialog-buttons`: flex, at the right, gap 8px, 12px above. Buttons 44px high, padding 0 16px, radius 10px, 15px 600, `cursor: pointer`. Cancel: `--card`, 1px `--control-border`, `--text`. Delete group: no border, `--error`, text `--card`.
- New custom properties: `--dialog-text: #55554F`, `--dim: rgba(26, 26, 26, 0.45)`.

- [ ] **Step 1: Failing tests** in `e2e/look.spec.ts`, each with `setViewportSize`
  - `AC203: at 1280x800 the dialog matches the design`: every value of the spec's example, also that the layer's box is the window.
  - `AC204: at 375x667 the dialog keeps its look and fits`: Groceries: 327px wide, 24px on each side, top at 240, both buttons on one line, same colours and sizes as AC203. For 50 x 'W': the title is taller than one line and lies inside the card, and neither the page nor the layer scrolls sideways.
  - `AC205: the dialog stays in place when the page is scrolled, and its buttons can be reached in a low window`: 40 tasks, then the last group; scroll to it, `window.scrollY` > 0, open: top is 240. At 375x300: set the layer's `scrollTop` to 0, scroll down with the mouse wheel over the layer, both buttons are fully in the viewport; click Cancel; open again and click Delete group; the group is gone.
- [ ] **Step 2: Run; they fail** on the sizes. **Step 3: Implement the CSS. Step 4: Run; they pass.**
- [ ] **Step 5:** Open the AC203 and AC204 screenshots and compare them with the design.
- [ ] **Step 6: Commit** `feat: the delete question in the new design`

### Task 4: What a delete does to the picker, an open edit, search and storage

**Files:**
- Modify: `src/App.tsx`, `src/useItemEdit.ts`, `README.md`
- Test: `e2e/delete.spec.ts`

**Interfaces:**
- Consumes: `deleteGroup(id)` in `App`, `ItemEditing`.
- Produces: `ItemEditing.drop(): void`: ends the edit without moving the focus.

**Decided:** `deleteGroup` also sets `pickedGroupId` to `''` when it is the deleted group, and calls `editing.drop()` when the edited item is a task of that group.

- [ ] **Step 1: Failing Playwright tests** in `e2e/delete.spec.ts`
  - `AC174: a deleted group leaves the picker and a deleted picked group resets it`: both runs of the example, with 'Rice' added after the first.
  - `AC176: deleting something else leaves the edit open`: the example. Second test `AC176: a rename stays open when another group is deleted with its tasks`: rename Home to 'House' without saving, delete Groceries with Delete group; the name field still holds 'House'.
  - `AC177: deleting the group of the task being edited ends the edit`: the example, and after the delete the focus is on no pencil.
- [ ] **Step 2: Run; AC174 and AC177 fail. Step 3: Implement. Step 4: Run; they pass.**
- [ ] **Step 5: Tests that prove existing rules still hold** (they pass at once; if one fails, fix the code)
  - `AC178: a group stays when its last task is deleted`
  - `AC179: the empty state shows when nothing is left`: both runs.
  - `AC180: during a search the no-match text shows when no remaining task matches`: both runs.
  - `AC181: the name of a deleted group is free again`: 'groceries' is the last heading with 'No tasks in this group.', no alert.
  - `AC189: deletes are still there after a reload and the saved format is the same`: the example. The stored strings equal `JSON.stringify` of the seeded Call mom and Home entries; `Object.keys(localStorage)` holds exactly the two keys.
- [ ] **Step 6: README**: a section 'Deleting' after 'Editing': the trash button on tasks and headings, no question for a task or an empty group, the question for a group with tasks and its keys (Cancel and Esc), the picker goes back to 'No group', a delete is saved at once and can't be undone. Correct anything else the README says that is no longer true.
- [ ] **Step 7: Run** the tests of this task and `npm run typecheck`; commit `feat: a group delete resets the picker and ends an edit in it`
