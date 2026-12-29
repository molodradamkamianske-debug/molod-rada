function page_members(v) {
    v.innerHTML = head('Учасники', 'Склад Молодіжної ради, номери посвідчень та доступ до приватних досьє', isTopLeadership() ? '<button onclick="addMemberModal()">＋ Дозволити пошту</button>' : '') +
      (isLeader()
        ? `<div class="priv-badge">🔓 Доступ керівництва: ви можете відкривати приватні картки учасників</div>`
        : `<div class="notice">Приватні контактні дані та фото інших учасників приховані.</div>`) +
      `<div class="card">
        <div class="field"><label>Пошук за ім’ям, посвідченням, посадою або сектором</label><input id="q" oninput="filterMembers()" placeholder="Пошук..."></div>
        <div id="memberlist">${memberTable(db.members)}</div>
      </div>`;
}

function page_units(v) {
  const { curMonth } = getTotals();
    v.innerHTML = head('Підрозділи', 'Показники секторів Молодіжної ради.') +
      `<div class="grid two">${units.map(u => {
        const a = db.members.filter(m => m.unit === u);
        const s = a.reduce((n, m) => n + Number(m.points || 0), 0);
        const ms = a.reduce((n, m) => n + getMemberMonthPoints(m, curMonth), 0);
        return `<div class="card">
          <h3>${u}</h3>
          <div class="value">${s} балів</div>
          <div class="muted" style="margin-top:4px">За поточний місяць: <b>${ms} б.</b> · Учасників: <b>${a.length}</b> · Середній бал: <b>${a.length ? Math.round(s / a.length) : 0}</b></div>
        </div>`;
      }).join('')}</div>`;
}

function memberTable(a) {
  const leaderView = isLeader();
  const headers = leaderView
    ? ['Посвідчення', 'Учасник', 'Підрозділ', 'Посада', 'За місяць', 'Всього', 'Досьє']
    : ['Посвідчення', 'Учасник', 'Підрозділ', 'Посада', 'За місяць', 'Всього'];

  const curMonth = getCurrentMonthStr();
  const rows = a.map(m => {
    const base = [
      `<code>${escapeHtml(m.cardNumber || '—')}</code>`,
      `<b>${escapeHtml(m.name)}</b>`,
      escapeHtml(m.unit),
      `<span class="pill ${isLeader(m) ? 'lead-pill' : ''}">${escapeHtml(m.position)}</span>`,
      `${getMemberMonthPoints(m, curMonth)} б.`,
      `<b>${m.points} б.</b>`
    ];
    if (leaderView) {
      base.push(`<div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="secondary sm" onclick="viewPrivateProfile('${m.id}')">👁 Досьє</button>
        ${m.id === currentUser.id ? '<span class="muted">Ваш профіль</span>' : !isTopLeadership() ? '' : `<button class="no sm" onclick="confirmDeleteMember('${m.id}')">Видалити акаунт</button>`}
      </div>`);
    }
    return base;
  });

  return a.length ? table(headers, rows) : '<p class="muted">Учасників не знайдено.</p>';
}

