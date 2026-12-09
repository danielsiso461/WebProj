# SW-BOT interface redesign

The implementation starts from the completed Agent 2 commit `f73f351c322d231ede052a478d7794150318fd92` on `feature/v2-academic-ai`. The redesign branch is `feature/v2-ui-ux-redesign`.

## Follow-up refinement

The previous redesign tip was `4b3f56c252a6ee94f84f8633d6e5aa520df7f1d6`. The branch fast-forwarded through Agent 2’s administration update `d218eb4bcf3bb24137b25a0d63f7be80b033efd6` to the combined baseline `429b82edc39ab4a79f78bcf7460c001af4206b0f`, which also preserves feedback when browser storage fails.

The shared Tailwind source defines the new color tokens for feature styles. The administration pages use the same blue controls, headings, and focus treatments as the student interface. The schedule retains distinct colors for events and a separate conflict treatment.

| Use | Color |
| --- | --- |
| Primary action and hover | `#2563EB`, `#1D4ED8` |
| Navigation and selected surfaces | `#EAF4FF`, `#DBEAFE` |
| Page and content surfaces | `#F4F8FC`, `#FFFFFF` |
| Text, headings, secondary text | `#1E3A5F`, `#1E40AF`, `#53677F` |
| Sky and turquoise accents | `#38BDF8`, `#14B8A6` |
| Dividers and control outlines | `#D3E4F4`, `#738CAB` |

The original [SW-BOT mark](../assets/sw-bot-logo.svg) combines an open book and a conversation bubble. Sign-in, registration, the navigation header, and the browser favicon all use the same local asset. The chat uses a taller independent transcript with the composer below it and space for course recommendations and feedback. At 1440 × 1000, the empty conversation panel grew from 297 px to 760 px tall, and the transcript grew from 845 px to 943 px wide. Sign-in retains the two-column layout on desktop and stacks into a single column on mobile.

The implementation commit `3dfe7eca82b1ec5002be60f062ad166c866d22e2` passed 54 repository tests and 19 Chromium workflow checks. The browser matrix covered 18 routes in Hebrew, Arabic, and English at six widths (324 combinations). The checks covered the expanded administration portal, managed Arabic content reaching student views and chat, actual CSV and PDF downloads, and the local chatbot fallback. Live Gemini was unconfigured in the test environment.

## Original visual system

The interface uses an evergreen navigation rail, a warm paper background, compact typography, and thin dividers. Sign-in has a small academic illustration. Inside the application, course rows, a weekly timetable, a conversation transcript, and a bulletin list each have a layout suited to the task. The desktop sidebar follows reading direction. Below 900px it becomes a keyboard-operable menu, with the language and account controls still in the header.

| Use | Color |
| --- | --- |
| Page and content surfaces | `#F5F6F2`, `#FFFFFF` |
| Body text and secondary text | `#21342F`, `#53645C` |
| Navigation and primary actions | `#173D34`, `#23614F` |
| Selected and supporting surfaces | `#E7EFE8`, `#F0E7D6` |
| Dividers and control outlines | `#D9E1DA`, `#7C9084` |
| Keyboard focus and error text | `#276699`, `#A13D30` |

The typography uses the system sans-serif stack for English, Noto Sans Hebrew for Hebrew, and Noto Sans Arabic for Arabic, with system and Arial fallbacks. The styles use locally available fonts. The weekly grid uses soft course colors with explicit type and conflict labels.

## Page changes

| Page | Design changes |
| --- | --- |
| Sign-in | Compact form, password visibility control, local validation text, and an accessible registration link. |
| Registration | Grouped personal, academic, and account fields with a single-column layout on small screens. |
| Home | Student greeting and academic context, timetable selection summary, recent announcements, and a concise list of shortcuts. |
| Course catalog | Visible, labeled filters and scannable rows with course codes, credit points, scope, and distinct timetable and grade actions. |
| Course details | Grouped facts, requirements, teaching information, and source links with separate treatment for historical and demonstration information. |
| Timetable | Weekly grid with separate lanes for intersecting sessions, group selection and pending states, a narrow-screen agenda, and a print layout for saving to PDF. |
| Grade calculator | Aligned course rows and grade inputs beside a weighted-average and credit summary. |
| Chat | Readable transcript and composer, compact course recommendations, separate AI options, and clearer answer-feedback and topic-rating controls. |
| Academic resources | Expandable FAQ lists, compact form descriptions, and a separate link to Braude’s official forms directory. |
| Profile | Personal and academic sections and a separate progress area for preferences and declared course results. |
| Announcements | A bulletin with dates, categories, provenance, and an administrator editor. |
| Administration | Readable session counts, labeled feedback distributions and topic counts, and direct access to exports and management. |

