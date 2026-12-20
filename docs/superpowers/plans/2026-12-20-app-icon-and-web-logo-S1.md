# App icon and web logo: Slice S1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The web app shows the mark, a white tick on a blue square, left of its title and in the browser tab.

**Architecture:** One file, `public/favicon.svg`, is both the logo and the tab icon; `public/favicon-32.png` is the fallback tab icon, made once and committed. The logo is a decorative `<img>` inside the h1, which becomes a flex row.

**Tech Stack:** TypeScript, React 19, Vite, plain CSS, Vitest, Playwright (6 projects). No new dependency.

**Spec:** `specs/22-app-icon-and-web-logo/spec.md` (slice S1 of `specs/22-app-icon-and-web-logo/plan.md`)

## Global Constraints

- ACs of this slice, web side only: AC213, AC214, AC219-AC231. Their text and examples in the spec are binding. Sizes and positions are within 1px, colours within 5 per channel.
- The mark, exactly: view box `0 0 1024 1024`; `rect` 1024x1024, `rx` 230, fill `#2F5BEA`; `path` `M268 536L440 708L764 336`, no fill, stroke `#FFFFFF`, stroke width 112, round caps and joins. No text, gradient, filter or shadow, and no width or height on the `<svg>`.
- `dependencies` and `devDependencies` in `package.json` stay as they are. No image tool or script is committed.
- Out of scope: web manifest, Apple touch icon, inline `<svg>` logo, link or button on the logo, lettering, social images.
- Only one existing test changes: AC212 in `e2e/delete.spec.ts`, and there only the logo check. If another existing test fails, the code is wrong.
- Every new test's NAME starts with `AC<n>:`, with an AC from this spec.
- Each AC about the look of the page (AC213, AC219-AC223) gets exactly one screenshot, named `qa-AC<n>` and attached by path, while the state that proves it is on screen. The other ACs have no UI in the page and need none.
- Code style in `*.tsx`, e2e and test files: no semicolons, single quotes, 2 spaces.
- Playwright command here: `bash node_modules/.tmp/e2e.sh <file> -g "<pattern>"` (local wrapper, not committed, that gives Firefox a writable home). It starts its own server on port 5173.
- Run only the tests you touch, by name; never the full suite.

## Review Focus

- A wrong icon path looks fine, because the dev server answers it with 200 and the HTML page: the test must fail on `text/html` (Task 1, AC225).
- The PNG looks right but has white instead of transparent corners, or is 64x64 from a 2x screen (Task 1, AC226).
- The logo squeezed or wrapped above the title on a phone (Task 2, AC220).
- A screen reader reading a file name or 'logo' before 'To-do' (Task 2, AC223).
- The logo lost or moved while the page is inert behind the delete question (Task 2, AC221).

---

### Task 1: Icon files and browser tab icon

**Files:**
- Create: `public/favicon.svg`, `public/favicon-32.png`, `e2e/logo.spec.ts`
- Modify: `index.html`, `tests/repo.test.ts`

**Interfaces (produces):**
- The address `/favicon.svg`, used by Task 2's `<img>`.
- In `e2e/logo.spec.ts`: `const BLUE = [47, 91, 234, 255]`, `const WHITE = [255, 255, 255, 255]`; `iconHref(page, type)` gives the absolute address of the `rel="icon"` link with that type; `pixels(page, png: Buffer, points: [number, number][])` draws the PNG on a canvas in the page, without scaling, and gives `{ width, height, rgba: number[][] }`; `nearColour(actual, expected)` allows 5 per channel.

- [ ] **Step 1: Write the failing tests** in `e2e/logo.spec.ts`. They read the addresses from the page's links, never from a constant.
  - `AC214: the SVG file holds exactly the mark`: fetch the SVG link's text and parse it in the page with `DOMParser` as `image/svg+xml`. The root is `svg` with view box `0 0 1024 1024` and no `width` or `height`. `root.querySelectorAll('*')` is exactly `rect`, `path`. Their attributes, read by `getAttribute`, are the values in Global Constraints (`fill="none"` on the path).
  - `AC224: the page links both icons and keeps its title`: title 'To-do'; exactly two `head link[rel="icon"]`; one has type `image/svg+xml`, the other type `image/png` and sizes `32x32`.
  - `AC225: each icon link returns a real image`: `page.request.get` on both. Status 200 and content type `image/svg+xml` with a body that contains the path data; status 200 and `image/png` with a body that starts with bytes `89 50 4E 47 0D 0A 1A 0A`.
  - `AC226: the PNG fallback is 32x32 with the mark and transparent corners`: `pixels` gives 32x32; alpha is 0 at (0, 0), (31, 0), (0, 31), (31, 31); (4, 16) is BLUE; (13, 22) is WHITE.
  - `AC231: no manifest and no Apple touch icon`: 0 `link[rel="manifest"]` and 0 `link[rel="apple-touch-icon"]`.
  - In `tests/repo.test.ts`, `AC228: the logo adds no dependency`: the sorted names in `dependencies` and in `devDependencies` equal the two lists `package.json` has today.
