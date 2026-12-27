import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApplication } from '../backend/server.mjs';
import { createGeminiInterpreter, createGeminiProvider } from '../backend/gemini.mjs';
import {
    DEFAULT_MODEL,
    describeProviderError,
    geminiSettings,
    requestGemini,
} from '../backend/gemini-transport.mjs';

const sourceUrl = 'https://w3.braude.ac.il/shnaton-26-27/bsc/software/';
const department = 'softwareEngineering';
const catalog = [
    {
        code: '61741',
        curricula: [
            {
                department,
                name: 'מבוא למדעי המחשב',
                credits: 4,
                semester: 1,
                academicYear: '2026-2027',
                prerequisites: null,
                corequisites: null,
                verificationStatus: 'cached-official',
                retrievedAt: '2026-11-05',
                sourceUrl,
            },
        ],
    },
];
const request = { language: 'he', intent: 'overview', department, courseCodes: ['61741'] };

async function start(t, options) {
    const app = await createApplication({ catalog, ...options });
    await new Promise((resolve, reject) => {
        app.once('error', reject);
        app.listen(0, '127.0.0.1', resolve);
    });
    t.after(() => new Promise((resolve) => app.close(resolve)));
    const base = 'http://127.0.0.1:' + app.address().port;
    return {
        get: (path) => fetch(base + path),
        post: (body = request, headers = {}, path = '/api/ai') =>
            fetch(base + path, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...headers },
                body: JSON.stringify(body),
            }),
    };
}

function generated(value) {
    return Response.json({
        candidates: [
            {
                finishReason: 'STOP',
                content: { parts: [{ text: JSON.stringify(value) }] },
            },
        ],
    });
}

function gemini(text, code = '61741') {
    return generated({ answer: text, courseCodes: [code] });
}

test('isolates the AI handler from static assets, and the disabled endpoint leaves local mode available', async (t) => {
    const { get, post } = await start(t);
    assert.equal((await get('/')).status, 404);
    for (const path of [
        '/.env',
        '/.env.example',
        '/backend/gemini.mjs',
        '/package.json',
        '/js/%2e%2e/.env',
        '/api/ai',
    ]) {
        assert.ok([404, 405].includes((await get(path)).status), path);
    }
    const disabled = await post();
    assert.equal(disabled.status, 503);
    assert.deepEqual(await disabled.json(), { error: 'disabled' });
});

test('passes only canonical public fields to Gemini and returns Hebrew and Arabic answers with official citations', async (t) => {
    const answers = ['קורס מבוא בן ארבע נקודות זכות.', 'مساق تمهيدي بأربع ساعات معتمدة.'];
    const captured = [];
    const provider = createGeminiProvider({
        key: 'test-placeholder',
        model: 'gemini-test-model',
        fetchImpl: async (url, options) => {
            assert.match(url, /\/gemini-test-model:generateContent$/);
            assert.equal(options.headers['x-goog-api-key'], 'test-placeholder');
            assert.equal(options.redirect, 'error');
            assert.equal(options.signal.aborted, false);
            const body = JSON.parse(options.body);
            const input = JSON.parse(body.contents[0].parts[0].text);
            assert.deepEqual(input.records, [
                {
                    code: '61741',
                    name: 'מבוא למדעי המחשב',
                    credits: 4,
                    semester: 1,
                    academicYear: '2026-2027',
                    prerequisites: null,
                    corequisites: null,
                    sourceUrl,
                    retrievedAt: '2026-11-05',
                },
            ]);
            assert.equal(body.generationConfig.maxOutputTokens, 1024);
            captured.push(body.systemInstruction.parts[0].text);
            return gemini(answers[captured.length - 1]);
        },
    });
    const { post } = await start(t, { provider });
    for (const [index, language] of ['he', 'ar'].entries()) {
        const response = await post({ ...request, language });
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
            answer: answers[index],
            sources: [{ code: '61741', sourceUrl }],
        });
    }
    assert.match(captured[0], /Hebrew/);
    assert.match(captured[1], /Arabic/);
});

