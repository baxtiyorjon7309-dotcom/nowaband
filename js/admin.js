let adminData = {
  stats: {},
  users: [],
  videos: [],
  articles: []
};

let adminTab = 'overview'; // overview | users | tests | podcasts | articles
let userSearch = '';
let statusMsg = '';
let adminKey = sessionStorage.getItem('novaband_admin_key') || '';
let adminAuthError = '';

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function adminHeaders(extra = {}) {
  return { ...extra, 'x-admin-key': adminKey };
}

async function fetchOverview() {
  if (!adminKey) {
    renderAdmin();
    return;
  }
  try {
    const res = await fetch('/api/admin/overview', { headers: adminHeaders() });
    if (res.status === 401) {
      adminKey = '';
      sessionStorage.removeItem('novaband_admin_key');
      adminAuthError = 'Admin paroli noto\'g\'ri!';
      renderAdmin();
      return;
    }
    const json = await res.json();
    if (json && json.ok) {
      adminAuthError = '';
      adminData = json;
      renderAdmin();
    }
  } catch {}
}

function showMsg(txt) {
  statusMsg = txt;
  renderAdmin();
  setTimeout(() => {
    if (statusMsg === txt) {
      statusMsg = '';
      renderAdmin();
    }
  }, 3000);
}

function renderAdminSidebar() {
  const tabs = [
    { id: 'overview', label: 'Umumiy Statistika' },
    { id: 'users', label: `O'quvchilar (${adminData.users.length})` },
    { id: 'tests', label: 'Testlar (100 + 100)' },
    { id: 'podcasts', label: `Podcasts (${adminData.videos.length})` },
    { id: 'articles', label: `Articles (${adminData.articles.length})` }
  ];

  return `
    <aside class="apple-sidebar">
      <div style="display:flex;align-items:center;gap:10px;padding:8px 10px 12px;">
        <div style="width:32px;height:32px;border-radius:10px;background:#d8fa4c;color:#111827;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;">✦</div>
        <div>
          <div style="font-weight:800;font-size:15px;color:#fff;">NOVABAND ADMIN</div>
          <div style="font-size:11px;color:rgba(248,250,252,0.65);">Boshqaruv Markazi</div>
        </div>
      </div>

      ${tabs.map(t => `
        <button class="sidebar-item ${adminTab === t.id ? 'active' : ''}" data-admin-tab="${t.id}">
          <span class="sb-label">${t.label}</span>
        </button>
      `).join('')}

      <div class="sidebar-divider"></div>

      <a href="/" class="sidebar-glow-pill" style="text-decoration:none;">
        <span>Asosiy Saytga O'tish →</span>
      </a>
    </aside>
  `;
}

function renderOverviewTab() {
  const s = adminData.stats || {};
  return `
    <div class="novacore-hero" style="margin-bottom:20px;">
      <span class="pill pill-blue">NOVABAND CONTROL CENTER</span>
      <h1 style="font-size:28px;font-weight:700;margin:10px 0 6px;letter-spacing:-0.025em;">Platforma Boshqaruvi va Ma'lumotlar Bazasi</h1>
      <p style="font-size:13.5px;color:#334155;margin:0;">Barcha foydalanuvchilar, 100 ta Listening/Reading testlar, 100 ta TED video va 100 ta PDF maqola shu yerdan boshqariladi.</p>
    </div>

    <div class="grid-4" style="margin-bottom:20px;">
      <div class="card-lime card-pad">
        <div style="font-size:12px;font-weight:700;opacity:0.8;">O'quvchilar</div>
        <div style="font-size:30px;font-weight:800;margin-top:6px;">${s.usersCount || 0}</div>
        <div style="font-size:12px;margin-top:4px;opacity:0.85;">${s.activeUsers || 0} ta faol hisob</div>
      </div>
      <div class="card-periwinkle card-pad">
        <div style="font-size:12px;font-weight:700;opacity:0.88;">Listening & Reading</div>
        <div style="font-size:30px;font-weight:800;margin-top:6px;">100 + 100</div>
        <div style="font-size:12px;margin-top:4px;opacity:0.9;">${s.mp3Count || 0} MP3 • ${(s.realL || 0) + (s.realR || 0)} CDI Mock</div>
      </div>
      <div class="card card-pad" style="background:var(--surface-soft);">
        <div style="font-size:12px;font-weight:700;color:var(--text-muted);">Podcasts (TED)</div>
        <div style="font-size:30px;font-weight:800;margin-top:6px;">${s.videosCount || 0}</div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:4px;">${s.cachedVideos || 0} MP4 • ${s.subsCount || 0} VTT</div>
      </div>
      <div class="card card-pad" style="background:var(--surface-soft);">
        <div style="font-size:12px;font-weight:700;color:var(--text-muted);">Articles (PDF)</div>
        <div style="font-size:30px;font-weight:800;margin-top:6px;">${s.articlesCount || 0}</div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:4px;">100% Lokal PDF Baza</div>
      </div>
    </div>
  `;
}

