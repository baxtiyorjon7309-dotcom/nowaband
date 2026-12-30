import http from 'node:http';
import https from 'node:https';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

process.on('uncaughtException', (err) => {
  console.error('[server uncaughtException]', err && err.message ? err.message : err);
});
process.on('unhandledRejection', (err) => {
  console.error('[server unhandledRejection]', err && err.message ? err.message : err);
});
const PORT = Number(process.env.PORT) || 4173;
const AUDIO_DIR = path.join(__dirname, 'audio');
const BOOKS_DIR = path.join(__dirname, 'books');
const REAL_MOCKS_DIR = path.join(__dirname, 'real_mocks');
const MEDIA_DIR = path.join(__dirname, 'media_library');
const VIDEOS_DIR = path.join(MEDIA_DIR, 'videos');
const COURSE_VIDEOS_DIR = path.join(MEDIA_DIR, 'course_videos');
const SPEAKING_VIDEOS_DIR = path.join(MEDIA_DIR, 'speaking_videos');
const SUBS_DIR = path.join(MEDIA_DIR, 'subtitles');
if (!fs.existsSync(COURSE_VIDEOS_DIR)) fs.mkdirSync(COURSE_VIDEOS_DIR, { recursive: true });
if (!fs.existsSync(SPEAKING_VIDEOS_DIR)) fs.mkdirSync(SPEAKING_VIDEOS_DIR, { recursive: true });
const pendingCourseFetches = new Map();
const pendingSpeakingFetches = new Map();
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const CHAT_FILE = path.join(DATA_DIR, 'chat.json');
const PYTHON_BIN = 'C:\\Users\\ibrok\\AppData\\Local\\Programs\\Python\\Python312\\python.exe';
const MEDIA_RELEASE_BASE = process.env.MEDIA_RELEASE_BASE || 'https://github.com/baxtiyorjon7309-dotcom/nowaband/releases/download/media-v1';
const HAS_LOCAL_PYTHON = fs.existsSync(PYTHON_BIN);

function proxyRemoteMedia(req, res, targetUrl, contentType, redirectsLeft = 5) {
  let u;
  try { u = new URL(targetUrl); } catch {
    res.writeHead(500);
    res.end('Invalid media URL');
    return;
  }
  const headers = {};
  if (req.headers.range) headers.Range = req.headers.range;
  const mod = u.protocol === 'http:' ? http : https;
  const upReq = mod.get(u, { headers }, (upRes) => {
    if ([301, 302, 303, 307, 308].includes(upRes.statusCode) && upRes.headers.location && redirectsLeft > 0) {
      upRes.resume();
      const nextUrl = new URL(upRes.headers.location, u).toString();
      proxyRemoteMedia(req, res, nextUrl, contentType, redirectsLeft - 1);
      return;
    }
    const outHeaders = {
      'Content-Type': contentType,
      'Accept-Ranges': upRes.headers['accept-ranges'] || 'bytes',
      'Cache-Control': 'public, max-age=86400'
    };
    if (upRes.headers['content-length']) outHeaders['Content-Length'] = upRes.headers['content-length'];
    if (upRes.headers['content-range']) outHeaders['Content-Range'] = upRes.headers['content-range'];
    res.writeHead(upRes.statusCode || 200, outHeaders);
    upRes.pipe(res);
  });
  upReq.on('error', (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'text/plain' });
      res.end('Media proxy error: ' + (err?.message || err));
    }
  });
  req.on('close', () => { try { upReq.destroy(); } catch {} });
}
const MARK_LVIII_DIR = path.join(__dirname, 'ai_repos', 'mark_lviii', 'Mark-LVIII-main');
const MARK_LVIII_CONFIG_DIR = path.join(MARK_LVIII_DIR, 'config');
const MARK_LVIII_KEY_FILE = path.join(MARK_LVIII_CONFIG_DIR, 'api_keys.json');
const MARK_LVIII_BRIDGE = path.join(MARK_LVIII_DIR, 'ielts_bridge.py');

function getMarkLviiiKey() {
  try {
    if (!fs.existsSync(MARK_LVIII_KEY_FILE)) return '';
    const data = JSON.parse(fs.readFileSync(MARK_LVIII_KEY_FILE, 'utf-8'));
    return String(data?.gemini_api_key || '').trim();
  } catch {
    return '';
  }
}

function setMarkLviiiKey(apiKey) {
  if (!fs.existsSync(MARK_LVIII_CONFIG_DIR)) {
    fs.mkdirSync(MARK_LVIII_CONFIG_DIR, { recursive: true });
  }
  let data = {};
  try {
    if (fs.existsSync(MARK_LVIII_KEY_FILE)) {
      data = JSON.parse(fs.readFileSync(MARK_LVIII_KEY_FILE, 'utf-8')) || {};
    }
  } catch {
    data = {};
  }
  const clean = String(apiKey || '').trim();
  data.gemini_api_key = clean;
  if (clean) delete data.local_only;
  fs.writeFileSync(MARK_LVIII_KEY_FILE, JSON.stringify(data, null, 4), 'utf-8');
  return clean;
}

function runMarkLviiiBridge(mode, taskType, text, step = 0) {
  return new Promise((resolve) => {
    if (!fs.existsSync(PYTHON_BIN) || !getMarkLviiiKey() || !fs.existsSync(MARK_LVIII_BRIDGE)) {
      resolve(null);
      return;
    }
    let finished = false;
    const child = spawn(PYTHON_BIN, [MARK_LVIII_BRIDGE], {
      cwd: MARK_LVIII_DIR,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      if (finished) return;
      finished = true;
      try { child.kill(); } catch {}
      console.error('[mark-lviii bridge] timeout');
      resolve(null);
    }, 40000);

    child.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
    child.on('error', (err) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      console.error('[mark-lviii bridge] spawn error:', err?.message || err);
      resolve(null);
    });
    child.on('close', () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      try {
        const parsed = JSON.parse(stdout.trim());
        if (parsed && parsed.ok) {
          resolve(parsed);
          return;
        }
        if (parsed?.error) console.error('[mark-lviii bridge] error:', parsed.error);
      } catch (e) {
        if (stderr.trim()) console.error('[mark-lviii bridge] stderr:', stderr.trim());
      }
      resolve(null);
    });

    child.stdin.write(JSON.stringify({ mode, taskType, text, step }));
    child.stdin.end();
  });
}
const pendingVideoFetches = new Map();
const pendingVttFetches = new Map();
const translateCache = new Map();
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const ADMIN_KEY = process.env.ADMIN_KEY || 'novaband2026';

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const authSessions = new Map();
try {
  if (fs.existsSync(SESSIONS_FILE)) {
    const savedSess = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf-8'));
    if (savedSess && typeof savedSess === 'object') {
      for (const [k, v] of Object.entries(savedSess)) authSessions.set(k, v);
    }
  }
} catch {}

function saveSessions() {
  try {
    const obj = Object.fromEntries(authSessions.entries());
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(obj), 'utf-8');
  } catch {}
}

function isAdminAuthorized(req) {
  const hdr = String(req.headers['x-admin-key'] || '').trim();
  const auth = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const provided = hdr || auth;
  if (!provided || provided.length !== ADMIN_KEY.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(ADMIN_KEY));
  } catch {
    return false;
  }
}

function loadUsers() {
  if (!fs.existsSync(USERS_FILE)) return [];
  try { return JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8')); } catch { return []; }
}

function saveUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf-8');
}

function hashPassword(pw, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(pw), salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(pw, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const check = crypto.scryptSync(String(pw), salt, 32).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(check, 'hex'));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', c => {
      raw += c;
      if (raw.length > 100_000) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); }
    });
    req.on('error', reject);
  });
}