## Implementation boundaries

The app keeps its existing feature directories, hash routes, local Tailwind build, and localization service. Shared design tokens and controls live in `styles/tailwind.css` and `js/core/ui.js`. The four self-hosted stylesheets scope presentation to the affected features. Feature modules still own rendering and interaction, while the existing authorization, API, session storage, course data, recommendation logic, calculations, and export mechanisms keep their roles.

The repository contained Agent 2’s architecture handoff. The separately referenced Section H DOCX did not accompany the brief. The implementation stays within the documented feature boundaries.

The existing FAQ and announcement records include demonstration content, and many catalog records have incomplete lecturer, requirements, and live group information. The interface uses the fields supplied by those records. The chat retains the existing single continuing conversation and topic boundaries.

## Run locally

Use Node.js 24.5 or later from the Node 24 LTS line. Run the following commands from the WebProj checkout.

```sh
npm ci
npm run build:css
npm test
npm start
```

Open `http://127.0.0.1:4173/`. The checked-in stylesheet is already built, so `npm run build:css` is needed when changing its source or Tailwind classes. The repository README documents demonstration accounts and optional Gemini configuration.

## Verification

- `npm ci`, `npm run build:css`, JavaScript syntax checks, and all 37 tests from `npm test` passed on Node.js 24.22.3.
- Chromium exercised 198 combinations of route, language, and width across Hebrew, Arabic, and English at 1920, 1440, 1280, 1024, 768, and 390px. There was no document-width overflow, clipped controls, or uncaught JavaScript exception. Desktop and mobile captures were taken before and after the redesign.
- All 12 browser workflows passed. They covered protected routes, student and administrator sign-in, registration and sign-out, mobile keyboard navigation, profile editing, catalog filtering and course details, independent grade and timetable selections, weighted averages, group selection and conflicts, academic resources, chatbot recommendations and feedback, administrative statistics, and announcement creation and editing.
- Chromium produced a one-page timetable PDF with both checked meeting times and downloaded a CSV containing the feedback entered during testing.
- The browser deliberately exercised the unconfigured Gemini endpoint and verified the local fallback. Live Gemini was untested. The cloud proxy returned HTTP 403 for Braude’s public robots endpoint, and the catalog refresh kept the existing snapshot. Cached course data and the catalog tests passed.

## File inventory

### Modified

- `index.html`
- `js/AcademicResources/faq-item.js`
- `js/AcademicResources/faq-list.js`
- `js/AcademicResources/forms-list.js`
- `js/AcademicResources/resources-page.js`
- `js/Administration/admin-dashboard.js`
- `js/Administration/data-management.js`
- `js/Administration/usage-statistics.js`
- `js/Announcements/announcement-editor.js`
- `js/Announcements/announcement-item.js`
- `js/Announcements/announcement-list.js`
- `js/ChatBot/answer-feedback.js`
- `js/ChatBot/chat-bot.js`
- `js/ChatBot/chat-history.js`
- `js/ChatBot/conversation-feedback.js`
- `js/ChatBot/recommendation-cards.js`
- `js/Courses/course-details.js`
- `js/Courses/course-list.js`
- `js/Courses/course-search.js`
- `js/Grades/average-calculator.js`
- `js/Grades/grade-input.js`
- `js/Home/home-page.js`
- `js/Localization/academic-messages.js`
- `js/Localization/app-messages.js`
- `js/Localization/auth-messages.js`
- `js/Localization/chat-messages.js`
- `js/Localization/content-messages.js`
- `js/Localization/language-selector.js`
- `js/Schedule/course-group-selector.js`
- `js/Schedule/schedule-builder.js`
- `js/Schedule/schedule-pdf-export.js`
- `js/UserManagement/academic-progress.js`
- `js/UserManagement/login.js`
- `js/UserManagement/register.js`
- `js/UserManagement/user-profile.js`
- `js/app.js`
- `js/core/ui.js`
- `styles/swbot.css`
- `styles/tailwind.css`

### Added

- `docs/agent-3-ui-redesign.md`
- `styles/academic.css`
- `styles/chat.css`
- `styles/information.css`
- `styles/student.css`
