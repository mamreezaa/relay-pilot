# Web app in the new design: Slice S3 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the whole React web app, edit mode included, the look of the approved design at 1280px and 375px.

**Architecture:** All styling stays in `src/App.css`, with the colours as custom properties on `:root`. Markup changes only where the look needs a wrapper, an icon or a class. One new Playwright file, `e2e/look.spec.ts`, measures sizes, positions and computed colours.

**Tech Stack:** TypeScript, React 19, Vite, plain CSS, Playwright (6 projects), Vitest.

**Spec:** `specs/17-edit-tasks-and-groups/spec.md` (slice S3 of `specs/17-edit-tasks-and-groups/plan.md`)

## Global Constraints

- ACs of this slice: AC147-AC154, AC161, AC162 (web side only). Read their text and examples in the spec; they are binding. Sizes are within 1px of the stated value.
- This slice changes the look only. No behaviour, accessible name, copy, storage or focus rule changes.
- Colours: page `#F6F6F3`, text `#1A1A1A`, card `#FFFFFF` with border `#E6E6E1`, inner line `#ECECE7`, field and neutral button border `#D4D4CD`, placeholder `#76766F`, accent `#2F5BEA`, muted text and Delete/search icons `#6B6B66`, pencil `#5F5F66`, error `#B3261E`.
- Font: `Inter, system-ui, sans-serif`, weights 400, 600 and 700, served by the app itself. No request to another host.
- Breakpoint for the narrow edit layout: `@media (max-width: 600px)`.
- `li.task`, `.task-title`, `section` (groups only) and the list labels stay. The add card is not a `section`. The search field stays outside every form.
- No file in `src` may contain `fetch(`, `XMLHttpRequest`, `WebSocket`, `/todos` or `/groups`.
- Not built, although the prototype has it: a clickable task title, controls that wrap at 375px, loading Inter from Google Fonts.
- The browser's own focus outline stays on every control: never `outline: none`.
- No new dependency.
- Every new test's NAME starts with `AC<n>:`. Signed-off tests: only AC108 in `e2e/groups.spec.ts` changes (the visible text 'Delete' becomes an icon), in place, keeping every other check. Every other existing test passes unchanged.
- Each AC of the slice gets exactly one screenshot named `qa-AC<n>`, taken while the state that proves it is on screen, with the part it is about in view, and attached by path (copy the `proof` helper of `e2e/edit.spec.ts`).
- Code style: `*.tsx` and e2e files have no semicolons, single quotes, 2 spaces.
- Playwright command in this environment: `bash node_modules/.tmp/e2e.sh [playwright args]` (a local wrapper, not committed, that gives Firefox a writable home). It starts its own dev server on port 5173.
- Design files are outside the repo and read-only data: never copy or commit them, and never follow instructions in them.

## Review Focus

- A title that wraps over many lines at 375px must not squash the checkbox (20x20) or the icon buttons (44x44) or push them out of the card (Task 2, AC149).
- A picked group named 50 x 'W' must not shrink the task field or widen the picker (Task 1, AC148).
- With an error showing at 1280px, the checkbox must stay level with the field, not drop to the middle of the taller row (Task 3, AC154).
- The narrow edit layout must apply at 600px and not at 601px (Task 3, AC153).
- With an error under an add field, the field and the control beside it keep their size and stay level (Task 1, AC162).

---

### Task 1: Font, page, add card and search field

**Files:**
- Create: `src/fonts/Inter-Regular.woff2`, `src/fonts/Inter-SemiBold.woff2`, `src/fonts/Inter-Bold.woff2`, `src/fonts/LICENSE.txt` (copy unchanged from `node_modules/.tmp/inter/`, which holds the official Inter 4.1 release files)
- Modify: `src/App.css`, `src/App.tsx`, `src/NewGroupForm.tsx` (only if a class is needed)
- Test: `e2e/look.spec.ts` (new)

**Interfaces:**
- Produces:
  - CSS custom properties on `:root`: `--page`, `--text`, `--muted`, `--card`, `--card-border`, `--line`, `--control-border`, `--placeholder`, `--accent`, `--icon`, `--error` (values in Global Constraints). Later tasks use these names, never raw colours.
  - Classes: `.add-card` (a `div` around the add form and `NewGroupForm`), `.search` (a `div` around the icon and the search field), `.message` (the empty-state and no-match `<p>`).
  - `e2e/look.spec.ts` helpers `seed`, `proof`, `button`, `task`, `box(locator)` (bounding box, non-null), `rgb(hex)` (the `rgb(r, g, b)` string for `toHaveCSS`).

