/* ממשק: שער, שאלות פתיחה, לשוניות, חלוניות, שמירה ואנימציות. הלוגיקה נמצאת ב־logic.js */
const KEY = 'tsalahat-v2';
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const PEOPLE = [1, 8];
const NIGHTS = [3, 7];
const TABS = ['menu', 'shop', 'home', 'save'];
const SAVED_FIELDS = ['budget', 'people', 'nights', 'store', 'veg', 'gf', 'df', 'staples', 'plan', 'checked', 'short', 'pantry', 'history', 'onboarded', 'updatedAt'];
const CALM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let S = {
  budget: 350, people: 4, nights: 7, store: 'shufersal',
  veg: false, gf: false, df: false, staples: true,
  plan: [], checked: [], short: false, pantry: [], history: [], onboarded: false, updatedAt: 0,
};
const UI = { tab: 'menu', inApp: false, onbStep: 0, sheet: null, opener: null, cook: 0, cookId: null, celebrated: false };

const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => {
  const r = Math.round(n * 10) / 10;
  return (r < 0 ? '−' : '') + '₪' + (Number.isInteger(r) ? Math.abs(r) : Math.abs(r).toFixed(1));
};
const money = n => '<bdi class="num">' + fmt(n) + '</bdi>';
const storeName = id => STORES.find(s => s.id === id).name;
const hasReal = (id = S.store) => chainReal(id);
const anyReal = () => STORES.some(s => chainReal(s.id));
const PREFS = [['veg', 'צמחוני'], ['gf', 'ללא גלוטן'], ['df', 'ללא חלב'], ['staples', 'יש לי תבלינים ושמן']];

/* ---------- איורים ---------- */

const ICON = {
  tomato: 'tomato', crushed: 'tomato', cucumber: 'cucumber', onion: 'onion', potato: 'potato', sweetpotato: 'potato',
  carrot: 'carrot', pepper: 'pepper', eggplant: 'eggplant', zucchini: 'zucchini', lemon: 'lemon', garlic: 'garlic',
  mushroom: 'mushroom', spinach: 'leaf', parsley: 'leaf', chickenBreast: 'drumstick', thighs: 'drumstick',
  drumsticks: 'drumstick', pargiyot: 'drumstick', beef: 'meat', salmon: 'fish', musht: 'fish', tuna: 'fish',
  eggs: 'egg', feta: 'cheese', mozz: 'cheese', cream: 'cheese', tahini: 'bowl', rice: 'rice', couscous: 'rice',
  petitim: 'rice', pasta: 'pasta', lentils: 'bowl', chickpeas: 'bowl', pita: 'pita', breadcrumbs: 'pita', flour: 'pita',
};
const RANK = ['drumstick', 'meat', 'fish', 'egg', 'cheese', 'pasta', 'rice', 'pita', 'bowl', 'eggplant', 'mushroom', 'pepper', 'zucchini', 'tomato', 'carrot', 'potato', 'leaf', 'cucumber', 'lemon', 'onion', 'garlic'];
const PLATE = { 'עוף': '#F6E7C8', 'בקר': '#F3D9D3', 'דג': '#D7EAF2', 'ביצים': '#FBF0C9', 'פסטה': '#F7E7BF', 'קטניות': '#EFE0CB', 'ירקות': '#DCEFD6' };

function icons(r) {
  const set = [];
  for (const [iid] of r.ing) {
    const ic = ICON[iid];
    if (ic && !set.includes(ic)) set.push(ic);
  }
  return set.sort((a, b) => RANK.indexOf(a) - RANK.indexOf(b)).slice(0, 3);
}

function plate(r) {
  const ics = icons(r);
  return `<span class="plate${ics.length === 1 ? ' one' : ''}" style="--plate:${PLATE[r.g] || '#F6E7C8'}" aria-hidden="true">${ics.map(i => `<svg><use href="#i-${i}"/></svg>`).join('')}</span>`;
}

const ingIcon = iid => ICON[iid] ? `<svg class="ic" aria-hidden="true"><use href="#i-${ICON[iid]}"/></svg>` : '';

/* ---------- תנועה ---------- */

function countUp(el, to) {
  if (!el) return;
  const from = Number(el.dataset.v);
  el.dataset.v = to;
  if (CALM || !isFinite(from) || from === to || el.dataset.v === undefined) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = t => {
    const k = Math.min(1, (t - t0) / 450);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(Math.round((from + (to - from) * e) * 10) / 10);
    if (k < 1 && Number(el.dataset.v) === to) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function entrance(el) {
  if (!el || CALM) return;
  Array.from(el.children).forEach((c, i) => c.style.setProperty('--i', i));
  el.classList.remove('enter');
  void el.offsetWidth;
  el.classList.add('enter');
}

function confetti() {
  if (CALM) return;
  const cv = $('#confetti');
  cv.hidden = false;
  const ctx = cv.getContext('2d');
  const W = cv.width = innerWidth * devicePixelRatio;
  const H = cv.height = innerHeight * devicePixelRatio;
  const cols = ['#FFD43B', '#0B7F78', '#D93A1A', '#3C9A4B', '#F08A24'];
  const ps = Array.from({ length: 130 }, () => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.35, vx: (Math.random() - 0.5) * 18 * devicePixelRatio,
    vy: (-Math.random() * 16 - 6) * devicePixelRatio, s: (5 + Math.random() * 6) * devicePixelRatio,
    r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: cols[Math.floor(Math.random() * cols.length)],
  }));
  const t0 = performance.now();
  const tick = t => {
    const k = (t - t0) / 1700;
    ctx.clearRect(0, 0, W, H);
    for (const p of ps) {
      p.vy += 0.55 * devicePixelRatio; p.x += p.vx; p.y += p.vy; p.vx *= 0.99; p.r += p.vr;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore();
    }
    if (k < 1) requestAnimationFrame(tick); else { ctx.clearRect(0, 0, W, H); cv.hidden = true; }
  };
  requestAnimationFrame(tick);
}