- [ ] **Step 2: Run** `bash node_modules/.tmp/e2e.sh e2e/logo.spec.ts`. AC214, AC224, AC225 and AC226 fail because there is no icon link. AC231 and AC228 guard what is already so and pass: break each once on purpose, see it fail, undo it, and say so in the report.
- [ ] **Step 3: Write `public/favicon.svg`** with the mark from Global Constraints.
- [ ] **Step 4: Make `public/favicon-32.png` once** from that SVG, with a throwaway script in `node_modules/.tmp/` (not committed): Playwright's Chromium, viewport 32x32, `deviceScaleFactor: 1`, the SVG at 32x32 on a page without margin, `page.screenshot({ omitBackground: true })`. Look at the result.
- [ ] **Step 5: Link both in `index.html`**, PNG first and SVG last, because browsers prefer the last of equally suitable icons: `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png" />`, then `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />`.
- [ ] **Step 6: Run** the command of Step 2 and `npx vitest run tests/repo.test.ts -t AC228`. All pass. Run `npx vite build` once: `dist/` holds both files.
- [ ] **Step 7: Commit** `feat: add the tab icon of the web app`.

### Task 2: Logo left of the title

**Files:**
- Modify: `src/App.tsx` (the h1), `src/App.css` (the `h1` rule), `e2e/logo.spec.ts`, `e2e/delete.spec.ts` (AC212 only), `tests/repo.test.ts`, `README.md`

**Interfaces (consumes):** `/favicon.svg` and the helpers of Task 1.

**Design:** board 'Web: logo' (top of picture 09) and 'Web: logo and tab icon' (picture 10); the dispatch gives the paths.

- [ ] **Step 1: Write the failing tests** in `e2e/logo.spec.ts`. The logo is `page.locator('h1 img')`, because role queries skip an inert page. The text's box comes from a `Range` around the h1's text node. Copy the `proof` helper from `e2e/delete.spec.ts`, as each spec file here has its own.
  - `AC213: the logo is a white tick on blue with rounded corners`: 1280x800; `page.screenshot({ scale: 'css', clip })` of the 40x40 logo, read with `pixels`: (17, 27) WHITE, (4, 20) BLUE, (0, 0) is #F6F6F3.
  - `AC219: the logo is left of the title at 1280x800`: logo x 280, y 48, 40x40; text left 332; both vertical centres 68.
  - `AC220: the logo is left of the title at 375x667 and nothing scrolls sideways`: logo x 24, y 48, 40x40; text left 76; both centres 68; `scrollWidth <= clientWidth` of the document element.
  - `AC221: the logo stays in place in every state of the page`: in the project's own viewport, take the box with no tasks and no groups. Then, with 'Buy milk' in 'Groceries': while 'Buy milk' is edited, with the search 'zzz' ('No tasks match your search.' shows), and while the question `Delete "Groceries"?` is open. Each time: exactly one `img` on the page, the same box as at first, 40x40, left of the text. Screenshot with the question open.
  - `AC222: the title keeps its look and nothing below it moves`: at 1280x800 and at 375x667 the h1 has the text 'To-do', font family starting with Inter, 32px, 700, line height 40px, colour `rgb(26, 26, 26)`, and the top of `.add-card` is 112.
  - `AC223: screen readers get only To-do and the logo is no control`: `getByRole('heading', { level: 1, name: 'To-do', exact: true })` is there; `getByRole('img')` has count 0; the logo has `alt=""`; 0 `a img, button img, [role="button"] img, [role="link"] img`; after one Tab on the fresh page the 'New task' field has the focus.
  - `AC227: the logo and the icons come from the app, and the logo is the SVG tab icon`: the `src` property of the logo equals the SVG icon's address; the hosts of all three addresses equal the page's host; the logo has loaded (`complete` and, through `decode()`, no error).
- [ ] **Step 2: Change AC212's logo check in `e2e/delete.spec.ts`**: replace only `await expect(page.locator('img')).toHaveCount(0)` by exactly one `img` on the page and one `img` inside `title`. Nothing else in that file changes.
- [ ] **Step 3: Write the guards in `tests/repo.test.ts`**, in the style of AC210 there.
  - `AC229: every logo test names an AC of its spec, and the header screenshots are taken`: every `test(` title in `e2e/logo.spec.ts` starts with AC213 to AC231 and a colon, and the file takes the proofs `AC219` and `AC220`.
  - `AC230: AC212 allows only the logo`: the body of the AC212 test in `e2e/delete.spec.ts` expects one `img` on the page and one in the title, and still holds the `svg` check with `toBe(0)`, the five button names, the press on 'Delete Buy milk' and the `/undo|restore/i` check.
- [ ] **Step 4: Run** `bash node_modules/.tmp/e2e.sh e2e/logo.spec.ts e2e/delete.spec.ts -g "AC(212|213|219|220|221|222|223|227):"`. They fail because there is no logo; what already holds (parts of AC222 and AC223) is named in the report.
- [ ] **Step 5: Add the logo.** In the h1, before the text: `<img src="/favicon.svg" alt="" width="40" height="40" />`. The `h1` rule gets `display: flex; align-items: center; gap: 12px`, and `h1 img` gets `flex: none`.
- [ ] **Step 6: Run** the command of Step 4, then `bash node_modules/.tmp/e2e.sh e2e/look.spec.ts e2e/app.spec.ts -g "AC(3|147|161):"`, `npx vitest run tests/repo.test.ts` and `npx tsc -b`. All pass. Look at `qa-AC219` and `qa-AC220` next to the design.
- [ ] **Step 7: README**, section Look: the mark is `public/favicon.svg`, used for the logo and the tab icon; `public/favicon-32.png` is the fallback, made once from the SVG, so make it again if the mark changes.
- [ ] **Step 8: Commit** `feat: show the logo next to the title`.
