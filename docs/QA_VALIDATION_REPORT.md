# Independent QA validation — Braude academic planner

**Verdict: NOT READY** — assessed 5 November 2026 (Asia/Jerusalem).

## 1. Executive summary

Both actual PR heads were independently executed in isolated detached Git worktrees, followed by a disposable combined build. The functionality repair passes its 42 Node tests, four Python tests and two browser scripts. The design branch passes its 34 Node tests, four Python tests, browser smoke and its additional UI review. Those are independently rerun results, not acceptance of developer claims.

Additional QA tests reproduce inherited defects: the design branch still loses explicit course choices on completed-course changes and blocks onboarding when an optional report fails; the functionality branch still loses completed-course keyboard focus. A separate execution of the common base confirms these are inherited limitations, not newly attributed regressions. The two branches repair complementary issues.

The actual branches cannot be merged together automatically: five conflict regions in `public/app.js` and one in `public/index.html`. A documented QA-only resolution executes successfully and passes the core combined workflow, all 42 Node tests, four Python tests, both inherited browser scripts and all independent API/browser/layout assertions. However, it intentionally preserves the functionality branch's native cancellation controls during loading, which fails the design script's disable-all loading assertion. This experiment is **not an approved production integration**. Resolve that conflicting interaction contract and rerun both acceptance suites before release. No development branch, production implementation, or `main` was changed or committed by QA.

Real registration planning is not demonstrated: all shipped curricula have zero complete registration groups and no usable verified registration windows. The application correctly disables real generation. Demo import and generation were executed by the inherited browser smoke suites on all three builds and must not be confused with real registration readiness.

## 2. Provenance and Git safety

Repository: https://github.com/danielsiso461/WebProj

