function page_correspondence(v) {
    v.innerHTML = head(
      'Вихідна кореспонденція',
      'Реєстрація, формування та облік офіційних вихідних листів, запитів і звернень Молодіжної ради.',
      canManageCorrespondence() ? '<button onclick="openCorrModal()">＋ Створити вихідний лист</button>' : ''
    ) +
    `<div class="grid stats" style="grid-template-columns:repeat(3,1fr)">
      ${stat('Всього вихідних', db.correspondence.length)}
      ${stat('Надіслано', db.correspondence.filter(c => c.status === 'Надіслано').length)}
      ${stat('Чернетки / На підписі', db.correspondence.filter(c => c.status !== 'Надіслано').length)}
    </div>
    <div class="tabs">
      <button class="${corrFilter === 'all' ? 'active' : ''}" onclick="setCorrFilter('all')">Усі (${db.correspondence.length})</button>
      <button class="${corrFilter === 'Надіслано' ? 'active' : ''}" onclick="setCorrFilter('Надіслано')">Надіслано</button>
      <button class="${corrFilter === 'На підписі' ? 'active' : ''}" onclick="setCorrFilter('На підписі')">На підписі</button>
      <button class="${corrFilter === 'Чернетка' ? 'active' : ''}" onclick="setCorrFilter('Чернетка')">Чернетки</button>
    </div>
    <div class="card" id="corr-list-box">${renderCorrespondenceList()}</div>`;
}

// --- ВИХІДНА КОРЕСПОНДЕНЦІЯ ---
function setCorrFilter(f) {
  corrFilter = f;
  render();
}

