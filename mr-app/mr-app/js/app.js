// Стан інтерфейсу, навігація та спільні функції
let db = createEmptyDb();
let currentUser = null;
let page = 'home';
let calViewDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let calSelectedDate = new Date().toISOString().slice(0, 10);
let taskFilter = 'all';
let corrFilter = 'all';

function getCurrentMonthStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function isTopLeadership(member = currentUser) {
  if (!member) return false;
  return member.position === 'Голова МР' || member.position === 'Заступник голови МР';
}

function isDeptHead(member = currentUser) {
  if (!member) return false;
  return DEPT_HEAD_ROLES.includes(member.position);
}

function isLeader(member = currentUser) {
  if (!member) return false;
  return LEADERSHIP_ROLES.includes(member.position) || member.unit === 'Керівництво';
}

function canManageCorrespondence(member = currentUser) {
  return isLeader(member);
}

function toggleInputPass(inputId, btn) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  const isPass = inp.type === 'password';
  inp.type = isPass ? 'text' : 'password';
  if (btn) btn.textContent = isPass ? '🙈' : '👁';
}

function enterApp() {
  document.getElementById('login').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  document.getElementById('who').textContent = currentUser.name;

  const badge = document.getElementById('role-badge');
  if (isLeader()) {
    badge.textContent = '★ ' + currentUser.position;
    badge.className = 'pill lead-pill';
    document.getElementById('nav-admin').classList.remove('hidden');
  } else {
    badge.textContent = currentUser.unit;
    badge.className = 'pill';
    document.getElementById('nav-admin').classList.add('hidden');
  }

  go('home');
}

document.getElementById('nav').onclick = e => {
  const b = e.target.closest('[data-p]');
  if (!b) return;
  go(b.dataset.p);
};

function go(p) {
  if (p === 'admin-kpi' && !isLeader()) return;
  page = p;
  document.querySelectorAll('[data-p]').forEach(x => x.classList.toggle('active', x.dataset.p === p));
  render();
}

function head(t, s, btn = '') {
  return `<div class="head"><div><div class="eyebrow">Внутрішня робота молодіжної роботи</div><h1>${t}</h1><div class="muted">${s}</div></div>${btn}</div>`;
}

function stat(t, v) {
  return `<div class="card"><div class="label">${t}</div><div class="value">${v}</div></div>`;
}

function table(h, rows) {
  return `<div class="tablewrap"><table><thead><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getAvatarHTML(m, size = 92) {
  if (m.photo) {
    return `<img src="${m.photo}" alt="${escapeHtml(m.name)}" class="avatar" style="width:${size}px;height:${size}px">`;
  }
  const initials = (m.name || 'МР').split(' ').filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  return `<div class="avatar" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.34)}px">${initials}</div>`;
}

function getMemberMonthPoints(member, ym = getCurrentMonthStr()) {
  if (!member.monthPoints || typeof member.monthPoints !== 'object') return 0;
  return Number(member.monthPoints[ym] || 0);
}

function addPointsToMember(member, pts, dateStr = new Date().toISOString().slice(0, 10)) {
  const ym = (dateStr && dateStr.length >= 7) ? dateStr.slice(0, 7) : getCurrentMonthStr();
  member.points = Math.max(0, Number(member.points || 0) + Number(pts || 0));
  if (!member.monthPoints || typeof member.monthPoints !== 'object') {
    member.monthPoints = {};
  }
  member.monthPoints[ym] = Math.max(0, Number(member.monthPoints[ym] || 0) + Number(pts || 0));
}

function getTop10ForMonth(ym = getCurrentMonthStr()) {
  return [...db.members]
    .map(m => ({
      member: m,
      mPts: getMemberMonthPoints(m, ym)
    }))
    .sort((a, b) => (b.mPts - a.mPts) || (b.member.points - a.member.points))
    .slice(0, 10);
}

function renderTop10List(ym = getCurrentMonthStr()) {
  const top10 = getTop10ForMonth(ym);
  if (!top10.length) {
    return '<p class="muted">Поки немає зареєстрованих учасників для формування рейтингу.</p>';
  }
  return top10.map((entry, idx) => {
    const pos = idx + 1;
    const medalClass = pos === 1 ? 'rank-1' : pos === 2 ? 'rank-2' : pos === 3 ? 'rank-3' : '';
    return `
      <div class="top10-row">
        <div style="display:flex;align-items:center;gap:10px;min-width:0">
          <div class="rank-medal ${medalClass}">${pos}</div>
          <div style="min-width:0">
            <div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(entry.member.name)}</div>
            <div class="muted">${escapeHtml(entry.member.unit)} · ${escapeHtml(entry.member.position)}</div>
          </div>
        </div>
        <div style="text-align:right;flex-shrink:0">
          <span class="pill ${entry.mPts > 0 ? 'approved' : ''}">${entry.mPts} б. за міс.</span>
          <div class="muted" style="margin-top:2px">Всього: ${entry.member.points}</div>
        </div>
      </div>
    `;
  }).join('');
}

function getTotals() {
  const curMonth = getCurrentMonthStr();
  return {
    curMonth,
    total: db.members.reduce((a, m) => a + Number(m.points || 0), 0),
    pending: db.requests.filter(r => r.status === 'pending').length,
    monthTotal: db.members.reduce((a, m) => a + getMemberMonthPoints(m, curMonth), 0)
  };
}

function render() {
  const v = document.getElementById('view');
  const pageNames = {
    'home': 'Головна',
    'profile': 'Моя сторінка',
    'members': 'Учасники',
    'units': 'Підрозділи',
    'tasks': 'Завдання',
    'submit': 'Подати KPI',
    'requests': 'Заявки',
    'ranking': 'Рейтинги',
    'calendar': 'Календар заходів',
    'correspondence': 'Вихідна кореспонденція',
    'protocols': 'Протоколи МР',
    'reports': 'Місячні звіти',
    'mediaplan': 'Контент-план медіа',
    'admin-kpi': 'Панель балів'
  };
  const pages = {
    'home': page_home,
    'profile': page_profile,
    'members': page_members,
    'units': page_units,
    'tasks': page_tasks,
    'submit': page_submit,
    'requests': page_requests,
    'ranking': page_ranking,
    'calendar': page_calendar,
    'correspondence': page_correspondence,
    'protocols': page_protocols,
    'reports': page_reports,
    'mediaplan': page_mediaplan,
    'admin-kpi': page_admin_kpi
  };
  document.getElementById('crumb').textContent = pageNames[page] || page;
  if (pages[page]) pages[page](v);
}

function closeModal() {
  document.getElementById('modal-wrap').classList.add('hidden');
  applyRemote();
}
