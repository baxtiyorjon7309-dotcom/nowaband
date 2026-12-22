// ============================================================================
// JARVIS LIVE SPEAKING PARTNER + WRITING 0 -> PRO (BAND 9.0) ACADEMY
// ============================================================================

export const SPEAKING_TOPICS = [
  {
    part: 1,
    topic: 'Daily Life & Study',
    questions: [
      'Do you work or are you a student? What do you enjoy most about your daily routine?',
      'How do you usually spend your evenings after studying or working?',
      'Do you prefer learning from books, videos, or talking with a teacher? Why?'
    ]
  },
  {
    part: 2,
    topic: 'Cue Card (2-Minute Talk)',
    questions: [
      'Describe a skill you learned that helped you achieve a goal. Say what the skill was, how you learned it, and why it was useful.',
      'Describe an interesting article or podcast you heard recently. Say what it was about and what new idea you learned.'
    ]
  },
  {
    part: 3,
    topic: 'Abstract Discussion',
    questions: [
      'How has artificial intelligence changed the way students prepare for exams today?',
      'Why do some people struggle to stay consistent when learning a foreign language?'
    ]
  }
];

export const WRITING_CURRICULUM = [
  {
    id: 1,
    level: '0 → 5.5',
    title: '1-Bosqich: Kuchli Gap Tuzish (Simple → Complex)',
    goal: 'Oddiy gaplarni bog\'lovchilar ("because", "although", "whereas") bilan Band 7+ murakkab gaplarga aylantirish.',
    badExample: 'Technology is good. Students use it every day. It helps them learn.',
    goodExample: 'Although technology can sometimes be distracting, it is highly beneficial because it enables students to access educational resources instantly.',
    task: 'Quyidagi oddiy fikrni "Although" yoki "because" ishlatib 1–2 ta kuchli gapga aylantirib yozing: "Online learning is cheap. Some students miss their friends."',
    minWords: 15,
    taskType: 'task2'
  },
  {
    id: 2,
    level: '5.5 → 6.5',
    title: '2-Bosqich: Task 1 Introduction & Overview Sirlari',
    goal: 'Task 1 da raqam yozmasdan eng katta o\'sish va pasayishni ko\'rsatadigan "Overview" yozish.',
    badExample: 'In 2015 online was 22% and in 2025 it was 79%. Print was 68% and dropped to 12%.',
    goodExample: 'Overall, it is immediately apparent that online learning experienced a dramatic surge over the period, whereas the use of printed textbooks declined sharply.',
    task: '2015–2025 yillarda Online (22% → 79%) va Print (68% → 12%) uchun raqamsiz 2 ta gaplik "Overview" yozing ("Overall, ...").',
    minWords: 20,
    taskType: 'task1'
  },
  {
    id: 3,
    level: '6.5 → 7.0',
    title: '3-Bosqich: Task 2 Intro & Aniq Pozitsiya (Thesis)',
    goal: 'Savolni o\'z so\'zingiz bilan qayta yozib, darhol aniq fikr ("I strongly agree...") bildirish.',
    badExample: 'Nowadays many people think online study is better. In this essay I will discuss both sides.',
    goodExample: 'In contemporary society, digital platforms are increasingly replacing traditional classrooms. I firmly believe that this shift offers greater flexibility and personalized learning.',
    task: 'Mavzu: "Some people think AI will replace human teachers. Do you agree or disagree?" — 2–3 gaplik Intro + Thesis yozing.',
    minWords: 25,
    taskType: 'task2'
  },
  {
    id: 4,
    level: '7.0 → 7.5',
    title: '4-Bosqich: PEEL Paragraf (Point → Explain → Example → Link)',
    goal: 'Body paragrafda fikrni quruq tashlab ketmasdan, sabab va hayotiy misol bilan isbotlash.',
    badExample: 'Reading articles is good for vocabulary. It helps students get higher bands.',
    goodExample: 'Reading academic articles significantly expands vocabulary. Because learners encounter new words in natural context, they retain meanings longer. For instance, memorizing terms from daily articles improves Reading speed.',
    task: 'PEEL usulida 1 ta Body paragraf yozing ("Firstly, ... Because ... For instance, ... Consequently, ...").',
    minWords: 45,
    taskType: 'task2'
  },
  {
    id: 5,
    level: '7.5 → 8.5',
    title: '5-Bosqich: Band 8+ Lug\'atga Ko\'tarish (Lexical Upgrade)',
    goal: '"Good, bad, big, very, a lot of" so\'zlarini "beneficial, detrimental, substantial, considerably" ga almashtirish.',
    badExample: 'Air pollution is a very big problem and it is bad for health.',
    goodExample: 'Air pollution poses a substantial threat to public health and has detrimental consequences for urban residents.',
    task: 'Shu gapni Band 8+ so\'zlar ("substantial", "detrimental", "mitigate") bilan qayta yozing: "Traffic is a very big problem, so governments should make it smaller."',
    minWords: 15,
    taskType: 'task2'
  },
  {
    id: 6,
    level: '8.5 → 9.0 PRO',
    title: '6-Bosqich: To\'liq Imtihon (Task 1 — 150+ so\'z / Task 2 — 250+ so\'z)',
    goal: 'Haqiqiy vaqt bosimi ostida to\'liq insho yozib, AI Ustozdan 4 mezon bo\'yicha yakuniy baho olish.',
    badExample: 'Qisqa va bog\'lovchisiz matn Band 5.5 dan oshmaydi.',
    goodExample: 'To\'liq 4 paragraf (Intro + Overview/Body 1 + Body 2 + Conclusion), akademik bog\'lovchilar va xatosiz grammatika.',
    task: 'To\'liq Task 2 insho yozing: "Some people believe governments should invest more in public transport than roads. To what extent do you agree or disagree?"',
    minWords: 250,
    taskType: 'task2'
  }
];

