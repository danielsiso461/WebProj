# SW-BOT

SW-BOT is a vanilla JavaScript academic assistant for Braude College of Engineering. The application on `feature/v2-localization-authentication` is based on the uploaded V2 archive, imported unchanged in commit `02743e5ee142acbabbacc3010eef4ea2b5ed1c88`. The approved Section H architecture is the reference for the feature directories and shared services.

Baseline validation found that the Tailwind CDN was blocked in the Cloud environment, student and administrator sign-in accepted unverified input, the blocked admin route kept its hash, and students could open the announcement editor. The feature changes address these findings.

## Run locally

Open the repository folder in VS Code and use **Terminal → New Terminal**. Install Node.js 24.5 or later from the Node.js 24 LTS line. The development and tests were run with Node.js 24.22.3.

```sh
npm ci
npm start
```

Open `http://127.0.0.1:4173/`. One Node process serves both the checked-in frontend and the optional AI endpoint. `npm ci` installs the Tailwind build tools. The server has no runtime package dependencies and needs no API key for local academic features. Always use the supplied server when a private `.env` file is present: it serves only the frontend assets.

After changing Tailwind classes, rebuild the checked-in stylesheet and run the test suite:

```sh
npm run build:css
npm test
```

## Optional Gemini setup

Keep an existing `.env` file at the repository root and restart `npm start` after pulling changes. The server and developer diagnostic read `GEMINI_API_KEY` and optionally `GEMINI_MODEL` from the same environment. Git ignores `.env` and the server serves only public assets. The default model is `gemini-4-hydrogen`. Google lists it on the free and paid tiers. Keep billing disabled for free-tier use and check model availability in your region. [Google model reference](https://github.com/google-gemini/cookbook/blob/66a685fc048fa7a5eeb088def54ca59bd3146823/README.md) · [API key setup](https://aistudio.google.com/docs/api-key) · [Pricing](https://aistudio.google.com/docs/pricing)

To verify the existing key and model from the project root, run:

```sh
npm run test:gemini
```

The command sends a small real Gemini request and reports the model, HTTP status when available, a sanitized diagnostic, and whether the provider returned text. It exits unsuccessfully when the probe fails or the key is unavailable. Use the reported cause to check the configured model, API access, quota, or network. [Gemini troubleshooting](https://aistudio.google.com/docs/troubleshooting)

The local ChatBot understands Hebrew and Arabic requests about semesters, prerequisites, required courses, and credit targets. It uses the semester named in the current message first, then the active topic’s semester, then the profile or manually selected semester. It asks for a semester when those sources are empty. A credit limit continues across semester follow-ups in the active topic. Recommendations are built from the relevant yearbook, student program, and local progress. Keep personal information out of your questions. Chat history stays in the temporary browser session.

Opt in from the ChatBot to let Gemini interpret the current question and explain matching catalog records. It receives the current question, limited academic context such as the previous semester or course codes, and public catalog data. The app removes known account identifiers and common contact or credential patterns. Full transcripts, account objects, and private progress records stay local. The server restricts Gemini to structured intents and validates referenced course codes. The local engine applies the final academic and eligibility checks. Google may use unpaid-tier submissions and responses to improve products, subject to its regional terms. [Gemini API terms](https://ai.google.dev/gemini-api/terms)

The Node server requires HTTPS access to `generativelanguage.googleapis.com` for AI. The route is for local use and accepts only loopback host names. The connection indicator distinguishes an unconfigured key, configuration awaiting a verified request, a recently successful provider request, and an unavailable provider. The status check itself stays on the local server. Both roles use the same endpoints. A signed-in administrator can select a department and semester in ChatBot and open Gemini diagnostics to see the configured model, the last verified connection in this server session, and a sanitized failure code. Intent and explanation requests share a limit of six outbound requests per minute and two in flight. Each call has a bounded output limit and a provider timeout. Explanations include at most six public course records. After a quota response it pauses provider calls for 60 seconds. The application never enables billing or switches providers automatically. If the key, backend, provider, or usable result is unavailable, the rules and cached catalog remain available. Free-tier quotas and regional availability can change.

The Node server accepts separate explanation and interpretation adapters through `createApplication({ provider, interpreter })`. The explanation adapter receives `{ language, intent, records }` and returns `{ answer, courseCodes }`. The interpretation adapter receives a redacted question, bounded academic context, and canonical candidate courses, and returns a structured academic intent. The Google API adapters are in `backend/gemini.mjs`.

## Demonstration accounts

| Role | Username | Password |
| --- | --- | --- |
| Administrator | `admin` | `SWBotAdmin123!` |
| Student | `student` | `Student123!` |

Use the same sign-in form for both accounts. To try registration, create a student account with a unique username and then sign in without refreshing. Usernames are compared after normalization. The administrator username is reserved. Academic year and semester options are demonstration selections, and registration does not fetch a department’s official study plan.

Credentials, authentication, and route guards are implemented entirely in JavaScript for this demo. Anyone with browser developer tools can inspect the hardcoded demo credentials and bypass frontend authorization. Use fictitious registration details. Production use requires server-side authentication and authorization.

Registration, active sessions, selected courses, grades, academic progress, and chat transcripts are stored in memory. Signing out removes access to an account’s private state. Signing back in before a reload restores it. Refreshing clears temporary registrations and private state. Legacy cached identities and private data had no reliable account binding, so the migration discards them and keeps the public cache fields. Student passwords never go into browser storage.

## Administration portal

Sign in with the demo administrator account to open the overview. The dedicated navigation opens eight views:

| Page | Tools |
| --- | --- |
| Overview | Actual activity and published-content counts, response and satisfaction charts, partial catalog coverage, and the last recorded yearbook retrieval. |
| Announcements | Add, edit, publish, unpublish, search, filter, and delete individual records. Target all departments or one department and set publication and expiry dates. Students see only active announcements for their department, including on Home. |
| FAQ management | Add, edit, publish, unpublish, filter, and delete individual entries. New records append to the existing list. Resources and the ChatBot read the published collection. |
| Forms management | Manage categories, departments, Hebrew and Arabic display text, safe HTTPS links, and publication. Form files are hosted separately. This app stores links and metadata. |
| Academic data | See current yearbook coverage, source and retrieval date per program. Filter records by program, semester, year, or verification status. Refresh one or all programs from the portal when configured. |
| Student feedback | Filter actual answer reactions and topic ratings by date, department, topic, rating, and response mode. |
| Analytics | View eight SVG charts with exact values, localized filters, and PNG downloads. |
| Reports export | Download eight UTF-8 CSV reports for usage, feedback, ratings, topics, department activity, announcements, FAQ, and catalog summaries. Print or save a branded graphical usage report as PDF. |

Hebrew and Arabic have dedicated announcement fields. When a translation is missing, the student view labels the original text. The built-in samples and administrator-authored content carry their own provenance. They do not become official yearbook data when published.

Management content, language, submitted feedback and anonymous activity totals are stored in LocalStorage for the current browser profile and origin. Reloading restores published content and activity, including a deliberately empty collection. Another browser, profile, hostname, or port has independent storage. Clearing site data removes these records. Private transcripts and account details remain temporary, while feedback comments are visible to the demo administrator. Use fictitious data and keep personal information out of comments.

### Analytics and exports

| Chart | Recorded data |
| --- | --- |
| Chat activity over time | Anonymous question and conversation-start counts by day and department. Longer ranges group counts by week starting Monday. |
| Popular academic topics | The academic topic assigned to each completed question. |
| Student rating distribution | Submitted topic ratings from one to five stars. The average uses these ratings. |
| Answer feedback | Submitted helpful and unhelpful reactions. The positive percentage uses the total submitted answer reactions. |
| Reply sources | Completed replies classified as successful Gemini, local academic, or rule-based. Recorded unanswered requests and unsuccessful AI attempts are separate signals and can overlap with reply sources. |
| Activity by department | Recorded questions and conversation starts for the user's program, with an unknown category when present. |
| Catalog coverage | The current yearbook cache and its per-record verification. The charts identify partial coverage, and exact values include registration availability when known. |
| Topics needing attention | Recorded unanswered requests, negative answer feedback, and one- or two-star topic ratings. Older unanswered counts without a recorded topic appear under Topic untracked. |

Use the seven-day or 30-day presets, all available activity, or a custom range. Department filters apply to activity and current catalog coverage. Topic and reply-source filters use completed questions recorded with both details. Older aggregates remain available by date and department. Feedback type applies to rating and reaction data. The portal retains anonymous counts and submitted feedback, so the charts use recurring topic counts and feedback signals for follow-up. Conversation text stays temporary.

Select **View exact values** for the underlying chart counts, or **Download PNG** to save an individual populated chart. In **Reports**, choose a CSV type and filters. For a graphical usage PDF, optionally use **Use Analytics filters**, then select **Print or save as PDF** and choose a PDF destination in the browser print dialog. The printed report includes the date, period, filters, summary values, and charts.

### Refresh from the portal

The latest validated catalog is available immediately after startup. To enable refresh from the browser, set `SWBOT_CATALOG_ADMIN_PASSWORD` in the existing ignored `.env` file and restart `npm start`. Use a separate, randomly generated password of 24–128 characters drawn from letters, digits, underscore, and hyphen. Keep the existing Gemini settings. The older `SWBOT_CATALOG_REFRESH_TOKEN` remains supported for local bearer-authenticated clients.

Sign in and open **Administration → Academic data**. Select a program or all supported programs, choose **Refresh course catalog**, and confirm using the catalog administrator password. The server checks the password, loopback connection, same origin, and selected program. It runs the existing importer against the official Braude site and checks the new catalog before replacing the saved data. When refreshing all programs, every program must pass validation before the catalog is replaced. After a successful update, the portal and student features use the updated snapshot. A failed retrieval or validation leaves the previous yearbook available. Browser refresh uses the local Node server and requires its outbound HTTPS access to `w3.braude.ac.il`.

## Localization

Hebrew is the default. Hebrew and Arabic use right-to-left layout, and English uses left-to-right layout. The language selector is available on every screen and stores the preference in the browser. Language changes keep the current route, session, and live application state.

`js/Localization/translation-service.js` exposes `SWBOT.i18n.t(key, params)`, `lang()`, `setLang(language)`, `date(value)`, `number(value, options)`, `searchText(value)`, and `courseName(course, language?)`. Templates are resolved at render time. Add a key to the applicable file in `js/Localization/` as an array of Hebrew, Arabic, and English strings, in that order. Parameters use `{name}` syntax. Pass translated strings through the existing HTML escaping utility when inserting them into markup.

`course-names.js` maps stable catalog course codes to Arabic and English display names. Add a translation under the original code when introducing a course. The generated `catalog-data.js` stays the source for the Hebrew name and academic fields. The localized course names are application translations. Descriptions are included only when verified. The three-program importer lives in `scripts/fetch-academic-courses.mjs`.

Built-in FAQ entries, forms, and announcements are demo content with translated versions. Announcements authored or edited in the app are shown as written. Simulated schedule groups and meeting times must be checked against the college before use.

## Academic catalog and refresh

The catalog is a checked-in cache of Braude’s public 2026–2027 yearbook. Each stable course code has one shared entry and distinct curriculum records for each program and year in which it appears. The existing program IDs are preserved. Braude lists these as separate program routes under its Software Engineering department.

| Program | Official yearbook | Cached program records |
| --- | --- | ---: |
| Software Engineering | [Yearbook](https://w3.braude.ac.il/shnaton-26-27/bsc/software/) | 117 |
| Computer Science | [Yearbook](https://w3.braude.ac.il/shnaton-26-27/bsc/computer-science/) | 26 |
| Information Systems | [Yearbook](https://w3.braude.ac.il/shnaton-26-27/bsc/sys) | 45 |

The cached official table evidence dates to November 5, 2026. The Software Engineering total includes 73 electives preserved from Agent 1’s yearbook-derived catalog; their individual retrieval dates were not recorded. Coverage is partial for each program. Course descriptions, lecturer assignments, live groups, and current offering status have gaps. Credits, recommended semesters, hours, requirements, and course type are shown when available. Unresolved parsed prerequisites and corequisites stay unknown even when the original yearbook gives free-text conditions. Arabic and English display names are application translations. Simulated study groups stay labeled as demonstrations, and manually entered meetings are labeled as manual.

Inspect a refresh by program. Add `--apply` only after reviewing the results and the official yearbook:

```sh
node --use-env-proxy --use-system-ca scripts/fetch-academic-courses.mjs softwareEngineering
node --use-env-proxy --use-system-ca scripts/fetch-academic-courses.mjs computerScience
node --use-env-proxy --use-system-ca scripts/fetch-academic-courses.mjs informationSystems
```

The script honors robots rules, checks the expected semester sections and table fields, and writes the updated cache atomically. A failed or incomplete retrieval keeps the last valid snapshot. Review the Git diff after applying a refresh and add localized names for new course codes. The yearbook shown by the app is the last cached snapshot, which may lag behind registration updates. To add another program, verify its official public yearbook and data structure, add its ID and scope in the catalog and shared authentication study options, and add localized UI names.

## Academic workflows and feedback

- **Courses** filters by program, curriculum year, semester, and type. Search recognizes official codes, localized course names, and known lecturer names. Course details expose the available fields and source.
- **Grades** uses its own course list and displays credits included in the estimate. Empty grades and invalid or unavailable credits are excluded. Zero and failed grades are valid. The estimate uses credit-weighted arithmetic. Institutional rules for repeats or exemptions can differ.
- **Timetable** uses a separate list. Adding a course leaves it pending until a group or manual meeting is selected. The weekly grid checks overlaps across all selected meetings and keeps adjacent slots compatible. Export opens the localized print view for saving as PDF. Both selections are per-account and temporary. Agent 1 stored selections and grades in memory, so there is no account-owned history to migrate across a page reload. The existing browser-cache migration discards unowned pre-Agent-1 private values.
- **Profile and recommendations** track passed, failed, and completed-without-result status separately from planning and grade practice. Set a curriculum year, desired credits, and interests in the profile. Chat can rank catalog courses by program, semester, missing requirements, declared results, and planned workload. It flags known missing requirements and unresolved eligibility. A suggested course has a source and explicit actions for opening details or adding it to either list. A place in the yearbook does not verify a current offering.
- **Feedback** preserves answer-level thumbs and optional comments. Finish a topic to skip or add one optional rating from 1 to 5 while continuing the conversation. Administration shows actual feedback collected in this browser profile and origin, with rating counts, averages, distributions, topics, response modes, and comments in CSV reports.

Feature modules continue to own their views and rules. `DataAccess` shares the catalog, session cache, and AI request. `UserManagement` exposes academic progress through the existing session. A recommendation view reads structured results and calls the existing Grades and Schedule interfaces when the user selects an action. Central localization supplies all application-generated labels.

## Agent 1 handoff reference

The Agent 2 branch was created from the completed `feature/v2-localization-authentication` branch. The department identifiers are `softwareEngineering`, `computerScience`, and `informationSystems`. `SWBOT.user.Auth.currentUser()` exposes the signed-in profile without credentials. Student profiles contain `role`, `username`, `name`, `studentId`, `department`, `year`, and `semester`. `Auth.studyOptions(department)` is the shared source for the registration and profile selections.

`SWBOT.api.courses()`, `course(code)`, and `groups(code)` expose catalog and group data. The catalog keeps original V2 course codes where they match the official yearbook. Meetings carry a stable `typeId` for translation. The Agent 1 baseline shared `picks` and `grades`. The current `SWBOT.cache.get()` and `update(callback)` expose the active account’s separate `gradeCourses`, `scheduleCourses`, and `chat`. Chat history preserves the text originally entered by the user and the structured data needed to render generated replies in the selected language. History items are `{ role: 'user', text }`, `{ role: 'bot', text, feedback }` for externally generated text, or `{ role: 'bot', reply, feedback }` for localized rule-based replies. A structured `reply` contains a translation `key` and may include `params`, `courseCode`, `average`, or a `sample` flag.

Authentication and profile handling stay in `UserManagement`, localization in `Localization`, and cache and catalog access in `DataAccess`. The feature modules use those interfaces and retain their own calculations, rendering, and workflows. This keeps closely related operations together and limits the dependencies across feature directories.