test('rejects arbitrary private fields, unsupported language, oversized body, cross-site requests, and ungrounded codes', async (t) => {
    let contacted = false;
    const { post } = await start(t, {
        provider: async () => {
            contacted = true;
        },
    });
    for (const input of [
        { ...request, question: 'private' },
        { ...request, studentId: 'private' },
        { ...request, language: 'fr' },
        { ...request, intent: 'arbitrary' },
        { ...request, courseCodes: ['bad-code'] },
    ]) {
        assert.equal((await post(input)).status, 400);
    }
    assert.equal((await post({ ...request, language: 'a'.repeat(3000) })).status, 413);
    assert.equal((await post(request, { Origin: 'https://example.org' })).status, 403);
    assert.equal((await post(request, { 'Content-Type': 'text/plain' })).status, 415);
    assert.equal((await post({ ...request, courseCodes: ['999999'] })).status, 422);
    assert.equal((await post({ ...request, department: 'computerScience' })).status, 422);
    assert.equal(contacted, false);
});

test('quota pauses outbound calls and allows a later deliberate retry', async (t) => {
    let calls = 0;
    let time = 100;
    const provider = createGeminiProvider({
        key: 'test-placeholder',
        fetchImpl: async () => {
            calls += 1;
            return calls === 1 ? new Response('', { status: 429 }) : gemini('Catalog record.');
        },
    });
    const { post } = await start(t, { provider, now: () => time });
    const throttled = await post();
    assert.equal(throttled.status, 429);
    assert.equal(throttled.headers.get('retry-after'), '60');
    assert.equal((await post()).status, 429);
    assert.equal(calls, 1);
    time += 60_000;
    assert.equal((await post()).status, 200);
    assert.equal(calls, 2);
});

test('times out, handles network and invalid responses, and rejects invented codes without a fallback provider', async (t) => {
    t.plan(4);
    const scenarios = [
        [
            504,
            async (_, { signal }) => {
                await new Promise((resolve) => setTimeout(resolve, 20));
                throw signal.reason;
            },
        ],
        [
            502,
            async () => {
                throw new TypeError('Network failure');
            },
        ],
        [502, async () => Response.json({ unexpected: true })],
        [502, async () => gemini('Unknown course 999999', '999999')],
    ];
    for (const [status, fetchImpl] of scenarios) {
        const provider = createGeminiProvider({ key: 'test-placeholder', fetchImpl, timeoutMs: 5 });
        const { post } = await start(t, { provider });
        t.assert.equal((await post()).status, status);
    }
});

test('limits concurrent and per-minute provider calls across browser sessions', async (t) => {
    let time = 10_000;
    const queued = [];
    const { post } = await start(t, {
        now: () => time,
        provider: () =>
            new Promise((resolve) =>
                queued.push(() => resolve({ answer: 'Catalog context.', courseCodes: ['61741'] })),
            ),
    });
    const waitForCalls = async (count) => {
        const expires = Date.now() + 2000;
        while (queued.length < count && Date.now() < expires)
            await new Promise((resolve) => setTimeout(resolve, 5));
        assert.equal(queued.length, count);
    };
    const first = post();
    const second = post();
    await waitForCalls(2);
    assert.equal((await post()).status, 429);
    queued[0]();
    queued[1]();
    assert.equal((await first).status, 200);
    assert.equal((await second).status, 200);
    for (let count = 3; count <= 6; count += 1) {
        const call = post();
        await waitForCalls(count);
        queued[count - 1]();
        assert.equal((await call).status, 200);
    }
    assert.equal((await post()).status, 429);
    time += 60_000;
    const nextMinute = post();
    await waitForCalls(7);
    queued[6]();
    assert.equal((await nextMinute).status, 200);
});

const intentPath = '/api/ai/intent';
const statusPath = '/api/ai/status';
const intentRequest = {
    language: 'he',
    department,
    question: 'אשמח להמלצה על קורסים לסמסטר 2',
    consent: true,
};