function renderUsersTab() {
  const q = userSearch.trim().toLowerCase();
  const list = adminData.users.filter(u =>
    !q || (u.name || '').toLowerCase().includes(q) || (u.phone || '').toLowerCase().includes(q)
  );

  return `
    <div class="card card-pad" style="margin-bottom:18px;">
      <h2 style="font-size:17px;font-weight:700;margin:0 0 12px;">+ Yangi O'quvchi Qo'shish</h2>
      <form id="admin-add-user-form" style="display:grid;grid-template-columns:repeat(auto-fit, minmax(170px, 1fr));gap:10px;align-items:end;">
        <div>
          <label style="display:block;font-size:11.5px;font-weight:600;margin-bottom:4px;color:var(--text-muted);">Ism</label>
          <input id="adm-u-name" type="text" required placeholder="Ism" style="width:100%;padding:9px 12px;border-radius:10px;border:1px solid var(--border);background:var(--surface-soft);box-sizing:border-box;" />
        </div>
        <div>
          <label style="display:block;font-size:11.5px;font-weight:600;margin-bottom:4px;color:var(--text-muted);">Telefon raqam</label>
          <input id="adm-u-phone" type="tel" required placeholder="+998901234567" style="width:100%;padding:9px 12px;border-radius:10px;border:1px solid var(--border);background:var(--surface-soft);box-sizing:border-box;" />
        </div>
        <div>
          <label style="display:block;font-size:11.5px;font-weight:600;margin-bottom:4px;color:var(--text-muted);">Maqsad Band</label>
          <select id="adm-u-band" style="width:100%;padding:9px 12px;border-radius:10px;border:1px solid var(--border);background:var(--surface-soft);box-sizing:border-box;">
            <option value="7.0">7.0</option>
            <option value="7.5">7.5</option>
            <option value="8.0" selected>8.0</option>
            <option value="8.5">8.5</option>
            <option value="9.0">9.0</option>
          </select>
        </div>
        <button type="submit" class="btn-lime" style="justify-content:center;padding:9px 16px;">Qo'shish +</button>
      </form>
    </div>

    <div class="card card-pad">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
        <h2 style="font-size:17px;font-weight:700;margin:0;">Ro'yxatdan O'tgan O'quvchilar (${list.length})</h2>
        <input id="adm-user-search" type="text" value="${userSearch.replace(/"/g, '&quot;')}" placeholder="Ism yoki telefon bo'yicha qidirish..."
          style="padding:8px 12px;border-radius:10px;border:1px solid var(--border);background:var(--surface-soft);min-width:240px;" />
      </div>

      <div style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <thead>
            <tr style="text-align:left;border-bottom:2px solid var(--border);color:var(--text-muted);">
              <th style="padding:10px 8px;">Ism</th>
              <th style="padding:10px 8px;">Telefon raqam</th>
              <th style="padding:10px 8px;">Maqsad</th>
              <th style="padding:10px 8px;">Sana</th>
              <th style="padding:10px 8px;">Holat</th>
              <th style="padding:10px 8px;">Amallar</th>
            </tr>
          </thead>
          <tbody>
            ${list.map(u => `
              <tr style="border-bottom:1px solid var(--border);">
                <td style="padding:10px 8px;font-weight:700;">${escapeHtml(u.name)}</td>
                <td style="padding:10px 8px;font-family:monospace;">${escapeHtml(u.phone)}</td>
                <td style="padding:10px 8px;"><span class="pill pill-blue">${escapeHtml(u.targetBand)}</span></td>
                <td style="padding:10px 8px;color:var(--text-muted);">${escapeHtml(String(u.createdAt || '').slice(0, 10))}</td>
                <td style="padding:10px 8px;">
                  <span class="pill ${u.banned ? 'pill-rose' : 'pill-green'}">${u.banned ? 'Bloklangan' : 'Faol'}</span>
                </td>
                <td style="padding:10px 8px;display:flex;gap:6px;">
                  <button data-admin-action="toggle-ban" data-id="${escapeHtml(u.id)}" class="btn-ghost" style="padding:5px 10px;font-size:12px;">
                    ${u.banned ? 'Ochish' : 'Bloklash'}
                  </button>
                  <button data-admin-action="delete-user" data-id="${escapeHtml(u.id)}" class="btn-ghost" style="padding:5px 10px;font-size:12px;color:var(--rose);">
                    O'chirish
                  </button>
                </td>
              </tr>
            `).join('') || `<tr><td colspan="6" style="padding:20px;text-align:center;color:var(--text-muted);">Hozircha o'quvchi yo'q</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderTestsTab() {
  const s = adminData.stats || {};
  return `
    <div class="card card-pad">
      <h2 style="font-size:18px;font-weight:700;margin:0 0 10px;">Listening (100) & Reading (100) Testlar Bazasi</h2>
      <p style="font-size:13px;color:var(--text-muted);margin:0 0 16px;">Barcha testlar lokal serverda saqlangan va 1–100 tartibda foydalanuvchilarga ochiq.</p>
      <div class="grid-2">
        <div style="padding:16px;border-radius:14px;background:var(--surface-soft);border:1px solid var(--border);">
          <strong style="font-size:15px;">Listening (100 Full Tests)</strong>
          <div style="font-size:13px;color:var(--text-muted);margin-top:6px;">• Test 1–32: ${s.mp3Count || 0} ta MP3 audio fayl</div>
          <div style="font-size:13px;color:var(--text-muted);margin-top:4px;">• Test 33–100: ${s.realL || 0} ta Novaband CDI mock</div>
        </div>
        <div style="padding:16px;border-radius:14px;background:var(--surface-soft);border:1px solid var(--border);">
          <strong style="font-size:15px;">Reading (100 Full Tests)</strong>
          <div style="font-size:13px;color:var(--text-muted);margin-top:6px;">• Test 1–32: 40-savollik Split-Screen CDI</div>
          <div style="font-size:13px;color:var(--text-muted);margin-top:4px;">• Test 33–100: ${s.realR || 0} ta Novaband CDI mock</div>
        </div>
      </div>
    </div>
  `;
}

function renderPodcastsTab() {
  return `
    <div class="card card-pad">
      <h2 style="font-size:17px;font-weight:700;margin:0 0 12px;">Podcasts Boshqaruvi (${adminData.videos.length})</h2>
      <div style="display:flex;flex-direction:column;gap:8px;max-height:680px;overflow-y:auto;">
        ${adminData.videos.map(v => `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;background:var(--surface-soft);border:1px solid var(--border);">
            <div style="min-width:0;">
              <strong style="font-size:13px;">#${Number(v.num)}. ${escapeHtml(String(v.title || '').replace(/[*_`#]/g, ''))}</strong>
              <div style="font-size:11.5px;color:var(--text-muted);">msgId: ${Number(v.msgId)} • ${v.cached ? 'MP4 Keshlangan ✓' : 'On-demand'} • ${v.hasSub ? 'Subtitr (.vtt) ✓' : 'Subtitr kutilmoqda'}</div>
            </div>
            <button data-admin-action="del-content" data-kind="podcast" data-num="${Number(v.num)}" class="btn-ghost" style="padding:5px 10px;font-size:12px;color:var(--rose);flex-shrink:0;">O'chirish</button>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function renderArticlesTab() {
  return `
    <div class="card card-pad" style="margin-bottom:18px;">
      <h2 style="font-size:17px;font-weight:700;margin:0 0 12px;">+ Yangi Maqola Qo'shish</h2>
      <form id="admin-add-article-form" style="display:flex;flex-direction:column;gap:10px;">
        <input id="adm-art-title" type="text" required placeholder="Maqola sarlavhasi..." style="padding:9px 12px;border-radius:10px;border:1px solid var(--border);background:var(--surface-soft);" />
        <textarea id="adm-art-body" rows="3" required placeholder="Inglizcha maqola matni..." style="padding:9px 12px;border-radius:10px;border:1px solid var(--border);background:var(--surface-soft);"></textarea>
        <button type="submit" class="btn-lime" style="align-self:flex-start;">Maqolani Saqlash +</button>
      </form>
    </div>

    <div class="card card-pad">
      <h2 style="font-size:17px;font-weight:700;margin:0 0 12px;">Articles Boshqaruvi (${adminData.articles.length})</h2>
      <div style="display:flex;flex-direction:column;gap:8px;max-height:600px;overflow-y:auto;">
        ${adminData.articles.map(a => `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;background:var(--surface-soft);border:1px solid var(--border);">
            <div style="min-width:0;">
              <strong style="font-size:13px;">#${Number(a.num)}. ${escapeHtml(a.title)}</strong>
              <div style="font-size:11.5px;color:var(--text-muted);">msgId: ${Number(a.msgId)} • ${escapeHtml(a.date)} • ${Number(a.chars)} belgi</div>
            </div>
            <button data-admin-action="del-content" data-kind="article" data-num="${Number(a.num)}" class="btn-ghost" style="padding:5px 10px;font-size:12px;color:var(--rose);flex-shrink:0;">O'chirish</button>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function renderAdmin() {
  const root = document.getElementById('admin-app');
  if (!root) return;

  if (!adminKey) {
    root.innerHTML = `
      <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;background:var(--bg);">
        <div class="card card-pad" style="max-width:380px;width:100%;text-align:center;">
          <div style="font-weight:800;font-size:18px;margin-bottom:6px;">🔐 NOVABAND ADMIN</div>
          <p style="font-size:13px;color:var(--text-muted);margin:0 0 14px;">Kirish uchun admin parolini kiriting:</p>
          ${adminAuthError ? `<div style="color:var(--rose);font-size:12.5px;margin-bottom:10px;">${escapeHtml(adminAuthError)}</div>` : ''}
          <form id="admin-login-form" style="display:flex;flex-direction:column;gap:10px;">
            <input id="adm-key-inp" type="password" required placeholder="Admin paroli..." style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:var(--surface-soft);color:var(--text);" />
            <button type="submit" class="btn-primary">Kirish →</button>
          </form>
        </div>
      </div>
    `;
    const lf = document.getElementById('admin-login-form');
    if (lf) {
      lf.onsubmit = (ev) => {
        ev.preventDefault();
        adminKey = (document.getElementById('adm-key-inp')?.value || '').trim();
        if (adminKey) {
          sessionStorage.setItem('novaband_admin_key', adminKey);
          fetchOverview();
        }
      };
    }
    return;
  }

  let body = '';
  if (adminTab === 'overview') body = renderOverviewTab();
  else if (adminTab === 'users') body = renderUsersTab();
  else if (adminTab === 'tests') body = renderTestsTab();
  else if (adminTab === 'podcasts') body = renderPodcastsTab();
  else if (adminTab === 'articles') body = renderArticlesTab();

  root.innerHTML = `
    <div class="app-shell">
      ${renderAdminSidebar()}
      <main class="app-main">
        ${statusMsg ? `<div class="toast-banner" style="position:static;margin-bottom:14px;display:inline-block;">${statusMsg}</div>` : ''}
        ${body}
      </main>
    </div>
  `;

  const searchEl = document.getElementById('adm-user-search');
  if (searchEl) {
    searchEl.oninput = (e) => {
      userSearch = e.target.value;
      renderAdmin();
      const s2 = document.getElementById('adm-user-search');
      if (s2) { s2.focus(); s2.setSelectionRange(userSearch.length, userSearch.length); }
    };
  }

  const addUserForm = document.getElementById('admin-add-user-form');
  if (addUserForm) {
    addUserForm.onsubmit = async (ev) => {
      ev.preventDefault();
      const name = document.getElementById('adm-u-name')?.value || '';
      const phone = document.getElementById('adm-u-phone')?.value || '';
      const targetBand = document.getElementById('adm-u-band')?.value || '8.0';
      const res = await fetch('/api/admin/users/add', {
        method: 'POST',
        headers: adminHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ name, phone, targetBand })
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        showMsg('✓ O\'quvchi qo\'shildi!');
        fetchOverview();
      } else {
        showMsg('✕ ' + (json.error || 'Xato'));
      }
    };
  }

  const addArtForm = document.getElementById('admin-add-article-form');
  if (addArtForm) {
    addArtForm.onsubmit = async (ev) => {
      ev.preventDefault();
      const title = document.getElementById('adm-art-title')?.value || '';
      const body = document.getElementById('adm-art-body')?.value || '';
      const res = await fetch('/api/admin/articles/add', {
        method: 'POST',
        headers: adminHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ title, body })
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        showMsg('✓ Maqola saqlandi!');
        fetchOverview();
      } else {
        showMsg('✕ ' + (json.error || 'Xato'));
      }
    };
  }
}

document.addEventListener('click', async (e) => {
  const tabBtn = e.target.closest('[data-admin-tab]');
  if (tabBtn) {
    adminTab = tabBtn.getAttribute('data-admin-tab');
    renderAdmin();
    return;
  }
  const actBtn = e.target.closest('[data-admin-action]');
  if (!actBtn) return;
  const action = actBtn.getAttribute('data-admin-action');
  if (action === 'toggle-ban') {
    await fetch('/api/admin/users/toggle-ban', {
      method: 'POST',
      headers: adminHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ id: actBtn.getAttribute('data-id') })
    });
    fetchOverview();
  } else if (action === 'delete-user') {
    await fetch('/api/admin/users/delete', {
      method: 'POST',
      headers: adminHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ id: actBtn.getAttribute('data-id') })
    });
    showMsg('✓ O\'quvchi o\'chirildi');
    fetchOverview();
  } else if (action === 'del-content') {
    await fetch('/api/admin/content/delete', {
      method: 'POST',
      headers: adminHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ kind: actBtn.getAttribute('data-kind'), num: Number(actBtn.getAttribute('data-num')) })
    });
    showMsg('✓ Element o\'chirildi');
    fetchOverview();
  }
});

renderAdmin();
fetchOverview();