export let aiState = {
  // Live Speaking Partner
  speakPart: 1,
  speakIdx: 0,
  speakLiveActive: false,
  speakOrbState: 'idle', // idle | listening | speaking
  speakTranscript: '',
  speakHistory: [
    {
      role: 'ai',
      text: 'Hello! I am your Jarvis IELTS Speaking Partner. Click the 3D Orb or "Jonli Suhbatni Boshlash" — I will ask you questions aloud, listen to your voice, and coach you live!'
    }
  ],
  speakEval: null,
  speakLoading: false,

  // Writing 0 -> Pro Academy
  writeModuleIdx: 0,
  writeCompleted: [],
  writeEssay: '',
  writeEval: null,
  writeLoading: false,
  writeTimerSec: 2400,

  // Mark-LVIII Engine Status
  keyLoaded: false,
  keyConfigured: false,
  keyMasked: '',

  // Jarvis Hub
  jarvisMode: 'speaking',
  jarvisTaskType: 'task2',
  jarvisStep: 0,
  jarvisOrbState: 'idle',
  jarvisInput: '',
  jarvisLoading: false,
  jarvisHistory: [
    {
      role: 'ai',
      text: 'Salom! Men Jarvis IELTS AI Ustozingizman. Speakingdan jonli suhbat qiling yoki Writing 0→Pro kursidan bosqichma-bosqich o\'rganing!'
    }
  ]
};

let activeRecognition = null;

export function syncMarkLviiiKeyStatus(onUpdate) {
  if (aiState.keyLoaded) return;
  aiState.keyLoaded = true;
  fetch('/api/ai/key-status')
    .then(r => r.json())
    .then(j => {
      if (j && j.ok) {
        aiState.keyConfigured = Boolean(j.configured);
        aiState.keyMasked = j.maskedKey || '';
        if (typeof onUpdate === 'function') onUpdate();
      }
    })
    .catch(() => {});
}

