function page_protocols(v) {
    v.innerHTML = head(
      'Протоколи засідань Молодіжної ради',
      'Єдиний розділ для створення, зберігання та перегляду протоколів засідань МР.',
      isLeader() ? '<button onclick="openProtocolModal()">＋ Створити протокол</button>' : ''
    ) +
    `<div class="notice">Протоколи доступні для перегляду учасникам системи. Створення, редагування та видалення доступні керівництву.</div>
    <div class="card">
      <div class="field"><label>Пошук протоколу</label><input id="protocol-search" oninput="filterProtocols()" placeholder="Номер, дата, тема або головуючий..."></div>
      <div id="protocol-list">${renderProtocolList(db.protocols)}</div>
    </div>`;
}

// --- ПРОТОКОЛИ ЗАСІДАНЬ МОЛОДІЖНОЇ РАДИ ---
function renderProtocolList(items) {
  if (!items.length) return '<p class="muted">Протоколів поки немає. Керівництво може створити перший документ.</p>';
  return [...items].sort((a,b) => (b.date || '').localeCompare(a.date || '')).map(p => {
    const idx = db.protocols.findIndex(x => x.id === p.id);
    return `<div class="request">
      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <div><b>Протокол № ${escapeHtml(p.number)}</b> <span class="muted">від ${escapeHtml(p.date)}</span>
        <div style="font-weight:650;margin-top:4px">${escapeHtml(p.title)}</div></div>
        <span class="pill">${escapeHtml(p.status || 'Затверджено')}</span>
      </div>
      <div class="muted" style="margin-top:6px">Головуючий: ${escapeHtml(p.chair || '—')} · Секретар: ${escapeHtml(p.secretary || '—')}</div>
      <div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:10px">
        <button class="secondary sm" onclick="viewProtocol(${idx})">Переглянути</button>
        ${isLeader() ? `<button class="secondary sm" onclick="openProtocolModal(${idx})">Редагувати</button><button class="no sm" onclick="deleteProtocol(${idx})">Видалити</button>` : ''}
      </div>
    </div>`;
  }).join('');
}

function filterProtocols() {
  const q = (document.getElementById('protocol-search')?.value || '').toLowerCase().trim();
  const filtered = db.protocols.filter(p => [p.number,p.date,p.title,p.chair,p.secretary].some(v => String(v || '').toLowerCase().includes(q)));
  document.getElementById('protocol-list').innerHTML = renderProtocolList(filtered);
}

