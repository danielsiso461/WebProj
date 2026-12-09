# Administration portal and Agent 3 integration

The work is on `danielsiso461/WebProj`, branch `feature/v2-academic-ai`. Agent 3’s completed redesign at `4b3f56c252a6ee94f84f8633d6e5aa520df7f1d6` descends from the academic implementation at `f73f351c322d231ede052a478d7794150318fd92`. The working branch fast-forwarded to that redesign before the portal changes. The portal uses its evergreen navigation, shared surfaces and controls, typography, spacing, focus styling, and mobile layout.

## Management pages

| Page | Implemented workflow |
| --- | --- |
| Overview | Real conversation, question, feedback, rating, and content counts. Catalog coverage, retrieval date, and links to the management views. |
| Announcements | Add and edit Hebrew and Arabic content, category, audience, dates and priority. Search, filter, publish, unpublish, and confirm individual deletions. Active publications respect department and expiry in the bulletin and on Home. Missing translations are labeled. |
| FAQ management | Create and independently edit, publish, unpublish, search, filter, and delete bilingual entries. Each new entry appends to the existing collection. Resources and the ChatBot read the same published records. Author-provided answers retain their provenance. |
| Forms management | Store bilingual display text, category, department and a validated HTTPS link. Edit, publish, unpublish, or delete forms individually. Published forms appear in Resources. |
| Academic data | Review the official yearbook cache, credits, program scope, provenance, source links, and available fields. Filter, page through results, and refresh a program through the existing importer when the operator token and upstream access are available. |
| Student feedback | Filter answer reactions and numerical topic ratings by date, department, topic, reaction, rating and response mode. See optional submitted comments without full transcripts or account identifiers. |
| Analytics | Charts for daily questions, topics, topic ratings, answer reactions, department activity, response sources, and catalog coverage. Date and department filters apply to recorded activity. Catalog coverage uses the current yearbook cache. |
| Reports export | UTF-8 CSV for usage, feedback, ratings, topics, announcements, FAQ and catalog summaries. Usage reports can be printed to PDF with dates, filters, metrics and charts. |

## Data and permissions

Content is backed by separate initialized LocalStorage collections. Edits affect the targeted record. A saved empty collection stays empty after reload, and existing announcement edits migrate to the managed collection. The portal and student views share the same source of truth. Feedback and activity use real, anonymous records and aggregates. The demo administrator sees feedback comments. Private transcripts, identifiers, account details, and credentials stay outside the analytics store. Mocked AI responses do not count as live Gemini usage.

Storage is specific to the browser profile and origin. Content and feedback are not shared across browsers, computers, or ports. Signing in to a demo account does not restore a previous tab’s private transcript or temporary registration. Forms use externally hosted documents because the demo has no shared document storage.

Unified sign-in still directs administrators to the overview. The hash router checks every admin view and the browser-side management methods enforce the demo role. This is frontend demonstration authentication. The filesystem-changing refresh has its own loopback and same-origin checks and requires a separate server-configured operator token. The fixed API accepts only one of the three supported programs and runs the importer in-process. A failed retrieval keeps the previous snapshot.

## Architecture and operation

The repository keeps all 11 feature directories and uses Agent 3’s shared styles and layout. Administration defines the portal navigation, overview, analytics and reports. Announcements and AcademicResources own their editors and student rendering. DataAccess owns content, catalog and activity storage. UserManagement continues to own authentication. Localization uses the existing service for Hebrew, Arabic and English. The chatbot retains rule-based and deterministic academic fallback, the optional Gemini adapter, and both feedback mechanisms.

Use Node.js 24.5 or later from the Node.js 24 LTS line. Open the repository in VS Code and run:

```sh
npm ci
npm run build:css
npm test
npm start
```

Open `http://127.0.0.1:4173/`. Use `admin` / `SWBotAdmin123!` or `student` / `Student123!` for the demonstration. The README describes the optional local-only refresh token and Gemini configuration.

## Verification

- All 53 Node tests passed. The Tailwind rebuild, JavaScript syntax checks, and static asset reference checks passed.
- Chromium passed a 32-check portal run and 13 additional student regression checks. The browser exercised admin, student and signed-out route access, Arabic registration and direction, complete announcement management and audience checks, FAQ appending and individual edits, synchronized ChatBot answers, safe form linking, and persisted content after reload.
- The analytics run produced real positive and negative responses and ratings of 2 and 4. It verified the average of 3, filtered and empty charts, privacy of the stored activity, seven actual CSV downloads and the printable usage PDF. The measured mobile Arabic page fit a 390px viewport.
- Tested the refresh endpoint with a simulated successful snapshot and with a real request through the cloud proxy. The proxy blocked Braude and the catalog checksum stayed intact.
- Live Gemini was not exercised. Mocked provider tests and no-key browser fallback cover the available environment.

## Portal file inventory

### Modified

- `.env.example`
- `README.md`
- `backend/server.mjs`
- `index.html`
- `js/AcademicResources/faq-item.js`
- `js/AcademicResources/faq-list.js`
- `js/AcademicResources/forms-list.js`
- `js/AcademicResources/resources-page.js`
- `js/Administration/admin-dashboard.js`
- `js/Administration/data-management.js`
- `js/Administration/reports-export.js`
- `js/Administration/usage-statistics.js`
- `js/Announcements/announcement-editor.js`
- `js/Announcements/announcement-item.js`
- `js/Announcements/announcement-list.js`
- `js/ChatBot/chat-bot.js`
- `js/ChatBot/chat-history.js`
- `js/DataAccess/apiClient.js`
- `js/DataAccess/offlineCache.js`
- `js/Home/home-page.js`
- `js/UserManagement/auth-service.js`
- `js/app.js`
- `scripts/fetch-academic-courses.mjs`
- `styles/information.css`
- `styles/swbot.css`
- `styles/tailwind.css`
- `test/authentication.test.cjs`
- `test/feedback.test.cjs`
- `test/localization.test.cjs`

### Added

- `backend/catalog-refresh.mjs`
- `docs/admin-portal-implementation.md`
- `js/AcademicResources/resource-management.js`
- `js/Administration/admin-navigation.js`
- `js/Administration/feedback-management.js`
- `js/Announcements/announcement-management.js`
- `js/DataAccess/announcement-store.js`
- `js/DataAccess/anonymous-activity.js`
- `js/DataAccess/resource-store.js`
- `js/Localization/admin-activity-messages.js`
- `js/Localization/admin-portal-messages.js`
- `js/Localization/announcement-messages.js`
- `js/Localization/catalog-admin-messages.js`
- `js/Localization/report-messages.js`
- `js/Localization/resource-management-messages.js`
- `test/announcements.test.cjs`
- `test/catalog-refresh.test.mjs`
- `test/reports.test.cjs`
- `test/resource-management.test.cjs`

### Removed

None.