| Target | Exact commit / identity |
|---|---|
| `main`, common merge base | `d8adc266a22ec8fe9c08841dbf0146050136ca12` |
| [PR #1](https://github.com/danielsiso461/WebProj/pull/1), `fix/academic-planner-functionality-backend` | `dca6c8afc93a84d6fc42114bd8a9555594d75e3f` |
| [PR #2](https://github.com/danielsiso461/WebProj/pull/2), `design/academic-planner-ui` | `61bbe52a5290e22b43219f48f0fdfd60b925fccd` |
| QA branch, based on `main` | `qa/academic-planner-validation` |
| Disposable integration | PR1 + PR2 with documented conflict resolution; Git tree `f3236c897dd64b3e548c7d37b4032a3ad1cc8c9e` |

Initial `/workspace/WebProj` was clean on local branch `work` at the common base. There were no local development refs. Initial sandboxed fetch failed because its network namespace could not reach the proxy. Authenticated GitHub access verified both PR metadata and retrieved 19 changed blobs, independently hash-checked. Enabling network access for execution then allowed ordinary authenticated `git fetch`, including both PR refs, all branch refs and `origin/main`. Tests reported below use actual fetched commits in `/workspace/work/actual-pr1` and `actual-pr2`, not reconstructed snapshots. Earlier reconstruction directories were superseded. `git ls-remote` confirmed the same three source hashes again after testing.

QA was created from the verified `main` commit in `/workspace/work/qa`. The integration worktree is detached at PR1 with PR2 merged using `--no-commit --no-ff`; no integration commit was made. Conflict resolution was staged only inside that disposable worktree to identify its tree. No reset, rebase, force push, source-branch commit, source-branch deletion, PR approval or merge into `main` occurred. Only reports, QA scripts and evidence are delivered on QA.

## 3. Environment and application investigation

Linux managed cloud environment; Node `v24.22.1`, npm `11.9.0`, Python 3, Chromium `155.0.8059.79` (Debian 13). Browser tests run real headless Chromium with `--no-sandbox` in the isolated environment. No Playwright package was needed: the scripts use Chromium's DevTools Protocol. Search success responses in tests use explicit transport fixtures; no claim of live college availability is made.

`package.json` has no external application dependencies. `npm install --ignore-scripts --no-audit --no-fund` succeeds on each target; lifecycle scripts were intentionally disabled and there are none to verify. `npm start` was separately executed on each target at default port 3000 and `PORT=34721`, with HTTP 200 for `/`, CSS and JS. The exported `createApplication()` also ran on ephemeral loopback ports for the API and browser audits. The initial restricted sandbox denied `listen(127.0.0.1)` with EPERM; those attempts were preserved separately and are not application failures or passed tests. All final runtime results use permitted loopback access.

Inspected package scripts, `server.js`, `public/index.html`, `app.js`, CSS, core/planning/program/knowledge modules, PR1 API client/bootstrap/validators, `lib/live-search.js`, academic registries and bundles, existing tests and browser harnesses. The intended flow is degree → program → entry year → curriculum information → completed courses/year/semester/day choices → recommendations, then generation only when verified registration data permit it. FAQ and sourced information remain available independently. State is in memory; neither README nor implementation promises persistent saved planning.

Principal risks: shared frontend edits; optional-resource startup coupling in the base/design implementation; stale selection requests; rerendered form focus and manual choices; incomplete academic facts; live-search external dependencies; registration timing and timetable gates.

## 4. Test matrix

The full pre-execution matrix is [QA_TEST_MATRIX.md](QA_TEST_MATRIX.md). Results:

| Area | PR1 | PR2 | Combined experiment |
|---|---|---|---|
| Install, syntax, actual npm startup/default and configured ports | Pass | Pass | Pass |
| Existing Node/Python suites | 42 / 4 pass | 34 / 4 pass | 42 / 4 pass |
| Existing browser smoke, demo import/generation | Pass | Pass | Pass |
| Functionality browser scenarios | Pass | Not present on branch | Pass |
| Additional branch UI review | Not present on branch | Pass | Fails loading-controls contract |
| Independent API assertions | 65 pass | 63 pass, 2 fail | 65 pass |
| Independent browser assertions | 16 pass, 1 fail | 14 pass, 2 fail | 17 pass |
| Independent layout measurements, 7 widths × 4 panels | 28 pass | 28 pass | 28 pass |
| Uncaught browser exceptions / console.error calls | 0 / 0 | 0 / 0 | 0 / 0 |
| Local academic structural audit | No defects found | Same unchanged data | Same unchanged data |

These assertion totals are not overall success percentages. A browser script is not counted as a single unit test or an invented collection of numbered tests. Intentional synthetic failures are identified below.

## 5. Automated regression execution

Exact inherited commands, run in each actual checkout:

```sh
npm install --ignore-scripts --no-audit --no-fund
npm run check
npm test
npm run test:python
npm run test:browser
```

All commands above exit 0 on PR1, PR2 and combined. Node: PR1/combined 42 passed, 0 failed, 0 skipped, 0 todo; PR2 34 passed, 0 failed, 0 skipped, 0 todo. Python: four passed per target, no reported failures/skips. PR1/combined browser command executes `browser-smoke.js` then `browser-functionality.js`; PR2 executes `browser-smoke.js`. Smoke explicitly exercises local import, demonstration generation, completed-course filtering, degree isolation, mobile layout, sourced chat transport fixtures and escaping. Functionality script additionally exercises native selectors, stale-request cancellation, required/optional data faults, retry, no-year registry fixtures and static subpath preview.

Additional inherited design command:

```sh
UI_REVIEW_OUTPUT=/workspace/work/evidence/pr2-ui node scripts/ui-review.js
```

PR2 exits 0: 35 layout checks, nine selected contrast checks, 40 screenshots, no uncaught exceptions or console.error calls. Repeating with `UI_REVIEW_OUTPUT=/workspace/work/evidence/integration-ui` on combined exits 1 at `scripts/ui-review.js:178`:

```text
AssertionError [ERR_ASSERTION]: selection controls disabled while loading
false !== true
```

It stops at that assertion; subsequent UI-review checks are **not** claimed passed for combined. It captured 35 screenshots before stopping. Independent combined checks cover failure/retry and responsive paths separately.

QA-created scripts (not inherited tests):

```sh
python3 scripts/qa-run-suites.py <actual-checkout> <output-dir>
node scripts/qa-runtime.mjs <actual-checkout> <output-dir>
python3 scripts/qa-data-audit.py <actual-checkout> <output-json>
python3 scripts/qa-startup.py <actual-checkout> <output-dir>
```

Actual runtime invocations used `/workspace/work/actual-pr1`, `actual-pr2`, and `actual-integration`, with outputs under `/workspace/work/evidence/`. The common base was additionally executed from `/workspace/WebProj` only to attribute inherited findings; it never substitutes for a PR result. Its independent run reproduces both URL failures, course-choice reset, optional-startup coupling and focus loss. Raw command arrays, durations, exit codes and output are in [qa-evidence](qa-evidence/).

## 6. Browser-based end-to-end results

The independent test uses native mouse/key events to select degree/program/year and actual rendered UI for assertions; API success alone is not the browser oracle.

| Scenario | Executed result |
|---|---|
| A: Successful selection | B.Sc. software → 2026–2027 → planner shows course 61741. Continue becomes enabled. All three builds pass. |
| B: Dependencies/isolation | Change from B.Sc. software to M.Sc.; four compatible options replace eleven, year is valid, M.Sc. software planner does not show B.Sc. 61741. All three pass. |
| C: Unsupported data | Electrical + mathematics curriculum opens with explicit missing-data notice, zero completed-course options, disabled generation; no invented courses or crash. All three pass. |
| C: Bundle retrieval failure | Synthetic HTTP 503 shows inline error, keeps selection screen, re-enables Continue; removing fault and retrying reaches planner. All three pass. |
| C: Optional report failure | Synthetic HTTP 503 on `/api/source-report`; PR1 and combined allow onboarding. PR2 disables it (QA-003). |
| C: Required registry failure | Synthetic HTTP 503 on `/api/programs`; all disable Continue. PR1 and combined expose retry and recover after fault removal. PR2 has no retry; reload is required. |
| D: Navigation/preferences | Planner/assistant/FAQ navigation; year and semester changes and preferred-day toggle executed on all. Completed course toggle executed through keyboard. PR1 loses focus (QA-005); PR2 resets a prior unselected course (QA-004). |
| D: Refresh | All return to selection screen, hide planner and have no localStorage entries. Recorded behavior, not a defect against an undocumented persistence requirement. |
| D: Demo generation | Existing browser smoke actually imports a clearly labelled demonstration fixture and generates schedules on all three. No real registration claim. |
| E: Mobile interaction | Native dropdowns and Continue used at 360–430 CSS pixels; all four panels measured at every requested width, no document overflow or offscreen controls found. |

Primary independent reports: [PR1](qa-evidence/pr1-independent/report.json), [PR2](qa-evidence/pr2-independent/report.json), [combined](qa-evidence/integration-independent/report.json), [base attribution](qa-evidence/base-independent/report.json).

Console/request collection: no uncaught runtime exceptions, no console.error API calls, and zero `Network.loadingFailed` events in the three independent runs. HTTP error responses are separately recorded: expected synthetic 503s for bundle/report/registry fault tests, plus an incidental `/favicon.ico` 404. Browser HTTP resource failures can appear through browser logging rather than console.error; the report does not conflate the two. No critical unexpected asset failure occurred on normal `/` navigation. Alternative PR2 HTML routes fail as documented in QA-006.

## 7. API results

The 65 QA assertions per target cover every registered data endpoint: `/api/academic`, `/api/sources`, `/api/knowledge`, `/api/programs`, `/api/planning-windows`, `/api/source-report`, `/api/observed-timetable`; `/api/program-data` for all 15 actual program/year pairs; root/HTML/module/CSS routes; HEAD and unsupported methods; `/api/search` success and invalid requests. JSON parseability, endpoint MIME, bundle identity and academic structural validity were checked; this is not a claim of exhaustive formal schemas for every nested response.

Missing/unknown/array-style/path-traversal program parameters and missing/unsupported years return 404 for program data without escaping the registry. `PUT /api/programs` returns 405; HEAD returns 200 with no body. Search returns 200 for a fixture-backed valid question; missing/blank/non-string/overlong questions, unknown scope and incomplete scope return 400; malformed JSON 400; wrong MIME 415; oversized body 413; foreign Origin 403. Error cases expose explanatory JSON error strings. PR1's inherited data-loading tests additionally execute invalid registry and malformed bundle loader failures (500 JSON), recovery, and graceful degradation of optional knowledge/meetings.

PR2's two additional API failures are `/index.html` and `/public/index.html` returning 404; the actual homepage `/` and its CSS/JS work. These routes also fail on the base, so this is an inherited limitation rather than a redesign regression. PR1/combined return 200 on both.

Search success used a declared stub in `createApplication({search})`. No external request was disguised as a successful live college response. Rate limiting, load/stress, comprehensive HTTP fuzzing and production deployment are outside the executed coverage.

## 8. Academic data integrity

[Data audit](qa-evidence/data-audit.json): 15 programs (11 B.Sc., four M.Sc.), one registered entry year per program, 2026–2027; 423 course records across bundles. No duplicate program/source IDs, within-program duplicate courses, invalid prerequisite/corequisite references, prerequisite cycles, bundle identity errors, negative credit values or dangling knowledge source IDs were found by the executed checks. Cross-program course-code reuse is expected and not counted as duplicate data. Core validation passed for all 15 bundles.

Academic data, core algorithms, planning rules, program helpers and `lib/` are unchanged between base and the two PRs. These findings concern local structural consistency only, **not independent verification against official Braude publications**.

| Program | Courses | Missing credits | Unknown prerequisites | Unclassified year/semester |
|---|---:|---:|---:|---:|
| bsc-civil | 40 | 2 | 40 | 0 |
| bsc-bio | 55 | 5 | 55 | 0 |
| bsc-elec | 0 | 0 | 0 | 0 |
| bsc-mech | 32 | 5 | 32 | 0 |
| bsc-software2 | 45 | 3 | 45 | 0 |
| bsc-software | 44 | 4 | 13 | 0 |
| bsc-ind | 44 | 3 | 44 | 0 |
| bsc3-software | 26 | 2 | 26 | 0 |
| bsc-math | 24 | 3 | 24 | 0 |
| bsc-elec-mech | 0 | 0 | 0 | 0 |
| bsc-elec-math | 0 | 0 | 0 | 0 |
| msc-bio | 41 | 32 | 41 | 41 |
| msc-ind2 | 22 | 0 | 22 | 22 |
| msc-software | 14 | 0 | 14 | 14 |
| msc-ind | 36 | 0 | 36 | 36 |

Totals: 59 missing credit values, 392 unknown prerequisite sets, 113 courses without verified semester classification, zero complete registration groups. The three empty curricula explicitly report unavailable status. These are disclosed coverage limitations, not silently converted into eligibility or fabricated facts. Observed individual meetings are separate from validated complete registration groups. Their presence does not justify enabling generation.

## 9. UX/UI, responsive and RTL

All requested widths were actually exercised: **360, 390, 430, 768, 1024, 1280, 1440**. Independent checks measure selection/planner/assistant/FAQ at each width: 28 per target, no horizontal document overflow or offscreen input/select/button bounds. PR2's more extensive inherited UI review adds long program names, source-import expansion, chat/FAQ results, startup and inline error/loading states. Measurements do not prove absence of every possible overlap or content state.

Screenshots were captured throughout. Visual inspection sampled PR2 mobile selection/planner at 390, desktop selection at 1440, and combined mobile selection at 360: readable Hebrew, orderly form spacing, RTL form order and navigation, clear button and disabled states, no obvious clipping in these samples. Full screenshot collection accompanies the output archive; curated screenshots are committed under evidence. No claim of manually inspecting every pixel of every screenshot is made.

Actual screenshot samples: [PR2 390 selection](qa-evidence/pr2-ui/selection-390.png), [PR2 desktop](qa-evidence/pr2-ui/selection-1440.png), [PR2 mobile planner](qa-evidence/pr2-independent/planner-390.png), [combined 360](qa-evidence/integration-independent/selection-360.png).

`lang=he` and `dir=rtl` verified in browser. Design uses native labelled controls, directional isolates for B.Sc./M.Sc., bdi around course codes/active year, and auto direction for free-text questions. The full program-name helper and keyboard navigation were exercised by the inherited UI review. Numbered tools run right-to-left; they represent independent tools rather than a locked wizard. Arrows visibly point left for continuation in RTL. Fonts use locally available Hebrew-capable fallbacks; exact Noto availability and physical font consistency across devices were not established.

Native dropdowns were selected by keyboard/mouse events, including mobile-width runs, but headless captures do not show the OS-owned popup layer. Real touch hardware, popup clipping on physical devices, zoom/reflow at arbitrary magnifications, Firefox and Safari remain unverified.

## 10. Accessibility assessment (partial WCAG 2.2 AA)

Native combobox accessible names were retrieved from Chromium's accessibility tree. Labels, visible 3px keyboard focus on Continue, RTL semantics and a reduced-motion preference were checked in the independent run. PR2's executed UI review also checks skip-link focus, heading focus after selection/change, preserved completed-checkbox focus, named scroll regions, status outside the busy form, inline error alert focus, reduced-motion handling and selected component contrasts.

Nine PR2 token-pair contrast checks pass: text 5.87:1–13.84:1; control border 3.23:1; focus indicator 7.96:1. These measurements are specific token pairs, not an exhaustive audit of every rendered state/background. PR1's completed-checkbox focus failure is reproducible (QA-005); the design branch and combined experiment preserve it. Combined loading disablement differs from the design acceptance contract (QA-002).

No full WCAG compliance conclusion is warranted. Screen-reader speech, all contrast combinations, exhaustive focus order and focus obscuration, physical touch target use, accessible authentication (no authentication flow exists), and non-Chromium assistive technology were not validated.

## 11. Combined integration experiment

Actual sequence:

```sh
git worktree add --detach /workspace/work/actual-integration origin/pr-1
git -C /workspace/work/actual-integration merge --no-commit --no-ff origin/pr-2
# Expected conflict exit: public/app.js (5 regions), public/index.html (1 region)
python3 /workspace/work/qa/scripts/qa-resolve-integration.py \
  /workspace/work/actual-integration /workspace/work/evidence/integration
```

Resolution policy: retain PR1 data client, validation, async initialization, retry, selection retention and cancellation; retain PR2 CSS, skip link, focus/label/bidi markup, long-name helper and completed-course focus handling. Preserve PR1 relative assets/bootstrap/startup notices/retry button when combining HTML. Add UI focus/status hooks only in the disposable build. No academic facts or scheduling algorithms were changed. Selection controls deliberately remain editable during a bundle request to preserve PR1's native cancellation scenario.

Evidence: [merge log](qa-evidence/integration-merge.log), original [app conflicts](qa-evidence/integration/conflicted-app.js.txt), [HTML conflicts](qa-evidence/integration/conflicted-index.html.txt), [complete combined patch relative to PR1](qa-evidence/integration/combined.patch), [build fingerprints](qa-evidence/integration/build-sha256.json), and guarded [resolution script](../scripts/qa-resolve-integration.py). The guarded script was rerun against a fresh second detached integration worktree and reproduced exactly the same Git tree hash.

The combined application actually ran: onboarding, B.Sc./M.Sc. data isolation, unavailable curricula, completed courses, day/year/semester choices, tabs, refresh, failure/retry, demo import/generation and all seven responsive widths were executed. 65 independent API, 17 independent browser and 28 independent layout assertions pass. Existing 42 Node/four Python/two browser scripts pass. The inherited design script fails at its loading-disablement assertion. Compatibility is therefore **partial, demonstrated by this specific resolution only**. Neither original PR contains that final resolution, and neither can be assumed merge-ready together.

## 12. Bug and integration finding inventory

### QA-001 — High — PRs cannot combine without frontend conflict resolution

- **Affected:** PR1 + PR2, untouched source heads; owner **Integration**.
- **Reproduce:** create detached worktree at PR1; `git merge --no-commit --no-ff` PR2.
- **Expected:** an agreed integration retaining both functional and presentation contracts before release.
- **Actual:** Git reports content conflicts in `public/app.js` (five regions) and `public/index.html` (one); unmodified combined app cannot run. This is a merge/release blocker, not an independently reproduced production crash.
- **Evidence:** merge log and conflicted file artifacts linked above; conflict locations refer to generated files because no single source line represents a whole merge conflict.
- **Recommendation:** integration owner resolve shared selection/loading/initialization/markup deliberately, preserve PR1 recovery paths and PR2 accessibility, rerun all suites. QA's disposable patch is evidence, not a production fix or approval.

### QA-002 — Medium — Combined loading interaction does not satisfy design acceptance contract

- **Affected:** documented combined experiment only; owner **Integration**, with Backend and UX/UI agreement.
- **Reproduce:** run `node scripts/ui-review.js` on resolved combined build; synthetic program-data request is held; inspect selectors and assertion at `scripts/ui-review.js:178`. PR1's native-cancellation script expects the student can change degree while loading; PR2 expects controls disabled.
- **Expected:** one documented, accessible loading/cancellation behavior supported by both test suites.
- **Actual:** Continue disables and status updates, but selectors remain editable under the QA resolution. Design assertion fails `false !== true`. Core cancellation/retry tests pass. No crash or stale data leak was observed.
- **Evidence:** [integration-ui.log](qa-evidence/integration-ui.log); resolution `renderCoverage` and PR2 `public/app.js:133` busy handling.
- **Recommendation:** choose a single interaction policy. If disabling controls, provide an explicit cancellation path if needed and update cancellation tests to the approved behavior; if retaining editable controls, review design accessibility/status requirements and update its acceptance test. Do not weaken tests without a product decision. This is an unresolved contract, not a claim that editable selectors are intrinsically defective.

### QA-003 — High — Optional report outage blocks academic onboarding

- **Affected:** PR2 and common base; **inherited backend limitation**, fixed in PR1 and combined. Owner **Backend**.
- **Reproduce:** return HTTP 503 for `/api/source-report` while serving all other local API data successfully; load `/`; inspect degree controls.
- **Expected:** valid degree/program/year remain available with a report warning.
- **Actual:** all-or-nothing initialization rejects, registry is never assigned, Continue remains disabled. Global Hebrew error says application data cannot load; no dedicated retry control is available. Page reload is required after recovery.
- **Location:** PR2 `public/app.js:171`–179 (`Promise.all`, reject any response).
- **Evidence:** independent PR2 `optional report failure does not block onboarding = false`; [screenshot](qa-evidence/pr2-independent/optional-report-error.png); synthetic response `503 {"error":"Independent QA synthetic failure"}`. Common-base run reproduces it; no uncaught exception.
- **Recommendation:** retain PR1 independent required/optional loading and retry behavior during integration.

### QA-004 — Medium — Completed-course changes reselect an explicitly excluded course

- **Affected:** PR2 and common base; **inherited backend limitation**, fixed in PR1 and combined. Owner **Backend**.
- **Reproduce:** select B.Sc. software 2026–2027; uncheck first eligible recommended course; toggle an unrelated completed-course checkbox.
- **Expected:** remaining eligible manual course exclusions persist.
- **Actual:** recommended course is checked again; `render()` replaces selected IDs with all eligible recommendations.
- **Location:** PR2 `public/app.js:16`, invoked from completed checkbox handler at line 24.
- **Evidence:** independent browser assertion records `actual: true`, `expected: false`; same base result; no console exception. Screenshot cannot establish before/after state alone, so JSON/action sequence is primary evidence.
- **Recommendation:** preserve PR1 selection filtering with explicit reset only for deliberate year/semester/new-program changes.

### QA-005 — Medium — Completed-course rerender discards keyboard focus

- **Affected:** PR1 and common base; **inherited accessibility limitation**, fixed in PR2 and combined. Owner **UX/UI**.
- **Reproduce:** B.Sc. software planner; focus a completed-course checkbox; press Space; inspect activeElement.
- **Expected:** focus remains on the corresponding checkbox, enabling continued keyboard work.
- **Actual:** rebuilding `#completed` removes the focused node; activeElement no longer matches a completed-course input.
- **Location:** PR1 `public/app.js:26`–28 (`replaceChildren` and handler calling render).
- **Evidence:** independent `completed keyboard focus retained = false`; common-base run reproduces it. PR2 and combined return true with no uncaught exceptions.
- **Recommendation:** retain PR2's course-ID focus restoration and scroll position preservation. This is a keyboard usability finding, not by itself a complete WCAG conformance verdict.

### QA-006 — Medium — Alternate HTML entry paths return 404

- **Affected:** PR2 and common base; **inherited routing limitation**, fixed in PR1 and combined. Owner **Backend**.
- **Reproduce:** start actual PR2 Node server; GET `/index.html` or `/public/index.html`.
- **Expected:** documented/supported academic entry paths load the application and assets after integration with PR1.
- **Actual:** 404 `Not found`; no content type. Normal `/` works. This is not a redesign regression and does not block its normal root URL.
- **Location:** PR2 `server.js:8` route map and line 49 unknown-route handler; absolute asset URLs remain at `public/index.html:3`.
- **Evidence:** both independent API assertions fail on PR2 and common base, pass on PR1/combined. No screenshot was taken for these API-only 404 assertions.
- **Recommendation:** retain PR1 route aliases, relative assets and static-preview fallback; do not replace its HTML head with PR2's absolute URLs.

No Critical defects or newly introduced standalone production regressions were demonstrated by the executed scope. Incidental favicon 404 is recorded as a nonblocking observation, not inflated into a release defect. Missing academic data are separated from software bugs.

## 13. Unverified and blocked scenarios

- Actual college registration, student-account authentication and external system integration: not implemented/available in this application; not simulated as passed.
- Real schedule generation: blocked by zero complete groups and missing verified windows. Safe disabled state and labelled demo generation were executed.
- Official academic correctness/freshness: no new college-source verification, no invented facts. Local declared `verified` flags are not QA certification.
- External live-search retrieval: success is fixture-backed; real external latency/outages/current source content not validated. Cloud outbound policy does not include Braude hosts; no bypass attempted.
- Firefox, Safari, physical phones/touch, OS dropdown popup rendering, screen-reader speech and exhaustive WCAG 2.2 AA audit: not executed.
- Browser onboarding of every one of 15 programs: all bundles API-validated; independent browser journeys selected software B.Sc., software M.Sc. and unavailable electrical/mathematics. Additional inherited tests cover their declared scenarios only.
- Combined inherited UI review after line 178: not executed after its failure; independent combined tests provide separate evidence, not replacement claims for those skipped downstream assertions.
- Deployed hosting, cross-device persistence, load testing, security penetration testing and nonlocal production configuration: outside the executed scope.

## 14. Recommended corrections and release gate

1. Integration owner resolve QA-001 in a dedicated development integration change. The disposable QA resolution demonstrates viable functional composition but is not delivered as application code.
2. Backend and UX/UI owners agree QA-002 loading/cancellation policy; retain validated retry, stale-request guards, editable/disabled semantics and accessible loading announcements consistently.
3. Keep complementary fixes: PR1 startup degradation, course-choice persistence, URL aliases and validation; PR2 focus preservation, skip link, labels/bidi, error/status markup and responsive CSS. Confirm QA-003 through QA-006 remain resolved in the final implementation.
4. Rerun both inherited suites and UI review on the actual final integration commit, plus independent QA scripts. Record that exact hash. Require no unexplained acceptance failures before reconsidering readiness.
5. Retain explicit missing-data and demo limitations. Obtain authoritative complete groups/windows and official academic review before claiming real registration-planning support.

**Final release assessment: NOT READY.** There is substantial successful runtime evidence, so the verdict is not insufficient-evidence boilerplate. The blockers are the unresolved real branch integration and its contradictory acceptance contract. Passing isolated tests does not establish that the actual branches are ready to merge together. No PR was automatically approved or merged.

## 15. Delivery and evidence

QA branch contains this report, pre-execution matrix, QA-only scripts, curated screenshots, exact results, merge conflict evidence and integration patch/fingerprints under `docs/qa-evidence/`. The complete screenshot/log collection is also preserved as a separate deliverable archive; browser profile/cache files are excluded. QA pull-request link and final QA commit are provided in the delivery message because this document is itself committed in that change.
