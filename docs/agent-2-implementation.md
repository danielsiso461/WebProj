# SW-BOT Agent 2 implementation report

- Repository `danielsiso461/WebProj`.
- Implementation baseline `origin/feature/v2-localization-authentication` at `f7a1116627b06e41a77fbf877c112cf7759c9f41`.
- Review branch `feature/v2-academic-ai`. The implementation extends Agent 1’s feature directories, localization, and session behavior. The V2 archive was left untouched.
- When work began, GitHub’s `main` pointed to `d8adc266a22ec8fe9c08841dbf0146050136ca12`. GitHub’s Agent 1 branch pointed to the baseline above. This implementation commits only to the review branch.

## Run in VS Code

Open the WebProj folder and select **Terminal → New Terminal**. Use Node.js 24.5 or later from the Node.js 24 LTS line.

```sh
npm ci
npm start
```

Open `http://127.0.0.1:4173/`. For a stylesheet rebuild, run `npm run build:css`. For tests, run `npm test`. The app and optional AI endpoint share one Node server. Tailwind is a build dependency and the app uses the generated stylesheet.

| Demo role | Username | Password |
| --- | --- | --- |
| Administrator | `admin` | `SWBotAdmin123!` |
| Student | `student` | `Student123!` |

The credentials and access controls are for demonstration. Temporary accounts, selections, progress, chat and feedback expire when the page reloads.

## Academic data and user workflows