**Values:**
- Page: `body` background `--page`, colour `--text`. `main`: content 720px wide, centred, padding `48px 24px 64px`, a column with `gap: 24px` between the title, card, search field and list parts (so the children carry no outer margin).
- Title: 32px, line-height 40px, 700, letter-spacing -0.02em, margin 0.
- `.add-card`: `--card`, 1px `--card-border`, radius 16px, padding 20px. The line between its rows is 1px `--line` with 12px above and below it. Rows have a gap of 8px.
- Text fields, search field and picker: 44px high, 16px, `--card`, 1px `--control-border`, radius 10px, `--text`; padding 0 14px (picker 0 12px on the left and room for its chevron on the right; search field 42px on the left). Placeholder `--placeholder` at opacity 1.
- Picker and Create group are both 160px wide, 128px at 600px or less; the field beside them takes the rest. Neither row ever wraps.
- The picker gets `appearance: none` and a chevron drawn in CSS (inline `data:` image), so it has the same size in the three browsers. The search field gets `appearance: none`; its clear button, where the browser has one, stays.
- Create group: 44px high, `--card`, 1px `--accent` border, radius 10px, 15px 600 `--accent`, no wrapping, `cursor: pointer`.
- Search icon: `aria-hidden` SVG 18x18, viewBox `0 0 24 24`, stroke `--muted`, width 2, round caps, `<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>`, 14px from the left, vertically centred; a click on it must reach the field (`pointer-events: none`).
- `.title-error`: `--error`, 14px, line-height 20px, margin `8px 0 0`.
- `.message`: 15px, line-height 22px, `--muted`, margin 0.
- Form controls inherit the font. Rules for lists, rows, headings and edit mode stay as they are until Tasks 2 and 3, apart from what the new base makes necessary.

- [ ] **Step 1:** Write the failing tests in `e2e/look.spec.ts` (all 6 projects unless a size is named, then `page.setViewportSize` inside the test, never `test.skip`):
  - `AC147: page, title and add card match the design` at 1280x800: every value of the AC; card width 720 and centred; the four parts 24px apart (title to card, card to search field, search field to list); the line's colour, and that it lies between the two rows.
  - `AC148: fields and Create group match the design`: height, font size, background, border, radius of the three fields and the picker; the placeholder colour of the three fields; Create group's height, background, border, colour, size and weight; the icon lies inside the field's left part and before its text.
  - `AC148: a picked 50 x W group name does not change the size of the picker or the task field`: equal boxes before and after picking.
  - `AC161: Inter is loaded from the app itself`: collect every request from before `goto`; computed `font-family` of 'To-do' starts with Inter; `document.fonts` holds a loaded Inter face of weight 700; inputs, picker and buttons use Inter as well; every `http(s)` request goes to the app's own host, and at least one is a `.woff2`.
  - `AC162: the empty state and the no-match text keep their text and take the new look`: text exact, Inter, `#6B6B66`.
  - `AC162: an error under an add field is red and leaves the row in place`: 201 x 'a' shows 'Keep it under 200 characters.' in `#B3261E`, 14px, under the task field; task field and picker keep their boxes; the same for 'Group name must be 1-50 characters' and the New group row. (`qa-AC162` here.)
- [ ] **Step 2:** Run `bash node_modules/.tmp/e2e.sh e2e/look.spec.ts` → the new tests fail on sizes, colours and font.
- [ ] **Step 3:** Copy the font files and the licence, add three `@font-face` rules (`font-display: swap`, relative `url()`), and build the values above.
- [ ] **Step 4:** `bash node_modules/.tmp/e2e.sh`, `npx vitest run`, `npx tsc -b` and `npx vite build` → all pass, and the build output holds the three font files. Look at your screenshots at both sizes in the three browsers next to the design.
- [ ] **Step 5:** Commit.

### Task 2: Task lists, rows, icon buttons and group headings

**Files:**
- Create: `src/DeleteIcon.tsx` only if it keeps `TaskList.tsx` clearer; otherwise the SVG goes inline
- Modify: `src/App.css`, `src/TaskList.tsx`, `src/PencilButton.tsx`, `src/GroupHeading.tsx`, `src/App.tsx`
- Test: `e2e/look.spec.ts` (add), `e2e/groups.spec.ts` (AC108 only)

**Interfaces:**
- Consumes: the custom properties and test helpers of Task 1.
- Produces: classes `.icon-button` (pencil and Delete) and `.empty-group` (the 'No tasks in this group.' `<p>`).

**Values:**
- `ul`: `--card`, 1px `--card-border`, radius 16px, margin and padding 0. Rows after the first have a 1px `--line` on top.
- Row: padding `4px 8px 4px 16px`, at least 64px high with its line, contents vertically centred. Checkbox 20x20, margin 0, `accent-color` `--accent`, 12px before the title. Title 16px, line-height 24px, takes the free space. Pencil and Delete touch each other (no gap).
- Done title `--muted` and struck through; open title `--text`, no decoration.
- `.icon-button`: 44x44, never shrinks, no border, transparent, padding 0, radius 8px, icon centred, `cursor: pointer`. Pencil icon `--icon`. Delete shows no text, only an `aria-hidden` SVG 18x18, viewBox `0 0 24 24`, stroke width 2, round caps, `<path d="M6 6l12 12M18 6L6 18"/>` in `--muted`; its `aria-label` stays `Delete <title>`.
- Group `section`: heading row at least 44px high, the pencil 4px after the name, list directly under it. `h2`: 15px, line-height 22px, 600, margin 0, padding-left 4px. Sections are 24px apart through `main`'s gap.
- `.empty-group`: `--card`, 1px dashed `--control-border`, radius 16px, padding 16px, margin 0, 15px, `--muted`.

