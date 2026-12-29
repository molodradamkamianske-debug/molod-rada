// Вхід лише для пошт із колекції allowed (перевіряється і правилами бази)
const errBox = () => document.getElementById('login-err');
const formEmail = () => document.getElementById('login-email').value.trim().toLowerCase();
const formPass = () => document.getElementById('login-pass').value;

function showError(err) {
  const known = {
    'auth/invalid-credential': 'Невірна пошта або пароль.',
    'auth/email-already-in-use': 'Для цієї пошти пароль уже створено. Увійдіть або скиньте пароль.',
    'auth/weak-password': 'Пароль має містити щонайменше 6 символів.',
    'auth/invalid-email': 'Введіть коректну пошту.',
    'permission-denied': 'Цій пошті доступ не надано. Зверніться до Голови МР.'
  };
  errBox().textContent = known[err.code] || err.message;
}

function doLogin(e) {
  e.preventDefault();
  errBox().textContent = '';
  auth.signInWithEmailAndPassword(formEmail(), formPass()).catch(showError);
}

function doRegister() {
  errBox().textContent = '';
  if (!formEmail() || formPass().length < 6) {
    errBox().textContent = 'Введіть пошту та придумайте пароль (мін. 6 символів).';
    return;
  }
  auth.createUserWithEmailAndPassword(formEmail(), formPass())
    .then(c => c.user.sendEmailVerification())
    .then(() => { errBox().textContent = 'Лист надіслано. Підтвердіть пошту за посиланням, а потім натисніть «Увійти».'; })
    .catch(showError);
}

function doGoogle() {
  errBox().textContent = '';
  auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()).catch(showError);
}

function resetPassword() {
  if (!formEmail()) { errBox().textContent = 'Спочатку введіть пошту.'; return; }
  auth.sendPasswordResetEmail(formEmail())
    .then(() => { errBox().textContent = 'Якщо акаунт існує, на пошту прийде лист.'; })
    .catch(showError);
}

function logout() {
  auth.signOut().then(() => location.reload());
}

// Створює профіль під час першого входу, а далі підтягує посаду зі списку доступу
async function ensureProfile(user) {
  const email = user.email.toLowerCase();
  const access = await fs.doc(`allowed/${email}`).get();
  if (!access.exists) throw { code: 'permission-denied' };
  const { name, unit, position } = access.data();
  const memberRef = fs.doc(`members/${user.uid}`);

  await fs.runTransaction(async tx => {
    const member = await tx.get(memberRef);
    if (member.exists) {
      const m = member.data();
      if (m.unit !== unit || m.position !== position) tx.update(memberRef, { unit, position });
      return;
    }
    const countersRef = fs.doc('meta/counters');
    const counters = await tx.get(countersRef);
    const seq = counters.exists ? counters.data().cardSeq : 1;
    tx.set(countersRef, { cardSeq: seq + 1, outSeq: counters.exists ? counters.data().outSeq : 1 });
    tx.set(memberRef, {
      id: user.uid, name, unit, position, points: 0, monthPoints: {},
      cardNumber: `МР-${String(seq).padStart(4, '0')}`
    });
    tx.set(fs.doc(`private/${user.uid}`), { email, phone: '', tg: '', dob: '', photo: '', bio: '' });
  });

  return (await memberRef.get()).data();
}

auth.onAuthStateChanged(async user => {
  if (!user) return;
  if (!user.emailVerified) {
    errBox().textContent = 'Підтвердіть пошту за посиланням із листа та увійдіть ще раз.';
    auth.signOut();
    return;
  }
  try {
    const me = await ensureProfile(user);
    currentUser = { ...me, email: user.email.toLowerCase() };
    await startSync();
    enterApp();
    dirty = true;
    applyRemote();
  } catch (err) {
    showError(err);
    stopSync();
    currentUser = null;
    auth.signOut();
  }
});
