// ============================================================================
// PROFESSIONAL IELTS VOCABULARY SUITE (6 PRO DRILLS — 100% USER SAVED WORDS)
// 1. Memory Pro  2. Reverse Recall  3. Audio Spelling
// 4. Speed Blitz (30s)  5. Tezkor Juftlash  6. Spelling Trap
// ============================================================================

export function speakEnglishWord(text) {
  try {
    if (!('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text));
    u.lang = 'en-GB';
    u.rate = 0.92;
    window.speechSynthesis.speak(u);
  } catch {}
}

export let vgState = {
  activeGame: 'memory', // memory | reverse | audio | blitz | match | trap
  memoryIdx: 0,
  memoryFlipped: false,
  revIdx: 0,
  revHint: false,
  revFeedback: '',
  audIdx: 0,
  audFeedback: '',
  blitzRunning: false,
  blitzSeconds: 30,
  blitzIdx: 0,
  blitzScore: 0,
  blitzStreak: 0,
  blitzTimerId: null,
  blitzFeedback: '',
  matchSelectedEn: null,
  matchMatched: [],
  matchOrderUz: [],
  trapIdx: 0,
  trapFeedback: '',
  trapStreak: 0
};

function makeSpellingTraps(word) {
  const w = String(word || '').trim();
  if (w.length < 3) return [w, w + 'e', w + w.slice(-1), w.slice(0, -1) + 'a'];
  const variants = new Set([w]);
  const mid = Math.floor(w.length / 2);
  // 1. Double middle consonant/char
  variants.add(w.slice(0, mid) + w[mid] + w.slice(mid));
  // 2. Drop a character
  variants.add(w.slice(0, mid) + w.slice(mid + 1));
  // 3. Swap two adjacent characters
  if (mid + 1 < w.length) {
    variants.add(w.slice(0, mid - 1) + w[mid] + w[mid - 1] + w.slice(mid + 1));
  }
  // 4. Vowel swap fallback
  const swapped = w.replace(/[aeiou]/i, (ch) => (ch.toLowerCase() === 'e' ? 'a' : 'e'));
  variants.add(swapped);
  const arr = Array.from(variants).slice(0, 4);
  while (arr.length < 4) arr.push(w + 's'.repeat(arr.length));
  // Deterministic shuffle by word length + char codes
  return arr.sort((a, b) => (a.charCodeAt(0) + a.length * 7) % 11 - (b.charCodeAt(0) + b.length * 7) % 11);
}

function buildBlitzOptions(deck, targetItem) {
  const opts = [targetItem.uz];
  const others = deck.filter(x => x.word.toLowerCase() !== targetItem.word.toLowerCase()).map(x => x.uz);
  for (const o of others) {
    if (opts.length >= 4) break;
    if (!opts.includes(o)) opts.push(o);
  }
  const fillers = ['Vaqtinchalik holat', 'Kutilmagan natija', 'Asosiy talab', 'Qarama-qarshi fikr'];
  for (const f of fillers) {
    if (opts.length >= 4) break;
    if (!opts.includes(f)) opts.push(f);
  }
  return opts.sort((a, b) => a.localeCompare(b));
}

export function stopVocabTimers() {
  if (vgState.blitzTimerId) {
    clearInterval(vgState.blitzTimerId);
    vgState.blitzTimerId = null;
  }
  vgState.blitzRunning = false;
}

export function renderVocabGamesView(state, uz) {
  const deck = (state.savedVocab || []).map(x => ({
    word: x.word,
    uz: x.translation,
    source: x.source || (uz ? 'Article / Reading' : 'Article / Reading')
  }));

  const games = [
    { id: 'memory', num: '1', name: 'Memory Pro', sub: uz ? 'Kartochka + O\'chirish' : 'Flashcards + Remove', pill: 'pill-blue' },
    { id: 'reverse', num: '2', name: 'Reverse Recall', sub: uz ? 'UZ → EN Yozish' : 'Recall Spelling', pill: 'pill-green' },
    { id: 'audio', num: '3', name: 'Audio Spelling', sub: uz ? 'Eshitib Imlo Yozish' : 'Listen & Spell', pill: 'pill-amber' },
    { id: 'blitz', num: '4', name: 'Speed Blitz', sub: uz ? '30s Tezkor Test' : '30s Speed Quiz', pill: 'pill-rose' },
    { id: 'match', num: '5', name: 'Tezkor Juftlash', sub: uz ? 'EN ↔ UZ Moslash' : 'Match Pairs', pill: 'pill-blue' },
    { id: 'trap', num: '6', name: 'Spelling Trap', sub: uz ? 'Xato Imloni Topish' : 'Spot Correct Spelling', pill: 'pill-green' }
  ];

  return `
    <div class="page-wrap">
      <div class="novacore-hero" style="margin-bottom:18px;padding:22px 24px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
          <div>
            <span class="pill pill-blue">PRO IELTS VOCABULARY • BAND 8.0–9.0</span>
            <h1 style="font-size:24px;font-weight:800;letter-spacing:-0.025em;margin:8px 0 4px;">
              ${uz ? 'Professional So\'z Yodlash Mashqlari' : 'Professional IELTS Vocabulary Drills'}
            </h1>
            <p style="font-size:13px;color:#334155;margin:0;">
              ${uz ? 'Faqat siz Articles va Reading dan qo\'shgan so\'zlar bilan ishlaydi. Yodlab bo\'lgach o\'chirib tashlaysiz.' : 'Powered strictly by the words you saved from Articles & Reading.'}
            </p>
          </div>
          <div class="novacore-glass" style="padding:12px 18px;text-align:center;">
            <div style="font-size:11px;color:#475569;font-weight:700;">${uz ? 'MENING SO\'ZLARIM' : 'MY SAVED WORDS'}</div>
            <div style="font-size:26px;font-weight:800;color:var(--periwinkle);">${deck.length}</div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(165px, 1fr));gap:9px;">
          ${games.map(g => {
            const act = vgState.activeGame === g.id;
            return `
              <button data-action="vg-pick-game" data-game="${g.id}"
                style="cursor:pointer;padding:12px 14px;border-radius:14px;text-align:left;border:1.5px solid ${act ? '#111827' : 'rgba(255,255,255,0.65)'};background:${act ? '#111827' : 'rgba(255,255,255,0.78)'};color:${act ? '#d8fa4c' : '#0f172a'};box-shadow:${act ? '0 10px 22px rgba(17,24,39,0.2)' : '0 4px 12px rgba(15,23,42,0.04)'};transition:all 0.15s ease;">
                <div style="font-size:13.5px;font-weight:800;">${g.num}. ${g.name}</div>
                <div style="font-size:11.5px;opacity:0.8;margin-top:3px;">${g.sub}</div>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <div class="card card-pad">
        ${deck.length === 0 ? renderEmptyDeck(uz) : renderProGameBody(deck, uz)}
      </div>
    </div>
  `;
}

function renderEmptyDeck(uz) {
  return `
    <div style="max-width:560px;margin:0 auto;text-align:center;padding:34px 16px;">
      <div style="width:56px;height:56px;border-radius:16px;background:var(--periwinkle-soft);color:var(--periwinkle);display:inline-flex;align-items:center;justify-content:center;font-size:26px;margin-bottom:12px;">📚</div>
      <h2 style="font-size:20px;font-weight:800;margin:0 0 8px;">${uz ? 'Hozircha saqlangan so\'zlar yo\'q' : 'No saved words yet'}</h2>
      <p style="font-size:13.5px;color:var(--text-muted);margin:0 0 18px;line-height:1.6;">
        ${uz
          ? 'Articles (100) yoki Reading (100) da bilmagan so\'zingizni belgilab <strong>"+ Yodlashga Qo\'shish"</strong> tugmasini bosing — barcha 6 ta professional mashq shu so\'zlaringiz bilan ishlaydi!'
          : 'Select any unknown word in Articles (100) or Reading (100) and click "+ Add to Vocabulary" to start practicing!'}
      </p>
      <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
        <button data-action="go-view" data-view="articles" class="btn-lime"><span>Articles (100) →</span></button>
        <button data-action="go-view" data-view="reading" class="btn-primary">Reading (100) →</button>
      </div>
    </div>
  `;
}

function renderProGameBody(deck, uz) {
  const g = vgState.activeGame;

  // 1. MEMORY PRO
  if (g === 'memory') {
    const idx = vgState.memoryIdx % deck.length;
    const card = deck[idx];
    return `
      <div style="max-width:640px;margin:0 auto;text-align:center;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <span class="pill pill-blue">1. MEMORY PRO (${idx + 1} / ${deck.length})</span>
          <button data-action="vg-speak" data-word="${card.word}" class="btn-ghost" style="padding:6px 12px;font-size:12.5px;">🔊 ${uz ? 'Talaffuz' : 'Pronounce'}</button>
        </div>

        <div data-action="vg-memory-flip" style="cursor:pointer;margin:10px 0 16px;padding:42px 24px;border-radius:20px;border:2px solid var(--border);background:linear-gradient(145deg, var(--surface-soft), var(--surface));box-shadow:0 10px 26px rgba(15,23,42,0.06);">
          <div style="font-size:11.5px;font-weight:700;color:var(--periwinkle);text-transform:uppercase;margin-bottom:10px;">
            ${vgState.memoryFlipped ? (uz ? 'O\'ZBEKCHA TARJIMASI' : 'MEANING') : (uz ? 'INGLIZCHA SO\'Z (ESLAB KO\'RING)' : 'ENGLISH WORD')}
          </div>
          ${!vgState.memoryFlipped ? `
            <div style="font-size:36px;font-weight:800;letter-spacing:-0.02em;">${card.word}</div>
            <div style="font-size:12.5px;color:var(--text-muted);margin-top:12px;">${uz ? 'Javobni ochish uchun kartochkaga bosing' : 'Click card to flip'}</div>
          ` : `
            <div style="font-size:28px;font-weight:800;color:var(--emerald);">${card.uz}</div>
            <div style="font-size:12.5px;color:var(--text-muted);margin-top:10px;">${card.source}</div>
          `}
        </div>

        <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-bottom:24px;">
          <button data-action="vg-memory-flip" class="btn-ghost">${vgState.memoryFlipped ? (uz ? 'Yopish' : 'Hide') : (uz ? 'Javobni Ochish' : 'Reveal')}</button>
          <button data-action="vg-vocab-delete" data-word="${card.word}" class="btn-lime"><span>✓ ${uz ? 'Yodladim (O\'chirish)' : 'Learned (Remove)'}</span><span class="circle-dot">✕</span></button>
          <button data-action="vg-memory-next" class="btn-primary">${uz ? 'Keyingi →' : 'Next →'}</button>
        </div>

        <div style="text-align:left;border-top:1px solid var(--border);padding-top:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <strong style="font-size:13px;">${uz ? `Barcha qo'shilgan so'zlar (${deck.length})` : `Saved Words (${deck.length})`}</strong>
            <button data-action="vg-vocab-clear" class="btn-ghost" style="padding:4px 10px;font-size:11.5px;color:var(--rose);">${uz ? 'Hammasini o\'chirish' : 'Clear all'}</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;max-height:240px;overflow-y:auto;">
            ${deck.map(d => `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 12px;border-radius:10px;background:var(--surface-soft);border:1px solid var(--border);font-size:13px;">
                <div><strong>${d.word}</strong> — <span style="color:var(--emerald);font-weight:600;">${d.uz}</span></div>
                <div style="display:flex;gap:6px;flex-shrink:0;">
                  <button data-action="vg-speak" data-word="${d.word}" class="btn-ghost" style="padding:3px 8px;font-size:11.5px;">🔊</button>
                  <button data-action="vg-vocab-delete" data-word="${d.word}" class="btn-ghost" style="padding:3px 8px;font-size:11.5px;color:var(--rose);">✕</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  // 2. REVERSE RECALL (UZ -> EN SPELLING)
  if (g === 'reverse') {
    const idx = vgState.revIdx % deck.length;
    const card = deck[idx];
    return `
      <div style="max-width:580px;margin:0 auto;text-align:center;">
        <span class="pill pill-green">2. REVERSE RECALL (${idx + 1} / ${deck.length})</span>
        <div style="margin:18px 0 8px;font-size:13px;color:var(--text-muted);">${uz ? 'O\'zbekcha ma\'nosiga qarab inglizcha so\'zni to\'g\'ri yozing:' : 'Type the exact English word for this meaning:'}</div>
        <h2 style="font-size:32px;font-weight:800;margin:4px 0 14px;color:var(--periwinkle);">${card.uz}</h2>
        ${vgState.revHint ? `<div style="margin-bottom:10px;font-size:13px;color:var(--amber);font-weight:700;">Maslahat: ${card.word[0]}... (${card.word.length} harf)</div>` : ''}
        <div style="display:flex;gap:8px;max-width:420px;margin:0 auto;">
          <input id="vg-rev-input" type="text" placeholder="${uz ? 'Inglizcha so\'zni yozing...' : 'Type English word...'}"
            style="flex:1;padding:11px 14px;border-radius:11px;border:1.5px solid var(--border);background:var(--surface-soft);color:var(--text);font-size:15px;" />
          <button data-action="vg-rev-check" class="btn-lime"><span>✓</span></button>
        </div>
        ${vgState.revFeedback ? `<div style="margin-top:12px;font-size:14px;font-weight:700;">${vgState.revFeedback}</div>` : ''}
        <div style="display:flex;justify-content:center;gap:10px;margin-top:16px;">
          <button data-action="vg-rev-hint" class="btn-ghost">${uz ? 'Yordam' : 'Hint'}</button>
          <button data-action="vg-rev-next" class="btn-primary">${uz ? 'Keyingi →' : 'Next →'}</button>
        </div>
      </div>
    `;
  }

  // 3. AUDIO SPELLING (LISTENING SPELLING)
  if (g === 'audio') {
    const idx = vgState.audIdx % deck.length;
    const card = deck[idx];
    return `
      <div style="max-width:580px;margin:0 auto;text-align:center;">
        <span class="pill pill-amber">3. AUDIO SPELLING (${idx + 1} / ${deck.length})</span>
        <div style="margin:18px 0 12px;font-size:13.5px;color:var(--text-muted);">${uz ? 'So\'zni eshiting va IELTS Listening kabi bexato yozing:' : 'Listen and spell the word accurately:'}</div>
        <button data-action="vg-speak" data-word="${card.word}" class="btn-lime" style="padding:14px 26px;font-size:15px;margin-bottom:16px;">
          <span>🔊 ${uz ? 'So\'zni Eshitish' : 'Play Word Audio'}</span>
        </button>
        <div style="display:flex;gap:8px;max-width:420px;margin:0 auto;">
          <input id="vg-aud-input" type="text" placeholder="${uz ? 'Eshitgan so\'zingizni yozing...' : 'Type what you heard...'}"
            style="flex:1;padding:11px 14px;border-radius:11px;border:1.5px solid var(--border);background:var(--surface-soft);color:var(--text);font-size:15px;" />
          <button data-action="vg-aud-check" class="btn-primary">${uz ? 'Tekshirish' : 'Check'}</button>
        </div>
        ${vgState.audFeedback ? `<div style="margin-top:12px;font-size:14px;font-weight:700;">${vgState.audFeedback}</div>` : ''}
        <div style="display:flex;justify-content:center;gap:10px;margin-top:16px;">
          <button data-action="vg-aud-reveal" class="btn-ghost">${uz ? 'Ko\'rsatish' : 'Reveal'}</button>
          <button data-action="vg-aud-next" class="btn-ghost">${uz ? 'Keyingi →' : 'Next →'}</button>
        </div>
      </div>
    `;
  }

  // 4. SPEED BLITZ (30s)
  if (g === 'blitz') {
    const idx = vgState.blitzIdx % deck.length;
    const card = deck[idx];
    const opts = buildBlitzOptions(deck, card);
    return `
      <div style="max-width:600px;margin:0 auto;text-align:center;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <span class="pill pill-rose">4. SPEED BLITZ (30s)</span>
          <div style="display:flex;gap:8px;align-items:center;">
            <span class="pill pill-amber">Streak: ${vgState.blitzStreak} 🔥</span>
            <span style="font-family:monospace;font-size:20px;font-weight:800;color:${vgState.blitzSeconds <= 8 ? '#dc2626' : 'var(--periwinkle)'};">00:${String(vgState.blitzSeconds).padStart(2, '0')}</span>
          </div>
        </div>
        <h2 style="font-size:32px;font-weight:800;margin:10px 0 14px;">${card.word}</h2>
        <div class="grid-2" style="gap:10px;">
          ${opts.map(opt => `
            <button data-action="vg-blitz-pick" data-opt="${opt.replace(/"/g, '&quot;')}" class="btn-ghost" style="padding:14px;font-size:14px;font-weight:700;border-radius:12px;">
              ${opt}
            </button>
          `).join('')}
        </div>
        ${vgState.blitzFeedback ? `<div style="margin-top:12px;font-size:14px;font-weight:700;">${vgState.blitzFeedback}</div>` : ''}
        <div style="margin-top:16px;">
          <button data-action="vg-blitz-start" class="btn-lime"><span>${vgState.blitzRunning ? (uz ? 'Qayta Boshlash' : 'Restart') : (uz ? '30s Taymerni Boshlash' : 'Start 30s Blitz')}</span><span class="circle-dot">▶</span></button>
        </div>
      </div>
    `;
  }

  // 5. TEZKOR JUFTLASH (MATCH PAIRS)
  if (g === 'match') {
    const slice = deck.slice(0, Math.min(6, deck.length));
    if (vgState.matchOrderUz.length !== slice.length) {
      vgState.matchOrderUz = [...slice].sort((a, b) => a.uz.localeCompare(b.uz));
      vgState.matchMatched = [];
      vgState.matchSelectedEn = null;
    }
    return `
      <div style="max-width:680px;margin:0 auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <span class="pill pill-blue">5. TEZKOR JUFTLASH (${vgState.matchMatched.length} / ${slice.length})</span>
          <button data-action="vg-match-reset" class="btn-ghost" style="padding:5px 11px;font-size:12px;">↺ ${uz ? 'Qayta' : 'Reset'}</button>
        </div>
        <div class="grid-2" style="gap:14px;">
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${slice.map(it => {
              const done = vgState.matchMatched.includes(it.word);
              const sel = vgState.matchSelectedEn === it.word;
              return `
                <button data-action="vg-match-en" data-word="${it.word}" ${done ? 'disabled' : ''}
                  style="cursor:pointer;padding:12px 14px;border-radius:12px;text-align:left;font-weight:700;font-size:13.5px;border:1.5px solid ${done ? 'var(--emerald)' : sel ? 'var(--periwinkle)' : 'var(--border)'};background:${done ? 'var(--emerald-soft)' : sel ? 'var(--periwinkle)' : 'var(--surface-soft)'};color:${sel ? '#fff' : 'var(--text)'};opacity:${done ? '0.6' : '1'};">
                  ${done ? '✓ ' : ''}${it.word}
                </button>
              `;
            }).join('')}
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${vgState.matchOrderUz.map(it => {
              const done = vgState.matchMatched.includes(it.word);
              return `
                <button data-action="vg-match-uz" data-word="${it.word}" ${done ? 'disabled' : ''}
                  style="cursor:pointer;padding:12px 14px;border-radius:12px;text-align:left;font-weight:600;font-size:13.5px;border:1.5px solid ${done ? 'var(--emerald)' : 'var(--border)'};background:${done ? 'var(--emerald-soft)' : 'var(--surface-soft)'};color:var(--text);opacity:${done ? '0.6' : '1'};">
                  ${done ? '✓ ' : ''}${it.uz}
                </button>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  // 6. SPELLING TRAP
  const idx = vgState.trapIdx % deck.length;
  const card = deck[idx];
  const traps = makeSpellingTraps(card.word);
  return `
    <div style="max-width:600px;margin:0 auto;text-align:center;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <span class="pill pill-green">6. SPELLING TRAP (${idx + 1} / ${deck.length})</span>
        <span class="pill pill-amber">Streak: ${vgState.trapStreak} 🔥</span>
      </div>
      <div style="font-size:13.5px;color:var(--text-muted);margin-bottom:6px;">${uz ? 'Qaysi variant 100% TO\'G\'RI yozilgan?' : 'Which spelling is 100% correct?'}</div>
      <div style="font-size:20px;font-weight:800;color:var(--periwinkle);margin-bottom:16px;">${card.uz}</div>
      <div class="grid-2" style="gap:10px;">
        ${traps.map(opt => `
          <button data-action="vg-trap-pick" data-opt="${opt}" class="btn-ghost" style="padding:14px;font-size:15px;font-weight:700;border-radius:12px;">
            ${opt}
          </button>
        `).join('')}
      </div>
      ${vgState.trapFeedback ? `<div style="margin-top:12px;font-size:14px;font-weight:700;">${vgState.trapFeedback}</div>` : ''}
    </div>
  `;
}

export function initVocabCanvas() {}

export function handleVocabAction(action, btn, state, saveState, showToast, render) {
  const uz = state.lang === 'uz';
  const deck = (state.savedVocab || []).map(x => ({ word: x.word, uz: x.translation }));

  if (action === 'vg-speak') {
    speakEnglishWord(btn.getAttribute('data-word'));
    return true;
  }
  if (action === 'vg-pick-game') {
    vgState.activeGame = btn.getAttribute('data-game');
    vgState.revFeedback = '';
    vgState.audFeedback = '';
    vgState.blitzFeedback = '';
    vgState.trapFeedback = '';
    render();
    return true;
  }
  if (action === 'vg-memory-flip') {
    vgState.memoryFlipped = !vgState.memoryFlipped;
    render();
    return true;
  }
  if (action === 'vg-memory-next') {
    vgState.memoryIdx += 1;
    vgState.memoryFlipped = false;
    render();
    return true;
  }
  if (action === 'vg-vocab-delete') {
    const target = (btn.getAttribute('data-word') || '').toLowerCase();
    state.savedVocab = (state.savedVocab || []).filter(x => x.word.toLowerCase() !== target);
    vgState.memoryFlipped = false;
    vgState.matchOrderUz = [];
    state.xp += 15;
    saveState();
    showToast(`✓ "${btn.getAttribute('data-word')}" yodlandi va o'chirildi!`);
    render();
    return true;
  }
  if (action === 'vg-vocab-clear') {
    state.savedVocab = [];
    vgState.memoryIdx = 0;
    vgState.memoryFlipped = false;
    vgState.matchOrderUz = [];
    saveState();
    showToast(uz ? 'Barcha so\'zlar tozalandi' : 'Cleared all saved words');
    render();
    return true;
  }
  if (action === 'vg-rev-check' && deck.length) {
    const card = deck[vgState.revIdx % deck.length];
    const val = (document.getElementById('vg-rev-input')?.value || '').trim().toLowerCase();
    if (val === card.word.toLowerCase()) {
      state.xp += 20;
      saveState();
      vgState.revIdx += 1;
      vgState.revHint = false;
      vgState.revFeedback = `✓ To'g'ri! "${card.word}" (+20 XP)`;
    } else {
      vgState.revFeedback = `✕ "${val || '...'}" emas — qayta urining.`;
    }
    render();
    return true;
  }
  if (action === 'vg-rev-hint') {
    vgState.revHint = true;
    render();
    return true;
  }
  if (action === 'vg-rev-next') {
    vgState.revIdx += 1;
    vgState.revHint = false;
    vgState.revFeedback = '';
    render();
    return true;
  }
  if (action === 'vg-aud-check' && deck.length) {
    const card = deck[vgState.audIdx % deck.length];
    const val = (document.getElementById('vg-aud-input')?.value || '').trim().toLowerCase();
    if (val === card.word.toLowerCase()) {
      state.xp += 20;
      saveState();
      vgState.audIdx += 1;
      vgState.audFeedback = `✓ To'g'ri imlo: "${card.word}" (${card.uz}) (+20 XP)`;
    } else {
      vgState.audFeedback = `✕ Imloda xato bor — yana eshitib yozing.`;
    }
    render();
    return true;
  }
  if (action === 'vg-aud-reveal' && deck.length) {
    const card = deck[vgState.audIdx % deck.length];
    vgState.audFeedback = `Javob: ${card.word} (${card.uz})`;
    render();
    return true;
  }
  if (action === 'vg-aud-next') {
    vgState.audIdx += 1;
    vgState.audFeedback = '';
    render();
    return true;
  }
  if (action === 'vg-blitz-start') {
    if (vgState.blitzTimerId) clearInterval(vgState.blitzTimerId);
    vgState.blitzRunning = true;
    vgState.blitzSeconds = 30;
    vgState.blitzScore = 0;
    vgState.blitzStreak = 0;
    vgState.blitzFeedback = '';
    vgState.blitzTimerId = setInterval(() => {
      if (vgState.blitzSeconds > 0) {
        vgState.blitzSeconds -= 1;
        render();
      } else {
        clearInterval(vgState.blitzTimerId);
        vgState.blitzRunning = false;
        showToast(`⏱ 30s tugadi! Natija: ${vgState.blitzScore} ta to'g'ri!`);
        render();
      }
    }, 1000);
    render();
    return true;
  }
  if (action === 'vg-blitz-pick' && deck.length) {
    const card = deck[vgState.blitzIdx % deck.length];
    const opt = btn.getAttribute('data-opt');
    if (opt === card.uz) {
      vgState.blitzScore += 1;
      vgState.blitzStreak += 1;
      state.xp += 15;
      saveState();
      vgState.blitzIdx += 1;
      vgState.blitzFeedback = `✓ To'g'ri! (+15 XP)`;
    } else {
      vgState.blitzStreak = 0;
      vgState.blitzFeedback = `✕ Noto'g'ri! To'g'ri javob: ${card.uz}`;
    }
    render();
    return true;
  }
  if (action === 'vg-match-en') {
    vgState.matchSelectedEn = btn.getAttribute('data-word');
    render();
    return true;
  }
  if (action === 'vg-match-uz') {
    const w = btn.getAttribute('data-word');
    if (!vgState.matchSelectedEn) return true;
    if (vgState.matchSelectedEn === w) {
      vgState.matchMatched.push(w);
      vgState.matchSelectedEn = null;
      state.xp += 15;
      saveState();
      showToast(`✓ Mos keldi! (+15 XP)`);
    } else {
      vgState.matchSelectedEn = null;
      showToast(uz ? '✗ Mos kelmadi!' : '✗ Not a match!');
    }
    render();
    return true;
  }
  if (action === 'vg-match-reset') {
    vgState.matchOrderUz = [];
    vgState.matchMatched = [];
    vgState.matchSelectedEn = null;
    render();
    return true;
  }
  if (action === 'vg-trap-pick' && deck.length) {
    const card = deck[vgState.trapIdx % deck.length];
    const opt = btn.getAttribute('data-opt');
    if (opt === card.word) {
      vgState.trapStreak += 1;
      state.xp += 20;
      saveState();
      vgState.trapIdx += 1;
      vgState.trapFeedback = `✓ To'g'ri imlo: "${card.word}" (+20 XP)`;
    } else {
      vgState.trapStreak = 0;
      vgState.trapFeedback = `✕ "${opt}" xato yozilgan — diqqat bilan qarang!`;
    }
    render();
    return true;
  }
  return false;
}