function renderMarkLviiiKeyBar(uz) {
  return `
    <div class="card card-pad" style="margin-bottom:14px;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <span class="pill ${aiState.keyConfigured ? 'pill-green' : 'pill-blue'}">
          ${aiState.keyConfigured ? '✦ Mark-LVIII + IELTS Tutor: Active' : '⚙ Mark-LVIII: Demo Rejim'}
        </span>
        <span style="font-size:12.5px;color:var(--text-muted);">
          ${aiState.keyConfigured
            ? (uz ? `Gemini API kaliti ulangan (${aiState.keyMasked})` : `Gemini key connected (${aiState.keyMasked})`)
            : (uz ? 'Haqiqiy Mark-LVIII AI uchun Gemini API kalitini kiriting:' : 'Enter Gemini API key for live Mark-LVIII AI:')}
        </span>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex:1;max-width:380px;min-width:220px;">
        <input id="ai-gemini-key-input" type="password" placeholder="AIzaSy... (Gemini API Key)"
          style="flex:1;padding:7px 10px;border-radius:9px;border:1.5px solid var(--border);background:var(--surface-soft);color:var(--text);font-size:12.5px;" />
        <button data-action="ai-save-key" class="btn-primary" style="padding:7px 12px;font-size:12.5px;white-space:nowrap;">
          ${uz ? 'Saqlash' : 'Save Key'}
        </button>
      </div>
    </div>
  `;
}

function speakWithCallback(text, onDone) {
  try {
    if (!('speechSynthesis' in window) || !text) {
      if (onDone) onDone();
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text));
    u.lang = 'en-GB';
    u.rate = 0.95;
    u.onend = () => { if (onDone) onDone(); };
    u.onerror = () => { if (onDone) onDone(); };
    window.speechSynthesis.speak(u);
  } catch {
    if (onDone) onDone();
  }
}

function getCurrentSpeakingQuestion() {
  const grp = SPEAKING_TOPICS.find(x => x.part === aiState.speakPart) || SPEAKING_TOPICS[0];
  return grp.questions[aiState.speakIdx % grp.questions.length];
}

function startLiveMicTurn(render, showToast) {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    aiState.speakLiveActive = false;
    aiState.speakOrbState = 'idle';
    showToast('Brauzeringizda mikrofon (SpeechRecognition) yo\'q — pastga yozib yuborishingiz mumkin.');
    render();
    return;
  }
  if (activeRecognition) {
    try { activeRecognition.stop(); } catch {}
  }
  activeRecognition = new SpeechRec();
  activeRecognition.lang = 'en-US';
  activeRecognition.continuous = false;
  activeRecognition.interimResults = true;
  aiState.speakOrbState = 'listening';
  aiState.speakTranscript = '';
  render();

  activeRecognition.onresult = (ev) => {
    let fin = '';
    for (let i = 0; i < ev.results.length; i++) fin += ev.results[i][0].transcript + ' ';
    aiState.speakTranscript = fin.trim();
    const box = document.getElementById('ai-speak-box');
    if (box) box.value = aiState.speakTranscript;
  };

  activeRecognition.onend = async () => {
    const spoken = (aiState.speakTranscript || '').trim();
    if (!aiState.speakLiveActive) {
      aiState.speakOrbState = 'idle';
      render();
      return;
    }
    if (spoken.length >= 3) {
      await submitSpeakingTurn(spoken, render, showToast, true);
    } else {
      aiState.speakOrbState = 'idle';
      render();
    }
  };

  try {
    activeRecognition.start();
  } catch {
    aiState.speakLiveActive = false;
    aiState.speakOrbState = 'idle';
    render();
  }
}

async function submitSpeakingTurn(spokenText, render, showToast, continueLive = false) {
  const msg = String(spokenText || '').trim();
  if (!msg) return;
  aiState.speakHistory.push({ role: 'user', text: msg });
  aiState.speakTranscript = '';
  aiState.speakLoading = true;
  aiState.speakOrbState = 'speaking';
  render();

  try {
    const res = await fetch('/api/ai/jarvis-tutor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'speaking', step: aiState.speakIdx, message: msg })
    });
    const json = await res.json();
    if (json && json.ok) {
      aiState.speakEval = json.eval || null;
      aiState.speakHistory.push({ role: 'ai', text: json.reply });
      aiState.speakIdx += 1;
      aiState.speakLoading = false;
      render();

      const nextQ = json.speakText || getCurrentSpeakingQuestion();
      speakWithCallback(nextQ, () => {
        if (continueLive && aiState.speakLiveActive) {
          startLiveMicTurn(render, showToast);
        } else {
          aiState.speakOrbState = 'idle';
          render();
        }
      });
      return;
    }
  } catch {}

  aiState.speakLoading = false;
  aiState.speakOrbState = 'idle';
  render();
}

