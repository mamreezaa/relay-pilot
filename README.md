# relay-pilot

To-do list web app (TypeScript, React, Vite), built by Relay's dev agent from the signed spec on this repo's wiki (issue #1).

CI (`.github/workflows/ci.yml`) runs on every pull request, on Ubuntu with Node LTS:
- nothing yet if there is no `package.json`;
- `npm ci` (or `npm install` without a lockfile);
- `ci/test.sh` if it exists (use it to install Playwright browsers and run unit and end-to-end tests), else `npm test`.
