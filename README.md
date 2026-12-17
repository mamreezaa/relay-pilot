# relay-pilot

To-do list web app (TypeScript, React, Vite), built by Relay's dev agent from the signed spec on this repo's wiki (issue #1).

CI (`.github/workflows/ci.yml`) runs on every pull request, on Ubuntu with Node LTS:
- nothing yet if there is no `package.json`;
- `npm ci` (or `npm install` without a lockfile);
- `ci/test.sh` if it exists (use it to install Playwright browsers and run unit and end-to-end tests), else `npm test`.

## Groups

Tasks can be put into groups. Create a group with the New group field (1-50 characters, no duplicates ignoring case), pick it in the Group picker and add tasks to it. Ungrouped tasks show first, then each group under its heading, oldest group first. Search covers the tasks of all groups; group names are not searched.

The app stores its data in the browser's `localStorage` under two keys:
- `todo-list.v1`: the tasks (a task in a group carries a `groupId`);
- `todo-list.groups.v1`: the groups, written only once a group is created.

The app makes no network call.

## Editing

Press the pencil next to a task to edit its title, or the pencil next to a group heading to rename the group. The text turns into a field.

- Save or Enter keeps the new text. Cancel or Esc brings back the old text.
- A title can have 1-200 characters. A group name can have 1-50 characters and must not match another group's name, ignoring case.
- Only one task or group can be edited at a time. Starting another edit drops the unsaved text of the first.

Search uses the new title as soon as it is saved. If it no longer matches the search, the task is hidden until you change the search.

## Look

- The font is Inter 4.1. It is bundled in `src/fonts` with its licence (SIL Open Font License). Nothing is loaded from the network.
- The colours are custom properties at the top of `src/App.css`.
- In a window 600px wide or less, the edit controls move below the field: first the error message, then Save and Cancel side by side.