function renderEvalResultCard(ev, uz) {
  if (!ev) return '';
  return `
    <div class="card card-pad" style="margin-top:16px;border:2px solid var(--periwinkle);">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:14px;">
        <div>
          <span class="pill pill-blue">AI EXAMINER REPORT</span>
          <h3 style="font-size:20px;font-weight:800;margin:6px 0 0;">${uz ? 'Taxminiy IELTS Band:' : 'Estimated Band:'} <span style="color:var(--periwinkle);">${Number(ev.overallBand).toFixed(1)}</span></h3>
        </div>
        <span class="pill pill-neutral">${ev.wordCount || 0} ${uz ? 'so\'z' : 'words'}</span>
      </div>

      <div class="grid-4" style="margin-bottom:14px;">
        ${(ev.criteria || []).map(c => `
          <div style="padding:11px;border-radius:12px;background:var(--surface-soft);border:1px solid var(--border);">
            <div style="font-size:11px;color:var(--text-muted);font-weight:600;">${c.name}</div>
            <div style="font-size:22px;font-weight:800;margin-top:4px;color:var(--periwinkle);">${Number(c.band).toFixed(1)}</div>
          </div>
        `).join('')}
      </div>

      <div class="grid-2" style="gap:12px;margin-bottom:14px;">
        <div style="padding:12px;border-radius:12px;background:var(--emerald-soft);border:1px solid var(--emerald);">
          <strong style="font-size:12.5px;color:var(--emerald);">✓ ${uz ? 'Kuchli Tomonlar' : 'Strengths'}</strong>
          <ul style="margin:6px 0 0;padding-left:18px;font-size:12.5px;line-height:1.55;">
            ${(ev.strengths || []).map(s => `<li>${s}</li>`).join('')}
          </ul>
        </div>
        <div style="padding:12px;border-radius:12px;background:var(--rose-soft);border:1px solid var(--rose);">
          <strong style="font-size:12.5px;color:var(--rose);">✕ ${uz ? 'Eng Muhim Tuzatishlar' : 'Top Fixes'}</strong>
          <ul style="margin:6px 0 0;padding-left:18px;font-size:12.5px;line-height:1.55;">
            ${(ev.mistakes || []).length
              ? ev.mistakes.map(m => `<li><strong>${m.found}:</strong> ${m.fix}</li>`).join('')
              : `<li>${uz ? 'Jiddiy xato topilmadi!' : 'No major errors!'}</li>`}
          </ul>
        </div>
      </div>

      <div style="padding:12px 14px;border-radius:12px;background:var(--surface-soft);border:1px solid var(--border);">
        <strong style="font-size:12.5px;color:var(--periwinkle);">✦ ${uz ? 'Band 8.5+ Namuna:' : 'Band 8.5+ Upgrade:'}</strong>
        <p style="margin:6px 0 0;font-size:13.5px;line-height:1.6;">${ev.upgradedVersion || ''}</p>
      </div>
    </div>
  `;
}

