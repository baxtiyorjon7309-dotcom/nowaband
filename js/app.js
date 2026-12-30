import { I18N } from './i18n.js';
import { TOTAL_FULL_TESTS, FULL_TESTS, getFullTest, rawToBand } from './curriculumData.js';
import { LISTENING_TESTS, READING_TESTS, PARAPHRASE_PAIRS, COHORT_PEERS } from './practiceData.js';
import { getCdiExam } from './cdiExamData.js';
import { renderVocabGamesView, handleVocabAction, initVocabCanvas, stopVocabTimers } from './vocabGames.js';
import { animateViewTransition, animateOverlayEnter, animateToast, resetMotionOverlayKey, initMotionInteractions } from './motionFx.js';

const REQUIRE_AUTH = true; // Login gate enabled (Name + Phone Number)
const STORAGE_KEY = 'novaband_100_tests_state_v1';
const AUTH_TOKEN_KEY = 'novaband_auth_token';
const AUTH_USER_KEY = 'novaband_auth_user';

function loadAuthUser() {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

let authState = {
  user: loadAuthUser(),
  token: localStorage.getItem(AUTH_TOKEN_KEY) || '',
  tab: 'register', // register | login
  error: '',
  loading: false
};

function saveAuthSession(token, user) {
  authState.token = token;
  authState.user = user;
  authState.error = '';
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
}

function clearAuthSession() {
  authState.token = '';
  authState.user = null;
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
}

async function verifyAuthSession() {
  if (!authState.token) return;
  try {
    const res = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${authState.token}` } });
    const json = await res.json();
    if (res.ok && json && json.ok && json.user) {
      authState.user = json.user;
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(json.user));
    } else {
      clearAuthSession();
    }
  } catch {
    // keep local session if offline
  }
  render();
}

function createInitialState() {
  return {
    lang: 'uz',
    uiTheme: 'light',
    sidebarCollapsed: false,
    view: 'home', // home | listening | reading | paraphrase | leaderboard
    listenNum: 1,
    readNum: 1,
    listenRange: 0,
    readRange: 0,
    testsRange: 0,
    listenMode: 'cdi', // 'cdi' | 'drill'
    readMode: 'cdi',   // 'cdi' | 'drill'
    readFontSize: 15,
    reviewMode: false,
    xp: 650,
    streak: 1,
    startBand: 5.5,
    testProgress: {}, // e.g. T001: { listenDone: true, listenBand: "7.0", readDone: true, readBand: "6.5" }
    bandHistory: [{ label: 'Start', listen: 5.5, read: 5.5 }],
    errors: [
      {
        id: 'seed_err_l1',
        testId: 'T001',
        skill: 'listening',
        section: 'Full Test 1 (Listening)',
        qType: 'Part 1 Numbers',
        prompt: 'Midweek ticket price per adult (£)',
        yourAnswer: '34',
        correctAnswer: '27',
        cause: null,
        note: '',
        resolved: false
      }
    ],
    masteredPairs: ['PP1', 'PP2'],
    savedVocab: [],
    leaderboardTab: 'jump',
    errorTab: 'pending',
    errorSkillFilter: 'all'
  };
}

let state = loadState();
let audioByTest = {};
let testsManifest = { listening: [], reading: [], realListeningCount: 0, realReadingCount: 0 };
let mediaLibrary = { videos: [], articles: [] };
let courseLibrary = { writingLessons: [], listeningVideos: [], readingVideos: [] };
let speakingCourse = { lessons: [], loaded: false };
let tushganWriting = { task1: [], task2: [], loaded: false };
let wpState = { taskType: 'task1', num: 1, essay: '', eval: null, loading: false, timerSec: 1200, timerRunning: false };
let wpTimerId = null;
let fullMock = { open: false, stage: 'intro', testNum: 1, lAnswers: {}, rAnswers: {}, wEssay: '', wPrompt: '', timerSec: 1800, timerId: null, result: null, loading: false };
let activePodcastNum = 1;
let activeArticleNum = 1;
let videoSpeed = 1.0;
let videoSubtitlesOn = true;
let syncStatus = null;
let realMockOverlay = { open: false, skill: 'listening', num: 1, url: '' };
let articleOverlay = { open: false, num: 1, mode: 'read', text: '', result: null, retellSec: 45, retellRunning: false };
let articleRetellTimerId = null;
let podcastOverlay = { open: false, num: 1, mode: 'video', chunks: [], chunkIdx: 0, loadingSubs: false, typedCount: 0, wrongFlash: false };
let courseOverlay = { open: false, category: 'writing', idx: 0 };
let chatState = { messages: [], topic: 'All', composeTopic: 'Umumiy', draft: '', sending: false, loaded: false };
let chatPollId = null;
let scriptStopAt = null;
let scriptMonitorId = null;

function stopScriptMonitor() {
  if (scriptMonitorId) {
    clearInterval(scriptMonitorId);
    scriptMonitorId = null;
  }
  scriptStopAt = null;
}

function getChunkTargetChars(chunk) {
  if (!chunk || !chunk.text) return [];
  return chunk.text.replace(/[^a-zA-Z0-9']/g, '').split('');
}

function startScriptStopInterval(vidEl, endAt) {
  if (scriptMonitorId) {
    clearInterval(scriptMonitorId);
    scriptMonitorId = null;
  }
  scriptStopAt = endAt;
  scriptMonitorId = setInterval(() => {
    if (!vidEl.isConnected || scriptStopAt === null || podcastOverlay.mode !== 'script') {
      stopScriptMonitor();
      return;
    }
    if (vidEl.currentTime >= scriptStopAt) {
      vidEl.pause();
      stopScriptMonitor();
    }
  }, 30);
}

function getChunkBounds(chunk) {
  const rawStart = Number(chunk?.start) || 0;
  const rawEnd = Number(chunk?.end) || (rawStart + 2.5);
  const startAt = Math.max(0, rawStart - 0.12);
  const endAt = Math.max(startAt + 1.0, rawEnd + 0.35);
  return { startAt, endAt };
}

function playCurrentScriptChunk() {
  const chunk = podcastOverlay.chunks && podcastOverlay.chunks[podcastOverlay.chunkIdx];
  const vidEl = document.getElementById('ted-video-player');
  if (!chunk || !vidEl) return;
  stopScriptMonitor();
  const { startAt, endAt } = getChunkBounds(chunk);
  scriptStopAt = endAt;
  vidEl.playbackRate = videoSpeed;

  const startMonitorAndPlay = () => {
    if (!vidEl.isConnected || scriptStopAt !== endAt) return;
    if (Math.abs((vidEl.currentTime || 0) - startAt) > 0.35) {
      try { vidEl.currentTime = startAt; } catch {}
    }
    vidEl.play().catch(() => {});
    startScriptStopInterval(vidEl, endAt);
  };

  if (vidEl.readyState < 1) {
    vidEl.addEventListener('loadedmetadata', () => {
      if (!vidEl.isConnected || scriptStopAt !== endAt) return;
      let started = false;
      const runOnce = () => {
        if (started) return;
        started = true;
        startMonitorAndPlay();
      };
      vidEl.addEventListener('seeked', runOnce, { once: true });
      try { vidEl.currentTime = startAt; } catch {}
      setTimeout(runOnce, 220);
    }, { once: true });
    return;
  }

  if (Math.abs((vidEl.currentTime || 0) - startAt) > 0.18) {
    let started = false;
    const runOnce = () => {
      if (started) return;
      started = true;
      startMonitorAndPlay();
    };
    vidEl.addEventListener('seeked', runOnce, { once: true });
    try { vidEl.currentTime = startAt; } catch {}
    setTimeout(runOnce, 220);
  } else {
    startMonitorAndPlay();
  }
}

function renderDictationBarHtml() {
  const uz = state.lang === 'uz';
  if (podcastOverlay.loadingSubs) {
    return `<div style="font-size:13px;color:#cbd5e1;">${uz ? 'Subtitrlar tayyorlanmoqda...' : 'Loading subtitles...'}</div>`;
  }
  const chunk = podcastOverlay.chunks && podcastOverlay.chunks[podcastOverlay.chunkIdx];
  if (!chunk) {
    return `<div style="font-size:13px;color:#94a3b8;">${uz ? 'Subtitr topilmadi' : 'No transcript'}</div>`;
  }
  const words = chunk.text.split(/\s+/).filter(Boolean);
  let charCursor = 0;
  const wordsHtml = words.map(w => {
    const chars = w.split('');
    const inner = chars.map(ch => {
      if (/[a-zA-Z0-9']/.test(ch)) {
        const idx = charCursor++;
        const isDone = idx < podcastOverlay.typedCount;
        const isCur = idx === podcastOverlay.typedCount;
        const cls = isDone ? 'done' : (isCur ? (podcastOverlay.wrongFlash ? 'current wrong' : 'current') : '');
        return `<span class="dict-letter ${cls}">${isDone ? ch : ''}</span>`;
      }
      return `<span class="dict-punct">${ch}</span>`;
    }).join('');
    return `<span class="dict-word">${inner}</span>`;
  }).join('');

  return `
    <div class="dict-words-row">${wordsHtml}</div>
    <div style="display:flex;align-items:center;gap:12px;font-size:11.5px;color:#94a3b8;">
      <span>${podcastOverlay.chunkIdx + 1} / ${podcastOverlay.chunks.length}</span>
      <span>•</span>
      <button data-action="pod-play-chunk" style="cursor:pointer;background:rgba(255,255,255,0.12);border:none;color:#d8fa4c;padding:3px 10px;border-radius:99px;font-weight:700;font-size:11.5px;">↺ ${uz ? 'Qayta eshitish (Tab)' : 'Replay (Tab)'}</button>
      <button data-action="pod-next-chunk" style="cursor:pointer;background:transparent;border:1px solid rgba(255,255,255,0.2);color:#cbd5e1;padding:2px 9px;border-radius:99px;font-size:11.5px;">${uz ? 'Keyingi →' : 'Skip →'}</button>
    </div>
  `;
}

function updateDictationBarDom() {
  const bar = document.getElementById('pod-dictation-bar');
  if (bar) bar.innerHTML = renderDictationBarHtml();
}

function parseVttTime(ts) {
  const clean = String(ts || '').trim().split(/\s+/)[0].replace(',', '.');
  const parts = clean.split(':');
  if (parts.length === 3) return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + parseFloat(parts[2]);
  if (parts.length === 2) return Number(parts[0]) * 60 + parseFloat(parts[1]);
  return 0;
}

function parseVttCues(vttText) {
  const lines = String(vttText || '').replace(/\r/g, '').split('\n');
  const cues = [];
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i].trim();
    if (ln.includes('-->')) {
      const [sStr, eStr] = ln.split('-->').map(x => x.trim());
      const start = parseVttTime(sStr);
      const end = parseVttTime(eStr);
      const txtLines = [];
      let j = i + 1;
      while (j < lines.length && lines[j].trim() !== '') {
        txtLines.push(lines[j].trim());
        j++;
      }
      const text = txtLines.join(' ').replace(/\s+/g, ' ').trim();
      if (text) cues.push({ start, end: Math.max(end, start + 0.6), text });
      i = j;
    }
  }
  return cues;
}

function parseVttToFiveWordChunks(vttText) {
  const cues = parseVttCues(vttText);
  const chunks = [];
  for (const cue of cues) {
    const words = cue.text.split(' ').filter(Boolean);
    if (words.length <= 8) {
      chunks.push({ start: cue.start, end: cue.end, text: words.join(' ') });
    } else {
      const dur = cue.end - cue.start;
      for (let k = 0; k < words.length; k += 5) {
        const slice = words.slice(k, k + 5);
        const cStart = cue.start + (k / words.length) * dur;
        const cEnd = cue.start + (Math.min(words.length, k + 5) / words.length) * dur;
        chunks.push({ start: cStart, end: Math.max(cEnd, cStart + 0.8), text: slice.join(' ') });
      }
    }
  }
  return chunks;
}

function attachLiveSubtitles(vidEl, boxId, vttUrl) {
  if (!vidEl) return;
  let cues = [];
  let loading = true;

  const updateBox = () => {
    const box = document.getElementById(boxId);
    if (!box) return;
    if (!videoSubtitlesOn) {
      box.style.display = 'none';
      return;
    }
    if (loading) {
      box.style.display = 'block';
      box.textContent = state.lang === 'uz' ? '⏳ Subtitrlar tayyorlanmoqda...' : '⏳ Generating subtitles...';
      return;
    }
    const t = vidEl.currentTime || 0;
    const hit = cues.find(c => t >= c.start && t <= c.end + 0.15);
    if (hit) {
      box.style.display = 'block';
      box.textContent = hit.text;
    } else {
      box.style.display = 'none';
    }
  };

  vidEl.addEventListener('timeupdate', updateBox);
  vidEl.addEventListener('seeked', updateBox);
  vidEl._updateLiveSub = updateBox;

  const fetchVtt = async () => {
    if (!vidEl.isConnected) return;
    try {
      const res = await fetch(vttUrl);
      const pending = res.headers.get('X-Vtt-Pending') === '1';
      const txt = await res.text();
      if (!vidEl.isConnected) return;
      if (pending) {
        setTimeout(fetchVtt, 2000);
        return;
      }
      cues = parseVttCues(txt);
      loading = false;
      updateBox();
    } catch {
      loading = false;
      updateBox();
    }
  };
  updateBox();
  fetchVtt();
}

async function loadPodcastScriptChunks(msgId) {
  podcastOverlay.loadingSubs = true;
  render();
  try {
    const res = await fetch(`/api/ted-vtt?msgId=${msgId}`);
    if (res.headers.get('X-Vtt-Pending') === '1') {
      setTimeout(() => {
        if (podcastOverlay.open && podcastOverlay.mode === 'script') loadPodcastScriptChunks(msgId);
      }, 2000);
      return;
    }
    const txt = await res.text();
    podcastOverlay.chunks = parseVttToFiveWordChunks(txt);
    podcastOverlay.chunkIdx = 0;
    podcastOverlay.typedCount = 0;
    podcastOverlay.wrongFlash = false;
  } catch {
    podcastOverlay.chunks = [];
  }
  podcastOverlay.loadingSubs = false;
  render();
  setTimeout(() => playCurrentScriptChunk(), 180);
}

async function refreshMediaLibrary() {
  try {
    const res = await fetch('/api/media-library');
    const json = await res.json();
    if (json && json.ok) {
      mediaLibrary = { videos: json.videos || [], articles: json.articles || [] };
      if (state.view === 'podcasts' || state.view === 'articles') render();
    }
  } catch {}
}

async function refreshCourseLibrary() {
  try {
    const res = await fetch('/api/courses');
    const json = await res.json();
    if (json && json.ok) {
      courseLibrary = {
        writingLessons: json.writingLessons || [],
        listeningVideos: json.listeningVideos || [],
        readingVideos: json.readingVideos || []
      };
      if (['listening', 'reading'].includes(state.view)) render();
    }
  } catch {}
}

async function refreshTushganWriting() {
  try {
    const res = await fetch('/api/tushgan-writing');
    const json = await res.json();
    if (json && json.ok) {
      tushganWriting = { task1: json.task1 || [], task2: json.task2 || [], loaded: true };
      if (state.view === 'writingPractice') render();
    }
  } catch {}
}

async function refreshSpeakingCourse() {
  try {
    const res = await fetch('/api/speaking-course');
    const json = await res.json();
    if (json && json.ok) {
      speakingCourse = { lessons: json.lessons || [], loaded: true };
      if (state.view === 'speakingCourse') render();
    }
  } catch {}
}

function getDueSrsWords() {
  const now = Date.now();
  return (state.vocab || []).filter(w => !w.nextReviewAt || Number(w.nextReviewAt) <= now);
}

function getTopWeaknesses() {
  const stats = state.weaknessStats || {};
  const entries = Object.entries(stats)
    .map(([qType, s]) => ({
      qType,
      attempts: Number(s.attempts || 0),
      wrong: Number(s.wrong || 0),
      skill: s.skill || 'reading',
      pct: s.attempts ? Math.round((s.wrong / s.attempts) * 100) : 0
    }))
    .filter(x => x.wrong > 0)
    .sort((a, b) => b.wrong - a.wrong || b.pct - a.pct);
  return entries.slice(0, 3);
}

let listenAnswers = {};
let listenGraded = null;
let readAnswers = {};
let readGraded = null;
let readingTimerId = null;
let readingSecondsLeft = 1200;
let ttsSpeaking = false;

let duel = {
  mode: 'duel',
  running: false,
  seconds: 60,
  timerId: null,
  selectedQ: null,
  matchedIds: [],
  combo: 0,
  score: 0,
  flashIdx: 0,
  flipped: false
};

let cdiExam = {
  open: false,
  skill: 'listening',
  testId: 'C12_T1',
  part: 1,
  currentQ: 1,
  answers: {},
  flagged: {},
  theme: 'standard',
  size: 'regular',
  secondsLeft: 1800,
  timerId: null,
  graded: null,
  splitLeftPct: 50
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    return { ...createInitialState(), ...JSON.parse(raw) };
  } catch {
    return createInitialState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function t() {
  return I18N[state.lang];
}

function showToast(msg) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast-banner';
  el.textContent = msg;
  root.innerHTML = '';
  root.appendChild(el);
  animateToast(el);
  setTimeout(() => { if (el.parentNode) el.remove(); }, 3500);
}

async function refreshAudioManifest(isInitial = false) {
  try {
    const [aRes, mRes] = await Promise.all([
      fetch('/api/audio-manifest'),
      fetch('/api/tests-manifest').catch(() => null)
    ]);
    const json = await aRes.json();
    if (mRes && mRes.ok) {
      const mJson = await mRes.json();
      if (mJson && mJson.ok) testsManifest = mJson;
    }
    if (json && json.ok) {
      const activeObj = getFullTest(state.listenNum || 1);
      const activeKey = activeObj.internalAudioKey || activeObj.id;
      const prevHad = Boolean(audioByTest[activeKey]);
      audioByTest = json.audioByTest || {};
      syncStatus = json.syncStatus || null;
      const nowHas = Boolean(audioByTest[activeKey]);

      if (isInitial || (state.view !== 'listening' && state.view !== 'reading') || (!prevHad && nowHas)) {
        const p = document.getElementById('real-mp3-player');
        const isPlaying = p && !p.paused;
        const activeEl = document.activeElement;
        const isTyping = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'SELECT');
        if (!isPlaying && !isTyping) render();
      }
      if (syncStatus && syncStatus.state === 'downloading') {
        setTimeout(() => refreshAudioManifest(false), 6000);
      }
    }
  } catch {
    audioByTest = {};
  }
}

function getAudioForTestNum(num) {
  const obj = getFullTest(num);
  if (obj.internalAudioKey && audioByTest[obj.internalAudioKey]) {
    return audioByTest[obj.internalAudioKey];
  }
  const fallbackIdx = ((Math.max(1, Number(num) || 1) - 1) % 32) + 1;
  const fb = getFullTest(fallbackIdx);
  return (fb.internalAudioKey && audioByTest[fb.internalAudioKey]) || null;
}

function getTestObj(testRef) {
  if (typeof testRef === 'number') return getFullTest(testRef);
  const m = /^T?(\d+)$/i.exec(String(testRef || ''));
  if (m) return getFullTest(Number(m[1]));
  return FULL_TESTS.find(x => x.id === testRef) || FULL_TESTS[0];
}

function getPendingErrors(skillFilter = 'all') {
  return state.errors.filter(e => !e.resolved && (skillFilter === 'all' || e.skill === skillFilter));
}

function getLatestBands() {
  const last = state.bandHistory[state.bandHistory.length - 1] || { listen: 5.5, read: 5.5 };
  const avg = Math.round(((last.listen + last.read) / 2) * 2) / 2;
  return { listen: last.listen, read: last.read, avg };
}

function getSkillCompletedCount(skill) {
  let c = 0;
  for (const tst of FULL_TESTS) {
    const tp = state.testProgress[tst.id];
    if (tp && (skill === 'listening' ? tp.listenDone : tp.readDone)) c++;
  }
  return c;
}

const ICONS = {
  headphones: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>`,
  book: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
  grid: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`,
  layers: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
  target: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>`,
  zap: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  award: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>`,
  sun: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
  moon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`
};

// ============================================================================
// COLLAPSIBLE VERTICAL LEFT SIDEBAR (APPLE / NOVACORE)
// ============================================================================
function renderSidebar() {
  const tr = t();
  const uz = state.lang === 'uz';
  const bands = getLatestBands();
  const lNum = state.listenNum || 1;
  const collapsed = Boolean(state.sidebarCollapsed);

  const videoIcon = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>`;
  const articleIcon = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`;

  const penIcon = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`;
  const micIcon = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>`;
  const chatIcon = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
  const navItems = [
    { id: 'home', label: tr.nav.home, icon: ICONS.grid },
    { id: 'listening', label: `${tr.nav.listening} (100)`, icon: ICONS.headphones },
    { id: 'reading', label: `${tr.nav.reading} (100)`, icon: ICONS.book },
    { id: 'writingPractice', label: uz ? 'Writing Mashq (200)' : 'Writing Practice (200)', icon: penIcon },
    { id: 'podcasts', label: 'Podcasts (100)', icon: videoIcon },
    { id: 'articles', label: 'Articles (100)', icon: articleIcon },
    { id: 'vocabGames', label: uz ? "So'z O'yinlari (6)" : 'Vocab Drills (6)', icon: ICONS.layers },
    { id: 'chat', label: uz ? 'Muhokama' : 'Discuss', icon: chatIcon },
    { id: 'leaderboard', label: tr.nav.leaderboard, icon: ICONS.award }
  ];

  return `
    <aside class="apple-sidebar ${collapsed ? 'collapsed' : ''}">
      <button data-action="toggle-sidebar" class="sidebar-toggle-btn" title="${uz ? 'Menyuni yashirish / ochish' : 'Hide / Show menu'}">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/><path d="m15 15-3-3 3-3"/></svg>
        <span class="sb-label">${collapsed ? '' : (uz ? 'Menyuni yashirish' : 'Hide menu')}</span>
      </button>

      <div style="display:flex;align-items:center;gap:10px;padding:8px 10px 10px;cursor:pointer;" data-action="go-view" data-view="home">
        <div style="width:30px;height:30px;border-radius:9px;background:var(--lime);color:#111827;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;flex-shrink:0;">✦</div>
        <div class="sb-brand-meta">
          <div style="font-weight:700;font-size:14.5px;letter-spacing:-0.02em;color:#fff;">NOVABAND</div>
          <div style="font-size:11px;color:rgba(248,250,252,0.62);">L ${bands.listen.toFixed(1)} • R ${bands.read.toFixed(1)}</div>
        </div>
      </div>

      ${navItems.map(item => `
        <button class="sidebar-item ${state.view === item.id ? 'active' : ''}" data-action="go-view" data-view="${item.id}">
          <span style="display:inline-flex;flex-shrink:0;">${item.icon}</span>
          <span class="sb-label">${item.label}</span>
        </button>
      `).join('')}

      <button class="sidebar-glow-pill" data-action="go-view" data-view="paraphrase">
        <span style="display:inline-flex;flex-shrink:0;">${ICONS.zap}</span>
        <span class="sb-label">${tr.nav.paraphrase} Duel</span>
      </button>

      <div class="sidebar-divider"></div>

      ${authState.user ? `
        <div class="sb-label" style="padding:4px 10px;font-size:11.5px;color:rgba(248,250,252,0.72);display:flex;justify-content:space-between;align-items:center;">
          <span style="font-weight:600;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">👤 ${authState.user.name}</span>
          <span style="color:#d8fa4c;font-weight:700;">${authState.user.targetBand || '8.0'}</span>
        </div>
      ` : ''}

      <button data-action="auth-logout" class="sidebar-toggle-btn" style="color:#fca5a5;">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
        <span class="sb-label">${uz ? 'Chiqish' : 'Sign out'}</span>
      </button>

      <div style="display:flex;gap:6px;padding:6px 4px 2px;flex-wrap:wrap;">
        <button data-action="toggle-ui-theme" class="sidebar-toggle-btn" style="flex:1;justify-content:center;background:rgba(255,255,255,0.06);">
          ${state.uiTheme === 'dark' ? ICONS.sun : ICONS.moon}
        </button>
        <button data-action="toggle-lang" class="sidebar-toggle-btn sb-label" style="flex:1;justify-content:center;background:rgba(255,255,255,0.06);font-weight:700;">
          ${state.lang === 'uz' ? 'UZ' : 'EN'}
        </button>
      </div>
    </aside>
  `;
}

function renderAuthScreen() {
  const uz = state.lang === 'uz';
  const isReg = authState.tab === 'register';
  return `
    <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;background:radial-gradient(circle at top left, rgba(79,107,255,0.16), transparent 45%), radial-gradient(circle at bottom right, rgba(216,250,76,0.18), transparent 45%), var(--bg);">
      <div class="card card-pad" style="width:100%;max-width:430px;padding:28px;border-radius:24px;box-shadow:0 24px 60px rgba(15,23,42,0.12);">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:20px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="width:36px;height:36px;border-radius:11px;background:var(--lime);color:#111827;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:17px;">✦</div>
            <div>
              <div style="font-weight:800;font-size:17px;letter-spacing:-0.02em;">NOVABAND</div>
              <div style="font-size:11.5px;color:var(--text-muted);">100 Full IELTS Tests • Podcasts • Articles</div>
            </div>
          </div>
          <button data-action="toggle-lang" class="btn-ghost" style="padding:5px 10px;font-size:11.5px;font-weight:700;">${uz ? 'UZ' : 'EN'}</button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:4px;border-radius:12px;background:var(--surface-soft);border:1px solid var(--border);margin-bottom:18px;">
          <button data-action="auth-tab" data-tab="register" style="cursor:pointer;padding:9px;border-radius:9px;border:none;font-weight:700;font-size:13px;background:${isReg ? '#111827' : 'transparent'};color:${isReg ? '#d8fa4c' : 'var(--text-muted)'};">
            ${uz ? "Ro'yxatdan o'tish" : 'Register'}
          </button>
          <button data-action="auth-tab" data-tab="login" style="cursor:pointer;padding:9px;border-radius:9px;border:none;font-weight:700;font-size:13px;background:${!isReg ? '#111827' : 'transparent'};color:${!isReg ? '#d8fa4c' : 'var(--text-muted)'};">
            ${uz ? 'Kirish' : 'Login'}
          </button>
        </div>

        ${authState.error ? `
          <div style="padding:10px 12px;border-radius:10px;background:var(--rose-soft);color:var(--rose);font-size:12.5px;font-weight:600;margin-bottom:14px;">
            ${authState.error}
          </div>
        ` : ''}

        <form id="novaband-auth-form" style="display:flex;flex-direction:column;gap:12px;">
          ${isReg ? `
            <div>
              <label style="display:block;font-size:12px;font-weight:600;margin-bottom:5px;color:var(--text-muted);">${uz ? 'Ismingiz' : 'Full Name'}</label>
              <input id="auth-name" type="text" required placeholder="${uz ? 'Masalan: Jasurbek' : 'Your name'}"
                style="width:100%;padding:11px 13px;border-radius:11px;border:1.5px solid var(--border);background:var(--surface-soft);color:var(--text);font-size:14px;box-sizing:border-box;" />
            </div>
          ` : ''}

          <div>
            <label style="display:block;font-size:12px;font-weight:600;margin-bottom:5px;color:var(--text-muted);">${uz ? 'Telefon raqamingiz' : 'Phone Number'}</label>
            <input id="auth-phone" type="tel" required minlength="7" placeholder="+998 90 123 45 67"
              style="width:100%;padding:11px 13px;border-radius:11px;border:1.5px solid var(--border);background:var(--surface-soft);color:var(--text);font-size:14px;box-sizing:border-box;" />
          </div>

          ${isReg ? `
            <div>
              <label style="display:block;font-size:12px;font-weight:600;margin-bottom:5px;color:var(--text-muted);">${uz ? 'Maqsad IELTS Band' : 'Target IELTS Band'}</label>
              <select id="auth-target" style="width:100%;padding:11px 13px;border-radius:11px;border:1.5px solid var(--border);background:var(--surface-soft);color:var(--text);font-size:14px;box-sizing:border-box;">
                <option value="7.0">Band 7.0</option>
                <option value="7.5">Band 7.5</option>
                <option value="8.0" selected>Band 8.0</option>
                <option value="8.5">Band 8.5</option>
                <option value="9.0">Band 9.0</option>
              </select>
            </div>
          ` : ''}

          <button type="submit" class="btn-lime" style="width:100%;justify-content:center;padding:12px 16px;font-size:14.5px;margin-top:6px;" ${authState.loading ? 'disabled' : ''}>
            <span>${authState.loading ? (uz ? 'Kutilmoqda...' : 'Please wait...') : (isReg ? (uz ? "Ro'yxatdan o'tish" : 'Create Account') : (uz ? 'Platformaga Kirish' : 'Sign In'))}</span>
            <span class="circle-dot">→</span>
          </button>
        </form>
      </div>
    </div>
  `;
}

// ============================================================================
// VIEW 1: HOME — 100 FULL TESTS COCKPIT (NOVACORE STYLE)
// ============================================================================
function renderHomeView() {
  const tr = t();
  const uz = state.lang === 'uz';
  const bands = getLatestBands();
  const gain = Math.max(0, bands.avg - state.startBand).toFixed(1);
  const pendingCount = getPendingErrors().length;
  const lNum = state.listenNum || 1;
  const rNum = state.readNum || 1;
  const readyLCount = testsManifest.listening.length ? testsManifest.listening.filter(x => x.ready).length : 100;

  const causeCounts = { distractor: 0, paraphrase: 0, qualifier: 0, spelling: 0, time: 0, focus: 0 };
  state.errors.forEach(e => {
    if (e.cause && causeCounts[e.cause] !== undefined) causeCounts[e.cause]++;
  });

  return `
    <!-- NOVACORE Soft Sky-Blue Hero -->
    <div class="novacore-hero" style="margin-bottom:22px;">
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:20px;margin-bottom:24px;">
        <div style="max-width:610px;">
          <h1 style="font-size:clamp(28px, 3.6vw, 42px);font-weight:700;letter-spacing:-0.03em;margin:0 0 10px;line-height:1.1;">
            ${uz ? '100 ta Full IELTS Testlar.' : '100 Full IELTS Tests.'}<br/>
            <span style="color:var(--periwinkle);">${uz ? 'Haqiqiy CDI imtihon muhiti.' : 'Authentic CDI exam simulation.'}</span>
          </h1>
          <p style="font-size:14px;color:#334155;margin:0 0 18px;line-height:1.55;max-width:540px;opacity:0.9;">
            ${uz
              ? 'Listening bo\'limida 100 ta full test audiosi bilan va Reading bo\'limida 100 ta full test — barchasi ochiq. Ertalab Listening, kechqurun Reading ishlang.'
              : '100 full Listening tests with audio and 100 full Reading tests — all unlocked. Train Morning Listening and Evening Reading at your own pace.'}
          </p>
          <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
            <button data-action="launch-cdi-exam" data-skill="listening" data-num="${lNum}" class="btn-lime">
              <span>${uz ? `Listening CDI (Test ${lNum})` : `Listening CDI (Test ${lNum})`}</span>
              <span class="circle-dot">→</span>
            </button>
            <button data-action="launch-cdi-exam" data-skill="reading" data-num="${rNum}" class="btn-ghost" style="background:rgba(255,255,255,0.78);font-weight:600;">
              ${uz ? `Reading CDI (Test ${rNum})` : `Reading CDI (Test ${rNum})`} ▸
            </button>
          </div>
        </div>

        <div class="novacore-glass" style="padding:18px 20px;min-width:240px;">
          <div style="font-size:11.5px;color:#475569;font-weight:600;">Full Test Library</div>
          <div style="font-size:26px;font-weight:700;letter-spacing:-0.02em;margin:4px 0 2px;">${readyLCount} / 100 <span style="font-size:13px;color:var(--periwinkle);">Tests</span></div>
          <div style="font-size:11px;color:#64748b;margin-bottom:10px;">Listening (Audio) + Reading CDI</div>
          <div style="display:flex;align-items:flex-end;gap:6px;height:40px;">
            ${[1, 2, 3, 4, 5, 6, 7, 8].map((b) => {
              const h = 45 + (b % 4) * 14;
              return `<div title="Block ${b}" style="flex:1;height:${h}%;border-radius:4px;background:${b >= 7 ? '#d8fa4c' : b % 2 === 0 ? '#4f6bff' : '#93c5fd'};"></div>`;
            }).join('')}
          </div>
        </div>
      </div>

      <!-- 5-Card Bento Strip -->
      <div class="grid-5">
        <div class="novacore-glass" style="padding:14px 16px;cursor:pointer;" data-action="go-view" data-view="reading">
          <div style="font-size:12px;font-weight:700;">Reading CDI</div>
          <div style="font-size:11.5px;color:#475569;margin-top:3px;">Split-Screen + Highlighter</div>
          <div style="margin-top:14px;font-size:18px;font-weight:700;color:var(--periwinkle);">100 / 100 <span style="font-size:11px;color:#059669;">Ready</span></div>
        </div>

        <div class="novacore-glass" style="padding:14px 16px;cursor:pointer;" data-action="go-view" data-view="listening">
          <div style="font-size:12px;font-weight:700;">Listening Audio</div>
          <div style="font-size:11.5px;color:#475569;margin-top:3px;">Full Audio + CDI</div>
          <div style="margin-top:14px;font-size:18px;font-weight:700;">100 / 100 <span style="font-size:11px;color:#059669;">Ready</span></div>
        </div>

        <div class="novacore-dark-tile" style="padding:16px;display:flex;flex-direction:column;justify-content:space-between;">
          <div style="width:18px;height:18px;border-radius:50%;background:var(--lime);color:#111827;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800;">✦</div>
          <div style="font-size:13px;font-weight:600;line-height:1.35;margin-top:10px;">
            ${uz ? 'Testni 2 marta bossangiz darhol imtihon ochiladi.' : 'Double-click any test to launch CDI exam immediately.'}
          </div>
        </div>

        <div class="novacore-glass" style="padding:14px 16px;cursor:pointer;" data-action="go-view" data-view="leaderboard">
          <div style="font-size:12px;font-weight:700;">Test Tahlili</div>
          <div style="font-size:11.5px;color:#475569;margin-top:3px;">Band & Natijalar</div>
          <div style="margin-top:14px;font-size:18px;font-weight:700;color:var(--periwinkle);">${bands.avg.toFixed(1)} <span style="font-size:11px;color:#475569;">Band</span></div>
        </div>

        <div class="novacore-glass" style="padding:14px 16px;cursor:pointer;" data-action="go-view" data-view="paraphrase">
          <div style="font-size:12px;font-weight:700;">Paraphrase Duel</div>
          <div style="font-size:11.5px;color:#475569;margin-top:3px;">60s Synonym Match</div>
          <div style="margin-top:14px;font-size:18px;font-weight:700;color:var(--periwinkle);">${state.masteredPairs.length} / ${PARAPHRASE_PAIRS.length}</div>
        </div>
      </div>
    </div>

    <!-- 4-Column NOVACORE KPI Row -->
    <div class="grid-4" style="margin-bottom:22px;">
      <div class="card card-pad" style="background:var(--surface-soft);">
        <div style="font-size:12px;color:var(--text-muted);font-weight:600;">${uz ? 'Umumiy Daraja' : 'Estimated Band'}</div>
        <div style="font-size:30px;font-weight:700;letter-spacing:-0.03em;margin-top:6px;">${bands.avg.toFixed(1)}</div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:4px;">+${gain} ${uz ? 'o\'sish' : 'gain'}</div>
      </div>

      <div class="card-lime card-pad">
        <div style="font-size:12px;font-weight:600;opacity:0.8;">Listening Band</div>
        <div style="font-size:30px;font-weight:700;letter-spacing:-0.03em;margin-top:6px;">${bands.listen.toFixed(1)}</div>
        <div style="font-size:12px;font-weight:600;margin-top:4px;opacity:0.85;">${getSkillCompletedCount('listening')} / 100 ${uz ? 'test yechildi' : 'tests done'}</div>
      </div>

      <div class="card-periwinkle card-pad">
        <div style="font-size:12px;font-weight:600;opacity:0.88;">Reading Band</div>
        <div style="font-size:30px;font-weight:700;letter-spacing:-0.03em;margin-top:6px;">${bands.read.toFixed(1)}</div>
        <div style="font-size:12px;font-weight:600;margin-top:4px;opacity:0.9;">${getSkillCompletedCount('reading')} / 100 ${uz ? 'test yechildi' : 'tests done'}</div>
      </div>

      <div class="card card-pad" style="background:var(--surface-soft);">
        <div style="font-size:12px;color:var(--text-muted);font-weight:600;">XP & Streak</div>
        <div style="font-size:30px;font-weight:700;letter-spacing:-0.03em;margin-top:6px;">${state.xp}</div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:4px;">${state.streak} ${uz ? 'kun' : 'days'}</div>
      </div>
    </div>

    <!-- Quick Launch Cards: Morning Listening & Evening Reading -->
    <div class="card-ice card-pad" style="margin-bottom:22px;">
      <div class="grid-2">
        <div class="card card-pad" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="pill pill-blue">${ICONS.sun} ${uz ? 'Ertalab • Listening' : 'Morning • Listening'}</span>
              <span style="font-size:12px;font-weight:600;color:var(--text-muted);">Full Test ${lNum}</span>
            </div>
            <h2 style="font-size:17px;font-weight:600;margin:10px 0 6px;letter-spacing:-0.02em;">${uz ? 'Full Listening CDI (40 Savol • Audio)' : 'Full Listening CDI (40 Questions • Audio)'}</h2>
            <p style="font-size:13px;color:var(--text-muted);margin:0;line-height:1.5;">
              ${uz ? '100 ta full testdan istalganini tanlang. Barchasi audiosi bilan haqiqiy imtihon formatida ishlaydi.' : 'Choose any of the 100 full Listening tests with audio in authentic CDI format.'}
            </p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button data-action="launch-cdi-exam" data-skill="listening" data-num="${lNum}" class="btn-lime">
              <span>${uz ? 'Imtihonni Boshlash (40 Savol)' : 'Start CDI Exam (40 Q)'}</span>
              <span class="circle-dot">→</span>
            </button>
            <button data-action="go-view" data-view="listening" class="btn-ghost">${uz ? '100 ta Testni Ochish' : 'All 100 Tests'}</button>
          </div>
        </div>

        <div class="card card-pad" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="pill pill-green">${ICONS.moon} ${uz ? 'Kechqurun • Reading' : 'Evening • Reading'}</span>
              <span style="font-size:12px;font-weight:600;color:var(--text-muted);">Full Test ${rNum}</span>
            </div>
            <h2 style="font-size:17px;font-weight:600;margin:10px 0 6px;letter-spacing:-0.02em;">${uz ? 'Full Reading Split-Screen CDI (40 Savol)' : 'Full Reading Split-Screen CDI (40 Questions)'}</h2>
            <p style="font-size:13px;color:var(--text-muted);margin:0;line-height:1.5;">
              ${uz ? '100 ta full Reading test, suriladigan 50/50 oyna, Sariq Highlighter va 60 daqiqalik real imtihon taymeri.' : '100 full Reading tests with draggable 50/50 split-screen, Yellow Highlighter, and 60-minute exam timer.'}
            </p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button data-action="launch-cdi-exam" data-skill="reading" data-num="${rNum}" class="btn-primary">
              ${uz ? 'Split-Screen Imtihon (40 Savol)' : 'Start Reading CDI (40 Q)'} →
            </button>
            <button data-action="go-view" data-view="reading" class="btn-ghost">${uz ? '100 ta Testni Ochish' : 'All 100 Tests'}</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Analytics & Spaced Repetition Row -->
    <div class="grid-2" style="margin-bottom:22px;">
      <div class="card card-pad" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
        <div>
          <span class="pill pill-blue">📊 ${uz ? 'Zaif Savol Turlari' : 'Weakness Radar'}</span>
          <h3 style="font-size:15.5px;font-weight:700;margin:8px 0 6px;">${uz ? 'Xatolar Tahlili' : 'Error Breakdown'}</h3>
          ${(() => {
            const weak = getTopWeaknesses();
            if (!weak.length) {
              return `<p style="font-size:12.5px;color:var(--text-muted);margin:0;">${uz ? 'Test ishlang — qaysi savol turida (TF/NG, MCQ, Map) xato ko‘pligini ko‘rsatamiz.' : 'Complete a CDI test to see your weakest question types.'}</p>`;
            }
            return `<div style="display:flex;flex-direction:column;gap:5px;">
              ${weak.map(w => `<div style="display:flex;justify-content:space-between;font-size:12.5px;"><span>${w.qType}</span><strong style="color:#ef4444;">${w.wrong} xato (${w.pct}%)</strong></div>`).join('')}
            </div>`;
          })()}
        </div>
        <button data-action="go-view" data-view="${(getTopWeaknesses()[0]?.skill === 'listening') ? 'listening' : 'reading'}" class="btn-ghost" style="padding:6px 12px;font-size:12px;">
          🎬 ${uz ? 'Video Darsda Tuzatish →' : 'Watch Lesson Fix →'}
        </button>
      </div>

      <div class="card card-pad" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
        <div>
          <span class="pill pill-green">🧠 ${uz ? 'Intervalli Takrorlash (1/3/7 kun)' : 'Spaced Repetition'}</span>
          <h3 style="font-size:15.5px;font-weight:700;margin:8px 0 6px;">${getDueSrsWords().length} ${uz ? 'ta so‘z bugun takrorlashga tayyor' : 'words due today'}</h3>
          <p style="font-size:12.5px;color:var(--text-muted);margin:0;">${uz ? 'Artikllardan saqlagan so‘zlaringizni 1, 3 va 7-kuni takrorlab uzoq xotirada saqlang.' : 'Review saved words on days 1, 3, and 7 to lock them in memory.'}</p>
        </div>
        <button data-action="srs-review-start" class="btn-lime" style="padding:7px 12px;font-size:12px;">
          <span>${uz ? 'So‘zlarni Takrorlash →' : 'Review Due Words →'}</span>
        </button>
      </div>
    </div>

    <!-- Trajectory Chart & Error Radar -->
    <div class="grid-12">
      <div class="col-7 card card-pad">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div style="font-size:15px;font-weight:600;">${uz ? 'Band Natijalar Dinamikasi' : 'Band Score Progression'}</div>
          <span class="pill pill-neutral">Target 7.5 – 8.5</span>
        </div>
        ${renderTrajectoryChart()}
      </div>

      <div class="col-5 card card-pad" style="display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div style="font-size:15px;font-weight:600;margin-bottom:12px;">${uz ? 'Xatolar Sabablari Tahlili' : 'Mistake Root-Cause Radar'}</div>
          ${Object.entries(tr.errorLog.causes).map(([key, label]) => {
            const cnt = causeCounts[key] || 0;
            const pct = Math.min(100, cnt * 25 + (cnt ? 15 : 4));
            return `
              <div style="margin-bottom:9px;">
                <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:500;margin-bottom:3px;">
                  <span>${label}</span>
                  <span style="color:var(--text-muted);">${cnt}</span>
                </div>
                <div style="height:5px;border-radius:99px;background:var(--surface-soft);overflow:hidden;">
                  <div style="height:100%;width:${pct}%;background:var(--periwinkle);border-radius:99px;"></div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
        <button data-action="go-view" data-view="listening" class="btn-ghost" style="width:100%;margin-top:10px;text-align:center;">
          ${uz ? 'Listening & Reading Testlarda Tahlil Qilish' : 'Analyze Inside Listening & Reading Tests'} →
        </button>
      </div>
    </div>
  `;
}

function renderTrajectoryChart() {
  const pts = state.bandHistory.slice(-7);
  const projected = [
    ...pts,
    { label: 'Target', listen: 8.0, read: 8.0, dashed: true }
  ];
  return `
    <div style="display:grid;grid-template-columns:repeat(${projected.length}, 1fr);gap:10px;align-items:end;min-height:184px;padding:12px 6px 8px;border-bottom:1px solid var(--border);">
      ${projected.map(p => {
        const hL = Math.max(14, Math.round(((p.listen - 4) / 5) * 116));
        const hR = Math.max(14, Math.round(((p.read - 4) / 5) * 116));
        return `
          <div style="display:flex;flex-direction:column;align-items:center;gap:5px;">
            <div style="font-size:11px;font-weight:700;color:${p.dashed ? 'var(--text-muted)' : 'var(--periwinkle)'};">${((p.listen + p.read) / 2).toFixed(1)}</div>
            <div style="display:flex;gap:4px;align-items:flex-end;height:118px;">
              <div title="Listening ${p.listen}" style="width:12px;height:${hL}px;border-radius:6px 6px 0 0;${p.dashed ? 'border:1.5px dashed #4f6bff;background:transparent;' : 'background:#4f6bff;'}"></div>
              <div title="Reading ${p.read}" style="width:12px;height:${hR}px;border-radius:6px 6px 0 0;${p.dashed ? 'border:1.5px dashed #10b981;background:transparent;' : 'background:#d8fa4c;border:1px solid #a3e635;'}"></div>
            </div>
            <div style="font-size:11px;font-weight:600;color:var(--text-muted);margin-top:2px;">${p.label}</div>
          </div>
        `;
      }).join('')}
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:16px;margin-top:12px;font-size:12px;font-weight:600;color:var(--text-muted);">
      <span><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#4f6bff;margin-right:5px;"></span>Listening</span>
      <span><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#d8fa4c;border:1px solid #a3e635;margin-right:5px;"></span>Reading</span>
    </div>
  `;
}

// ============================================================================
// UNIFIED 100 FULL TESTS SELECTOR (ZERO BOOK LABELS, DOUBLE-CLICK TO LAUNCH)
// ============================================================================
function renderFullTestSelector(skill, activeNum, uz) {
  const isListen = skill === 'listening';
  const nums = Array.from({ length: TOTAL_FULL_TESTS }, (_, i) => i + 1);

  return `
    <div class="card card-pad" style="margin-bottom:18px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
        <span style="font-size:12px;font-weight:700;color:var(--periwinkle);text-transform:uppercase;">
          ${uz ? `Barcha 100 ta Full Test (Testni 2 marta bossangiz → Imtihon ochiladi)` : `All 100 Full Tests (Double-click Test → Start Exam)`}
        </span>
        <span style="font-size:12px;font-weight:600;color:var(--text-muted);">
          Full Test ${activeNum} / 100
        </span>
      </div>

      <!-- Unified 100 Full Tests Grid -->
      <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(126px, 1fr));gap:9px;">
        ${nums.map(tNum => {
          const tid = `T${String(tNum).padStart(3, '0')}`;
          const tp = state.testProgress[tid] || {};
          const done = isListen ? tp.listenDone : tp.readDone;
          const band = isListen ? tp.listenBand : tp.readBand;
          const manifestItem = (testsManifest[skill] && testsManifest[skill][tNum - 1]) || null;
          const hasAudio = isListen ? Boolean(getAudioForTestNum(tNum) || (manifestItem && manifestItem.type === 'html')) : true;
          const isAct = tNum === activeNum;
          return `
            <button data-action="pick-test" data-skill="${skill}" data-num="${tNum}"
              title="${uz ? '2 marta bosing → Imtihonni boshlash' : 'Double-click to start exam'}"
              style="cursor:pointer;padding:10px 12px;border-radius:12px;text-align:left;border:1.5px solid ${isAct ? 'var(--periwinkle)' : done ? 'var(--emerald)' : 'var(--border)'};background:${isAct ? 'var(--periwinkle)' : done ? 'var(--emerald-soft)' : 'var(--surface-soft)'};color:${isAct ? '#ffffff' : 'var(--text)'};display:flex;justify-content:space-between;align-items:center;">
              <div>
                <div style="font-size:13.5px;font-weight:700;">Test ${tNum}</div>
                <div style="font-size:10.5px;opacity:0.82;margin-top:2px;">
                  ${done ? `Band ${band}` : (isListen ? (hasAudio ? 'Audio + CDI' : 'CDI Exam') : '40 Q • CDI')}
                </div>
              </div>
              <span style="font-size:12px;font-weight:700;">${done ? '✓' : '→'}</span>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

// ============================================================================
// VIEW 2: DEDICATED LISTENING SECTION (100 FULL TESTS)
// ============================================================================
function renderListeningSectionView() {
  const tr = t();
  const uz = state.lang === 'uz';
  const lNum = state.listenNum || 1;
  const testObj = getFullTest(lNum);
  const bands = getLatestBands();

  const audioEntry = getAudioForTestNum(lNum);
  const mp3Url = audioEntry ? audioEntry.url : null;
  const mp3Parts = audioEntry && audioEntry.parts ? audioEntry.parts : [];

  return `
    <div class="page-wrap">
      <div class="card card-pad" style="margin-bottom:16px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:14px;">
        <div>
          <span class="pill pill-blue">${tr.listenSec.pill}</span>
          <h1 style="font-size:22px;font-weight:700;margin:8px 0 4px;">${tr.listenSec.title}</h1>
          <p style="font-size:13px;color:var(--text-muted);margin:0;max-width:680px;">${tr.listenSec.sub}</p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <span class="pill pill-blue" style="padding:6px 12px;">Listening Band: ${bands.listen.toFixed(1)}</span>
          <span class="pill pill-green" style="padding:6px 12px;">${getSkillCompletedCount('listening')} / 100 ${uz ? 'test' : 'tests'}</span>
        </div>
      </div>

      ${renderSkillVideoStrip('listening', courseLibrary.listeningVideos, uz)}
      ${renderFullTestSelector('listening', lNum, uz)}
    </div>
  `;
}

function renderListeningDrillWorkspace(testObj, tr, uz) {
  const drill = LISTENING_TESTS[testObj.listenDrill] || LISTENING_TESTS.L_CAM12_T1;
  return `
    <div class="grid-12">
      <div class="col-6 card card-pad">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span style="font-size:12px;font-weight:700;color:var(--periwinkle);">${testObj.label} • LISTENING LAB</span>
          <button data-action="toggle-review-mode" class="btn-ghost" style="padding:5px 11px;font-size:12px;">
            ${state.reviewMode ? 'Transkript Ochiq' : 'Imtihon Rejimi'}
          </button>
        </div>
        <h3 style="font-size:17px;font-weight:700;margin:0 0 14px;">${drill.title}</h3>

        ${state.reviewMode || listenGraded ? `
          <div style="padding:10px 14px;border-radius:12px;background:var(--periwinkle-soft);color:var(--periwinkle);font-size:12px;font-weight:600;margin-bottom:14px;">
            ${tr.listenSec.reviewTranscript}
          </div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${drill.transcript.map((line, idx) => {
              const bg = line.tag === 'distractor' ? 'var(--rose-soft)' : line.tag === 'evidence' ? 'var(--emerald-soft)' : 'var(--surface-soft)';
              const br = line.tag === 'distractor' ? 'var(--rose)' : line.tag === 'evidence' ? 'var(--emerald)' : 'var(--border)';
              return `
                <div data-action="speak-line" data-idx="${idx}" style="cursor:pointer;padding:11px 14px;border-radius:14px;background:${bg};border:1px solid ${br};font-size:13px;line-height:1.55;">
                  <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:700;margin-bottom:3px;">
                    <span>${line.speaker}</span>
                    ${line.tag === 'distractor' ? '<span style="color:var(--rose);">DISTRACTOR</span>' : line.tag === 'evidence' ? '<span style="color:var(--emerald);">EVIDENCE</span>' : ''}
                  </div>
                  <div>${line.text}</div>
                </div>
              `;
            }).join('')}
          </div>
        ` : `
          <div class="novacore-dark-tile" style="padding:32px 22px;text-align:center;">
            <div style="font-size:16px;font-weight:700;">${tr.listenSec.examNoRewind}</div>
            <p style="font-size:12.5px;color:#cbd5e1;max-width:400px;margin:8px auto 0;line-height:1.55;">
              ${uz
                ? 'Yuqoridagi pleyer orqali tinglang va o\'ng tomondagi savollarni to\'ldiring. Tekshirgandan so\'ng Distractor transkripti ochiladi.'
                : 'Listen via the player above and answer the questions on the right to unlock the Distractor transcript.'}
            </p>
          </div>
        `}
      </div>

      <div class="col-6 card card-pad">
        ${renderQuestionList(drill.questions, 'listening', listenAnswers, listenGraded, tr, uz)}
      </div>
    </div>
  `;
}

// ============================================================================
// VIEW 3: DEDICATED READING SECTION (100 FULL TESTS)
// ============================================================================
function renderReadingSectionView() {
  const tr = t();
  const uz = state.lang === 'uz';
  const rNum = state.readNum || 1;
  const testObj = getFullTest(rNum);
  const bands = getLatestBands();
  const mins = String(Math.floor(readingSecondsLeft / 60)).padStart(2, '0');
  const secs = String(readingSecondsLeft % 60).padStart(2, '0');

  return `
    <div class="page-wrap">
      <div class="card card-pad" style="margin-bottom:16px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:14px;">
        <div>
          <span class="pill pill-green">${tr.readSec.pill}</span>
          <h1 style="font-size:22px;font-weight:700;margin:8px 0 4px;">${tr.readSec.title}</h1>
          <p style="font-size:13px;color:var(--text-muted);margin:0;max-width:680px;">${tr.readSec.sub}</p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <span class="pill pill-green" style="padding:6px 12px;">Reading Band: ${bands.read.toFixed(1)}</span>
          <span class="pill pill-neutral" style="padding:6px 12px;">${getSkillCompletedCount('reading')} / 100 ${uz ? 'test' : 'tests'}</span>
        </div>
      </div>

      ${renderSkillVideoStrip('reading', courseLibrary.readingVideos, uz)}
      ${renderFullTestSelector('reading', rNum, uz)}
    </div>
  `;
}

function renderReadingDrillWorkspace(testObj, tr, uz) {
  const drill = READING_TESTS[testObj.readDrill] || READING_TESTS.R_CAM12_T1;
  return `
    <div class="grid-12">
      <div class="col-6 card card-pad" id="reading-passage-pane" style="max-height:640px;overflow-y:auto;">
        <span class="pill pill-green" style="margin-bottom:10px;">${testObj.label}</span>
        <h3 style="font-size:18px;font-weight:700;margin:0 0 16px;">${drill.title}</h3>
        <div style="display:flex;flex-direction:column;gap:14px;">
          ${drill.paragraphs.map(p => {
            const hasEvidence = readGraded && drill.questions.some(q => q.evidencePara === p.label);
            return `
              <p class="${hasEvidence ? 'evidence-glow' : ''}" style="margin:0;font-size:${state.readFontSize}px;line-height:1.72;">
                <strong style="color:var(--emerald);margin-right:6px;">[${p.label}]</strong>${p.text}
              </p>
            `;
          }).join('')}
        </div>
      </div>

      <div class="col-6 card card-pad" style="max-height:640px;overflow-y:auto;">
        ${renderQuestionList(drill.questions, 'reading', readAnswers, readGraded, tr, uz)}
      </div>
    </div>
  `;
}

// ============================================================================
// SHARED QUESTION LIST & OFFICIAL CDI LAUNCHER CARD
// ============================================================================
function renderQuestionList(questions, skill, answersMap, gradedObj, tr, uz) {
  const isListen = skill === 'listening';
  return `
    <div style="display:flex;flex-direction:column;gap:16px;">
      ${questions.map(q => {
        const val = answersMap[q.id] || '';
        const gradedItem = gradedObj ? gradedObj.details.find(d => d.id === q.id) : null;
        return `
          <div style="padding:16px;border-radius:16px;background:var(--surface-soft);border:1px solid ${gradedItem ? (gradedItem.correct ? 'var(--emerald)' : 'var(--rose)') : 'var(--border)'};">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <span class="pill ${isListen ? 'pill-blue' : 'pill-green'}">${q.qType}</span>
              ${gradedItem ? `<span style="font-size:12px;font-weight:700;color:${gradedItem.correct ? 'var(--emerald)' : 'var(--rose)'};">${gradedItem.correct ? '✓ Correct' : `✗ ${q.answer}`}</span>` : ''}
            </div>
            <div style="font-size:13.5px;font-weight:600;margin-bottom:10px;line-height:1.5;">${q.prompt}</div>
            ${q.type === 'choice' ? `
              <div style="display:flex;flex-direction:column;gap:6px;">
                ${q.options.map(opt => `
                  <label style="cursor:pointer;display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:10px;background:var(--surface);border:1px solid ${val === opt ? 'var(--periwinkle)' : 'var(--border)'};font-size:13px;">
                    <input type="radio" name="${skill}_${q.id}" value="${opt.replace(/"/g, '&quot;')}" data-skill="${skill}" data-q-input="${q.id}" ${val === opt ? 'checked' : ''} />
                    <span>${opt}</span>
                  </label>
                `).join('')}
              </div>
            ` : `
              <input type="text" data-skill="${skill}" data-q-input="${q.id}" value="${val.replace(/"/g, '&quot;')}" placeholder="${uz ? 'Javobni yozing...' : 'Type exact answer...'}"
                style="width:100%;padding:9px 12px;border-radius:10px;border:1.5px solid var(--border);background:var(--surface);color:var(--text);font-size:13.5px;font-weight:600;outline:none;" />
            `}
            ${gradedItem ? `
              <div style="margin-top:10px;padding:10px 12px;border-radius:10px;background:var(--surface);font-size:12px;line-height:1.55;">
                <strong>${uz ? 'Tahlil:' : 'Breakdown:'}</strong> ${q.explanation[state.lang]}
              </div>
            ` : ''}
          </div>
        `;
      }).join('')}

      ${gradedObj ? `
        <div class="card-periwinkle card-pad">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:12px;opacity:0.85;">${tr.sim.bandResult}</div>
              <div style="font-size:26px;font-weight:700;">Band ${gradedObj.band.toFixed(1)} (${gradedObj.correctCount}/${gradedObj.total})</div>
            </div>
            <button data-action="reset-skill-drill" data-skill="${skill}" class="btn-ghost" style="background:rgba(255,255,255,0.16);color:#fff;border-color:rgba(255,255,255,0.3);">
              ${tr.sim.retryBtn}
            </button>
          </div>
          ${gradedObj.wrongCount > 0 ? `
            <button data-action="open-filtered-errors" data-skill="${skill}" class="btn-lime" style="margin-top:12px;width:100%;">
              <span>${tr.sim.goErrorLog}</span>
            </button>
          ` : ''}
        </div>
      ` : `
        <button data-action="submit-skill-drill" data-skill="${skill}" class="btn-lime" style="width:100%;padding:12px;">
          <span>✓ ${tr.sim.submitAnswers}</span>
        </button>
      `}
    </div>
  `;
}

function renderCdiLauncherCard(testObj, skill, uz) {
  const isListen = skill === 'listening';
  const secName = isListen ? 'Listening' : 'Reading';
  const audioEntry = getAudioForTestNum(testObj.num);
  const mp3Count = audioEntry && audioEntry.parts ? audioEntry.parts.length : (audioEntry ? 1 : 0);

  return `
    <div class="card card-pad" style="padding:28px;">
      <div class="grid-12" style="align-items:center;">
        <div class="col-7">
          <span class="pill ${isListen ? 'pill-blue' : 'pill-green'}">OFFICIAL INSPERA COMPUTER-DELIVERED IELTS</span>
          <h2 style="font-size:24px;font-weight:700;letter-spacing:-0.025em;margin:12px 0 8px;">
            ${testObj.label} — ${secName} (40 ${uz ? 'Savol' : 'Questions'})
          </h2>
          <p style="font-size:13.5px;color:var(--text-muted);line-height:1.6;margin:0 0 18px;">
            ${isListen
              ? (uz
                  ? 'Haqiqiy kompyuter imtihoni: Part 1–4 original audio, inline raqamlangan katakchalar [ 1 ], MCQ va pastki 1–40 savol palitrasi.'
                  : 'Authentic full-screen Inspera exam: Part 1–4 original audio, inline numbered boxes [ 1 ], MCQs, and bottom 1–40 palette.')
              : (uz
                  ? 'Haqiqiy kompyuter imtihoni: suriladigan 50/50 Split-Screen, Sariq Highlighter, Standard/Dark/Yellow kontrast va Passage 1–3 (1–40) palitrasi.'
                  : 'Authentic full-screen Inspera exam: draggable 50/50 Split-Screen, Yellow Highlighter, contrast themes, and Passage 1–3 (1–40) palette.')}
          </p>

          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px;">
            <span class="pill pill-neutral">${isListen ? '30:00' : '60:00'}</span>
            <span class="pill pill-neutral">40 ${uz ? 'savol' : 'questions'}</span>
            <span class="pill pill-neutral">Standard / Dark / Yellow</span>
            ${isListen ? `<span class="pill ${mp3Count ? 'pill-green' : 'pill-blue'}">${mp3Count ? mp3Count + ' Parts MP3 Ready' : 'CDI Audio Ready'}</span>` : '<span class="pill pill-amber">Live Highlighter</span>'}
          </div>

          <button data-action="launch-cdi-exam" data-skill="${skill}" data-num="${testObj.num}" class="btn-lime" style="padding:10px 12px 10px 22px;font-size:14px;">
            <span>${uz ? `Haqiqiy CDI Imtihonni Boshlash (${testObj.shortLabel})` : `Start Official CDI Exam (${testObj.shortLabel})`}</span>
            <span class="circle-dot">→</span>
          </button>
        </div>

        <div class="col-5">
          <div class="novacore-dark-tile" style="padding:20px;">
            <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:10px;border-bottom:1px solid #334155;font-size:12px;">
              <span style="background:#dc2626;padding:2px 8px;border-radius:3px;font-weight:800;">IELTS</span>
              <span style="font-family:monospace;font-weight:700;">${isListen ? '30:00' : '60:00'}</span>
              <span style="background:#16a34a;padding:2px 8px;border-radius:3px;font-weight:700;">Finish</span>
            </div>
            <div style="margin:14px 0;display:grid;grid-template-columns:${isListen ? '1fr' : '1fr 1fr'};gap:8px;">
              ${isListen ? `
                <div style="background:#1e293b;padding:12px;border-radius:8px;font-size:12px;color:#cbd5e1;">
                  <div>Customer Surname: <span style="display:inline-block;width:72px;height:18px;border:1px solid #4f6bff;border-radius:3px;vertical-align:middle;text-align:center;font-size:10px;">1</span></div>
                  <div style="margin-top:8px;">Adult ticket price: £<span style="display:inline-block;width:54px;height:18px;border:1px solid #4f6bff;border-radius:3px;vertical-align:middle;text-align:center;font-size:10px;">3</span></div>
                </div>
              ` : `
                <div style="background:#1e293b;padding:10px;border-radius:8px;font-size:11px;color:#cbd5e1;">
                  <strong style="color:#d8fa4c;">[Passage 1–3]</strong><br/>Academic Reading Split-Screen
                </div>
                <div style="background:#1e293b;padding:10px;border-radius:8px;font-size:11px;color:#cbd5e1;">
                  <strong>Q1–40</strong><br/>T/F/NG & Inline Gap-Fill
                </div>
              `}
            </div>
            <div style="display:flex;gap:4px;flex-wrap:wrap;padding-top:8px;border-top:1px solid #334155;">
              ${[1,2,3,4,5,6,7,8,9,10].map(n => `<span style="width:20px;height:20px;border:1px solid #475569;display:inline-flex;align-items:center;justify-content:center;font-size:10px;border-radius:2px;">${n}</span>`).join('')}
              <span style="font-size:11px;color:#94a3b8;margin-left:4px;">... 40</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// VIEW 4: FULL TESTS LIBRARY (100 LISTENING + 100 READING FULL TESTS)
// ============================================================================
function renderTestsLibraryView() {
  const uz = state.lang === 'uz';
  const activeRange = state.testsRange || 0;
  const ranges = [
    { idx: 0, label: 'Tests 1 – 25', start: 1, end: 25 },
    { idx: 1, label: 'Tests 26 – 50', start: 26, end: 50 },
    { idx: 2, label: 'Tests 51 – 75', start: 51, end: 75 },
    { idx: 3, label: 'Tests 76 – 100', start: 76, end: 100 }
  ];
  const curRange = ranges[activeRange] || ranges[0];
  const nums = [];
  for (let n = curRange.start; n <= curRange.end; n++) nums.push(n);

  return `
    <div class="page-wrap">
      <div class="card card-pad" style="margin-bottom:20px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:14px;">
        <div>
          <span class="pill pill-blue">IELTS ACADEMIC • 100 LISTENING + 100 READING FULL TESTS</span>
          <h1 style="font-size:22px;font-weight:700;margin:8px 0 4px;">${uz ? 'Barcha 100 ta Full Testlar (Listening & Reading)' : 'All 100 Full Tests (Listening & Reading)'}</h1>
          <p style="font-size:13px;color:var(--text-muted);margin:0;">${uz ? 'Istalgan testdan boshlashingiz mumkin — hech qanday cheklov yo\'q.' : 'Launch any Listening or Reading full test directly — zero locks.'}</p>
        </div>
        <span class="pill pill-green">100 / 100 Audio + CDI Ready</span>
      </div>

      <div style="display:grid;grid-template-columns:repeat(4, minmax(0, 1fr));gap:8px;margin-bottom:16px;">
        ${ranges.map(r => {
          const isAct = r.idx === activeRange;
          return `
            <button data-action="pick-range" data-skill="tests" data-range="${r.idx}"
              style="cursor:pointer;padding:10px;border-radius:12px;font-size:13px;font-weight:700;border:1.5px solid ${isAct ? '#111827' : 'var(--border)'};background:${isAct ? '#111827' : 'var(--surface)'};color:${isAct ? '#d8fa4c' : 'var(--text)'};">
              ${r.label}
            </button>
          `;
        }).join('')}
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(210px, 1fr));gap:12px;">
        ${nums.map(tNum => {
          const tid = `T${String(tNum).padStart(3, '0')}`;
          const tp = state.testProgress[tid] || {};
          return `
            <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-size:14px;">Full Test ${tNum}</strong>
                <span class="pill pill-green" style="font-size:10.5px;">Audio + CDI</span>
              </div>
              <div style="display:flex;gap:6px;">
                <button data-action="launch-cdi-exam" data-skill="listening" data-num="${tNum}" class="btn-lime" style="flex:1;padding:6px 10px;font-size:12px;">
                  L ${tp.listenBand ? `(${tp.listenBand})` : '→'}
                </button>
                <button data-action="launch-cdi-exam" data-skill="reading" data-num="${tNum}" class="btn-primary" style="flex:1;padding:6px 10px;font-size:12px;">
                  R ${tp.readBand ? `(${tp.readBand})` : '→'}
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

// ============================================================================
// VIEW 5: SMART ERROR LOG (SEPARATE LISTENING VS READING FILTERS)
// ============================================================================
function renderErrorLogView() {
  const tr = t();
  const uz = state.lang === 'uz';
  const filteredBySkill = state.errors.filter(e =>
    state.errorSkillFilter === 'all' || (e.skill || 'listening') === state.errorSkillFilter
  );
  const pending = filteredBySkill.filter(e => !e.resolved);
  const resolved = filteredBySkill.filter(e => e.resolved);
  const list = state.errorTab === 'pending' ? pending : resolved;

  return `
    <div class="page-wrap">
      <div class="card card-pad" style="margin-bottom:18px;">
        <span class="pill pill-amber">SURGICAL ERROR ANALYSIS</span>
        <h1 style="font-size:22px;font-weight:700;margin:8px 0 4px;">${tr.errorLog.title}</h1>
        <p style="font-size:13px;color:var(--text-muted);margin:0;">${tr.errorLog.sub}</p>
      </div>

      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;margin-bottom:18px;">
        <div style="display:flex;gap:8px;">
          <button data-action="set-error-tab" data-tab="pending" class="${state.errorTab === 'pending' ? 'btn-lime' : 'btn-ghost'}">
            ${tr.errorLog.pending} (${pending.length})
          </button>
          <button data-action="set-error-tab" data-tab="resolved" class="${state.errorTab === 'resolved' ? 'btn-lime' : 'btn-ghost'}">
            ${tr.errorLog.resolved} (${resolved.length})
          </button>
        </div>

        <div style="display:flex;gap:6px;">
          <button data-action="set-error-skill" data-skill="all" class="${state.errorSkillFilter === 'all' ? 'btn-primary' : 'btn-ghost'}">${tr.errorLog.filterAll}</button>
          <button data-action="set-error-skill" data-skill="listening" class="${state.errorSkillFilter === 'listening' ? 'btn-primary' : 'btn-ghost'}">${tr.errorLog.filterListen}</button>
          <button data-action="set-error-skill" data-skill="reading" class="${state.errorSkillFilter === 'reading' ? 'btn-emerald' : 'btn-ghost'}">${tr.errorLog.filterRead}</button>
        </div>
      </div>

      ${list.length === 0 ? `
        <div class="card card-pad" style="padding:40px;text-align:center;">
          <h3 style="font-size:18px;font-weight:700;margin:0 0 12px;">${tr.errorLog.emptyMsg}</h3>
          <div style="display:flex;justify-content:center;gap:10px;">
            <button data-action="go-view" data-view="listening" class="btn-lime">Listening →</button>
            <button data-action="go-view" data-view="reading" class="btn-primary">Reading →</button>
          </div>
        </div>
      ` : `
        <div style="display:flex;flex-direction:column;gap:14px;">
          ${list.map(err => {
            const isL = (err.skill || 'listening') === 'listening';
            return `
              <div class="card card-pad">
                <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;margin-bottom:10px;">
                  <span class="pill ${isL ? 'pill-blue' : 'pill-green'}">
                    ${err.section} • ${err.qType}
                  </span>
                  <span style="font-size:12px;font-weight:700;color:var(--periwinkle);">+50 XP</span>
                </div>
                <div style="font-size:15px;font-weight:600;margin-bottom:10px;">${err.prompt}</div>
                <div style="display:flex;flex-wrap:wrap;gap:16px;padding:10px 14px;border-radius:12px;background:var(--surface-soft);font-size:13px;margin-bottom:14px;">
                  <span>${tr.errorLog.yourAns}: <strong style="color:var(--rose);text-decoration:line-through;">${err.yourAnswer || '—'}</strong></span>
                  <span>${tr.errorLog.rightAns}: <strong style="color:var(--emerald);">${err.correctAnswer}</strong></span>
                </div>
                ${!err.resolved ? `
                  <div style="font-size:12.5px;font-weight:600;margin-bottom:8px;">${tr.errorLog.pickCause}</div>
                  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px;margin-bottom:12px;">
                    ${Object.entries(tr.errorLog.causes).map(([ckey, clabel]) => `
                      <button data-action="pick-error-cause" data-err="${err.id}" data-cause="${ckey}"
                        style="cursor:pointer;text-align:left;padding:9px 12px;border-radius:10px;font-size:12px;font-weight:600;border:1.5px solid ${err.cause === ckey ? 'var(--periwinkle)' : 'var(--border)'};background:${err.cause === ckey ? 'var(--periwinkle-soft)' : 'var(--surface)'};color:var(--text);">
                        ${err.cause === ckey ? '✓ ' : ''}${clabel}
                      </button>
                    `).join('')}
                  </div>
                  <div style="display:flex;flex-wrap:wrap;gap:10px;">
                    <input type="text" data-err-note="${err.id}" value="${(err.note || '').replace(/"/g, '&quot;')}" placeholder="${tr.errorLog.noteHint}"
                      style="flex:1;min-width:220px;padding:10px 14px;border-radius:10px;border:1.5px solid var(--border);background:var(--surface);color:var(--text);font-size:13px;" />
                    <button data-action="resolve-error" data-err="${err.id}" class="btn-lime">${tr.errorLog.confirmBtn}</button>
                  </div>
                ` : `
                  <div style="font-size:12.5px;color:var(--emerald);font-weight:600;">
                    ✓ ${tr.errorLog.causes[err.cause] || err.cause} ${err.note ? `— "${err.note}"` : ''}
                  </div>
                `}
              </div>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;
}

// ============================================================================
// VIEW 6 & 7: PARAPHRASE DUEL & LEADERBOARD
// ============================================================================
function renderParaphraseView() {
  const tr = t();
  const uz = state.lang === 'uz';
  const activePairs = PARAPHRASE_PAIRS.slice(0, 6);
  const card = PARAPHRASE_PAIRS[duel.flashIdx % PARAPHRASE_PAIRS.length];
  const rightOrder = [activePairs[2], activePairs[0], activePairs[4], activePairs[1], activePairs[5], activePairs[3]];

  return `
    <div class="page-wrap">
      <div class="card card-pad" style="margin-bottom:20px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:14px;">
        <div>
          <span class="pill pill-blue">PARAPHRASE HUNTING ENGINE</span>
          <h1 style="font-size:22px;font-weight:700;margin:8px 0 4px;">${tr.paraphrase.title}</h1>
          <p style="font-size:13px;color:var(--text-muted);margin:0;">${tr.paraphrase.sub}</p>
        </div>
        <div style="display:flex;gap:8px;">
          <button data-action="set-duel-mode" data-mode="duel" class="${duel.mode === 'duel' ? 'btn-lime' : 'btn-ghost'}">60s Speed Match</button>
          <button data-action="set-duel-mode" data-mode="flash" class="${duel.mode === 'flash' ? 'btn-lime' : 'btn-ghost'}">${tr.paraphrase.flashcards}</button>
        </div>
      </div>

      ${duel.mode === 'duel' ? `
        <div class="card card-pad">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:20px;">
            <div style="display:flex;gap:10px;">
              <span class="pill pill-blue">${duel.seconds}s</span>
              <span class="pill pill-amber">Combo x${duel.combo}</span>
              <span class="pill pill-green">${duel.score} pts</span>
            </div>
            <button data-action="start-duel" class="btn-lime"><span>▶ ${tr.paraphrase.startDuel}</span></button>
          </div>
          <div class="grid-12">
            <div class="col-6">
              <div style="font-size:12px;font-weight:700;color:var(--periwinkle);margin-bottom:10px;">${tr.paraphrase.qCol}</div>
              <div style="display:flex;flex-direction:column;gap:10px;">
                ${activePairs.map(item => {
                  const done = duel.matchedIds.includes(item.id);
                  const sel = duel.selectedQ === item.id;
                  return `
                    <button data-action="duel-pick-q" data-id="${item.id}" ${done ? 'disabled' : ''}
                      style="cursor:${done ? 'default' : 'pointer'};text-align:left;padding:13px 16px;border-radius:14px;font-size:13.5px;font-weight:600;border:1.5px solid ${done ? 'var(--emerald)' : sel ? 'var(--periwinkle)' : 'var(--border)'};background:${done ? 'var(--emerald-soft)' : sel ? 'var(--periwinkle-soft)' : 'var(--surface)'};color:var(--text);">
                      ${done ? '✓ ' : ''}${item.q}
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
            <div class="col-6">
              <div style="font-size:12px;font-weight:700;color:var(--emerald);margin-bottom:10px;">${tr.paraphrase.pCol}</div>
              <div style="display:flex;flex-direction:column;gap:10px;">
                ${rightOrder.map(item => {
                  const done = duel.matchedIds.includes(item.id);
                  return `
                    <button data-action="duel-pick-p" data-id="${item.id}" ${done ? 'disabled' : ''}
                      style="cursor:${done ? 'default' : 'pointer'};text-align:left;padding:13px 16px;border-radius:14px;font-size:13.5px;font-weight:600;border:1.5px solid ${done ? 'var(--emerald)' : 'var(--border)'};background:${done ? 'var(--emerald-soft)' : 'var(--surface-soft)'};color:var(--text);">
                      ${done ? '✓ ' : ''}${item.p}
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          </div>
        </div>
      ` : `
        <div class="card card-pad" style="max-width:620px;margin:0 auto;text-align:center;">
          <span class="pill pill-blue">CARD ${(duel.flashIdx % PARAPHRASE_PAIRS.length) + 1} / ${PARAPHRASE_PAIRS.length}</span>
          <div data-action="flip-flashcard" class="card-periwinkle" style="cursor:pointer;margin:20px 0;padding:36px 24px;">
            <div style="font-size:12px;opacity:0.8;font-weight:600;">${duel.flipped ? tr.paraphrase.pCol : tr.paraphrase.qCol}</div>
            <div style="font-size:22px;font-weight:700;margin-top:10px;">${duel.flipped ? card.p : card.q}</div>
            ${duel.flipped ? `<div style="font-size:13px;color:var(--lime);margin-top:12px;">${card.uz}</div>` : `<div style="font-size:12px;opacity:0.75;margin-top:14px;">(${uz ? 'Aylantirish uchun bosing' : 'Click to flip'})</div>`}
          </div>
          <div style="display:flex;justify-content:center;gap:12px;">
            <button data-action="flash-next" data-master="0" class="btn-ghost">${tr.paraphrase.againBtn}</button>
            <button data-action="flash-next" data-master="1" class="btn-lime">${tr.paraphrase.masteredBtn}</button>
          </div>
        </div>
      `}
    </div>
  `;
}

function renderLeaderboardView() {
  const tr = t();
  const bands = getLatestBands();
  const allRows = [
    ...COHORT_PEERS,
    {
      name: state.lang === 'uz' ? 'Siz (Ishtirokchi)' : 'You (Active Challenger)',
      startBand: state.startBand,
      currentBand: bands.avg,
      streak: state.streak,
      xp: state.xp,
      isYou: true
    }
  ];

  const sorted = [...allRows].sort((a, b) => {
    if (state.leaderboardTab === 'jump') {
      const jumpDiff = (b.currentBand - b.startBand) - (a.currentBand - a.startBand);
      return jumpDiff !== 0 ? jumpDiff : b.xp - a.xp;
    }
    return b.currentBand !== a.currentBand ? b.currentBand - a.currentBand : b.xp - a.xp;
  });

  return `
    <div class="page-wrap">
      <div class="card card-pad" style="margin-bottom:20px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:14px;">
        <div>
          <span class="pill pill-amber">COHORT STANDINGS</span>
          <h1 style="font-size:22px;font-weight:700;margin:8px 0 4px;">${tr.leaderboard.title}</h1>
          <p style="font-size:13px;color:var(--text-muted);margin:0;">${tr.leaderboard.sub}</p>
        </div>
        <div style="display:flex;gap:8px;">
          <button data-action="set-lb-tab" data-tab="jump" class="${state.leaderboardTab === 'jump' ? 'btn-lime' : 'btn-ghost'}">${tr.leaderboard.jumpTab}</button>
          <button data-action="set-lb-tab" data-tab="top" class="${state.leaderboardTab === 'top' ? 'btn-lime' : 'btn-ghost'}">${tr.leaderboard.topTab}</button>
        </div>
      </div>

      <div class="card" style="overflow:hidden;">
        ${sorted.map((r, i) => {
          const jump = (r.currentBand - r.startBand).toFixed(1);
          return `
            <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:15px 22px;border-bottom:1px solid var(--border);background:${r.isYou ? 'var(--periwinkle-soft)' : 'var(--surface)'};">
              <div style="display:flex;align-items:center;gap:14px;">
                <span style="width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12.5px;background:${i < 3 ? '#111827' : 'var(--surface-soft)'};color:${i < 3 ? '#d8fa4c' : 'var(--text-muted)'};">#${i + 1}</span>
                <div>
                  <div style="font-size:14px;font-weight:700;">
                    ${r.name}
                    ${r.isYou ? `<span class="pill pill-blue" style="margin-left:6px;font-size:10.5px;">${tr.leaderboard.you}</span>` : ''}
                  </div>
                  <div style="font-size:12px;color:var(--text-muted);">${r.streak}d • ${r.xp.toLocaleString()} XP</div>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:16px;font-size:13px;font-weight:700;">
                <span style="color:var(--text-muted);">Start: ${r.startBand.toFixed(1)}</span>
                <span>Now: <strong style="font-size:15px;color:var(--periwinkle);">${r.currentBand.toFixed(1)}</strong></span>
                <span class="pill pill-green">+${jump}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

// ============================================================================
// OFFICIAL INSPERA COMPUTER-DELIVERED IELTS (FULL-SCREEN EXAM SIMULATOR)
// ============================================================================
function renderCdiExamOverlay() {
  const uz = state.lang === 'uz';
  const testObj = getTestObj(cdiExam.testId);
  const isListen = cdiExam.skill === 'listening';
  const exam = getCdiExam(testObj.num, cdiExam.skill, testObj.label);
  const sections = isListen ? exam.parts : exam.passages;
  const activeSec = sections.find(s => s.part === cdiExam.part) || sections[0];

  const mins = String(Math.floor(cdiExam.secondsLeft / 60)).padStart(2, '0');
  const secs = String(cdiExam.secondsLeft % 60).padStart(2, '0');
  const urgent = cdiExam.secondsLeft <= 300;

  const audioEntry = getAudioForTestNum(testObj.num);
  const mp3Parts = audioEntry && audioEntry.parts ? audioEntry.parts : [];
  const activePartAudio = mp3Parts.find(p => p.part === cdiExam.part)?.url || (audioEntry && audioEntry.url) || null;

  const renderInlineLine = (lineStr, qMap) => {
    return lineStr.replace(/\{\{(\d+)\}\}/g, (_, nStr) => {
      const qNum = Number(nStr);
      const val = (cdiExam.answers[qNum] || '').replace(/"/g, '&quot;');
      const graded = cdiExam.graded ? cdiExam.graded.details.find(d => d.num === qNum) : null;
      const borderCol = graded ? (graded.correct ? '#16a34a' : '#dc2626') : '';
      return `<input type="text" class="cdi-inline-input" data-cdi-q="${qNum}" value="${val}" placeholder="${qNum}" style="${borderCol ? `border-color:${borderCol};border-width:2px;` : ''}" />` +
        (graded && !graded.correct ? `<span style="font-size:12px;font-weight:800;color:#dc2626;margin-right:6px;">(${qMap[qNum]?.answer})</span>` : '');
    });
  };

  const qMap = {};
  sections.forEach(sec => sec.questions.forEach(q => { qMap[q.num] = q; }));

  const renderBlocks = (sec) => {
    return sec.blocks.map(blk => {
      if (blk.kind === 'notes') {
        return `
          <div style="padding:18px 20px;border:1px solid var(--cdi-border);border-radius:4px;margin-bottom:18px;background:var(--cdi-surface);">
            <div style="font-weight:800;margin-bottom:12px;">${blk.heading}</div>
            <ul style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:10px;line-height:1.8;">
              ${blk.lines.map(ln => `<li>${renderInlineLine(ln, qMap)}</li>`).join('')}
            </ul>
          </div>
        `;
      }
      return `
        <div style="margin-bottom:18px;">
          <div style="font-weight:800;margin-bottom:10px;padding:8px 12px;background:var(--cdi-surface);border:1px solid var(--cdi-border);border-radius:4px;">${blk.heading}</div>
          ${blk.qNums.map(qNum => {
            const q = qMap[qNum];
            if (!q) return '';
            const val = cdiExam.answers[qNum] || '';
            const isFlag = Boolean(cdiExam.flagged[qNum]);
            const isCur = cdiExam.currentQ === qNum;
            const graded = cdiExam.graded ? cdiExam.graded.details.find(d => d.num === qNum) : null;
            return `
              <div id="cdi-q-card-${qNum}" class="cdi-q-block ${isCur ? 'focused' : ''}">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                  <div style="font-weight:700;line-height:1.5;">
                    <span class="cdi-q-num-badge">${qNum}</span>
                    ${q.prompt || (isListen ? `Question ${qNum}` : `Paragraph / Item ${qNum}`)}
                  </div>
                  <button data-action="cdi-toggle-flag" data-q="${qNum}" style="cursor:pointer;padding:3px 9px;border-radius:3px;border:1px solid var(--cdi-border);background:${isFlag ? '#f59e0b' : 'transparent'};color:${isFlag ? '#000' : 'inherit'};font-size:11.5px;font-weight:700;flex-shrink:0;">
                    ⚑ ${isFlag ? 'Flagged' : 'Flag'}
                  </button>
                </div>
                ${q.type === 'choice' ? `
                  <div style="margin-top:8px;">
                    ${q.options.map(opt => `
                      <label class="cdi-radio-row">
                        <input type="radio" name="cdi_q_${qNum}" value="${opt.replace(/"/g, '&quot;')}" data-cdi-q="${qNum}" ${val === opt ? 'checked' : ''} />
                        <span>${opt}</span>
                      </label>
                    `).join('')}
                  </div>
                ` : q.type === 'select' ? `
                  <div style="margin-top:10px;">
                    <select class="cdi-select" data-cdi-q="${qNum}">
                      <option value="">-- ${uz ? 'Tanlang' : 'Choose'} --</option>
                      ${q.options.map(opt => `<option value="${opt.replace(/"/g, '&quot;')}" ${val === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                    </select>
                  </div>
                ` : ''}
                ${graded ? `
                  <div style="margin-top:10px;padding:8px 12px;border-radius:4px;font-size:13px;background:${graded.correct ? 'rgba(22,163,74,0.14)' : 'rgba(220,38,38,0.14)'};">
                    <strong>${graded.correct ? '✓ Correct' : `✗ Answer: ${q.answer}`}</strong> — ${q.exp[state.lang]}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      `;
    }).join('');
  };

  return `
    <div class="cdi-fullscreen-overlay cdi-theme-${cdiExam.theme} cdi-size-${cdiExam.size}">
      <div class="cdi-topbar">
        <div style="display:flex;align-items:center;gap:12px;">
          <span class="cdi-ielts-mark">IELTS</span>
          <span style="font-weight:700;font-size:14px;">${testObj.label} • ${isListen ? 'Listening' : 'Academic Reading'}</span>
        </div>

        <div class="cdi-clock-pill ${urgent ? 'urgent' : ''}">
          <span id="cdi-clock-text">${mins}:${secs} ${uz ? 'qoldi' : 'remaining'}</span>
        </div>

        <div style="display:flex;align-items:center;gap:6px;">
          <button data-action="cdi-cycle-theme" class="cdi-top-btn">
            ${cdiExam.theme === 'standard' ? 'Standard' : cdiExam.theme === 'dark' ? 'Dark' : 'Yellow'}
          </button>
          <button data-action="cdi-cycle-size" class="cdi-top-btn">
            Aa ${cdiExam.size === 'regular' ? '100%' : cdiExam.size === 'large' ? '120%' : '140%'}
          </button>
          ${!cdiExam.graded ? `
            <button data-action="cdi-finish-exam" class="cdi-finish-btn">✓ ${uz ? 'Testni Yakunlash' : 'Finish Test'}</button>
          ` : `
            <button data-action="cdi-exit-exam" class="cdi-finish-btn" style="background:#4f6bff;">← ${uz ? 'Chiqish' : 'Exit'}</button>
          `}
          <button data-action="cdi-exit-exam" class="cdi-top-btn">✕</button>
        </div>
      </div>

      <div class="cdi-part-banner">
        <div>
          <strong style="font-size:14px;">${activeSec.title}</strong>
          <div style="font-size:12.5px;color:var(--cdi-muted);margin-top:2px;">${activeSec.instruction}</div>
        </div>
        ${isListen ? `
          <div>
            ${activePartAudio ? `<audio id="cdi-exam-audio" controls src="${activePartAudio}" style="height:34px;"></audio>` : `
              <button data-action="play-tts" class="cdi-top-btn" style="background:#4f6bff;color:#fff;border:none;">
                ${ttsSpeaking ? 'Stop Demo Audio' : 'Play Demo Audio'}
              </button>
            `}
          </div>
        ` : `
          <div style="font-size:12px;color:var(--cdi-muted);font-weight:600;">
            ${uz ? 'Matndan so\'zni belgilasangiz Highlighter chiqadi' : 'Select text in passage to Highlight'}
          </div>
        `}
      </div>

      ${cdiExam.graded ? `
        <div style="margin:0 16px 8px;padding:12px 18px;border-radius:4px;background:#111827;color:#fff;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;">
          <div style="font-size:15px;font-weight:700;">
            ${uz ? 'Imtihon Natijasi:' : 'Exam Result:'} Band ${cdiExam.graded.band.toFixed(1)} (${cdiExam.graded.correctCount} / 40)
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <button data-action="cdi-toggle-analysis" style="cursor:pointer;padding:6px 14px;border-radius:4px;border:none;background:#d8fa4c;color:#111827;font-weight:700;font-size:12.5px;">
              ${cdiExam.graded.showAnalysis
                ? (uz ? 'Savollarni Ko\'rish' : 'Review Questions')
                : (uz ? 'To\'liq Tahlilni Ochish' : 'Open Full Analysis')}
            </button>
          </div>
        </div>
      ` : ''}

      <div class="cdi-main-stage" id="cdi-main-stage">
        ${cdiExam.graded && cdiExam.graded.showAnalysis
          ? renderCdiAnalysisPanel(testObj, isListen, uz)
          : (isListen ? `
              <div class="cdi-listening-sheet" id="cdi-highlight-scope">${renderBlocks(activeSec)}</div>
            ` : `
              <div class="cdi-split-left" id="cdi-highlight-scope" style="width:${cdiExam.splitLeftPct}%;">
                <h2 style="font-size:1.25em;font-weight:700;margin:0 0 14px;">${activeSec.passageTitle}</h2>
                <div style="display:flex;flex-direction:column;gap:14px;">
                  ${activeSec.paragraphs.map(p => `<p style="margin:0;"><strong>${p.label}</strong> &nbsp;${p.text}</p>`).join('')}
                </div>
              </div>
              <div class="cdi-splitter" id="cdi-splitter">⋮</div>
              <div class="cdi-split-right">${renderBlocks(activeSec)}</div>
            `)
        }
      </div>

      <div class="cdi-bottom-nav">
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
          ${sections.map(sec => `
            <div class="cdi-part-group ${sec.part === cdiExam.part ? 'active-part' : ''}">
              <span class="cdi-part-label" data-action="cdi-switch-part" data-part="${sec.part}">
                ${isListen ? `Part ${sec.part}` : `Passage ${sec.part}`}
              </span>
              ${sec.questions.map(q => {
                const answered = Boolean((cdiExam.answers[q.num] || '').trim());
                const flagged = Boolean(cdiExam.flagged[q.num]);
                const cur = cdiExam.currentQ === q.num;
                return `
                  <button class="cdi-q-pill ${answered ? 'answered' : ''} ${flagged ? 'flagged' : ''} ${cur ? 'current' : ''}"
                    data-action="cdi-jump-q" data-part="${sec.part}" data-q="${q.num}">
                    ${q.num}
                  </button>
                `;
              }).join('')}
            </div>
          `).join('')}
        </div>
        <div style="display:flex;gap:6px;">
          <button class="cdi-arrow-btn" data-action="cdi-step-q" data-delta="-1">←</button>
          <button class="cdi-arrow-btn" data-action="cdi-step-q" data-delta="1">→</button>
        </div>
      </div>
    </div>
  `;
}

function renderCdiAnalysisPanel(testObj, isListen, uz) {
  const g = cdiExam.graded;
  const details = g.details || [];
  const onlyWrong = Boolean(g.onlyWrong);
  const rows = onlyWrong ? details.filter(d => !d.correct) : details;
  const pct = Math.round((g.correctCount / 40) * 100);

  // Per-part / per-passage stats
  const partMap = {};
  details.forEach(d => {
    if (!partMap[d.part]) partMap[d.part] = { part: d.part, total: 0, correct: 0 };
    partMap[d.part].total++;
    if (d.correct) partMap[d.part].correct++;
  });

  // Per-question-type stats
  const typeMap = {};
  details.forEach(d => {
    const qt = d.qType || 'General';
    if (!typeMap[qt]) typeMap[qt] = { qType: qt, total: 0, correct: 0 };
    typeMap[qt].total++;
    if (d.correct) typeMap[qt].correct++;
  });

  return `
    <div style="width:100%;height:100%;overflow-y:auto;padding:24px;background:var(--cdi-bg);color:var(--cdi-text);">
      <div style="max-width:1020px;margin:0 auto;display:flex;flex-direction:column;gap:18px;">
        <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(180px, 1fr));gap:12px;">
          <div style="padding:16px;border-radius:10px;background:#111827;color:#ffffff;">
            <div style="font-size:12px;opacity:0.75;">${uz ? 'Yakuniy Band' : 'Band Score'}</div>
            <div style="font-size:32px;font-weight:800;color:#d8fa4c;margin-top:4px;">${g.band.toFixed(1)}</div>
            <div style="font-size:12px;opacity:0.8;">${testObj.label} • ${isListen ? 'Listening' : 'Reading'}</div>
          </div>
          <div style="padding:16px;border-radius:10px;border:1px solid var(--cdi-border);background:var(--cdi-surface);">
            <div style="font-size:12px;color:var(--cdi-muted);">${uz ? 'To\'g\'ri Javoblar' : 'Correct Answers'}</div>
            <div style="font-size:30px;font-weight:800;color:#16a34a;margin-top:4px;">${g.correctCount} / 40</div>
            <div style="font-size:12px;color:var(--cdi-muted);">${pct}% ${uz ? 'aniqlik' : 'accuracy'}</div>
          </div>
          <div style="padding:16px;border-radius:10px;border:1px solid var(--cdi-border);background:var(--cdi-surface);">
            <div style="font-size:12px;color:var(--cdi-muted);">${uz ? 'Xato Javoblar' : 'Mistakes'}</div>
            <div style="font-size:30px;font-weight:800;color:#dc2626;margin-top:4px;">${g.wrongCount}</div>
            <div style="font-size:12px;color:var(--cdi-muted);">${uz ? 'tahlil uchun' : 'to review'}</div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(280px, 1fr));gap:14px;">
          <div style="padding:16px;border-radius:10px;border:1px solid var(--cdi-border);background:var(--cdi-surface);">
            <div style="font-size:13px;font-weight:800;margin-bottom:10px;">
              ${isListen ? (uz ? 'Part bo\'yicha tahlil' : 'Part Breakdown') : (uz ? 'Passage bo\'yicha tahlil' : 'Passage Breakdown')}
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${Object.values(partMap).map(p => {
                const ratio = Math.round((p.correct / p.total) * 100);
                return `
                  <div style="display:flex;align-items:center;gap:10px;font-size:12.5px;">
                    <strong style="min-width:82px;">${isListen ? 'Part' : 'Passage'} ${p.part}</strong>
                    <div style="flex:1;height:8px;border-radius:99px;background:var(--cdi-border);overflow:hidden;">
                      <div style="width:${ratio}%;height:100%;background:${ratio >= 75 ? '#16a34a' : ratio >= 50 ? '#4f6bff' : '#dc2626'};"></div>
                    </div>
                    <span style="min-width:54px;text-align:right;font-weight:700;">${p.correct}/${p.total}</span>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div style="padding:16px;border-radius:10px;border:1px solid var(--cdi-border);background:var(--cdi-surface);">
            <div style="font-size:13px;font-weight:800;margin-bottom:10px;">
              ${uz ? 'Savol turlari bo\'yicha tahlil' : 'Question Type Accuracy'}
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${Object.values(typeMap).map(t => {
                const ratio = Math.round((t.correct / t.total) * 100);
                return `
                  <div style="display:flex;align-items:center;justify-content:space-between;font-size:12.5px;padding:4px 0;border-bottom:1px dashed var(--cdi-border);">
                    <span>${t.qType}</span>
                    <span style="font-weight:700;color:${ratio >= 75 ? '#16a34a' : ratio >= 50 ? '#4f6bff' : '#dc2626'};">${t.correct}/${t.total} (${ratio}%)</span>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>

        <div style="padding:16px;border-radius:10px;border:1px solid var(--cdi-border);background:var(--cdi-surface);">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">
            <strong style="font-size:14px;">${uz ? '1–40 Savollar Bo\'yicha Batafsil Tahlil' : 'Detailed Question-by-Question Analysis'}</strong>
            <div style="display:flex;gap:6px;">
              <button data-action="cdi-analysis-filter" data-filter="all" style="cursor:pointer;padding:5px 12px;border-radius:6px;border:1px solid var(--cdi-border);background:${!onlyWrong ? '#111827' : 'transparent'};color:${!onlyWrong ? '#d8fa4c' : 'var(--cdi-text)'};font-size:12px;font-weight:700;">
                ${uz ? 'Barchasi (40)' : 'All (40)'}
              </button>
              <button data-action="cdi-analysis-filter" data-filter="wrong" style="cursor:pointer;padding:5px 12px;border-radius:6px;border:1px solid var(--cdi-border);background:${onlyWrong ? '#dc2626' : 'transparent'};color:${onlyWrong ? '#fff' : 'var(--cdi-text)'};font-size:12px;font-weight:700;">
                ${uz ? `Faqat Xatolar (${g.wrongCount})` : `Mistakes Only (${g.wrongCount})`}
              </button>
            </div>
          </div>

          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:12.5px;">
              <thead>
                <tr style="text-align:left;border-bottom:2px solid var(--cdi-border);">
                  <th style="padding:8px 6px;">Q#</th>
                  <th style="padding:8px 6px;">${isListen ? 'Part' : 'Passage'}</th>
                  <th style="padding:8px 6px;">${uz ? 'Savol turi' : 'Type'}</th>
                  <th style="padding:8px 6px;">${uz ? 'Sizning javobingiz' : 'Your Answer'}</th>
                  <th style="padding:8px 6px;">${uz ? 'To\'g\'ri javob' : 'Correct Answer'}</th>
                  <th style="padding:8px 6px;">${uz ? 'Holat' : 'Status'}</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map(d => `
                  <tr style="border-bottom:1px solid var(--cdi-border);background:${d.correct ? 'transparent' : 'rgba(220,38,38,0.06)'};">
                    <td style="padding:8px 6px;font-weight:700;">Q${d.num}</td>
                    <td style="padding:8px 6px;">${isListen ? 'Part' : 'Passage'} ${d.part}</td>
                    <td style="padding:8px 6px;color:var(--cdi-muted);">${d.qType || '-'}</td>
                    <td style="padding:8px 6px;font-weight:600;color:${d.correct ? '#16a34a' : '#dc2626'};">${d.yourAnswer || '(Blank)'}</td>
                    <td style="padding:8px 6px;font-weight:700;color:#16a34a;">${d.correctAnswer}</td>
                    <td style="padding:8px 6px;font-weight:700;color:${d.correct ? '#16a34a' : '#dc2626'};">${d.correct ? '✓ To\'g\'ri' : '✕ Xato'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderPodcastsView() {
  const uz = state.lang === 'uz';
  const videos = mediaLibrary.videos || [];
  const active = videos.find(v => v.num === activePodcastNum) || videos[0] || null;

  return `
    <div class="page-wrap">
      <div class="card card-pad">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <span style="font-size:12px;font-weight:700;color:var(--periwinkle);text-transform:uppercase;">
            ${uz ? 'Barcha 100 ta Video Podcast (2 marta bosing → Ochiladi)' : 'All 100 Video Podcasts (Double-click → Watch)'}
          </span>
          <span style="font-size:12px;font-weight:600;color:var(--text-muted);">
            ${videos.length} / 100
          </span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(220px, 1fr));gap:10px;">
          ${videos.map(v => {
            const isAct = active && v.num === active.num;
            return `
              <button data-action="pick-podcast" data-num="${v.num}"
                title="${uz ? '2 marta bosing → Video ochiladi' : 'Double-click to watch video'}"
                style="cursor:pointer;padding:11px 13px;border-radius:12px;text-align:left;border:1.5px solid ${isAct ? 'var(--periwinkle)' : 'var(--border)'};background:${isAct ? 'var(--periwinkle)' : 'var(--surface-soft)'};color:${isAct ? '#fff' : 'var(--text)'};display:flex;flex-direction:column;gap:4px;">
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;opacity:0.85;font-weight:700;">
                  <span>Podcast #${v.num}</span>
                  <span>▶</span>
                </div>
                <div style="font-size:12.5px;font-weight:600;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">
                  ${v.title.replace(/[*_`#]/g, '')}
                </div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderPodcastOverlay() {
  const uz = state.lang === 'uz';
  const videos = mediaLibrary.videos || [];
  const active = videos.find(v => v.num === podcastOverlay.num) || videos[0] || { num: podcastOverlay.num, msgId: 355, title: `Podcast #${podcastOverlay.num}` };
  const isScript = podcastOverlay.mode === 'script';
  const speeds = isScript ? [1, 1.25, 1.5, 1.75, 2, 2.5, 3] : [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
  const curChunk = (podcastOverlay.chunks && podcastOverlay.chunks[podcastOverlay.chunkIdx]) || null;

  return `
    <div style="position:fixed;inset:0;z-index:9999;background:#020617;color:#f8fafc;display:flex;flex-direction:column;">
      <div style="min-height:56px;background:#111827;border-bottom:1px solid #334155;padding:8px 18px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;max-width:420px;">
          <span style="background:#4f6bff;color:#fff;padding:2px 9px;border-radius:6px;font-weight:800;font-size:12px;flex-shrink:0;">VIDEO</span>
          <strong style="font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">#${active.num}. ${active.title.replace(/[*_`#]/g, '')}</strong>
        </div>

        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
          <div style="display:flex;gap:4px;background:#1e293b;padding:3px;border-radius:9px;border:1px solid #334155;">
            <button data-action="pod-set-mode" data-mode="video" data-msgid="${active.msgId}"
              style="cursor:pointer;padding:5px 11px;border-radius:7px;border:none;font-size:12px;font-weight:700;background:${!isScript ? '#d8fa4c' : 'transparent'};color:${!isScript ? '#111827' : '#cbd5e1'};">
              Video
            </button>
            <button data-action="pod-set-mode" data-mode="script" data-msgid="${active.msgId}"
              style="cursor:pointer;padding:5px 11px;border-radius:7px;border:none;font-size:12px;font-weight:700;background:${isScript ? '#d8fa4c' : 'transparent'};color:${isScript ? '#111827' : '#cbd5e1'};">
              ${uz ? 'Script Yozish (5 so\'z)' : 'Script Dictation (5 words)'}
            </button>
          </div>
          ${!isScript ? `
            <button data-action="toggle-video-subtitles" class="${videoSubtitlesOn ? 'btn-lime' : 'btn-ghost'}" style="padding:6px 12px;font-size:12px;${!videoSubtitlesOn ? 'color:#cbd5e1;border-color:#334155;' : ''}">
              CC Subtitles: ${videoSubtitlesOn ? 'ON' : 'OFF'}
            </button>
          ` : ''}
          <div style="display:flex;flex-wrap:wrap;gap:3px;align-items:center;background:#1e293b;padding:3px;border-radius:9px;border:1px solid #334155;">
            ${speeds.map(sp => `
              <button data-action="set-video-speed" data-speed="${sp}"
                style="cursor:pointer;padding:4px 8px;border-radius:6px;border:none;font-size:11.5px;font-weight:700;background:${videoSpeed === sp ? '#4f6bff' : 'transparent'};color:#f8fafc;">
                ${sp}x
              </button>
            `).join('')}
          </div>
          <button data-action="exit-podcast-overlay" class="btn-lime" style="padding:6px 14px;font-size:12.5px;">
            <span>${uz ? 'Chiqish' : 'Exit'}</span>
            <span class="circle-dot">✕</span>
          </button>
        </div>
      </div>

      <div style="flex:1;display:flex;align-items:center;justify-content:center;padding:18px;overflow:hidden;">
        <div class="video-stage-wrap" style="width:100%;max-width:1040px;">
          <div class="video-brand-watermark">
            <span class="dot">✦</span>
            <span>NOVABAND</span>
          </div>
          ${!active.cached ? `<div id="pod-loading-pill" style="position:absolute;top:14px;left:14px;z-index:20;padding:6px 12px;border-radius:99px;background:rgba(15,23,42,0.85);color:#d8fa4c;font-size:12px;font-weight:700;border:1px solid rgba(216,250,76,0.35);">⏳ Video tayyorlanmoqda (0 MB)...</div>` : ''}
          <video id="ted-video-player" controls playsinline ${!isScript && active.cached ? 'autoplay' : ''} preload="auto"
            oncanplay="var p=document.getElementById('pod-loading-pill');if(p)p.remove();"
            onloadeddata="var p=document.getElementById('pod-loading-pill');if(p)p.remove();"
            ${active.cached ? `src="/api/ted-video?msgId=${active.msgId}"` : `data-pending-msgid="${active.msgId}"`}
            style="width:100%;max-height:calc(100vh - 110px);display:block;background:#020617;">
          </video>
          ${!isScript ? `<div id="pod-live-sub" style="display:none;position:absolute;left:50%;bottom:54px;transform:translateX(-50%);z-index:25;max-width:90%;padding:6px 14px;border-radius:10px;background:rgba(2,6,23,0.84);color:#f8fafc;font-size:15px;font-weight:600;text-align:center;line-height:1.4;pointer-events:none;box-shadow:0 4px 16px rgba(0,0,0,0.45);"></div>` : ''}
          ${isScript ? `<div id="pod-dictation-bar" class="video-dictation-bar">${renderDictationBarHtml()}</div>` : ''}
        </div>
      </div>
    </div>
  `;
}

function renderArticlesView() {
  const uz = state.lang === 'uz';
  const articles = mediaLibrary.articles || [];
  const active = articles.find(a => a.num === activeArticleNum) || articles[0] || null;

  return `
    <div class="page-wrap">
      <div class="card card-pad">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <span style="font-size:12px;font-weight:700;color:var(--periwinkle);text-transform:uppercase;">
            ${uz ? 'Barcha 100 ta Maqola — PDF (2 marta bosing → Ochiladi)' : 'All 100 Articles — PDF (Double-click → Open)'}
          </span>
          <span style="font-size:12px;font-weight:600;color:var(--text-muted);">
            ${articles.length} / 100
          </span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(220px, 1fr));gap:10px;">
          ${articles.map(a => {
            const isAct = active && a.num === active.num;
            return `
              <button data-action="pick-article" data-num="${a.num}"
                title="${uz ? '2 marta bosing → PDF ochiladi' : 'Double-click to open PDF'}"
                style="cursor:pointer;padding:11px 13px;border-radius:12px;text-align:left;border:1.5px solid ${isAct ? 'var(--periwinkle)' : 'var(--border)'};background:${isAct ? 'var(--periwinkle)' : 'var(--surface-soft)'};color:${isAct ? '#fff' : 'var(--text)'};display:flex;flex-direction:column;gap:4px;">
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;opacity:0.85;font-weight:700;">
                  <span>Article #${a.num}</span>
                  <span>PDF →</span>
                </div>
                <div style="font-size:12.5px;font-weight:600;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">
                  ${a.title}
                </div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

function getArticleTargetWords() {
  const custom = (state.vocab || []).slice(0, 4).map(v => String(v.word || '').toLowerCase()).filter(Boolean);
  const defaults = ['significant', 'although', 'however', 'consequently'];
  return [...new Set([...custom, ...defaults])].slice(0, 4);
}

function renderArticleWritePanel(active, uz) {
  const txt = articleOverlay.text || '';
  const words = txt.trim().split(/\s+/).filter(Boolean);
  const wc = words.length;
  const low = txt.toLowerCase();
  const targets = getArticleTargetWords();
  const usedTargets = targets.filter(w => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(low));
  const linkers = ['although', 'because', 'however', 'moreover', 'therefore', 'for instance', 'for example', 'whereas'];
  const usedLinkers = linkers.filter(l => low.includes(l));
  const res = articleOverlay.result;

  return `
    <div style="flex:1;overflow-y:auto;padding:20px;background:#0b0f19;color:#f8fafc;">
      <div style="max-width:1080px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fit, minmax(320px, 1fr));gap:16px;">
        <div style="background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);border-radius:16px;padding:18px 20px;display:flex;flex-direction:column;gap:14px;">
          <div>
            <span class="pill" style="background:rgba(79,107,255,0.22);color:#a5b4fc;font-size:11px;">WRITING + SPEAKING RETELL</span>
            <h2 style="font-size:18px;font-weight:800;margin:8px 0 6px;">#${active.num}. ${active.title}</h2>
            <p style="font-size:13px;color:#cbd5e1;margin:0;line-height:1.55;">
              ${uz
                ? 'Maqolani o‘qib bo‘lgach, matnga qaramasdan o‘z so‘zlaringizda 60–100 so‘zlik xulosa va fikr yozing. Bu ham Writing, ham Speaking uchun lug‘atni faollashtiradi.'
                : 'Write a 60–100 word paraphrase summary & opinion without looking back at the text.'}
            </p>
          </div>

          <div style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.1);border-radius:12px;padding:12px 14px;">
            <div style="font-size:12px;font-weight:700;color:#d8fa4c;margin-bottom:8px;">
              ${uz ? '🎯 Quyidagi so‘zlarni ishlating (ishlatilsa yashil bo‘ladi):' : '🎯 Target words to include:'}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${targets.map(w => {
                const ok = usedTargets.includes(w);
                return `<span style="padding:4px 10px;border-radius:99px;font-size:12px;font-weight:700;background:${ok ? 'rgba(34,197,94,0.22)' : 'rgba(255,255,255,0.08)'};color:${ok ? '#86efac' : '#e2e8f0'};border:1px solid ${ok ? 'rgba(34,197,94,0.5)' : 'rgba(255,255,255,0.14)'};">${ok ? '✓ ' : ''}${w}</span>`;
              }).join('')}
            </div>
          </div>

          <div style="background:rgba(216,250,76,0.07);border:1px solid rgba(216,250,76,0.3);border-radius:12px;padding:13px 14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <div>
                <div style="font-size:12.5px;font-weight:800;color:#d8fa4c;">🎙️ ${uz ? '3-Qadam: Og‘zaki Retell (Speaking)' : 'Step 3: Oral Retell (Speaking)'}</div>
                <div style="font-size:12px;color:#cbd5e1;margin-top:2px;">
                  ${uz ? 'Yozganingizga qaramasdan 45 soniya ichida ovoz chiqarib aytib bering.' : 'Speak your summary aloud in 45 seconds without reading.'}
                </div>
              </div>
              <button data-action="article-retell-toggle" class="btn-lime" style="padding:6px 12px;font-size:12px;">
                <span>${articleOverlay.retellRunning ? `⏹ ${articleOverlay.retellSec}s` : `▶ ${articleOverlay.retellSec}s Taymer`}</span>
              </button>
            </div>
          </div>
        </div>

        <div style="background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);border-radius:16px;padding:18px 20px;display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <strong style="font-size:14.5px;">${uz ? '✍️ Xulosa + Shaxsiy Fikr (60–100 so‘z)' : '✍️ Summary + Opinion (60–100 words)'}</strong>
            <span id="article-wc-badge" style="font-size:12px;font-weight:700;padding:3px 10px;border-radius:99px;background:${wc >= 60 ? 'rgba(34,197,94,0.2)' : 'rgba(79,107,255,0.22)'};color:${wc >= 60 ? '#86efac' : '#a5b4fc'};">
              ${wc} / 60+ ${uz ? 'so‘z' : 'words'}
            </span>
          </div>

          <textarea id="article-write-box" rows="9"
            placeholder="${uz ? 'Maqola asosida o‘z so‘zlaringizda yozing... Masalan: The article highlights that... Although..., I believe that... For instance, ...' : 'Write your paraphrase summary and opinion here...'}"
            style="width:100%;padding:12px 14px;border-radius:12px;border:1.5px solid rgba(255,255,255,0.16);background:rgba(15,23,42,0.85);color:#f8fafc;font-size:14px;line-height:1.6;resize:vertical;box-sizing:border-box;">${txt}</textarea>

          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
            <span style="font-size:12px;color:#94a3b8;">
              ${uz ? `Bog‘lovchilar: ${usedLinkers.length} ta (${usedLinkers.join(', ') || 'hali yo‘q'})` : `Linkers: ${usedLinkers.length}`}
            </span>
            <button data-action="article-write-check" class="btn-lime" style="padding:8px 16px;font-size:13px;">
              <span>${uz ? 'Tekshirish & +25 XP →' : 'Check & +25 XP →'}</span>
            </button>
          </div>

          ${res ? `
            <div style="margin-top:4px;padding:12px 14px;border-radius:12px;background:rgba(34,197,94,0.12);border:1px solid rgba(34,197,94,0.35);font-size:13px;line-height:1.55;">
              <div style="font-weight:800;color:#86efac;margin-bottom:4px;">${res.headline}</div>
              <div style="color:#e2e8f0;">${res.tip}</div>
            </div>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

function renderArticleOverlay() {
  const uz = state.lang === 'uz';
  const articles = mediaLibrary.articles || [];
  const active = articles.find(a => a.num === articleOverlay.num) || articles[0] || { num: articleOverlay.num, msgId: 0, title: `Article #${articleOverlay.num}` };
  const isWrite = articleOverlay.mode === 'write';
  return `
    <div style="position:fixed;inset:0;z-index:9999;background:#0f172a;display:flex;flex-direction:column;">
      <div style="height:54px;background:#111827;color:#f8fafc;border-bottom:1px solid #334155;padding:0 18px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-shrink:0;">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
          <span style="background:#d8fa4c;color:#111827;padding:2px 9px;border-radius:6px;font-weight:800;font-size:12px;flex-shrink:0;">PDF</span>
          <strong style="font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">#${active.num}. ${active.title}</strong>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
          <div style="display:flex;gap:4px;background:rgba(255,255,255,0.08);padding:3px;border-radius:10px;">
            <button data-action="article-set-mode" data-mode="read"
              style="cursor:pointer;border:none;border-radius:7px;padding:5px 11px;font-size:12px;font-weight:700;background:${!isWrite ? '#d8fa4c' : 'transparent'};color:${!isWrite ? '#111827' : '#cbd5e1'};">
              📖 ${uz ? 'Maqola' : 'Read'}
            </button>
            <button data-action="article-set-mode" data-mode="write"
              style="cursor:pointer;border:none;border-radius:7px;padding:5px 11px;font-size:12px;font-weight:700;background:${isWrite ? '#d8fa4c' : 'transparent'};color:${isWrite ? '#111827' : '#cbd5e1'};">
              ✍️ ${uz ? 'Writing + Retell' : 'Writing + Retell'}
            </button>
          </div>
          ${!isWrite ? `<span style="font-size:12px;color:#cbd5e1;">${uz ? '💡 So\'z ustiga 2 marta bosing → tarjima' : '💡 Double-click word → translate'}</span>` : ''}
          <button data-action="exit-article-overlay" class="btn-lime" style="padding:6px 14px;font-size:12.5px;">
            <span>${uz ? 'Chiqish' : 'Exit'}</span>
            <span class="circle-dot">✕</span>
          </button>
        </div>
      </div>
      ${isWrite
        ? renderArticleWritePanel(active, uz)
        : `<div id="article-reader-body" class="pdf-stage-wrap" data-pdf-url="/media_library/articles_pdfs/${active.msgId}.pdf" style="flex:1;max-height:none;border-radius:0;">
             <div style="color:#cbd5e1;font-size:13px;padding:30px;">PDF yuklanmoqda...</div>
           </div>`
      }
    </div>
  `;
}

function renderSkillVideoStrip(category, items, uz) {
  if (!items || !items.length) return '';
  const title = category === 'listening'
    ? (uz ? `🎬 Listening Video Darslar (${items.length})` : `🎬 Listening Video Lessons (${items.length})`)
    : (uz ? `🎬 Reading Video Darslar (${items.length})` : `🎬 Reading Video Lessons (${items.length})`);
  return `
    <div class="card card-pad" style="margin-bottom:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
        <strong style="font-size:15px;">${title}</strong>
        <span style="font-size:12px;color:var(--text-muted);">${uz ? 'Darsni ochish uchun ustiga bosing' : 'Click any video lesson to watch'}</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(230px, 1fr));gap:10px;">
        ${items.map((v, i) => `
          <button data-action="open-course-video" data-category="${category}" data-idx="${i}"
            style="cursor:pointer;text-align:left;padding:12px 14px;border-radius:12px;border:1.5px solid var(--border);background:var(--surface-soft);color:var(--text);display:flex;flex-direction:column;gap:6px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <span class="pill pill-blue" style="font-size:10.5px;">VIDEO #${i + 1}</span>
              <span style="font-size:11px;color:var(--text-muted);">${v.sizeMb ? `${v.sizeMb} MB` : 'HD'} ${v.cached ? '• ✓' : ''}</span>
            </div>
            <div style="font-size:13px;font-weight:700;line-height:1.35;">${v.title}</div>
          </button>
        `).join('')}
      </div>
    </div>
  `;
}

function renderSpeakingCourseView() {
  const uz = state.lang === 'uz';
  const lessons = speakingCourse.lessons || [];
  const watched = Array.isArray(state.watchedSpeaking) ? state.watchedSpeaking : [];
  return `
    <div class="page-wrap">
      <div class="novacore-hero" style="margin-bottom:18px;padding:22px 24px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
          <div>
            <span class="pill pill-blue">SPEAKING COURSE • 30 KUNLIK VIDEO DARSLAR</span>
            <h1 style="font-size:23px;font-weight:800;margin:8px 0 4px;">${uz ? '30 Kunlik Speaking Mastery Kursi (Part 1, 2, 3)' : '30-Day IELTS Speaking Video Course'}</h1>
            <p style="font-size:13px;color:#334155;margin:0;">${uz ? 'Band 9 g‘oyalar, topic vocabulary va javob berish strategiyalari bo‘yicha 30 ta video dars.' : '30 structured video lessons covering Band 9 ideas, vocabulary, and Part 1–3 strategies.'}</p>
          </div>
          <span class="pill pill-green">${watched.length} / ${lessons.length} ${uz ? 'Ko‘rildi' : 'Watched'}</span>
        </div>
      </div>

      <div class="card card-pad">
        ${lessons.length === 0
          ? `<div style="padding:20px;text-align:center;color:var(--text-muted);">${uz ? 'Darslar yuklanmoqda...' : 'Loading speaking lessons...'}</div>`
          : `<div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(240px, 1fr));gap:10px;">
              ${lessons.map((l, i) => {
                const done = watched.includes(l.msgId);
                return `
                  <button data-action="open-course-video" data-category="speaking" data-idx="${i}"
                    style="cursor:pointer;text-align:left;padding:13px 14px;border-radius:13px;border:1.5px solid ${done ? 'var(--emerald)' : 'var(--border)'};background:${done ? 'var(--emerald-soft)' : 'var(--surface-soft)'};color:var(--text);display:flex;flex-direction:column;gap:6px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                      <span class="pill ${done ? 'pill-green' : 'pill-blue'}" style="font-size:10.5px;">${done ? '✓ ' : ''}Day ${l.num || (i + 1)}</span>
                      <span style="font-size:11px;color:var(--text-muted);">${l.sizeMb ? `${l.sizeMb} MB` : 'HD'} ${l.cached ? '• ⚡' : ''}</span>
                    </div>
                    <div style="font-size:13px;font-weight:700;line-height:1.35;">${l.title}</div>
                  </button>
                `;
              }).join('')}
            </div>`
        }
      </div>
    </div>
  `;
}

function renderFullMockView() {
  const uz = state.lang === 'uz';
  const stage = fullMock.stage || 'intro';
  if (stage === 'intro') {
    return `
      <div class="page-wrap">
        <div class="novacore-hero" style="padding:28px;margin-bottom:18px;">
          <span class="pill pill-blue">🎯 FULL EXAM SIMULATION • REAL TIMING</span>
          <h1 style="font-size:26px;font-weight:800;margin:10px 0 6px;">${uz ? 'To‘liq IELTS Imtihon Simulyatsiyasi (Listening + Reading + Writing)' : 'Full IELTS Exam Simulation'}</h1>
          <p style="font-size:14px;color:#334155;max-width:680px;margin:0 0 18px;line-height:1.6;">
            ${uz
              ? 'Haqiqiy imtihon kuni charchoq va vaqt bosimini his qilish uchun 3 ta bo‘limni ketma-ket ishlang: 1) Listening (30 daq), 2) Reading (60 daq), 3) Writing Task 2 (40 daq).'
              : 'Train exam stamina with 3 back-to-back sections: Listening (30m) → Reading (60m) → Writing Task 2 (40m).'}
          </p>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
            <label style="font-size:13px;font-weight:700;">${uz ? 'Test raqami (1–32):' : 'Test # (1–32):'}</label>
            <input id="fm-test-num" type="number" min="1" max="32" value="${fullMock.testNum}" style="width:74px;padding:7px 10px;border-radius:9px;border:1.5px solid var(--border);font-weight:700;" />
            <button data-action="fm-start" class="btn-lime"><span>${uz ? 'Imtihonni Boshlash →' : 'Start Full Mock →'}</span></button>
          </div>
        </div>
      </div>
    `;
  }

  const mins = String(Math.floor(fullMock.timerSec / 60)).padStart(2, '0');
  const secs = String(fullMock.timerSec % 60).padStart(2, '0');

  if (stage === 'listening' || stage === 'reading') {
    const isL = stage === 'listening';
    const exam = getCdiExam(fullMock.testNum, stage, `Full Mock #${fullMock.testNum}`);
    const secsArr = isL ? exam.parts : exam.passages;
    const ansMap = isL ? fullMock.lAnswers : fullMock.rAnswers;
    const audioEntry = isL ? getAudioForTestNum(fullMock.testNum) : null;
    const firstAudio = audioEntry?.parts?.[0]?.url || audioEntry?.url || '';
    return `
      <div class="page-wrap">
        <div class="card card-pad" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;position:sticky;top:8px;z-index:20;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="pill pill-blue">${isL ? '1-BOSQICH: LISTENING' : '2-BOSQICH: READING'}</span>
            <strong>Full Mock #${fullMock.testNum} (40 Savol)</strong>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="pill pill-green">⏱️ ${mins}:${secs}</span>
            <button data-action="fm-next-stage" class="btn-primary">${isL ? 'Readingga O‘tish →' : 'Writingga O‘tish →'}</button>
          </div>
        </div>
        ${isL && firstAudio ? `<div class="card card-pad" style="margin-bottom:14px;"><audio controls src="${firstAudio}" style="width:100%;"></audio></div>` : ''}
        <div style="display:flex;flex-direction:column;gap:14px;">
          ${secsArr.map(sec => `
            <div class="card card-pad">
              <strong style="font-size:15px;color:var(--periwinkle);">${sec.title || `Part ${sec.part}`}</strong>
              ${sec.passage ? `<div style="margin:10px 0;padding:12px;border-radius:10px;background:var(--surface-soft);font-size:13.5px;line-height:1.6;max-height:280px;overflow-y:auto;">${sec.passage}</div>` : ''}
              <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(260px, 1fr));gap:10px;margin-top:10px;">
                ${sec.questions.map(q => `
                  <div style="padding:10px;border-radius:10px;background:var(--surface-soft);border:1px solid var(--border);font-size:12.5px;">
                    <div style="font-weight:700;margin-bottom:5px;">Q${q.num}. ${q.prompt || q.qType}</div>
                    ${q.options ? `
                      <select data-fm-q="${q.num}" data-fm-skill="${stage}" style="width:100%;padding:6px 8px;border-radius:8px;border:1px solid var(--border);">
                        <option value="">-- Tanlang --</option>
                        ${q.options.map(o => `<option value="${o}" ${ansMap[q.num] === o ? 'selected' : ''}>${o}</option>`).join('')}
                      </select>
                    ` : `<input data-fm-q="${q.num}" data-fm-skill="${stage}" value="${escapeHtml(ansMap[q.num] || '')}" placeholder="Javob..." style="width:100%;padding:6px 8px;border-radius:8px;border:1px solid var(--border);box-sizing:border-box;" />`}
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  if (stage === 'writing') {
    const wc = (fullMock.wEssay || '').trim().split(/\s+/).filter(Boolean).length;
    return `
      <div class="page-wrap">
        <div class="card card-pad" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="pill pill-green">3-BOSQICH: WRITING TASK 2</span>
            <span class="pill pill-blue">${wc} / 250+ so‘z</span>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="pill pill-green">⏱️ ${mins}:${secs}</span>
            <button data-action="fm-finish" class="btn-lime" ${fullMock.loading ? 'disabled' : ''}><span>${fullMock.loading ? 'Baholanmoqda...' : 'Imtihonni Yakunlash ✓'}</span></button>
          </div>
        </div>
        <div class="card card-pad" style="margin-bottom:14px;">
          <strong style="font-size:14px;">Task 2 Mavzusi:</strong>
          <p style="font-size:14px;line-height:1.6;margin:8px 0 0;">${fullMock.wPrompt}</p>
        </div>
        <div class="card card-pad">
          <textarea id="fm-writing-box" rows="14" placeholder="Write at least 250 words..." style="width:100%;padding:14px;border-radius:12px;border:1.5px solid var(--border);background:var(--surface-soft);color:var(--text);font-size:14px;line-height:1.65;box-sizing:border-box;">${fullMock.wEssay}</textarea>
        </div>
      </div>
    `;
  }

  const r = fullMock.result || {};
  return `
    <div class="page-wrap">
      <div class="novacore-hero" style="padding:26px;margin-bottom:16px;">
        <span class="pill pill-green">✓ FULL MOCK YAKUNLANDI</span>
        <h1 style="font-size:34px;font-weight:800;margin:10px 0 6px;">Overall Band: ${Number(r.overall || 0).toFixed(1)} / 9.0</h1>
        <div class="grid-3" style="margin-top:16px;">
          <div class="novacore-glass" style="padding:14px 16px;"><strong>Listening</strong><div style="font-size:24px;font-weight:800;color:var(--periwinkle);">${Number(r.lBand || 0).toFixed(1)}</div><div style="font-size:12px;">${r.lCorrect || 0} / 40 to‘g‘ri</div></div>
          <div class="novacore-glass" style="padding:14px 16px;"><strong>Reading</strong><div style="font-size:24px;font-weight:800;color:var(--periwinkle);">${Number(r.rBand || 0).toFixed(1)}</div><div style="font-size:12px;">${r.rCorrect || 0} / 40 to‘g‘ri</div></div>
          <div class="novacore-glass" style="padding:14px 16px;"><strong>Writing</strong><div style="font-size:24px;font-weight:800;color:var(--periwinkle);">${Number(r.wBand || 0).toFixed(1)}</div><div style="font-size:12px;">${r.wWords || 0} so‘z</div></div>
        </div>
        <div style="margin-top:16px;"><button data-action="fm-reset" class="btn-primary">Yana Full Mock Ishlash →</button></div>
      </div>
    </div>
  `;
}

function renderWritingPracticeView() {
  const uz = state.lang === 'uz';
  const isT1 = wpState.taskType === 'task1';
  const list = isT1 ? (tushganWriting.task1 || []) : (tushganWriting.task2 || []);
  const active = list.find(x => x.num === wpState.num) || list[0] || { num: wpState.num, prompt: uz ? 'Savollar yuklanmoqda...' : 'Loading prompts...' };
  const doneList = Array.isArray(state.wpCompleted) ? state.wpCompleted : [];
  const minW = isT1 ? 150 : 250;
  const wc = (wpState.essay || '').trim().split(/\s+/).filter(Boolean).length;
  const mins = String(Math.floor(wpState.timerSec / 60)).padStart(2, '0');
  const secs = String(wpState.timerSec % 60).padStart(2, '0');
  const ev = wpState.eval;

  return `
    <div class="page-wrap">
      <div class="novacore-hero" style="margin-bottom:16px;padding:20px 24px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
          <div>
            <span class="pill pill-green">REAL EXAM WRITING • 100 TASK 1 + 100 TASK 2</span>
            <h1 style="font-size:22px;font-weight:800;margin:8px 0 4px;">${uz ? 'Real Imtihon Writing Mashqi (Haqqoniy Tekshiruv)' : 'Real Exam Writing Practice (Strict Examiner)'}</h1>
            <p style="font-size:13px;color:#334155;margin:0;">${uz ? '100 ta Task 1 (grafik rasmi bilan) va 100 ta Task 2 savollari — yakunda rasmiy 4 mezon bo‘yicha haqqoniy Band ball olasiz.' : '100 Task 1 + 100 Task 2 real exam prompts graded strictly on 4 official IELTS criteria.'}</p>
          </div>
          <div style="display:flex;gap:8px;">
            <button data-action="wp-set-task" data-task="task1" class="${isT1 ? 'btn-primary' : 'btn-ghost'}" style="padding:8px 14px;font-size:13px;">
              📊 Task 1 (${(tushganWriting.task1 || []).length || 100})
            </button>
            <button data-action="wp-set-task" data-task="task2" class="${!isT1 ? 'btn-primary' : 'btn-ghost'}" style="padding:8px 14px;font-size:13px;">
              📝 Task 2 (${(tushganWriting.task2 || []).length || 100})
            </button>
          </div>
        </div>
      </div>

      <div class="card card-pad" style="margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
          <strong style="font-size:13.5px;">${isT1 ? 'Task 1 (1 – 100)' : 'Task 2 (1 – 100)'}</strong>
          <span style="font-size:12px;color:var(--text-muted);">${uz ? 'Istalgan savol raqamini tanlang' : 'Pick any prompt number'}</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(46px, 1fr));gap:6px;max-height:175px;overflow-y:auto;padding:2px;">
          ${Array.from({ length: Math.max(list.length, 100) }, (_, i) => i + 1).map(n => {
            const act = n === wpState.num;
            const done = doneList.includes(`${wpState.taskType}:${n}`);
            return `
              <button data-action="wp-pick-num" data-num="${n}"
                style="cursor:pointer;padding:7px 4px;border-radius:9px;font-size:12px;font-weight:700;border:1.5px solid ${act ? 'var(--periwinkle)' : done ? 'var(--emerald)' : 'var(--border)'};background:${act ? 'var(--periwinkle)' : done ? 'var(--emerald-soft)' : 'var(--surface-soft)'};color:${act ? '#fff' : 'var(--text)'};">
                ${done ? '✓' : ''}${n}
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <div class="grid-12">
        <div class="col-5 card card-pad" style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <span class="pill pill-blue">${isT1 ? `TASK 1 #${active.num}` : `TASK 2 #${active.num}`}</span>
            ${active.meta ? `<span style="font-size:11.5px;color:var(--text-muted);">${active.meta}</span>` : ''}
          </div>
          <div style="font-size:14px;line-height:1.6;font-weight:600;white-space:pre-line;">${active.prompt || ''}</div>
          ${isT1 && active.imageUrl ? `
            <div style="border-radius:12px;overflow:hidden;border:1px solid var(--border);background:#fff;padding:6px;">
              <img src="${active.imageUrl}" alt="Task 1 Chart #${active.num}" style="width:100%;max-height:360px;object-fit:contain;display:block;" />
            </div>
          ` : ''}
        </div>

        <div class="col-7 card card-pad" style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div style="display:flex;align-items:center;gap:8px;">
              <button data-action="wp-timer-toggle" class="btn-ghost" style="padding:6px 12px;font-size:12.5px;">
                ${wpState.timerRunning ? `⏸ ${mins}:${secs}` : `⏱️ ${mins}:${secs}`}
              </button>
              <span id="wp-wc-badge" class="pill ${wc >= minW ? 'pill-green' : 'pill-blue'}">${wc} / ${minW}+ ${uz ? 'so‘z' : 'words'}</span>
            </div>
            <button data-action="wp-eval" class="btn-primary" ${wpState.loading ? 'disabled' : ''}>
              ${wpState.loading ? (uz ? 'Tekshirilmoqda...' : 'Grading...') : (uz ? 'Tekshirish & Haqqoniy Ball →' : 'Grade Essay →')}
            </button>
          </div>

          <textarea id="wp-essay-box" rows="13"
            placeholder="${isT1 ? (uz ? 'Task 1 inshoingizni shu yerga yozing (kamida 150 so‘z, Overview shart)...' : 'Write your Task 1 report here (150+ words)...') : (uz ? 'Task 2 inshoingizni shu yerga yozing (kamida 250 so‘z)...' : 'Write your Task 2 essay here (250+ words)...')}"
            style="width:100%;padding:13px 15px;border-radius:12px;border:1.5px solid var(--border);background:var(--surface-soft);color:var(--text);font-size:14px;line-height:1.65;box-sizing:border-box;">${wpState.essay}</textarea>

          ${ev ? `
            <div style="margin-top:6px;padding:16px 18px;border-radius:14px;background:var(--surface-soft);border:1.5px solid var(--periwinkle);">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
                <div>
                  <div style="font-size:11.5px;font-weight:800;color:var(--periwinkle);">RASMIY IELTS WRITING BAHOSI (${ev.wordCount || wc} so‘z)</div>
                  <div style="font-size:28px;font-weight:800;color:var(--text);margin-top:2px;">Band ${Number(ev.overallBand || 0).toFixed(1)} <span style="font-size:13px;font-weight:600;color:var(--text-muted);">/ 9.0</span></div>
                </div>
                <div style="display:grid;grid-template-columns:repeat(2, minmax(130px, 1fr));gap:6px;">
                  ${(ev.criteria || []).map(c => `
                    <div style="padding:6px 10px;border-radius:9px;background:var(--bg);border:1px solid var(--border);font-size:11.5px;">
                      <div style="color:var(--text-muted);">${c.name}</div>
                      <strong style="font-size:13px;">${Number(c.band || 0).toFixed(1)}</strong>
                    </div>
                  `).join('')}
                </div>
              </div>
              ${(ev.mistakes || []).length ? `
                <div style="margin-bottom:10px;">
                  <strong style="font-size:12.5px;color:#ef4444;">🔎 Asosiy Kamchiliklar & Tuzatishlar:</strong>
                  <ul style="margin:6px 0 0;padding-left:18px;font-size:12.5px;line-height:1.55;">
                    ${ev.mistakes.map(m => `<li><b>${m.found}:</b> ${m.fix}</li>`).join('')}
                  </ul>
                </div>
              ` : ''}
              ${(ev.strengths || []).length ? `
                <div style="margin-bottom:10px;">
                  <strong style="font-size:12.5px;color:var(--emerald);">✓ Kuchli Tomonlar:</strong>
                  <div style="font-size:12.5px;margin-top:4px;">${ev.strengths.join(' • ')}</div>
                </div>
              ` : ''}
              ${ev.upgradedVersion ? `
                <div style="padding:10px 12px;border-radius:10px;background:var(--periwinkle-soft);font-size:12.5px;line-height:1.55;">
                  <strong>✦ Band 8.5+ Namuna:</strong><br/>${ev.upgradedVersion}
                </div>
              ` : ''}
            </div>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

function renderWritingCourseView() {
  const uz = state.lang === 'uz';
  const lessons = courseLibrary.writingLessons || [];
  const watched = Array.isArray(state.watchedCourses) ? state.watchedCourses : [];
  return `
    <div class="page-wrap">
      <div class="novacore-hero" style="margin-bottom:18px;padding:22px 24px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
          <div>
            <span class="pill pill-green">WRITING COURSE • ${lessons.length} TA VIDEO DARS</span>
            <h1 style="font-size:23px;font-weight:800;margin:8px 0 4px;">${uz ? 'IELTS Writing Video Kursi (Task 1 & Task 2)' : 'IELTS Writing Video Course (Task 1 & Task 2)'}</h1>
            <p style="font-size:13px;color:#334155;margin:0;">${uz ? 'Har bir savol turi bo\'yicha bosqichma-bosqich video darslar. Istalgan darsni bosib tomosha qiling.' : 'Step-by-step video lessons covering every Writing question type.'}</p>
          </div>
          <span class="pill pill-blue">${watched.length} / ${lessons.length} ${uz ? 'Ko\'rildi' : 'Watched'}</span>
        </div>
      </div>

      <div class="card card-pad">
        ${lessons.length === 0
          ? `<div style="padding:20px;text-align:center;color:var(--text-muted);">${uz ? 'Darslar yuklanmoqda...' : 'Loading lessons...'}</div>`
          : `<div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(240px, 1fr));gap:10px;">
              ${lessons.map((l, i) => {
                const done = watched.includes(l.msgId);
                return `
                  <button data-action="open-course-video" data-category="writing" data-idx="${i}"
                    style="cursor:pointer;text-align:left;padding:13px 14px;border-radius:13px;border:1.5px solid ${done ? 'var(--emerald)' : 'var(--border)'};background:${done ? 'var(--emerald-soft)' : 'var(--surface-soft)'};color:var(--text);display:flex;flex-direction:column;gap:6px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                      <span class="pill ${done ? 'pill-green' : 'pill-blue'}" style="font-size:10.5px;">${done ? '✓ ' : ''}Lesson ${l.num || (i + 1)}</span>
                      <span style="font-size:11px;color:var(--text-muted);">${l.sizeMb ? `${l.sizeMb} MB` : 'HD'} ${l.cached ? '• ⚡' : ''}</span>
                    </div>
                    <div style="font-size:13px;font-weight:700;line-height:1.35;">${l.title}</div>
                  </button>
                `;
              }).join('')}
            </div>`
        }
      </div>
    </div>
  `;
}

function getCourseListByCategory(cat) {
  if (cat === 'listening') return courseLibrary.listeningVideos || [];
  if (cat === 'reading') return courseLibrary.readingVideos || [];
  if (cat === 'speaking') return speakingCourse.lessons || [];
  return courseLibrary.writingLessons || [];
}

function renderCourseOverlay() {
  const uz = state.lang === 'uz';
  const list = getCourseListByCategory(courseOverlay.category);
  const item = list[courseOverlay.idx];
  if (!item) return '';
  const speeds = [0.75, 1, 1.25, 1.5, 2];
  const catLabel = courseOverlay.category === 'listening'
    ? 'LISTENING VIDEO'
    : (courseOverlay.category === 'reading'
      ? 'READING VIDEO'
      : (courseOverlay.category === 'speaking'
        ? `SPEAKING DAY ${item.num || (courseOverlay.idx + 1)}`
        : `WRITING LESSON ${item.num || (courseOverlay.idx + 1)}`));
  const vidBase = courseOverlay.category === 'speaking' ? '/api/speaking-video' : '/api/course-video';
  return `
    <div style="position:fixed;inset:0;z-index:1000;background:#090d16;color:#f8fafc;display:flex;flex-direction:column;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 18px;background:#111827;border-bottom:1px solid rgba(255,255,255,0.1);flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="pill" style="background:var(--periwinkle);color:#fff;">${catLabel}</span>
          <strong style="font-size:14px;">${item.title}</strong>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button data-action="toggle-video-subtitles" class="${videoSubtitlesOn ? 'btn-lime' : 'btn-ghost'}" style="padding:6px 12px;font-size:12px;${!videoSubtitlesOn ? 'color:#cbd5e1;border-color:rgba(255,255,255,0.22);' : ''}">
            CC Subtitles: ${videoSubtitlesOn ? 'ON' : 'OFF'}
          </button>
          <div style="display:flex;gap:3px;background:rgba(255,255,255,0.08);padding:3px;border-radius:10px;">
            ${speeds.map(sp => `
              <button data-action="set-course-speed" data-speed="${sp}"
                style="cursor:pointer;border:none;border-radius:7px;padding:4px 8px;font-size:11.5px;font-weight:700;background:${videoSpeed === sp ? 'var(--periwinkle)' : 'transparent'};color:${videoSpeed === sp ? '#fff' : '#cbd5e1'};">
                ${sp}x
              </button>
            `).join('')}
          </div>
          ${courseOverlay.idx > 0 ? `<button data-action="open-course-video" data-category="${courseOverlay.category}" data-idx="${courseOverlay.idx - 1}" class="btn-ghost" style="padding:5px 10px;font-size:12px;background:rgba(255,255,255,0.12);color:#fff;border-color:rgba(255,255,255,0.22);">← ${uz ? 'Oldingi' : 'Prev'}</button>` : ''}
          ${courseOverlay.idx + 1 < list.length ? `<button data-action="open-course-video" data-category="${courseOverlay.category}" data-idx="${courseOverlay.idx + 1}" class="btn-ghost" style="padding:5px 10px;font-size:12px;background:rgba(255,255,255,0.12);color:#fff;border-color:rgba(255,255,255,0.22);">${uz ? 'Keyingi' : 'Next'} →</button>` : ''}
          <button data-action="exit-course-overlay" class="btn-lime" style="padding:6px 14px;font-size:12.5px;">
            <span>${uz ? 'Chiqish' : 'Exit'} ✕</span>
          </button>
        </div>
      </div>
      <div style="flex:1;overflow-y:auto;padding:18px;display:flex;flex-direction:column;align-items:center;gap:14px;">
        <div class="video-player-stage" style="width:100%;max-width:1040px;">
          <div class="video-logo-watermark">
            <span class="brand-dot" style="width:14px;height:14px;font-size:9px;">✦</span>
            <span>NOVABAND</span>
          </div>
          ${!item.cached ? `<div id="course-loading-pill" style="position:absolute;top:14px;left:14px;z-index:20;padding:7px 14px;border-radius:99px;background:rgba(15,23,42,0.9);color:#d8fa4c;font-size:12.5px;font-weight:700;border:1px solid rgba(216,250,76,0.4);">⏳ Video tayyorlanmoqda${item.sizeMb ? ` (0 / ${item.sizeMb} MB)` : ''}...</div>` : ''}
          <video id="course-video-player" controls playsinline autoplay preload="auto"
            oncanplay="var p=document.getElementById('course-loading-pill');if(p)p.remove();"
            onloadeddata="var p=document.getElementById('course-loading-pill');if(p)p.remove();"
            ${item.cached ? `src="${vidBase}?msgId=${item.msgId}"` : `data-pending-msgid="${item.msgId}" data-vid-base="${vidBase}" data-size-mb="${item.sizeMb || ''}"`}
            style="width:100%;max-height:74vh;display:block;background:#020617;">
          </video>
          <div id="course-live-sub" style="display:none;position:absolute;left:50%;bottom:54px;transform:translateX(-50%);z-index:25;max-width:90%;padding:6px 14px;border-radius:10px;background:rgba(2,6,23,0.84);color:#f8fafc;font-size:15px;font-weight:600;text-align:center;line-height:1.4;pointer-events:none;box-shadow:0 4px 16px rgba(0,0,0,0.45);"></div>
        </div>
        ${item.text ? `<div style="width:100%;max-width:1040px;padding:14px 16px;border-radius:12px;background:rgba(255,255,255,0.06);font-size:13px;line-height:1.6;color:#e2e8f0;white-space:pre-line;">${item.text}</div>` : ''}
      </div>
    </div>
  `;
}

async function refreshChatMessages(shouldRender = false) {
  try {
    const res = await fetch('/api/chat');
    const json = await res.json();
    if (json && json.ok) {
      chatState.messages = json.messages || [];
      chatState.loaded = true;
      if (shouldRender && state.view === 'chat') {
        const feed = document.getElementById('chat-feed-list');
        if (feed) {
          feed.innerHTML = renderChatFeedItems();
          feed.scrollTop = feed.scrollHeight;
        } else {
          render();
        }
      }
    }
  } catch {}
}

function startChatPolling() {
  if (chatPollId) return;
  chatPollId = setInterval(() => {
    if (state.view === 'chat') refreshChatMessages(true);
  }, 4000);
}

function escapeHtml(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderChatFeedItems() {
  const uz = state.lang === 'uz';
  const curUser = authState.user || {};
  const mePhone = curUser.phone || '';
  const meName = curUser.name || '';
  if (!chatState.messages.length) {
    return `<div style="padding:32px;text-align:center;color:var(--text-muted);font-size:13.5px;">${uz ? 'Hozircha xabar yo‘q — birinchi bo‘lib savol yoki fikr yozing!' : 'No messages yet — start the discussion!'}</div>`;
  }
  return chatState.messages.map(m => {
    const isMe = (mePhone && m.authorPhone && m.authorPhone === mePhone) || (!mePhone && meName && m.authorName === meName);
    const time = m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    return `
      <div style="align-self:${isMe ? 'flex-end' : 'flex-start'};max-width:82%;display:flex;flex-direction:column;gap:3px;">
        <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:var(--text-muted);justify-content:${isMe ? 'flex-end' : 'flex-start'};">
          <strong style="color:var(--text);">${escapeHtml(m.authorName)}</strong>
          <span>• Band ${escapeHtml(m.authorBand || '8.0')}</span>
          <span>${time}</span>
          ${isMe ? `<button data-action="chat-delete" data-id="${escapeHtml(m.id)}" title="O'chirish" style="cursor:pointer;background:transparent;border:none;color:#ef4444;font-size:12px;padding:0 3px;">🗑</button>` : ''}
        </div>
        <div style="padding:10px 14px;border-radius:14px;background:${isMe ? 'var(--periwinkle)' : 'var(--surface-soft)'};color:${isMe ? '#fff' : 'var(--text)'};border:1px solid ${isMe ? 'transparent' : 'var(--border)'};font-size:13.5px;line-height:1.5;white-space:pre-wrap;word-break:break-word;">${escapeHtml(m.text)}</div>
      </div>
    `;
  }).join('');
}

function renderChatView() {
  const uz = state.lang === 'uz';
  const me = authState.user || { name: 'Mehmon', targetBand: '8.0' };
  return `
    <div class="page-wrap">
      <div class="card card-pad" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <span class="pill pill-blue">💬 ${uz ? 'UMUMIY CHAT' : 'GENERAL CHAT'}</span>
          <h1 style="font-size:22px;font-weight:700;margin:8px 0 4px;">${uz ? 'Kursdoshlar bilan Umumiy Chat' : 'General Discussion Chat'}</h1>
          <p style="font-size:13px;color:var(--text-muted);margin:0;">${uz ? 'Har bir foydalanuvchi o‘z profilidan yozadi va o‘z xabarini o‘chira oladi.' : 'Chat from your profile and delete your messages anytime.'}</p>
        </div>
        <span class="pill pill-green">👤 ${escapeHtml(me.name)} · Band ${escapeHtml(me.targetBand || '8.0')}</span>
      </div>

      <div class="card card-pad" style="display:flex;flex-direction:column;gap:12px;">
        <div id="chat-feed-list" style="display:flex;flex-direction:column;gap:12px;height:430px;overflow-y:auto;padding:12px;border-radius:14px;background:var(--bg);border:1px solid var(--border);">
          ${renderChatFeedItems()}
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <input id="chat-msg-input" type="text" value="${escapeHtml(chatState.draft)}"
            placeholder="${uz ? 'Xabar yozing...' : 'Write a message...'}"
            style="flex:1;min-width:220px;padding:10px 14px;border-radius:11px;border:1.5px solid var(--border);background:var(--surface-soft);color:var(--text);font-size:14px;" />
          <button data-action="chat-send" class="btn-primary" ${chatState.sending ? 'disabled' : ''}>
            ${chatState.sending ? '...' : (uz ? 'Yuborish →' : 'Send →')}
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderRealMockOverlay() {
  const uz = state.lang === 'uz';
  const isListen = realMockOverlay.skill === 'listening';
  return `
    <div style="position:fixed;inset:0;z-index:9999;background:#0f172a;display:flex;flex-direction:column;">
      <div style="height:50px;background:#111827;color:#f8fafc;border-bottom:1px solid #334155;padding:0 18px;display:flex;align-items:center;justify-content:space-between;gap:12px;">
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="background:#dc2626;color:#fff;padding:2px 8px;border-radius:4px;font-weight:800;font-size:12px;">IELTS CDI</span>
          <strong style="font-size:14px;">Full Test ${realMockOverlay.num} — ${isListen ? 'Listening (Audio + Exam)' : 'Reading'}</strong>
        </div>
        <button data-action="cdi-exit-real-mock" class="btn-lime" style="padding:6px 14px;font-size:12.5px;">
          <span>${uz ? 'Imtihondan Chiqish' : 'Exit Exam'}</span>
          <span class="circle-dot">✕</span>
        </button>
      </div>
      <iframe src="${realMockOverlay.url}" style="flex:1;width:100%;height:100%;border:0;background:#ffffff;" allow="autoplay; microphone"></iframe>
    </div>
  `;
}

// ============================================================================
// RENDER & EVENTS
// ============================================================================
function render() {
  const root = document.getElementById('app');
  if (!root) return;
  document.documentElement.classList.toggle('theme-dark', state.uiTheme === 'dark');

  if (REQUIRE_AUTH && (!authState.user || !authState.token)) {
    root.innerHTML = renderAuthScreen();
    const form = document.getElementById('novaband-auth-form');
    if (form) {
      form.onsubmit = async (ev) => {
        ev.preventDefault();
        const isReg = authState.tab === 'register';
        const name = document.getElementById('auth-name')?.value || '';
        const phone = document.getElementById('auth-phone')?.value || '';
        const targetBand = document.getElementById('auth-target')?.value || '8.0';
        authState.loading = true;
        authState.error = '';
        render();
        try {
          const endpoint = isReg ? '/api/auth/register' : '/api/auth/login';
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, phone, targetBand })
          });
          const json = await res.json();
          authState.loading = false;
          if (res.ok && json && json.ok) {
            saveAuthSession(json.token, json.user);
            render();
            refreshAudioManifest(true);
            refreshMediaLibrary();
          } else {
            authState.error = (json && json.error) || 'Xatolik yuz berdi.';
            render();
          }
        } catch {
          authState.loading = false;
          authState.error = 'Server bilan ulanishda xato.';
          render();
        }
      };
    }
    return;
  }

  if (courseOverlay.open) {
    root.innerHTML = renderCourseOverlay();
    animateOverlayEnter(root, `course:${courseOverlay.category}:${courseOverlay.idx}`);
    const cvEl = document.getElementById('course-video-player');
    if (cvEl) {
      cvEl.playbackRate = videoSpeed;
      const vttKind = courseOverlay.category === 'speaking' ? 'speaking_videos' : 'course_videos';
      const applyCourseTrack = () => {
        if (cvEl.textTracks && cvEl.textTracks[0]) {
          cvEl.textTracks[0].mode = videoSubtitlesOn ? 'showing' : 'hidden';
        }
      };
      const bindCourseTrack = (msgId) => {
        attachLiveSubtitles(cvEl, 'course-live-sub', `/api/ted-vtt?msgId=${msgId}&kind=${vttKind}`);
      };
      const list = getCourseListByCategory(courseOverlay.category);
      const curItem = list[courseOverlay.idx];
      if (curItem && curItem.cached) bindCourseTrack(curItem.msgId);
      const pendId = Number(cvEl.getAttribute('data-pending-msgid'));
      if (pendId) {
        const sizeMb = cvEl.getAttribute('data-size-mb');
        const vidBase = cvEl.getAttribute('data-vid-base') || '/api/course-video';
        const statusBase = vidBase === '/api/speaking-video' ? '/api/speaking-video-status' : '/api/course-video-status';
        const pollCourseReady = async () => {
          if (!courseOverlay.open || !cvEl.isConnected) return;
          try {
            const r = await fetch(`${statusBase}?msgId=${pendId}`);
            const j = await r.json();
            if (!courseOverlay.open || !cvEl.isConnected) return;
            if (j && j.ready) {
              const it = list[courseOverlay.idx];
              if (it && Number(it.msgId) === pendId) it.cached = true;
              cvEl.removeAttribute('data-pending-msgid');
              cvEl.src = `${vidBase}?msgId=${pendId}`;
              bindCourseTrack(pendId);
              cvEl.play().catch(() => {});
              return;
            }
            const pill = document.getElementById('course-loading-pill');
            if (pill && j && typeof j.mbDownloaded === 'number') {
              pill.textContent = `⏳ Video tayyorlanmoqda (${j.mbDownloaded}${sizeMb ? ` / ${sizeMb}` : ''} MB)...`;
            }
          } catch {}
          setTimeout(pollCourseReady, 600);
        };
        pollCourseReady();
      }
    }
    return;
  }

  if (podcastOverlay.open) {
    root.innerHTML = renderPodcastOverlay();
    animateOverlayEnter(root, `podcast:${podcastOverlay.num}`);
    const vidEl = document.getElementById('ted-video-player');
    if (vidEl) {
      vidEl.playbackRate = videoSpeed;
      const applyTrackMode = () => {
        if (vidEl.textTracks && vidEl.textTracks[0]) {
          vidEl.textTracks[0].mode = videoSubtitlesOn ? 'showing' : 'hidden';
        }
      };
      const bindTedTrack = (msgId) => {
        if (podcastOverlay.mode === 'script') return;
        attachLiveSubtitles(vidEl, 'pod-live-sub', `/api/ted-vtt?msgId=${msgId}`);
      };
      const videos = mediaLibrary.videos || [];
      const activePod = videos.find(v => v.num === podcastOverlay.num);
      if (activePod && activePod.cached) bindTedTrack(activePod.msgId);
      const pendPodId = Number(vidEl.getAttribute('data-pending-msgid'));
      if (pendPodId) {
        const pollTedReady = async () => {
          if (!podcastOverlay.open || !vidEl.isConnected) return;
          try {
            const r = await fetch(`/api/ted-video-status?msgId=${pendPodId}`);
            const j = await r.json();
            if (!podcastOverlay.open || !vidEl.isConnected) return;
            if (j && j.ready) {
              if (activePod && Number(activePod.msgId) === pendPodId) activePod.cached = true;
              vidEl.removeAttribute('data-pending-msgid');
              vidEl.src = `/api/ted-video?msgId=${pendPodId}`;
              bindTedTrack(pendPodId);
              if (podcastOverlay.mode === 'script') {
                loadPodcastScriptChunks(pendPodId);
              } else {
                vidEl.play().catch(() => {});
              }
              return;
            }
            const pill = document.getElementById('pod-loading-pill');
            if (pill && j && typeof j.mbDownloaded === 'number') {
              pill.textContent = `⏳ Video tayyorlanmoqda (${j.mbDownloaded} MB)...`;
            }
          } catch {}
          setTimeout(pollTedReady, 600);
        };
        pollTedReady();
      }
      applyTrackMode();
      vidEl.onloadedmetadata = () => {
        vidEl.playbackRate = videoSpeed;
        applyTrackMode();
      };
      vidEl.onplay = () => {
        if (podcastOverlay.mode === 'script') {
          const chunk = podcastOverlay.chunks && podcastOverlay.chunks[podcastOverlay.chunkIdx];
          if (chunk) {
            const { startAt, endAt } = getChunkBounds(chunk);
            if (vidEl.currentTime >= endAt - 0.05) {
              try { vidEl.currentTime = startAt; } catch {}
            }
            if (scriptStopAt === null || scriptStopAt > endAt + 0.05) {
              startScriptStopInterval(vidEl, endAt);
            }
          }
        }
      };
      vidEl.ontimeupdate = () => {
        if (scriptStopAt !== null && vidEl.currentTime >= scriptStopAt) {
          vidEl.pause();
          stopScriptMonitor();
        }
      };
    }
    return;
  }

  if (articleOverlay.open) {
    root.innerHTML = renderArticleOverlay();
    animateOverlayEnter(root, `article:${articleOverlay.num}`);
    const pdfStage = document.getElementById('article-reader-body');
    if (pdfStage && pdfStage.dataset.pdfUrl) {
      renderPdfIntoStage(pdfStage, pdfStage.dataset.pdfUrl);
    }
    return;
  }

  if (realMockOverlay.open) {
    root.innerHTML = renderRealMockOverlay();
    animateOverlayEnter(root, `realmock:${realMockOverlay.skill}:${realMockOverlay.num}`);
    return;
  }

  if (cdiExam.open) {
    root.innerHTML = renderCdiExamOverlay();
    bindCdiExamRuntime();
    return;
  }

  let bodyHtml = '';
  if (state.view === 'home') bodyHtml = renderHomeView();
  else if (state.view === 'tests') bodyHtml = renderListeningSectionView();
  else if (state.view === 'listening') bodyHtml = renderListeningSectionView();
  else if (state.view === 'reading') bodyHtml = renderReadingSectionView();
  else if (state.view === 'writingCourse') { state.view = 'home'; bodyHtml = renderHomeView(); }
  else if (state.view === 'writingPractice') {
    if (!tushganWriting.loaded) refreshTushganWriting();
    bodyHtml = renderWritingPracticeView();
  }
  else if (state.view === 'speakingCourse') {
    state.view = 'home';
    bodyHtml = renderHomeView();
  }
  else if (state.view === 'fullMock') { state.view = 'home'; bodyHtml = renderHomeView(); }
  else if (state.view === 'podcasts') bodyHtml = renderPodcastsView();
  else if (state.view === 'articles') bodyHtml = renderArticlesView();
  else if (state.view === 'vocabGames') bodyHtml = renderVocabGamesView(state, state.lang === 'uz');
  else if (state.view === 'chat') {
    if (!chatState.loaded) refreshChatMessages(true);
    startChatPolling();
    bodyHtml = renderChatView();
  }
  else if (state.view === 'errorLog') bodyHtml = renderHomeView();
  else if (state.view === 'paraphrase') bodyHtml = renderParaphraseView();
  else if (state.view === 'leaderboard') bodyHtml = renderLeaderboardView();
  else { state.view = 'home'; bodyHtml = renderHomeView(); }

  root.innerHTML = `<div class="app-shell">${renderSidebar()}<main class="app-main">${bodyHtml}</main></div>`;
  resetMotionOverlayKey();
  animateViewTransition(state.view);

  const fileInput = document.getElementById('mp3-file-input');
  if (fileInput) fileInput.onchange = handleMp3Upload;

  const mp3El = document.getElementById('real-mp3-player');
  if (mp3El) {
    mp3El.onended = () => {
      const entry = getAudioForTestNum(state.listenNum || 1);
      if (entry && entry.parts && entry.parts.length > 1) {
        const curIdx = entry.parts.findIndex(pt => mp3El.src.endsWith(pt.url));
        if (curIdx >= 0 && curIdx + 1 < entry.parts.length) {
          const nextPt = entry.parts[curIdx + 1];
          mp3El.src = nextPt.url;
          mp3El.play();
          showToast(`Auto-Play: Part ${nextPt.part}`);
        }
      }
    };
  }
  const vidEl = document.getElementById('ted-video-player');
  if (vidEl) {
    vidEl.playbackRate = videoSpeed;
    const applyTrackMode = () => {
      if (vidEl.textTracks && vidEl.textTracks[0]) {
        vidEl.textTracks[0].mode = videoSubtitlesOn ? 'showing' : 'hidden';
      }
    };
    applyTrackMode();
    vidEl.onloadedmetadata = () => {
      vidEl.playbackRate = videoSpeed;
      applyTrackMode();
    };
  }

  const pdfStage = document.getElementById('article-reader-body');
  if (pdfStage && pdfStage.dataset.pdfUrl) {
    renderPdfIntoStage(pdfStage, pdfStage.dataset.pdfUrl);
  }
  initVocabCanvas();
}

async function renderPdfIntoStage(container, pdfUrl) {
  try {
    if (!window.pdfjsLib) {
      container.innerHTML = `<iframe src="${pdfUrl}#toolbar=0&navpanes=0" style="width:100%;height:700px;border:0;border-radius:8px;background:#fff;"></iframe>`;
      return;
    }
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const pdf = await window.pdfjsLib.getDocument(pdfUrl).promise;
    if (!container.isConnected || container.dataset.pdfUrl !== pdfUrl) return;
    container.innerHTML = '';
    const maxW = Math.min(780, Math.max(320, container.clientWidth - 40));
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      if (!container.isConnected || container.dataset.pdfUrl !== pdfUrl) return;
      const baseVp = page.getViewport({ scale: 1 });
      const scale = maxW / baseVp.width;
      const viewport = page.getViewport({ scale });

      const box = document.createElement('div');
      box.className = 'pdf-page-box';
      box.style.setProperty('--scale-factor', String(scale));
      box.style.width = `${Math.floor(viewport.width)}px`;
      box.style.height = `${Math.floor(viewport.height)}px`;

      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.display = 'block';
      box.appendChild(canvas);

      const textLayerDiv = document.createElement('div');
      textLayerDiv.className = 'textLayer';
      textLayerDiv.style.width = `${Math.floor(viewport.width)}px`;
      textLayerDiv.style.height = `${Math.floor(viewport.height)}px`;
      box.appendChild(textLayerDiv);

      container.appendChild(box);
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      const textContent = await page.getTextContent();
      window.pdfjsLib.renderTextLayer({
        textContentSource: textContent,
        container: textLayerDiv,
        viewport,
        textDivs: []
      });
    }
  } catch {
    if (container.isConnected) {
      container.innerHTML = `<iframe src="${pdfUrl}#toolbar=0&navpanes=0" style="width:100%;height:700px;border:0;border-radius:8px;background:#fff;"></iframe>`;
    }
  }
}

function bindCdiExamRuntime() {
  const splitter = document.getElementById('cdi-splitter');
  const stage = document.getElementById('cdi-main-stage');
  if (splitter && stage) {
    splitter.onmousedown = (ev) => {
      ev.preventDefault();
      const onMove = (mEv) => {
        const rect = stage.getBoundingClientRect();
        const pct = Math.min(72, Math.max(28, ((mEv.clientX - rect.left) / rect.width) * 100));
        cdiExam.splitLeftPct = Math.round(pct);
        const leftEl = stage.querySelector('.cdi-split-left');
        if (leftEl) leftEl.style.width = `${cdiExam.splitLeftPct}%`;
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    };
  }

  const examAudio = document.getElementById('cdi-exam-audio');
  if (examAudio) {
    examAudio.onended = () => {
      const entry = audioByTest[cdiExam.testId];
      if (entry && entry.parts && cdiExam.part < 4) {
        cdiExam.part += 1;
        cdiExam.currentQ = (cdiExam.part - 1) * 10 + 1;
        render();
        setTimeout(() => {
          const nextAudio = document.getElementById('cdi-exam-audio');
          if (nextAudio) nextAudio.play().catch(() => {});
        }, 250);
      }
    };
  }
}

function launchFullTestExam(skill, num) {
  const tNum = Math.max(1, Math.min(TOTAL_FULL_TESTS, Number(num) || 1));
  const list = testsManifest[skill] || [];
  const item = list[tNum - 1];
  if (item && item.type === 'html' && item.url) {
    realMockOverlay = { open: true, skill, num: tNum, url: item.url };
    render();
    return;
  }
  openCdiExam(skill, `T${String(tNum).padStart(3, '0')}`);
}

function openCdiExam(skill, testId) {
  if (cdiExam.timerId) clearInterval(cdiExam.timerId);
  cdiExam = {
    open: true,
    skill,
    testId,
    part: 1,
    currentQ: 1,
    answers: {},
    flagged: {},
    theme: cdiExam.theme || 'standard',
    size: cdiExam.size || 'regular',
    secondsLeft: skill === 'listening' ? 1800 : 3600,
    timerId: null,
    graded: null,
    splitLeftPct: 50
  };
  cdiExam.timerId = setInterval(() => {
    if (cdiExam.secondsLeft > 0) {
      cdiExam.secondsLeft--;
      const clk = document.getElementById('cdi-clock-text');
      if (clk) {
        const m = String(Math.floor(cdiExam.secondsLeft / 60)).padStart(2, '0');
        const s = String(cdiExam.secondsLeft % 60).padStart(2, '0');
        clk.textContent = `${m}:${s} ${state.lang === 'uz' ? 'qoldi' : 'remaining'}`;
      }
    } else {
      finishCdiExam();
    }
  }, 1000);
  render();
}

function finishCdiExam() {
  if (cdiExam.timerId) { clearInterval(cdiExam.timerId); cdiExam.timerId = null; }
  const testObj = getTestObj(cdiExam.testId);
  const isListen = cdiExam.skill === 'listening';
  const exam = getCdiExam(testObj.num, cdiExam.skill, testObj.label);
  const sections = isListen ? exam.parts : exam.passages;

  let correctCount = 0;
  const details = [];

  sections.forEach(sec => {
    sec.questions.forEach(q => {
      const rawUser = (cdiExam.answers[q.num] || '').trim();
      let ok = false;
      if (q.type === 'choice' || q.type === 'select') ok = rawUser === q.answer;
      else {
        const norm = rawUser.toLowerCase().replace(/\s+/g, ' ');
        ok = (q.accepted || [q.answer.toLowerCase()]).some(a => a.toLowerCase() === norm);
      }

      if (ok) {
        correctCount++;
      } else {
        const errId = `cdi_${cdiExam.skill}_${testObj.id}_q${q.num}`;
        if (!state.errors.some(e => e.id === errId && !e.resolved)) {
          state.errors.unshift({
            id: errId,
            testId: testObj.id,
            skill: cdiExam.skill,
            section: `${testObj.label} (${isListen ? 'Listening' : 'Reading'})`,
            qType: q.qType,
            prompt: q.prompt || `Question ${q.num} (${q.qType})`,
            yourAnswer: rawUser || '(Blank)',
            correctAnswer: q.answer,
            cause: null,
            note: '',
            resolved: false
          });
        }
      }
      details.push({
        num: q.num,
        part: sec.part,
        qType: q.qType || 'Question',
        yourAnswer: rawUser || '(Blank)',
        correctAnswer: q.answer,
        correct: ok
      });
    });
  });

  const band = rawToBand(correctCount, cdiExam.skill);
  if (!state.weaknessStats || typeof state.weaknessStats !== 'object') state.weaknessStats = {};
  details.forEach(d => {
    const k = d.qType || 'Question';
    if (!state.weaknessStats[k]) state.weaknessStats[k] = { attempts: 0, wrong: 0, skill: cdiExam.skill };
    state.weaknessStats[k].attempts += 1;
    if (!d.correct) state.weaknessStats[k].wrong += 1;
  });
  const tp = state.testProgress[testObj.id] || {};
  if (isListen) { tp.listenDone = true; tp.listenBand = band.toFixed(1); }
  else { tp.readDone = true; tp.readBand = band.toFixed(1); }
  state.testProgress[testObj.id] = tp;
  state.xp += correctCount * 15;
  updateBandHistory(testObj.shortLabel, tp);

  cdiExam.graded = { correctCount, wrongCount: 40 - correctCount, band, details, showAnalysis: true, onlyWrong: false };
  saveState();
  render();
}

async function handleMp3Upload(ev) {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;
  const testObj = getFullTest(state.listenNum || 1);
  const tid = testObj.internalAudioKey || testObj.id;
  const ext = (file.name.split('.').pop() || 'mp3').toLowerCase();
  showToast(t().listenSec.uploading + ` (${file.name})`);

  try {
    const res = await fetch(`/api/upload-audio?testId=${encodeURIComponent(tid)}&ext=${encodeURIComponent(ext)}`, {
      method: 'POST',
      body: file
    });
    const json = await res.json();
    if (json && json.ok) {
      audioByTest[tid] = { url: json.url + `?t=${Date.now()}`, parts: [] };
      showToast(`${testObj.label} MP3 saqlandi!`);
      render();
    }
  } catch (err) {
    showToast('Audio upload error: ' + err.message);
  }
}

function gradeSkillDrill(skill) {
  const isListen = skill === 'listening';
  const testObj = getFullTest(isListen ? (state.listenNum || 1) : (state.readNum || 1));
  const tid = testObj.id;
  const drill = isListen
    ? (LISTENING_TESTS[testObj.listenDrill] || LISTENING_TESTS.L_CAM12_T1)
    : (READING_TESTS[testObj.readDrill] || READING_TESTS.R_CAM12_T1);
  const ansMap = isListen ? listenAnswers : readAnswers;

  let correctCount = 0;
  const details = [];

  drill.questions.forEach(q => {
    const rawUser = (ansMap[q.id] || '').trim();
    let ok = false;
    if (q.type === 'choice') ok = rawUser === q.answer;
    else {
      const norm = rawUser.toLowerCase().replace(/\s+/g, ' ');
      ok = (q.accepted || [q.answer.toLowerCase()]).some(a => a.toLowerCase() === norm);
    }

    if (ok) {
      correctCount++;
    } else {
      const errId = `err_${skill}_${tid}_${q.id}`;
      if (!state.errors.some(e => e.id === errId && !e.resolved)) {
        state.errors.unshift({
          id: errId,
          testId: tid,
          skill,
          section: `${testObj.label} (${isListen ? 'Listening' : 'Reading'})`,
          qType: q.qType,
          prompt: q.prompt,
          yourAnswer: rawUser || '(Blank)',
          correctAnswer: q.answer,
          cause: null,
          note: '',
          resolved: false
        });
      }
    }
    details.push({ id: q.id, correct: ok });
  });

  const scaled40 = Math.round((correctCount / drill.questions.length) * 40);
  const band = rawToBand(scaled40, skill);
  const tp = state.testProgress[tid] || {};
  if (isListen) { tp.listenDone = true; tp.listenBand = band.toFixed(1); }
  else { tp.readDone = true; tp.readBand = band.toFixed(1); }
  state.testProgress[tid] = tp;
  state.xp += correctCount * 35;
  updateBandHistory(testObj.shortLabel, tp);

  const resObj = { correctCount, total: drill.questions.length, wrongCount: drill.questions.length - correctCount, band, details };
  if (isListen) listenGraded = resObj;
  else readGraded = resObj;
  saveState();
  render();
}

function updateBandHistory(label, tp) {
  const prev = state.bandHistory[state.bandHistory.length - 1] || { listen: 5.5, read: 5.5 };
  const lBand = tp.listenBand ? Number(tp.listenBand) : prev.listen;
  const rBand = tp.readBand ? Number(tp.readBand) : prev.read;
  const idx = state.bandHistory.findIndex(h => h.label === label);
  if (idx >= 0) state.bandHistory[idx] = { label, listen: lBand, read: rBand };
  else state.bandHistory.push({ label, listen: lBand, read: rBand });
}

function speakText(text) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'en-GB';
  utter.rate = 0.96;
  ttsSpeaking = true;
  utter.onend = () => { ttsSpeaking = false; render(); };
  window.speechSynthesis.speak(utter);
  render();
}

document.addEventListener('input', (e) => {
  const fmQ = e.target && e.target.getAttribute('data-fm-q');
  if (fmQ) {
    const sk = e.target.getAttribute('data-fm-skill');
    if (sk === 'listening') fullMock.lAnswers[Number(fmQ)] = e.target.value;
    else fullMock.rAnswers[Number(fmQ)] = e.target.value;
    return;
  }
  if (e.target && e.target.id === 'fm-writing-box') {
    fullMock.wEssay = e.target.value;
    return;
  }
  if (e.target && e.target.id === 'wp-essay-box') {
    wpState.essay = e.target.value;
    const wc = wpState.essay.trim().split(/\s+/).filter(Boolean).length;
    const minW = wpState.taskType === 'task1' ? 150 : 250;
    const b = document.getElementById('wp-wc-badge');
    if (b) {
      b.textContent = `${wc} / ${minW}+ ${state.lang === 'uz' ? 'so‘z' : 'words'}`;
      b.className = `pill ${wc >= minW ? 'pill-green' : 'pill-blue'}`;
    }
    return;
  }
  if (e.target && e.target.id === 'chat-msg-input') {
    chatState.draft = e.target.value;
    return;
  }
  if (e.target && e.target.id === 'chat-topic-select') {
    chatState.composeTopic = e.target.value;
    return;
  }
  if (e.target && e.target.id === 'article-write-box') {
    articleOverlay.text = e.target.value;
    const wc = articleOverlay.text.trim().split(/\s+/).filter(Boolean).length;
    const badge = document.getElementById('article-wc-badge');
    if (badge) badge.textContent = `${wc} / 60+ ${state.lang === 'uz' ? 'so‘z' : 'words'}`;
    return;
  }
  const cdiQ = e.target.getAttribute('data-cdi-q');
  if (cdiQ) {
    const qNum = Number(cdiQ);
    cdiExam.answers[qNum] = e.target.value;
    cdiExam.currentQ = qNum;
    const pill = document.querySelector(`.cdi-q-pill[data-q="${qNum}"]`);
    if (pill) {
      if (e.target.value.trim()) pill.classList.add('answered');
      else pill.classList.remove('answered');
    }
    return;
  }
  const qId = e.target.getAttribute('data-q-input');
  const sk = e.target.getAttribute('data-skill');
  if (qId) {
    if (sk === 'reading') readAnswers[qId] = e.target.value;
    else listenAnswers[qId] = e.target.value;
  }
  const errNoteId = e.target.getAttribute('data-err-note');
  if (errNoteId) {
    const item = state.errors.find(x => x.id === errNoteId);
    if (item) { item.note = e.target.value; saveState(); }
  }
});

async function showWordTranslateAndAddPopover(rawWord, rect, sourceLabel = 'Article') {
  const cleanWord = String(rawWord || '').trim().replace(/^[^A-Za-z0-9'-]+|[^A-Za-z0-9'-]+$/g, '');
  if (!cleanWord || cleanWord.length > 60) return;
  const oldPop = document.getElementById('article-translate-pop');
  if (oldPop) oldPop.remove();

  const pop = document.createElement('div');
  pop.id = 'article-translate-pop';
  pop.className = 'translate-popover';
  pop.style.left = `${Math.min(window.innerWidth - 315, Math.max(12, rect.left))}px`;
  pop.style.top = `${Math.max(12, rect.top - 78)}px`;
  pop.innerHTML = `<div style="font-weight:700;color:#d8fa4c;">${cleanWord}</div><div style="opacity:0.85;">Tarjima qilinmoqda...</div>`;
  document.body.appendChild(pop);

  try {
    const res = await fetch(`/api/translate?word=${encodeURIComponent(cleanWord)}`);
    const json = await res.json();
    const trText = (json && json.translation) || cleanWord;
    const already = Array.isArray(state.savedVocab) && state.savedVocab.some(v => v.word.toLowerCase() === cleanWord.toLowerCase());
    if (pop.parentNode) {
      pop.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
          <strong style="color:#d8fa4c;">${cleanWord}</strong>
          <button onclick="this.closest('#article-translate-pop').remove()" style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:13px;">✕</button>
        </div>
        <div style="margin-top:3px;font-weight:600;">${trText}</div>
        <button id="pop-add-vocab-btn" style="margin-top:8px;width:100%;cursor:pointer;padding:6px 10px;border-radius:8px;border:none;background:${already ? '#16a34a' : '#d8fa4c'};color:${already ? '#fff' : '#111827'};font-weight:700;font-size:12px;">
          ${already ? '✓ Lug\'atga Qo\'shilgan' : '+ Yodlashga Qo\'shish'}
        </button>
      `;
      const addBtn = document.getElementById('pop-add-vocab-btn');
      if (addBtn && !already) {
        addBtn.onclick = () => {
          if (!Array.isArray(state.savedVocab)) state.savedVocab = [];
          if (!state.savedVocab.some(v => v.word.toLowerCase() === cleanWord.toLowerCase())) {
            state.savedVocab.unshift({ word: cleanWord, translation: trText, source: sourceLabel });
            saveState();
          }
          addBtn.textContent = '✓ Qo\'shildi!';
          addBtn.style.background = '#16a34a';
          addBtn.style.color = '#ffffff';
        };
      }
    }
  } catch {
    if (pop.parentNode) pop.remove();
  }
}

document.addEventListener('mouseup', () => {
  setTimeout(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const artScope = document.getElementById('article-reader-body');
    if (artScope && artScope.contains(sel.anchorNode)) {
      const txt = sel.toString().trim();
      if (txt && txt.split(/\s+/).length <= 3) {
        showWordTranslateAndAddPopover(txt, sel.getRangeAt(0).getBoundingClientRect(), 'Article PDF');
      }
    }
  }, 40);
});

document.addEventListener('dblclick', async (e) => {
  const artScope = e.target.closest('#article-reader-body');
  if (artScope) {
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) {
      showWordTranslateAndAddPopover(sel.toString(), sel.getRangeAt(0).getBoundingClientRect(), 'Article PDF');
    }
    return;
  }

  const podBtn = e.target.closest('[data-action="pick-podcast"]');
  if (podBtn) {
    const num = Number(podBtn.getAttribute('data-num')) || 1;
    activePodcastNum = num;
    podcastOverlay = { open: true, num };
    render();
    return;
  }

  const artBtn = e.target.closest('[data-action="pick-article"]');
  if (artBtn) {
    const num = Number(artBtn.getAttribute('data-num')) || 1;
    activeArticleNum = num;
    articleOverlay = { open: true, num, mode: 'read', text: '', result: null, retellSec: 45, retellRunning: false };
    render();
    return;
  }

  const btn = e.target.closest('[data-action="pick-test"]');
  if (!btn) return;
  const skill = btn.getAttribute('data-skill') || 'listening';
  const num = Number(btn.getAttribute('data-num')) || 1;
  if (skill === 'listening') state.listenNum = num;
  else state.readNum = num;
  saveState();
  launchFullTestExam(skill, num);
});

document.addEventListener('click', async (e) => {
  const cdiQ = e.target.getAttribute('data-cdi-q');
  if (cdiQ && (e.target.tagName === 'SELECT' || e.target.type === 'radio')) {
    const qNum = Number(cdiQ);
    cdiExam.answers[qNum] = e.target.value;
    cdiExam.currentQ = qNum;
    const pill = document.querySelector(`.cdi-q-pill[data-q="${qNum}"]`);
    if (pill) pill.classList.add('answered');
  }

  setTimeout(() => {
    const existingPop = document.getElementById('cdi-sel-popover');
    if (existingPop) existingPop.remove();
    if (!cdiExam.open) return;
    const sel = window.getSelection();
    const scope = document.getElementById('cdi-highlight-scope');
    if (!sel || sel.isCollapsed || !scope || !scope.contains(sel.anchorNode)) return;
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    const pop = document.createElement('div');
    pop.id = 'cdi-sel-popover';
    pop.className = 'cdi-selection-popover';
    pop.style.left = `${Math.max(12, rect.left)}px`;
    pop.style.top = `${Math.max(12, rect.top - 42)}px`;
    pop.innerHTML = `<button id="cdi-do-hl">Highlight</button><button id="cdi-do-add-word" style="margin-left:6px;background:#d8fa4c;color:#111827;">+ Qo'shish</button>`;
    document.body.appendChild(pop);
    document.getElementById('cdi-do-hl').onclick = () => {
      try {
        const mark = document.createElement('mark');
        mark.className = 'cdi-hl';
        sel.getRangeAt(0).surroundContents(mark);
        sel.removeAllRanges();
      } catch {}
      pop.remove();
    };
    document.getElementById('cdi-do-add-word').onclick = () => {
      const txt = sel.toString().trim();
      pop.remove();
      if (txt) showWordTranslateAndAddPopover(txt, rect, 'Reading Test');
    };
  }, 10);

  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.getAttribute('data-action');
  if (action && action.startsWith('vg-')) {
    if (handleVocabAction(action, btn, state, saveState, showToast, render)) return;
  }

  if (action === 'launch-cdi-exam') {
    const skill = btn.getAttribute('data-skill') || 'listening';
    const numAttr = btn.getAttribute('data-num');
    if (numAttr) {
      launchFullTestExam(skill, Number(numAttr));
    } else {
      const testId = btn.getAttribute('data-test') || 'T001';
      openCdiExam(skill, testId);
    }
  } else if (action === 'cdi-exit-real-mock') {
    realMockOverlay = { open: false, skill: 'listening', num: 1, url: '' };
    render();
  } else if (action === 'cdi-exit-exam') {
    if (cdiExam.timerId) { clearInterval(cdiExam.timerId); cdiExam.timerId = null; }
    cdiExam.open = false;
    const oldPop = document.getElementById('article-translate-pop');
    if (oldPop) oldPop.remove();
    render();
  } else if (action === 'cdi-cycle-theme') {
    const order = ['standard', 'dark', 'yellow'];
    cdiExam.theme = order[(order.indexOf(cdiExam.theme) + 1) % order.length];
    render();
  } else if (action === 'cdi-cycle-size') {
    const order = ['regular', 'large', 'xlarge'];
    cdiExam.size = order[(order.indexOf(cdiExam.size) + 1) % order.length];
    render();
  } else if (action === 'cdi-switch-part') {
    cdiExam.part = Number(btn.getAttribute('data-part'));
    cdiExam.currentQ = cdiExam.skill === 'listening' ? (cdiExam.part - 1) * 10 + 1 : (cdiExam.part === 1 ? 1 : cdiExam.part === 2 ? 14 : 27);
    render();
  } else if (action === 'cdi-jump-q') {
    cdiExam.part = Number(btn.getAttribute('data-part'));
    cdiExam.currentQ = Number(btn.getAttribute('data-q'));
    render();
    setTimeout(() => {
      const card = document.getElementById(`cdi-q-card-${cdiExam.currentQ}`);
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 40);
  } else if (action === 'cdi-step-q') {
    const delta = Number(btn.getAttribute('data-delta'));
    const nextQ = Math.min(40, Math.max(1, cdiExam.currentQ + delta));
    cdiExam.currentQ = nextQ;
    cdiExam.part = cdiExam.skill === 'listening' ? Math.ceil(nextQ / 10) : (nextQ <= 13 ? 1 : nextQ <= 26 ? 2 : 3);
    render();
  } else if (action === 'cdi-toggle-flag') {
    const qn = Number(btn.getAttribute('data-q'));
    cdiExam.flagged[qn] = !cdiExam.flagged[qn];
    render();
  } else if (action === 'cdi-finish-exam') {
    finishCdiExam();
  } else if (action === 'cdi-toggle-analysis') {
    if (cdiExam.graded) {
      cdiExam.graded.showAnalysis = !cdiExam.graded.showAnalysis;
      render();
    }
  } else if (action === 'cdi-analysis-filter') {
    if (cdiExam.graded) {
      cdiExam.graded.onlyWrong = btn.getAttribute('data-filter') === 'wrong';
      render();
    }
  } else if (action === 'cdi-goto-errors') {
    if (cdiExam.timerId) { clearInterval(cdiExam.timerId); cdiExam.timerId = null; }
    cdiExam.open = false;
    state.errorSkillFilter = cdiExam.skill;
    state.view = 'errorLog';
    saveState();
    render();
  } else if (action === 'auth-tab') {
    authState.tab = btn.getAttribute('data-tab') || 'register';
    authState.error = '';
    render();
  } else if (action === 'auth-logout') {
    const tok = authState.token;
    clearAuthSession();
    if (tok) fetch('/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${tok}` } }).catch(() => {});
    render();
  } else if (action === 'toggle-sidebar') {
    state.sidebarCollapsed = !state.sidebarCollapsed;
    saveState();
    render();
  } else if (action === 'toggle-ui-theme') {
    state.uiTheme = state.uiTheme === 'dark' ? 'light' : 'dark';
    saveState();
    render();
  } else if (action === 'go-view') {
    const nextView = btn.getAttribute('data-view');
    if (state.view === 'vocabGames' && nextView !== 'vocabGames') stopVocabTimers();
    state.view = nextView;
    saveState();
    render();
  } else if (action === 'toggle-lang') {
    state.lang = state.lang === 'uz' ? 'en' : 'uz';
    saveState();
    render();
  } else if (action === 'pick-range') {
    const sk = btn.getAttribute('data-skill');
    const rg = Number(btn.getAttribute('data-range')) || 0;
    if (sk === 'listening') state.listenRange = rg;
    else if (sk === 'reading') state.readRange = rg;
    else state.testsRange = rg;
    saveState();
    render();
  } else if (action === 'pick-test') {
    const sk = btn.getAttribute('data-skill');
    const num = Number(btn.getAttribute('data-num')) || 1;
    const isAlready = sk === 'listening' ? (state.listenNum === num) : (state.readNum === num);
    if (isAlready) {
      launchFullTestExam(sk, num);
      return;
    }
    if (sk === 'listening') { state.listenNum = num; listenAnswers = {}; listenGraded = null; }
    else { state.readNum = num; readAnswers = {}; readGraded = null; }
    saveState();
    render();
  } else if (action === 'set-listen-mode') {
    state.listenMode = btn.getAttribute('data-mode');
    saveState();
    render();
  } else if (action === 'set-read-mode') {
    state.readMode = btn.getAttribute('data-mode');
    saveState();
    render();
  } else if (action === 'font-step') {
    const delta = Number(btn.getAttribute('data-delta'));
    state.readFontSize = Math.min(19, Math.max(12.5, state.readFontSize + delta));
    saveState();
    render();
  } else if (action === 'set-read-timer') {
    const mins = Number(btn.getAttribute('data-min'));
    if (readingTimerId) { clearInterval(readingTimerId); readingTimerId = null; }
    readingSecondsLeft = mins * 60;
    render();
  } else if (action === 'toggle-review-mode') {
    state.reviewMode = !state.reviewMode;
    render();
  } else if (action === 'switch-audio-part') {
    const player = document.getElementById('real-mp3-player');
    if (player) { player.src = btn.getAttribute('data-src'); player.play(); }
  } else if (action === 'set-audio-speed') {
    const player = document.getElementById('real-mp3-player');
    if (player) {
      player.playbackRate = player.playbackRate === 1.15 ? 1.0 : 1.15;
      showToast(`Speed: ${player.playbackRate}x`);
    }
  } else if (action === 'play-tts') {
    if (ttsSpeaking) { window.speechSynthesis.cancel(); ttsSpeaking = false; render(); return; }
    const tid = `C${state.listenBook}_T${state.listenTest}`;
    const testObj = getTestObj(tid);
    const drill = LISTENING_TESTS[testObj.listenDrill] || LISTENING_TESTS.L_CAM12_T1;
    speakText(drill.transcript.map(l => `${l.speaker}: ${l.text}`).join(' '));
  } else if (action === 'speak-line') {
    const idx = Number(btn.getAttribute('data-idx'));
    const tid = `C${state.listenBook}_T${state.listenTest}`;
    const testObj = getTestObj(tid);
    const drill = LISTENING_TESTS[testObj.listenDrill] || LISTENING_TESTS.L_CAM12_T1;
    if (drill.transcript[idx]) speakText(drill.transcript[idx].text);
  } else if (action === 'submit-skill-drill') {
    gradeSkillDrill(btn.getAttribute('data-skill'));
  } else if (action === 'reset-skill-drill') {
    const sk = btn.getAttribute('data-skill');
    if (sk === 'reading') { readAnswers = {}; readGraded = null; }
    else { listenAnswers = {}; listenGraded = null; }
    render();
  } else if (action === 'open-filtered-errors') {
    state.errorSkillFilter = btn.getAttribute('data-skill');
    state.view = 'errorLog';
    saveState();
    render();
  } else if (action === 'highlight-selection') {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      showToast(state.lang === 'uz' ? 'Avval matndan so\'z belgilang!' : 'Select text in passage first!');
      return;
    }
    const pane = document.getElementById('reading-passage-pane');
    if (pane && pane.contains(sel.anchorNode)) {
      try {
        const mark = document.createElement('mark');
        mark.className = 'cdi-highlight';
        sel.getRangeAt(0).surroundContents(mark);
        sel.removeAllRanges();
      } catch {}
    }
  } else if (action === 'clear-highlights') {
    render();
  } else if (action === 'toggle-reading-timer') {
    if (readingTimerId) {
      clearInterval(readingTimerId); readingTimerId = null; render();
    } else {
      readingTimerId = setInterval(() => {
        if (readingSecondsLeft > 0) {
          readingSecondsLeft--;
          if (state.view === 'reading') render();
        } else { clearInterval(readingTimerId); readingTimerId = null; }
      }, 1000);
      render();
    }
  } else if (action === 'set-error-tab') {
    state.errorTab = btn.getAttribute('data-tab');
    render();
  } else if (action === 'set-error-skill') {
    state.errorSkillFilter = btn.getAttribute('data-skill');
    render();
  } else if (action === 'pick-error-cause') {
    const errId = btn.getAttribute('data-err');
    const cause = btn.getAttribute('data-cause');
    const item = state.errors.find(x => x.id === errId);
    if (item) { item.cause = cause; saveState(); render(); }
  } else if (action === 'resolve-error') {
    const errId = btn.getAttribute('data-err');
    const item = state.errors.find(x => x.id === errId);
    if (!item) return;
    if (!item.cause) {
      showToast(state.lang === 'uz' ? 'Avval xato sababini tanlang!' : 'Select a root cause first!');
      return;
    }
    item.resolved = true;
    state.xp += 50;
    saveState();
    showToast('✓ +50 XP');
    render();
  } else if (action === 'set-duel-mode') {
    duel.mode = btn.getAttribute('data-mode');
    render();
  } else if (action === 'start-duel') {
    if (duel.timerId) clearInterval(duel.timerId);
    duel.running = true; duel.seconds = 60; duel.matchedIds = []; duel.selectedQ = null; duel.combo = 0; duel.score = 0;
    duel.timerId = setInterval(() => {
      if (duel.seconds > 0) { duel.seconds--; if (state.view === 'paraphrase') render(); }
      else { clearInterval(duel.timerId); duel.timerId = null; duel.running = false; render(); }
    }, 1000);
    render();
  } else if (action === 'duel-pick-q') {
    duel.selectedQ = btn.getAttribute('data-id');
    render();
  } else if (action === 'duel-pick-p') {
    const pid = btn.getAttribute('data-id');
    if (!duel.selectedQ) return;
    if (duel.selectedQ === pid) {
      duel.matchedIds.push(pid); duel.combo += 1; duel.score += 100 * duel.combo; state.xp += 20;
      if (!state.masteredPairs.includes(pid)) state.masteredPairs.push(pid);
      duel.selectedQ = null;
      if (duel.matchedIds.length === 6) { if (duel.timerId) clearInterval(duel.timerId); showToast('🏆 6/6 (+120 XP)'); }
      saveState();
    } else {
      duel.combo = 0; duel.selectedQ = null;
      showToast(state.lang === 'uz' ? '✗ Mos kelmadi!' : '✗ Not a match!');
    }
    render();
  } else if (action === 'flip-flashcard') {
    duel.flipped = !duel.flipped;
    render();
  } else if (action === 'flash-next') {
    const master = btn.getAttribute('data-master') === '1';
    const card = PARAPHRASE_PAIRS[duel.flashIdx % PARAPHRASE_PAIRS.length];
    if (master) { state.xp += 25; if (!state.masteredPairs.includes(card.id)) state.masteredPairs.push(card.id); saveState(); }
    duel.flashIdx += 1; duel.flipped = false; render();
  } else if (action === 'pick-podcast') {
    const num = Number(btn.getAttribute('data-num')) || 1;
    activePodcastNum = num;
    podcastOverlay = { open: true, num, mode: 'video', chunks: [], chunkIdx: 0, loadingSubs: false, typedCount: 0, wrongFlash: false };
    render();
    return;
  } else if (action === 'exit-podcast-overlay') {
    podcastOverlay.open = false;
    stopScriptMonitor();
    render();
  } else if (action === 'pod-set-mode') {
    const mode = btn.getAttribute('data-mode') || 'video';
    const msgId = Number(btn.getAttribute('data-msgid')) || 355;
    podcastOverlay.mode = mode;
    if (mode === 'script' && videoSpeed < 1) videoSpeed = 1.0;
    stopScriptMonitor();
    if (mode === 'script') {
      if (!podcastOverlay.chunks || podcastOverlay.chunks.length === 0) {
        loadPodcastScriptChunks(msgId);
      } else {
        podcastOverlay.typedCount = 0;
        render();
        setTimeout(() => playCurrentScriptChunk(), 150);
      }
    } else {
      render();
    }
  } else if (action === 'pod-play-chunk') {
    playCurrentScriptChunk();
  } else if (action === 'pod-next-chunk') {
    if (podcastOverlay.chunkIdx + 1 < (podcastOverlay.chunks || []).length) {
      podcastOverlay.chunkIdx += 1;
      podcastOverlay.typedCount = 0;
      podcastOverlay.wrongFlash = false;
      updateDictationBarDom();
      playCurrentScriptChunk();
    }
  } else if (action === 'pod-prev-chunk') {
    if (podcastOverlay.chunkIdx > 0) {
      podcastOverlay.chunkIdx -= 1;
      podcastOverlay.typedCount = 0;
      podcastOverlay.wrongFlash = false;
      updateDictationBarDom();
      playCurrentScriptChunk();
    }
  } else if (action === 'pick-article') {
    const num = Number(btn.getAttribute('data-num')) || 1;
    const oldPop = document.getElementById('article-translate-pop');
    if (oldPop) oldPop.remove();
    activeArticleNum = num;
    articleOverlay = { open: true, num, mode: 'read', text: '', result: null, retellSec: 45, retellRunning: false };
    render();
    return;
  } else if (action === 'exit-article-overlay') {
    articleOverlay.open = false;
    articleOverlay.retellRunning = false;
    if (articleRetellTimerId) { clearInterval(articleRetellTimerId); articleRetellTimerId = null; }
    const oldPop = document.getElementById('article-translate-pop');
    if (oldPop) oldPop.remove();
    render();
  } else if (action === 'article-set-mode') {
    articleOverlay.mode = btn.getAttribute('data-mode') || 'read';
    const oldPop = document.getElementById('article-translate-pop');
    if (oldPop) oldPop.remove();
    render();
  } else if (action === 'article-retell-toggle') {
    if (articleOverlay.retellRunning) {
      articleOverlay.retellRunning = false;
      if (articleRetellTimerId) { clearInterval(articleRetellTimerId); articleRetellTimerId = null; }
      render();
      return;
    }
    if (articleOverlay.retellSec <= 0) articleOverlay.retellSec = 45;
    articleOverlay.retellRunning = true;
    render();
    articleRetellTimerId = setInterval(() => {
      if (!articleOverlay.open || !articleOverlay.retellRunning) {
        clearInterval(articleRetellTimerId);
        articleRetellTimerId = null;
        return;
      }
      articleOverlay.retellSec = Math.max(0, articleOverlay.retellSec - 1);
      if (articleOverlay.retellSec === 0) {
        articleOverlay.retellRunning = false;
        clearInterval(articleRetellTimerId);
        articleRetellTimerId = null;
        showToast('✓ 45 soniyalik Speaking Retell tugadi!');
      }
      render();
    }, 1000);
  } else if (action === 'article-write-check') {
    const box = document.getElementById('article-write-box');
    const txt = (box ? box.value : articleOverlay.text || '').trim();
    articleOverlay.text = txt;
    const wc = txt.split(/\s+/).filter(Boolean).length;
    const low = txt.toLowerCase();
    const linkers = ['although', 'because', 'however', 'moreover', 'therefore', 'for instance', 'for example', 'whereas'].filter(l => low.includes(l));
    const targets = getArticleTargetWords().filter(w => new RegExp(`\\b${w}`, 'i').test(low));
    if (wc < 35) {
      articleOverlay.result = {
        headline: `Hozircha ${wc} ta so‘z yozildi (kamida 60 so‘z yozing).`,
        tip: 'Maqola g‘oyasini o‘z so‘zlaringizda kengaytiring va kamida 1 ta "because" yoki "although" qo‘shing.'
      };
    } else {
      if (!Array.isArray(state.articleWritesDone)) state.articleWritesDone = [];
      if (!state.articleWritesDone.includes(articleOverlay.num)) {
        state.articleWritesDone.push(articleOverlay.num);
        state.xp += 25;
        saveState();
        showToast('✓ +25 XP (Article Writing)');
      }
      articleOverlay.result = {
        headline: `Zo‘r! ${wc} so‘z • ${linkers.length} ta bog‘lovchi • ${targets.length} ta maqsadli so‘z ishlatildi.`,
        tip: linkers.length === 0
          ? 'Keyingi qadam: bitta murakkab bog‘lovchi ("Although..." yoki "For instance...") qo‘shib, endi 45s Retell taymerini bosing!'
          : 'Ajoyib! Endi yozganingizga qaramasdan 45s Retell taymerini bosib og‘zaki aytib bering — Speaking ham mustahkamlanadi.'
      };
    }
    render();
  } else if (action === 'set-video-speed') {
    videoSpeed = Number(btn.getAttribute('data-speed')) || 1.0;
    const vidEl = document.getElementById('ted-video-player');
    if (vidEl) vidEl.playbackRate = videoSpeed;
    document.querySelectorAll('[data-action="set-video-speed"]').forEach((b) => {
      const sp = Number(b.getAttribute('data-speed'));
      b.style.background = sp === videoSpeed ? '#4f6bff' : 'transparent';
    });
  } else if (action === 'toggle-video-subtitles') {
    videoSubtitlesOn = !videoSubtitlesOn;
    [document.getElementById('ted-video-player'), document.getElementById('course-video-player')].forEach((el) => {
      if (el && el.textTracks && el.textTracks[0]) {
        el.textTracks[0].mode = videoSubtitlesOn ? 'showing' : 'hidden';
      }
      if (el && typeof el._updateLiveSub === 'function') {
        el._updateLiveSub();
      }
    });
    document.querySelectorAll('[data-action="toggle-video-subtitles"]').forEach((b) => {
      b.className = videoSubtitlesOn ? 'btn-lime' : 'btn-ghost';
      b.textContent = `CC Subtitles: ${videoSubtitlesOn ? 'ON' : 'OFF'}`;
      b.style.color = videoSubtitlesOn ? '' : '#cbd5e1';
    });
  } else if (action === 'open-course-video') {
    const category = btn.getAttribute('data-category') || 'writing';
    const idx = Number(btn.getAttribute('data-idx')) || 0;
    courseOverlay = { open: true, category, idx };
    const list = getCourseListByCategory(category);
    const it = list[idx];
    if (it && category === 'speaking') {
      if (!Array.isArray(state.watchedSpeaking)) state.watchedSpeaking = [];
      if (!state.watchedSpeaking.includes(it.msgId)) {
        state.watchedSpeaking.push(it.msgId);
        saveState();
      }
    }
    if (it && category === 'writing') {
      if (!Array.isArray(state.watchedCourses)) state.watchedCourses = [];
      if (!state.watchedCourses.includes(it.msgId)) {
        state.watchedCourses.push(it.msgId);
        saveState();
      }
    }
    render();
  } else if (action === 'exit-course-overlay') {
    courseOverlay.open = false;
    render();
  } else if (action === 'set-course-speed') {
    videoSpeed = Number(btn.getAttribute('data-speed')) || 1.0;
    const cvEl = document.getElementById('course-video-player');
    if (cvEl) cvEl.playbackRate = videoSpeed;
    document.querySelectorAll('[data-action="set-course-speed"]').forEach((b) => {
      const sp = Number(b.getAttribute('data-speed'));
      b.style.background = sp === videoSpeed ? 'var(--periwinkle)' : 'transparent';
      b.style.color = sp === videoSpeed ? '#fff' : '#cbd5e1';
    });
  } else if (action === 'srs-review-start') {
    const now = Date.now();
    (state.vocab || []).forEach(v => {
      if (!v.nextReviewAt || Number(v.nextReviewAt) <= now) {
        const lvl = Number(v.srsLevel || 0);
        const days = lvl === 0 ? 1 : (lvl === 1 ? 3 : 7);
        v.srsLevel = Math.min(3, lvl + 1);
        v.nextReviewAt = now + days * 86400000;
      }
    });
    saveState();
    state.view = 'vocabGames';
    render();
    showToast('🧠 Takrorlash navbati yangilandi (1/3/7 kun)!');
  } else if (action === 'fm-start') {
    const numInp = document.getElementById('fm-test-num');
    fullMock.testNum = Math.max(1, Math.min(32, Number(numInp ? numInp.value : fullMock.testNum) || 1));
    fullMock.stage = 'listening';
    fullMock.lAnswers = {};
    fullMock.rAnswers = {};
    fullMock.wEssay = '';
    const t2List = tushganWriting.task2 || [];
    fullMock.wPrompt = (t2List[fullMock.testNum - 1] && t2List[fullMock.testNum - 1].prompt) || 'Some people believe technology improves education, while others think it distracts students. Discuss both views and give your opinion.';
    fullMock.timerSec = 1800;
    if (fullMock.timerId) clearInterval(fullMock.timerId);
    fullMock.timerId = setInterval(() => {
      if (state.view !== 'fullMock' || fullMock.stage === 'intro' || fullMock.stage === 'done') return;
      fullMock.timerSec = Math.max(0, fullMock.timerSec - 1);
    }, 1000);
    render();
  } else if (action === 'fm-next-stage') {
    if (fullMock.stage === 'listening') {
      fullMock.stage = 'reading';
      fullMock.timerSec = 3600;
    } else if (fullMock.stage === 'reading') {
      fullMock.stage = 'writing';
      fullMock.timerSec = 2400;
    }
    render();
  } else if (action === 'fm-finish') {
    if (fullMock.timerId) { clearInterval(fullMock.timerId); fullMock.timerId = null; }
    const box = document.getElementById('fm-writing-box');
    if (box) fullMock.wEssay = box.value;
    fullMock.loading = true;
    render();
    const gradeSection = (sk, ansMap) => {
      const ex = getCdiExam(fullMock.testNum, sk, `Full Mock #${fullMock.testNum}`);
      const secsArr = sk === 'listening' ? ex.parts : ex.passages;
      let okCnt = 0;
      secsArr.forEach(s => s.questions.forEach(q => {
        const u = (ansMap[q.num] || '').trim();
        const ok = (q.type === 'choice' || q.type === 'select')
          ? u === q.answer
          : (q.accepted || [q.answer.toLowerCase()]).some(a => a.toLowerCase() === u.toLowerCase().replace(/\s+/g, ' '));
        if (ok) okCnt++;
      }));
      return { okCnt, band: rawToBand(okCnt, sk) };
    };
    const lRes = gradeSection('listening', fullMock.lAnswers);
    const rRes = gradeSection('reading', fullMock.rAnswers);
    let wBand = 0.0;
    let wWords = (fullMock.wEssay || '').trim().split(/\s+/).filter(Boolean).length;
    if (wWords > 0) {
      try {
        const wr = await fetch('/api/ai/writing-eval', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ essay: fullMock.wEssay, taskType: 'task2', prompt: fullMock.wPrompt })
        });
        const wj = await wr.json();
        if (wj && wj.ok) {
          wBand = Number(wj.overallBand || 0.0);
          wWords = Number(wj.wordCount || wWords);
        }
      } catch {}
    }
    const overall = Math.round(((lRes.band + rRes.band + wBand) / 3) * 2) / 2;
    fullMock.result = { lCorrect: lRes.okCnt, lBand: lRes.band, rCorrect: rRes.okCnt, rBand: rRes.band, wBand, wWords, overall };
    fullMock.stage = 'done';
    fullMock.loading = false;
    if (lRes.okCnt + rRes.okCnt + wWords > 0) state.xp += 100;
    saveState();
    render();
  } else if (action === 'fm-reset') {
    fullMock.stage = 'intro';
    fullMock.result = null;
    render();
  } else if (action === 'wp-set-task') {
    wpState.taskType = btn.getAttribute('data-task') === 'task2' ? 'task2' : 'task1';
    wpState.num = 1;
    wpState.essay = '';
    wpState.eval = null;
    wpState.timerRunning = false;
    if (wpTimerId) { clearInterval(wpTimerId); wpTimerId = null; }
    wpState.timerSec = wpState.taskType === 'task1' ? 1200 : 2400;
    render();
  } else if (action === 'wp-pick-num') {
    wpState.num = Number(btn.getAttribute('data-num')) || 1;
    wpState.essay = '';
    wpState.eval = null;
    wpState.timerRunning = false;
    if (wpTimerId) { clearInterval(wpTimerId); wpTimerId = null; }
    wpState.timerSec = wpState.taskType === 'task1' ? 1200 : 2400;
    render();
  } else if (action === 'wp-timer-toggle') {
    if (wpState.timerRunning) {
      wpState.timerRunning = false;
      if (wpTimerId) { clearInterval(wpTimerId); wpTimerId = null; }
      render();
      return;
    }
    wpState.timerRunning = true;
    render();
    wpTimerId = setInterval(() => {
      if (!wpState.timerRunning || state.view !== 'writingPractice') {
        clearInterval(wpTimerId);
        wpTimerId = null;
        return;
      }
      wpState.timerSec = Math.max(0, wpState.timerSec - 1);
      if (wpState.timerSec === 0) {
        wpState.timerRunning = false;
        clearInterval(wpTimerId);
        wpTimerId = null;
        showToast('⏱️ Vaqt tugadi!');
      }
      render();
    }, 1000);
  } else if (action === 'wp-eval') {
    const box = document.getElementById('wp-essay-box');
    const essay = (box ? box.value : wpState.essay || '').trim();
    if (!essay) { showToast('Avval inshoingizni yozing!'); return; }
    wpState.essay = essay;
    wpState.loading = true;
    render();
    const list = wpState.taskType === 'task1' ? (tushganWriting.task1 || []) : (tushganWriting.task2 || []);
    const active = list.find(x => x.num === wpState.num) || list[0] || {};
    try {
      const res = await fetch('/api/ai/writing-eval', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ essay, taskType: wpState.taskType, prompt: active.prompt || '' })
      });
      const json = await res.json();
      if (json && json.ok) {
        wpState.eval = json;
        if (!Array.isArray(state.wpCompleted)) state.wpCompleted = [];
        const key = `${wpState.taskType}:${wpState.num}`;
        if (!state.wpCompleted.includes(key)) {
          state.wpCompleted.push(key);
          state.xp += 30;
          saveState();
        }
      }
    } catch {
      showToast('Tekshirishda xatolik yuz berdi.');
    }
    wpState.loading = false;
    render();
  } else if (action === 'chat-delete') {
    const id = btn.getAttribute('data-id') || '';
    if (!id) return;
    try {
      const tok = authState.token || localStorage.getItem('novaband_auth_token') || '';
      const res = await fetch(`/api/chat?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: tok ? { Authorization: `Bearer ${tok}` } : {}
      });
      if (!res.ok) {
        showToast("Faqat o'z xabaringizni o'chira olasiz");
        return;
      }
      chatState.messages = chatState.messages.filter(m => m.id !== id);
      render();
      showToast("Xabar o'chirildi");
    } catch {}
  } else if (action === 'chat-send') {
    const inp = document.getElementById('chat-msg-input');
    const text = (inp ? inp.value : chatState.draft || '').trim();
    if (!text || chatState.sending) return;
    chatState.sending = true;
    render();
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: authState.token || localStorage.getItem('novaband_auth_token') || '',
          name: authState.user?.name || 'Mehmon',
          phone: authState.user?.phone || '',
          targetBand: authState.user?.targetBand || '8.0',
          topic: 'Umumiy',
          text
        })
      });
      const json = await res.json();
      if (json && json.ok) {
        chatState.draft = '';
        await refreshChatMessages(false);
      }
    } catch {}
    chatState.sending = false;
    render();
    const feed = document.getElementById('chat-feed-list');
    if (feed) feed.scrollTop = feed.scrollHeight;
  } else if (action === 'set-lb-tab') {
    state.leaderboardTab = btn.getAttribute('data-tab');
    render();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target && e.target.id === 'chat-msg-input') {
    e.preventDefault();
    const sendBtn = document.querySelector('[data-action="chat-send"]');
    if (sendBtn) sendBtn.click();
    return;
  }
  if (!podcastOverlay.open || podcastOverlay.mode !== 'script') return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (e.key === 'Tab') {
    e.preventDefault();
    playCurrentScriptChunk();
    return;
  }
  if (e.key === 'Backspace') {
    e.preventDefault();
    if (podcastOverlay.typedCount > 0) {
      podcastOverlay.typedCount -= 1;
      podcastOverlay.wrongFlash = false;
      updateDictationBarDom();
    }
    return;
  }
  if (e.key.length === 1 && /[a-zA-Z0-9']/.test(e.key)) {
    e.preventDefault();
    const chunk = podcastOverlay.chunks && podcastOverlay.chunks[podcastOverlay.chunkIdx];
    if (!chunk) return;
    const targetChars = getChunkTargetChars(chunk);
    const expected = targetChars[podcastOverlay.typedCount];
    if (!expected) return;
    if (e.key.toLowerCase() === expected.toLowerCase()) {
      podcastOverlay.typedCount += 1;
      podcastOverlay.wrongFlash = false;
      updateDictationBarDom();
      if (podcastOverlay.typedCount >= targetChars.length) {
        state.xp += 15;
        saveState();
        showToast('✓ +15 XP');
        setTimeout(() => {
          if (!podcastOverlay.open || podcastOverlay.mode !== 'script') return;
          if (podcastOverlay.chunkIdx + 1 < podcastOverlay.chunks.length) {
            podcastOverlay.chunkIdx += 1;
            podcastOverlay.typedCount = 0;
            podcastOverlay.wrongFlash = false;
            updateDictationBarDom();
            playCurrentScriptChunk();
          }
        }, 450);
      }
    } else {
      podcastOverlay.wrongFlash = true;
      updateDictationBarDom();
      setTimeout(() => {
        if (podcastOverlay.wrongFlash) {
          podcastOverlay.wrongFlash = false;
          updateDictationBarDom();
        }
      }, 260);
    }
  }
});

render();
initMotionInteractions();
verifyAuthSession();
refreshAudioManifest(true);
refreshMediaLibrary();
refreshCourseLibrary();
refreshTushganWriting();