test('intent and connection status work without a key and status never probes the provider', async (t) => {
    const disabled = await start(t);
    assert.deepEqual(await (await disabled.get(statusPath)).json(), {
        state: 'unconfigured',
        provider: 'gemini',
        model: DEFAULT_MODEL,
        lastError: null,
        lastSuccess: null,
        fallback: true,
    });
    assert.deepEqual(await (await disabled.post(intentRequest, {}, intentPath)).json(), {
        error: 'disabled',
    });
    let contacted = false;
    const configured = await start(t, {
        interpreter: async () => {
            contacted = true;
            return { intent: 'recommendations' };
        },
        responseProvider: 'mock',
    });
    assert.equal((await (await configured.get(statusPath)).json()).state, 'untested');
    assert.equal(contacted, false);
    const response = await configured.post(intentRequest, {}, intentPath);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
        interpretation: { intent: 'recommendations' },
        provider: 'mock',
    });
    assert.equal(contacted, true);
    assert.equal((await (await configured.get(statusPath)).json()).state, 'untested');
});

test('interprets Hebrew and Arabic using a redacted current request, structured context and official catalog names', async (t) => {
    const inputs = [];
    const interpreter = createGeminiInterpreter({
        key: 'test-placeholder',
        fetchImpl: async (url, options) => {
            assert.match(url, /:generateContent$/);
            assert.equal(options.headers['x-goog-api-key'], 'test-placeholder');
            const body = JSON.parse(options.body);
            assert.equal(body.generationConfig.responseMimeType, 'application/json');
            assert.equal(body.generationConfig.responseSchema.properties.courseCodes.maxItems, '6');
            const text = body.contents[0].parts[0].text;
            assert.doesNotMatch(
                text,
                /alice|example\.org|987654321|private-credential|0521234567/iu,
            );
            inputs.push(JSON.parse(text));
            return generated(
                inputs.length === 1
                    ? { intent: 'recommendations', semester: '2', credits: 20 }
                    : { intent: 'prerequisites', courseCodes: ['61741'] },
            );
        },
    });
    const { post } = await start(t, {
        interpreter,
        courseNames: { 61741: { ar: 'مقدمة في علوم الحاسوب' } },
    });
    const first = await post(
        {
            ...intentRequest,
            question:
                intentRequest.question +
                '. alice@example.org; 987654321; 0521234567; password: private-credential.',
        },
        {},
        intentPath,
    );
    assert.equal(first.status, 200);
    assert.deepEqual(await first.json(), {
        interpretation: { intent: 'recommendations', semester: 2, credits: 20 },
    });
    assert.match(inputs[0].question, /אשמח להמלצה על קורסים לסמסטר 2/u);
    assert.deepEqual(inputs[0].courses, [{ code: '61741', name: 'מבוא למדעי המחשב' }]);

    const second = await post(
        {
            ...intentRequest,
            language: 'ar',
            question: 'وماذا عن متطلبات المساق ٦١٧٤١؟',
            context: { intent: 'recommendations', semester: 2, credits: 20, awaiting: 'course' },
        },
        {},
        intentPath,
    );
    assert.equal(second.status, 200);
    assert.deepEqual(await second.json(), {
        interpretation: { intent: 'prerequisites', courseCodes: ['61741'] },
    });
    assert.deepEqual(inputs[1].context, {
        intent: 'recommendations',
        semester: 2,
        credits: 20,
        awaiting: 'course',
    });
    assert.match(inputs[1].question, /61741/u);
    assert.deepEqual(inputs[1].courses, [
        { code: '61741', name: 'מבוא למדעי המחשב', translation: 'مقدمة في علوم الحاسوب' },
    ]);
});