export function renderSpeakingAiView(uz) {
  const qText = getCurrentSpeakingQuestion();
  const orbCls = aiState.speakOrbState === 'listening' ? 'listening' : (aiState.speakOrbState === 'speaking' ? 'speaking' : '');
  const orbLabel = aiState.speakOrbState === 'listening'
    ? (uz ? '🎙️ Sizni tinglayapman... Gapiring!' : '🎙️ Listening to you...')
    : (aiState.speakOrbState === 'speaking'
        ? (uz ? '🔊 AI Ustoz gapirmoqda...' : '🔊 AI Examiner speaking...')
        : (uz ? '✦ Jonli Suhbatni Boshlash uchun Sferani bosing' : '✦ Click Orb to Start Live Conversation'));

  return `
    <div class="page-wrap">
      <div class="jarvis-stage" style="margin-bottom:18px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
          <div>
            <span class="pill" style="background:rgba(216,250,76,0.18);color:#d8fa4c;">LIVE AI SPEAKING PARTNER</span>
            <h1 style="font-size:22px;font-weight:800;margin:8px 0 2px;color:#ffffff;">${uz ? 'Jonli Ovozli Speaking Mashg\'uloti' : 'Live Voice Speaking Practice'}</h1>
          </div>
          <div style="display:flex;gap:6px;">
            ${[1, 2, 3].map(p => `
              <button data-action="ai-speak-part" data-part="${p}"
                style="cursor:pointer;padding:7px 13px;border-radius:10px;font-weight:700;font-size:12.5px;border:1px solid rgba(255,255,255,0.22);background:${aiState.speakPart === p ? '#d8fa4c' : 'rgba(255,255,255,0.08)'};color:${aiState.speakPart === p ? '#111827' : '#f8fafc'};">
                Part ${p}
              </button>
            `).join('')}
          </div>
        </div>

        <div class="jarvis-orb-wrap ${orbCls}" data-action="ai-speak-live-toggle">
          <div class="jarvis-orb-shell">
            <div class="jarvis-blob jarvis-blob-1"></div>
            <div class="jarvis-blob jarvis-blob-2"></div>
            <div class="jarvis-blob jarvis-blob-3"></div>
            <div class="jarvis-orb-gloss"></div>
          </div>
        </div>

        <div style="text-align:center;margin-top:12px;">
          <div style="font-size:13.5px;font-weight:700;color:#d8fa4c;margin-bottom:10px;">${orbLabel}</div>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
            <button data-action="ai-speak-live-toggle" class="${aiState.speakLiveActive ? 'btn-primary' : 'btn-lime'}">
              <span>${aiState.speakLiveActive ? (uz ? '⏹ Jonli Suhbatni To\'xtatish' : '⏹ Stop Live Chat') : (uz ? '🎙️ Jonli Suhbatni Boshlash' : '🎙️ Start Live Conversation')}</span>
            </button>
            <button data-action="ai-speak-tts" data-text="${qText.replace(/"/g, '&quot;')}" class="btn-ghost" style="color:#f8fafc;border-color:rgba(255,255,255,0.24);">
              🔊 ${uz ? 'Savolni Eshitish' : 'Hear Question'}
            </button>
          </div>
        </div>
      </div>

      <div class="card card-pad">
        ${renderMarkLviiiKeyBar(uz)}
        <div style="padding:12px 14px;border-radius:12px;background:var(--periwinkle-soft);margin-bottom:12px;font-size:14px;font-weight:700;">
          Part ${aiState.speakPart} Savol: "${qText}"
        </div>

        <div style="display:flex;flex-direction:column;gap:8px;max-height:240px;overflow-y:auto;margin-bottom:12px;">
          ${aiState.speakHistory.map(m => `
            <div style="align-self:${m.role === 'user' ? 'flex-end' : 'flex-start'};max-width:86%;padding:10px 13px;border-radius:12px;background:${m.role === 'user' ? 'var(--periwinkle)' : 'var(--surface-soft)'};color:${m.role === 'user' ? '#fff' : 'var(--text)'};border:1px solid ${m.role === 'user' ? 'transparent' : 'var(--border)'};font-size:13px;line-height:1.5;white-space:pre-line;">
              ${m.text}
            </div>
          `).join('')}
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <textarea id="ai-speak-box" rows="2" placeholder="${uz ? 'Mikrofon ishlamasa, javobingizni shu yerga yozib yuboring...' : 'Or type your spoken response here...'}"
            style="flex:1;min-width:220px;padding:10px 13px;border-radius:11px;border:1.5px solid var(--border);background:var(--surface-soft);color:var(--text);font-size:14px;box-sizing:border-box;">${aiState.speakTranscript}</textarea>
          <button data-action="ai-speak-eval" class="btn-primary" ${aiState.speakLoading ? 'disabled' : ''}>
            ${aiState.speakLoading ? '...' : (uz ? 'Yuborish & Tekshirish →' : 'Send & Check →')}
          </button>
        </div>
      </div>

      ${renderEvalResultCard(aiState.speakEval, uz)}
    </div>
  `;
}

