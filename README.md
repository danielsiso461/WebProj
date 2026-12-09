# SW-BOT

SW-BOT is a static academic assistant for Braude College of Engineering. The application on `feature/v2-localization-authentication` is based on the uploaded V2 archive, imported unchanged in commit `02743e5ee142acbabbacc3010eef4ea2b5ed1c88`. The approved Section H architecture is the reference for the feature directories and shared services.

Baseline validation found that the Tailwind CDN was blocked in the Cloud environment, student and administrator sign-in accepted unverified input, the blocked admin route kept its hash, and students could open the announcement editor. The feature changes address these findings.

## Run locally

Serve this directory over HTTP with Python 3:

```sh
npm start
```

Open `http://127.0.0.1:4173/`. The equivalent command without npm is `python3 -m http.server 4173 --bind 127.0.0.1`. The browser loads the checked-in Tailwind stylesheet and needs no network access or runtime package installation.

Use Node.js 22 or later for tests and development. After changing Tailwind classes, rebuild the checked-in stylesheet:

```sh
npm ci
npm run build:css
npm test
```

## Demonstration accounts

| Role | Username | Password |
| --- | --- | --- |
| Administrator | `admin` | `SWBotAdmin123!` |
| Student | `student` | `Student123!` |

Use the same sign-in form for both accounts. To try registration, create a student account with a unique username and then sign in without refreshing. Usernames are compared after normalization. The administrator username is reserved. Academic year and semester options are demonstration selections, and registration does not fetch a department’s official study plan.

Credentials, authentication, and route guards are implemented entirely in JavaScript for this demo. Anyone with browser developer tools can inspect the hardcoded demo credentials and bypass frontend authorization. Use fictitious registration details. Production use requires server-side authentication and authorization.

Registration, active sessions, selected courses, grades, chat history, and feedback are stored in memory. Signing out removes access to the current account’s private state. Signing back into the same account before refreshing restores that state. Refreshing clears temporary registrations, sessions, and private data. The browser cache retains language and announcements. Legacy cached identities and private data had no reliable account binding, so the migration discards them and keeps the public cache fields. Student passwords never go into browser storage.

## Localization

Hebrew is the default. Hebrew and Arabic use right-to-left layout, and English uses left-to-right layout. The language selector is available on every screen and stores the preference in the browser. Language changes keep the current route, session, and live application state.

`js/Localization/translation-service.js` exposes `SWBOT.i18n.t(key, params)`, `lang()`, `setLang(language)`, `date(value)`, `number(value, options)`, `searchText(value)`, and `courseName(course, language?)`. Templates are resolved at render time. Add a key to the applicable file in `js/Localization/` as an array of Hebrew, Arabic, and English strings, in that order. Parameters use `{name}` syntax. Pass translated strings through the existing HTML escaping utility when inserting them into markup.

`course-names.js` maps stable catalog course codes to Arabic and English display names. Add a translation under the original code when introducing a course. The generated `catalog-data.js` stays the source for the Hebrew name and academic fields. The localized course names are application translations. V2 contains no course descriptions. The data-fetching script remains in `scripts/fetch-software-courses.mjs`.

Built-in FAQ entries, forms, and announcements are demo content with translated versions. Announcements authored or edited in the app are shown as written. Simulated schedule groups and meeting times must be checked against the college before use.

## Agent 2 handoff

Create Agent 2’s branch from the completed `feature/v2-localization-authentication` branch. The department identifiers are `softwareEngineering`, `computerScience`, and `informationSystems`. `SWBOT.user.Auth.currentUser()` exposes the signed-in profile without credentials. Student profiles contain `role`, `username`, `name`, `studentId`, `department`, `year`, and `semester`. `Auth.studyOptions(department)` is the shared source for the registration and profile selections.

`SWBOT.api.courses()`, `course(code)`, and `groups(code)` expose catalog and group data. The catalog and course selection still use the original V2 identifiers. Meeting objects carry a stable `typeId` for translation. `SWBOT.cache.get()` and `update(callback)` expose the active account’s `picks`, `grades`, and `chat`. Existing course selection is shared by the schedule and grade calculator in this branch. Chat history preserves the text originally entered by the user and the structured data needed to render generated replies in the selected language. History items are `{ role: 'user', text }`, `{ role: 'bot', text, feedback }` for externally generated text, or `{ role: 'bot', reply, feedback }` for localized rule-based replies. A structured `reply` contains a translation `key` and may include `params`, `courseCode`, `average`, or a `sample` flag.

Authentication and profile handling stay in `UserManagement`, localization in `Localization`, and cache and catalog access in `DataAccess`. The feature modules use those interfaces and retain their own calculations, rendering, and workflows. This keeps closely related operations together and limits the dependencies across feature directories.
