#!/usr/bin/env bash
set -euo pipefail

npx playwright install --with-deps chromium firefox webkit
npx vitest run
npx playwright test
