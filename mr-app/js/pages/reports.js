function page_ranking(v) {
  const { curMonth } = getTotals();
    v.innerHTML = head('Рейтинги', 'Рейтинг Топ-10 за місяць, загальний рейтинг учасників та рейтинг підрозділів.') +
      `<div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">
          <h3 style="margin:0">🏆 Топ-10 учасників за місяць</h3>
          <input type="month" id="rank-month" value="${curMonth}" onchange="updateMonthRank()" style="padding:7px 10px;border:1px solid #d6dfec;border-radius:9px;background:#fff;font-size:12px">
        </div>
        <div id="month-top10-box">${renderTop10List(curMonth)}</div>
      </div>
      <div class="tabs">
        <button class="active" onclick="rank('people', this)">Загальний рейтинг учасників</button>
        <button onclick="rank('units', this)">Рейтинг підрозділів</button>
      </div>
      <div class="card" id="rankbox">${peopleRank()}</div>`;
}

function page_reports(v) {
  const { total, curMonth, monthTotal } = getTotals();
    v.innerHTML = head('Місячні звіти', 'Аналітика та експорт результатів.', '<button onclick="csv()">↓ Експорт CSV</button>') +
      `<div class="grid stats">
        ${stat('Учасники', db.members.length)}
        ${stat('Підтверджені заявки', db.requests.filter(r => r.status === 'approved').length)}
        ${stat('Балів за місяць', monthTotal)}
        ${stat('Загальна сума балів', total)}
      </div>
      <div class="card">
        <h3>Бали за підрозділами (всього / за поточний місяць)</h3>
        ${units.map(u => {
          const allP = db.members.filter(m => m.unit === u).reduce((a, m) => a + Number(m.points || 0), 0);
          const mP = db.members.filter(m => m.unit === u).reduce((a, m) => a + getMemberMonthPoints(m, curMonth), 0);
          return `<p style="display:flex;justify-content:space-between;border-bottom:1px solid #edf1f7;padding:8px 0;margin:0">
            <span>${u}</span>
            <span><b>${allP} б.</b> <span class="muted">(${mP} б. за ${curMonth})</span></span>
          </p>`;
        }).join('')}
      </div>`;
}

function updateMonthRank() {
  const ym = document.getElementById('rank-month').value || getCurrentMonthStr();
  document.getElementById('month-top10-box').innerHTML = renderTop10List(ym);
}

function peopleRank() {
  const curMonth = getCurrentMonthStr();
  return db.members.length
    ? table(
        ['Місце', 'Посвідчення', 'Учасник', 'Підрозділ', 'Посада', 'За місяць', 'Всього'],
        [...db.members]
          .sort((a, b) => Number(b.points || 0) - Number(a.points || 0))
          .map((m, i) => [
            i + 1,
            `<code>${escapeHtml(m.cardNumber || '—')}</code>`,
            `<b>${escapeHtml(m.name)}</b>`,
            escapeHtml(m.unit),
            escapeHtml(m.position),
            `${getMemberMonthPoints(m, curMonth)} б.`,
            `<b>${m.points} б.</b>`
          ])
      )
    : '<p class="muted">Немає даних для рейтингу.</p>';
}

function rank(mode, btn) {
  if (btn && btn.parentElement) {
    btn.parentElement.querySelectorAll('button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }
  const curMonth = getCurrentMonthStr();
  document.getElementById('rankbox').innerHTML = mode === 'people'
    ? peopleRank()
    : table(
        ['Підрозділ', 'Учасників', 'Балів за місяць', 'Загальна сума', 'Середній бал'],
        units.map(u => {
          const a = db.members.filter(m => m.unit === u);
          const s = a.reduce((n, m) => n + Number(m.points || 0), 0);
          const ms = a.reduce((n, m) => n + getMemberMonthPoints(m, curMonth), 0);
          return [u, a.length, ms, s, a.length ? Math.round(s / a.length) : 0];
        })
      );
}

function csv() {
  const curMonth = getCurrentMonthStr();
  const rows = [
    ['Посвідчення', 'Учасник', 'Підрозділ', 'Посада', `Бали за ${curMonth}`, 'Загальні бали'],
    ...db.members.map(m => [m.cardNumber || '', m.name, m.unit, m.position, getMemberMonthPoints(m, curMonth), m.points])
  ];
  const s = '\ufeff' + rows.map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([s], { type: 'text/csv;charset=utf-8' }));
  a.download = `vnutrishnya-robota-mr-${curMonth}.csv`;
  a.click();
}
