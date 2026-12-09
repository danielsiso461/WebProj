# SW-BOT

SW-BOT is a bilingual academic planning assistant for students and administrators at Braude College of Engineering. It brings course discovery, study planning, progress, academic resources, and announcements into one interface. Its recommendations use the student's program, the public academic yearbook, and the student's stated goals and progress.

The interface supports Hebrew and Arabic with right-to-left layouts and English with a left-to-right layout. Switching the language keeps the current route and session. The responsive interface uses a shared blue design and the local SW-BOT logo.

## Start the application

1. Install **Node.js 24.5 or later in the 24 LTS line**, with npm. The submission was tested on Node.js 24.22.3.
2. Open a terminal in the project folder containing `package.json`. Run:

   ```sh
   npm ci
   npm start
   ```

3. Open `http://127.0.0.1:4173/` in a browser. Use the supplied server for the frontend, catalog refresh, and optional Gemini integration. The checked-in stylesheet and catalog are ready to use at startup.

### Demonstration accounts

| Role | Username | Password |
| --- | --- | --- |
| Administrator | `admin` | `SWBotAdmin123!` |
| Student | `student` | `Student123!` |

Both roles use the same sign-in form. To try student registration, create a distinct username with fictitious details and sign in without reloading. The administrator username is reserved.

## Student features

- **Courses and profile.** Browse the catalog by program, curriculum year, semester, and course type. Search by course code, localized name, or known lecturer, and view available requirements, credits, hours, and sources. The profile records progress, preferred credits, and interests separately from practice grades and timetable selections.
- **ChatBot and recommendations.** Ask follow-up questions about academic topics, courses, prerequisites, and credit limits. The chatbot uses the semester named in the current question, then the active topic's semester, then the profile or administrator-selected semester. It asks for clarification when needed. A credit limit carries into follow-up requests. Recommendation cards identify catalog sources and flag missing requirements or uncertain eligibility. The administrator can select a department and semester in ChatBot without a student profile.
- **Grades and timetable.** Add courses independently to each view. Grades shows a credit-weighted estimate and excludes entries without a grade or a valid credit value. Zero is a valid grade. Timetable checks overlapping meetings, supports manual entries, and opens a print view for PDF export.
- **Resources and feedback.** View published FAQs and academic form links. Department and publication status determine which announcements appear. Students can mark answers helpful or unhelpful, add an optional comment, and submit a one- to five-star topic rating.

## Administration

| View | Workflow |
| --- | --- |
| Overview | Review activity, feedback, publications, and catalog coverage. |
| Announcements | Draft, target, schedule, publish, edit, and remove announcements. |
| FAQ and Forms | Manage localized content and publication status. Forms store validated HTTPS links. The chatbot and Academic Resources use the same published FAQ collection. |
| Academic data | Inspect yearbooks, course records, verification status, and retrieval dates. Refresh one or all supported programs when configured. |
| Student feedback | Review submitted reactions, ratings, and comments. Filter by date, department, topic, and response source. |
| Analytics | Explore eight SVG charts covering activity over time, topics, ratings, reactions, reply sources, department activity, catalog coverage, and topics needing attention. Open exact values or download a populated chart as PNG. |
| Reports | Export eight UTF-8 CSV reports for activity, feedback, ratings, topics, department activity, announcements, FAQs, and catalog coverage. Print or save a graphical usage report as PDF. |

Analytics uses anonymous question counts and submitted feedback from this browser. Date and department filters apply to historical aggregates. Topic and response-source combinations apply to completed questions recorded with both fields. Feedback type filters ratings and reactions. The current catalog coverage is independent of the reporting period.

## Configure Gemini (optional)

The ChatBot works with the local catalog and academic rules by default. To enable Gemini:

1. Keep an existing `.env` file. For a new setup, create `.env` at the project root using `.env.example` as the template.
2. Set `GEMINI_API_KEY` to a Google AI Studio key. Set `GEMINI_MODEL` only to override the default, `gemini-4-hydrogen`.
3. Restart `npm start`. In ChatBot, enable Gemini assistance. The server needs outbound HTTPS access to `generativelanguage.googleapis.com`.

The key stays on the server. With consent, Gemini can interpret the current question and explain matching public catalog records using limited academic context. The local engine validates course references and applies eligibility and semester rules. If the provider is unavailable, the local response remains available. The administrator's diagnostics show the configured model, the last verified provider response in the server session, and a sanitized failure reason. Availability and quota depend on the Google project and region. [Google AI Studio](https://aistudio.google.com/app/apikey) · [Gemini troubleshooting](https://ai.google.dev/gemini-api/docs/troubleshooting)

## Academic data sources