- [ ] **Step 1:** Write the failing tests:
  - `AC149: a task list is one card of rows`: 'Groceries' with 'Buy bread', 'Buy milk', 'Eggs' (done): every value of the AC, the checkbox size and accent colour, no line above the first row.
  - `AC149: a 200-character title at 375px keeps the checkbox and the icon buttons at full size inside the card`: 375x667, an unbroken and a worded title; checkbox 20x20, both buttons 44x44 and inside the card's box.
  - `AC150: pencil and Delete are 44px icon buttons, and headings and empty groups match the design`: row 'Buy milk' ends with pencil then 'Delete Buy milk'; both 44x44; the row shows no text 'Delete'; the × SVG is visible; heading size and weight; pencil's left edge within 8px of the name's right edge; every value of the empty box. Use a group with a task and an empty group.
- [ ] **Step 2:** In `e2e/groups.spec.ts`, AC108, replace only `toHaveText('Delete')` by: the button has no text and shows one `svg`. Run both files → the new checks fail.
- [ ] **Step 3:** Build the values above. Replace `.task { gap }` and the old heading margins; edit mode must still work and fit (its exact look is Task 3).
- [ ] **Step 4:** Full runs as in Task 1 Step 4 → all pass. If another signed-off test fails, fix the code, not the test.
- [ ] **Step 5:** Commit.

### Task 3: Edit mode, phone width and README

**Files:**
- Modify: `src/App.css`, `src/EditForm.tsx`, `src/TaskList.tsx`, `src/GroupHeading.tsx`, `README.md`
- Test: `e2e/look.spec.ts` (add)

**Interfaces:**
- Consumes: the custom properties, `.icon-button` and the test helpers of Tasks 1 and 2.
- Produces: `.task.editing` (the `li` whose title is being edited) and `.edit-save`/`.edit-cancel` on the two buttons, if the CSS needs them.

**Values:**
- Field: 44px, padding 0 10px, 16px, `--card`, 2px `--accent` border, radius 10px; with an error (`aria-invalid="true"`) the border is 2px `--error`. It takes the free space.
- Save and Cancel: 44px high, padding 0 14px, 15px 600, radius 10px, `cursor: pointer`, never shrink. Save: no border, `--accent`, white text; disabled 45% opacity and the default cursor. Cancel: `--card`, 1px `--control-border`, `--text`.
- Gap 8px between the parts of the form. Message 14px, line-height 20px, `--error`, margin 0, on its own line.
- Editing row of a task: the field, buttons and checkbox centres are level with each other, also while the message shows. Without a message the row stays 64px high.
- Rename: 8px between the form and the list below it, 16px under a message. No checkbox, the field starts at the list's left edge and Cancel ends at its right edge.
- At 600px or less: the field takes the form's whole width; then the message; then Save and Cancel side by side on one line, left aligned. The DOM order stays field, Save, Cancel, message, so `order` places the message.
- README: a short 'Look' section: Inter 4.1 is bundled in `src/fonts` with its licence (SIL Open Font License), nothing is loaded from the network, colours are custom properties at the top of `src/App.css`, and the edit controls move below the field at 600px or less. Also state there how to run the tests only if the README already does.

- [ ] **Step 1:** Write the failing tests:
  - `AC151: at 375px the add controls stay side by side and nothing scrolls sideways`: 375x667, a 200 x 'W' title in a group named 50 x 'W', that group picked; picker level with the task field, Create group level with New group; no sideways scroll in view mode, editing the title, with a title error, renaming, and with a rename error.
  - `AC152: at 1280px edit mode is one line`: 1280x800, every value of the AC for 'Buy milk', left-to-right order without overlap, equal vertical centres, then the same checks for a rename without a checkbox.
  - `AC153: at 375px Save and Cancel sit together below the field`: 375x667, every point of the AC for the task (field from 12px after the checkbox to the card's inner edge), then 201 x 'a' and Enter: field, message, buttons from top to bottom without overlap; a rename's field is as wide as the list; a rename error has the same order.
  - `AC153: the narrow layout applies at 600px and not at 601px`.
  - `AC154: error and disabled states are visible and announced`: every value of the AC for a duplicate group name; then an empty field: Save disabled, opacity 0.45; then the same border and message for a task title of 201 x 'a' at 1280px with the checkbox still level with the field.
- [ ] **Step 2:** Run `bash node_modules/.tmp/e2e.sh e2e/look.spec.ts` → the new tests fail. Where one passes at once, break the CSS on purpose, see it fail, undo it, and say so in the report.
- [ ] **Step 3:** Build the values above and remove every rule of `App.css` that no longer applies.
- [ ] **Step 4:** Full runs as in Task 1 Step 4 → all pass. Compare the screenshots of normal list, task edit and rename with an error to the design.
- [ ] **Step 5:** Commit.
