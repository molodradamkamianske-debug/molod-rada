function page_home(v) {
  const { total, pending, curMonth, monthTotal } = getTotals();
    v.innerHTML = head('Головна панель', 'Внутрішня робота молодіжної роботи.', '<button onclick="go(\'submit\')">＋ Подати KPI</button>') +
      `<div class="grid stats">
        ${stat('Учасників у базі', db.members.length)}
        ${stat('Балів за місяць', monthTotal)}
        ${stat('Загальна сума балів', total)}
        ${stat('Очікують перевірки', pending)}
      </div>
      <div class="grid two">
        <div>
          <div class="card">
            <h3>🏆 Топ-10 учасників за поточний місяць (${curMonth})</h3>
            ${renderTop10List(curMonth)}
          </div>
          <div class="card">
            <h3>Активність підрозділів (загальна)</h3>
            ${units.map(u => {
              const n = db.members.filter(m => m.unit === u).reduce((a, m) => a + Number(m.points || 0), 0);
              return `<div class="barrow"><div><span>${u}</span><b>${n}</b></div><div class="bar"><span style="width:${Math.max(2, n / Math.max(total, 1) * 100)}%"></span></div></div>`;
            }).join('')}
          </div>
        </div>
        <div>
          <div class="card">
            <h3>Швидкі дії</h3>
            <p><button class="secondary" style="width:100%;text-align:left" onclick="go('profile')">◉ Моя сторінка та посвідчення</button></p>
            <p><button class="secondary" style="width:100%;text-align:left" onclick="go('tasks')">☑ Завдання та доручення (${db.tasks.length})</button></p>
            <p><button class="secondary" style="width:100%;text-align:left" onclick="go('calendar')">📅 Календар заходів (${db.events.length})</button></p>
            <p><button class="secondary" style="width:100%;text-align:left" onclick="go('correspondence')">✉ Вихідна кореспонденція (${db.correspondence.length})</button></p>
            ${isLeader() ? `<p><button style="width:100%" onclick="go('admin-kpi')">⚙ Панель балів та каталогу</button></p>` : ''}
            <div class="notice" style="margin-top:12px;margin-bottom:0">Плани підрозділів подаються до 15 числа кожного місяця.</div>
          </div>
        </div>
      </div>`;
}
