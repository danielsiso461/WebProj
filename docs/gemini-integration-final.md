# Gemini and semester recommendation integration

The changes extend `feature/v2-academic-ai` from the approved integrated baseline `c9f830dfad4380dc813a5bb38bd87648a20ad353`.

## Reproduced defects and corrections

The clean baseline used semesters 2, 2, and 3 for the reported three turns with the demo student's semester-1 profile. With a failed semester-1 course recorded, the baseline admitted it as an earlier retake into the answer for explicitly requested semester 2. The old credit filter could also append uncertain or blocked courses after applying the cap, and the semester-3 answer could show 21 known credits under a 20-credit cap. Some new phrasings shed an active topic's term, and the Gemini interpretation path could substitute a conflicting semester when a local answer needed clarification.

The current question's explicit semester wins, then the active topic's term, then the profile or administrator-selected term. With no term it asks for clarification. Explicit semester lists only include matching semester records. All courses shown for a capped request have known credit values and fit the cap after known scheduled credits are counted. The active topic retains its cap for follow-ups. Gemini interpretations fill gaps and are resolved against the same scoped catalog and explicit constraints.

Administrator accounts previously reached ChatBot but the recommendation engine required a student profile. An administrator now selects department and semester in ChatBot, with allowance for an explicit term in the question. No student profile or academic progress is assigned to the account. The administration-only diagnostic panel shows the model, connection state, last verified request in this server session, sanitized error status, and local fallback state.

The old raw Gemini REST request submitted the lower-case thinking enum used in another API shape. The transport now uses `LOW` for `generateContent` and allows bounded headroom for thought and structured output tokens. The developer diagnostic distinguishes malformed configuration, upstream authorization and model errors, quota, timeouts, proxy failures, and unusable responses. The key remains server-side. [Official Google SDK enum](https://github.com/googleapis/js-genai/blob/c82a6af3426c68ea2edb0f49ebf53b31cf28b70f/src/types.ts#L416) · [Google free-tier model reference](https://github.com/google-gemini/cookbook/blob/66a685fc048fa7a5eeb088def54ca59bd3146823/README.md)

## Local diagnosis and cloud limitations

Keep the existing root `.env` and run the following from the checkout. No additional environment variables are required. The command uses `GEMINI_API_KEY` and `GEMINI_MODEL`, performs a small real request when configured, and outputs the selected model, HTTP status or null, sanitized failure details, and whether the provider returned usable text. Restart the server after changing configuration.

```sh
npm run test:gemini
```

This cloud instance reported `key-missing`, `httpStatus: null`, and `genuineResponse: false`. A separate request to the Generative Language API received proxy CONNECT HTTP 403 before reaching Google. The exact failure from the owner's local `.env` and a real Gemini success remain unverified. [API troubleshooting](https://aistudio.google.com/docs/troubleshooting)

## Verification

- 75 Node tests pass, including explicit semester priority, earlier retakes, strict credit caps, follow-ups, administrator scope, the REST request shape, and sanitized error handling.
- Chromium ran the requested three turns in Hebrew and Arabic for both roles. It verified semester 2, then semester 2 within 20 credits, then semester 3 within the retained cap, with source-linked courses.
- The same role and language matrix passed with an isolated mock Gemini transport that deliberately proposed semester 1. It also verified a question classified through the interpreter and a simulated HTTP 429 with local recommendations and administrator diagnostics.
- The dependency install, Tailwind build, and JavaScript syntax checks were run on the integrated files.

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
- `package.json`
- `styles/chat.css`
- `test/ai.test.mjs`
- `test/chat-conversation.test.cjs`
- `test/recommendations.test.cjs`

## Added files

- `backend/gemini-transport.mjs`
- `docs/gemini-integration-final.md`
- `scripts/gemini-diagnostic.mjs`