function confirmDeleteMember(uid) {
  // Перевірка прав виконується і під час відкриття вікна, і безпосередньо перед видаленням.
  if (!isTopLeadership()) return;
  const member = db.members.find(x => x.id === uid);
  if (!member || member.id === currentUser.id) return;

  const box = document.getElementById('modal-box');
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px">
      <h2 style="margin:0;font-size:19px">Видалення користувача</h2>
      <button type="button" class="secondary sm" onclick="closeModal()">✕</button>
    </div>
    <div class="notice" style="background:var(--no-bg);color:var(--no);border-color:#f5caca">
      Ви збираєтеся видалити обліковий запис учасника. Цю дію не можна скасувати.
    </div>
    <div class="card" style="margin:0 0 14px;box-shadow:none">
      <b>${escapeHtml(member.name)}</b>
      <div class="muted">${escapeHtml(member.cardNumber || 'Без номера посвідчення')} · ${escapeHtml(member.unit || '')} · ${escapeHtml(member.position || '')}</div>
    </div>
    <p class="muted">Профіль зникне зі списку учасників, а пов’язані з ним заявки та персональні завдання будуть видалені.</p>
    <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:18px">
      <button type="button" class="secondary" onclick="closeModal()">Скасувати</button>
      <button type="button" class="no" onclick="deleteMember('${member.id}')">Так, видалити акаунт</button>
    </div>`;
  document.getElementById('modal-wrap').classList.remove('hidden');
}

function deleteMember(uid) {
  // Повторна перевірка не дозволяє викликати видалення напряму без прав керівництва.
  if (!isTopLeadership()) return;
  const member = db.members.find(x => x.id === uid);
  if (!member || member.id === currentUser.id) return;

  const memberName = member.name;
  db.members = db.members.filter(x => x.id !== uid);
  db.requests = db.requests.filter(x => x.uid !== uid);
  db.tasks = db.tasks.filter(x => !(x.targetType === 'member' && x.targetId === uid));
  revokeEmail(member.email);
  save();
  closeModal();
  render();
  alert(`Обліковий запис «${memberName}» видалено.`);
}

function viewPrivateProfile(uid) {
  if (!isLeader()) return;
  const m = db.members.find(x => x.id === uid);
  if (!m) return;

  const box = document.getElementById('modal-box');
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:8px">
      <span class="priv-badge" style="margin:0">🔒 Приватне досьє учасника</span>
      <div style="display:flex;gap:6px">
        ${isTopLeadership() ? `<button type="button" class="sm" onclick="editMemberModal('${m.id}')">✎ Редагувати</button>` : ''}
        <button type="button" class="secondary sm" onclick="closeModal()">✕ Закрити</button>
      </div>
    </div>
    <div class="profile-header">
      ${getAvatarHTML(m, 92)}
      <div>
        <div class="muted">Посвідчення: <b>${escapeHtml(m.cardNumber || '—')}</b></div>
        <h2 style="margin:2px 0 6px">${escapeHtml(m.name)}</h2>
        <div><span class="pill ${isLeader(m) ? 'lead-pill' : ''}">${escapeHtml(m.position)}</span> · <b>${escapeHtml(m.unit)}</b></div>
        <div class="muted" style="margin-top:6px">Балів за місяць: <b>${getMemberMonthPoints(m, getCurrentMonthStr())}</b> · Всього: <b>${m.points}</b></div>
      </div>
    </div>
    <div class="grid two">
      <div class="card" style="margin:0">
        <div class="label">Електронна пошта</div>
        <div style="font-weight:650;margin-top:4px">${escapeHtml(m.email || 'Не вказано')}</div>
      </div>
      <div class="card" style="margin:0">
        <div class="label">Змінити номер посвідчення</div>
        <div style="display:flex;gap:6px;margin-top:6px">
          <input id="modal-card-${m.id}" value="${escapeHtml(m.cardNumber || '')}" style="padding:6px 8px;border:1px solid #d6dfec;border-radius:7px;width:100%">
          <button type="button" class="ok sm" onclick="updateMemberCard('${m.id}')">Зберегти</button>
        </div>
      </div>
      <div class="card" style="margin:0">
        <div class="label">Телефон</div>
        <div style="font-weight:650;margin-top:4px">${escapeHtml(m.phone || 'Не вказано')}</div>
      </div>
      <div class="card" style="margin:0">
        <div class="label">Telegram</div>
        <div style="font-weight:650;margin-top:4px">${escapeHtml(m.tg || 'Не вказано')}</div>
      </div>
      <div class="card" style="margin:0">
        <div class="label">Дата народження</div>
        <div style="font-weight:650;margin-top:4px">${escapeHtml(m.dob || 'Не вказано')}</div>
      </div>
    </div>
    <div class="card" style="margin-top:14px;margin-bottom:0">
      <div class="label">Про себе / Напрямок роботи</div>
      <p style="margin:6px 0 0">${escapeHtml(m.bio || 'Інформація не заповнена.')}</p>
    </div>
  `;
  document.getElementById('modal-wrap').classList.remove('hidden');
}

function updateMemberCard(uid) {
  if (!isLeader()) return;
  const m = db.members.find(x => x.id === uid);
  if (!m) return;
  const inp = document.getElementById('modal-card-' + uid);
  const val = inp ? inp.value.trim() : '';
  if (!val) {
    alert('Введіть номер посвідчення.');
    return;
  }
  m.cardNumber = val;
  if (currentUser && currentUser.id === uid) {
    currentUser.cardNumber = val;
  }
  save();
  render();
  viewPrivateProfile(uid);
}

function filterMembers() {
  const q = document.getElementById('q').value.toLowerCase().trim();
  document.getElementById('memberlist').innerHTML = memberTable(
    db.members.filter(m =>
      (m.name || '').toLowerCase().includes(q) ||
      (m.cardNumber || '').toLowerCase().includes(q) ||
      (m.unit || '').toLowerCase().includes(q) ||
      (m.position || '').toLowerCase().includes(q)
    )
  );
}

