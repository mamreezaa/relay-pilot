# Plan: todo-api-and-ios-app

- Status: approved
- Spec: `specs/todo-api-and-ios-app/spec.md`
- Branch: `feature/todo-api-and-ios-app`. Each slice is a PR stacked on it; the branch merges to `main` when the last slice is in.

## Approach

| Option | How | Trade-off |
|---|---|---|
| **A. Backend first, then an iOS walking skeleton, then iOS features** | One backend slice delivers the whole Go API (stdlib `net/http` `ServeMux` with method-and-path patterns, mutex-guarded slice, `uniseg` for grapheme counting, `qa:`-logging `TestAC<n>` tests, CI). The iOS work starts with a skeleton: XcodeGen project, API client, view model, launch fetch, in-process stub server, screenshot helper and unit-test CI. Add and Complete come after it. | Follows R2 and AC2 exactly. The iOS skeleton shows the riskiest parts early: iOS 27.2 against the `macos-latest` SDK, simulator selection, and the stub server. The backend PR is large (~900 lines), but all of it touches one handler and one store. |
| B. Contract-first in parallel | Build the iOS app against the stub, using the JSON in the spec, while the backend is built. | Faster in calendar time, but it breaks R2 (the iOS app depends on the API contract) and puts AC2's merge order at risk. |
| C. Cut by layer | Backend, then the iOS API client, then the iOS UI. | Slices that can't be shown working (red flag), and it gains nothing over A. |

**Choice: A.** It is the only option that honours R2 and AC2, and it surfaces the CI and simulator unknowns in the first iOS slice.

**Effect on slices:** 1 backend slice (S1), then 2 iOS slices (S2 skeleton, S3 Add and Complete). Add and Complete stay in one slice because AC31 (in-flight taps) and AC33 (failures on Add or Complete) cover both and can't be tested apart. Both actions also share the client, the view model and the stub.

**Repo clash (unresolved, must be fixed before building):**
- The delivery's only attached repo is `mamreezaa/relay-pilot`. R1 and AC1 require the code in the new repos `relay-pilot-backend` and `relay-pilot-ios`, and they require that `relay-pilot` has no changes from #8.
- Every slice's `- Repo:` line must name a repo from the attached list, so each one says `mamreezaa/relay-pilot`. Building any slice as written would break AC1.
- Intended targets: S1 goes to `mamreezaa/relay-pilot-backend`, and S2 and S3 go to `mamreezaa/relay-pilot-ios` (the owner is assumed to be the same).
- Before approving, attach both new repos to the delivery in that order (backend, then iOS) and retarget the `Repo:` lines. Otherwise do not build.
- The single `Branch:` line above assumes one repo. With two repos, each repo gets its own `feature/todo-api-and-ios-app` branch.

**ACs that span both repos (each placed in one slice, as the hard rule requires):**
- AC1 (both repos exist, `relay-pilot` untouched) is in S3, the last slice, where QA can check it from the repos.
- AC2 (backend PR merged before iOS PR) is in S2, the first iOS PR. The S1 → S2 dependency enforces it.
- AC37 (no out-of-scope features in the app or the API) is in S3. Its API half (`DELETE /todos/1` and `PATCH /todos/1` return `404`) already follows from S1's catch-all `404` for unmatched paths (AC16). QA checks it against the S1 server, and S1 may add a backend test for it without owning the AC.

**Known risk carried from the spec:** the iOS 27.2 deployment target may be newer than the `macos-latest` SDK. The spec's assumption (CI passes `IPHONEOS_DEPLOYMENT_TARGET=<runner SDK>` for the unit-test run only) is built and proven in S2.

## Slices

### S1: Create, list and complete tasks over the HTTP API
- ACs: AC3, AC4, AC5, AC6, AC7, AC8, AC9, AC10, AC11, AC12, AC13, AC14, AC15, AC16, AC17, AC18, AC19
- Repo: mamreezaa/relay-pilot
- Depends on: none
- Why here: dependency and spec order. R2 puts the backend first, and the iOS app depends on its contract. Intended repo: `mamreezaa/relay-pilot-backend` (see the repo clash).
- Size: L (~900 lines)

### S2: Launch the iPhone app and see the task list, empty state or server-down message
- ACs: AC2, AC20, AC21, AC22, AC23, AC24, AC32, AC35
- Repo: mamreezaa/relay-pilot
- Depends on: S1
- Why here: dependency (it needs the S1 API contract and the AC2 merge order), then walking skeleton for the new iOS app, then risk (iOS 27.2 against the runner SDK, simulator selection, the in-process stub server). Intended repo: `mamreezaa/relay-pilot-ios`.
- Size: L (~1200 lines)

### S3: Add and complete tasks from the iPhone app
- ACs: AC1, AC25, AC26, AC27, AC28, AC29, AC30, AC31, AC33, AC34, AC36, AC37
- Repo: mamreezaa/relay-pilot
- Depends on: S2
- Why here: dependency (it needs the S2 client, view model, stub and screenshot helper), then urgency and value (the core user actions). AC1, AC34, AC36 and AC37 need every feature in place, so they close the delivery here. Add and Complete are kept together because AC31 and AC33 span both. Intended repo: `mamreezaa/relay-pilot-ios`.
- Size: L (~1300 lines)
