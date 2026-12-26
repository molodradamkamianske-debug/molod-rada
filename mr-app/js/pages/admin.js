function page_admin_kpi(v) {
  if (!isLeader()) return;
  const { curMonth } = getTotals();
    v.innerHTML = head('Панель балів та каталогу KPI', 'Додавання нових завдань, редагування вартості балів та ручне коригування балансу.') +
      `<div class="grid two">
        <div class="card">
          <h3>＋ Додати нове KPI-завдання</h3>
          <form onsubmit="addCatalogTask(event)">
            <div class="field">
              <label>Розділ / Сектор</label>
              <select id="new-cat-unit">
                <option value="general">Загальні для всіх секторів</option>
                ${units.map(u => `<option value="${u}">${u}</option>`).join('')}
              </select>
            </div>
            <div class="formgrid">
              <div class="field">
                <label>Назва завдання</label>
                <input id="new-cat-title" required placeholder="Напр.: Проведення дебатів">
              </div>
              <div class="field">
                <label>Кількість балів</label>
                <input id="new-cat-pts" type="number" min="1" max="500" required value="15">
              </div>
            </div>
            <button type="submit">Додати в каталог</button>
          </form>
        </div>

        <div class="card">
          <h3>⚡ Ручне нарахування / списання балів</h3>
          <form onsubmit="manualPoints(event)">
            <div class="field">
              <label>Учасник</label>
              <select id="adj-uid">
                ${db.members.map(m => `<option value="${m.id}">${escapeHtml(m.name)} (Зараз: ${m.points} б. / міс.: ${getMemberMonthPoints(m, curMonth)} б.)</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label>Дія</label>
              <select id="adj-sign">
                <option value="1">➕ Нарахувати бали</option>
                <option value="-1">➖ Зняти бали</option>
              </select>
            </div>
            <div class="formgrid">
              <div class="field">
                <label>Кількість балів</label>
                <input id="adj-pts" type="number" min="1" step="1" required value="10">
              </div>
              <div class="field">
                <label>Дата</label>
                <input id="adj-date" type="date" value="${new Date().toISOString().slice(0, 10)}" required>
              </div>
            </div>
            <div class="field">
              <label>Підстава / Коментар</label>
              <input id="adj-reason" required placeholder="Рішення керівництва / преміювання">
            </div>
            <div class="field">
              <label>Фото-підтвердження (необов’язково)</label>
              <input id="adj-photo" type="file" accept="image/*">
              <small class="muted">Додайте фото або скан підтвердження. До 3 МБ.</small>
            </div>
            <button type="submit" class="ok">Застосувати бали</button>
          </form>
        </div>
      </div>

      <div class="card">
        <h3>📋 Редагування чинного каталогу завдань та балів</h3>
        <div class="field" style="max-width:320px">
          <label>Оберіть розділ каталогу</label>
          <select id="cat-filter" onchange="renderCatalogTable()">
            <option value="general">Загальні завдання (для всіх)</option>
            ${units.map(u => `<option value="${u}">${u}</option>`).join('')}
          </select>
        </div>
        <div id="catalog-table-wrap"></div>
      </div>`;
    renderCatalogTable();
}

function renderCatalogTable() {
  const filter = document.getElementById('cat-filter').value;
  const list = filter === 'general' ? db.catalog.general : (db.catalog.extra[filter] || []);

  const rows = list.map(item => [
    `<input id="edit-t-${item.id}" value="${escapeHtml(item.title)}" style="padding:6px 8px;border:1px solid #d6dfec;border-radius:7px;width:100%;min-width:220px">`,
    `<input id="edit-p-${item.id}" type="number" value="${item.points}" style="padding:6px 8px;border:1px solid #d6dfec;border-radius:7px;width:82px">`,
    `<div style="display:flex;gap:6px">
      <button type="button" class="ok sm" onclick="updateCatalogItem('${filter}', '${item.id}')">Зберегти</button>
      <button type="button" class="no sm" onclick="deleteCatalogItem('${filter}', '${item.id}')">Видалити</button>
    </div>`
  ]);

  document.getElementById('catalog-table-wrap').innerHTML = list.length
    ? table(['Назва KPI-завдання', 'Бали', 'Дії'], rows)
    : '<p class="muted">У цьому розділі поки немає завдань.</p>';
}

function addCatalogTask(e) {
  e.preventDefault();
  if (!isLeader()) return;
  const section = document.getElementById('new-cat-unit').value;
  const title = document.getElementById('new-cat-title').value.trim();
  const points = +document.getElementById('new-cat-pts').value;
  if (!title || !points) return;

  const newItem = { id: 'c_' + Date.now(), title, points };
  if (section === 'general') {
    db.catalog.general.push(newItem);
  } else {
    if (!db.catalog.extra[section]) db.catalog.extra[section] = [];
    db.catalog.extra[section].push(newItem);
  }

  save();
  document.getElementById('new-cat-title').value = '';
  document.getElementById('cat-filter').value = section;
  renderCatalogTable();
  alert(`Завдання «${title}» (${points} балів) додано до каталогу.`);
}

function updateCatalogItem(section, id) {
  if (!isLeader()) return;
  const list = section === 'general' ? db.catalog.general : db.catalog.extra[section];
  const item = list && list.find(x => x.id === id);
  if (!item) return;

  const newTitle = document.getElementById('edit-t-' + id).value.trim();
  const newPts = +document.getElementById('edit-p-' + id).value;
  if (newTitle && newPts > 0) {
    item.title = newTitle;
    item.points = newPts;
    save();
    alert('Зміни у каталозі балів збережено.');
  }
}

function deleteCatalogItem(section, id) {
  if (!isLeader()) return;
  if (!confirm('Видалити завдання з каталогу?')) return;
  if (section === 'general') {
    db.catalog.general = db.catalog.general.filter(x => x.id !== id);
  } else {
    db.catalog.extra[section] = (db.catalog.extra[section] || []).filter(x => x.id !== id);
  }
  save();
  renderCatalogTable();
}

function manualPoints(e) {
  e.preventDefault();
  if (!isLeader()) return;
  const uid = document.getElementById('adj-uid').value;
  const pts = Math.abs(+document.getElementById('adj-pts').value) * +document.getElementById('adj-sign').value;
  const dateStr = document.getElementById('adj-date').value || new Date().toISOString().slice(0, 10);
  const reason = document.getElementById('adj-reason').value.trim();

  const m = db.members.find(x => x.id === uid);
  if (!m || !pts) return;
  readOptionalImage('adj-photo', photo => {
    addPointsToMember(m, pts, dateStr);
    db.requests.unshift({
      id: Date.now(), uid: m.id, unit: m.unit,
      cat: `Коригування керівництвом (${currentUser.position})`,
      points: pts, desc: reason, proof: 'Рішення керівництва МР',
      photo, status: 'approved', date: dateStr
    });
    save(); render();
    alert(`Баланс учасника ${m.name} змінено на ${pts > 0 ? '+' + pts : pts} балів.`);
  });
}
