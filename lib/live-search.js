import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {answerKnowledge, normalize, searchKnowledge} from '../public/knowledge.js';
const execute = promisify(execFile);
const worker = fileURLToPath(new URL('../scripts/live-retrieve.py', import.meta.url));
const topics = [
  { id: 'forms', words: ['טופס', 'טפסים', 'פטור', 'בקשת', 'אישור', 'חריגה'], sources: ['forms'] },
  { id: 'exams', words: ['בחינ', 'מבחן', 'מבחנים', 'ערעור', 'נוהל', 'נהלים', 'תקנון'], sources: ['procedures', 'timetable'] },
  { id: 'scholarships', words: ['מלג', 'כלכלי', 'מעונות'], sources: ['scholarships'] },
  { id: 'services', words: ['סיוע', 'לקויות', 'קשב', 'התאמות', 'ייעוץ', 'חוסן', 'מילואים'], sources: ['services', 'dean'] },
  { id: 'academic', words: ['קורס', 'קדם', 'תכנית', 'תוכנית', 'שנתון', 'זכות', 'סמסטר'], sources: [] },
  { id: 'timetable', words: ['מערכת', 'שעות', 'רישום', 'הרשמה'], sources: ['timetable', 'links'] },
  { id: 'navigation', words: ['ספרי', 'ספריי', 'קישורים', 'מוודל', 'moodle', 'תוכנות'], sources: ['links'] }
];
export function planSourceSearch(question, knowledge, sources, {programId, entryYear} = {}) {
  const q = normalize(question);
  const found = topics.filter(t => t.words.some(w => q.includes(w)));
  const matches = searchKnowledge(knowledge, question, {limit: 3});
  const ids = [...new Set([...found.flatMap(t => t.sources), ...matches.flatMap(e => e.sourceIds)])];
  if (found.some(t => t.id === 'academic') || /\d{5,6}/.test(q)) {
    if (programId) ids.unshift('curriculum-' + programId, 'program-' + programId);
  }
  const urls = [];
  for (const id of ids) {
    const source = sources.find(s => s.id === id);
    if (!source || /\.(pdf|docx?)([?#]|$)/i.test(source.url) || (source.academicYear && entryYear && source.academicYear !== entryYear)) continue;
    const url = new URL(source.url);
    if (!urls.includes(url.href)) urls.push(url.href);
  }
  return { topics: found.map(t => t.id), urls: (urls.length ? urls : ['https://w3.braude.ac.il/links/']).slice(0, 2) };
}
export async function fetchOfficialPages(urls) {
  const {stdout} = await execute('python3', [worker, JSON.stringify({urls})], {timeout: 45000, maxBuffer: 1500000});
  return JSON.parse(stdout).pages;
}
const ignored = new Set(['איך','איפה','היכן','מה','האם','של','את','על','עם','אפשר','מתי','כמה','למצוא','מוצאים','אני','צריך','יש']);
export function extractPassages(question, page) {
  const words = normalize(question).split(' ').filter(w => w.length > 1 && !ignored.has(w));
  const courseCodes = normalize(question).match(/\b\d{5,6}\b/g) || [];
  const lines = (page.text || '').split('\n').map(x => x.trim()).filter(x => x.length > 25 && x.length < 1500).filter(line => !courseCodes.length || courseCodes.some(code => new RegExp('\\b'+code+'\\b').test(line)));
  return lines.map((line, index) => ({ line, index, score: words.reduce((n, word) => n + (normalize(line).includes(word) ? 1 : 0), 0) }))
    .filter(x => x.score > 0).sort((a, b) => b.score - a.score || a.index - b.index).slice(0, 2).map(x => x.line.slice(0, 450));
}
export function createLiveSearch({retrieve = fetchOfficialPages, now = () => Date.now()} = {}) {
  const cache = new Map();let queue = Promise.resolve();let pending = 0;
  return async function search(question, knowledge, sources, scope = {}) {
    const local = answerKnowledge(question, knowledge, sources, scope.entryYear || 'all');
    const plan = planSourceSearch(question, knowledge, sources, scope);
    const key = JSON.stringify(plan.urls);let pages;let cached = false;
    const entry = cache.get(key);
    if (entry && entry.expires > now()) { pages = entry.pages;cached = true; }
    else if (pending >= 3) pages = plan.urls.map(url => ({url, status: 'busy', error: 'החיפוש עמוס כרגע; מוצג גם המידע המקומי.'}));
    else {
      pending++;
      const task = queue.then(async () => {
        // Recheck after waiting: simultaneous questions share a single network retrieval.
        const current = cache.get(key);
        if (current && current.expires > now()) return {pages: current.pages, cached: true};
        try {
          const pages = await retrieve(plan.urls);
          if(cache.size>=32)cache.delete(cache.keys().next().value);
          cache.set(key, {pages, expires: now() + (pages.every(p => p.status === 'accessed') ? 600000 : 60000)});
          return {pages, cached: false};
        } catch { return {pages: plan.urls.map(url => ({url, status: 'unavailable', error: 'לא ניתן לקרוא כעת את המקור הרשמי. לא הושלם אימות עדכני.'})), cached: false}; }
      });
      queue = task.catch(() => {});
      try { ({pages, cached} = await task); } finally { pending--; }
    }
    const results = pages.map(page => ({url: page.url, title: page.title || page.url, status: page.status, httpStatus: page.httpStatus ?? null, retrievedAt: page.retrievedAt || null, error: page.error || null, passages: page.status === 'accessed' ? extractPassages(question, page) : [], links: (page.links || []).filter(link => {
      const terms = normalize(question).split(' ').filter(w => w.length > 2 && !ignored.has(w));
      return terms.some(w => normalize(link.title).includes(w));
    }).slice(0, 4)}));
    return {mode: 'source-search', local, plan, results, cached, notice: 'חיפוש במקורות ציבוריים, ללא מודל AI. קטעים מוצגים מהמקור עצמו; אין בכך פירוש לנוהל או אישור זכאות. תוצאת רשת אינה מעדכנת אוטומטית תנאי קדם או מועדי רישום.'};
  };
}