function analyzeIeltsText(text, mode, taskType, promptText) {
  const clean = String(text || '').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  if (wordCount === 0) {
    const criteriaNames = mode === 'speaking'
      ? ['Fluency & Coherence', 'Lexical Resource', 'Grammatical Range & Accuracy', 'Pronunciation & Delivery']
      : [taskType === 'task1' ? 'Task Achievement' : 'Task Response', 'Coherence & Cohesion', 'Lexical Resource', 'Grammatical Range & Accuracy'];
    return {
      overallBand: 0.0,
      wordCount: 0,
      criteria: criteriaNames.map(name => ({ name, band: 0.0 })),
      strengths: [],
      mistakes: [{ found: '0 ta so\'z', fix: 'Matn yozilmagan — baho olish uchun javob yozing.' }],
      upgradedVersion: ''
    };
  }
  const sentences = clean.split(/[.!?]+/).map(s => s.trim()).filter(Boolean);
  const uniqueWords = new Set(words.map(w => w.toLowerCase().replace(/[^a-z']/g, '')).filter(Boolean));
  const lexRatio = wordCount ? (uniqueWords.size / wordCount) : 0;

  const linkers = ['however', 'moreover', 'furthermore', 'consequently', 'nevertheless', 'although', 'whereas', 'despite', 'in addition', 'for instance', 'on the other hand', 'overall', 'in conclusion', 'therefore'];
  const usedLinkers = linkers.filter(l => clean.toLowerCase().includes(l));

  const band8Vocab = ['significant', 'substantial', 'mitigate', 'fluctuate', 'crucial', 'detrimental', 'inevitable', 'ubiquitous', 'sustainable', 'phenomenon', 'consequently', 'predominantly', 'drastically', 'allocate', 'implement'];
  const usedVocab = band8Vocab.filter(v => clean.toLowerCase().includes(v));

  const mistakes = [];
  const commonTraps = [
    { re: /\b(peoples|informations|advices|equipments|furnitures)\b/gi, msg: 'Uncountable/plural xato: "informations/advices/peoples" emas, "information / advice / people" ishlatiladi.' },
    { re: /\b(i am agree|he is agree|they are agree|i am disagree)\b/gi, msg: 'Grammatik xato: "I am agree" emas, "I agree" yoki "I strongly agree" bo\'ladi.' },
    { re: /\b(more better|more easier|more faster|most best)\b/gi, msg: 'Qiyosiy daraja xatosi: "more better" emas, "much better / significantly easier" deb yozing.' },
    { re: /\b(don't|can't|won't|isn't|aren't|didn't|wanna|gonna)\b/gi, msg: mode === 'writing' ? 'Academic Writing qoidasi: qisqartma ("don\'t/can\'t") o\'rniga to\'liq shakli ("do not / cannot") yozing.' : null },
    { re: /\b(um|uh|err|like|basically)\b/gi, msg: mode === 'speaking' ? 'Filler so\'z ("um/uh/like") ko\'p ishlatilgan — pauza qilib aniq gapirish Fluency ballini oshiradi.' : null }
  ];
  for (const t of commonTraps) {
    if (!t.msg) continue;
    const m = clean.match(t.re);
    if (m) mistakes.push({ found: m[0], fix: t.msg });
  }

  const minWords = mode === 'speaking' ? 35 : (taskType === 'task1' ? 150 : 250);
  const paragraphs = clean.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  const low = clean.toLowerCase();
  const hasOverview = /\b(overall|in general|broadly|to summarize|it is clear that|as a whole)\b/i.test(low);
  const hasTrends = /\b(increase|decrease|rose|fell|peak|lowest|highest|remain|fluctuat|respectively|compared|whereas)\b/i.test(low);
  const hasExamples = /\b(for example|for instance|such as|because|therefore|consequently|as a result)\b/i.test(low);

  if (wordCount < minWords) {
    mistakes.push({
      found: `${wordCount} ta so'z (kam)`,
      fix: mode === 'speaking'
        ? `Javob juda qisqa (${wordCount} so'z). Band 7.5+ uchun kamida 40–60 so'z (2–3 ta to'liq fikr + misol) gapiring.`
        : `So'z soni yetarli emas (${wordCount}/${minWords}). Rasmiy IELTS mezoniga ko'ra ${minWords} so'zdan kam insho Task Achievement/Response ballini keskin tushiradi.`
    });
  }
  if (mode === 'writing' && taskType === 'task1' && !hasOverview && wordCount >= 40) {
    mistakes.push({
      found: 'Overview qismi topilmadi',
      fix: 'Task 1 da raqamlarsiz umumiy tendensiyani ko\'rsatuvchi "Overall, ..." xatboshisi bo\'lishi shart — busiz Task Achievement Band 5.0 dan oshmaydi.'
    });
  }
  if (mode === 'writing' && paragraphs.length < 3 && wordCount >= 80) {
    mistakes.push({
      found: `Faqat ${paragraphs.length} ta paragraf`,
      fix: 'Coherence & Cohesion uchun aniq paragraflarga bo\'ling (Introduction, Overview/Body 1, Body 2, Conclusion).'
    });
  }
  if (mode === 'writing' && taskType === 'task2' && !hasExamples && wordCount >= 80) {
    mistakes.push({
      found: 'Aniq misol / asoslash yetishmaydi',
      fix: 'Body paragraflarda fikringizni isbotlash uchun "For instance, ..." yoki "Because..." bilan aniq misol keltiring.'
    });
  }
  if (usedLinkers.length === 0 && wordCount > 15) {
    mistakes.push({
      found: 'Akademik bog\'lovchilar yo\'q',
      fix: 'Fikrlarni bog\'lash uchun "However", "Moreover", "For instance", "Consequently" kabi bog\'lovchilardan foydalaning.'
    });
  }

  // Honest topic-relevance check against prompt keywords
  let topicOverlap = 1;
  if (promptText && wordCount >= 20) {
    const pWords = [...new Set(String(promptText).toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(w => w.length >= 5))];
    if (pWords.length >= 4) {
      const hits = pWords.filter(w => low.includes(w)).length;
      topicOverlap = Math.min(1, hits / Math.min(4, pWords.length));
      if (hits === 0) {
        mistakes.push({
          found: 'Mavzudan chetga chiqish xavfi',
          fix: 'Savoldagi asosiy tushunchalar va kalit so\'zlar matningizda uchramadi — Task Response / Achievement keskin pasayadi.'
        });
      }
    }
  }

  const roundHalf = (n) => Math.max(2.0, Math.min(9.0, Math.round(n * 2) / 2));
  const ratio = Math.min(1.15, wordCount / Math.max(minWords, 1));
  let baseTa = wordCount < 25 ? 2.5 : (wordCount < 60 ? 3.5 : (wordCount < minWords * 0.65 ? 4.5 : (wordCount < minWords ? 5.5 : 6.5)));
  if (mode === 'writing' && taskType === 'task1') {
    if (hasOverview) baseTa += 0.5;
    else baseTa = Math.min(baseTa, 5.0);
    if (hasTrends && wordCount >= minWords) baseTa += 0.5;
  } else if (mode === 'writing') {
    if (hasExamples && wordCount >= minWords) baseTa += 0.5;
    if (paragraphs.length >= 4 && wordCount >= minWords) baseTa += 0.5;
  }
  if (topicOverlap === 0 && wordCount >= 20) baseTa = Math.min(baseTa, 4.0);

  const penalty = Math.min(2.0, mistakes.length * 0.35);
  const c1 = roundHalf(baseTa - penalty * 0.25);
  const c2 = roundHalf((wordCount < 35 ? 3.0 : 4.8) + Math.min(1.4, usedLinkers.length * 0.35) + (paragraphs.length >= 3 ? 0.7 : 0) + (ratio >= 1 ? 0.4 : 0) - penalty * 0.25);
  const c3 = roundHalf((wordCount < 35 ? 3.0 : 4.8) + Math.min(1.2, lexRatio * 1.1) + Math.min(1.2, usedVocab.length * 0.3) - penalty * 0.25);
  const c4 = roundHalf((wordCount < 35 ? 3.0 : 5.0) + (sentences.length >= 6 && wordCount / Math.max(1, sentences.length) >= 12 ? 1.0 : 0.3) - penalty * 0.45);
  const overallBand = roundHalf((c1 + c2 + c3 + c4) / 4);

  const criteriaNames = mode === 'speaking'
    ? ['Fluency & Coherence', 'Lexical Resource', 'Grammatical Range & Accuracy', 'Pronunciation & Delivery']
    : [taskType === 'task1' ? 'Task Achievement' : 'Task Response', 'Coherence & Cohesion', 'Lexical Resource', 'Grammatical Range & Accuracy'];

  const strengths = [];
  if (wordCount >= minWords) strengths.push(`So'z hajmi a'lo (${wordCount} so'z).`);
  if (usedLinkers.length > 0) strengths.push(`Akademik bog'lovchilar ishlatilgan: ${usedLinkers.slice(0, 4).join(', ')}.`);
  if (usedVocab.length > 0) strengths.push(`Band 8+ lug'at ishlatilgan: ${usedVocab.slice(0, 4).join(', ')}.`);
  if (strengths.length === 0) strengths.push('Asosiy fikr tushunarli berilgan — endi misol va bog\'lovchilar bilan boyiting.');

  const upgradedVersion = mode === 'speaking'
    ? `Well, that is an interesting question. Personally, I strongly believe that ${clean ? clean.replace(/^(well|actually|i think)\s+/i, '').slice(0, 140) : 'this topic plays a vital role in modern society'}. Moreover, if we look at real-life examples, this trend has had a substantial impact on how people live and work today.`
    : (taskType === 'task1'
        ? `Overall, it is immediately apparent that there was a significant upward trend across the given period, with noticeable fluctuations in the middle years. Specifically, the figures rose steadily before reaching a peak, whereas the lowest proportion remained comparatively stable.`
        : `In contemporary society, this issue has sparked considerable debate. While some argue that short-term convenience outweighs potential drawbacks, I firmly believe that a balanced, long-term strategy is crucial. Moreover, empirical evidence suggests that sustainable policies yield far more substantial benefits for future generations.`);

  return {
    overallBand,
    wordCount,
    criteria: [
      { name: criteriaNames[0], band: c1 },
      { name: criteriaNames[1], band: c2 },
      { name: criteriaNames[2], band: c3 },
      { name: criteriaNames[3], band: c4 }
    ],
    strengths,
    mistakes,
    upgradedVersion
  };
}

if (!fs.existsSync(AUDIO_DIR)) {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
}
if (!fs.existsSync(BOOKS_DIR)) {
  fs.mkdirSync(BOOKS_DIR, { recursive: true });
}
if (!fs.existsSync(REAL_MOCKS_DIR)) {
  fs.mkdirSync(REAL_MOCKS_DIR, { recursive: true });
}
if (!fs.existsSync(VIDEOS_DIR)) {
  fs.mkdirSync(VIDEOS_DIR, { recursive: true });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4',
  '.vtt': 'text/vtt; charset=utf-8'
};

function getAudioManifest() {
  let files = fs.existsSync(AUDIO_DIR)
    ? fs.readdirSync(AUDIO_DIR).filter(f => /\.(mp3|m4a|wav|ogg)$/i.test(f))
    : [];
  if (files.length === 0) {
    const fallback = path.join(DATA_DIR, 'audio_files.json');
    if (fs.existsSync(fallback)) {
      try { files = JSON.parse(fs.readFileSync(fallback, 'utf-8')); } catch {}
    }
  }
  const manifest = {};
  const byTest = {};

  for (let b = 12; b <= 19; b++) {
    for (let t = 1; t <= 4; t++) {
      const testKey = `C${b}_T${t}`;
      const parts = [];
      if (b <= 16) {
        const d = (b - 12) * 4 + t;
        const pad = String(d).padStart(2, '0');
        const fullMatch = files.find(f => {
          const low = f.toLowerCase();
          return (low.startsWith(`day-${pad}.`) || low.startsWith(`day${d}.`));
        });
        for (let p = 1; p <= 4; p++) {
          const pm = files.find(f => f.toLowerCase().startsWith(`day-${pad}-p${p}.`));
          if (pm) parts.push({ part: p, url: `/audio/${encodeURIComponent(pm)}` });
        }
        if (fullMatch) {
          const entry = { url: `/audio/${encodeURIComponent(fullMatch)}`, parts };
          manifest[d] = entry;
          byTest[testKey] = entry;
        } else if (parts.length > 0) {
          const entry = { url: parts[0].url, parts };
          manifest[d] = entry;
          byTest[testKey] = entry;
        }
      } else {
        const fullMatch = files.find(f => f.toLowerCase().startsWith(`c${b}-t${t}.`));
        for (let p = 1; p <= 4; p++) {
          const pm = files.find(f => f.toLowerCase().startsWith(`c${b}-t${t}-p${p}.`));
          if (pm) parts.push({ part: p, url: `/audio/${encodeURIComponent(pm)}` });
        }
        if (fullMatch) {
          byTest[testKey] = { url: `/audio/${encodeURIComponent(fullMatch)}`, parts };
        } else if (parts.length > 0) {
          byTest[testKey] = { url: parts[0].url, parts };
        }
      }
    }
  }
  return { manifest, byTest };
}

const server = http.createServer((req, res) => {
  const parsedUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = decodeURIComponent(parsedUrl.pathname);

  if (req.method === 'GET' && pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, service: 'novaband-english' }));
    return;
  }

  // API: Mark-LVIII Gemini API Key Status & Configuration
  if (req.method === 'GET' && pathname === '/api/ai/key-status') {
    const key = getMarkLviiiKey();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      ok: true,
      configured: Boolean(key),
      engine: key ? 'Mark-LVIII + ielts-study-tutor' : 'Demo (Local Analyzer)',
      maskedKey: key ? `${key.slice(0, 6)}...${key.slice(-4)}` : ''
    }));
    return;
  }

  if (req.method === 'POST' && pathname === '/api/ai/set-key') {
    if (!isAdminAuthorized(req)) {
      res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Admin ruxsati kerak.' }));
      return;
    }
    readJsonBody(req).then((body) => {
      const saved = setMarkLviiiKey(body.apiKey || '');
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        ok: true,
        configured: Boolean(saved),
        engine: saved ? 'Mark-LVIII + ielts-study-tutor' : 'Demo (Local Analyzer)',
        maskedKey: saved ? `${saved.slice(0, 6)}...${saved.slice(-4)}` : ''
      }));
    });
    return;
  }

  // API: AI Speaking & Writing Examiner (Mark-LVIII native bridge with graceful fallback)
  if (req.method === 'POST' && pathname === '/api/ai/speaking-eval') {
    readJsonBody(req).then(async (body) => {
      const transcript = String(body.transcript || '');
      const question = String(body.question || '');
      const promptText = question ? `Question: ${question}\nCandidate answer: ${transcript}` : transcript;
      const aiRes = await runMarkLviiiBridge('speaking', 'speaking', promptText, Number(body.step || 0));
      const result = aiRes || analyzeIeltsText(transcript, 'speaking', 'speaking', question);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, engine: aiRes ? 'mark-lviii' : 'local', ...result }));
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/ai/writing-eval') {
    readJsonBody(req).then(async (body) => {
      const essay = String(body.essay || '');
      const taskType = String(body.taskType || 'task2');
      const prompt = String(body.prompt || '');
      const promptText = prompt ? `Task prompt: ${prompt}\nStudent essay:\n${essay}` : essay;
      const aiRes = await runMarkLviiiBridge('writing', taskType, promptText, Number(body.step || 0));
      const result = aiRes || analyzeIeltsText(essay, 'writing', taskType, prompt);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, engine: aiRes ? 'mark-lviii' : 'local', ...result }));
    });
    return;
  }

  // API: Jarvis (Mark-LVIII) + IELTS-Study-Tutor Skill Endpoint
  if (req.method === 'POST' && pathname === '/api/ai/jarvis-tutor') {
    readJsonBody(req).then(async (body) => {
      const mode = String(body.mode || 'speaking'); // speaking | writing | chat
      const message = String(body.message || '').trim();
      const taskType = String(body.taskType || 'task2');
      const step = Number(body.step || 0);

      const aiRes = await runMarkLviiiBridge(mode, taskType, message, step);
      if (aiRes) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
          ok: true,
          engine: 'mark-lviii',
          reply: aiRes.reply || '',
          speakText: aiRes.speakText || aiRes.reply || '',
          eval: aiRes
        }));
        return;
      }

      if (mode === 'speaking') {
        const evalRes = analyzeIeltsText(message, 'speaking', 'speaking', '');
        const top3Fixes = evalRes.mistakes.slice(0, 3);
        const followUps = [
          'That is a clear start. Now let us go deeper: can you give one specific real-life example to support that idea?',
          'Good! Now try answering with a contrasting point using "However" or "On the other hand".',
          'Nice effort. Let us move to Part 3: how do you think this trend will change over the next 10 years?'
        ];
        const nextQuestion = followUps[step % followUps.length];
        const reply = [
          `Taxminiy Speaking Band: ${evalRes.overallBand.toFixed(1)} (${evalRes.wordCount} so'z).`,
          top3Fixes.length
            ? `Eng muhim ${top3Fixes.length} ta tuzatish:\n` + top3Fixes.map((f, i) => `${i + 1}. ${f.found} → ${f.fix}`).join('\n')
            : 'Zo\'r! Jiddiy xato topilmadi — endi fikrni kengaytiramiz.',
          `Keyingi savol: ${nextQuestion}`
        ].join('\n\n');

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, engine: 'local', reply, speakText: nextQuestion, eval: evalRes }));
        return;
      }

      if (mode === 'writing') {
        const evalRes = analyzeIeltsText(message, 'writing', taskType, '');
        const top3Fixes = evalRes.mistakes.slice(0, 3);
        const retryTask = taskType === 'task1'
          ? 'Qayta urinish: Overview qismiga raqam yozmasdan eng katta o\'sish va eng katta pasayishni 2 ta gapda yozib ko\'ring.'
          : 'Qayta urinish: Body 1 paragrafingizga bitta aniq misol ("For instance, ...") qo\'shib qayta yuboring.';
        const reply = [
          `Taxminiy Writing (${taskType.toUpperCase()}) Band: ${evalRes.overallBand.toFixed(1)} (${evalRes.wordCount} so'z).`,
          top3Fixes.length
            ? `Eng muhim ${top3Fixes.length} ta tuzatish (SKILL.md qoidasi):\n` + top3Fixes.map((f, i) => `${i + 1}. ${f.found} → ${f.fix}`).join('\n')
            : 'Ajoyib! Asosiy tuzilma va bog\'lovchilar joyida.',
          retryTask
        ].join('\n\n');

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, engine: 'local', reply, speakText: `Your estimated writing band is ${evalRes.overallBand.toFixed(1)}.`, eval: evalRes }));
        return;
      }

      // Chat / IELTS-study tutor mode
      const low = message.toLowerCase();
      let reply = '';
      if (low.includes('speaking') || low.includes('part 2')) {
        reply = 'IELTS Speaking\'da eng katta sir — 1 ta savolga "Ha/Yo\'q" demasdan, 3 qadamda javob berish: 1) Aniq pozitsiya, 2) Sabab ("because..."), 3) Hayotiy misol ("For instance...").\n\nNamuna: "I prefer reading digital articles because they are convenient. For instance, I read one every morning on my phone."\n\nTekshiruv mashqi: Siz ham hozir "Do you prefer studying in the morning or evening?" savoliga shu 3 qadamda javob berib ko\'ring!';
      } else if (low.includes('writing') || low.includes('task 1') || low.includes('task 2')) {
        reply = 'IELTS Writing Task 2 da Band 7.5+ olish uchun har bir Body paragrafda PEEL usulini ishlating: Point (asosiy fikr) → Explanation (izoh) → Example (misol) → Link (xulosa).\n\nNamuna: "Online learning increases flexibility. Because students can replay lectures, they understand complex topics better. For instance,..."\n\nMashq: Mavzu yuboring yoki insho qoralang — men 3 ta eng muhim tuzatishni ko\'rsataman!';
      } else {
        reply = 'Salom! Men Mark-LVIII + IELTS Study Tutor AI ustozingizman. Menga Speaking javobingizni ayting, Writing inshoingizni yuboring yoki "Speaking Part 2", "Writing Task 1 Overview" kabi savol bering — qisqa, aniq misol va mashq bilan o\'rgataman!';
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, engine: 'local', reply, speakText: reply.slice(0, 160) }));
    });
    return;
  }

  // SEO: robots.txt & sitemap.xml for Novaband English
  if (req.method === 'GET' && pathname === '/robots.txt') {
    const host = req.headers.host || 'localhost:4173';
    const proto = req.headers['x-forwarded-proto'] || 'https';
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`User-agent: *\nAllow: /\nDisallow: /admin.html\nSitemap: ${proto}://${host}/sitemap.xml\n`);
    return;
  }

  if (req.method === 'GET' && pathname === '/sitemap.xml') {
    const host = req.headers.host || 'localhost:4173';
    const proto = req.headers['x-forwarded-proto'] || 'https';
    const base = `${proto}://${host}`;
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${base}/</loc><priority>1.0</priority></url>\n</urlset>\n`;
    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
    res.end(xml);
    return;
  }

  // API: Community Discussion Chat (linked to logged-in user profile)
  if (req.method === 'GET' && pathname === '/api/chat') {
    let msgs = [];
    try {
      if (fs.existsSync(CHAT_FILE)) msgs = JSON.parse(fs.readFileSync(CHAT_FILE, 'utf-8')) || [];
    } catch {
      msgs = [];
    }
    const topic = String(parsedUrl.searchParams.get('topic') || 'All');
    const filtered = topic && topic !== 'All' ? msgs.filter(m => m.topic === topic) : msgs;
    const safeMsgs = filtered.slice(-120).map(({ authorPhone, ...rest }) => rest);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, messages: safeMsgs }));
    return;
  }

  if (req.method === 'POST' && pathname === '/api/chat') {
    readJsonBody(req).then((body) => {
      const text = String(body.text || '').trim().slice(0, 800);
      if (!text) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Xabar matnini kiriting.' }));
        return;
      }
      const authHdr = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
      const token = authHdr || String(body.token || '').trim();
      const uid = token ? authSessions.get(token) : null;
      const users = loadUsers();
      const sessUser = uid ? users.find(u => u.id === uid && !u.banned) : null;
      const authorName = String(sessUser?.name || body.name || 'Mehmon').trim().slice(0, 40);
      const authorBand = String(sessUser?.targetBand || body.targetBand || '8.0').trim();
      const topic = String(body.topic || 'Umumiy').trim().slice(0, 30);

      let msgs = [];
      try {
        if (fs.existsSync(CHAT_FILE)) msgs = JSON.parse(fs.readFileSync(CHAT_FILE, 'utf-8')) || [];
      } catch {
        msgs = [];
      }
      const msg = {
        id: crypto.randomUUID(),
        authorId: sessUser?.id || '',
        authorName,
        authorBand,
        topic,
        text,
        createdAt: new Date().toISOString()
      };
      msgs.push(msg);
      if (msgs.length > 250) msgs = msgs.slice(-250);
      fs.writeFileSync(CHAT_FILE, JSON.stringify(msgs, null, 2), 'utf-8');
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, message: msg }));
    });
    return;
  }

  if (req.method === 'DELETE' && pathname === '/api/chat') {
    const id = String(parsedUrl.searchParams.get('id') || '').trim();
    if (!id) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Missing id' }));
      return;
    }
    const authHdr = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    const uid = authHdr ? authSessions.get(authHdr) : null;
    const isAdmin = isAdminAuthorized(req);
    let msgs = [];
    try {
      if (fs.existsSync(CHAT_FILE)) msgs = JSON.parse(fs.readFileSync(CHAT_FILE, 'utf-8')) || [];
    } catch {
      msgs = [];
    }
    const targetMsg = msgs.find(m => m.id === id);
    if (targetMsg && !isAdmin) {
      if (!uid || (targetMsg.authorId && targetMsg.authorId !== uid)) {
        res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Faqat o\'z xabaringizni o\'chira olasiz.' }));
        return;
      }
    }
    const before = msgs.length;
    msgs = msgs.filter(m => m.id !== id);
    if (msgs.length !== before) {
      fs.writeFileSync(CHAT_FILE, JSON.stringify(msgs, null, 2), 'utf-8');
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, deleted: before !== msgs.length }));
    return;
  }

  // API: Auth (Register / Login by Name + Phone Number, no separate password)
  if (req.method === 'POST' && pathname === '/api/auth/register') {
    readJsonBody(req).then((body) => {
      const name = String(body.name || '').trim();
      const phone = String(body.phone || body.login || '').replace(/\s+/g, '').trim();
      const targetBand = String(body.targetBand || '8.0').trim();
      if (!name || phone.length < 7) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Ismingiz va to\'g\'ri telefon raqamingizni kiriting.' }));
        return;
      }
      const users = loadUsers();
      let user = users.find(u => (u.phone || u.login) === phone);
      if (user) {
        res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Bu telefon raqam allaqachon ro\'yxatdan o\'tgan. "Kirish" bo\'limidan kiring.' }));
        return;
      }
      user = {
        id: 'u_' + crypto.randomBytes(6).toString('hex'),
        name,
        phone,
        login: phone,
        targetBand,
        createdAt: new Date().toISOString()
      };
      users.push(user);
      saveUsers(users);
      const token = crypto.randomBytes(24).toString('hex');
      authSessions.set(token, user.id);
      saveSessions();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, token, user: { id: user.id, name: user.name, phone: user.phone, targetBand: user.targetBand } }));
    }).catch(() => {
      res.writeHead(400);
      res.end(JSON.stringify({ ok: false, error: 'Invalid request' }));
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/auth/login') {
    readJsonBody(req).then((body) => {
      const phone = String(body.phone || body.login || '').replace(/\s+/g, '').trim();
      const users = loadUsers();
      const user = users.find(u => (u.phone || u.login) === phone);
      if (!user) {
        res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Bu telefon raqam topilmadi. Avval ro\'yxatdan o\'ting.' }));
        return;
      }
      if (user.banned) {
        res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Hisobingiz admin tomonidan bloklangan.' }));
        return;
      }
      const token = crypto.randomBytes(24).toString('hex');
      authSessions.set(token, user.id);
      saveSessions();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, token, user: { id: user.id, name: user.name, phone: user.phone || user.login, targetBand: user.targetBand } }));
    }).catch(() => {
      res.writeHead(400);
      res.end(JSON.stringify({ ok: false, error: 'Invalid request' }));
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/auth/me') {
    const authHdr = String(req.headers.authorization || '');
    const token = authHdr.replace(/^Bearer\s+/i, '').trim() || (parsedUrl.searchParams.get('token') || '').trim();
    const uid = authSessions.get(token);
    const users = loadUsers();
    const user = uid ? users.find(u => u.id === uid) : null;
    if (!user || user.banned) {
      res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, user: { id: user.id, name: user.name, login: user.login, targetBand: user.targetBand } }));
    return;
  }

  if (req.method === 'POST' && pathname === '/api/auth/logout') {
    const authHdr = String(req.headers.authorization || '');
    const token = authHdr.replace(/^Bearer\s+/i, '').trim();
    if (token) { authSessions.delete(token); saveSessions(); }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  // API: Admin Control Panel Endpoints (protected by ADMIN_KEY)
  if (pathname.startsWith('/api/admin/')) {
    if (!isAdminAuthorized(req)) {
      res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Admin paroli noto\'g\'ri yoki kiritilmagan.' }));
      return;
    }
  }

  if (req.method === 'GET' && pathname === '/api/admin/overview') {
    const users = loadUsers();
    const mp3Count = fs.existsSync(AUDIO_DIR) ? fs.readdirSync(AUDIO_DIR).filter(f => /\.mp3$/i.test(f)).length : 0;
    const realL = fs.existsSync(path.join(REAL_MOCKS_DIR, 'listening')) ? fs.readdirSync(path.join(REAL_MOCKS_DIR, 'listening')).filter(f => /\.html?$/i.test(f)).length : 0;
    const realR = fs.existsSync(path.join(REAL_MOCKS_DIR, 'reading')) ? fs.readdirSync(path.join(REAL_MOCKS_DIR, 'reading')).filter(f => /\.html?$/i.test(f)).length : 0;
    const cachedVideos = fs.existsSync(VIDEOS_DIR) ? fs.readdirSync(VIDEOS_DIR).filter(f => /\.mp4$/i.test(f)).length : 0;
    const subsCount = fs.existsSync(SUBS_DIR) ? fs.readdirSync(SUBS_DIR).filter(f => /\.vtt$/i.test(f)).length : 0;

    let videos = [];
    let articles = [];
    try { videos = JSON.parse(fs.readFileSync(path.join(MEDIA_DIR, 'ted_index.json'), 'utf-8')); } catch {}
    try { articles = JSON.parse(fs.readFileSync(path.join(MEDIA_DIR, 'articles_index.json'), 'utf-8')); } catch {}

    const videosEnriched = videos.map(v => ({
      ...v,
      cached: fs.existsSync(path.join(VIDEOS_DIR, `${v.msgId}.mp4`)),
      hasSub: fs.existsSync(path.join(SUBS_DIR, `${v.msgId}.vtt`))
    }));

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({
      ok: true,
      stats: {
        usersCount: users.length,
        activeUsers: users.filter(u => !u.banned).length,
        mp3Count,
        realL,
        realR,
        videosCount: videos.length,
        cachedVideos,
        subsCount,
        articlesCount: articles.length
      },
      users: users.map(u => ({ id: u.id, name: u.name, phone: u.phone || u.login, targetBand: u.targetBand || '8.0', createdAt: u.createdAt, banned: Boolean(u.banned) })),
      videos: videosEnriched,
      articles: articles.map(a => ({ num: a.num, msgId: a.msgId, title: a.title, date: a.date, chars: (a.body || '').length }))
    }));
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/users/add') {
    readJsonBody(req).then((body) => {
      const name = String(body.name || '').trim();
      const phone = String(body.phone || '').replace(/\s+/g, '').trim();
      const targetBand = String(body.targetBand || '8.0').trim();
      if (!name || phone.length < 7) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Ism va to\'g\'ri telefon raqam kiriting.' }));
        return;
      }
      const users = loadUsers();
      if (users.some(u => (u.phone || u.login) === phone)) {
        res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Bu raqam allaqachon mavjud.' }));
        return;
      }
      const user = { id: 'u_' + crypto.randomBytes(6).toString('hex'), name, phone, login: phone, targetBand, createdAt: new Date().toISOString(), banned: false };
      users.push(user);
      saveUsers(users);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, user }));
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/users/toggle-ban') {
    readJsonBody(req).then((body) => {
      const users = loadUsers();
      const u = users.find(x => x.id === body.id);
      if (u) {
        u.banned = !u.banned;
        saveUsers(users);
        if (u.banned) {
          for (const [tok, uid] of authSessions.entries()) {
            if (uid === u.id) authSessions.delete(tok);
          }
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true }));
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/users/delete') {
    readJsonBody(req).then((body) => {
      const users = loadUsers().filter(x => x.id !== body.id);
      saveUsers(users);
      for (const [tok, uid] of authSessions.entries()) {
        if (uid === body.id) authSessions.delete(tok);
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true }));
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/articles/add') {
    readJsonBody(req).then((body) => {
      const title = String(body.title || '').trim();
      const text = String(body.body || '').trim();
      if (!title || text.length < 40) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Sarlavha va matn kiriting.' }));
        return;
      }
      const artPath = path.join(MEDIA_DIR, 'articles_index.json');
      let articles = [];
      try { articles = JSON.parse(fs.readFileSync(artPath, 'utf-8')); } catch {}
      const nextNum = articles.length ? Math.max(...articles.map(a => a.num)) + 1 : 1;
      articles.unshift({ num: nextNum, msgId: Date.now(), title, body: text, date: new Date().toISOString().slice(0, 10) });
      articles.forEach((a, i) => { a.num = i + 1; });
      fs.writeFileSync(artPath, JSON.stringify(articles, null, 2), 'utf-8');
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true }));
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/content/delete') {
    readJsonBody(req).then((body) => {
      const kind = body.kind;
      const num = Number(body.num);
      const file = kind === 'podcast' ? 'ted_index.json' : 'articles_index.json';
      const p = path.join(MEDIA_DIR, file);
      if (fs.existsSync(p)) {
        try {
          let list = JSON.parse(fs.readFileSync(p, 'utf-8')).filter(x => x.num !== num);
          list.forEach((x, i) => { x.num = i + 1; });
          fs.writeFileSync(p, JSON.stringify(list, null, 2), 'utf-8');
        } catch {}
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true }));
    });
    return;
  }

  // API: Check which Cambridge 12-19 MP3 audios exist
  if (req.method === 'GET' && pathname === '/api/audio-manifest') {
    const { manifest, byTest } = getAudioManifest();
    let syncStatus = null;
    const sf = path.join(AUDIO_DIR, 'sync_status.json');
    if (fs.existsSync(sf)) {
      try { syncStatus = JSON.parse(fs.readFileSync(sf, 'utf-8')); } catch {}
    }
    const data = JSON.stringify({ ok: true, audio: manifest, audioByTest: byTest, syncStatus });
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(data);
    return;
  }

  // API: Unified 100 Full Tests Manifest (Listening & Reading, anonymized)
  if (req.method === 'GET' && pathname === '/api/tests-manifest') {
    const { byTest } = getAudioManifest();
    const internalKeys = [];
    for (const b of [12, 13, 14, 15, 16, 17, 18, 19]) {
      for (let t = 1; t <= 4; t++) internalKeys.push(`C${b}_T${t}`);
    }

    const listDirHtml = (sub) => {
      const dir = path.join(REAL_MOCKS_DIR, sub);
      if (!fs.existsSync(dir)) return [];
      return fs.readdirSync(dir)
        .filter(f => /\.html?$/i.test(f))
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    };

    let realL = [];
    let realR = [];
    const manifestPath = path.join(REAL_MOCKS_DIR, 'manifest.json');
    if (fs.existsSync(manifestPath)) {
      try {
        const m = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
        realL = (m.listening || []).map(x => x.file).filter(Boolean);
        realR = (m.reading || []).map(x => x.file).filter(Boolean);
      } catch {}
    }
    if (realL.length === 0) realL = listDirHtml('listening');
    if (realR.length === 0) realR = listDirHtml('reading');

    const listening = [];
    const reading = [];
    for (let num = 1; num <= 100; num++) {
      if (num <= 32) {
        const key = internalKeys[num - 1];
        const parts = (byTest[key] && byTest[key].parts) || [];
        listening.push({ num, type: 'native', audioCount: parts.length, ready: parts.length > 0 });
        reading.push({ num, type: 'native', ready: true });
      } else {
        const idx = num - 33;
        const lFile = realL[idx] || null;
        const rFile = realR[idx] || null;
        listening.push(
          lFile
            ? { num, type: 'html', url: `/real-mock/listening/${encodeURIComponent(lFile)}`, ready: true }
            : { num, type: 'native', audioCount: 4, ready: true }
        );
        reading.push(
          rFile
            ? { num, type: 'html', url: `/real-mock/reading/${encodeURIComponent(rFile)}`, ready: true }
            : { num, type: 'native', ready: true }
        );
      }
    }

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({
      ok: true,
      listening,
      reading,
      realListeningCount: realL.length,
      realReadingCount: realR.length
    }));
    return;
  }

  // Proxy external listening audio (avoids CORS/referrer/redirect issues for jukehost, drive, catbox, r2)
  if (req.method === 'GET' && pathname === '/api/proxy-audio') {
    const rawUrl = parsedUrl.searchParams.get('url') || '';
    const isAllowedAudioHost = (uStr) => {
      try {
        const u = new URL(uStr);
        const h = u.hostname.toLowerCase();
        return (
          h === 'audio.jukehost.co.uk' ||
          h === 'files.catbox.moe' ||
          h === 'drive.google.com' ||
          h.endsWith('.googleusercontent.com') ||
          h === 'pereletun.xyz' ||
          h.endsWith('.r2.dev')
        );
      } catch {
        return false;
      }
    };
    if (!isAllowedAudioHost(rawUrl)) {
      res.writeHead(400);
      res.end('Disallowed audio host');
      return;
    }
    const pipeWithRedirects = (targetUrl, hops = 0) => {
      if (hops > 6) {
        if (!res.headersSent) res.writeHead(502);
        res.end('Too many redirects');
        return;
      }
      const mod = targetUrl.startsWith('https:') ? https : http;
      const hdrs = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' };
      if (req.headers.range) hdrs.Range = req.headers.range;
      const upReq = mod.get(targetUrl, { headers: hdrs }, (upRes) => {
        if ([301, 302, 303, 307, 308].includes(upRes.statusCode) && upRes.headers.location) {
          const nextUrl = new URL(upRes.headers.location, targetUrl).toString();
          upRes.resume();
          if (!isAllowedAudioHost(nextUrl)) {
            if (!res.headersSent) res.writeHead(403);
            res.end('Disallowed redirect host');
            return;
          }
          pipeWithRedirects(nextUrl, hops + 1);
          return;
        }
        const outHeaders = {
          'Content-Type': upRes.headers['content-type'] || 'audio/mpeg',
          'Accept-Ranges': upRes.headers['accept-ranges'] || 'bytes',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=86400'
        };
        if (upRes.headers['content-length']) outHeaders['Content-Length'] = upRes.headers['content-length'];
        if (upRes.headers['content-range']) outHeaders['Content-Range'] = upRes.headers['content-range'];
        res.writeHead(upRes.statusCode || 200, outHeaders);
        upRes.pipe(res);
      });
      upReq.on('error', () => {
        if (!res.headersSent) res.writeHead(502);
        res.end('Upstream audio error');
      });
    };
    pipeWithRedirects(rawUrl);
    return;
  }

  // Serve downloaded real-mock HTML cleanly (no password/ID gate, no channel branding, proxied audio)
  if (req.method === 'GET' && pathname.startsWith('/real-mock/')) {
    const parts = pathname.replace(/^\/real-mock\//, '').split('/');
    const section = parts[0];
    const file = decodeURIComponent(parts.slice(1).join('/'));
    if (!['listening', 'reading'].includes(section) || !file || file.includes('..') || file.includes('/') || file.includes('\\')) {
      res.writeHead(400);
      res.end('Invalid mock path');
      return;
    }
    const target = path.join(REAL_MOCKS_DIR, section, file);
    if (!fs.existsSync(target)) {
      res.writeHead(404);
      res.end('Mock not found');
      return;
    }
    let html = fs.readFileSync(target, 'utf-8');

    // 1. Replace channel password literal with internal token & strip all channel branding
    html = html
      .replace(/(['"])jasurbekisaev\1/gi, '$1novaband$1')
      .replace(/https?:\/\/t\.me\/[^\s"'<>)]+/gi, '#')
      .replace(/@jasurbekisaev/gi, 'Novaband English')
      .replace(/@shohrukhposts/gi, 'Novaband')
      .replace(/Jasurbek[’']?s\s*blog/gi, 'Novaband English')
      .replace(/Jasurbek/gi, 'Novaband')
      .replace(/For\s+the\s+authentic\s+tests,\s*join/gi, 'Novaband English · IELTS CDI');

    // 2. Proxy external audio URLs through /api/proxy-audio so CORS/hotlink/redirects never block playback
    html = html.replace(
      /(["'])(https:\/\/(?:audio\.jukehost\.co\.uk|files\.catbox\.moe|drive\.google\.com|pereletun\.xyz|[a-z0-9-]+\.r2\.dev)\/[^"']+)\1/gi,
      (_, q, url) => `${q}/api/proxy-audio?url=${encodeURIComponent(url)}${q}`
    );

    const hideCss = `<style>
.promo-bar,.promo-inner,.promo-banner,.promo-strip,.promo-link,.tg-btn,.gate-footer,a[href*="t.me/"],#screen-password,#screen-id,.new-entry{display:none!important;}
</style>`;
    const autoUnlock = `<script>
(function(){
  function tryUnlock(){
    try {
      // Gate Type A: screen-password + screen-id
      var pwdInp = document.getElementById('pwd-input');
      var pwdBtn = document.getElementById('pwd-submit');
      if (pwdInp && !pwdInp.dataset.nbUnlocked) {
        pwdInp.dataset.nbUnlocked = '1';
        pwdInp.value = 'novaband';
        pwdInp.dispatchEvent(new Event('input', { bubbles: true }));
        if (pwdBtn) pwdBtn.click();
      }
      var idInp = document.getElementById('id-input');
      var idBtn = document.getElementById('id-submit');
      if (idInp && !idInp.dataset.nbUnlocked) {
        idInp.dataset.nbUnlocked = '1';
        idInp.value = 'NOVABAND';
        idInp.dispatchEvent(new Event('input', { bubbles: true }));
        if (idBtn) idBtn.click();
      }

      // Gate Type B: password-form + id-form (e.g. 17519/17563/17595)
      var pForm = document.getElementById('password-form');
      var gPwd = document.getElementById('gate-password');
      if (pForm && gPwd && !gPwd.dataset.nbUnlocked) {
        gPwd.dataset.nbUnlocked = '1';
        gPwd.value = 'novaband';
        gPwd.dispatchEvent(new Event('input', { bubbles: true }));
        if (pForm.requestSubmit) pForm.requestSubmit();
        else pForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      }
      var iForm = document.getElementById('id-form');
      var sName = document.getElementById('start-name');
      if (iForm && sName && !sName.dataset.nbUnlocked) {
        sName.dataset.nbUnlocked = '1';
        sName.value = 'NOVABAND';
        sName.dispatchEvent(new Event('input', { bubbles: true }));
        if (iForm.requestSubmit) iForm.requestSubmit();
        else iForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      }

      // Remove any leftover promo links dynamically
      document.querySelectorAll('a[href*="t.me/"], .promo-bar, .promo-link, .tg-btn').forEach(function(el){
        el.remove();
      });
    } catch(e){}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tryUnlock);
  else tryUnlock();
  setTimeout(tryUnlock, 150);
  setTimeout(tryUnlock, 500);
})();
</script>`;
    if (html.includes('</head>')) html = html.replace('</head>', hideCss + '\n</head>');
    else html = hideCss + html;
    if (html.includes('</body>')) {
      html = html.replace('</body>', autoUnlock + '\n</body>');
    } else {
      html += autoUnlock;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(html);
    return;
  }

  // API: 30-Day Speaking Course (Begzod_Speaks_9 cleaned)
  if (req.method === 'GET' && pathname === '/api/speaking-course') {
    const sFile = path.join(MEDIA_DIR, 'begzod_speaking.json');
    let lessons = [];
    if (fs.existsSync(sFile)) {
      try {
        const raw = JSON.parse(fs.readFileSync(sFile, 'utf-8'));
        lessons = (raw.lessons || []).map(v => ({
          ...v,
          cached: fs.existsSync(path.join(SPEAKING_VIDEOS_DIR, `${v.msgId}.mp4`))
        }));
      } catch {}
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, lessons }));
    return;
  }

  const streamMp4WithRange = (vp) => {
    const stat = fs.statSync(vp);
    const range = req.headers.range;
    if (range) {
      const [sStr, eStr] = range.replace(/bytes=/, '').split('-');
      const start = parseInt(sStr, 10) || 0;
      const chunkCap = Math.min(start + 8 * 1024 * 1024 - 1, stat.size - 1);
      const end = eStr ? Math.min(parseInt(eStr, 10), stat.size - 1) : chunkCap;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': (end - start) + 1,
        'Content-Type': 'video/mp4',
        'Cache-Control': 'public, max-age=86400'
      });
      fs.createReadStream(vp, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': stat.size,
        'Accept-Ranges': 'bytes',
        'Content-Type': 'video/mp4',
        'Cache-Control': 'public, max-age=86400'
      });
      fs.createReadStream(vp).pipe(res);
    }
  };

  if (req.method === 'GET' && pathname === '/api/speaking-video-status') {
    const msgId = Number(parsedUrl.searchParams.get('msgId'));
    if (!msgId || !Number.isInteger(msgId)) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Invalid msgId' }));
      return;
    }
    const videoPath = path.join(SPEAKING_VIDEOS_DIR, `${msgId}.mp4`);
    const partPath = path.join(SPEAKING_VIDEOS_DIR, `${msgId}.mp4.part`);
    if (!HAS_LOCAL_PYTHON || (fs.existsSync(videoPath) && fs.statSync(videoPath).size > 100_000)) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: true, ready: true, mbDownloaded: fs.existsSync(videoPath) ? Math.round(fs.statSync(videoPath).size / 104857.6) / 10 : 0 }));
      return;
    }
    if (!pendingSpeakingFetches.has(msgId)) {
      const script = path.join(__dirname, 'scripts', 'fetch_speaking_video.py');
      const child = spawn(PYTHON_BIN, [script, String(msgId)], { windowsHide: true });
      const p = new Promise((resolve, reject) => {
        child.on('close', (code) => {
          pendingSpeakingFetches.delete(msgId);
          if (code === 0 && fs.existsSync(videoPath)) resolve(videoPath);
          else reject(new Error('Failed'));
        });
        child.on('error', (err) => { pendingSpeakingFetches.delete(msgId); reject(err); });
      });
      pendingSpeakingFetches.set(msgId, p);
      p.catch(() => {});
    }
    let bytes = 0;
    try {
      const bytesFile = partPath + '.bytes';
      if (fs.existsSync(bytesFile)) bytes = Number(fs.readFileSync(bytesFile, 'utf-8').trim()) || 0;
      else if (fs.existsSync(partPath)) bytes = fs.statSync(partPath).size;
    } catch {}
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, ready: false, mbDownloaded: Math.round(bytes / 104857.6) / 10 }));
    return;
  }

  if (req.method === 'GET' && pathname === '/api/speaking-video') {
    const msgId = Number(parsedUrl.searchParams.get('msgId'));
    if (!msgId || !Number.isInteger(msgId)) {
      res.writeHead(400);
      res.end('Invalid msgId');
      return;
    }
    const videoPath = path.join(SPEAKING_VIDEOS_DIR, `${msgId}.mp4`);
    const ensureSpk = () => {
      if (fs.existsSync(videoPath) && fs.statSync(videoPath).size > 100_000) return Promise.resolve(videoPath);
      if (pendingSpeakingFetches.has(msgId)) return pendingSpeakingFetches.get(msgId);
      const script = path.join(__dirname, 'scripts', 'fetch_speaking_video.py');
      const child = spawn(PYTHON_BIN, [script, String(msgId)], { windowsHide: true });
      const p = new Promise((resolve, reject) => {
        child.on('close', (code) => {
          pendingSpeakingFetches.delete(msgId);
          if (code === 0 && fs.existsSync(videoPath)) resolve(videoPath);
          else reject(new Error('Failed to fetch speaking video'));
        });
        child.on('error', (err) => { pendingSpeakingFetches.delete(msgId); reject(err); });
      });
      pendingSpeakingFetches.set(msgId, p);
      return p;
    };
    ensureSpk()
      .then((vp) => {
        try {
          const spkFile = path.join(MEDIA_DIR, 'speaking_course.json');
          if (fs.existsSync(spkFile) && pendingSpeakingFetches.size < 2) {
            const raw = JSON.parse(fs.readFileSync(spkFile, 'utf-8'));
            const list = raw.lessons || [];
            const pos = list.findIndex(x => Number(x.msgId) === msgId);
            if (pos >= 0) {
              list.slice(pos + 1, pos + 3).forEach((nxt) => {
                const nid = Number(nxt && nxt.msgId);
                const nPath = path.join(SPEAKING_VIDEOS_DIR, `${nid}.mp4`);
                if (nid && !fs.existsSync(nPath) && !pendingSpeakingFetches.has(nid)) {
                  const s = path.join(__dirname, 'scripts', 'fetch_speaking_video.py');
                  const c = spawn(PYTHON_BIN, [s, String(nid)], { windowsHide: true });
                  const np = new Promise((r) => c.on('close', () => { pendingSpeakingFetches.delete(nid); r(); }));
                  pendingSpeakingFetches.set(nid, np);
                }
              });
            }
          }
        } catch {}
        streamMp4WithRange(vp);
      })
      .catch((err) => {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: String(err && err.message ? err.message : err) }));
      });
    return;
  }

  // API: Tushgan Writing (100 Task 1 + 100 Task 2)
  if (req.method === 'GET' && pathname === '/api/tushgan-writing') {
    const twFile = path.join(MEDIA_DIR, 'tushgan_writing.json');
    let data = { task1: [], task2: [] };
    if (fs.existsSync(twFile)) {
      try { data = JSON.parse(fs.readFileSync(twFile, 'utf-8')); } catch {}
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, task1: data.task1 || [], task2: data.task2 || [] }));
    return;
  }

  // API: Writing Course (32) + Listening Videos (4) + Reading Videos (8)
  if (req.method === 'GET' && pathname === '/api/courses') {
    const cFile = path.join(MEDIA_DIR, 'shahzod_courses.json');
    let writingLessons = [];
    let listeningVideos = [];
    let readingVideos = [];
    if (fs.existsSync(cFile)) {
      try {
        const raw = JSON.parse(fs.readFileSync(cFile, 'utf-8'));
        const mapCached = (arr) => (arr || []).map((v) => ({
          ...v,
          cached: !HAS_LOCAL_PYTHON || fs.existsSync(path.join(COURSE_VIDEOS_DIR, `${v.msgId}.mp4`))
        }));
        writingLessons = mapCached(raw.writingLessons);
        listeningVideos = mapCached(raw.listeningVideos);
        readingVideos = mapCached(raw.readingVideos);
      } catch {}
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, writingLessons, listeningVideos, readingVideos }));
    return;
  }

  // API: Course Video Download Status (prevents Cloudflare 524 timeouts on large 100-250MB videos)
  if (req.method === 'GET' && pathname === '/api/course-video-status') {
    const msgId = Number(parsedUrl.searchParams.get('msgId'));
    if (!msgId || !Number.isInteger(msgId)) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Invalid msgId' }));
      return;
    }
    const videoPath = path.join(COURSE_VIDEOS_DIR, `${msgId}.mp4`);
    const partPath = path.join(COURSE_VIDEOS_DIR, `${msgId}.mp4.part`);
    if (!HAS_LOCAL_PYTHON || (fs.existsSync(videoPath) && fs.statSync(videoPath).size > 100_000)) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: true, ready: true, mbDownloaded: fs.existsSync(videoPath) ? Math.round(fs.statSync(videoPath).size / 104857.6) / 10 : 0 }));
      return;
    }
    if (!pendingCourseFetches.has(msgId)) {
      const script = path.join(__dirname, 'scripts', 'fetch_course_video.py');
      const child = spawn(PYTHON_BIN, [script, String(msgId)], { windowsHide: true });
      const p = new Promise((resolve, reject) => {
        child.on('close', (code) => {
          pendingCourseFetches.delete(msgId);
          if (code === 0 && fs.existsSync(videoPath)) resolve(videoPath);
          else reject(new Error('Failed'));
        });
        child.on('error', (err) => { pendingCourseFetches.delete(msgId); reject(err); });
      });
      pendingCourseFetches.set(msgId, p);
      p.catch(() => {});
    }
    let bytes = 0;
    try {
      const bytesFile = partPath + '.bytes';
      if (fs.existsSync(bytesFile)) bytes = Number(fs.readFileSync(bytesFile, 'utf-8').trim()) || 0;
      else if (fs.existsSync(partPath)) bytes = fs.statSync(partPath).size;
    } catch {}
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, ready: false, mbDownloaded: Math.round(bytes / 104857.6) / 10 }));
    return;
  }

  // API: Stream Course MP4 video (downloads on demand from Telegram and caches locally)
  if (req.method === 'GET' && pathname === '/api/course-video') {
    const msgId = Number(parsedUrl.searchParams.get('msgId'));
    if (!msgId || !Number.isInteger(msgId)) {
      res.writeHead(400);
      res.end('Invalid msgId');
      return;
    }
    const videoPath = path.join(COURSE_VIDEOS_DIR, `${msgId}.mp4`);
    if (!fs.existsSync(videoPath) && !HAS_LOCAL_PYTHON) {
      proxyRemoteMedia(req, res, `${MEDIA_RELEASE_BASE}/cv_${msgId}.mp4`, 'video/mp4');
      return;
    }
    const ensureCourseVideo = () => {
      if (fs.existsSync(videoPath) && fs.statSync(videoPath).size > 100_000) {
        return Promise.resolve(videoPath);
      }
      if (pendingCourseFetches.has(msgId)) return pendingCourseFetches.get(msgId);
      const p = new Promise((resolve, reject) => {
        const script = path.join(__dirname, 'scripts', 'fetch_course_video.py');
        const child = spawn(PYTHON_BIN, [script, String(msgId)], { windowsHide: true });
        child.on('close', (code) => {
          pendingCourseFetches.delete(msgId);
          if (code === 0 && fs.existsSync(videoPath)) resolve(videoPath);
          else reject(new Error('Failed to fetch course video #' + msgId));
        });
        child.on('error', (err) => {
          pendingCourseFetches.delete(msgId);
          reject(err);
        });
      });
      pendingCourseFetches.set(msgId, p);
      return p;
    };

    ensureCourseVideo()
      .then((vp) => {
        // Background prefetch next course video in Writing list
        try {
          const cFile = path.join(MEDIA_DIR, 'shahzod_courses.json');
          if (fs.existsSync(cFile) && pendingCourseFetches.size < 2) {
            const raw = JSON.parse(fs.readFileSync(cFile, 'utf-8'));
            const all = [...(raw.writingLessons || []), ...(raw.listeningVideos || []), ...(raw.readingVideos || [])];
            const pos = all.findIndex(x => Number(x.msgId) === msgId);
            if (pos >= 0 && all[pos + 1]) {
              const nid = Number(all[pos + 1].msgId);
              const nPath = path.join(COURSE_VIDEOS_DIR, `${nid}.mp4`);
              if (nid && !fs.existsSync(nPath) && !pendingCourseFetches.has(nid)) {
                const s = path.join(__dirname, 'scripts', 'fetch_course_video.py');
                const c = spawn(PYTHON_BIN, [s, String(nid)], { windowsHide: true });
                const np = new Promise((r) => c.on('close', () => { pendingCourseFetches.delete(nid); r(); }));
                pendingCourseFetches.set(nid, np);
              }
            }
          }
        } catch {}

        streamMp4WithRange(vp);
      })
      .catch((err) => {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: String(err && err.message ? err.message : err) }));
      });
    return;
  }

  // API: Podcasts (100 TED videos) & Articles (100 English articles)
  if (req.method === 'GET' && pathname === '/api/media-library') {
    let videos = [];
    let articles = [];
    const tedFile = path.join(MEDIA_DIR, 'ted_index.json');
    const artFile = path.join(MEDIA_DIR, 'articles_index.json');
    if (fs.existsSync(tedFile)) {
      try {
        videos = JSON.parse(fs.readFileSync(tedFile, 'utf-8')).map(v => ({
          ...v,
          cached: !HAS_LOCAL_PYTHON || fs.existsSync(path.join(VIDEOS_DIR, `${v.msgId}.mp4`))
        }));
      } catch {}
    }
    if (fs.existsSync(artFile)) {
      try {
        articles = JSON.parse(fs.readFileSync(artFile, 'utf-8'));
      } catch {}
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, videos, articles }));
    return;
  }

  // API: TED Video Download Status (prevents browser timeout while downloading from Telegram)
  if (req.method === 'GET' && pathname === '/api/ted-video-status') {
    const msgId = Number(parsedUrl.searchParams.get('msgId'));
    if (!msgId || !Number.isInteger(msgId)) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Invalid msgId' }));
      return;
    }
    const videoPath = path.join(VIDEOS_DIR, `${msgId}.mp4`);
    const partPath = path.join(VIDEOS_DIR, `${msgId}.mp4.part`);
    if (!HAS_LOCAL_PYTHON || (fs.existsSync(videoPath) && fs.statSync(videoPath).size > 50_000)) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: true, ready: true, mbDownloaded: fs.existsSync(videoPath) ? Math.round(fs.statSync(videoPath).size / 104857.6) / 10 : 0 }));
      return;
    }
    if (!pendingVideoFetches.has(msgId)) {
      const script = path.join(__dirname, 'scripts', 'fetch_ted_video.py');
      const child = spawn(PYTHON_BIN, [script, String(msgId)], { windowsHide: true });
      const p = new Promise((resolve, reject) => {
        child.on('close', (code) => {
          pendingVideoFetches.delete(msgId);
          if (code === 0 && fs.existsSync(videoPath)) resolve(videoPath);
          else reject(new Error('Failed'));
        });
        child.on('error', (err) => { pendingVideoFetches.delete(msgId); reject(err); });
      });
      pendingVideoFetches.set(msgId, p);
      p.catch(() => {});
    }
    let bytes = 0;
    try {
      const bytesFile = partPath + '.bytes';
      if (fs.existsSync(bytesFile)) bytes = Number(fs.readFileSync(bytesFile, 'utf-8').trim()) || 0;
      else if (fs.existsSync(partPath)) bytes = fs.statSync(partPath).size;
    } catch {}
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, ready: false, mbDownloaded: Math.round(bytes / 104857.6) / 10 }));
    return;
  }

  // API: Stream TED MP4 video (downloads on demand from @ted_talks_daily and caches locally)
  if (req.method === 'GET' && pathname === '/api/ted-video') {
    const msgId = Number(parsedUrl.searchParams.get('msgId'));
    if (!msgId || !Number.isInteger(msgId)) {
      res.writeHead(400);
      res.end('Invalid msgId');
      return;
    }
    const videoPath = path.join(VIDEOS_DIR, `${msgId}.mp4`);
    if (!fs.existsSync(videoPath) && !HAS_LOCAL_PYTHON) {
      proxyRemoteMedia(req, res, `${MEDIA_RELEASE_BASE}/ted_${msgId}.mp4`, 'video/mp4');
      return;
    }
    const ensureVideo = () => {
      if (fs.existsSync(videoPath) && fs.statSync(videoPath).size > 50_000) {
        return Promise.resolve(videoPath);
      }
      if (pendingVideoFetches.has(msgId)) return pendingVideoFetches.get(msgId);
      const p = new Promise((resolve, reject) => {
        const script = path.join(__dirname, 'scripts', 'fetch_ted_video.py');
        const child = spawn(PYTHON_BIN, [script, String(msgId)], { windowsHide: true });
        child.on('close', (code) => {
          pendingVideoFetches.delete(msgId);
          if (code === 0 && fs.existsSync(videoPath)) resolve(videoPath);
          else reject(new Error('Failed to fetch TED video #' + msgId));
        });
        child.on('error', (err) => {
          pendingVideoFetches.delete(msgId);
          reject(err);
        });
      });
      pendingVideoFetches.set(msgId, p);
      return p;
    };

    ensureVideo()
      .then((vp) => {
        // Trigger background pre-fetch of next 2 TED videos so switching podcasts feels instant
        try {
          const tedIdxPath = path.join(MEDIA_DIR, 'ted_index.json');
          if (fs.existsSync(tedIdxPath) && pendingVideoFetches.size < 2) {
            const list = JSON.parse(fs.readFileSync(tedIdxPath, 'utf-8'));
            const pos = list.findIndex(x => Number(x.msgId) === msgId);
            if (pos >= 0) {
              const nextIds = list.slice(pos + 1, pos + 3).map(x => Number(x.msgId)).filter(Boolean);
              nextIds.forEach((nid) => {
                const nPath = path.join(VIDEOS_DIR, `${nid}.mp4`);
                if (!fs.existsSync(nPath) && !pendingVideoFetches.has(nid)) {
                  const s = path.join(__dirname, 'scripts', 'fetch_ted_video.py');
                  const c = spawn(PYTHON_BIN, [s, String(nid)], { windowsHide: true });
                  const np = new Promise((r) => c.on('close', () => { pendingVideoFetches.delete(nid); r(); }));
                  pendingVideoFetches.set(nid, np);
                }
              });
            }
          }
        } catch {}

        streamMp4WithRange(vp);
      })
      .catch((err) => {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      });
    return;
  }

  // API: Real time-synced WebVTT Subtitles for TED & Course videos (cached via faster-whisper)
  if (req.method === 'GET' && pathname === '/api/ted-vtt') {
    const msgId = Number(parsedUrl.searchParams.get('msgId'));
    const rawKind = (parsedUrl.searchParams.get('kind') || 'videos').trim();
    const kind = ['videos', 'course_videos', 'speaking_videos'].includes(rawKind) ? rawKind : 'videos';
    if (!msgId || !Number.isInteger(msgId)) {
      res.writeHead(400);
      res.end('Invalid msgId');
      return;
    }
    const prefix = kind === 'videos' ? '' : `${kind}_`;
    const vttKey = `${kind}:${msgId}`;
    const vttPath = path.join(SUBS_DIR, `${prefix}${msgId}.vtt`);
    const dirMap = { videos: VIDEOS_DIR, course_videos: COURSE_VIDEOS_DIR, speaking_videos: SPEAKING_VIDEOS_DIR };
    const videoPath = path.join(dirMap[kind], `${msgId}.mp4`);

    const ensureVtt = () => {
      if (fs.existsSync(vttPath) && fs.statSync(vttPath).size > 40) {
        return Promise.resolve({ vtt: fs.readFileSync(vttPath, 'utf-8'), pending: false });
      }
      if (!fs.existsSync(videoPath)) {
        return Promise.resolve({ vtt: 'WEBVTT\n\n', pending: true });
      }
      if (pendingVttFetches.has(vttKey)) return pendingVttFetches.get(vttKey);
      const p = new Promise((resolve) => {
        const script = path.join(__dirname, 'scripts', 'generate_ted_vtt.py');
        const child = spawn(PYTHON_BIN, [script, String(msgId), kind], { windowsHide: true });
        child.on('close', () => {
          pendingVttFetches.delete(vttKey);
          if (fs.existsSync(vttPath)) resolve({ vtt: fs.readFileSync(vttPath, 'utf-8'), pending: false });
          else resolve({ vtt: 'WEBVTT\n\n', pending: false });
        });
        child.on('error', () => {
          pendingVttFetches.delete(vttKey);
          resolve({ vtt: 'WEBVTT\n\n', pending: false });
        });
      });
      pendingVttFetches.set(vttKey, p);
      return p;
    };

    ensureVtt().then(({ vtt, pending }) => {
      res.writeHead(200, {
        'Content-Type': 'text/vtt; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Vtt-Pending': pending ? '1' : '0'
      });
      res.end(vtt);
    });
    return;
  }

  // API: Instant English -> Uzbek word/phrase translation for Article double-click
  if (req.method === 'GET' && pathname === '/api/translate') {
    const word = (parsedUrl.searchParams.get('word') || '').trim().slice(0, 120);
    if (!word) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Missing word' }));
      return;
    }
    const key = word.toLowerCase();
    if (translateCache.has(key)) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, word, translation: translateCache.get(key) }));
      return;
    }
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=uz&dt=t&q=${encodeURIComponent(word)}`;
    https.get(url, (gRes) => {
      let raw = '';
      gRes.on('data', c => { raw += c; });
      gRes.on('end', () => {
        try {
          const parsed = JSON.parse(raw);
          const tr = Array.isArray(parsed?.[0]) ? parsed[0].map(x => x[0]).join('') : word;
          translateCache.set(key, tr);
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, word, translation: tr }));
        } catch {
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, word, translation: word }));
        }
      });
    }).on('error', () => {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, word, translation: word }));
    });
    return;
  }

  // API: Save uploaded Listening MP3/WAV/M4A directly to /audio (admin only)
  if (req.method === 'POST' && pathname === '/api/upload-audio') {
    if (!isAdminAuthorized(req)) {
      res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Admin ruxsati kerak.' }));
      return;
    }
    const testId = (parsedUrl.searchParams.get('testId') || '').trim();
    const rawExt = (parsedUrl.searchParams.get('ext') || 'mp3').toLowerCase().replace(/[^a-z0-9]/g, '');
    const ext = ['mp3', 'm4a', 'wav', 'ogg'].includes(rawExt) ? rawExt : 'mp3';

    let fileBase = 'day-01';
    const m = /^C(1[2-9])_T([1-4])$/i.exec(testId);
    if (m) {
      const b = Number(m[1]);
      const t = Number(m[2]);
      if (b <= 16) {
        const d = (b - 12) * 4 + t;
        fileBase = `day-${String(d).padStart(2, '0')}`;
      } else {
        fileBase = `c${b}-t${t}`;
      }
    }

    const targetPath = path.join(AUDIO_DIR, `${fileBase}.${ext}`);
    const writeStream = fs.createWriteStream(targetPath);

    req.pipe(writeStream);
    writeStream.on('finish', () => {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, fileBase, url: `/audio/${fileBase}.${ext}` }));
    });
    writeStream.on('error', (err) => {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const relLow = relPath.toLowerCase();
  const isBlockedStatic =
    relLow.startsWith('data/') ||
    relLow.startsWith('scripts/') ||
    relLow.startsWith('ai_repos/') ||
    relLow.startsWith('.git') ||
    relLow.startsWith('.github') ||
    relLow === 'server.mjs' ||
    relLow === 'package.json' ||
    relLow === 'render.yaml' ||
    relLow === 'dockerfile' ||
    relLow.endsWith('.bat') ||
    relLow.endsWith('.vbs') ||
    relLow.endsWith('.py') ||
    relLow.endsWith('.env');

  if (isBlockedStatic) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  const filePath = path.resolve(__dirname, relPath);

  if (!filePath.startsWith(__dirname + path.sep) && filePath !== path.join(__dirname, 'index.html')) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      if (pathname.startsWith('/audio/') && !HAS_LOCAL_PYTHON) {
        proxyRemoteMedia(req, res, `${MEDIA_RELEASE_BASE}/aud_${encodeURIComponent(path.basename(filePath))}`, 'audio/mpeg');
        return;
      }
      const indexFallback = path.join(__dirname, 'index.html');
      if (!path.extname(filePath) && fs.existsSync(indexFallback)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(indexFallback).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    // Byte-Range streaming support for 30-minute IELTS Listening MP3 audio files
    const range = req.headers.range;
    if (range && contentType.startsWith('audio/')) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
      if (start >= stat.size || end >= stat.size) {
        res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': contentType
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stat.size,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filePath).pipe(res);
  });
});

const HOST = process.env.HOST || '0.0.0.0';
server.listen(PORT, HOST, () => {
  console.log(`BandLume.Ai IELTS 20-Day Marathon running at http://${HOST}:${PORT}`);
});
