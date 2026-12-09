# ChatBot recommendation regression

## Reproduction and cause

At `429b82e`, a student submitted `אשמח להמלצה על קורסים לסמסטר 2` through the chatbot on port 4173. The input reached ChatBot unchanged and the student's program had seven semester-2 catalog records. The intent gate used a narrow Hebrew expression that missed the noun `המלצה`. It returned before extracting the semester, so ChatBot rendered the generic command list. The earlier browser verification covered different wording and missed this regression.

## Correction

The Courses module now parses common Hebrew and Arabic academic wording, including explicit and relative semesters, ordinal semesters, credit targets, course prerequisites, and required courses. It validates the intended program and year against the official catalog cache and uses session progress when checking eligibility. If the student leaves out a needed detail, the chatbot asks for it and can interpret the next reply in context. The context contains structured academic fields, while private chat history and progress remain in the current browser session.

With consent and a configured key, Gemini can propose a structured intent when reading a question and relevant follow-up context. The app validates that intent and resolves it against the same program-specific local rules. Public course records can be used for a second, grounded explanation. The indicator distinguishes missing configuration, an untested configuration, a recently verified connection, and an unavailable provider. The ChatBot still returns the local response when an AI operation fails.

## Browser evidence

A fresh `npm ci` and `npm start` ran the app at `http://127.0.0.1:4173/` without a `.env` file or a Gemini key. After student login, the reported question displayed:

> הצעות מהשנתון 2026-2027 לסמסטר 2. יש לבדוק זכאות וזמינות מול המכללה.

The transcript included six Software Engineering cards, their official yearbook links, eligibility information, and the availability caveat. Examples were `61743` (מתמטיקה דיסקרטית 1, 3 credits) and `11060` (אנגלית מתקדמים ב׳, 2 credits). The same flow worked with Arabic wording. A question about a failed course without a name displayed a targeted clarification, then accepted the course name in the next turn.

Chromium submitted 19 chat turns through the actual interface in Hebrew and Arabic. Cases included written and numeric semesters, next semester, a credit cap, prerequisites, missing required courses, and contextual follow-ups. It verified that answer feedback and topic ratings were still available and that suggestions did not change the student's selections. The network log showed local status checks and no AI POSTs with Gemini unconfigured.

All 66 Node tests and 32 Administration Chromium regression checks passed.

The backend and browser state reported **unconfigured** in this run. Mocked provider tests exercised structured interpretation, connection evidence, fallback, and validation. Live Gemini was not verified with a real key.

## Modified files

- `README.md`
- `backend/gemini.mjs`
- `backend/server.mjs`
- `js/ChatBot/chat-bot.js`
- `js/ChatBot/chat-history.js`
- `js/Courses/recommendations.js`
- `js/DataAccess/apiClient.js`
- `js/Localization/chat-messages.js`
- `js/Localization/recommendation-messages.js`
- `test/ai.test.mjs`
- `test/recommendations.test.cjs`

## Added files

- `backend/academic-intent.mjs`
- `docs/chatbot-regression.md`
- `test/chat-conversation.test.cjs`
