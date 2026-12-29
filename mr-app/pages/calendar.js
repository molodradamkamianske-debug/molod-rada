function page_calendar(v) {
    v.innerHTML = head(
      'Календар заходів',
      'Формат події: Дата · Час · Місце · Назва',
      isLeader() ? '<button onclick="openEventModal()">＋ Додати захід</button>' : ''
    ) +
    `<div class="grid two">
      <div class="card" id="cal-grid-card">${renderCalendarGrid()}</div>
      <div class="card" id="cal-events-card">${renderCalendarEventsPanel()}</div>
    </div>`;
}

// --- КАЛЕНДАР ЗАХОДІВ ---
const MONTH_NAMES_UK = [
  'Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень',
  'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'
];

function changeCalMonth(delta) {
  calViewDate = new Date(calViewDate.getFullYear(), calViewDate.getMonth() + delta, 1);
  render();
}

function selectCalDate(ymd) {
  calSelectedDate = ymd;
  render();
}

function renderCalendarGrid() {
  const year = calViewDate.getFullYear();
  const month = calViewDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = new Date().toISOString().slice(0, 10);

  let cells = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push(`<div class="cal-day empty"></div>`);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const ymd = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dayEvents = db.events.filter(ev => ev.date === ymd);
    const isToday = ymd === todayStr ? 'today' : '';
    const isSel = ymd === calSelectedDate ? 'selected' : '';

    cells.push(`
      <div class="cal-day ${isToday} ${isSel}" onclick="selectCalDate('${ymd}')">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span class="cal-num">${d}</span>
          ${dayEvents.length ? `<span class="pill lead-pill" style="padding:1px 6px;font-size:10px">${dayEvents.length}</span>` : ''}
        </div>
        ${dayEvents.slice(0, 2).map(ev => `<div class="cal-ev-dot">🕒 ${escapeHtml(ev.time || '')} ${escapeHtml(ev.title)}</div>`).join('')}
      </div>
    `);
  }

  return `
    <div class="cal-head">
      <h3 style="margin:0">${MONTH_NAMES_UK[month]} ${year}</h3>
      <div style="display:flex;gap:6px">
        <button type="button" class="secondary sm" onclick="changeCalMonth(-1)">‹ Попередній</button>
        <button type="button" class="secondary sm" onclick="changeCalMonth(1)">Наступний ›</button>
      </div>
    </div>
    <div class="cal-grid">
      ${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(dow => `<div class="cal-dow">${dow}</div>`).join('')}
      ${cells.join('')}
    </div>
  `;
}

