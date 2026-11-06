// Relative URLs support both the Node entry point and a repository HTTP preview.
export class DataError extends Error {
  constructor(message, status = null) { super(message); this.name = 'DataError'; this.status = status; }
}
export function createDataClient({moduleUrl = import.meta.url, fetchImpl = globalThis.fetch, timeoutMs = 15000} = {}) {
  const inPublic = new URL(moduleUrl).pathname.endsWith('/public/api-client.js');
  const apiRoot = new URL(inPublic ? '../api/' : './api/', moduleUrl);
  const dataRoot = new URL('../data/', moduleUrl);
  let mode = 'api';
  async function json(url, {signal, requestTimeout = timeoutMs, ...options} = {}) {
    const signals = [AbortSignal.timeout(requestTimeout)]; if (signal) signals.push(signal);
    let response;
    try { response = await fetchImpl(url.href, {...options, signal: AbortSignal.any(signals)}); }
    catch (error) {
      if (signal?.aborted) throw error;
      throw new DataError('לא ניתן להתחבר לנתונים. בדקו את החיבור ונסו שוב.');
    }
    if (!response.ok) throw new DataError('טעינת הנתונים נכשלה (HTTP ' + response.status + ').', response.status);
    if (!response.headers.get('content-type')?.includes('application/json')) throw new DataError('השרת החזיר עמוד במקום נתוני JSON.', 'not-json');
    try { return await response.json(); } catch { throw new DataError('השרת החזיר JSON לא תקין.', 'invalid-json'); }
  }
  const resource = (endpoint, filename, options) => json(new URL(mode === 'static' ? filename : endpoint, mode === 'static' ? dataRoot : apiRoot), options);
  return {
    get mode() { return mode; },
    async catalog(options) {
      // A 500/invalid JSON is an actual backend failure, not a static deployment.
      try { return await resource('programs', 'programs.json', options); }
      catch (error) {
        if (mode === 'static' || ![404, 405, 'not-json'].includes(error.status)) throw error;
        const catalog = await json(new URL('programs.json', dataRoot), options);
        mode = 'static'; return catalog;
      }
    },
    sources: options => resource('sources', 'sources.json', options),
    knowledge: options => resource('knowledge', 'shared-knowledge.json', options),
    report: options => resource('source-report', 'source-report.json', options),
    planning: options => resource('planning-windows', 'planning-windows.json', options),
    bundle(programId, year, options) {
      if (typeof programId !== 'string' || typeof year !== 'string' || !/^[a-z0-9-]+$/.test(programId) || !/^\d{4}-\d{4}$/.test(year)) throw new DataError('בחירת התואר או השנתון אינה תקינה.');
      return resource('program-data?' + new URLSearchParams({program: programId, year}), `programs/${programId}/${year}.json`, options);
    },
    search(body, {signal} = {}) {
      if (mode === 'static') throw new DataError('בתצוגה מקובצי נתונים זמינים FAQ וחיפוש מקומי. חיפוש עדכני באתר המכללה דורש הפעלת שרת היישום.');
      return json(new URL('search', apiRoot), {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body), signal, requestTimeout: 50000});
    }
  };
}
