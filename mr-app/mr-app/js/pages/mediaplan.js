// Контент-план медіа: бачать усі, редагують керівництво та керівники підрозділів
const MONTHS = ['Січень','Лютий','Березень','Квітень','Травень','Червень','Липень','Серпень','Вересень','Жовтень','Листопад','Грудень'];
let planMonth = getCurrentMonthStr();

const planItems = () => db.mediaplan
  .filter(x => x.date.startsWith(planMonth))
  .sort((a, b) => a.date.localeCompare(b.date));

const planDate = s => s.split('-').reverse().join('.');

function page_mediaplan(v) {
  const canEdit = isLeader();
  const list = planItems();
  const [y, m] = planMonth.split('-');
  const headers = ['№', 'Дата', 'Назва рубрики', 'Відповідальний'];
  if (canEdit) headers.push('<span class="no-print">Дії</span>');

  const rows = list.map((x, i) => {
    const row = [i + 1, planDate(x.date), `<b>${escapeHtml(x.rubric)}</b>`, escapeHtml(x.person)];
    if (canEdit) row.push(`<div class="no-print" style="display:flex;gap:6px">
      <button type="button" class="secondary sm" onclick="planModal(${x.id})">✎</button>
      <button type="button" class="no sm" onclick="deletePlanItem(${x.id})">✕</button></div>`);
    return row;
  });

  v.innerHTML = head('Контент-план медіа', `Молодіжна рада · ${MONTHS[m - 1]} ${y} року`,
    canEdit ? '<button class="no-print" onclick="planModal()">＋ Додати рубрику</button>' : '') + `
    <div class="card no-print" style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:14px">
      <div class="field" style="margin:0"><label>Місяць</label>
        <input type="month" value="${planMonth}" onchange="if (this.value) { planMonth = this.value; this.blur(); render(); }">
      </div>
      <button type="button" class="secondary" onclick="exportPlan()">Експорт Excel</button>
      <button type="button" class="secondary" onclick="printPlan()">⎙ Друкувати</button>
    </div>
    <p class="muted">Рубрик у плані: <b>${list.length}</b> · Відповідальних: <b>${new Set(list.map(x => x.person)).size}</b></p>
    ${list.length ? table(headers, rows) : '<div class="card">На цей місяць рубрики ще не додані.</div>'}`;
}

function planModal(id) {
  if (!isLeader()) return;
  const x = db.mediaplan.find(i => i.id === id) || { date: `${planMonth}-01`, rubric: '', person: '' };
  document.getElementById('modal-box').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <h3 style="margin:0">${id ? 'Редагувати рубрику' : 'Додати рубрику'}</h3>
      <button type="button" class="secondary sm" onclick="closeModal()">✕</button>
    </div>
    <form onsubmit="savePlanItem(event, ${id || 0})">
      <div class="field"><label>Дата публікації *</label><input id="mp-date" type="date" required value="${escapeHtml(x.date)}"></div>
      <div class="field"><label>Назва рубрики *</label><input id="mp-rubric" required value="${escapeHtml(x.rubric)}" placeholder="Наприклад: Молодіжний дайджест"></div>
      <div class="field"><label>Відповідальний *</label><input id="mp-person" list="mp-people" required value="${escapeHtml(x.person)}" placeholder="Прізвище та ім'я">
        <datalist id="mp-people">${db.members.map(m => `<option value="${escapeHtml(m.name)}">`).join('')}</datalist>
      </div>
      <button type="submit">Зберегти</button>
    </form>`;
  document.getElementById('modal-wrap').classList.remove('hidden');
}

function savePlanItem(e, id) {
  e.preventDefault();
  if (!isLeader()) return;
  const item = {
    id: id || Date.now(),
    date: document.getElementById('mp-date').value,
    rubric: document.getElementById('mp-rubric').value.trim(),
    person: document.getElementById('mp-person').value.trim()
  };
  const i = db.mediaplan.findIndex(x => x.id === item.id);
  if (i >= 0) db.mediaplan[i] = item; else db.mediaplan.push(item);
  planMonth = item.date.slice(0, 7);
  save();
  closeModal();
  render();
}

function deletePlanItem(id) {
  if (!isLeader() || !confirm('Видалити рубрику з плану?')) return;
  db.mediaplan = db.mediaplan.filter(x => x.id !== id);
  save();
  render();
}

function exportPlan() {
  const rows = [['№', 'Дата', 'Назва рубрики', 'Відповідальний'],
    ...planItems().map((x, i) => [i + 1, planDate(x.date), x.rubric, x.person])];
  // Апостроф не дає Excel сприйняти текст як формулу
  const cell = v => '"' + String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"';
  const csv = '\uFEFF' + rows.map(r => r.map(cell).join(';')).join('\r\n');
  const a = document.createElement('a');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  a.href = url;
  a.download = `Контент-план_${planMonth}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function printPlan() {
  document.body.classList.add('print-plan');
  window.print();
  document.body.classList.remove('print-plan');
}