/* ---------- שמירה: בחשבון Claude אם יש, ובמכשיר תמיד ---------- */

const Acc = { db: null, ref: null, ready: false, busy: false, again: false, timer: 0, name: '' };

function snapshotState() {
  const o = {};
  for (const k of SAVED_FIELDS) o[k] = JSON.parse(JSON.stringify(S[k]));
  return o;
}

function setAcct(mode, text) {
  $('#acct').dataset.mode = mode;
  $('#acctText').textContent = text;
}

function acctSavedText() {
  return (Acc.name ? 'שלום ' + Acc.name + ' · ' : '') + 'נשמר בחשבון שלך';
}

function persist() {
  S.updatedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(snapshotState())); } catch (e) { /* אין אחסון במכשיר */ }
  if (!Acc.ready) return;
  clearTimeout(Acc.timer);
  Acc.timer = setTimeout(saveRemote, 700);
}

async function saveRemote() {
  if (Acc.busy) { Acc.again = true; return; }
  Acc.busy = true;
  try {
    await Acc.ref.set(snapshotState());
    setAcct('account', acctSavedText());
  } catch (e) {
    setAcct('error', 'לא הצלחתי לשמור בחשבון, אז השינויים נשמרים במכשיר הזה בלבד');
  }
  Acc.busy = false;
  if (Acc.again) { Acc.again = false; saveRemote(); }
}

function validState(d) {
  return d && Array.isArray(d.plan) && d.plan.every(id => RMAP[id]) && STORES.some(s => s.id === d.store);
}

function applyState(d) {
  for (const k of SAVED_FIELDS) if (k in d) S[k] = JSON.parse(JSON.stringify(d[k]));
  S.pantry = (S.pantry || []).filter(iid => ING[iid]);
  S.history = Array.isArray(S.history) ? S.history : [];
  if (d.plan && d.plan.length && d.onboarded === undefined) S.onboarded = true;
}

async function connectAccount() {
  const use = window.claude && window.claude.use;
  if (!use) { setAcct('local', 'התפריט, המזווה והחיסכון נשמרים במכשיר הזה'); return; }
  setAcct('local', 'מתחבר לחשבון…');
  const giveUp = setTimeout(() => {
    if (!Acc.ready) setAcct('local', 'אין חיבור לחשבון כרגע, אז שומר במכשיר הזה בלבד');
  }, 10000);
  try {
    const [user, db] = await Promise.all([use('user'), use('db')]);
    if (!user || !db) { clearTimeout(giveUp); setAcct('local', 'שומר במכשיר הזה. כדי לשמור בחשבון צריך להתחבר ל־Claude'); return; }
    const id = await user.id();
    try {
      const ps = await user.profiles([id]);
      Acc.name = (ps && ps[id] && ps[id].name) || '';
    } catch (e) { Acc.name = ''; }
    Acc.db = db;
    Acc.ref = db.doc('data/users/' + id + '/state');
    const snap = await Acc.ref.get();
    clearTimeout(giveUp);
    if (snap.exists) {
      const d = snap.data();
      if (validState(d) && (d.updatedAt || 0) >= (S.updatedAt || 0)) {
        applyState(d);
        try { localStorage.setItem(KEY, JSON.stringify(snapshotState())); } catch (e) { /* ממשיכים */ }
        syncSettings();
        renderAll();
        if (S.onboarded && !UI.inApp && UI.onbStep === 0 && $('#onb').hidden) enterApp();
      }
      Acc.ready = true;
      if ((d.updatedAt || 0) < (S.updatedAt || 0)) saveRemote();
    } else if (snap.metadata && snap.metadata.fromCache) {
      setAcct('local', 'אין חיבור לחשבון כרגע, אז שומר במכשיר הזה בלבד');
      return;
    } else {
      Acc.ready = true;
      saveRemote();
    }
    setAcct('account', acctSavedText());
  } catch (e) {
    clearTimeout(giveUp);
    setAcct('error', 'לא הצלחתי להתחבר לחשבון, אז שומר במכשיר הזה בלבד');
  }
}

/* ---------- עזר ---------- */

let tt;
function toast(t) {
  const el = $('#toast');
  el.textContent = t;
  el.hidden = false;
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  clearTimeout(tt);
  tt = setTimeout(() => { el.hidden = true; }, 4500);
}

const basketNow = () => basket(S.plan, S);

function replan(animate = true) {
  const r = makePlan(S);
  S.plan = r.ids;
  S.short = r.short;
  S.checked = [];
  UI.celebrated = false;
  persist();
  renderAll();
  if (animate) { entrance($('#meals')); entrance($('#todayBox')); }
}

function todayIndex() {
  const d = new Date().getDay();
  return d < S.plan.length ? d : 0;
}

/* ---------- הגדרות (משותף לשאלות הפתיחה ולחלונית) ---------- */

function syncSettings() {
  $$('.budgetNum').forEach(e => { e.textContent = fmt(S.budget); });
  $$('.budgetRange').forEach(e => { e.value = S.budget; });
  $$('.peopleVal').forEach(e => { e.textContent = S.people; });
  $$('.nightsVal').forEach(e => { e.textContent = S.nights; });
  $$('[data-act="step"]').forEach(b => {
    const v = S[b.dataset.k], [lo, hi] = b.dataset.k === 'people' ? PEOPLE : NIGHTS;
    b.disabled = Number(b.dataset.d) > 0 ? v >= hi : v <= lo;
  });
  $$('.storeChips').forEach(c => {
    c.innerHTML = STORES.map(s => `<button class="chip" data-act="store" data-store="${s.id}" aria-pressed="${s.id === S.store}">${s.name}</button>`).join('');
  });
  $$('.prefChips').forEach(c => {
    c.innerHTML = PREFS.map(([k, n]) => `<button class="chip" data-act="pref" data-k="${k}" aria-pressed="${!!S[k]}">${n}</button>`).join('');
  });
  $('#coverPrice').textContent = fmt(S.budget);
}

