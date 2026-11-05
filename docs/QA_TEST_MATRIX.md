# Independent QA test matrix — 2026-11-05

Prepared before executing tests. Targets: PR1 dca6c8afc93a84d6fc42114bd8a9555594d75e3f, PR2 61bbe52a5290e22b43219f48f0fdfd60b925fccd, disposable combined build.

| Area | Cases | Evidence / oracle |
|---|---|---|
| Provenance | clean initial status; PR metadata; changed-file blobs | GitHub exact refs and blob hashes; no main/source mutation |
| Installation/startup | package metadata, npm install, syntax, Node startup, configured port | exit status, HTTP and browser responses |
| Existing regression | Node, Python, browser suites on each target | raw output, counts, exit codes |
| API | all static/API routes, HEAD, invalid methods, valid/all bundles, missing/unknown/traversal parameters, search malformed/type/size/origin/scope | status, JSON, schema and identity; search success uses declared fixture |
| Data | registry identities/years, duplicates, prerequisite/corequisite references, credits, sources, empty curricula | local structural audit; no claim of official fact verification |
| Browser A/B | native degree/program/year selection, planner, dependent reset, BSc/MSc isolation | actual Chromium interaction and rendered data |
| Browser C | unsupported data, registry/bundle/optional-resource failures, recovery | explicit injected transport failures and usable retry |
| Browser D | completed courses, preferences, selection retention, navigation, refresh, demo generation | rendered state and real demo fixture; no real registration claim |
| Browser E/UI | 360/390/430/768/1024/1280/1440, dropdown keyboard, focus, RTL/bidi, errors, overflow | screenshots, layout measurements, keyboard checks |
| Accessibility | labels, semantic names, focus, contrast, reduced motion, live errors | browser accessibility tree and selected contrast checks; partial WCAG 2.2 AA assessment |
| Integration | three-way merge from common base, conflicts, combined runtime and critical regressions | conflict artifacts and resolution log; production edits confined to disposable build |

Known risks from inspection: shared app.js/index.html changes; PR2 retains base absolute URLs and all-or-nothing initial loading; real schedule generation intentionally gated by missing verified timetable/windows. Refresh persistence is not promised by the README; assess and record actual behavior.