test('rejects unconsented input, identity fields, transcripts and ungrounded structured interpretation', async (t) => {
    const replies = [
        { intent: 'recommendations', courseCodes: ['99999'] },
        { intent: 'recommendations', scenario: { result: 'failed', courseCode: '99999' } },
        { intent: 'recommendations', semester: 14 },
        { intent: 'overview', answer: 'Unverified claim' },
    ];
    let calls = 0;
    const { post } = await start(t, { interpreter: async () => replies[calls++] });
    for (const invalid of [
        { ...intentRequest, consent: false },
        { ...intentRequest, studentId: '61741' },
        { ...intentRequest, history: ['private previous message'] },
        { ...intentRequest, question: 'x'.repeat(481) },
        { ...intentRequest, context: { intent: 'overview', transcript: 'private prior message' } },
        { ...intentRequest, context: { intent: 'overview', awaiting: 'address' } },
        { ...intentRequest, context: { intent: 'overview', courseCodes: ['99999'] } },
    ])
        assert.equal((await post(invalid, {}, intentPath)).status, 400);
    assert.equal(
        (await post(intentRequest, { Origin: 'https://example.org' }, intentPath)).status,
        403,
    );
    assert.equal(calls, 0);
    for (const invalid of replies) {
        const result = await post(intentRequest, {}, intentPath);
        assert.equal(result.status, 502);
        assert.deepEqual(await result.json(), { error: 'unavailable' }, JSON.stringify(invalid));
    }
});

test('mocked upstream exercises Gemini availability transitions and shares cooldown with explanations', async (t) => {
    let time = 1000;
    let intentCalls = 0;
    let explanationCalls = 0;
    const interpreter = createGeminiInterpreter({
        key: 'test-placeholder',
        fetchImpl: async () => {
            intentCalls += 1;
            return intentCalls === 1
                ? new Response('', { status: 429 })
                : generated({ intent: 'recommendations' });
        },
    });
    const { get, post } = await start(t, {
        interpreter,
        responseProvider: 'gemini',
        now: () => time,
        provider: async () => {
            explanationCalls += 1;
            return { answer: 'Catalog context.', courseCodes: ['61741'] };
        },
    });
    const status = async () => await (await get(statusPath)).json();
    assert.equal((await status()).state, 'untested');
    assert.equal((await post(intentRequest, {}, intentPath)).status, 429);
    assert.deepEqual(await status(), {
        state: 'unavailable',
        provider: 'gemini',
        model: DEFAULT_MODEL,
        lastSuccess: null,
        lastError: { code: 'quota', httpStatus: 429 },
        fallback: true,
    });
    assert.equal((await post()).status, 429);
    assert.equal(explanationCalls, 0);
    time += 60_000;
    const result = await post(intentRequest, {}, intentPath);
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), {
        interpretation: { intent: 'recommendations' },
        provider: 'gemini',
    });
    const lastSuccess = new Date(time).toISOString();
    assert.deepEqual(await status(), {
        state: 'connected',
        provider: 'gemini',
        model: DEFAULT_MODEL,
        lastSuccess,
        lastError: null,
        fallback: false,
    });
    time += 5 * 60_000;
    assert.deepEqual(await status(), {
        state: 'untested',
        provider: 'gemini',
        model: DEFAULT_MODEL,
        lastSuccess,
        lastError: null,
        fallback: true,
    });
});

test('uses the GenerateContent thinking enum and accepts split or fenced JSON without thought text', async (t) => {
    const fence = '```';
    const interpreter = createGeminiInterpreter({
        key: 'test-placeholder',
        fetchImpl: async (_, options) => {
            const config = JSON.parse(options.body).generationConfig;
            assert.deepEqual(config.thinkingConfig, { thinkingLevel: 'LOW' });
            assert.equal(config.maxOutputTokens, 1024);
            return Response.json({
                candidates: [
                    {
                        finishReason: 'STOP',
                        content: {
                            role: 'model',
                            parts: [
                                {
                                    thought: true,
                                    text: 'Internal reasoning should never be parsed.',
                                },
                                { text: fence + 'json\n{"intent":' },
                                { text: '"recommendations","semester":"2"}\n' + fence },
                            ],
                        },
                    },
                ],
            });
        },
    });
    const { post } = await start(t, { interpreter });
    const response = await post(intentRequest, {}, intentPath);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
        interpretation: { intent: 'recommendations', semester: 2 },
    });
});