/* ---------- רינדור: תפריט ---------- */

function renderStamp() {
  if (anyReal()) {
    const d = new Date(PRICES.updated);
    const real = STORES.filter(s => chainReal(s.id));
    const missing = STORES.filter(s => !chainReal(s.id));
    $('#priceStamp').textContent = 'מחירים מ־' + d.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });
    $('#footer').textContent = 'המחירים והמבצעים נלקחו מקבצי המחירים הפומביים שהרשתות מפרסמות לפי חוק שקיפות המחירים, ב־' +
      d.toLocaleDateString('he-IL') + '. סניפים: ' + real.map(s => s.name + ' ' + PRICES.chains[s.id].branch).join(' · ') +
      '. מחירים משתנים בין סניפים ומיום ליום, אז הסכום בקופה יכול להיות שונה. מבצעי מועדון וקופונים לא נכללים.' +
      (missing.length ? ' ל' + missing.map(s => s.name).join(' ול') + ' עדיין אין מחירים אמיתיים, והמחירים שלהן משוערים.' : '');
  } else {
    $('#priceStamp').textContent = 'מחירי דמה';
    $('#footer').textContent = 'המחירים כרגע לדוגמה בלבד.';
  }
}

function renderStatus() {
  const b = basketNow();
  const left = Math.round((S.budget - b.total) * 10) / 10;
  const over = left < 0;
  countUp($('#totalNum'), b.total);
  $('#statusLine').innerHTML = over ? 'חורג ב־' + money(-left) + ' מהתקציב' : 'נשארו ' + money(left) + ' מתוך ' + money(S.budget);
  const n = Math.max(1, S.plan.length);
  const extra = [];
  if (b.promoSaved > 0) extra.push('מבצעים חוסכים ' + money(b.promoSaved));
  if (b.homeValue > 0) extra.push('מהבית ' + money(b.homeValue));
  $('#statusSub').innerHTML = over
    ? 'זה התפריט הזול ביותר שמצאתי. אפשר להוריד סועדים או ימים, או להעלות את התקציב.'
    : 'בערך ' + money(b.total / (S.people * n)) + ' לסועד בארוחה' + (extra.length ? ' · ' + extra.join(' · ') : '');
  $('#bar').classList.toggle('over', over);
  requestAnimationFrame(() => { $('#barFill').style.width = Math.min(100, Math.round((b.total / S.budget) * 100)) + '%'; });
  const note = $('#notice');
  if (S.plan.length === 0) {
    note.hidden = false;
    note.textContent = 'אין מנה שמתאימה לכל ההעדפות יחד. אפשר לבטל אחת מהן בהגדרות.';
  } else if (S.short) {
    note.hidden = false;
    note.textContent = 'רק ' + S.plan.length + ' מנות מתאימות להעדפות שבחרת, לכן התפריט קצר יותר.';
  } else note.hidden = true;
}

function badges(id, b) {
  const deals = mealPromos(id, S, b).map(iid => ING[iid].n);
  const home = mealUsesHome(id, S).map(iid => ING[iid].n);
  return (deals.length ? `<span class="badge deal">במבצע: ${deals.join(', ')}</span>` : '') +
    (home.length ? `<span class="badge home">מהבית: ${home.join(', ')}</span>` : '');
}

const SWAP_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/></svg>';

function renderMenu() {
  const b = basketNow();
  const ti = todayIndex();
  const isToday = new Date().getDay() === ti;
  if (S.plan.length) {
    const id = S.plan[ti], r = RMAP[id];
    const bd = badges(id, b);
    $('#todayBox').innerHTML = `<article class="today">
      <span class="when">${isToday ? 'היום · יום ' + DAYS[ti] : 'הבא בתור · יום ' + DAYS[ti]}${ti === 5 && S.plan.length >= 6 ? ' · ליל שבת' : ''}</span>
      <h3>${r.n}</h3>
      <p class="meta">${r.t} דקות · ${r.k} · בערך ${money(mealCost(id, S, b))}</p>
      ${plate(r)}
      ${bd ? `<div class="badges" style="grid-column:1/-1">${bd}</div>` : ''}
      <div class="acts">
        <button class="btn cook" data-act="cook" data-i="${ti}">מתחילים לבשל</button>
        <button class="btn ghost" data-act="recipe" data-i="${ti}">מרכיבים</button>
        <button class="btn ghost" data-act="swap" data-i="${ti}" aria-label="החלף את המנה של יום ${DAYS[ti]}">${SWAP_SVG}</button>
      </div></article>`;
  } else $('#todayBox').innerHTML = '';
  $('#meals').innerHTML = S.plan.map((id, i) => {
    if (i === ti) return '';
    const r = RMAP[id];
    const bd = badges(id, b);
    return `<li class="meal" data-act="recipe" data-i="${i}" id="meal-${i}">
      ${plate(r)}
      <div class="mealMain">
        <span class="day">${DAYS[i]}${i === 5 && S.plan.length >= 6 ? ' · ליל שבת' : ''}</span>
        <h3>${r.n}</h3>
        <span class="mealSub">${r.t} דקות · ≈ ${money(mealCost(id, S, b))}</span>
        ${bd ? `<div class="badges">${bd}</div>` : ''}
      </div>
      <button class="swap" data-act="swap" data-i="${i}" aria-label="החלף את המנה של יום ${DAYS[i]}">${SWAP_SVG}</button>
    </li>`;
  }).join('');
}