| Program | Scope delivered | Official sources |
| --- | --- | --- |
| Software Engineering | 117 course codes, including 44 dated curriculum rows and 73 existing yearbook-derived elective entries | [Program](https://w3.braude.ac.il/department/software/bsc1-software/) · [Yearbook](https://w3.braude.ac.il/shnaton-26-27/bsc/software/) |
| Computer Science | 26 identified curriculum rows | [Program](https://w3.braude.ac.il/department/software/bsc3-software/) · [Yearbook](https://w3.braude.ac.il/shnaton-26-27/bsc/computer-science/) |
| Information Systems | 45 identified curriculum rows in Braude’s Information Systems Engineering program | [Program](https://w3.braude.ac.il/department/software/bsc-software2/) · [Yearbook](https://w3.braude.ac.il/shnaton-26-27/bsc/sys) |

Braude lists distinct program pages under its Software Engineering department. The cache covers the 2026–2027 edition. The dated source material was collected on November 5, 2026, and the 73 older elective entries have no individual retrieval timestamp. Shared codes keep separate curricula, credits and requirements by program and year. There are 128 unique codes across the three programs. Five Software Engineering courses also show 35 read-only historical sections from the public timetable. [Public timetable](https://info.braude.ac.il/yedion/fireflyweb.aspx?prgname=Enter_Search)

Unverified course descriptions, lecturer assignments, current offerings, current groups, some credits and hours, and formal prerequisite and corequisite interpretations are left unavailable. The app shows the original requirements text when available. It labels simulated groups and manual entries and keeps historical timetable observations outside the group selector. A fresh cloud retrieval was blocked for all three programs. The cache stayed usable and unchanged. See the [README](../README.md) for per-program refresh commands and validation behavior.

The grade calculator and timetable reference the same catalog but store independent per-student selections through the session cache. Grades use numeric entries from 0 to 100 with known positive credits; the estimate is a credit-weighted mean. The timetable requires explicit group selection or manual times and checks all meetings for overlaps. PDF export uses the active language. Agent 1 stored private work in memory, so reloading into this version starts a new temporary session. The existing public cache migration still discards old records without an authenticated owner.

Course recommendations use a verified program scope, semester, declared course results, known prerequisites and corequisites, planned courses, credit preferences and interests. Unknown requirements produce an uncertainty label. The cards include sources, a reason and explicit course details, grade and timetable actions. Grade calculator picks do not count as completed courses.

Answer feedback retains thumbs and comments. An explicit topic completion action offers an optional 1–5 rating and comment or a skip, then leaves the discussion available. The administrator’s statistics and CSV use only session records and show answer feedback, rating distributions, response modes, fallback counts and comments.

## Optional AI

The server-side Google Gemini Developer API adapter defaults to `gemini-4-hydrogen`, listed as available on the free tier by Google. Use a Google AI Studio project with billing disabled. Copy `.env.example` to `.env`, set `GEMINI_API_KEY` and optionally a verified free-tier `GEMINI_MODEL`, then restart. Model availability, regional terms and quotas can change. The server limits request size, records, rate, concurrency and output, and pauses after quota errors. [Google model reference](https://github.com/google-gemini/cookbook/blob/66a685fc048fa7a5eeb088def54ca59bd3146823/README.md) · [Pricing](https://ai.google.dev/gemini-api/docs/pricing)

The AI route receives only stable course identifiers and a limited academic intent from the shared APIClient. It constructs public catalog context on the server, with no free-form chat or identifying profile data in the provider payload. The adapter normalizes output and references, and the UI labels the optional Gemini explanation. The local recommendations and rule-based chatbot stay available on errors. Live Gemini was not tested because there was no key and the cloud proxy blocks the provider host. Tests used a mocked provider for Hebrew and Arabic responses.

## Architecture

The client retains vanilla JavaScript, hash routing, the `SWBOT` namespace, centralized dictionaries and Tailwind. Courses owns catalog views and deterministic recommendations. Grades and Schedule own separate rules and state transitions. ChatBot owns the conversation and turns recommendations into explicit actions through shared course interfaces. DataAccess owns course records, session state and AI calls. UserManagement continues to own authentication, profile and academic progress. Administration reads aggregates from the cache. The Node backend serves the static assets and handles only the optional provider boundary. No runtime packages or database were added.

## Validation

- The 14 Agent 1 baseline tests passed before changes. All 37 tests in the final suite passed. The suite covers unit and integration checks for authentication and isolation, localization, academic data and refresh guards, grade arithmetic, timetable independence and conflicts, recommendations, feedback and mocked Gemini.
- The 15-check Chromium smoke run verified protected routes, invalid credentials, Arabic registration and profile editing, Hebrew and Arabic RTL, English LTR, responsive sizing, catalog filters, separate course workflows, recommendations, Arabic and Hebrew no-key fallback, feedback and administrator statistics. It also produced a one-page Arabic PDF and a real CSV download.
- The stylesheet rebuild and JavaScript syntax checks passed.
- Live Gemini and a fresh download of Braude yearbook data could not be verified in this cloud environment. A live current academic timetable for any program remains unverified.

## File inventory

### Modified

- `README.md`
- `index.html`
- `js/Administration/reports-export.js`
- `js/Administration/usage-statistics.js`
- `js/ChatBot/answer-feedback.js`
- `js/ChatBot/chat-bot.js`
- `js/ChatBot/chat-history.js`
- `js/Courses/course-details.js`
- `js/Courses/course-list.js`
- `js/Courses/course-search.js`
- `js/DataAccess/apiClient.js`
- `js/DataAccess/catalog-data.js`
- `js/DataAccess/offlineCache.js`
- `js/Grades/average-calculator.js`
- `js/Grades/grade-input.js`
- `js/Home/home-page.js`
- `js/Localization/academic-messages.js`
- `js/Localization/app-messages.js`
- `js/Localization/chat-messages.js`
- `js/Localization/course-names.js`
- `js/Schedule/course-group-selector.js`
- `js/Schedule/schedule-builder.js`
- `js/UserManagement/auth-service.js`
- `js/UserManagement/user-profile.js`
- `package.json`
- `scripts/fetch-software-courses.mjs`
- `styles/swbot.css`
- `test/authentication.test.cjs`
- `test/localization.test.cjs`

### Added

- `.env.example`
- `backend/gemini.mjs`
- `backend/server.mjs`
- `docs/agent-2-implementation.md`
- `js/ChatBot/conversation-feedback.js`
- `js/ChatBot/recommendation-cards.js`
- `js/Courses/recommendations.js`
- `js/Localization/feedback-messages.js`
- `js/Localization/recommendation-messages.js`
- `js/UserManagement/academic-progress.js`
- `scripts/fetch-academic-courses.mjs`
- `test/academic-selection.test.cjs`
- `test/ai.test.mjs`
- `test/catalog.test.mjs`
- `test/feedback.test.cjs`
- `test/recommendations.test.cjs`

### Removed

None.
