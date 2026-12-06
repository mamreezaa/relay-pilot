# Spec: To-do list (#1)

## Intent
People keep tasks in their heads or on paper and forget them. This delivers one simple place to write tasks down and tick them off: a single-user, browser-based to-do list in which adding, completing and removing a task each take under 5 seconds, and the list is still there the next day. The `repos/relay-pilot` repo is empty (it has only `.git`), so this issue builds the app from scratch. Sources: `prd.md` (Problem, Goal, Users) and the answers below.

## Requirements
- **R1:** The app is a single-page web app that runs in the browser and works at desktop and mobile widths. (source: answer, 'What form does the to-do app take')
- **R2:** Tech stack: TypeScript, React and Vite, with Vitest for unit tests and Playwright for end-to-end tests. (source: answer, 'Which tech stack')
- **R3:** The deliverable is code in `repos/relay-pilot` that runs locally (e.g. `npm run dev`). There is no public deploy in this issue. (source: answer, 'deploying the app')
- **R4:** Adding a task: the user types a title and presses Enter. The task appears at the top of the list as open. (source: `prd.md` Requirement 1; decision 'Add')
- **R5:** Before validation, line breaks in the title are replaced with spaces and leading and trailing whitespace is trimmed. If the result is empty, nothing is added and no message is shown. (source: answer, 'empty or whitespace-only titles'; decision 'title input is a single line')
- **R6:** A trimmed title of 1–200 characters is accepted. A title of 201 or more is rejected with the exact message 'Keep it under 200 characters.'. Characters are counted as grapheme clusters, so '👍' counts as 1. (source: `prd.md` Requirement 1 and Acceptance examples; answers 'Conflict: R1 allows titles of 1–200' and 'How are characters counted')
- **R7:** After a rejected title, the typed text stays in the input and 'Keep it under 200 characters.' shows under the input until the text is edited to a valid length. (source: answer, 'After a rejected 201-character title')
- **R8:** The title input has no hard maxlength, so a 201-character title can be typed. (source: decision 'The title input has no hard maxlength')
- **R9:** After a successful add, the input is cleared and keeps focus. (source: decision 'after a successful add, the input is cleared and keeps focus')
- **R10:** Duplicate titles are allowed. Each Enter adds a separate task. (source: answer, 'Are duplicate task titles allowed')
- **R11:** Open tasks are always listed newest-created first, above all done tasks. (source: `prd.md` Requirement 1; answer 'When a done task is unticked')
- **R12:** Completing a task: ticking a task shows it as done (struck through) and moves it to the bottom. Done tasks are ordered by completion time, with the most recently completed task at the very bottom. (source: `prd.md` Requirement 2; answer 'How are done tasks ordered')
- **R13:** Undo: unticking a done task makes it open again and returns it to its place among open tasks by creation time. (source: `prd.md` Requirement 3; answer 'When a done task is unticked')
- **R14:** Every task, open or done, has its own one-click delete control. Delete removes the task immediately, with no confirmation and no undo. (source: `prd.md` Requirement 4; decision 'Delete (R4) applies to both open and done tasks'; answer 'Does deleting a task ask for confirmation')
- **R15:** The list, including each task's done state and the order, is the same after closing and reopening the app. It is stored on the device only (browser localStorage), and every add, tick, untick and delete is saved straight away under one versioned key (`todo-list.v1`). There is no save button. (source: `prd.md` Requirement 5; answer 'Where is the list saved'; decision 'every change ... is saved to localStorage straight away')
- **R16:** If localStorage is unavailable or holds unreadable data, the app still works in memory and starts from the empty state without crashing. (source: decision 'if localStorage is unavailable or holds unreadable data')
- **R17:** Two open tabs are not synced live. The last write wins. (source: decision 'two open tabs are not synced live')
- **R18:** Whenever the list has zero tasks, including after the last task is deleted, the app shows exactly 'Nothing to do. Add your first task.'. (source: `prd.md` Requirement 6; decision 'The empty state ... shows whenever the list has zero tasks')
- **R19:** The tick control is a native checkbox with an accessible label that names the task. Delete is a button labelled with the task title. (source: decision 'the tick control is a native checkbox with an accessible label')
- **R20:** Add, complete and remove each take a single action (no multi-step flows), so each fits in under 5 seconds. (source: `prd.md` Goal; decision 'Each of add, complete and remove must be doable in under 5 seconds')
- **R21:** Not included: editing a task title, due dates, reminders, priorities, tags, accounts, sync between devices, and sharing. The app serves a single user. (source: `prd.md` Out of scope and Users; answer 'Can a task's title be edited')
- **R22:** Done means automated tests pass for all requirements and for the 4 PRD acceptance examples. End-to-end tests run on the latest Chrome, Firefox and Safari at desktop and mobile widths. The PRD's 80% success measure is tracked after release and does not block this issue. (source: answers 'What counts as Done' and 'Which browsers and screen sizes')

## Acceptance criteria
- **AC1 (R1):** The app loads as one page in the browser and is usable at a 1280x800 viewport and at a 375x667 viewport, with no horizontal scrolling.
  - Example: At 375x667, the input and 'Nothing to do. Add your first task.' are visible, there is no horizontal scrollbar, and adding 'Buy milk' shows it in the list.
- **AC2 (R2):** The repo uses TypeScript, React and Vite. Unit tests run with Vitest and end-to-end tests run with Playwright.
  - Example: `package.json` lists `react`, `vite`, `typescript`, `vitest` and `@playwright/test`. `npx vitest run` and `npx playwright test` both exit with code 0.
- **AC3 (R3):** From a fresh clone, the app installs and runs locally. No deploy config or deploy step is added.
  - Example: `npm install && npm run dev` prints a local URL (e.g. `http://localhost:5173`), and opening it shows the to-do app.
- **AC4 (R4):** Typing a valid title and pressing Enter adds an open (unticked) task at the top of the list.
  - Example: With 'Call mom' already open, typing 'Buy milk' and pressing Enter gives the list 'Buy milk' (unticked), then 'Call mom'.
- **AC5 (R5):** Surrounding whitespace is trimmed before the title is saved and counted. A title that is empty after trimming adds nothing and shows no message.
  - Example: Typing '   ' and pressing Enter leaves the list unchanged and shows no message. Typing '  Buy milk  ' and pressing Enter adds a task titled exactly 'Buy milk'.
- **AC6 (R5):** Pasted line breaks become spaces before trimming.
  - Example: Pasting 'Buy\nmilk' and pressing Enter adds a task titled 'Buy milk'.
- **AC7 (R6):** A title of exactly 200 grapheme clusters is accepted.
  - Example: 'a' repeated 200 times plus Enter adds the task, and no message is shown.
- **AC8 (R6):** A title of 201 grapheme clusters is rejected with the exact message.
  - Example: 'a' repeated 201 times plus Enter adds nothing and shows 'Keep it under 200 characters.'.
- **AC9 (R6):** Emoji count as one character each.
  - Example: '👍' repeated 200 times plus Enter is accepted. '👍' repeated 201 times is rejected with 'Keep it under 200 characters.'.
- **AC10 (R7):** After a rejection, the input keeps the typed text and the message stays under the input until the text is edited to 200 characters or fewer.
  - Example: After a rejected 201 × 'a', the input still holds 201 × 'a' and the message is visible. Pressing Backspace once (200 × 'a') hides the message.
- **AC11 (R8):** The input has no `maxlength` attribute and accepts more than 200 typed characters.
  - Example: Typing 250 × 'a' leaves the input value 250 characters long.
- **AC12 (R9):** After a successful add, the input is empty and still focused.
  - Example: After adding 'Buy milk' with Enter, the input value is '' and `document.activeElement` is the input. Typing 'Eggs' + Enter right away adds 'Eggs'.
- **AC13 (R10):** The same title can be added more than once.
  - Example: Adding 'Buy milk' twice gives two separate open 'Buy milk' tasks.
- **AC14 (R11):** Open tasks are shown newest-created first, above all done tasks.
  - Example: Adding 'A', then 'B', then 'C' gives the order C, B, A.
- **AC15 (R12):** Ticking a task strikes it through and moves it below all open tasks. The most recently completed task is last.
  - Example: With C, B, A open, ticking A and then C gives B (open), A (done, struck through), C (done, struck through).
- **AC16 (R12):** PRD example: ticking 'Buy milk' shows it as done at the bottom.
  - Example: With 'Buy milk' and 'Call mom' open, ticking 'Buy milk' shows 'Call mom' (open) first and 'Buy milk' (struck through, checkbox checked) last.
- **AC17 (R13):** Unticking a done task makes it open again and puts it back in creation-time order among the open tasks.
  - Example: With A, B, C added in that order and A and C done, the list shows B, A, C. Unticking C gives C (open), B (open), A (done).
- **AC18 (R14):** One click on a task's delete button removes it at once, with no dialog and no undo. This works for open and for done tasks.
  - Example: With 'Buy milk' (open) and 'Call mom' (done), clicking the delete button for 'Call mom' removes it right away and leaves only 'Buy milk'. No confirm dialog appears.
- **AC19 (R15):** PRD example: after reopening the app, the list, its done states and its order are unchanged.
  - Example: Add 'Buy milk', tick it, then close and reopen the page. 'Buy milk' is still shown and still done.
- **AC20 (R15):** Each change is written to localStorage under `todo-list.v1` straight away, with no save action.
  - Example: Right after adding 'Buy milk', `localStorage.getItem('todo-list.v1')` contains 'Buy milk'. After deleting it, the stored value no longer contains 'Buy milk'.
- **AC21 (R16):** Unreadable stored data or unavailable localStorage does not crash the app.
  - Example: With `todo-list.v1` set to `not json{`, loading the app shows 'Nothing to do. Add your first task.', and adding 'Buy milk' still works.
- **AC22 (R17):** Changes are not pushed live between tabs, and the last write wins.
  - Example: Tab 1 adds 'A' and tab 2 (opened earlier) adds 'B'. Tab 1 does not show 'B' until it is reloaded. After reloading, both tabs show only what tab 2 saved last.
- **AC23 (R18):** The empty state shows on first load and after the last task is deleted, and is hidden while there is at least one task.
  - Example: On a fresh load the page shows 'Nothing to do. Add your first task.'. Adding 'Buy milk' hides it. Deleting 'Buy milk' shows it again.
- **AC24 (R19):** Each task's controls can be found by role and accessible name.
  - Example: For 'Buy milk', `getByRole('checkbox', { name: /Buy milk/ })` and `getByRole('button', { name: /Buy milk/ })` each match exactly one element.
- **AC25 (R20):** Add, tick, untick and delete each take one action: Enter, one click or one click.
  - Example: Adding 'Buy milk' takes typing plus one Enter, ticking it takes one click on its checkbox, and deleting it takes one click on its delete button. None of these opens a dialog or another step.
- **AC26 (R21):** There are no controls for editing titles, due dates, reminders, priorities, tags, accounts, sync or sharing.
  - Example: Double-clicking the 'Buy milk' title does not make it editable, and no date, priority, tag, login or share control appears on the page.
- **AC27 (R22):** The full Vitest and Playwright suites pass. The Playwright suite covers the 4 PRD acceptance examples and runs on Chromium, Firefox and WebKit at 1280x800 and 375x667.
  - Example: `npx playwright test` reports 6 project runs (3 browsers × 2 viewports), all passing, including the tests for 'Add Buy milk', 'Tick Buy milk', 'Reopen' and '201 characters'.

## Assumptions
- The brief names the PRD file `To-do-list-PRD`, but the only PRD in the working directory is `prd.md`. This spec treats `prd.md` as the PRD.
- **Conflict, resolved in favour of the answer:** one decision says the browser question was unanswered and limits Done to Chromium. A later answer requires the latest Chrome, Firefox and Safari. This spec follows the answer: Playwright projects for Chromium, Firefox and WebKit, using the decision's viewports (1280x800 desktop, 375x667 mobile).
- Playwright's WebKit stands in for Safari in automated tests. A check in real Safari is in the Smoke checklist and is not part of the automated gate.
- **Conflict already resolved by an answer:** the PRD allows 1–200 characters, while its message says 'under 200'. 200 characters is accepted.
- The error message appears only when the user presses Enter, not while typing. It hides when the trimmed, line-break-normalised title is 200 grapheme clusters or fewer, including when the input is empty.
- 'Trim leading and trailing spaces' means all whitespace, as in JavaScript `String.prototype.trim`. The stored and displayed title is the trimmed title.
- Grapheme clusters are counted with `Intl.Segmenter` (granularity `grapheme`), which the latest Chrome, Firefox and Safari all support.
- Each task stores an id, its title, its done state, a creation time and a completion time, so that the orderings in R11–R13 can be rebuilt after reopening. The exact data shape under `todo-list.v1` is internal and can be changed.
- If the stored data is unreadable, the next change overwrites it. No migration or recovery of the bad data is attempted.
- Accessible names: the checkbox is labelled by the task title (e.g. 'Buy milk'). The delete button's name includes the title (e.g. 'Delete Buy milk').
- Visual design beyond what the requirements state (strikethrough for done tasks, message under the input) is up to the builder. No design spec exists.
- The PRD's 80% success measure is not tested in this issue, as the answer states.
- Repo layout, package scripts (e.g. `npm test`, `npm run test:e2e`) and the Node version are up to the builder. The repo sets no constraints.

## Smoke checklist
- [ ] `npm install && npm run dev` starts the app, and the local URL opens it.
- [ ] A fresh load shows exactly 'Nothing to do. Add your first task.'.
- [ ] Type 'Buy milk' and press Enter: it appears at the top as open, the input clears and stays focused.
- [ ] Add 'Call mom' too: it appears above 'Buy milk'.
- [ ] Tick 'Buy milk': it is struck through and moves to the bottom.
- [ ] Untick 'Buy milk': it is open again and back below 'Call mom'.
- [ ] Close the tab and reopen the app: the list and done states are unchanged.
- [ ] Paste a 201-character title and press Enter: nothing is added, the text stays, and 'Keep it under 200 characters.' shows under the input. Delete one character and the message disappears. Press Enter and the task is added.
- [ ] Press Enter on a title of only spaces: nothing happens and no message is shown.
- [ ] Delete an open task and a done task: each goes away at once, with no dialog.
- [ ] Delete the last task: the empty state text comes back.
- [ ] Repeat the main flow in real Safari, Firefox and Chrome, and in a mobile-width window (about 375px): it works with no horizontal scrolling.
- [ ] With a screen reader or the accessibility inspector, each checkbox and delete button announces its task title.
- [ ] Set `localStorage['todo-list.v1']` to `garbage` in devtools and reload: the app shows the empty state and still works.
- [ ] `npx vitest run` and `npx playwright test` both pass.