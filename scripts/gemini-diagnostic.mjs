import {
    describeProviderError,
    geminiSettings,
    requestGemini,
} from '../backend/gemini-transport.mjs';

const { key, model, error } = geminiSettings();
const report = { provider: 'gemini', model, httpStatus: null, genuineResponse: false, error: null };
try {
    if (error) throw error;
    const result = await requestGemini(
        { key, model },
        {
            contents: [
                {
                    role: 'user',
                    parts: [{ text: 'Reply with the short phrase SW-BOT connection OK.' }],
                },
            ],
        },
    );
    report.httpStatus = result.httpStatus;
    report.genuineResponse = true;
} catch (failure) {
    const { httpStatus, ...details } = describeProviderError(failure);
    report.httpStatus = httpStatus;
    report.error = details;
    process.exitCode = 1;
}
console.log(JSON.stringify(report, null, 2));
