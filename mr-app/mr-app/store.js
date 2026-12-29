// Спільна база (Firestore): жива синхронізація між усіма пристроями
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const fs = firebase.firestore();

const LISTS = ['members', 'requests', 'tasks', 'events', 'correspondence', 'protocols', 'mediaplan'];
const PRIVATE_FIELDS = ['email', 'phone', 'tg', 'dob', 'photo', 'bio'];

let remote = {};      // останні дані з сервера
let synced = {};      // з чим порівнювати під час збереження: 'колекція/id' -> запис
let listeners = [];
let dirty = false;

const copy = x => JSON.parse(JSON.stringify(x));

// Перетворює стан застосунку на набір документів бази
function toDocs(state) {
  const docs = {};
  LISTS.filter(n => n !== 'members').forEach(n => state[n].forEach(x => { docs[`${n}/${x.id}`] = x; }));
  state.members.forEach(m => {
    const pub = {}, priv = {};
    Object.keys(m).forEach(k => { (PRIVATE_FIELDS.includes(k) ? priv : pub)[k] = m[k]; });
    docs[`members/${m.id}`] = pub;
    if (Object.keys(priv).length) docs[`private/${m.id}`] = priv;
  });
  state.allowed.forEach(a => {
    docs[`allowed/${a.id}`] = { name: a.name, unit: a.unit, position: a.position };
  });
  docs['meta/catalog'] = state.catalog;
  docs['meta/counters'] = { cardSeq: state.cardSeq, outSeq: state.outSeq };
  return copy(docs);
}

// Записує в базу лише те, що змінилося
function save() {
  const now = toDocs(db);
  const batch = fs.batch();
  let count = 0;

  Object.entries(now).forEach(([path, doc]) => {
    const old = synced[path];
    const changed = {};
    Object.keys(doc).forEach(k => {
      if (!old || JSON.stringify(old[k]) !== JSON.stringify(doc[k])) changed[k] = doc[k];
    });
    if (!Object.keys(changed).length) return;
    if (path.startsWith('meta/')) batch.set(fs.doc(path), doc);
    else if (old) batch.update(fs.doc(path), changed);
    else batch.set(fs.doc(path), doc);
    count++;
  });
  Object.keys(synced).filter(p => !(p in now)).forEach(p => { batch.delete(fs.doc(p)); count++; });

  if (!count) return;
  synced = now;
  batch.commit().catch(err => {
    alert('Не вдалося зберегти: ' + err.message);
    location.reload();
  });
}

// Оновлює екран, коли користувач не заповнює форму
function applyRemote() {
  if (!dirty || !currentUser) return;
  const modalOpen = !document.getElementById('modal-wrap').classList.contains('hidden');
  const el = document.activeElement;
  if (modalOpen || (el && el.closest('#view') && /INPUT|TEXTAREA|SELECT/.test(el.tagName))) return;
  dirty = false;

  const next = createEmptyDb();
  LISTS.forEach(n => { next[n] = Object.values(copy(remote[n] || {})); });
  ['requests', 'tasks', 'correspondence', 'protocols'].forEach(n => next[n].sort((a, b) => b.id - a.id));
  next.members.forEach(m => Object.assign(m, (remote.private || {})[m.id]));
  next.allowed = Object.entries(remote.allowed || {}).map(([id, a]) => ({ id, ...a }));
  const meta = remote.meta || {};
  if (meta.catalog) next.catalog = copy(meta.catalog);
  Object.assign(next, meta.counters || {});

  db = next;
  synced = toDocs(db);
  const me = db.members.find(m => m.id === currentUser.id);
  if (me) currentUser = { ...me };
  render();
}

document.addEventListener('focusout', () => setTimeout(applyRemote, 0));

function startSync() {
  const uid = currentUser.id;
  const names = [...LISTS, 'private', 'meta', ...(isTopLeadership() ? ['allowed'] : [])];

  const waits = names.map(name => new Promise((resolve, reject) => {
    // Збій нової вкладки не повинен блокувати вхід у застосунок
    const onError = err => { if (name === 'mediaplan') { console.warn(err); resolve(); } else reject(err); };
    if (name === 'private' && !isLeader()) {
      listeners.push(fs.doc(`private/${uid}`).onSnapshot(s => {
        remote.private = s.exists ? { [uid]: s.data() } : {};
        dirty = true; resolve(); applyRemote();
      }, onError));
      return;
    }
    listeners.push(fs.collection(name).onSnapshot(s => {
      remote[name] = {};
      s.forEach(d => { remote[name][d.id] = d.data(); });
      dirty = true; resolve(); applyRemote();
    }, onError));
  }));
  return Promise.all(waits);
}

function stopSync() {
  listeners.forEach(off => off());
  listeners = [];
  remote = {};
  synced = {};
  db = createEmptyDb();
}
