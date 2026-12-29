function page_profile(v) {
  const { pending, curMonth } = getTotals();
    const m = db.members.find(x => x.id === currentUser.id) || currentUser;
    if (!m.cardNumber) {
      m.cardNumber = generateCardNumber();
      save();
    }
    const myReqs = db.requests.filter(r => r.uid === m.id);
    const myMonthPts = getMemberMonthPoints(m, curMonth);

    v.innerHTML = head('Моя сторінка', 'Особисте посвідчення, фото та контактні дані', '<button onclick="go(\'submit\')">＋ Подати KPI</button>') +
      `<div class="priv-badge">🔒 Контакти та фото бачите лише ви й керівництво МР</div>
      <div class="grid two">
        <div class="card">
          <div class="id-card">
            <div class="id-card-top">
              <div style="display:flex;align-items:center;gap:10px">
                <div class="council-logo-box sm"><img src="assets/logo.svg" alt="МР"></div>
                <div>
                  <div style="font-size:11px;opacity:.85;text-transform:uppercase;letter-spacing:.7px">Посвідчення члена МР</div>
                  <div style="font-weight:800;font-size:14px">Молодіжна рада міста</div>
                </div>
              </div>
              <div class="id-num">№ ${escapeHtml(m.cardNumber)}</div>
            </div>
            <div style="font-size:16px;font-weight:800">${escapeHtml(m.name)}</div>
            <div style="font-size:12px;opacity:.9;margin-top:2px">${escapeHtml(m.position)} · ${escapeHtml(m.unit)}</div>
          </div>

          <div class="profile-header">
            ${getAvatarHTML(m, 88)}
            <div>
              <div class="muted" style="margin-bottom:6px">Фото профілю (бачите ви та керівництво МР):</div>
              <label class="secondary sm" style="display:inline-block;cursor:pointer">
                📷 Завантажити фото
                <input type="file" accept="image/*" class="hidden" onchange="uploadPhoto(event)">
              </label>
              ${m.photo ? `<button type="button" class="secondary sm" onclick="removePhoto()">Видалити фото</button>` : ''}
            </div>
          </div>

          <form onsubmit="saveProfile(event)">
            <div class="formgrid">
              <div class="field">
                <label>Прізвище та Ім'я</label>
                <input id="p-name" value="${escapeHtml(m.name)}" required>
              </div>
              <div class="field">
                <label>Номер посвідчення</label>
                <input id="p-card" value="${escapeHtml(m.cardNumber)}" required placeholder="Напр.: МР-0001" style="font-weight:700">
              </div>
            </div>
            <div class="formgrid">
              <div class="field">
                <label>Електронна пошта</label>
                <input id="p-email" type="email" value="${escapeHtml(m.email || '')}" readonly placeholder="name@example.com">
              </div>
              <div class="field">
                <label>Дата народження</label>
                <input id="p-dob" type="date" value="${escapeHtml(m.dob || '')}">
              </div>
            </div>
            <div class="formgrid">
              <div class="field">
                <label>Номер телефону</label>
                <input id="p-phone" value="${escapeHtml(m.phone || '')}" placeholder="+380...">
              </div>
            </div>
            <div class="field">
              <label>Telegram</label>
              <input id="p-tg" value="${escapeHtml(m.tg || '')}" placeholder="@username">
            </div>
            <div class="field">
              <label>Про себе / Напрямок роботи</label>
              <textarea id="p-bio" placeholder="Коротко опишіть вашу діяльність у секторі...">${escapeHtml(m.bio || '')}</textarea>
            </div>
            <button type="submit">Зберегти зміни профілю</button>
          </form>
        </div>

        <div>
          <div class="grid stats" style="grid-template-columns:1fr 1fr">
            ${stat('Балів за місяць', myMonthPts)}
            ${stat('Загальні бали KPI', m.points)}
            ${stat('Підтверджено заявок', myReqs.filter(r => r.status === 'approved').length)}
            ${stat('Очікують перевірки', myReqs.filter(r => r.status === 'pending').length)}
          </div>
          <div class="card">
            <h3>Історія моїх заявок KPI</h3>
            ${myReqs.length ? myReqs.map(r => `
              <div class="request">
                <div style="display:flex;justify-content:space-between;gap:8px">
                  <b>${escapeHtml(r.cat)}</b>
                  <span class="pill ${r.status}">${r.status === 'pending' ? 'Очікує' : r.status === 'approved' ? 'Підтверджено' : 'Відхилено'}</span>
                </div>
                <div class="muted">${escapeHtml(r.date)} · +${r.points} балів</div>
              </div>
            `).join('') : '<p class="muted">Ви ще не подавали заявок KPI.</p>'}
          </div>
        </div>
      </div>`;
}

function uploadPhoto(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(evt) {
    const img = new Image();
    img.onload = function() {
      const canvas = document.createElement('canvas');
      const maxW = 320;
      const scale = Math.min(1, maxW / img.width);
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);

      const m = db.members.find(x => x.id === currentUser.id);
      if (m) {
        m.photo = dataUrl;
        currentUser.photo = dataUrl;
        save();
        render();
      }
    };
    img.src = evt.target.result;
  };
  reader.readAsDataURL(file);
}

function removePhoto() {
  const m = db.members.find(x => x.id === currentUser.id);
  if (m) {
    m.photo = '';
    currentUser.photo = '';
    save();
    render();
  }
}

function saveProfile(e) {
  e.preventDefault();
  const m = db.members.find(x => x.id === currentUser.id);
  if (!m) return;
  const newCard = document.getElementById('p-card').value.trim();
  if (!newCard) {
    alert('Номер посвідчення не може бути порожнім.');
    return;
  }
  m.name = document.getElementById('p-name').value.trim();
  m.cardNumber = newCard;
  m.dob = document.getElementById('p-dob').value;
  m.phone = document.getElementById('p-phone').value.trim();
  m.tg = document.getElementById('p-tg').value.trim();
  m.bio = document.getElementById('p-bio').value.trim();

  currentUser = { ...m };
  document.getElementById('who').textContent = currentUser.name;
  save();
  alert('Зміни профілю збережено.');
  render();
}