function renderCalendarEventsPanel() {
  const sorted = [...db.events].sort((a, b) => (a.date + ' ' + (a.time || '')).localeCompare(b.date + ' ' + (b.time || '')));
  const selectedDayEvents = sorted.filter(ev => ev.date === calSelectedDate);

  const renderEvItem = (ev) => {
    const idx = db.events.findIndex(x => x.id === ev.id);
    const attendees = Array.isArray(ev.attendees) ? ev.attendees : [];
    const iAmGoing = attendees.includes(currentUser.id);

    return `
      <div class="event-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
          <b style="font-size:14px;color:var(--ink)">${escapeHtml(ev.title)}</b>
          ${isLeader() ? `
            <div style="display:flex;gap:5px;flex-shrink:0">
              <button type="button" class="secondary sm" onclick="openEventModal(${idx})">✎ Редагувати</button>
              <button type="button" class="no sm" onclick="deleteEvent(${idx})">✕</button>
            </div>
          ` : ''}
        </div>
        <div class="event-meta">
          <span>📅 <b>Дата:</b> ${escapeHtml(ev.date)}</span>
          <span>🕒 <b>Час:</b> ${escapeHtml(ev.time || 'Не вказано')}</span>
          <span>📍 <b>Місце:</b> ${escapeHtml(ev.place || 'Не вказано')}</span>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <button type="button" class="${iAmGoing ? 'ok' : 'secondary'} sm" onclick="toggleAttendEvent(${idx})">
            ${iAmGoing ? '✓ Ви підтвердили участь' : '+ Я прийду'}
          </button>
          <span class="muted">Учасників: <b>${attendees.length}</b></span>
        </div>
      </div>
    `;
  };

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px">
      <h3 style="margin:0">Заходи на дату: ${escapeHtml(calSelectedDate)}</h3>
      ${isLeader() ? `<button type="button" class="sm" onclick="openEventModal(null, '${calSelectedDate}')">＋ На цю дату</button>` : ''}
    </div>
    ${selectedDayEvents.length
      ? selectedDayEvents.map(renderEvItem).join('')
      : '<p class="muted">На обрану дату запланованих заходів немає.</p>'}

    <hr style="border:0;border-top:1px solid var(--line);margin:16px 0">
    <h3 style="margin-bottom:10px">Усі заплановані заходи (${sorted.length})</h3>
    ${sorted.length ? sorted.map(renderEvItem).join('') : '<p class="muted">Список заходів порожній.</p>'}
  `;
}

function openEventModal(editIdx = null, presetDate = '') {
  if (!isLeader()) return;
  const isEdit = editIdx !== null && db.events[editIdx];
  const ev = isEdit ? db.events[editIdx] : {
    date: presetDate || calSelectedDate || new Date().toISOString().slice(0, 10),
    time: '16:00',
    place: '',
    title: ''
  };

  const box = document.getElementById('modal-box');
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <h3 style="margin:0">${isEdit ? 'Редагувати захід' : 'Новий захід у календарі'}</h3>
      <button type="button" class="secondary sm" onclick="closeModal()">✕</button>
    </div>
    <form onsubmit="saveEvent(event, ${isEdit ? editIdx : 'null'})">
      <div class="field">
        <label>Назва заходу *</label>
        <input id="ev-title" required value="${escapeHtml(ev.title)}" placeholder="Напр.: Засідання Молодіжної ради">
      </div>
      <div class="formgrid">
        <div class="field">
          <label>Дата *</label>
          <input id="ev-date" type="date" required value="${escapeHtml(ev.date)}">
        </div>
        <div class="field">
          <label>Час *</label>
          <input id="ev-time" type="time" required value="${escapeHtml(ev.time || '16:00')}">
        </div>
      </div>
      <div class="field">
        <label>Місце проведення *</label>
        <input id="ev-place" required value="${escapeHtml(ev.place)}" placeholder="Напр.: Молодіжний центр / Онлайн / Площа...">
      </div>
      <button type="submit">${isEdit ? 'Зберегти зміни' : 'Додати захід'}</button>
    </form>
  `;
  document.getElementById('modal-wrap').classList.remove('hidden');
}

function saveEvent(e, editIdx) {
  e.preventDefault();
  if (!isLeader()) return;

  const date = document.getElementById('ev-date').value;
  const time = document.getElementById('ev-time').value;
  const place = document.getElementById('ev-place').value.trim();
  const title = document.getElementById('ev-title').value.trim();

  if (editIdx !== null && db.events[editIdx]) {
    db.events[editIdx].date = date;
    db.events[editIdx].time = time;
    db.events[editIdx].place = place;
    db.events[editIdx].title = title;
  } else {
    db.events.push({
      id: Date.now(),
      date,
      time,
      place,
      title,
      attendees: []
    });
  }

  calSelectedDate = date;
  const [y, m] = date.split('-').map(Number);
  if (y && m) calViewDate = new Date(y, m - 1, 1);

  save();
  closeModal();
  render();
}

function deleteEvent(idx) {
  if (!isLeader() || !db.events[idx]) return;
  if (!confirm('Видалити цей захід з календаря?')) return;
  db.events.splice(idx, 1);
  save();
  render();
}

function toggleAttendEvent(idx) {
  const ev = db.events[idx];
  if (!ev) return;
  if (!Array.isArray(ev.attendees)) ev.attendees = [];
  const pos = ev.attendees.indexOf(currentUser.id);
  if (pos >= 0) {
    ev.attendees.splice(pos, 1);
  } else {
    ev.attendees.push(currentUser.id);
  }
  save();
  render();
}
