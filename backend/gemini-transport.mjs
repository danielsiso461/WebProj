export const DEFAULT_MODEL = 'gemini-4-hydrogen';
const MODEL_ID = /^gemini-[a-z0-9.-]{1,70}$/;

const messages = {
    'key-missing': 'Set GEMINI_API_KEY in the project .env file or the process environment.',
    'invalid-model': 'Set GEMINI_MODEL to a supported Gemini Developer API model identifier.',
    'key-invalid':
        'Verify that the API key is active and belongs to the intended Google AI Studio project.',
    'key-restricted':
        'Check the Google API key restrictions and access to the Gemini Developer API.',
    'access-denied':
        'Check project permissions, API availability and regional access in Google AI Studio.',
    'model-not-found':
        'Verify that the model supports generateContent and is available to this project.',
    'request-invalid':
        'Check the request configuration and model capabilities in the Gemini API documentation.',
    'request-precondition':
        'Check the configured model, supported region and free-tier availability for the project.',
    quota: 'The Gemini project hit a request or token limit. Check its quota; there is no automatic retry.',
    'provider-error':
        'Gemini returned a server error. Try another request after the service recovers.',
    'provider-timeout':
        'Gemini returned an HTTP timeout. Try another request when the service responds.',
    'proxy-denied':
        'The proxy rejected the connection before it reached Gemini. Check network access to generativelanguage.googleapis.com.',
    dns: 'The Gemini API host could not be resolved by the current network.',
    tls: 'The network could not verify the Gemini API TLS connection. Check the trusted CA and proxy configuration.',
    timeout: 'The request did not complete within the configured timeout.',
    network: 'The API could not be reached through the current network and proxy settings.',
    'output-truncated': 'Gemini reached the output token limit before completing its response.',
    'output-blocked': 'Gemini blocked the response or returned no permitted answer.',
    'invalid-response':
        'Gemini did not return a complete response in the format the application requires.',
    unavailable: 'Gemini returned an unsuccessful response.',
};

export class ProviderError extends Error {
    constructor(code, { httpStatus = null, proxyStatus = null } = {}) {
        super(messages[code] ?? messages.unavailable);
        this.code = code;
        this.httpStatus = httpStatus;
        this.proxyStatus = proxyStatus;
    }
}

function safeStatus(status) {
    return Number.isInteger(status) && status >= 100 && status <= 599 ? status : null;
}

export function describeProviderError(error) {
    const code = Object.hasOwn(messages, error?.code) ? error.code : 'unavailable';
    const proxyStatus = safeStatus(error?.proxyStatus);
    return {
        code,
        httpStatus: safeStatus(error?.httpStatus),
        ...(proxyStatus && { proxyStatus }),
        message: messages[code],
    };
}

