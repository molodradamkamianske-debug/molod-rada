function page_submit(v) {
    if (!db.members.length) {
      v.innerHTML = head('Подати KPI', 'Спочатку зареєструйте учасника в системі.');
      return;
    }
    v.innerHTML = head('Подати KPI', 'Додайте виконану роботу та підтвердження для перевірки.') +
      `<div class="notice">Бали нараховуються після перевірки керівництвом та автоматично враховуються у загальному рейтингу і Топ-10 за місяць.</div>
      <div class="card" style="max-width:740px">
        <form onsubmit="submitKpi(event)">
          <div class="formgrid">
            <div class="field">
              <label>Учасник</label>
              <select id="ku" ${!isLeader() ? 'disabled' : ''}>
                ${db.members.map(m => `<option value="${m.id}" ${m.id === currentUser.id ? 'selected' : ''}>${escapeHtml(m.name)} (${escapeHtml(m.cardNumber || '')})</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label>Підрозділ / Сектор</label>
              <select id="kd" onchange="cats()">
                ${units.map(u => `<option value="${u}" ${u === currentUser.unit ? 'selected' : ''}>${u}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="field"><label>Категорія завдання</label><select id="kc"></select></div>
          <div class="field"><label>Опис виконаної роботи</label><textarea id="desc" required placeholder="Опишіть виконану активність..."></textarea></div>
          <div class="field"><label>Доказ (посилання або опис матеріалу)</label><input id="proof" required placeholder="https://..."></div>
          <div class="field"><label>Фото-підтвердження (необов’язково)</label><input id="kpi-photo" type="file" accept="image/*"><small class="muted">Можна прикріпити фото з заходу або виконаної роботи. До 3 МБ.</small></div>
          <button type="submit">Надіслати заявку на перевірку</button>
        </form>
      </div>`;
    cats();
}

function page_requests(v) {
  const { pending } = getTotals();
    v.innerHTML = head('Заявки KPI', 'Перевірка та погодження заявок керівництвом.') +
      `<div class="tabs">
        <button class="active" onclick="reqFilter('all', this)">Усі (${db.requests.length})</button>
        <button onclick="reqFilter('pending', this)">Очікують (${pending})</button>
        <button onclick="reqFilter('approved', this)">Підтверджені</button>
        <button onclick="reqFilter('rejected', this)">Відхилені</button>
      </div>
      <div class="card" id="reqs">${requestCards(db.requests)}</div>`;
}

function readOptionalImage(inputId, callback) {
  const file = document.getElementById(inputId)?.files?.[0];
  if (!file) { callback(null); return; }
  if (!file.type.startsWith('image/')) { alert('Будь ласка, оберіть файл-зображення.'); return; }
  if (file.size > 3 * 1024 * 1024) { alert('Розмір фото не має перевищувати 3 МБ.'); return; }
  const reader = new FileReader();
  // Фото стискається, бо один запис у базі обмежений 1 МБ
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 900 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      callback(canvas.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = () => alert('Не вдалося обробити фото.');
    img.src = reader.result;
  };
  reader.onerror = () => alert('Не вдалося прочитати фото. Спробуйте ще раз.');
  reader.readAsDataURL(file);
}

function cats() {
  const d = document.getElementById('kd').value;
  const arr = [...db.catalog.general, ...(db.catalog.extra[d] || [])];
  document.getElementById('kc').innerHTML = arr.map(x =>
    `<option data-p="${x.points}">${escapeHtml(x.title)} — ${x.points} балів</option>`
  ).join('');
}

function submitKpi(e) {
  e.preventDefault();
  const o = document.getElementById('kc').selectedOptions[0];
  if (!o) return;
  const uid = isLeader() ? document.getElementById('ku').value : currentUser.id;
  readOptionalImage('kpi-photo', photo => {
    db.requests.unshift({
      id: Date.now(), uid,
      unit: document.getElementById('kd').value,
      cat: o.textContent,
      points: +o.dataset.p,
      desc: document.getElementById('desc').value.trim(),
      proof: document.getElementById('proof').value.trim(),
      photo,
      status: 'pending',
      date: new Date().toISOString().slice(0, 10)
    });
    save(); go('requests');
  });
}

function requestCards(a) {
  return a.length ? a.map(r => {
    const m = db.members.find(x => x.id === r.uid);
    return `
      <div class="request">
        <b>${escapeHtml(m ? m.name : 'Учасник')}</b> · ${escapeHtml(r.unit)}
        <span class="pill ${r.status}">${r.status === 'pending' ? 'Очікує' : r.status === 'approved' ? 'Підтверджено' : 'Відхилено'}</span>
        <p style="margin:6px 0"><b>${escapeHtml(r.cat)}</b> · ${r.points > 0 ? '+' + r.points : r.points} балів</p>
        <div class="muted">${escapeHtml(r.desc)}<br>Доказ: ${escapeHtml(r.proof)} · Дата: ${escapeHtml(r.date)}</div>
        ${r.photo ? `<div style="margin-top:10px"><a href="${r.photo}" target="_blank" rel="noopener"><img src="${r.photo}" alt="Фото-підтвердження" style="display:block;max-width:260px;max-height:190px;object-fit:contain;border-radius:10px;border:1px solid var(--line)"></a></div>` : ''}
        ${r.status === 'pending' && isLeader() ? `
          <div style="display:flex;gap:8px;margin-top:10px">
            <button type="button" class="ok sm" onclick="decide(${r.id}, 'approved')">Підтвердити</button>
            <button type="button" class="no sm" onclick="decide(${r.id}, 'rejected')">Відхилити</button>
          </div>
        ` : ''}
      </div>
    `;
  }).join('') : '<p class="muted">Заявок поки немає.</p>';
}

function reqFilter(s, btn) {
  if (btn && btn.parentElement) {
    btn.parentElement.querySelectorAll('button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }
  document.getElementById('reqs').innerHTML = requestCards(s === 'all' ? db.requests : db.requests.filter(r => r.status === s));
}

function decide(id, s) {
  if (!isLeader()) return;
  const r = db.requests.find(x => x.id === id);
  if (!r) return;
  if (s === 'rejected' && !prompt('Вкажіть причину відхилення:')) return;
  if (s === 'approved') {
    const m = db.members.find(x => x.id === r.uid);
    if (m) addPointsToMember(m, r.points, r.date);
  }
  r.status = s;
  save();
  render();
}