/* ---------- רינדור: קניות ---------- */

function renderCompare() {
  const rows = STORES.map(s => ({ s, t: basket(S.plan, S, s.id).total, real: chainReal(s.id) }));
  const pool = rows.some(r => r.real) ? rows.filter(r => r.real) : rows;
  const min = Math.min(...pool.map(r => r.t));
  $('#compare').innerHTML = rows.map(({ s, t, real }) => {
    let note;
    if (pool !== rows && !real) note = '<span class="storeNote">משוער</span>';
    else if (t === min) note = pool.length > 1 ? '<span class="storeNote good">הכי זול</span>' : '<span class="storeNote good">מחיר אמיתי</span>';
    else note = `<span class="storeNote">+${money(t - min)}</span>`;
    return `<button class="store" data-act="store" data-store="${s.id}" aria-pressed="${s.id === S.store}">
      <span class="storeName">${s.name}</span><span class="storeTotal">${real || pool === rows ? '' : '≈'}${money(t)}</span>${note}</button>`;
  }).join('');
}

function itemHTML(l) {
  const sub = [l.qty, l.item ? esc(l.item) : ''].filter(Boolean).join(' · ');
  const price = l.promo ? `${money(l.cost)}<s>${fmt(l.reg)}</s>` : money(l.cost);
  return `<li class="item">
    <input type="checkbox" id="chk-${l.id}" data-id="${l.id}" ${S.checked.includes(l.id) ? 'checked' : ''}>
    <label for="chk-${l.id}"><span>${l.name}</span><span class="iqty">${sub}</span>${l.promo ? `<span class="ideal">${esc(l.promo)}</span>` : ''}</label>
    <span class="iside"><span class="iprice">${price}</span>
      <button class="ihome" data-act="home" data-id="${l.id}" aria-label="יש לי ${l.name} בבית">יש בבית</button></span></li>`;
}

function renderList() {
  const b = basketNow();
  const buy = b.lines.filter(l => !l.home);
  const home = b.lines.filter(l => l.home);
  let html = SECTIONS.map((name, si) => {
    const ls = buy.filter(l => l.s === si).sort((a, c) => a.name.localeCompare(c.name, 'he'));
    return ls.length ? `<div class="sec"><h3><span>${name}</span><span class="num">${ls.length}</span></h3><ul class="items">${ls.map(itemHTML).join('')}</ul></div>` : '';
  }).join('');
  if (home.length) {
    html += `<div class="sec homeSec"><h3><span>יש בבית · לא נספר בסכום</span><span class="num">${home.length}</span></h3>
      <ul class="items">${home.map(l => `<li class="item"><span>${l.name} <span class="iqty">${l.qty}</span></span>
        <button class="ihome" data-act="unhome" data-id="${l.id}">החזר לרשימה</button></li>`).join('')}</ul></div>`;
  }
  $('#list').innerHTML = html;
  countUp($('#listTotal'), b.total);
  $('#totalStore').textContent = ' ' + storeName(S.store);
  const parts = [S.staples ? 'לא כלולים בסכום: תבלינים ושמן שיש לך בבית.' : 'כולל תבלינים ושמן.'];
  if (hasReal() && b.realCount < b.count) parts.push('ל־' + (b.count - b.realCount) + ' מוצרים לא מצאתי מחיר ברשת, אז הם משוערים.');
  if (!hasReal()) parts.push('ב' + storeName(S.store) + ' המחירים עדיין משוערים.');
  $('#fine').textContent = parts.join(' ');
  renderProgress(buy);
}

function renderProgress(buy = basketNow().lines.filter(l => !l.home)) {
  const ids = new Set(buy.map(l => l.id));
  const done = S.checked.filter(id => ids.has(id)).length;
  const n = buy.length;
  $('#progressTxt').textContent = n ? 'סומנו ' + done + ' מתוך ' + n : 'הרשימה ריקה';
  $('#progressSub').textContent = n && done < n ? 'נשארו ' + (n - done) + ' פריטים' : '';
  $('#ringFg').style.strokeDashoffset = String(138.2 * (1 - (n ? done / n : 0)));
  const all = n > 0 && done === n;
  $('#doneBox').hidden = !all;
  if (all) {
    const s = savingsFor(S.plan, S);
    $('#doneTxt').innerHTML = s.saved > 0 ? 'הסל הזה חוסך ' + money(s.saved) + ' לעומת מחיר רגיל.' : 'כל הכבוד, אפשר ללכת לקופה.';
    if (!UI.celebrated) { UI.celebrated = true; confetti(); }
  }
  const left = n - done;
  $('#shopCount').hidden = !left;
  $('#shopCount').textContent = left;
}

/* ---------- רינדור: בבית ---------- */

function renderPantry() {
  const have = new Set(S.pantry);
  const opts = SECTIONS.map((name, si) => {
    const items = Object.keys(ING).filter(iid => ING[iid].s === si && !ING[iid].st && !have.has(iid))
      .sort((a, b) => ING[a].n.localeCompare(ING[b].n, 'he'));
    return items.length ? `<optgroup label="${name}">${items.map(iid => `<option value="${iid}">${ING[iid].n}</option>`).join('')}</optgroup>` : '';
  }).join('');
  $('#pantrySel').innerHTML = '<option value="">בחר מוצר…</option>' + opts;
  $('#pantryList').innerHTML = S.pantry.length
    ? S.pantry.map(iid => `<button class="pchip" data-act="pantryDel" data-id="${iid}" aria-label="הסר ${ING[iid].n} מהבית">${ingIcon(iid)}${ING[iid].n}<span class="x" aria-hidden="true">×</span></button>`).join('')
    : '<p class="empty">עוד לא סימנת כלום. אפשר גם ללחוץ "יש בבית" ליד מוצר ברשימת הקניות.</p>';
  $('#useHomeBtn').disabled = !S.pantry.length;
  $('#homeCount').hidden = !S.pantry.length;
  $('#homeCount').textContent = S.pantry.length;
}

