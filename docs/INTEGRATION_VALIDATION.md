# Backend/UI integration validation

6 November 2026, Asia/Jerusalem. Development acceptance passes; **release remains gated on independent QA revalidation**. Do not merge this PR before that revalidation.

## Provenance and composition

- Verified latest main: `d8adc266a22ec8fe9c08841dbf0146050136ca12`.
- PR #1 actual head: `dca6c8afc93a84d6fc42114bd8a9555594d75e3f`.
- PR #2 actual head: `61bbe52a5290e22b43219f48f0fdfd60b925fccd`.
- QA evidence source: `qa/academic-planner-validation` at `2d30b75ffa80725469aef8eb6c75684d37b6df68`; read its complete `docs/QA_VALIDATION_REPORT.md`, conflict artifacts, resolution script and combined patch.
- Created `integration/backend-ui-final` from verified main (no pre-existing branch). Fast-forwarded to actual PR #1, then merged actual PR #2, resolving five app.js regions and one HTML region deliberately. Both source heads are ancestors of the integration commit. No disposable QA resolver was executed or production patch blindly applied.
- Original development branches and PRs remain unchanged. Only this integration branch is pushed; main is never committed to or merged into.

## Resolved findings

| QA issue | Final resolution and exercised evidence |
|---|---|
| QA-001 | Combine validated backend client/bootstrap/recovery/state handling with UI styling, labels, bidi isolation, long-name helper, focus restoration and all markup. Both actual PR histories included. |
| QA-002 | Editable selectors cancel a program request; Continue alone is disabled. Hebrew status outside the busy region explains loading/cancellation. AbortController and version guards prevent stale updates. Native keyboard cancellation, focus continuity, enabled retry and stale-result isolation pass the functionality browser script. UI review now asserts editable selectors, disabled submission and cancellation guidance instead of disabling every selector; unrelated assertions retained. |
| QA-003 | Required registry failure disables unavailable controls and exposes retry. Optional resources use independent settled results and warnings; an optional report failure permits onboarding. Registry errors now also populate the design's global alert, and clear aria-busy on failure. |
| QA-004 | Keep PR #1 eligibility filtering of existing explicit course choices during completed-course changes. Deliberate program/year/semester resets remain. Browser regression verifies excluded course remains unchecked. State is in memory, not durable across refresh. |
| QA-005 | Keep UI course-ID checkbox focus and scroll restoration, skip link, named regions, labelled native selectors and heading/error focus. |
| QA-006 | Keep backend HTML aliases, relative assets, bootstrap and static file-preview fallback. Actual root/public/static workflows and API routes pass. |

## Interaction policy

Before the registry is available, selectors and Continue are disabled because they contain no usable choices. A required registry failure ends the busy state and offers retry. Optional-resource failures show warnings without blocking a valid registry.

During a program bundle request, available selectors remain enabled for both mouse and keyboard. Continue is disabled and duplicate form submission is ignored. The form has aria-busy=true; an external role=status announces loading and explains that changing a choice cancels it. Each change aborts and invalidates the old request, clears stale errors, updates dependent choices, announces cancellation and restores submission when valid. Cancellation does not move focus. Success focuses the revealed planner heading; failure focuses the inline alert and enables retry. A missing entry year stays disabled independently of loading.

## Executed final checks

Real headless Chromium, Node v24.22.1 and Python 3; permitted loopback/network execution. No development result is treated as a substitute for these integration executions.

| Command | Result |
|---|---|
| `npm install --ignore-scripts --no-audit --no-fund` | Exit 0; no external app dependencies |
| `npm run check` | Exit 0 |
| `npm test` | 42 pass; zero failures, skipped, cancelled or todo |
| `npm run test:python` | 4 pass |
| `npm run test:browser` | Exit 0; smoke and functionality scripts both pass |
| `UI_REVIEW_OUTPUT=/workspace/work/integration/ui-final node scripts/ui-review.js` | Exit 0; complete suite, 35 layout checks, 9 contrasts, 40 screenshots, 0 uncaught exceptions / console.error calls |
| `node scripts/qa-runtime.mjs /workspace/WebProj /workspace/work/integration/independent-final` | Exit 0; 65 API, 17 browser and 28 layout assertions pass; no fatal error or uncaught exception |
| `python3 scripts/qa-data-audit.py /workspace/WebProj /workspace/work/integration/data-audit.json` | Exit 0; 15 programs, 423 records, no structural findings |
| `python3 scripts/qa-startup.py /workspace/WebProj /workspace/work/integration/startup` | Exit 0; actual npm startup at ports 3000 and 34721; root and assets HTTP 200 |

Inherited suites are executed by `qa-run-suites.py`; exact commands, exit codes and raw output are retained in [integration-evidence](integration-evidence/). Independent QA scripts are copied unchanged from the pinned QA commit for reproducibility. Reports retain original execution paths; six curated screenshots are committed alongside them. All UI captures were generated; visual inspection sampled mobile selection, desktop selection and mobile planner. No claim of inspecting every screenshot is made.

Both responsive suites executed **360, 390, 430, 768, 1024, 1280, 1440** pixels. Covered academic choices and isolation, recommendations, completed/excluded choices, navigation/preferences, demo import/generation, required and optional failures, retry, static preview, Hebrew RTL, native keyboard selection, focus restoration, skip link, accessible names, long program labels, reduced motion and selected contrasts. Search success uses explicit transport fixtures.

Earlier attempts are not reported as passes: initial sandbox Git fetch could not reach the proxy (permitted network execution succeeded); first UI run reached the registry-failure assertion and exposed the missing global alert (fixed and entire review rerun); first independent run passed 65 API assertions but failed Chromium target discovery before browser checks, then left its Node process alive (terminated; fresh unchanged QA script run completed successfully). Raw first independent report is retained in `attempts/`. The final application-code change was the registry global alert; all inherited suites were rerun afterward. UI and independent final runs also use that code.

## Remaining boundaries

Academic JSON, core/planning rules and lib modules are unchanged. There are zero complete registration groups and no usable verified registration windows: real generation remains disabled. Demonstration generation is explicitly labelled and is not registration readiness. No courses, credits, prerequisites, groups or windows were invented. Structural validation does not establish official academic correctness or freshness.

Live college retrieval was not verified; search tests use declared fixtures. Firefox/Safari, physical touch, OS dropdown popup appearance, screen-reader speech, exhaustive WCAG compliance, production deployment and load/security testing remain unverified. Planning choices are in memory and reset on refresh. Independent QA must revalidate the final PR commit before any merge or release approval.