test('diagnostic transport distinguishes provider HTTP errors, proxy refusal and invalid output safely', async () => {
    const diagnosticSecret = 'test-secret-used-only-by-fixtures';
    const cases = [
        [
            'key-invalid',
            400,
            null,
            async () =>
                Response.json(
                    {
                        error: {
                            status: 'INVALID_ARGUMENT',
                            message: diagnosticSecret,
                            details: [
                                {
                                    '@type': 'type.googleapis.com/google.rpc.ErrorInfo',
                                    reason: 'API_KEY_INVALID',
                                },
                            ],
                        },
                    },
                    { status: 400 },
                ),
        ],
        ['model-not-found', 404, null, async () => new Response(diagnosticSecret, { status: 404 })],
        [
            'output-truncated',
            200,
            null,
            async () =>
                Response.json({
                    candidates: [
                        {
                            finishReason: 'MAX_TOKENS',
                            content: { parts: [{ text: diagnosticSecret }] },
                        },
                    ],
                }),
        ],
        [
            'output-blocked',
            200,
            null,
            async () =>
                Response.json({
                    promptFeedback: { blockReason: 'SAFETY' },
                    candidates: [],
                }),
        ],
        [
            'proxy-denied',
            null,
            403,
            async () => {
                const proxy = Object.assign(
                    new Error('Proxy tunnel response (403) instead of 200; ' + diagnosticSecret),
                    {
                        name: 'AbortError',
                        code: 'UND_ERR_ABORTED',
                    },
                );
                throw new TypeError('fetch failed', {
                    cause: new Error('proxy', { cause: proxy }),
                });
            },
        ],
    ];
    for (const [code, httpStatus, proxyStatus, fetchImpl] of cases) {
        await assert.rejects(
            () => requestGemini({ key: diagnosticSecret, fetchImpl }, { contents: [] }),
            (failure) => {
                const issue = describeProviderError(failure);
                assert.equal(issue.code, code);
                assert.equal(issue.httpStatus, httpStatus);
                assert.equal(issue.proxyStatus ?? null, proxyStatus);
                assert.doesNotMatch(JSON.stringify(issue), /test-secret-used-only-by-fixtures/);
                return true;
            },
        );
    }

    let outbound = false;
    await assert.rejects(
        () =>
            requestGemini(
                {
                    key: '',
                    fetchImpl: async () => {
                        outbound = true;
                    },
                },
                { contents: [] },
            ),
        { code: 'key-missing' },
    );
    assert.equal(outbound, false);
});

test('invalid dotenv model isolates AI routes and status never exposes configuration input', async (t) => {
    const env = {
        GEMINI_API_KEY: 'test-key-not-a-secret',
        GEMINI_MODEL: 'private;not-an-identifier',
    };
    const { model, error } = geminiSettings(env);
    assert.equal(model, null);
    assert.equal(error.code, 'invalid-model');
    const { get } = await start(t, {
        providerModel: model,
        configurationError: error,
        responseProvider: 'gemini',
    });
    assert.equal((await get('/')).status, 404);
    const response = await get(statusPath);
    const status = await response.text();
    assert.doesNotMatch(status, /private;not-an-identifier|test-key-not-a-secret/u);
    assert.deepEqual(JSON.parse(status), {
        state: 'unavailable',
        provider: 'gemini',
        model: null,
        lastSuccess: null,
        lastError: { code: 'invalid-model', httpStatus: null },
        fallback: true,
    });
    assert.equal(
        geminiSettings({ ...env, GEMINI_MODEL: 'models/' + DEFAULT_MODEL }).model,
        DEFAULT_MODEL,
    );
});