function addMemberModal() {
  if (!isTopLeadership()) return;
  document.getElementById('modal-box').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <h3 style="margin:0">Дозволити вхід для пошти</h3>
      <button type="button" class="secondary sm" onclick="closeModal()">✕</button>
    </div>
    <form onsubmit="saveAllowed(event)">
      <div class="field"><label>Електронна пошта *</label><input id="nm-email" type="email" required placeholder="name@example.com"></div>
      <div class="field"><label>Прізвище та Ім'я *</label><input id="nm-name" required></div>
      <div class="formgrid">
        <div class="field"><label>Сектор *</label><select id="nm-unit">${units.map(u => `<option>${u}</option>`).join('')}</select></div>
        <div class="field"><label>Посада *</label>
          <select id="nm-pos">
            <option>Учасник сектору</option>
            <option>Заступник в секторі</option>
            ${LEADERSHIP_ROLES.map(r => `<option>${r}</option>`).join('')}
          </select>
        </div>
      </div>
      <button type="submit">Дозволити вхід</button>
    </form>
    <h3 style="margin-top:18px">Дозволені пошти (${db.allowed.length})</h3>
    ${db.allowed.map(a => `
      <div class="request">
        <b>${escapeHtml(a.id)}</b>
        <div class="muted">${escapeHtml(a.name)} · ${escapeHtml(a.position)} · ${escapeHtml(a.unit)}</div>
      </div>`).join('')}
  `;
  document.getElementById('modal-wrap').classList.remove('hidden');
}

// Повторне додавання тієї самої пошти змінює посаду або сектор
function saveAllowed(e) {
  e.preventDefault();
  if (!isTopLeadership()) return;
  const email = document.getElementById('nm-email').value.trim().toLowerCase();
  if (email === currentUser.email) {
    alert('Власну посаду тут змінити не можна.');
    return;
  }
  const entry = {
    id: email,
    name: document.getElementById('nm-name').value.trim(),
    unit: document.getElementById('nm-unit').value,
    position: document.getElementById('nm-pos').value
  };
  const i = db.allowed.findIndex(a => a.id === email);
  if (i >= 0) db.allowed[i] = entry; else db.allowed.push(entry);
  const m = db.members.find(x => x.email === email);
  if (m) { m.unit = entry.unit; m.position = entry.position; }
  save();
  closeModal();
  render();
}

function revokeEmail(email) {
  db.allowed = db.allowed.filter(a => a.id !== email);
}

// Редагування профілю учасника Головою МР або Заступником
function editMemberModal(uid) {
  if (!isTopLeadership()) return;
  const m = db.members.find(x => x.id === uid);
  if (!m) return;
  const own = m.id === currentUser.id;
  const field = (id, label, value, attrs = '') =>
    `<div class="field"><label>${label}</label><input id="${id}" value="${escapeHtml(value || '')}" ${attrs}></div>`;
  const select = (id, label, list, value) =>
    `<div class="field"><label>${label}</label><select id="${id}" ${own ? 'disabled' : ''}>
      ${list.map(x => `<option ${x === value ? 'selected' : ''}>${x}</option>`).join('')}
    </select></div>`;

  document.getElementById('modal-box').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <h3 style="margin:0">Редагувати профіль</h3>
      <button type="button" class="secondary sm" onclick="closeModal()">✕</button>
    </div>
    <form onsubmit="saveMemberEdit(event, '${m.id}')">
      ${field('em-name', "Прізвище та Ім'я", m.name, 'required')}
      <div class="formgrid">
        ${select('em-unit', 'Сектор', units, m.unit)}
        ${select('em-pos', 'Посада', ['Учасник сектору', 'Заступник в секторі', ...LEADERSHIP_ROLES], m.position)}
      </div>
      <div class="formgrid">
        ${field('em-card', 'Номер посвідчення', m.cardNumber, 'required')}
        ${field('em-dob', 'Дата народження', m.dob, 'type="date"')}
        ${field('em-phone', 'Телефон', m.phone)}
        ${field('em-tg', 'Telegram', m.tg)}
      </div>
      <div class="field"><label>Про себе</label><textarea id="em-bio">${escapeHtml(m.bio || '')}</textarea></div>
      <button type="submit">Зберегти зміни</button>
    </form>`;
  document.getElementById('modal-wrap').classList.remove('hidden');
}

function saveMemberEdit(e, uid) {
  e.preventDefault();
  if (!isTopLeadership()) return;
  const m = db.members.find(x => x.id === uid);
  if (!m) return;
  const val = id => document.getElementById(id).value.trim();

  m.name = val('em-name');
  m.cardNumber = val('em-card');
  m.dob = val('em-dob');
  m.phone = val('em-phone');
  m.tg = val('em-tg');
  m.bio = val('em-bio');

  if (m.id !== currentUser.id) {
    m.unit = val('em-unit');
    m.position = val('em-pos');
  }

  // Посада й сектор мають збігатися зі списком доступу
  const entry = db.allowed.find(a => a.id === m.email);
  if (entry) Object.assign(entry, { name: m.name, unit: m.unit, position: m.position });

  if (m.id === currentUser.id) {
    currentUser = { ...m };
    document.getElementById('who').textContent = m.name;
  }
  save();
  closeModal();
  render();
  viewPrivateProfile(uid);
}
