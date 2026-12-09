import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { createGeminiProvider } from './gemini.mjs';
import { createCatalogRefreshHandler } from './catalog-refresh.mjs';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const MAX_BODY = 2048;
const LANGUAGES = new Set(['he', 'ar', 'en']);
const DEPARTMENTS = new Set(['softwareEngineering', 'computerScience', 'informationSystems']);
const INTENTS = new Set(['overview', 'prerequisites', 'comparison', 'recommendations']);
const STATIC_FILE = /^\/(?:index\.html|assets\/sw-bot-logo\.svg|(?:js|styles)\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:js|css))$/;
const MIME = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  svg: 'image/svg+xml',
};

async function academicRecords() {
  const sandbox = { SWBOT: {} };
  sandbox.window = sandbox;
  const script = await readFile(new URL('../js/DataAccess/catalog-data.js', import.meta.url), 'utf8');
  runInNewContext(script, sandbox, { timeout: 1000 });
  return sandbox.SWBOT.CATALOG;
}

function validInput(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const { language, intent, department, courseCodes } = value;
  return Object.keys(value).every((key) => ['language', 'intent', 'department', 'courseCodes'].includes(key))
    && LANGUAGES.has(language) && INTENTS.has(intent) && (department === null || DEPARTMENTS.has(department))
    && Array.isArray(courseCodes) && courseCodes.length > 0 && courseCodes.length <= 6
    && courseCodes.every((code) => typeof code === 'string' && /^\d{5,7}$/.test(code));
}

function selectRecords(catalog, { department, courseCodes }) {
  const selected = [];
  for (const code of new Set(courseCodes)) {
    const course = catalog.find((entry) => entry.code === code);
    const scoped = course?.curricula?.find((record) => record.department === department)
      ?? (department === null && course?.curricula?.length === 1 ? course.curricula[0] : undefined);
    if (!scoped || !['cached-official', 'verified-official'].includes(scoped.verificationStatus)
        || !/^https:\/\/(?:w3\.braude\.ac\.il|braude\.ac\.il|info\.braude\.ac\.il)\//.test(scoped.sourceUrl)) continue;
    const { name, credits, semester, elective, academicYear, prerequisites, corequisites, sourceUrl, retrievedAt } = scoped;
    selected.push({ code, name, credits, semester, elective, academicYear, prerequisites, corequisites, sourceUrl, retrievedAt });
  }
  return selected;
}

const json = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
};

async function readJson(req) {
  const chunks = [];
  let length = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > MAX_BODY) {
      req.resume();
      return null;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return null;
  }
}

export async function createApplication({
  provider = null, responseProvider, catalog, now = Date.now, catalogRefreshToken, refreshCatalog,
} = {}) {
  catalog ??= await academicRecords();
  const handleCatalogRefresh = createCatalogRefreshHandler({
    token: catalogRefreshToken,
    refresh: refreshCatalog,
    onSuccess: (snapshot) => { catalog = snapshot.catalog; },
  });
  const timestamps = [];
  let active = 0;
  let pausedUntil = 0;

  return createServer({ requestTimeout: 10_000, headersTimeout: 8_000 }, async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    res.setHeader('Referrer-Policy', 'no-referrer');
    const path = req.url.split('?', 1)[0];
    if (path === '/api/admin/catalog-refresh') return handleCatalogRefresh(req, res);
    if (path === '/api/ai') {
      if (req.method !== 'POST') return json(res, 405, { error: 'method' }, { Allow: 'POST' });
      const origin = req.headers.origin;
      let sameOrigin = true;
      try {
        if (origin) sameOrigin = new URL(origin).host === req.headers.host;
      } catch {
        sameOrigin = false;
      }
      const localHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(req.headers.host || '');
      if (!localHost || !sameOrigin || req.headers['sec-fetch-site'] === 'cross-site') return json(res, 403, { error: 'origin' });
      if (req.headers['content-type']?.split(';', 1)[0] !== 'application/json') return json(res, 415, { error: 'content-type' });
      if (Number(req.headers['content-length']) > MAX_BODY) return json(res, 413, { error: 'size' }, { Connection: 'close' });
      let body;
      try {
        body = await readJson(req);
      } catch {
        return json(res, 400, { error: 'invalid-request' });
      }
      if (!validInput(body)) return json(res, 400, { error: 'invalid-request' });
      if (!provider) return json(res, 503, { error: 'disabled' });
      const records = selectRecords(catalog, body);
      if (!records.length) return json(res, 422, { error: 'no-context' });

      const time = now();
      while (timestamps.length && timestamps[0] <= time - 60_000) timestamps.shift();
      if (time < pausedUntil || timestamps.length >= 6 || active >= 2) {
        const next = Math.max(pausedUntil, timestamps.length >= 6 ? timestamps[0] + 60_000 : time + 2000);
        return json(res, 429, { error: 'quota' }, { 'Retry-After': String(Math.ceil((next - time) / 1000)) });
      }
      timestamps.push(time);
      active += 1;
      try {
        const result = await provider({ language: body.language, intent: body.intent, records });
        const sources = records.filter(({ code }) => result.courseCodes.includes(code)).map(({ code, sourceUrl }) => ({ code, sourceUrl }));
        return json(res, 200, { answer: result.answer, sources, ...(responseProvider && { provider: responseProvider }) });
      } catch (error) {
        if (error.code === 'quota') {
          pausedUntil = now() + 60_000;
          return json(res, 429, { error: 'quota' }, { 'Retry-After': '60' });
        }
        if (error.code === 'timeout') return json(res, 504, { error: 'timeout' });
        return json(res, 502, { error: 'unavailable' });
      } finally {
        active -= 1;
      }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const file = path === '/' ? '/index.html' : path;
    if (!STATIC_FILE.test(file)) {
      res.writeHead(404).end();
      return;
    }
    try {
      const contents = await readFile(resolve(projectRoot, '.' + file));
      res.writeHead(200, { 'Content-Type': MIME[file.split('.').at(-1)], 'Cache-Control': 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : contents);
    } catch {
      res.writeHead(404).end();
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { GEMINI_API_KEY, GEMINI_MODEL, HOST = '127.0.0.1', PORT = '4173' } = process.env;
  const provider = createGeminiProvider({ key: GEMINI_API_KEY, model: GEMINI_MODEL || undefined });
  const app = await createApplication({
    provider, responseProvider: 'gemini', catalogRefreshToken: process.env.SWBOT_CATALOG_REFRESH_TOKEN,
  });
  app.listen(Number(PORT), HOST, () => console.log(`SW-BOT listening on ${HOST}:${app.address().port}`));
}