export function renderWritingAiView(uz) {
  const mod = WRITING_CURRICULUM[aiState.writeModuleIdx] || WRITING_CURRICULUM[0];
  const wordCount = (aiState.writeEssay || '').trim().split(/\s+/).filter(Boolean).length;

  return `
    <div class="page-wrap">
      <div class="novacore-hero" style="margin-bottom:18px;padding:22px 24px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:14px;">
          <div>
            <span class="pill pill-green">WRITING ACADEMY • 0 DAN PRO (BAND 9.0) GACHA</span>
            <h1 style="font-size:23px;font-weight:800;margin:8px 0 4px;">${uz ? 'Writing 0 dan Pro Darajagacha O\'rgatuvchi Kurs' : 'Writing 0 to Pro Step-by-Step Course'}</h1>
            <p style="font-size:13px;color:#334155;margin:0;">${uz ? '6 ta bosqichda Task 1 va Task 2 ni noldan o\'rganing — har bir bosqichda dars, namuna va AI tekshiruv bor.' : 'Master Task 1 & Task 2 from 0 to Band 9.0 across 6 interactive modules.'}</p>
          </div>
          <span class="pill pill-blue">${aiState.writeCompleted.length} / ${WRITING_CURRICULUM.length} ${uz ? 'Bosqich Yakunlandi' : 'Completed'}</span>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(175px, 1fr));gap:8px;">
          ${WRITING_CURRICULUM.map((m, idx) => {
            const act = idx === aiState.writeModuleIdx;
            const done = aiState.writeCompleted.includes(m.id);
            return `
              <button data-action="ai-write-mod" data-idx="${idx}"
                style="cursor:pointer;padding:10px 12px;border-radius:12px;text-align:left;border:1.5px solid ${act ? '#111827' : done ? 'var(--emerald)' : 'rgba(255,255,255,0.7)'};background:${act ? '#111827' : done ? 'var(--emerald-soft)' : 'rgba(255,255,255,0.82)'};color:${act ? '#d8fa4c' : '#0f172a'};">
                <div style="font-size:11px;font-weight:800;opacity:0.85;">${done ? '✓ ' : ''}${m.level}</div>
                <div style="font-size:12.5px;font-weight:700;margin-top:2px;">${m.title.split(':')[0]}</div>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      ${renderMarkLviiiKeyBar(uz)}
      <div class="grid-12">
        <div class="col-5 card card-pad">
          <span class="pill pill-blue">${mod.level}</span>
          <h2 style="font-size:17px;font-weight:800;margin:10px 0 6px;">${mod.title}</h2>
          <p style="font-size:13px;color:var(--text-muted);line-height:1.55;margin:0 0 12px;">${mod.goal}</p>

          <div style="padding:10px 12px;border-radius:11px;background:var(--rose-soft);border:1px solid var(--rose);margin-bottom:10px;font-size:12.5px;">
            <strong style="color:var(--rose);">✕ Oddiy Xato Namuna:</strong>
            <div style="margin-top:4px;">"${mod.badExample}"</div>
          </div>

          <div style="padding:10px 12px;border-radius:11px;background:var(--emerald-soft);border:1px solid var(--emerald);margin-bottom:12px;font-size:12.5px;">
            <strong style="color:var(--emerald);">✓ Band 8.5–9.0 Namuna:</strong>
            <div style="margin-top:4px;">"${mod.goodExample}"</div>
          </div>

          <div style="padding:11px 12px;border-radius:11px;background:var(--periwinkle-soft);font-size:12.5px;">
            <strong style="color:var(--periwinkle);">🎯 Amaliy Topshiriq:</strong>
            <div style="margin-top:4px;line-height:1.5;">${mod.task}</div>
          </div>
        </div>

        <div class="col-7 card card-pad">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <span class="pill ${wordCount >= mod.minWords ? 'pill-green' : 'pill-amber'}">${wordCount} / ${mod.minWords}+ ${uz ? 'so\'z' : 'words'}</span>
            <button data-action="ai-write-eval" class="btn-lime" ${aiState.writeLoading ? 'disabled' : ''}>
              <span>${aiState.writeLoading ? '...' : (uz ? 'AI Tekshiruv & Keyingi Bosqich →' : 'Grade & Unlock Next →')}</span>
            </button>
          </div>
          <textarea id="ai-write-box" rows="13" placeholder="${uz ? 'Topshiriq javobingizni shu yerga yozing...' : 'Write your response here...'}"
            style="width:100%;padding:14px;border-radius:12px;border:1.5px solid var(--border);background:var(--surface-soft);color:var(--text);font-size:14.5px;line-height:1.7;box-sizing:border-box;">${aiState.writeEssay}</textarea>
        </div>
      </div>

      ${renderEvalResultCard(aiState.writeEval, uz)}
    </div>
  `;
}

export function renderJarvisTeacherView(uz) {
  return renderSpeakingAiView(uz);
}

export async function handleAiAction(action, btn, render, showToast) {
  if (action === 'ai-save-key') {
    const inp = document.getElementById('ai-gemini-key-input');
    const apiKey = inp ? inp.value.trim() : '';
    try {
      const res = await fetch('/api/ai/set-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey })
      });
      const json = await res.json();
      if (json && json.ok) {
        aiState.keyConfigured = Boolean(json.configured);
        aiState.keyMasked = json.maskedKey || '';
        aiState.keyLoaded = true;
        showToast(json.configured ? 'Mark-LVIII Gemini API kaliti saqlandi!' : 'API kalit o\'chirildi (Demo rejim).');
        render();
      }
    } catch {
      showToast('API kalitni saqlashda xatolik.');
    }
    return true;
  }
  if (action === 'ai-speak-part') {
    aiState.speakPart = Number(btn.getAttribute('data-part')) || 1;
    aiState.speakIdx = 0;
    render();
    return true;
  }
  if (action === 'ai-speak-tts') {
    aiState.speakOrbState = 'speaking';
    render();
    speakWithCallback(btn.getAttribute('data-text'), () => {
      aiState.speakOrbState = 'idle';
      render();
    });
    return true;
  }
  if (action === 'ai-speak-live-toggle') {
    if (aiState.speakLiveActive) {
      aiState.speakLiveActive = false;
      aiState.speakOrbState = 'idle';
      if (activeRecognition) { try { activeRecognition.stop(); } catch {} }
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      render();
      return true;
    }
    aiState.speakLiveActive = true;
    aiState.speakOrbState = 'speaking';
    render();
    const q = getCurrentSpeakingQuestion();
    speakWithCallback(q, () => {
      if (aiState.speakLiveActive) startLiveMicTurn(render, showToast);
    });
    return true;
  }
  if (action === 'ai-speak-eval') {
    const box = document.getElementById('ai-speak-box');
    const txt = box ? box.value : aiState.speakTranscript;
    await submitSpeakingTurn(txt, render, showToast, false);
    return true;
  }
  if (action === 'ai-write-mod') {
    aiState.writeModuleIdx = Number(btn.getAttribute('data-idx')) || 0;
    aiState.writeEval = null;
    aiState.writeEssay = '';
    render();
    return true;
  }
  if (action === 'ai-write-eval') {
    const box = document.getElementById('ai-write-box');
    if (box) aiState.writeEssay = box.value;
    const mod = WRITING_CURRICULUM[aiState.writeModuleIdx] || WRITING_CURRICULUM[0];
    aiState.writeLoading = true;
    render();
    try {
      const res = await fetch('/api/ai/writing-eval', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ essay: aiState.writeEssay, taskType: mod.taskType })
      });
      const json = await res.json();
      if (json && json.ok) {
        aiState.writeEval = json;
        if (!aiState.writeCompleted.includes(mod.id)) {
          aiState.writeCompleted.push(mod.id);
        }
      }
    } catch {}
    aiState.writeLoading = false;
    render();
    return true;
  }
  return false;
}
