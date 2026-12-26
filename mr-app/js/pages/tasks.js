function page_tasks(v) {
    v.innerHTML = head('Завдання', 'Доручення для керівників підрозділів та членів Молодіжної ради', isLeader() ? '<button onclick="openTaskModal()">＋ Створити завдання</button>' : '') +
      `<div class="notice">
        <b>Як працює делегування:</b> Голова МР та Заступники можуть спускати завдання керівникам підрозділів, на сектори або персонально учасникам. Керівники департаменту, пресцентру та секретаріату бачать доручення керівництва і спускають завдання на своїх учасників.
      </div>
      <div class="tabs" id="task-tabs">
        <button class="${taskFilter === 'all' ? 'active' : ''}" onclick="setTaskFilter('all')">Усі (${db.tasks.length})</button>
        <button class="${taskFilter === 'mine' ? 'active' : ''}" onclick="setTaskFilter('mine')">Мої завдання</button>
        <button class="${taskFilter === 'dept-heads' ? 'active' : ''}" onclick="setTaskFilter('dept-heads')">Для керівників підрозділів</button>
        <button class="${taskFilter === 'sector' ? 'active' : ''}" onclick="setTaskFilter('sector')">Секторні та персональні</button>
        <button class="${taskFilter === 'issued' ? 'active' : ''}" onclick="setTaskFilter('issued')">Видані мною</button>
      </div>
      <div class="card" id="tasks-box">${renderTasksList()}</div>`;
}

// --- ЗАВДАННЯ ---
function setTaskFilter(f) {
  taskFilter = f;
  render();
}

function isTaskRelevantToUser(t, member = currentUser) {
  if (!member) return false;
  if (t.creatorId === member.id) return true;
  if (t.targetType === 'all_dept_heads') {
    return isDeptHead(member) || isTopLeadership(member);
  }
  if (t.targetType === 'dept_head') {
    return member.id === t.targetId || isTopLeadership(member);
  }
  if (t.targetType === 'sector') {
    return t.targetUnit === member.unit || isLeader(member);
  }
  if (t.targetType === 'member') {
    return t.targetId === member.id || isLeader(member);
  }
  return true;
}

function getFilteredTasks() {
  return db.tasks.filter(t => {
    if (taskFilter === 'mine') {
      if (t.targetType === 'member') return t.targetId === currentUser.id;
      if (t.targetType === 'sector') return t.targetUnit === currentUser.unit;
      if (t.targetType === 'all_dept_heads') return isDeptHead(currentUser);
      if (t.targetType === 'dept_head') return t.targetId === currentUser.id;
      return false;
    }
    if (taskFilter === 'dept-heads') {
      return t.targetType === 'all_dept_heads' || t.targetType === 'dept_head';
    }
    if (taskFilter === 'sector') {
      return t.targetType === 'sector' || t.targetType === 'member';
    }
    if (taskFilter === 'issued') {
      return t.creatorId === currentUser.id;
    }
    return true;
  });
}