function openProtocolModal(idx = null) {
  if (!isLeader()) return;
  const editing = idx !== null && db.protocols[idx];
  const p = editing ? db.protocols[idx] : {
    number: String(db.protocols.length + 1), date: new Date().toISOString().slice(0,10),
    title: '', chair: currentUser.name, secretary: '', attendees: '', agenda: '', decisions: '', notes: '', status: 'Підготовлено'
  };
  document.getElementById('modal-box').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
      <h3>${editing ? 'Редагувати протокол' : 'Новий протокол засідання МР'}</h3>
      <button class="secondary sm" type="button" onclick="closeModal()">✕</button>
    </div>
    <form onsubmit="saveProtocol(event, ${editing ? idx : 'null'})">
      <div class="formgrid">
        <div class="field"><label>Номер протоколу *</label><input id="pr-number" required value="${escapeHtml(p.number)}"></div>
        <div class="field"><label>Дата засідання *</label><input id="pr-date" type="date" required value="${escapeHtml(p.date)}"></div>
      </div>
      <div class="field"><label>Назва / тема засідання *</label><input id="pr-title" required value="${escapeHtml(p.title)}" placeholder="Чергове засідання Молодіжної ради"></div>
      <div class="formgrid">
        <div class="field"><label>Головуючий</label><input id="pr-chair" value="${escapeHtml(p.chair)}"></div>
        <div class="field"><label>Секретар</label><input id="pr-secretary" value="${escapeHtml(p.secretary)}"></div>
      </div>
      <div class="field"><label>Присутні / учасники</label><textarea id="pr-attendees">${escapeHtml(p.attendees)}</textarea></div>
      <div class="field"><label>Порядок денний</label><textarea id="pr-agenda">${escapeHtml(p.agenda)}</textarea></div>
      <div class="field"><label>Рішення та результати голосування</label><textarea id="pr-decisions">${escapeHtml(p.decisions)}</textarea></div>
      <div class="field"><label>Інші відомості / примітки</label><textarea id="pr-notes">${escapeHtml(p.notes)}</textarea></div>
      <div class="field"><label>Статус</label><select id="pr-status">
        ${['Підготовлено','На погодженні','Затверджено'].map(x => `<option ${p.status===x?'selected':''}>${x}</option>`).join('')}
      </select></div>
      <button type="submit">${editing ? 'Зберегти зміни' : 'Зберегти протокол'}</button>
    </form>`;
  document.getElementById('modal-wrap').classList.remove('hidden');
}

function saveProtocol(e, idx) {
  e.preventDefault();
  if (!isLeader()) return;
  const p = {
    id: idx !== null && db.protocols[idx] ? db.protocols[idx].id : Date.now(),
    number: document.getElementById('pr-number').value.trim(),
    date: document.getElementById('pr-date').value,
    title: document.getElementById('pr-title').value.trim(),
    chair: document.getElementById('pr-chair').value.trim(),
    secretary: document.getElementById('pr-secretary').value.trim(),
    attendees: document.getElementById('pr-attendees').value.trim(),
    agenda: document.getElementById('pr-agenda').value.trim(),
    decisions: document.getElementById('pr-decisions').value.trim(),
    notes: document.getElementById('pr-notes').value.trim(),
    status: document.getElementById('pr-status').value,
    author: currentUser.name
  };
  if (idx !== null && db.protocols[idx]) db.protocols[idx] = p;
  else db.protocols.unshift(p);
  save(); closeModal(); render();
}

function deleteProtocol(idx) {
  if (!isLeader() || !db.protocols[idx]) return;
  if (!confirm('Видалити цей протокол? Дію неможливо скасувати.')) return;
  db.protocols.splice(idx, 1); save(); render();
}

function viewProtocol(idx) {
  const p = db.protocols[idx];
  if (!p) return;
  document.getElementById('modal-box').innerHTML = `
    <div id="protocol-print">
      <div style="text-align:center;margin-bottom:22px">
        <h2 style="margin:0">МОЛОДІЖНА РАДА</h2>
        <h3 style="margin:4px 0">ПРОТОКОЛ № ${escapeHtml(p.number)}</h3>
        <div>${escapeHtml(p.title)} · ${escapeHtml(p.date)}</div>
      </div>
      <p><b>Головуючий:</b> ${escapeHtml(p.chair || '—')}</p>
      <p><b>Секретар:</b> ${escapeHtml(p.secretary || '—')}</p>
      <p><b>Присутні:</b><br>${escapeHtml(p.attendees || '—').replace(/\n/g,'<br>')}</p>
      <h3>Порядок денний</h3><div class="doc-preview">${escapeHtml(p.agenda || '—')}</div>
      <h3>Рішення та результати голосування</h3><div class="doc-preview">${escapeHtml(p.decisions || '—')}</div>
      ${p.notes ? `<h3>Примітки</h3><div class="doc-preview">${escapeHtml(p.notes)}</div>` : ''}
      <p style="margin-top:24px"><b>Головуючий:</b> ____________________ &nbsp;&nbsp; <b>Секретар:</b> ____________________</p>
    </div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px">
      <button class="secondary" onclick="window.print()">Друкувати / PDF</button>
      <button onclick="closeModal()">Закрити</button>
    </div>`;
  document.getElementById('modal-wrap').classList.remove('hidden');
}