The app includes a partial cache of Braude's public 2026–2027 yearbooks. A course code can have distinct records by program and year. The cached source material dates to November 5, 2026. The Software Engineering catalog also retains 73 electives whose individual retrieval dates were not recorded.

| Program | Official source | Cached program records |
| --- | --- | ---: |
| Software Engineering | [Public yearbook](https://w3.braude.ac.il/shnaton-26-27/bsc/software/) | 117 |
| Computer Science | [Public yearbook](https://w3.braude.ac.il/shnaton-26-27/bsc/computer-science/) | 26 |
| Information Systems | [Public yearbook](https://w3.braude.ac.il/shnaton-26-27/bsc/sys) | 45 |

The public timetable snapshot includes 35 read-only historical sections for five Software Engineering courses. These are visible for reference and excluded from group selection. Arabic and English course names are application translations. [Braude public timetable](https://info.braude.ac.il/yedion/fireflyweb.aspx?prgname=Enter_Search)

To enable refresh from **Administration → Academic data**, set `SWBOT_CATALOG_ADMIN_PASSWORD` in the ignored `.env` and restart. Use a separate randomly generated password with 24–128 letters, digits, underscores, or hyphens. Select a program, choose **Refresh course catalog**, and confirm the password. The server validates the origin, password, and new records before replacing the catalog. A failed request keeps the last valid cache. The optional `SWBOT_CATALOG_REFRESH_TOKEN` remains supported for existing local bearer-authenticated clients.

Developers can validate the public source from the project root. Use a program ID shown below or `all`. Add `--apply` to write validated data after inspecting the source.

```sh
node --use-env-proxy --use-system-ca scripts/fetch-academic-courses.mjs softwareEngineering
node --use-env-proxy --use-system-ca scripts/fetch-academic-courses.mjs computerScience
node --use-env-proxy --use-system-ca scripts/fetch-academic-courses.mjs informationSystems
```

## Technology and architecture

The frontend uses HTML, CSS, vanilla JavaScript, and native SVG charts. Tailwind CSS is a build dependency. The Node.js server serves frontend assets and handles Gemini and official catalog refresh requests. LocalStorage holds public management records, anonymous activity, and language preference. Account and academic session state stays in memory.

The approved feature-based architecture keeps views and rules in the feature that owns them. Shared modules handle events, controls, localization, data access, and session state. Feature-to-feature actions use existing interfaces, such as the Grades and Schedule actions on recommendation cards.

```text
SW-BOT/
├── assets/                   Local logo and favicon
├── backend/                  Node server, Gemini, and catalog refresh
├── js/
│   ├── AcademicResources/    FAQs and academic forms
│   ├── Administration/      Portal, dashboard, analytics, and export
│   ├── Announcements/        Bulletin and publishing workflows
│   ├── ChatBot/              Conversation, recommendation cards, and feedback
│   ├── Courses/              Catalog views, search, and recommendation rules
│   ├── DataAccess/           Catalog cache, API client, and repositories
│   ├── Grades/               Grade entry and weighted average
│   ├── Home/                 Academic overview
│   ├── Localization/         Messages, language selection, and translations
│   ├── Schedule/             Timetable, groups, and PDF print view
│   ├── UserManagement/       Login, registration, profile, and progress
│   ├── core/                 Shared events and UI controls
│   └── app.js                Application routing
├── scripts/                  Catalog importer and Gemini diagnostic
├── styles/                   Shared blue theme, feature CSS, and compiled CSS
├── test/                     Automated tests
├── .env.example              Optional local configuration template
├── .gitignore
├── index.html
├── package.json
├── package-lock.json
└── README.md
```

## Test and rebuild

```sh
npm test
npm run build:css
```

The automated suite covers localization, authentication, separate grade and timetable state, recommendations and context, catalog import and refresh, AI fallback, management records, feedback, and exports. Rebuild the checked-in stylesheet after changing Tailwind classes or `styles/tailwind.css`.

For a real provider check with your local setup, run `npm run test:gemini`. It reports the configured model, any HTTP status, and a sanitized result. Automated tests use controlled responses. The submission environment had no Gemini key and could not reach the live Braude source.

## Known limitations

- Authentication is for academic demonstration. The frontend contains public demonstration credentials. Shared deployment would require server-side authentication and authorization.
- Reloading clears temporary student accounts, grades, timetable selections, progress, and transcripts. Feedback, admin-managed content, and analytics are specific to the current browser profile and origin.
- The yearbook cache may lag current enrollment. Coverage, prerequisites, descriptions, instructor assignments, and availability can be incomplete. Demonstration and manual timetable groups carry their own labels. The weighted average is an estimate and institutional rules for repeats or exemptions may differ.