/* ---------- רינדור: חיסכון ---------- */

function renderChart() {
  const h = (S.history || []).slice().sort((a, b) => a.w.localeCompare(b.w)).slice(-8);
  if (!h.length) {
    $('#chartBox').innerHTML = '<p class="empty">אחרי שתסמן "קניתי" יופיע כאן גרף של החיסכון לפי שבועות.</p>';
    return;
  }
  const W = 320, H = 170, padB = 24, padT = 22, bw = Math.min(30, (W - 20) / h.length - 10);
  const max = Math.max(10, ...h.map(x => Math.abs(x.saved)));
  const step = (W - 20) / h.length;
  const y0 = H - padB;
  const bars = h.map((x, i) => {
    const v = Math.max(0, x.saved);
    const bh = Math.max(3, (v / max) * (H - padB - padT));
    const cx = W - 10 - step * (i + 0.5);
    const [yy, mm, dd] = x.w.split('-');
    return `<rect class="b${x.saved <= 0 ? ' neg' : ''}" x="${cx - bw / 2}" y="${y0 - bh}" width="${bw}" height="${bh}" rx="6" style="animation-delay:${i * 60}ms"/>
      <text x="${cx}" y="${y0 - bh - 6}" text-anchor="middle">${x.saved > 0 ? '₪' + Math.round(x.saved) : '0'}</text>
      <text x="${cx}" y="${H - 6}" text-anchor="middle">${Number(dd)}.${Number(mm)}</text>`;
  }).join('');
  $('#chartBox').innerHTML = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="חיסכון לפי שבועות"><line class="grid" x1="0" x2="${W}" y1="${y0}" y2="${y0}"/>${bars}</svg>`;
}

function renderSavings() {
  const t = savingsTotals(S.history);
  countUp($('#saveMonth'), Math.max(0, t.month));
  countUp($('#saveAll'), Math.max(0, t.all));
  $('#saveAllLbl').textContent = t.weeks ? 'ב־' + t.weeks + (t.weeks === 1 ? ' שבוע' : ' שבועות') : 'מאז שהתחלת';
  const multi = STORES.filter(x => chainReal(x.id)).length > 1;
  $('#saveNote').textContent = 'חיסכון = אותה רשימה במחיר רגיל' + (multi ? ' בממוצע הרשתות' : ' באותה רשת') + ', פחות מה ששילמת בפועל.' +
    (hasReal() ? '' : ' ב' + storeName(S.store) + ' זה עדיין לפי מחירים משוערים.');
  renderChart();
  const s = savingsFor(S.plan, S);
  const wk = weekKey();
  const rec = S.history.find(h => h.w === wk);
  const parts = [s.saved > 0 ? 'הסל של השבוע חוסך ' + money(s.saved) + ' לעומת מחיר רגיל' : 'בסל של השבוע אין חיסכון לעומת מחיר רגיל'];
  if (rec) parts.push('רשמת קנייה השבוע: ' + money(rec.saved));
  $('#weekSave').innerHTML = parts.join(' · ') + '.';
  $('#boughtBtn').textContent = rec ? 'עדכן את הקנייה של השבוע' : 'קניתי את הסל השבוע';
  $('#unbuyBtn').hidden = !rec;
}

function renderShare() {
  $('#waLink').href = 'https://wa.me/?text=' + encodeURIComponent(listText());
}

function renderAll() {
  renderStamp();
  renderStatus();
  renderMenu();
  renderCompare();
  renderList();
  renderPantry();
  renderSavings();
  renderShare();
}

/* ---------- לשוניות ---------- */

function setTab(name, focus) {
  const from = TABS.indexOf(UI.tab), to = TABS.indexOf(name);
  UI.tab = name;
  TABS.forEach(t => {
    const p = $('#p-' + t);
    const on = t === name;
    $('#t-' + t).setAttribute('aria-selected', String(on));
    $('#t-' + t).tabIndex = on ? 0 : -1;
    p.hidden = !on;
    if (on) {
      p.classList.remove('fromLeft', 'fromRight');
      void p.offsetWidth;
      p.classList.add(to > from ? 'fromLeft' : 'fromRight');
    }
  });
  $('#tabPill').style.transform = 'translateX(' + (-to * 100) + '%)';
  if (focus) $('#t-' + name).focus();
  window.scrollTo({ top: 0, behavior: CALM ? 'auto' : 'smooth' });
  if (name === 'save') renderChart();
}

/* ---------- חלוניות ---------- */

function openSheet(title, html, opener) {
  UI.opener = opener || document.activeElement;
  $('#sheetTitle').textContent = title;
  $('#sheetBody').innerHTML = html;
  const sh = $('#sheet'), bk = $('#sheetBack');
  sh.hidden = false; bk.hidden = false;
  requestAnimationFrame(() => { sh.classList.add('on'); bk.classList.add('on'); });
  syncSettings();
  setTimeout(() => sh.querySelector('.iconBtn').focus(), 50);
  UI.sheet = true;
}

function closeSheet() {
  if (!UI.sheet) return;
  const sh = $('#sheet'), bk = $('#sheetBack');
  sh.classList.remove('on'); bk.classList.remove('on');
  UI.sheet = null;
  setTimeout(() => { sh.hidden = true; bk.hidden = true; $('#sheetBody').innerHTML = ''; }, CALM ? 0 : 380);
  if (UI.opener && UI.opener.focus) UI.opener.focus();
}

function recipeSheet(i) {
  const id = S.plan[i], r = RMAP[id], b = basketNow();
  const pantry = new Set(S.pantry);
  const ings = r.ing.filter(([iid]) => !(S.staples && ING[iid].st))
    .map(([iid, a]) => `<li>${ING[iid].n} <span>${amountText(iid, a, S.people)}${pantry.has(iid) ? ' · יש בבית' : ''}</span></li>`).join('');
  const home = S.staples && r.ing.some(([iid]) => ING[iid].st) ? '<li><span>תבלינים ושמן מהבית</span></li>' : '';
  const bd = badges(id, b);
  openSheet('יום ' + DAYS[i], `
    <div class="sheetHero">${plate(r)}<div><h3>${r.n}</h3><p class="fine">${r.t} דקות · ${r.k} · בערך ${money(mealCost(id, S, b))}</p></div></div>
    ${bd ? `<div class="badges">${bd}</div>` : ''}
    <div class="rec">
      <div><h4>מרכיבים ל־${S.people} סועדים</h4><ul>${ings}${home}</ul></div>
      <div><h4>הכנה בקצרה</h4><ul>${r.steps.map(s => `<li>${s}</li>`).join('')}</ul></div>
    </div>
    <div class="cookNav">
      <button class="btn primary" data-act="cook" data-i="${i}">מצב בישול</button>
      <button class="btn ghost" data-act="swap" data-i="${i}">החלף מנה</button>
    </div>`);
}

function cookSheet(i, step = 0) {
  const r = RMAP[S.plan[i]];
  UI.cookId = i; UI.cook = step;
  const last = step >= r.steps.length;
  const body = last
    ? `<div class="cookStep" style="text-align:center;justify-items:center"><span class="plate" style="width:110px;height:110px;--plate:${PLATE[r.g] || '#F6E7C8'}">${icons(r).map(x => `<svg><use href="#i-${x}"/></svg>`).join('')}</span><p>בתיאבון!</p></div>
       <div class="cookNav"><button class="btn ghost" data-act="cookStep" data-d="-1">שלב קודם</button><button class="btn primary" data-act="closeSheet">סיום</button></div>`
    : `<div class="cookStep" id="cookCard"><span class="n">שלב ${step + 1} מתוך ${r.steps.length}</span><p>${r.steps[step]}</p></div>
       <div class="dots" aria-hidden="true">${r.steps.map((_, k) => `<i class="${k === step ? 'on' : ''}"></i>`).join('')}</div>
       <div class="cookNav"><button class="btn ghost" data-act="cookStep" data-d="-1" ${step === 0 ? 'disabled' : ''}>הקודם</button><button class="btn primary" data-act="cookStep" data-d="1">${step === r.steps.length - 1 ? 'סיימתי' : 'הבא'}</button></div>`;
  if (UI.sheet) {
    $('#sheetTitle').textContent = r.n;
    $('#sheetBody').innerHTML = body;
    if (!CALM) { const c = $('#sheetBody').firstElementChild; c.style.animation = 'rise .35s var(--ease)'; }
  } else openSheet(r.n, body);
  if (last) confetti();
}

/* ---------- שער ושאלות פתיחה ---------- */

function hideCover() {
  const c = $('#cover');
  if (c.classList.contains('gone')) return;
  c.classList.add('gone');
  setTimeout(() => { c.hidden = true; }, CALM ? 0 : 460);
}

function showOnbStep(n) {
  UI.onbStep = n;
  $$('.step').forEach(s => {
    const k = Number(s.dataset.step);
    s.dataset.pos = k === n ? 'cur' : (k > n ? 'next' : 'prev');
    s.setAttribute('aria-hidden', String(k !== n));
  });
  $$('.onb .dots i').forEach((d, k) => d.classList.toggle('on', k === n));
  $('#onbBack').style.visibility = n === 0 ? 'hidden' : 'visible';
  $('#onbNext').textContent = n === 2 ? 'בנה לי תפריט' : 'הבא';
}

function startOnboarding() {
  hideCover();
  const o = $('#onb');
  o.hidden = false;
  syncSettings();
  showOnbStep(0);
}

function finishOnboarding() {
  S.onboarded = true;
  const o = $('#onb'), ck = $('#cooking');
  ck.hidden = false;
  o.classList.add('gone');
  setTimeout(() => {
    o.hidden = true;
    replan(false);
    enterApp();
    ck.style.opacity = '0';
    setTimeout(() => { ck.hidden = true; ck.style.opacity = ''; }, 350);
  }, CALM ? 0 : 1300);
}

function enterApp() {
  UI.inApp = true;
  hideCover();
  $('#shell').setAttribute('aria-hidden', 'false');
  $('#tabs').hidden = false;
  setTab(UI.tab);
  entrance($('#meals'));
  entrance($('#todayBox'));
}

/* ---------- שיתוף והדפסה ---------- */

function listText() {
  const b = basketNow();
  const buy = b.lines.filter(l => !l.home);
  const lines = ['רשימת קניות לשבוע · ' + storeName(S.store) + ' · ' + fmt(b.total)];
  SECTIONS.forEach((name, si) => {
    const ls = buy.filter(l => l.s === si).sort((a, c) => a.name.localeCompare(c.name, 'he'));
    if (!ls.length) return;
    lines.push('', '*' + name + '*');
    ls.forEach(l => lines.push('▫️ ' + l.name + ' – ' + l.qty + (l.promo ? ' (במבצע)' : '')));
  });
  lines.push('', 'התפריט: ' + S.plan.map((id, i) => DAYS[i] + ' ' + RMAP[id].n).join(' · '));
  return lines.join('\n');
}

async function copyList() {
  try {
    await navigator.clipboard.writeText(listText());
    toast('הרשימה הועתקה');
  } catch (e) {
    toast('הדפדפן חסם את ההעתקה. אפשר לשלוח בוואטסאפ במקום.');
  }
}

function printDoc() {
  const b = basketNow();
  const buy = b.lines.filter(l => !l.home);
  const date = new Date().toLocaleDateString('he-IL');
  const secs = SECTIONS.map((name, si) => {
    const ls = buy.filter(l => l.s === si).sort((a, c) => a.name.localeCompare(c.name, 'he'));
    return ls.length ? `<h2>${name}</h2><table>${ls.map(l => `<tr><td class="box"></td><td>${esc(l.name)}<small>${esc(l.qty)}${l.promo ? ' · ' + esc(l.promo) : ''}</small></td><td class="p">${fmt(l.cost)}</td></tr>`).join('')}</table>` : '';
  }).join('');
  const home = b.lines.filter(l => l.home);
  const menu = S.plan.map((id, i) => `<li><b>${DAYS[i]}</b> ${esc(RMAP[id].n)}</li>`).join('');
  return `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>רשימת קניות ${date}</title>
<style>body{font:15px/1.45 Arial,sans-serif;color:#111;margin:24px;max-width:720px}h1{font-size:24px;margin:0}
.sub{color:#555;margin:2px 0 14px}h2{font-size:14px;margin:16px 0 4px;border-bottom:2px solid #111;padding-bottom:2px}
table{width:100%;border-collapse:collapse}td{padding:5px 4px;border-bottom:1px solid #ddd;vertical-align:top}
td.box{width:18px}td.box::before{content:"";display:inline-block;width:13px;height:13px;border:1.5px solid #111;border-radius:2px;margin-top:2px}
small{display:block;color:#555;font-size:12px}.p{text-align:left;white-space:nowrap;width:70px}
.tot{display:flex;justify-content:space-between;font-size:18px;font-weight:700;margin-top:12px;border-top:2px solid #111;padding-top:8px}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:24px}ul{padding-inline-start:18px;margin:6px 0}
.fine{color:#666;font-size:11px;margin-top:18px}@media print{body{margin:10mm}}@media (max-width:560px){.cols{grid-template-columns:1fr}}</style></head>
<body><h1>רשימת קניות לשבוע</h1><p class="sub">${storeName(S.store)} · ${S.people} סועדים · ${date}</p>
<div class="cols"><div>${secs}<div class="tot"><span>סה״כ משוער</span><span>${fmt(b.total)}</span></div></div>
<div><h2>התפריט</h2><ul>${menu}</ul>${home.length ? `<h2>יש בבית</h2><ul>${home.map(l => `<li>${esc(l.name)}</li>`).join('')}</ul>` : ''}</div></div>
<p class="fine">נוצר ב״מה בצלחת״. ${hasReal() ? 'מחירים מקבצי המחירים הפומביים של הרשת, ' + new Date(PRICES.updated).toLocaleDateString('he-IL') + '. המחיר בקופה יכול להשתנות.' : 'המחירים משוערים.'}</p>
<script>addEventListener('load',()=>setTimeout(()=>{try{print()}catch(e){}},300))<\/script></body></html>`;
}

/* באתר רגיל פותחים חלון הדפסה. בתוך Claude שומרים קובץ שנפתח וקורא להדפסה בעצמו. */
const IN_CLAUDE = !!(window.claude && window.claude.use);
const DL = IN_CLAUDE ? Promise.resolve(window.claude.use('downloads')).catch(() => null) : Promise.resolve(null);
DL.then(dl => {
  const b = document.getElementById('printBtn');
  if (b) { b.hidden = IN_CLAUDE && !dl; b.textContent = IN_CLAUDE ? 'קובץ להדפסה' : 'הדפסה'; }
});

async function savePrint() {
  if (!IN_CLAUDE) {
    const w = window.open('', '_blank');
    if (!w) { toast('הדפדפן חסם חלון חדש. אפשר לאפשר חלונות קופצים לאתר ולנסות שוב.'); return; }
    w.document.open(); w.document.write(printDoc()); w.document.close();
    return;
  }
  const dl = await DL;
  if (!dl) { toast('הורדת קבצים לא זמינה כאן. אפשר לשלוח בוואטסאפ.'); return; }
  try {
    await dl.save({ filename: 'רשימת קניות.html', data: new Blob([printDoc()], { type: 'text/html' }) });
    toast('הקובץ נשמר. פתח אותו וחלון ההדפסה ייפתח לבד.');
  } catch (e) {
    toast('הקובץ לא נשמר. אפשר לנסות שוב, או לשלוח בוואטסאפ.');
  }
}

/* ---------- פעולות ---------- */

function setPantry(iid, on) {
  S.pantry = on ? Array.from(new Set(S.pantry.concat(iid))) : S.pantry.filter(x => x !== iid);
  persist();
  renderAll();
}

function recordBought() {
  const before = savingsTotals(S.history).all;
  const s = savingsFor(S.plan, S);
  const wk = weekKey();
  S.history = S.history.filter(h => h.w !== wk).concat({ w: wk, store: S.store, paid: s.paid, baseline: s.baseline, saved: s.saved, promo: s.promo, demo: !hasReal() }).slice(-104);
  persist();
  renderSavings();
  const after = savingsTotals(S.history).all;
  if (Math.floor(after / 100) > Math.floor(before / 100) && after >= 100) {
    confetti();
    toast('עברת ' + fmt(Math.floor(after / 100) * 100) + ' חיסכון! ');
  } else toast(s.saved > 0 ? 'נרשם. חסכת השבוע ' + fmt(s.saved) : 'נרשם. השבוע לא היה חיסכון לעומת מחיר רגיל.');
  if (UI.tab !== 'save') setTab('save');
}

function onClick(e) {
  const tab = e.target.closest('.tab');
  if (tab) { setTab(tab.dataset.tab); return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const inOnb = !$('#onb').hidden;
  if (act === 'coverGo') {
    if (S.onboarded) enterApp(); else startOnboarding();
  } else if (act === 'onbNext') {
    if (UI.onbStep < 2) showOnbStep(UI.onbStep + 1); else finishOnboarding();
  } else if (act === 'onbBack') {
    if (UI.onbStep > 0) showOnbStep(UI.onbStep - 1);
  } else if (act === 'step') {
    const k = el.dataset.k, [lo, hi] = k === 'people' ? PEOPLE : NIGHTS;
    S[k] = Math.min(hi, Math.max(lo, S[k] + Number(el.dataset.d)));
    syncSettings();
    if (!inOnb) replan();
  } else if (act === 'pref') {
    const k = el.dataset.k;
    S[k] = !S[k];
    syncSettings();
    if (inOnb) return;
    if (k === 'staples') { persist(); renderAll(); } else replan();
  } else if (act === 'store') {
    S.store = el.dataset.store;
    persist();
    syncSettings();
    if (!inOnb) renderAll();
  } else if (act === 'reroll') {
    replan();
  } else if (act === 'rerollHome') {
    replan();
    setTab('menu');
    toast('בניתי תפריט שמנצל את מה שיש בבית.');
  } else if (act === 'openSettings') {
    openSheet('הגדרות התפריט', $('#tpl-settings').innerHTML, el);
  } else if (act === 'closeSheet') {
    closeSheet();
  } else if (act === 'recipe') {
    if (e.target.closest('.swap')) return;
    recipeSheet(Number(el.dataset.i));
  } else if (act === 'cook') {
    cookSheet(Number(el.dataset.i), 0);
  } else if (act === 'cookStep') {
    cookSheet(UI.cookId, Math.max(0, UI.cook + Number(el.dataset.d)));
  } else if (act === 'swap') {
    e.stopPropagation();
    const i = Number(el.dataset.i);
    const r = swapMeal(S.plan, i, S);
    if (!r) { toast('אין עוד מנות שמתאימות להעדפות שלך.'); return; }
    const card = $('#meal-' + i) || $('.today');
    if (card && !CALM) card.classList.add('flip');
    const apply = () => {
      S.plan = r.ids; S.checked = []; UI.celebrated = false;
      persist(); renderAll();
      if (UI.sheet) recipeSheet(i);
      toast(r.fit ? 'הוחלף ל' + RMAP[r.ids[i]].n : 'אין החלפה בתוך התקציב. בחרתי את הזולה ביותר: ' + RMAP[r.ids[i]].n);
    };
    if (CALM || !card) apply(); else setTimeout(apply, 240);
  } else if (act === 'copy') {
    copyList();
  } else if (act === 'print') {
    savePrint();
  } else if (act === 'home') {
    setPantry(el.dataset.id, true);
    toast(ING[el.dataset.id].n + ' סומן כיש בבית ולא נספר בסכום.');
  } else if (act === 'unhome' || act === 'pantryDel') {
    setPantry(el.dataset.id, false);
  } else if (act === 'pantryAdd') {
    const iid = $('#pantrySel').value;
    if (!iid) { toast('בחר מוצר מהרשימה קודם.'); return; }
    setPantry(iid, true);
  } else if (act === 'bought') {
    recordBought();
  } else if (act === 'unbuy') {
    S.history = S.history.filter(h => h.w !== weekKey());
    persist();
    renderSavings();
    toast('הרישום של השבוע בוטל.');
  }
}

function onKey(e) {
  if (e.key === 'Escape' && UI.sheet) closeSheet();
  const tab = e.target.closest && e.target.closest('.tab');
  if (tab && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    const i = TABS.indexOf(tab.dataset.tab);
    const n = (i + (e.key === 'ArrowLeft' ? 1 : -1) + TABS.length) % TABS.length;
    setTab(TABS[n], true);
  }
}

function start(saved) {
  let d = saved && Array.isArray(saved.plan) ? saved : null;
  if (!d) {
    try { d = JSON.parse(localStorage.getItem(KEY)) || JSON.parse(localStorage.getItem('tsalahat-v1')); } catch (e) { d = null; }
  }
  if (validState(d) && d.plan.length) applyState(d);
  else { const r = makePlan(S); S.plan = r.ids; S.short = r.short; }
  syncSettings();
  renderAll();

  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  document.addEventListener('input', e => {
    if (!e.target.classList.contains('budgetRange')) return;
    S.budget = Number(e.target.value);
    $$('.budgetNum').forEach(x => { x.textContent = fmt(S.budget); });
    $$('.budgetRange').forEach(x => { if (x !== e.target) x.value = S.budget; });
    if (UI.inApp) renderStatus();
  });
  document.addEventListener('change', e => {
    if (e.target.classList.contains('budgetRange')) {
      S.budget = Number(e.target.value);
      if ($('#onb').hidden) replan(); else persist();
      return;
    }
    const id = e.target.dataset && e.target.dataset.id;
    if (id && e.target.type === 'checkbox') {
      S.checked = e.target.checked ? S.checked.concat(id) : S.checked.filter(x => x !== id);
      persist();
      renderProgress();
    }
  });

  if (S.onboarded) {
    /* חוזרים: השער מופיע לרגע ונפתח לבד. נגיעה מדלגת. */
    $('#coverBtn').textContent = 'לתפריט של השבוע';
    $('#coverHint').textContent = 'נפתח עוד רגע…';
    setTimeout(() => { if (!UI.inApp) enterApp(); }, CALM ? 0 : 1500);
  }
  connectAccount();
}

const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => snapshotState());
if (hot && hot.ready) hot.ready(start);
else start(hot && hot.data ? hot.data : null);