function renderCorrespondenceList() {
  const items = corrFilter === 'all'
    ? db.correspondence
    : db.correspondence.filter(c => c.status === corrFilter);

  if (!items.length) {
    return '<p class="muted">Документів вихідної кореспонденції ще немає.</p>';
  }

  return items.map(doc => {
    const idx = db.correspondence.findIndex(x => x.id === doc.id);
    const pillClass = doc.status === 'Надіслано' ? 'approved' : (doc.status === 'На підписі' ? 'pending' : 'lead-pill');
    return `
      <div class="request">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <div>
            <code><b>${escapeHtml(doc.outNumber)}</b></code>
            <span class="muted">від ${escapeHtml(doc.date)}</span>
            <b style="font-size:14px;margin-left:8px">${escapeHtml(doc.subject)}</b>
          </div>
          <span class="pill ${pillClass}">${escapeHtml(doc.status)}</span>
        </div>
        <div class="muted" style="margin-top:5px">
          Адресат: <b>${escapeHtml(doc.recipient)}</b> · Підготував: ${escapeHtml(doc.authorName)} (${escapeHtml(doc.authorRole)})
        </div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
          <button type="button" class="secondary sm" onclick="viewCorrModal(${idx})">📄 Переглянути лист</button>
          ${canManageCorrespondence() ? `
            <button type="button" class="secondary sm" onclick="openCorrModal(${idx})">✎ Редагувати</button>
            ${doc.status !== 'Надіслано' ? `<button type="button" class="ok sm" onclick="markCorrSent(${idx})">✈ Позначити надісланим</button>` : ''}
            <button type="button" class="no sm" onclick="deleteCorr(${idx})">✕</button>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function openCorrModal(editIdx = null) {
  if (!canManageCorrespondence()) return;
  const isEdit = editIdx !== null && db.correspondence[editIdx];
  const doc = isEdit ? db.correspondence[editIdx] : {
    outNumber: generateOutNumber(),
    date: new Date().toISOString().slice(0, 10),
    recipient: '',
    subject: '',
    status: 'На підписі',
    body: ''
  };

  const box = document.getElementById('modal-box');
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <h3 style="margin:0">${isEdit ? 'Редагувати вихідний лист' : 'Новий документ вихідної кореспонденції'}</h3>
      <button type="button" class="secondary sm" onclick="closeModal()">✕</button>
    </div>
    <form onsubmit="saveCorr(event, ${isEdit ? editIdx : 'null'})">
      <div class="formgrid">
        <div class="field">
          <label>Вихідний реєстраційний № *</label>
          <input id="corr-num" required value="${escapeHtml(doc.outNumber)}">
        </div>
        <div class="field">
          <label>Дата оформлення *</label>
          <input id="corr-date" type="date" required value="${escapeHtml(doc.date)}">
        </div>
      </div>
      <div class="formgrid">
        <div class="field">
          <label>Адресат (орган, установа, партнер) *</label>
          <input id="corr-rec" required value="${escapeHtml(doc.recipient)}" placeholder="Напр.: Управління молоді та спорту">
        </div>
        <div class="field">
          <label>Статус документа</label>
          <select id="corr-status">
            <option value="Чернетка" ${doc.status === 'Чернетка' ? 'selected' : ''}>Чернетка</option>
            <option value="На підписі" ${doc.status === 'На підписі' ? 'selected' : ''}>На підписі</option>
            <option value="Надіслано" ${doc.status === 'Надіслано' ? 'selected' : ''}>Надіслано</option>
          </select>
        </div>
      </div>
      <div class="field">
        <label>Тема / Зміст звернення *</label>
        <input id="corr-subj" required value="${escapeHtml(doc.subject)}" placeholder="Напр.: Щодо співпраці у проведенні молодіжного форуму">
      </div>
      <div class="field">
        <label>Текст листа / примітки</label>
        <textarea id="corr-body" placeholder="Текст офіційного звернення або короткий зміст документа...">${escapeHtml(doc.body || '')}</textarea>
      </div>
      <button type="submit">${isEdit ? 'Зберегти документ' : 'Зареєструвати вихідний лист'}</button>
    </form>
  `;
  document.getElementById('modal-wrap').classList.remove('hidden');
}

function saveCorr(e, editIdx) {
  e.preventDefault();
  if (!canManageCorrespondence()) return;

  const outNumber = document.getElementById('corr-num').value.trim();
  const date = document.getElementById('corr-date').value;
  const recipient = document.getElementById('corr-rec').value.trim();
  const status = document.getElementById('corr-status').value;
  const subject = document.getElementById('corr-subj').value.trim();
  const body = document.getElementById('corr-body').value.trim();

  if (editIdx !== null && db.correspondence[editIdx]) {
    const d = db.correspondence[editIdx];
    d.outNumber = outNumber;
    d.date = date;
    d.recipient = recipient;
    d.status = status;
    d.subject = subject;
    d.body = body;
  } else {
    db.correspondence.unshift({
      id: Date.now(),
      outNumber,
      date,
      recipient,
      subject,
      status,
      body,
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorRole: currentUser.position
    });
  }

  save();
  closeModal();
  render();
}

function markCorrSent(idx) {
  if (!canManageCorrespondence() || !db.correspondence[idx]) return;
  db.correspondence[idx].status = 'Надіслано';
  save();
  render();
}

function deleteCorr(idx) {
  if (!canManageCorrespondence() || !db.correspondence[idx]) return;
  if (!confirm('Видалити цей запис вихідної кореспонденції?')) return;
  db.correspondence.splice(idx, 1);
  save();
  render();
}

function viewCorrModal(idx) {
  const doc = db.correspondence[idx];
  if (!doc) return;
  const box = document.getElementById('modal-box');
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
      <div>
        <div class="eyebrow">Вихідний документ МР</div>
        <h3 style="margin:2px 0 0">${escapeHtml(doc.outNumber)} від ${escapeHtml(doc.date)}</h3>
      </div>
      <button type="button" class="secondary sm" onclick="closeModal()">✕ Закрити</button>
    </div>
    <p><b>Адресат:</b> ${escapeHtml(doc.recipient)}</p>
    <p><b>Тема:</b> ${escapeHtml(doc.subject)}</p>
    <p><b>Статус:</b> <span class="pill">${escapeHtml(doc.status)}</span> · <b>Виконавець:</b> ${escapeHtml(doc.authorName)} (${escapeHtml(doc.authorRole)})</p>
    <div class="doc-preview">${escapeHtml(doc.body || 'Текст листа не додано.')}</div>
  `;
  document.getElementById('modal-wrap').classList.remove('hidden');
}