export function geminiSettings(env = process.env) {
    const key = env.GEMINI_API_KEY?.trim() || '';
    const requestedModel = (env.GEMINI_MODEL?.trim() || DEFAULT_MODEL).replace(/^models\//, '');
    const model = MODEL_ID.test(requestedModel) ? requestedModel : null;
    const error = !key
        ? new ProviderError('key-missing')
        : !model
          ? new ProviderError('invalid-model')
          : null;
    return { key, model, error };
}

function transportError(error) {
    const causes = [];
    for (let cause = error; cause && causes.length < 6; cause = cause.cause) causes.push(cause);
    for (const cause of causes) {
        const message = typeof cause.message === 'string' ? cause.message : '';
        if (
            cause.code === 'UND_ERR_ABORTED' &&
            /proxy/i.test(message) &&
            /tunnel|connect/i.test(message)
        ) {
            const code = Number(message.match(/\b(?:4\d\d|5\d\d)\b/)?.[0]);
            return new ProviderError('proxy-denied', { proxyStatus: safeStatus(code) });
        }
    }
    if (
        causes.some(
            ({ name, code }) =>
                name === 'TimeoutError' ||
                name === 'AbortError' ||
                code === 'UND_ERR_CONNECT_TIMEOUT',
        )
    ) {
        return new ProviderError('timeout');
    }
    if (causes.some(({ code }) => code === 'ENOTFOUND' || code === 'EAI_AGAIN'))
        return new ProviderError('dns');
    if (
        causes.some(
            ({ code }) =>
                typeof code === 'string' &&
                /^(?:ERR_TLS_|ERR_SSL_|UNABLE_TO_VERIFY_|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN|CERT_)/.test(
                    code,
                ),
        )
    ) {
        return new ProviderError('tls');
    }
    return new ProviderError('network');
}

function httpError(httpStatus, body) {
    const status = body?.error?.status;
    const details = Array.isArray(body?.error?.details) ? body.error.details : [];
    const reasons = details
        .filter((detail) => detail?.['@type'] === 'type.googleapis.com/google.rpc.ErrorInfo')
        .map((detail) => detail.reason);
    let code;
    if (httpStatus === 429) code = 'quota';
    else if (
        httpStatus === 401 ||
        reasons.includes('API_KEY_INVALID') ||
        reasons.includes('API_KEY_EXPIRED')
    )
        code = 'key-invalid';
    else if (
        reasons.some((reason) =>
            [
                'API_KEY_SERVICE_BLOCKED',
                'API_KEY_HTTP_REFERRER_BLOCKED',
                'API_KEY_IP_ADDRESS_BLOCKED',
                'SERVICE_DISABLED',
            ].includes(reason),
        )
    )
        code = 'key-restricted';
    else if (httpStatus === 403) code = 'access-denied';
    else if (httpStatus === 404) code = 'model-not-found';
    else if (status === 'FAILED_PRECONDITION') code = 'request-precondition';
    else if (httpStatus === 400) code = 'request-invalid';
    else if (httpStatus === 408 || httpStatus === 504) code = 'provider-timeout';
    else if (httpStatus >= 500) code = 'provider-error';
    else code = 'unavailable';
    return new ProviderError(code, { httpStatus });
}

const BLOCKED = new Set(['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII']);
const THINKING_OUTPUT_TOKENS = 1024;

export async function requestGemini(
    { key, model = DEFAULT_MODEL, fetchImpl = fetch, timeoutMs = 8000 },
    body,
) {
    if (!key) throw new ProviderError('key-missing');
    if (!MODEL_ID.test(model)) throw new ProviderError('invalid-model');

    let response;
    const signal = AbortSignal.timeout(timeoutMs);
    try {
        response = await fetchImpl(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
            {
                method: 'POST',
                redirect: 'error',
                headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
                signal,
                body: JSON.stringify({
                    ...body,
                    generationConfig: {
                        ...(model.startsWith('gemini-4-')
                            ? { thinkingConfig: { thinkingLevel: 'LOW' } }
                            : {}),
                        maxOutputTokens: THINKING_OUTPUT_TOKENS,
                        ...body.generationConfig,
                    },
                }),
            },
        );
    } catch (error) {
        throw transportError(error);
    }

    const httpStatus = response.status;
    let payload;
    try {
        payload = await response.json();
    } catch {
        if (response.ok)
            throw new ProviderError(signal.aborted ? 'timeout' : 'invalid-response', {
                httpStatus,
            });
    }
    if (!response.ok) throw httpError(httpStatus, payload);
    const candidate = payload?.candidates?.[0];
    const parts = candidate?.content?.parts;
    if (candidate?.finishReason === 'MAX_TOKENS')
        throw new ProviderError('output-truncated', { httpStatus });
    if (payload?.promptFeedback?.blockReason || BLOCKED.has(candidate?.finishReason)) {
        throw new ProviderError('output-blocked', { httpStatus });
    }
    const text = Array.isArray(parts)
        ? parts
              .filter((part) => !part?.thought && typeof part?.text === 'string')
              .map(({ text: value }) => value)
              .join('')
              .trim()
        : '';
    if (
        !text ||
        (candidate.content.role && candidate.content.role !== 'model') ||
        (candidate.finishReason && candidate.finishReason !== 'STOP')
    ) {
        throw new ProviderError('invalid-response', { httpStatus });
    }
    return { text, httpStatus };
}
