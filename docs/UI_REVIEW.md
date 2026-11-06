# Academic planner UI review

This document records the original UI branch review. The final integrated
behavior and new test results are in [INTEGRATION_VALIDATION.md](INTEGRATION_VALIDATION.md).
In the integrated application, available selectors remain editable during a
program request to cancel it; Continue remains disabled. Initial unavailable
controls still use native disabled states. Historical test totals below refer
to the original UI branch.

This refinement continues `design/academic-planner-ui` after commit `dc0f521`.
The earlier work was reviewed against the original `main` implementation and in
Chromium before editing. The existing workflow, Hebrew copy, native controls,
responsive grids, skip link, and registration safety gate are retained.

## Findings and changes

- The earlier teal palette, decorative hero, and large title distracted from the
  academic selection form. A restrained indigo palette, smaller title, consistent
  spacing tokens, subtle surfaces, and clear numbered tool navigation now give
  the form priority. The three tools retain their original labels and behavior;
  their numbers do not imply a locked sequential wizard.
- Empty controls previously appeared enabled during initial loading. Controls
  now use native disabled states until options are available, and while loading
  a selected program. A visible status and form `aria-busy` communicate progress.
  The status is outside the busy form so its announcement is not deferred.
- Retrieval errors now appear beside the selection form. Valid selections are
  not marked invalid for server failures. Retry is available after failure;
  changing a selection clears the old request error. Startup failures leave
  unavailable controls disabled and show the existing global error above them.
- Degree selection/change previously hid the focused button, and completed-course
  rerenders discarded keyboard focus. Focus now moves to the revealed heading,
  or returns to the corresponding checkbox with its scroll position retained.
- Native dropdowns have 16px values, adequate arrow space, visible focus states,
  and clear disabled colors. Long selected program names are repeated beneath
  the control so the complete value remains readable on narrow screens.
- Course codes and the active curriculum year use bidi isolation. Degree
  abbreviations use directional isolates. Layout order remains Hebrew RTL;
  the free-text question input accepts either Hebrew or English direction.
- Bounded source, report, and meeting areas are named and keyboard focusable.
  Touch areas, focus clearance within scroll regions, error contrast, file input,
  and reduced-motion behavior received a second review.

`public/app.js` changes are limited to these presentation states, focus handling,
text isolation, and the long-name helper. Server routes, API contracts, academic
JSON, recommendation/scheduling algorithms, and knowledge matching are unchanged.
The electrical and dual-degree programs intentionally remain selectable for
information even without verified curriculum. Their coverage warnings and
unavailable generation state are preserved.

## Reproduce verification

From `/workspace/WebProj`, with Node.js 22+, Python 3, Chromium, and permitted
loopback access:

```sh
npm run check
npm test
npm run test:python
npm run test:browser
node scripts/ui-review.js
```

`CHROMIUM` can select the browser binary. `UI_REVIEW_OUTPUT` changes the screenshot
and JSON report directory; the default is the sibling
`artifacts/academic-planner-refinement/after` directory. `--baseline` captures the
current checkout without assertions for the new refinement-specific states; it
does not switch branches or restore an earlier revision.

The review exercises the real application and local academic datasets at 360,
390, 430, 768, 1024, 1280, and 1440 pixels. It checks stylesheet/module responses,
rendered layouts, labels, native keyboard selection, focus, readable long names,
and viewport overflow. Delayed/failed API requests and sourced chat use explicit
test transport fixtures, without changing production data or business logic.
The existing browser smoke test separately exercises imports, schedule generation,
course filtering, cross-degree isolation, and injection escaping.

## Observed results

Syntax checks, all 34 Node tests, all 4 Python tests, and the existing browser
smoke test passed. The final presentation review passed 35 layout checks across
all seven widths, accessible-name and checkbox-focus checks, and 9 contrast
checks. It recorded 40 screenshots and no uncaught JavaScript exceptions or
`console.error` calls. Tested text contrasts range from 5.87:1 to 13.84:1;
the control border and focus indicator measured 3.23:1 and 7.96:1 respectively.
These are selected component measurements, not a complete accessibility audit.

## Verification limits

Screenshots and keyboard interactions were reviewed in headless Chromium. Its
screenshots do not capture the OS/browser-owned native option popup layer.
Safari, Firefox, physical touch devices, and screen-reader speech have not been
manually verified. This is not a complete WCAG conformance audit. Noto Sans Hebrew
is used when installed, with Hebrew-capable system fallbacks; there is no external
font request or backend asset-route change. Live college-source availability is
outside this UI review; missing academic data remains accurately disclosed.