function renderTasksList() {
  const list = getFilteredTasks();
  if (!list.length) {
    return '<p class="muted">Завдань за обраним фільтром поки немає.</p>';
  }

  return list.map(t => {
    const idx = db.tasks.findIndex(x => x.id === t.id);
    const statusClass = t.status === 'Виконано' ? 'approved' : (t.status === 'У роботі' ? 'lead-pill' : 'pending');
    const canAct = isTaskRelevantToUser(t, currentUser) || isLeader(currentUser);

    return `
      <div class="request">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap">
          <div>
            <span class="pill lead-pill">${escapeHtml(t.targetLabel || 'Доручення')}</span>
            <b style="font-size:14px;margin-left:6px">${escapeHtml(t.title)}</b>
          </div>
          <span class="pill ${statusClass}">${escapeHtml(t.status)}</span>
        </div>
        ${t.desc ? `<p style="margin:7px 0 4px;color:var(--ink-2)">${escapeHtml(t.desc)}</p>` : ''}
        <div class="muted">
          Автор: <b>${escapeHtml(t.creatorName || 'Керівництво')}</b> (${escapeHtml(t.creatorRole || '')}) ·
          Дедлайн: <b>${escapeHtml(t.due || '—')}</b>
          ${t.kpiReward ? ` · Нагорода: <b>+${t.kpiReward} б. KPI</b>` : ''}
        </div>
        ${canEditTask(t) ? `
          <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
            <button type="button" class="secondary sm" onclick="editTaskModal(${t.id})">✎ Редагувати</button>
            <button type="button" class="no sm" onclick="deleteTask(${t.id})">Видалити</button>
          </div>
        ` : ''}
        ${canAct && t.status !== 'Виконано' ? `
          <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
            ${t.status === 'Нове' ? `<button type="button" class="secondary sm" onclick="setTaskStatus(${idx}, 'У роботі')">▶ Взяти в роботу</button>` : ''}
            <button type="button" class="ok sm" onclick="completeTaskWithKpi(${idx})">✓ Позначити виконаним</button>
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

function openTaskModal() {
  if (!isLeader()) return;
  const box = document.getElementById('modal-box');
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <h3 style="margin:0">Створити та делегувати завдання</h3>
      <button type="button" class="secondary sm" onclick="closeModal()">✕</button>
    </div>
    <form onsubmit="saveTask(event)">
      <div class="field">
        <label>Кому спускається завдання *</label>
        <select id="tsk-target-type" onchange="onTaskTargetTypeChange()">
          ${isTopLeadership() ? `
            <option value="all_dept_heads">Усім керівникам підрозділів (орг. департамент, пресцентр, секретаріат)</option>
            <option value="dept_head">Конкретному керівнику підрозділу</option>
          ` : ''}
          <option value="sector">На цілий сектор / підрозділ</option>
          <option value="member">Персонально учаснику МР</option>
        </select>
      </div>

      <div id="tsk-extra-target"></div>

      <div class="field">
        <label>Назва завдання *</label>
        <input id="tsk-title" required placeholder="Напр.: Підготувати звіт за місяць та афішу заходу">
      </div>
      <div class="field">
        <label>Детальний опис / критерії виконання</label>
        <textarea id="tsk-desc" placeholder="Вкажіть деталі, формат звіту або очікуваний результат..."></textarea>
      </div>
      <div class="formgrid">
        <div class="field">
          <label>Дедлайн *</label>
          <input id="tsk-due" type="date" value="${new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)}" required>
        </div>
        <div class="field">
          <label>Бонус KPI за виконання (балів, 0 — без автонарахування)</label>
          <input id="tsk-reward" type="number" min="0" max="200" value="10">
        </div>
      </div>
      <button type="submit">Спустити завдання</button>
    </form>
  `;
  document.getElementById('modal-wrap').classList.remove('hidden');
  onTaskTargetTypeChange();
}

function onTaskTargetTypeChange() {
  const typeEl = document.getElementById('tsk-target-type');
  const wrap = document.getElementById('tsk-extra-target');
  if (!typeEl || !wrap) return;
  const type = typeEl.value;
  const deptHeads = db.members.filter(m => isDeptHead(m));
  const allowedUnits = isTopLeadership() ? units : [currentUser.unit];

  if (type === 'all_dept_heads') {
    wrap.innerHTML = `<div class="notice" style="margin:8px 0">Завдання отримають керівники орг. департаменту, пресцентру та секретаріату.</div>`;
  } else if (type === 'dept_head') {
    wrap.innerHTML = `
      <div class="field">
        <label>Оберіть керівника підрозділу</label>
        <select id="tsk-dept-head-id">
          ${deptHeads.length
            ? deptHeads.map(h => `<option value="${h.id}">${escapeHtml(h.name)} — ${escapeHtml(h.position)}</option>`).join('')
            : '<option value="">Керівників підрозділів ще не зареєстровано</option>'}
        </select>
      </div>`;
  } else if (type === 'sector') {
    wrap.innerHTML = `
      <div class="field">
        <label>Оберіть сектор</label>
        <select id="tsk-sector">
          ${allowedUnits.map(u => `<option value="${u}">${u}</option>`).join('')}
        </select>
      </div>`;
  } else if (type === 'member') {
    const candidateMembers = isTopLeadership()
      ? db.members
      : db.members.filter(m => m.unit === currentUser.unit);
    wrap.innerHTML = `
      <div class="field">
        <label>Оберіть учасника</label>
        <select id="tsk-member-id">
          ${candidateMembers.length
            ? candidateMembers.map(m => `<option value="${m.id}">${escapeHtml(m.name)} (${escapeHtml(m.unit)})</option>`).join('')
            : '<option value="">Немає доступних учасників</option>'}
        </select>
      </div>`;
  }
}

function saveTask(e) {
  e.preventDefault();
  if (!isLeader()) return;

  const targetType = document.getElementById('tsk-target-type').value;
  let targetLabel = '';
  let targetUnit = '';
  let targetId = null;

  if (targetType === 'all_dept_heads') {
    targetLabel = 'Керівникам підрозділів';
  } else if (targetType === 'dept_head') {
    const hid = document.getElementById('tsk-dept-head-id').value;
    const headObj = db.members.find(m => m.id === hid);
    targetId = hid || null;
    targetLabel = headObj ? `Керівнику: ${headObj.name} (${headObj.position})` : 'Керівнику підрозділу';
  } else if (targetType === 'sector') {
    targetUnit = document.getElementById('tsk-sector').value;
    targetLabel = `Сектор: ${targetUnit}`;
  } else if (targetType === 'member') {
    const mid = document.getElementById('tsk-member-id').value;
    const memObj = db.members.find(m => m.id === mid);
    targetId = mid || null;
    targetUnit = memObj ? memObj.unit : '';
    targetLabel = memObj ? `Учаснику: ${memObj.name}` : 'Учаснику МР';
  }

  db.tasks.unshift({
    id: Date.now(),
    title: document.getElementById('tsk-title').value.trim(),
    desc: document.getElementById('tsk-desc').value.trim(),
    due: document.getElementById('tsk-due').value,
    kpiReward: Math.max(0, +document.getElementById('tsk-reward').value || 0),
    targetType,
    targetLabel,
    targetUnit,
    targetId,
    creatorId: currentUser.id,
    creatorName: currentUser.name,
    creatorRole: currentUser.position,
    status: 'Нове'
  });

  save();
  closeModal();
  render();
}

function setTaskStatus(i, newStatus) {
  if (!db.tasks[i]) return;
  db.tasks[i].status = newStatus;
  save();
  render();
}

function completeTaskWithKpi(i) {
  const t = db.tasks[i];
  if (!t || t.status === 'Виконано') return;
  t.status = 'Виконано';

  // Звичайний учасник не нараховує бали сам: створюється заявка на перевірку
  if (!isLeader()) {
    if (t.kpiReward > 0) {
      db.requests.unshift({
        id: Date.now(), uid: currentUser.id, unit: currentUser.unit,
        cat: `Виконане завдання: ${t.title}`, points: t.kpiReward,
        desc: t.desc || t.title, proof: 'Позначено виконаним у завданнях',
        photo: null, status: 'pending', date: new Date().toISOString().slice(0, 10)
      });
    }
  } else if (t.kpiReward > 0) {
    const recipient = (t.targetType === 'member' || t.targetType === 'dept_head') && t.targetId
      ? db.members.find(m => m.id === t.targetId)
      : db.members.find(m => m.id === currentUser.id);
    if (recipient) {
      addPointsToMember(recipient, t.kpiReward, new Date().toISOString().slice(0, 10));
    }
  }

  save();
  render();
}

// Редагувати й видаляти можуть Голова МР, Заступник та керівник, який створив завдання
function canEditTask(t) {
  return isTopLeadership() || (isLeader() && t.creatorId === currentUser.id);
}

function editTaskModal(id) {
  const t = db.tasks.find(x => x.id === id);
  if (!t || !canEditTask(t)) return;
  document.getElementById('modal-box').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <h3 style="margin:0">Редагувати завдання</h3>
      <button type="button" class="secondary sm" onclick="closeModal()">✕</button>
    </div>
    <div class="notice">${escapeHtml(t.targetLabel)}</div>
    <form onsubmit="saveTaskEdit(event, ${t.id})">
      <div class="field"><label>Назва завдання *</label><input id="te-title" required value="${escapeHtml(t.title)}"></div>
      <div class="field"><label>Опис</label><textarea id="te-desc">${escapeHtml(t.desc)}</textarea></div>
      <div class="formgrid">
        <div class="field"><label>Дедлайн *</label><input id="te-due" type="date" required value="${escapeHtml(t.due)}"></div>
        <div class="field"><label>Бонус KPI</label><input id="te-reward" type="number" min="0" max="200" step="1" value="${Number(t.kpiReward) || 0}"></div>
      </div>
      <div class="field"><label>Статус</label><select id="te-status">
        ${['Нове', 'У роботі', 'Виконано'].map(x => `<option ${x === t.status ? 'selected' : ''}>${x}</option>`).join('')}
      </select></div>
      <button type="submit">Зберегти зміни</button>
    </form>`;
  document.getElementById('modal-wrap').classList.remove('hidden');
}

function saveTaskEdit(e, id) {
  e.preventDefault();
  const t = db.tasks.find(x => x.id === id);
  if (!t || !canEditTask(t)) return;
  t.title = document.getElementById('te-title').value.trim();
  t.desc = document.getElementById('te-desc').value.trim();
  t.due = document.getElementById('te-due').value;
  t.kpiReward = Math.max(0, +document.getElementById('te-reward').value || 0);
  t.status = document.getElementById('te-status').value;
  save();
  closeModal();
  render();
}

function deleteTask(id) {
  const t = db.tasks.find(x => x.id === id);
  if (!t || !canEditTask(t)) return;
  if (!confirm(`Видалити завдання «${t.title}»?`)) return;
  db.tasks = db.tasks.filter(x => x.id !== id);
  save();
  render();
}
