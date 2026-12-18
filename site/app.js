/* ממשק: שער, שאלות פתיחה, לשוניות, חלוניות, שפות, מצב כהה, שמירה ואנימציות. הלוגיקה ב־logic.js, התרגומים ב־i18n.js */
const KEY = 'tsalahat-v2';
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const PEOPLE = [1, 8];
const NIGHTS = [3, 7];
const TABS = ['menu', 'shop', 'home', 'save'];
const SAVED_FIELDS = ['budget', 'people', 'nights', 'store', 'veg', 'gf', 'df', 'staples', 'plan', 'checked', 'short', 'pantry', 'history', 'onboarded',
  'lang', 'theme', 'allergy', 'goal', 'kosher', 'likes', 'dbl', 'custom', 'updatedAt'];
const CALM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let S = {
  budget: 350, people: 4, nights: 7, store: 'shufersal',
  veg: false, gf: false, df: false, staples: true,
  plan: [], checked: [], short: false, pantry: [], history: [], onboarded: false,
  lang: 'he', theme: 'auto', allergy: [], goal: {}, kosher: true, likes: {}, dbl: [], custom: [], updatedAt: 0,
};
const UI = { tab: 'menu', inApp: false, onbStep: 0, sheet: null, opener: null, cook: 0, cookId: null, celebrated: false, draft: null, hostTheme: '' };

/* ---------- שפה ---------- */

const L = () => (LANGS[S.lang] ? S.lang : 'he');
function t(k, v) {
  let s = (T[L()] && T[L()][k]) || T.he[k] || k;
  if (v) for (const a in v) s = s.split('{' + a + '}').join(v[a]);
  return s;
}
const esc = x => String(x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ingName = iid => (L() === 'he' ? ING[iid].n : DATA_I18N.ing[iid][L() === 'en' ? 0 : 1]);
const dayName = i => (L() === 'he' ? DAYS[i] : DATA_I18N.days[L()][i]);
const secName = i => (L() === 'he' ? SECTIONS[i] : DATA_I18N.sections[L()][i]);
const storeName = id => (L() === 'he' ? STORES.find(s => s.id === id).name : DATA_I18N.stores[L()][id]);
const kosherName = k => (L() === 'he' ? k : DATA_I18N.kosher[L()][k] || k);
function recText(id) {
  const r = RMAP[id];
  const tr = !r.custom && L() !== 'he' && DATA_I18N.rec[id] && DATA_I18N.rec[id][L()];
  return tr ? { n: tr[0], steps: tr.slice(1) } : { n: r.n, steps: r.steps || [] };
}
const extraName = x => (typeof x === 'string' ? x : x[L()] || x.he);

const fmt = n => {
  const r = Math.round(n * 10) / 10;
  return (r < 0 ? '−' : '') + '₪' + (Number.isInteger(r) ? Math.abs(r) : Math.abs(r).toFixed(1));
};
const money = n => '<bdi class="num">' + fmt(n) + '</bdi>';
const hasReal = (id = S.store) => chainReal(id);
const anyReal = () => STORES.some(s => chainReal(s.id));
const UN = () => DATA_I18N.units[L()];

function sizeTxt(x, u) {
  const un = UN();
  if (u === 'ml') return x >= 1000 ? (x / 1000) + ' ' + un.l : x + ' ' + un.ml;
  return x >= 1000 ? (x / 1000) + ' ' + un.kg : x + ' ' + un.g;
}
function gramsTxt(g) { return g >= 1000 ? (g / 1000) + ' ' + UN().kg : g + ' ' + UN().g; }

/* כמות בשורת קנייה */
function qtyTxt(l) {
  if (l.extra) return '';
  if (L() === 'he') return l.qty;
  const q = l.qp;
  if (q.m === 'kg') return gramsTxt(q.grams);
  if (q.u === 'pcs') {
    const w = DATA_I18N.pcs[L()][l.id] || '';
    return q.size === 1 ? q.packs + ' ' + w : q.packs + ' × ' + q.size + ' ' + w;
  }
  return q.packs + ' × ' + sizeTxt(q.size, q.u);
}

/* כמות במתכון */
function amountTxt(iid, a, mult) {
  const g = ING[iid];
  const x = (a * S.people * mult) / 4;
  if (g.m === 'kg') return gramsTxt(Math.max(10, Math.round(x / 10) * 10));
  if (g.u === 'pcs') {
    const n = Math.max(1, Math.round(x));
    return n + ' ' + (L() === 'he' ? g.pu : DATA_I18N.pcs[L()][iid] || '');
  }
  return Math.max(1, Math.round(x)) + ' ' + (g.u === 'ml' ? UN().ml : UN().g);
}

/* תיאור מבצע */
function promoTxt(l) {
  if (!l.promoObj) return '';
  if (L() === 'he') return l.promo;
  const p = l.promoObj, kg = ING[l.id].m === 'kg';
  let s = kg ? t('dealKg', { x: fmt(p.p) }) + (p.min ? t('dealFromKg', { m: p.min }) : '')
    : p.min > 1 ? t('dealPack', { m: p.min, x: fmt(p.p * p.min) }) : t('dealOne', { x: fmt(p.p) });
  if (/מעל ₪100/.test(p.d || '')) s += t('dealCond');
  if (p.until) { const [, m, d] = p.until.split('-'); s += t('dealUntil', { d: Number(d) + '.' + Number(m) }); }
  return s;
}

function applyLang() {
  const lg = LANGS[L()];
  document.documentElement.lang = L();
  document.documentElement.dir = lg.dir;
  document.title = t('appName');
  $$('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  $$('[data-ta]').forEach(e => { e.setAttribute('aria-label', t(e.dataset.ta)); });
  $$('[data-tp]').forEach(e => { e.setAttribute('placeholder', t(e.dataset.tp)); });
  ($('#langShort') || $('#langBtn')).textContent = lg.short;
}

/* ---------- מראה: בהיר / כהה / אוטומטי ---------- */

function applyTheme() {
  const r = document.documentElement;
  if (S.theme === 'light' || S.theme === 'dark') r.dataset.theme = S.theme;
  else if (UI.hostTheme) r.dataset.theme = UI.hostTheme;
  else r.removeAttribute('data-theme');
  const dark = r.dataset.theme === 'dark' || (!r.dataset.theme && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  $('#themeBtn').innerHTML = dark
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  $('#themeBtn').setAttribute('aria-label', t('theme') + ': ' + t(S.theme === 'dark' ? 'themeDark' : S.theme === 'light' ? 'themeLight' : 'themeAuto'));
}

/* ---------- איורים ---------- */

const ICON = {
  tomato: 'tomato', crushed: 'tomato', tomatopaste: 'tomato', cucumber: 'cucumber', onion: 'onion', potato: 'potato', sweetpotato: 'potato',
  carrot: 'carrot', peascarrots: 'carrot', pepper: 'pepper', eggplant: 'eggplant', zucchini: 'zucchini', greenbeans: 'zucchini', lemon: 'lemon', garlic: 'garlic',
  mushroom: 'mushroom', spinach: 'leaf', parsley: 'leaf', chickenBreast: 'drumstick', thighs: 'drumstick',
  drumsticks: 'drumstick', pargiyot: 'drumstick', beef: 'meat', salmon: 'fish', musht: 'fish', tuna: 'fish',
  eggs: 'egg', feta: 'cheese', mozz: 'cheese', cream: 'cheese', tahini: 'bowl', rice: 'rice', couscous: 'rice', bulgur: 'rice', corn: 'bowl',
  petitim: 'rice', pasta: 'pasta', lentils: 'bowl', chickpeas: 'bowl', pita: 'pita', breadcrumbs: 'pita', flour: 'pita',
};
const RANK = ['drumstick', 'meat', 'fish', 'egg', 'cheese', 'pasta', 'rice', 'pita', 'bowl', 'eggplant', 'mushroom', 'pepper', 'zucchini', 'tomato', 'carrot', 'potato', 'leaf', 'cucumber', 'lemon', 'onion', 'garlic'];
const PLATE = { 'עוף': '#F6E7C8', 'בקר': '#F3D9D3', 'דג': '#D7EAF2', 'ביצים': '#FBF0C9', 'פסטה': '#F7E7BF', 'קטניות': '#EFE0CB', 'ירקות': '#DCEFD6' };

function icons(r) {
  const set = [];
  for (const [iid] of r.ing) { const ic = ICON[iid]; if (ic && !set.includes(ic)) set.push(ic); }
  return set.sort((a, b) => RANK.indexOf(a) - RANK.indexOf(b)).slice(0, 3);
}
function plate(r, cls = '') {
  const ics = icons(r);
  return `<span class="plate${ics.length === 1 ? ' one' : ''} ${cls}" style="--plate:${PLATE[r.g] || '#F6E7C8'}" aria-hidden="true">${ics.map(i => `<svg><use href="#i-${i}"/></svg>`).join('')}</span>`;
}
const ingIcon = iid => (ICON[iid] ? `<svg class="ic" aria-hidden="true"><use href="#i-${ICON[iid]}"/></svg>` : '');

/* טבעת אחוזי חלבון/שומן/פחמימות */
function macroRing(n, size = 120) {
  const m = macroShare(n), R = 15.9, C = 2 * Math.PI * R;
  const seg = [['p', 'var(--teal)'], ['f', 'var(--tag)'], ['c', 'var(--accent)']];
  let off = 0;
  const arcs = seg.map(([k, col]) => {
    const len = C * m[k] / 100;
    const a = `<circle class="arc" r="${R}" cx="18" cy="18" fill="none" stroke="${col}" stroke-width="5" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" />`;
    off += len; return a;
  }).join('');
  return `<svg class="ring2" viewBox="0 0 36 36" width="${size}" height="${size}" role="img" aria-label="${t('protein')} ${m.p}%, ${t('fat')} ${m.f}%, ${t('carbs')} ${m.c}%">
    <circle r="${R}" cx="18" cy="18" fill="none" stroke="var(--line)" stroke-width="5"/><g transform="rotate(-90 18 18)">${arcs}</g>
    <text x="18" y="18" text-anchor="middle" class="rk">${n.kcal}</text><text x="18" y="23" text-anchor="middle" class="rl">${t('kcal')}</text></svg>`;
}
function nutritionBlock(id) {
  const n = nutritionOf(id), m = macroShare(n);
  const row = (k, g, pct, col) => `<li><i style="background:${col}"></i><span>${t(k)}</span><b class="num">${g} ${t('g')}</b><span class="pct num">${pct}%</span></li>`;
  return `<div class="nutri">${macroRing(n)}<div class="nutriText"><p class="lbl">${t('perServing')}</p><ul class="macros">
    ${row('protein', n.p, m.p, 'var(--teal)')}${row('fat', n.f, m.f, 'var(--tag)')}${row('carbs', n.c, m.c, 'var(--accent)')}</ul>
    <p class="fine">${t('nutrNote')}</p></div></div>`;
}

/* ---------- תנועה ---------- */

function countUp(el, to) {
  if (!el) return;
  const from = Number(el.dataset.v);
  el.dataset.v = to;
  if (CALM || !isFinite(from) || from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = now => {
    const k = Math.min(1, (now - t0) / 450), e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(Math.round((from + (to - from) * e) * 10) / 10);
    if (k < 1 && Number(el.dataset.v) === to) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function entrance(el) {
  if (!el || CALM) return;
  Array.from(el.children).forEach((c, i) => c.style.setProperty('--i', i));
  el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
}
function confetti() {
  if (CALM) return;
  const cv = $('#confetti');
  cv.hidden = false;
  const ctx = cv.getContext('2d');
  const W = cv.width = innerWidth * devicePixelRatio, H = cv.height = innerHeight * devicePixelRatio;
  const cols = ['#FFD43B', '#0B7F78', '#D93A1A', '#3C9A4B', '#F08A24'];
  const ps = Array.from({ length: 130 }, () => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.35, vx: (Math.random() - 0.5) * 18 * devicePixelRatio,
    vy: (-Math.random() * 16 - 6) * devicePixelRatio, s: (5 + Math.random() * 6) * devicePixelRatio,
    r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: cols[Math.floor(Math.random() * cols.length)],
  }));
  const t0 = performance.now();
  const tick = now => {
    const k = (now - t0) / 1700;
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

const Acc = { db: null, ref: null, ready: false, busy: false, again: false, timer: 0, name: '', mode: 'local', key: 'acctLocal' };

function snapshotState() {
  const o = {};
  for (const k of SAVED_FIELDS) o[k] = JSON.parse(JSON.stringify(S[k]));
  return o;
}
function setAcct(mode, key) {
  Acc.mode = mode; Acc.key = key;
  $('#acct').dataset.mode = mode;
  $('#acctText').textContent = (key === 'acctSaved' && Acc.name ? t('acctHello', { x: Acc.name }) : '') + t(key);
}
function persist() {
  S.updatedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(snapshotState())); } catch (e) { /* אין אחסון */ }
  if (!Acc.ready) return;
  clearTimeout(Acc.timer);
  Acc.timer = setTimeout(saveRemote, 700);
}
async function saveRemote() {
  if (Acc.busy) { Acc.again = true; return; }
  Acc.busy = true;
  try { await Acc.ref.set(snapshotState()); setAcct('account', 'acctSaved'); } catch (e) { setAcct('error', 'acctFail'); }
  Acc.busy = false;
  if (Acc.again) { Acc.again = false; saveRemote(); }
}
function validState(d) {
  return d && Array.isArray(d.plan) && STORES.some(s => s.id === d.store);
}
function applyState(d) {
  for (const k of SAVED_FIELDS) if (k in d) S[k] = JSON.parse(JSON.stringify(d[k]));
  S.pantry = (S.pantry || []).filter(iid => ING[iid]);
  S.history = Array.isArray(S.history) ? S.history : [];
  S.custom = Array.isArray(S.custom) ? S.custom : [];
  S.allergy = Array.isArray(S.allergy) ? S.allergy : [];
  S.dbl = Array.isArray(S.dbl) ? S.dbl : [];
  S.likes = S.likes && typeof S.likes === 'object' ? S.likes : {};
  S.goal = S.goal && typeof S.goal === 'object' ? S.goal : {};
  if (S.kosher === undefined) S.kosher = true;
  if (!LANGS[S.lang]) S.lang = 'he';
  if (d.plan && d.plan.length && d.onboarded === undefined) S.onboarded = true;
  registerCustom(S.custom);
  S.plan = S.plan.filter(id => RMAP[id]);
}
async function connectAccount() {
  const use = window.claude && window.claude.use;
  if (!use) { setAcct('local', 'acctLocal'); return; }
  setAcct('local', 'acctConnecting');
  const giveUp = setTimeout(() => { if (!Acc.ready) setAcct('local', 'acctNoConn'); }, 10000);
  try {
    const [user, db] = await Promise.all([use('user'), use('db')]);
    if (!user || !db) { clearTimeout(giveUp); setAcct('local', 'acctSignIn'); return; }
    const id = await user.id();
    try { const ps = await user.profiles([id]); Acc.name = (ps && ps[id] && ps[id].name) || ''; } catch (e) { Acc.name = ''; }
    Acc.db = db;
    Acc.ref = db.doc('data/users/' + id + '/state');
    const snap = await Acc.ref.get();
    clearTimeout(giveUp);
    if (snap.exists) {
      const d = snap.data();
      if (validState(d) && (d.updatedAt || 0) >= (S.updatedAt || 0)) {
        applyState(d);
        try { localStorage.setItem(KEY, JSON.stringify(snapshotState())); } catch (e) { /* ממשיכים */ }
        relabel();
        if (S.onboarded && !UI.inApp && $('#onb').hidden) enterApp();
      }
      Acc.ready = true;
      if ((d.updatedAt || 0) < (S.updatedAt || 0)) saveRemote();
    } else if (snap.metadata && snap.metadata.fromCache) {
      setAcct('local', 'acctNoConn');
      return;
    } else { Acc.ready = true; saveRemote(); }
    setAcct('account', 'acctSaved');
  } catch (e) {
    clearTimeout(giveUp);
    setAcct('error', 'acctConnFail');
  }
}

/* ---------- עזר ---------- */

let tt;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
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

/* ---------- הגדרות ---------- */

const PREFS = [['veg', 'prefVeg'], ['gf', 'prefGf'], ['df', 'prefDf'], ['staples', 'prefStaples']];
const ALLERGIES = [['sesame', 'alSesame'], ['egg', 'alEgg'], ['fish', 'alFish'], ['soy', 'alSoy']];
const GOALS = [['protein', 'goalProtein'], ['light', 'goalLight']];

function syncSettings() {
  $$('.budgetNum').forEach(e => { e.textContent = fmt(S.budget); });
  $$('.budgetRange').forEach(e => { e.value = S.budget; });
  $$('.peopleVal').forEach(e => { e.textContent = S.people; });
  $$('.nightsVal').forEach(e => { e.textContent = S.nights; });
  $$('[data-act="step"]').forEach(b => {
    const v = S[b.dataset.k], [lo, hi] = b.dataset.k === 'people' ? PEOPLE : NIGHTS;
    b.disabled = Number(b.dataset.d) > 0 ? v >= hi : v <= lo;
  });
  const chip = (act, k, label, on, extra = '') => `<button class="chip" data-act="${act}" data-k="${k}" aria-pressed="${!!on}"${extra}>${label}</button>`;
  $$('.storeChips').forEach(c => { c.innerHTML = STORES.map(s => chip('store', s.id, storeName(s.id), s.id === S.store)).join(''); });
  $$('.prefChips').forEach(c => { c.innerHTML = PREFS.map(([k, n]) => chip('pref', k, t(n), S[k])).join('') + chip('pref', 'kosher', t('kosherOnly'), S.kosher); });
  $$('.allergyChips').forEach(c => { c.innerHTML = ALLERGIES.map(([k, n]) => chip('allergy', k, t(n), S.allergy.includes(k))).join(''); });
  $$('.goalChips').forEach(c => { c.innerHTML = GOALS.map(([k, n]) => chip('goal', k, t(n), S.goal[k])).join(''); });
  $$('.themeChips').forEach(c => { c.innerHTML = [['auto', 'themeAuto'], ['light', 'themeLight'], ['dark', 'themeDark']].map(([k, n]) => chip('theme', k, t(n), S.theme === k)).join(''); });
  $$('.langChips').forEach(c => { c.innerHTML = Object.entries(LANGS).map(([k, v]) => chip('lang', k, v.label, S.lang === k, ` lang="${k}"`)).join(''); });
  $('#coverPrice').textContent = fmt(S.budget);
}

/* ---------- רינדור: תפריט ---------- */

function renderStamp() {
  if (anyReal()) {
    const d = new Date(PRICES.updated), loc = LANGS[L()].locale;
    const real = STORES.filter(s => chainReal(s.id)), missing = STORES.filter(s => !chainReal(s.id));
    $('#priceStamp').textContent = t('pricesFrom', { d: d.toLocaleDateString(loc, { day: 'numeric', month: 'numeric' }) });
    $('#footer').textContent = t('footer', { d: d.toLocaleDateString(loc), b: real.map(s => storeName(s.id) + ' ' + PRICES.chains[s.id].branch).join(' · ') }) +
      (missing.length ? t('footerMissing', { x: missing.map(s => storeName(s.id)).join(', ') }) : '');
  } else {
    $('#priceStamp').textContent = t('demoPrices');
    $('#footer').textContent = t('footerDemo');
  }
}

function renderStatus() {
  const b = basketNow();
  const left = Math.round((S.budget - b.total) * 10) / 10, over = left < 0;
  countUp($('#totalNum'), b.total);
  $('#statusLine').innerHTML = over ? t('over', { x: money(-left) }) : t('left', { x: money(left), y: money(S.budget) });
  const n = Math.max(1, S.plan.length);
  const extra = [];
  if (b.promoSaved > 0) extra.push(t('promoSaves', { x: money(b.promoSaved) }));
  if (b.homeValue > 0) extra.push(t('fromHome', { x: money(b.homeValue) }));
  $('#statusSub').innerHTML = over ? t('overSub') : t('perHead', { x: money(b.total / (S.people * n)) }) + (extra.length ? ' · ' + extra.join(' · ') : '');
  $('#bar').classList.toggle('over', over);
  requestAnimationFrame(() => { $('#barFill').style.width = Math.min(100, Math.round((b.total / S.budget) * 100)) + '%'; });
  const note = $('#notice');
  if (S.plan.length === 0) { note.hidden = false; note.textContent = t('noMeals'); }
  else if (S.short) { note.hidden = false; note.textContent = t('shortPlan', { n: S.plan.length }); }
  else note.hidden = true;
  if (S.plan.length) {
    const ns = S.plan.map(nutritionOf);
    const k = Math.round(ns.reduce((a, x) => a + x.kcal, 0) / ns.length), p = Math.round(ns.reduce((a, x) => a + x.p, 0) / ns.length);
    $('#avgLine').textContent = t('avgDay', { k, p });
  } else $('#avgLine').textContent = '';
}

function badges(id, b) {
  const deals = mealPromos(id, S, b).map(ingName);
  const home = mealUsesHome(id, S).map(ingName);
  return (deals.length ? `<span class="badge deal">${esc(t('dealBadge', { x: deals.join(', ') }))}</span>` : '') +
    (home.length ? `<span class="badge home">${esc(t('homeBadge', { x: home.join(', ') }))}</span>` : '') +
    (S.dbl.includes(id) ? `<span class="badge dbl">${t('doubleBadge')}</span>` : '') +
    (RMAP[id].kosher === false ? `<span class="badge nk">${kosherName('לא כשר')}</span>` : '') +
    (S.likes[id] === 1 ? `<span class="badge like" aria-label="${t('like')}">♥</span>` : '');
}
const SWAP_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/></svg>';
const shabbat = i => (i === 5 && S.plan.length >= 6 ? ' · ' + t('shabbatEve') : '');

function renderMenu() {
  const b = basketNow();
  const ti = todayIndex(), isToday = new Date().getDay() === ti;
  if (S.plan.length) {
    const id = S.plan[ti], r = RMAP[id], tx = recText(id), n = nutritionOf(id), bd = badges(id, b);
    $('#todayBox').innerHTML = `<article class="today">
      <span class="when">${isToday ? t('today') : t('nextUp')} · ${dayName(ti)}${shabbat(ti)}</span>
      <h3>${esc(tx.n)}</h3>
      <p class="meta">${t('minutes', { n: r.t })} · ${kosherName(r.k)} · ${t('about', { x: money(mealCost(id, S, b)) })}</p>
      <p class="meta">${t('kcalShort', { n: n.kcal })} · ${t('proteinShort', { n: n.p })}</p>
      ${plate(r)}
      ${bd ? `<div class="badges" style="grid-column:1/-1">${bd}</div>` : ''}
      <div class="acts">
        <button class="btn cook" data-act="cook" data-id="${id}">${t('cookNow')}</button>
        <button class="btn ghost" data-act="recipe" data-id="${id}" data-i="${ti}">${t('ingredients')}</button>
        <button class="btn ghost" data-act="swap" data-i="${ti}" aria-label="${esc(t('swapAria', { d: dayName(ti) }))}">${SWAP_SVG}</button>
      </div></article>`;
  } else $('#todayBox').innerHTML = '';
  $('#meals').innerHTML = S.plan.map((id, i) => {
    if (i === ti) return '';
    const r = RMAP[id], tx = recText(id), n = nutritionOf(id), bd = badges(id, b);
    return `<li class="meal" data-act="recipe" data-id="${id}" data-i="${i}" id="meal-${i}">
      ${plate(r)}
      <div class="mealMain">
        <span class="day">${dayName(i)}${shabbat(i)}</span>
        <h3>${esc(tx.n)}</h3>
        <span class="mealSub">${t('minutes', { n: r.t })} · ≈ ${money(mealCost(id, S, b))} · ${t('kcalShort', { n: n.kcal })} · ${t('proteinShort', { n: n.p })}</span>
        ${bd ? `<div class="badges">${bd}</div>` : ''}
      </div>
      <button class="swap" data-act="swap" data-i="${i}" aria-label="${esc(t('swapAria', { d: dayName(i) }))}">${SWAP_SVG}</button>
    </li>`;
  }).join('');
  renderFavDeals();
}

/* מנות אהובות שיש בהן מרכיב במבצע השבוע */
function renderFavDeals() {
  const fav = Object.keys(S.likes).filter(id => S.likes[id] === 1 && RMAP[id]);
  const rows = fav.map(id => {
    const deal = Array.from(new Set(RMAP[id].ing.map(([iid]) => iid))).filter(iid => !(S.staples && ING[iid].st) && priceInfo(iid, S.store).promos.length);
    return deal.length ? { id, deal } : null;
  }).filter(Boolean).slice(0, 4);
  $('#favDeals').hidden = !rows.length;
  $('#favDeals').innerHTML = rows.length ? `<p class="lbl">${t('favDeals')}</p>` + rows.map(x =>
    `<button class="favRow" data-act="recipe" data-id="${x.id}">${plate(RMAP[x.id], 'mini')}<span>${esc(t('favDealsLine', { x: recText(x.id).n, y: x.deal.map(ingName).join(', ') }))}</span></button>`).join('') : '';
}

/* ---------- רינדור: קניות ---------- */

function renderCompare() {
  const rows = STORES.map(s => ({ s, t: basket(S.plan, S, s.id).total, real: chainReal(s.id) }));
  const pool = rows.some(r => r.real) ? rows.filter(r => r.real) : rows;
  const min = Math.min(...pool.map(r => r.t));
  $('#compare').innerHTML = rows.map(({ s, t: tot, real }) => {
    let note;
    if (pool !== rows && !real) note = `<span class="storeNote">${t('estimated')}</span>`;
    else if (tot === min) note = `<span class="storeNote good">${pool.length > 1 ? t('cheapest') : t('realPrice')}</span>`;
    else note = `<span class="storeNote">+${money(tot - min)}</span>`;
    return `<button class="store" data-act="store" data-k="${s.id}" aria-pressed="${s.id === S.store}">
      <span class="storeName">${storeName(s.id)}</span><span class="storeTotal">${real || pool === rows ? '' : '≈'}${money(tot)}</span>${note}</button>`;
  }).join('');
}

/* מוצרים נוספים ממתכונים משלי (בלי מחיר) */
function extraLines() {
  const names = [];
  for (const id of S.plan) for (const x of (RMAP[id].extras || [])) { const nm = extraName(x); if (!names.includes(nm)) names.push(nm); }
  return names.map(nm => ({ id: 'x-' + nm, name: nm, s: 8, extra: true, cost: 0 }));
}

function itemHTML(l) {
  const sub = [qtyTxt(l), l.item ? esc(l.item) : ''].filter(Boolean).join(' · ');
  const pr = promoTxt(l);
  const price = l.extra ? `<span class="fine">${t('noPrice')}</span>` : l.promo ? `${money(l.cost)}<s>${fmt(l.reg)}</s>` : money(l.cost);
  const nm = l.extra ? esc(l.name) : ingName(l.id);
  return `<li class="item">
    <input type="checkbox" id="chk-${esc(l.id)}" data-id="${esc(l.id)}" ${S.checked.includes(l.id) ? 'checked' : ''}>
    <label for="chk-${esc(l.id)}"><span>${nm}</span>${sub ? `<span class="iqty">${sub}</span>` : ''}${pr ? `<span class="ideal">${esc(pr)}</span>` : ''}</label>
    <span class="iside"><span class="iprice">${price}</span>
      ${l.extra ? '' : `<button class="ihome" data-act="home" data-id="${l.id}" aria-label="${esc(t('haveHomeAria', { x: nm }))}">${t('haveHome')}</button>`}</span></li>`;
}

function buyLines(b = basketNow()) { return b.lines.filter(l => !l.home).concat(extraLines()); }

function renderList() {
  const b = basketNow();
  const buy = buyLines(b), home = b.lines.filter(l => l.home);
  let html = SECTIONS.map((_, si) => {
    const ls = buy.filter(l => l.s === si).sort((a, c) => (a.extra ? a.name : ingName(a.id)).localeCompare(c.extra ? c.name : ingName(c.id), L()));
    return ls.length ? `<div class="sec"><h3><span>${secName(si)}</span><span class="num">${ls.length}</span></h3><ul class="items">${ls.map(itemHTML).join('')}</ul></div>` : '';
  }).join('');
  if (home.length) {
    html += `<div class="sec homeSec"><h3><span>${t('homeSection')}</span><span class="num">${home.length}</span></h3>
      <ul class="items">${home.map(l => `<li class="item"><span>${ingName(l.id)} <span class="iqty">${qtyTxt(l)}</span></span>
        <button class="ihome" data-act="unhome" data-id="${l.id}">${t('backToList')}</button></li>`).join('')}</ul></div>`;
  }
  $('#list').innerHTML = html;
  countUp($('#listTotal'), b.total);
  $('#totalStore').textContent = storeName(S.store);
  const parts = [S.staples ? t('staplesNote') : t('staplesIn')];
  if (hasReal() && b.realCount < b.count) parts.push(t('missingPrices', { n: b.count - b.realCount }));
  if (!hasReal()) parts.push(t('estimatedChain', { x: storeName(S.store) }));
  $('#fine').textContent = parts.join(' ');
  renderProgress(buy);
}

function renderProgress(buy = buyLines()) {
  const ids = new Set(buy.map(l => l.id));
  const done = S.checked.filter(id => ids.has(id)).length, n = buy.length;
  $('#progressTxt').textContent = n ? t('checked', { d: done, n }) : t('emptyList');
  $('#progressSub').textContent = n && done < n ? t('itemsLeft', { n: n - done }) : '';
  $('#ringFg').style.strokeDashoffset = String(138.2 * (1 - (n ? done / n : 0)));
  const all = n > 0 && done === n;
  $('#doneBox').hidden = !all;
  if (all) {
    const s = savingsFor(S.plan, S);
    $('#doneTxt').innerHTML = s.saved > 0 ? t('allDoneSave', { x: money(s.saved) }) : t('allDoneNo');
    if (!UI.celebrated) { UI.celebrated = true; confetti(); }
  }
  $('#shopCount').hidden = !(n - done);
  $('#shopCount').textContent = n - done;
}

/* ---------- רינדור: בבית ---------- */

function ingOptions(exclude = new Set(), selected = '') {
  return SECTIONS.map((_, si) => {
    const items = Object.keys(ING).filter(iid => ING[iid].s === si && (!exclude.has(iid) || iid === selected))
      .sort((a, b) => ingName(a).localeCompare(ingName(b), L()));
    return items.length ? `<optgroup label="${secName(si)}">${items.map(iid => `<option value="${iid}"${iid === selected ? ' selected' : ''}>${ingName(iid)}</option>`).join('')}</optgroup>` : '';
  }).join('');
}

function renderPantry() {
  const have = new Set(S.pantry);
  const stap = Object.keys(ING).filter(k => ING[k].st);
  $('#pantrySel').innerHTML = `<option value="">${t('pick')}</option>` + ingOptions(new Set([...have, ...stap]));
  $('#pantryList').innerHTML = S.pantry.length
    ? S.pantry.map(iid => `<button class="pchip" data-act="pantryDel" data-id="${iid}" aria-label="${esc(t('removeHome', { x: ingName(iid) }))}">${ingIcon(iid)}${ingName(iid)}<span class="x" aria-hidden="true">×</span></button>`).join('')
    : `<p class="empty">${t('homeEmpty')}</p>`;
  $('#useHomeBtn').disabled = !S.pantry.length;
  $('#homeCount').hidden = !S.pantry.length;
  $('#homeCount').textContent = S.pantry.length;
  renderCookable();
  renderMyRecipes();
}

function renderCookable() {
  const box = $('#cookList');
  if (!S.pantry.length) { box.innerHTML = `<p class="empty">${t('cookNone')}</p>`; return; }
  const list = cookable(S);
  const ready = list.filter(x => !x.missing.length);
  const near = list.filter(x => x.missing.length && x.missing.length <= 2).slice(0, 6);
  const row = x => {
    const r = RMAP[x.id], n = nutritionOf(x.id);
    return `<li class="meal" data-act="recipe" data-id="${x.id}">${plate(r)}
      <div class="mealMain"><h3>${esc(recText(x.id).n)}</h3>
      <span class="mealSub">${t('minutes', { n: r.t })} · ${t('kcalShort', { n: n.kcal })}</span>
      <div class="badges"><span class="badge ${x.missing.length ? 'deal' : 'home'}">${x.missing.length ? esc(t('cookMissing', { x: x.missing.map(ingName).join(', ') })) : t('cookReady')}</span></div></div></li>`;
  };
  box.innerHTML = (ready.length ? `<ol class="meals">${ready.slice(0, 8).map(row).join('')}</ol>` : `<p class="empty">${t('cookNoneReady')}</p>`) +
    (near.length ? `<ol class="meals" style="margin-top:10px">${near.map(row).join('')}</ol>` : '');
}

function renderMyRecipes() {
  $('#myList').innerHTML = S.custom.length
    ? `<ol class="meals">${S.custom.map(c => RMAP[c.id] ? `<li class="meal" data-act="recipe" data-id="${c.id}">${plate(RMAP[c.id])}<div class="mealMain"><h3>${esc(c.n)}</h3><span class="mealSub">${t('minutes', { n: RMAP[c.id].t })} · ${kosherName(RMAP[c.id].k)}</span></div></li>` : '').join('')}</ol>`
    : '';
}

/* ---------- רינדור: חיסכון ---------- */

function renderChart() {
  const h = (S.history || []).slice().sort((a, b) => a.w.localeCompare(b.w)).slice(-8);
  if (!h.length) { $('#chartBox').innerHTML = `<p class="empty">${t('chartEmpty')}</p>`; return; }
  const W = 320, H = 170, padB = 24, padT = 22, bw = Math.min(30, (W - 20) / h.length - 10);
  const max = Math.max(10, ...h.map(x => Math.abs(x.saved))), step = (W - 20) / h.length, y0 = H - padB;
  const rtl = LANGS[L()].dir === 'rtl';
  const bars = h.map((x, i) => {
    const v = Math.max(0, x.saved), bh = Math.max(3, (v / max) * (H - padB - padT));
    const cx = rtl ? W - 10 - step * (i + 0.5) : 10 + step * (i + 0.5);
    const [, mm, dd] = x.w.split('-');
    return `<rect class="b${x.saved <= 0 ? ' neg' : ''}" x="${cx - bw / 2}" y="${y0 - bh}" width="${bw}" height="${bh}" rx="6" style="animation-delay:${i * 60}ms"/>
      <text x="${cx}" y="${y0 - bh - 6}" text-anchor="middle">${x.saved > 0 ? '₪' + Math.round(x.saved) : '0'}</text>
      <text x="${cx}" y="${H - 6}" text-anchor="middle">${Number(dd)}.${Number(mm)}</text>`;
  }).join('');
  $('#chartBox').innerHTML = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('chartAria')}"><line class="grid" x1="0" x2="${W}" y1="${y0}" y2="${y0}"/>${bars}</svg>`;
}

function renderSavings() {
  const s0 = savingsTotals(S.history);
  countUp($('#saveMonth'), Math.max(0, s0.month));
  countUp($('#saveAll'), Math.max(0, s0.all));
  $('#saveAllLbl').textContent = s0.weeks ? (s0.weeks === 1 ? t('inWeek') : t('inWeeks', { n: s0.weeks })) : t('sinceStart');
  const multi = STORES.filter(x => chainReal(x.id)).length > 1;
  $('#saveNote').textContent = (multi ? t('saveDefMulti') : t('saveDefOne')) + (hasReal() ? '' : ' ' + t('estimatedChain', { x: storeName(S.store) }));
  renderChart();
  const s = savingsFor(S.plan, S), rec = S.history.find(h => h.w === weekKey());
  const parts = [s.saved > 0 ? t('weekSaves', { x: money(s.saved) }) : t('weekNoSave')];
  if (rec) parts.push(t('weekRecorded', { x: money(rec.saved) }));
  $('#weekSave').innerHTML = parts.join(' · ') + '.';
  $('#boughtBtn').textContent = rec ? t('updateWeek') : t('boughtWeek');
  $('#unbuyBtn').hidden = !rec;
}

function renderShare() { $('#waLink').href = 'https://wa.me/?text=' + encodeURIComponent(listText()); }

function renderAll() {
  renderStamp(); renderStatus(); renderMenu(); renderCompare(); renderList(); renderPantry(); renderSavings(); renderShare();
  setAcct(Acc.mode, Acc.key);
}

/* ---------- לשוניות ---------- */

function setTab(name, focus) {
  const from = TABS.indexOf(UI.tab), to = TABS.indexOf(name);
  const rtl = LANGS[L()].dir === 'rtl';
  UI.tab = name;
  TABS.forEach(tb => {
    const p = $('#p-' + tb), on = tb === name;
    $('#t-' + tb).setAttribute('aria-selected', String(on));
    $('#t-' + tb).tabIndex = on ? 0 : -1;
    p.hidden = !on;
    if (on && from !== to) {
      p.classList.remove('fromLeft', 'fromRight'); void p.offsetWidth;
      p.classList.add((to > from) === rtl ? 'fromLeft' : 'fromRight');
    }
  });
  $('#tabPill').style.transform = 'translateX(' + ((rtl ? -1 : 1) * to * 100) + '%)';
  if (focus) $('#t-' + name).focus();
  if (from !== to) window.scrollTo({ top: 0, behavior: CALM ? 'auto' : 'smooth' });
  if (name === 'save') renderChart();
}

/* ---------- חלוניות ---------- */

function openSheet(title, html, opener) {
  if (!UI.sheet) UI.opener = opener || document.activeElement;
  $('#sheetTitle').textContent = title;
  $('#sheetBody').innerHTML = html;
  const sh = $('#sheet'), bk = $('#sheetBack');
  sh.hidden = false; bk.hidden = false;
  requestAnimationFrame(() => { sh.classList.add('on'); bk.classList.add('on'); });
  syncSettings();
  if (!UI.sheet) setTimeout(() => sh.querySelector('.iconBtn').focus(), 50);
  UI.sheet = true;
  sh.scrollTop = 0;
}
function closeSheet() {
  if (!UI.sheet) return;
  const sh = $('#sheet'), bk = $('#sheetBack');
  sh.classList.remove('on'); bk.classList.remove('on');
  UI.sheet = null; UI.draft = null;
  setTimeout(() => { if (!UI.sheet) { sh.hidden = true; bk.hidden = true; $('#sheetBody').innerHTML = ''; } }, CALM ? 0 : 380);
  if (UI.opener && UI.opener.focus && document.contains(UI.opener)) UI.opener.focus();
}

function settingsSheet(opener) {
  openSheet(t('settings'), $('#tpl-settings').innerHTML, opener);
  UI.sheetKind = 'settings';
  $$('#sheetBody [data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  $$('#sheetBody [data-ta]').forEach(e => { e.setAttribute('aria-label', t(e.dataset.ta)); });
}

function recipeSheet(id, planIdx) {
  const r = RMAP[id];
  if (!r) return;
  UI.sheetKind = 'recipe';
  const b = basketNow(), tx = recText(id);
  const pi = planIdx !== undefined && planIdx !== null && planIdx !== '' ? Number(planIdx) : -1;
  const inPlan = pi >= 0 && S.plan[pi] === id ? pi : S.plan.indexOf(id);
  const mult = S.dbl.includes(id) ? 2 : 1;
  const pantry = new Set(S.pantry);
  const ings = r.ing.filter(([iid]) => !(S.staples && ING[iid].st))
    .map(([iid, a]) => `<li>${ingName(iid)} <span>${amountTxt(iid, a, mult)}${pantry.has(iid) ? ' · ' + t('homeTag') : ''}</span></li>`).join('') +
    (r.extras || []).map(x => `<li>${esc(extraName(x))} <span>· ${t('noPrice')}</span></li>`).join('');
  const home = S.staples && r.ing.some(([iid]) => ING[iid].st) ? `<li><span>${t('staplesHome')}</span></li>` : '';
  const bd = badges(id, b);
  const title = inPlan >= 0 ? dayName(inPlan) : t(r.custom ? 'myRecipe' : 'ingredients');
  const liked = S.likes[id];
  const daySel = inPlan < 0 && S.plan.length ? `<div class="field"><label class="lbl" for="addDay">${t('chooseDay')}</label>
      <div class="pantryAdd"><select id="addDay">${S.plan.map((pid, i) => `<option value="${i}">${dayName(i)} · ${esc(recText(pid).n)}</option>`).join('')}</select>
      <button class="btn primary" data-act="addToWeek" data-id="${id}">${t('addToWeek')}</button></div></div>` : '';
  openSheet(title, `
    <div class="sheetHero">${plate(r)}<div><h3>${esc(tx.n)}</h3><p class="fine">${t('minutes', { n: r.t })} · ${kosherName(r.k)}${inPlan >= 0 ? ' · ' + t('about', { x: money(mealCost(id, S, b)) }) : ''}</p></div></div>
    ${bd ? `<div class="badges">${bd}</div>` : ''}
    ${nutritionBlock(id)}
    <div class="chips">
      <button class="chip" data-act="like" data-id="${id}" aria-pressed="${liked === 1}">♥ ${t('like')}</button>
      <button class="chip" data-act="dislike" data-id="${id}" aria-pressed="${liked === -1}">${t('dislike')}</button>
      ${inPlan >= 0 ? `<button class="chip" data-act="double" data-id="${id}" aria-pressed="${mult === 2}">${t('cookDouble')}</button>` : ''}
    </div>
    <div class="rec">
      <div><h4>${t(mult === 2 ? 'ingForDbl' : 'ingFor', { n: S.people })}</h4><ul>${ings}${home}</ul></div>
      ${tx.steps.length ? `<div><h4>${t('prep')}</h4><ul>${tx.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>` : ''}
      ${r.src && /^https:\/\//.test(r.src) ? `<a class="srcLink" href="${esc(r.src)}" target="_blank" rel="noopener">${t(r.custom ? 'source' : 'fullRecipe')} ↗</a>` : ''}
    </div>
    ${daySel}
    <div class="cookNav">
      <button class="btn primary" data-act="cook" data-id="${id}">${t('cookMode')}</button>
      ${inPlan >= 0 ? `<button class="btn ghost" data-act="swap" data-i="${inPlan}">${t('swapMeal')}</button>` : ''}
      ${r.custom ? `<button class="btn ghost" data-act="delRecipe" data-id="${id}">${t('deleteRecipe')}</button>` : ''}
    </div>`);
}

function cookSheet(id, step = 0) {
  const r = RMAP[id], tx = recText(id);
  UI.cookId = id; UI.cook = step; UI.sheetKind = 'cook';
  const steps = tx.steps.length ? tx.steps : [t('ingredients') + ': ' + r.ing.map(([iid]) => ingName(iid)).join(', ')];
  const last = step >= steps.length;
  const body = last
    ? `<div class="cookStep" style="text-align:center;justify-items:center">${plate(r, 'big')}<p>${t('bonAppetit')}</p></div>
       <div class="cookNav"><button class="btn ghost" data-act="cookStep" data-d="-1">${t('prevStep')}</button><button class="btn primary" data-act="closeSheet">${t('done')}</button></div>`
    : `<div class="cookStep"><span class="n">${t('stepN', { n: step + 1, t: steps.length })}</span><p>${esc(steps[step])}</p></div>
       <div class="dots" aria-hidden="true">${steps.map((_, k) => `<i class="${k === step ? 'on' : ''}"></i>`).join('')}</div>
       <div class="cookNav"><button class="btn ghost" data-act="cookStep" data-d="-1" ${step === 0 ? 'disabled' : ''}>${t('prev')}</button><button class="btn primary" data-act="cookStep" data-d="1">${step === steps.length - 1 ? t('finish') : t('next')}</button></div>`;
  openSheet(tx.n, body);
  if (!CALM) $('#sheetBody').firstElementChild.style.animation = 'rise .35s var(--ease)';
  if (last) confetti();
}

/* ---------- מתכון משלי וייבוא ---------- */

function draftRows() {
  return UI.draft.ing.map(([iid, a], k) => {
    const u = ING[iid] ? (ING[iid].u === 'pcs' ? t('unitPcs') : ING[iid].u === 'ml' ? t('unitMl') : t('unitG')) : '';
    return `<div class="ingRow"><select data-row="${k}" class="rowSel" aria-label="${t('ingredients')}">${ingOptions(new Set(), iid)}</select>
      <input type="number" min="0" step="1" inputmode="numeric" class="rowAmt inp" data-row="${k}" value="${a}" aria-label="${t('amount')}"><span class="fine">${u}</span>
      <button class="iconBtn sm" data-act="rowDel" data-row="${k}" aria-label="${t('close')}">×</button></div>`;
  }).join('');
}

function recipeEditor(opener) {
  UI.draft = UI.draft || { n: '', t: 30, ing: [], extras: [], steps: '', src: '', note: '', raw: '', subs: [] };
  const d = UI.draft;
  const isHome = iid => S.pantry.includes(iid) || (S.staples && ING[iid].st);
  const have = d.ing.filter(([iid]) => isHome(iid)).map(([iid]) => ingName(iid));
  const miss = d.ing.filter(([iid]) => !isHome(iid)).map(([iid]) => ingName(iid)).concat(d.extras.map(extraName));
  const html = `
    <div class="field"><label class="lbl" for="impText">${t('importTitle')}</label>
      <textarea id="impText" class="inp" rows="4" placeholder="${esc(t('importHint'))}">${esc(d.raw)}</textarea>
      <button class="btn teal" data-act="parse">${t('importBtn')}</button>
      ${d.note ? `<p class="notice" role="status">${esc(d.note)}</p>` : ''}
      ${d.subs && d.subs.length ? `<div class="subs"><p class="lbl">${t('subsTitle')}</p><ul>${d.subs.map(s => `<li>${esc(s[L()] || s.he)}</li>`).join('')}</ul></div>` : ''}
      ${d.ing.length || d.extras.length ? `<p class="fine">${esc(t('haveHomeList', { x: have.join(', ') || '—' }))}<br>${esc(t('missingBuy', { x: miss.join(', ') || '—' }))}</p>` : ''}
    </div>
    <p class="lbl">${t('orManual')}</p>
    <div class="two">
      <div class="field"><label class="lbl" for="recName">${t('recipeName')}</label><input id="recName" class="inp" value="${esc(d.n)}"></div>
      <div class="field"><label class="lbl" for="recTime">${t('recipeTime')}</label><input id="recTime" class="inp" type="number" min="5" step="5" value="${d.t}"></div>
    </div>
    <div class="field"><p class="lbl">${t('recipeIng')}</p><div id="rows">${draftRows()}</div>
      <button class="btn ghost" data-act="rowAdd">+ ${t('addIng')}</button></div>
    <div class="field"><label class="lbl" for="recExtras">${t('extraItems')}</label>
      <input id="recExtras" class="inp" placeholder="${esc(t('extraPh'))}" value="${esc(d.extras.map(extraName).join(', '))}"></div>
    <div class="field"><label class="lbl" for="recSteps">${t('recipeSteps')}</label><textarea id="recSteps" class="inp" rows="5">${esc(d.steps)}</textarea></div>
    <button class="btn primary wide" data-act="saveRecipe">${t('saveRecipe')}</button>`;
  UI.sheetKind = 'editor';
  openSheet(t('addRecipe'), html, opener);
}

function readDraftForm() {
  const d = UI.draft;
  if (!d || !$('#recName')) return;
  d.raw = $('#impText').value;
  d.n = $('#recName').value.trim();
  d.t = Math.max(5, Number($('#recTime').value) || 30);
  d.steps = $('#recSteps').value;
  const ex = $('#recExtras').value.split(/[,،\n]/).map(x => x.trim()).filter(Boolean);
  d.extras = ex.map(x => (d.extras.find(e => extraName(e) === x) || x));
  $$('.ingRow').forEach((row, k) => { d.ing[k] = [row.querySelector('select').value, Number(row.querySelector('input').value) || 0]; });
}

async function doParse() {
  readDraftForm();
  const d = UI.draft;
  let text = d.raw.trim();
  const url = (text.match(/https?:\/\/\S+/) || [])[0];
  d.note = '';
  if (url && text.replace(url, '').trim().length < 20) {
    if (/tiktok\.com/i.test(url)) {
      d.note = t('importReading'); recipeEditor();
      try {
        const r = await fetch('https://www.tiktok.com/oembed?url=' + encodeURIComponent(url));
        const j = await r.json();
        if (!j || !j.title) throw new Error('no title');
        text = j.title; d.raw = url + '\n' + text; d.src = url;
      } catch (e) { d.note = t('importLinkFail'); recipeEditor(); return; }
    } else { d.note = t('importFbNote'); d.src = url; recipeEditor(); return; }
  } else if (url) d.src = url;
  const p = parseRecipe(text);
  if (!p.ing.length && !p.extras.length) { d.note = t('importNone'); recipeEditor(); return; }
  d.n = d.n || p.name;
  d.ing = p.ing;
  d.extras = p.extras;
  d.subs = p.subs;
  if (p.steps.length) d.steps = p.steps.join('\n');
  d.note = t('importFound', { n: p.ing.length + p.extras.length }) + (p.unknown.length ? ' ' + t('unknownIng', { x: p.unknown.slice(0, 6).join(' · ') }) : '');
  recipeEditor();
}

function saveRecipe() {
  readDraftForm();
  const d = UI.draft;
  const ing = d.ing.filter(([iid, a]) => ING[iid] && a > 0);
  if (!d.n || (!ing.length && !d.extras.length)) { toast(t('recipeNeed')); return; }
  const id = 'c-' + Date.now().toString(36);
  S.custom.push({ id, n: d.n.slice(0, 80), t: d.t, ing, extras: d.extras, steps: d.steps.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 15), src: /^https:\/\//.test(d.src || '') ? d.src : '' });
  registerCustom(S.custom);
  persist();
  UI.draft = null;
  renderAll();
  toast(t('recipeSaved'));
  recipeSheet(id);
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
  $('#onbNext').textContent = n === 2 ? t('build') : t('next');
}
function startOnboarding() {
  hideCover();
  $('#onb').hidden = false;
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
  const b = basketNow(), buy = buyLines(b);
  const lines = [t('listTitle') + ' · ' + storeName(S.store) + ' · ' + fmt(b.total)];
  SECTIONS.forEach((_, si) => {
    const ls = buy.filter(l => l.s === si);
    if (!ls.length) return;
    lines.push('', '*' + secName(si) + '*');
    ls.forEach(l => { const q = qtyTxt(l); lines.push('▫️ ' + (l.extra ? l.name : ingName(l.id)) + (q ? ' – ' + q : '') + (l.promo ? ' (' + t('onDeal') + ')' : '')); });
  });
  lines.push('', t('menuLine') + ': ' + S.plan.map((id, i) => dayName(i) + ' ' + recText(id).n).join(' · '));
  return lines.join('\n');
}
async function copyList() {
  try { await navigator.clipboard.writeText(listText()); toast(t('copied')); } catch (e) { toast(t('copyBlocked')); }
}
function printDoc() {
  const b = basketNow(), buy = buyLines(b), dir = LANGS[L()].dir;
  const date = new Date().toLocaleDateString(LANGS[L()].locale);
  const secs = SECTIONS.map((_, si) => {
    const ls = buy.filter(l => l.s === si);
    return ls.length ? `<h2>${secName(si)}</h2><table>${ls.map(l => `<tr><td class="box"></td><td>${esc(l.extra ? l.name : ingName(l.id))}<small>${esc(qtyTxt(l))}${l.promo ? ' · ' + esc(promoTxt(l)) : ''}</small></td><td class="p">${l.extra ? '' : fmt(l.cost)}</td></tr>`).join('')}</table>` : '';
  }).join('');
  const home = b.lines.filter(l => l.home);
  const menu = S.plan.map((id, i) => `<li><b>${dayName(i)}</b> ${esc(recText(id).n)}</li>`).join('');
  return `<!DOCTYPE html><html lang="${L()}" dir="${dir}"><head><meta charset="utf-8"><title>${t('listTitle')} ${date}</title>
<style>body{font:15px/1.45 Arial,sans-serif;color:#111;margin:24px;max-width:720px}h1{font-size:24px;margin:0}
.sub{color:#555;margin:2px 0 14px}h2{font-size:14px;margin:16px 0 4px;border-bottom:2px solid #111;padding-bottom:2px}
table{width:100%;border-collapse:collapse}td{padding:5px 4px;border-bottom:1px solid #ddd;vertical-align:top}
td.box{width:18px}td.box::before{content:"";display:inline-block;width:13px;height:13px;border:1.5px solid #111;border-radius:2px;margin-top:2px}
small{display:block;color:#555;font-size:12px}.p{text-align:end;white-space:nowrap;width:70px}
.tot{display:flex;justify-content:space-between;font-size:18px;font-weight:700;margin-top:12px;border-top:2px solid #111;padding-top:8px}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:24px}ul{padding-inline-start:18px;margin:6px 0}
.fine{color:#666;font-size:11px;margin-top:18px}@media print{body{margin:10mm}}@media (max-width:560px){.cols{grid-template-columns:1fr}}</style></head>
<body><h1>${t('listTitle')}</h1><p class="sub">${storeName(S.store)} · ${S.people} ${t('people')} · ${date}</p>
<div class="cols"><div>${secs}<div class="tot"><span>${t('estTotal')}</span><span>${fmt(b.total)}</span></div></div>
<div><h2>${t('menuLine')}</h2><ul>${menu}</ul>${home.length ? `<h2>${t('homeTag')}</h2><ul>${home.map(l => `<li>${esc(ingName(l.id))}</li>`).join('')}</ul>` : ''}</div></div>
<p class="fine">${t('madeWith')}</p>
<script>addEventListener('load',()=>setTimeout(()=>{try{print()}catch(e){}},300))<\/script></body></html>`;
}

const IN_CLAUDE = !!(window.claude && window.claude.use);
const DL = IN_CLAUDE ? Promise.resolve(window.claude.use('downloads')).catch(() => null) : Promise.resolve(null);
DL.then(dl => { const b = document.getElementById('printBtn'); if (b) b.hidden = IN_CLAUDE && !dl; });
const printLabel = () => (IN_CLAUDE ? t('printFile') : t('print'));

async function savePrint() {
  if (!IN_CLAUDE) {
    const w = window.open('', '_blank');
    if (!w) { toast(t('popupBlocked')); return; }
    w.document.open(); w.document.write(printDoc()); w.document.close();
    return;
  }
  const dl = await DL;
  if (!dl) { toast(t('dlMissing')); return; }
  try { await dl.save({ filename: t('listTitle') + '.html', data: new Blob([printDoc()], { type: 'text/html' }) }); toast(t('dlSaved')); }
  catch (e) { toast(t('dlFailed')); }
}

/* ---------- פעולות ---------- */

function setPantry(iid, on) {
  S.pantry = on ? Array.from(new Set(S.pantry.concat(iid))) : S.pantry.filter(x => x !== iid);
  persist();
  renderAll();
}

function recordBought() {
  const before = savingsTotals(S.history).all;
  const s = savingsFor(S.plan, S), wk = weekKey();
  S.history = S.history.filter(h => h.w !== wk).concat({ w: wk, store: S.store, paid: s.paid, baseline: s.baseline, saved: s.saved, promo: s.promo, demo: !hasReal() }).slice(-104);
  persist();
  renderSavings();
  const after = savingsTotals(S.history).all;
  if (Math.floor(after / 100) > Math.floor(before / 100) && after >= 100) { confetti(); toast(t('milestone', { x: fmt(Math.floor(after / 100) * 100) })); }
  else toast(s.saved > 0 ? t('recorded', { x: fmt(s.saved) }) : t('recordedNo'));
  if (UI.tab !== 'save') setTab('save');
}

function relabel() {
  applyLang(); applyTheme(); syncSettings(); renderAll();
  $('#printBtn').textContent = printLabel();
  showOnbStep(UI.onbStep || 0);
  $('#coverBtn').textContent = S.onboarded ? t('coverBack') : t('coverStart');
  $('#coverHint').textContent = S.onboarded ? t('coverHintBack') : t('coverHint');
  if (UI.sheet && UI.sheetKind === 'settings') settingsSheet();
  setTab(UI.tab);
}

function onClick(e) {
  if (!$('#langMenu').hidden && !e.target.closest('.langWrap')) closeLangMenu(false);
  const tab = e.target.closest('.tab');
  if (tab) { setTab(tab.dataset.tab); return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act, inOnb = !$('#onb').hidden;
  if (act === 'coverGo') { if (S.onboarded) enterApp(); else startOnboarding(); }
  else if (act === 'onbNext') { if (UI.onbStep < 2) showOnbStep(UI.onbStep + 1); else finishOnboarding(); }
  else if (act === 'onbBack') { if (UI.onbStep > 0) showOnbStep(UI.onbStep - 1); }
  else if (act === 'step') {
    const k = el.dataset.k, [lo, hi] = k === 'people' ? PEOPLE : NIGHTS;
    S[k] = Math.min(hi, Math.max(lo, S[k] + Number(el.dataset.d)));
    syncSettings();
    if (!inOnb) replan();
  } else if (act === 'pref') {
    const k = el.dataset.k;
    S[k] = !S[k];
    syncSettings();
    if (inOnb) { persist(); return; }
    if (k === 'staples') { persist(); renderAll(); } else replan();
  } else if (act === 'allergy') {
    const k = el.dataset.k;
    S.allergy = S.allergy.includes(k) ? S.allergy.filter(x => x !== k) : S.allergy.concat(k);
    syncSettings(); replan();
  } else if (act === 'goal') {
    S.goal = Object.assign({}, S.goal, { [el.dataset.k]: !S.goal[el.dataset.k] });
    syncSettings(); replan();
  } else if (act === 'theme') { S.theme = el.dataset.k; persist(); applyTheme(); syncSettings(); }
  else if (act === 'themeCycle') {
    S.theme = { auto: 'light', light: 'dark', dark: 'auto' }[S.theme] || 'auto';
    persist(); applyTheme(); syncSettings();
    toast(t('theme') + ': ' + t(S.theme === 'dark' ? 'themeDark' : S.theme === 'light' ? 'themeLight' : 'themeAuto'));
  } else if (act === 'lang') { S.lang = el.dataset.k; persist(); relabel(); }
  else if (act === 'langMenu') toggleLangMenu();
  else if (act === 'langPick') { closeLangMenu(true); if (S.lang !== el.dataset.k) { S.lang = el.dataset.k; persist(); relabel(); } }
  else if (act === 'store') { S.store = el.dataset.k; persist(); syncSettings(); if (!inOnb) renderAll(); }
  else if (act === 'reroll') replan();
  else if (act === 'rerollHome') { replan(); setTab('menu'); toast(t('usedHome')); }
  else if (act === 'openSettings') settingsSheet(el);
  else if (act === 'closeSheet') closeSheet();
  else if (act === 'recipe') { if (e.target.closest('.swap')) return; recipeSheet(el.dataset.id, el.dataset.i); }
  else if (act === 'cook') cookSheet(el.dataset.id, 0);
  else if (act === 'cookStep') cookSheet(UI.cookId, Math.max(0, UI.cook + Number(el.dataset.d)));
  else if (act === 'swap') {
    e.stopPropagation();
    const i = Number(el.dataset.i), r = swapMeal(S.plan, i, S);
    if (!r) { toast(t('noMore')); return; }
    const card = $('#meal-' + i) || $('.today');
    if (card && !CALM && !UI.sheet) card.classList.add('flip');
    const apply = () => {
      S.plan = r.ids; S.checked = []; UI.celebrated = false;
      persist(); renderAll();
      if (UI.sheet) recipeSheet(r.ids[i], i);
      toast(r.fit ? t('swapped', { x: recText(r.ids[i]).n }) : t('swappedCheap', { x: recText(r.ids[i]).n }));
    };
    if (CALM || !card || UI.sheet) apply(); else setTimeout(apply, 240);
  } else if (act === 'like' || act === 'dislike') {
    const id = el.dataset.id, v = act === 'like' ? 1 : -1;
    S.likes = Object.assign({}, S.likes);
    if (S.likes[id] === v) delete S.likes[id]; else S.likes[id] = v;
    if (S.likes[id] === -1) {
      const i = S.plan.indexOf(id);
      if (i >= 0) { const r = swapMeal(S.plan, i, S); if (r) { S.plan = r.ids; S.checked = []; } }
      toast(t('disliked', { x: recText(id).n }));
      persist(); renderAll(); closeSheet();
      return;
    }
    if (S.likes[id] === 1) toast(t('liked'));
    persist(); renderAll(); recipeSheet(id, S.plan.indexOf(id));
  } else if (act === 'double') {
    const id = el.dataset.id;
    S.dbl = S.dbl.includes(id) ? S.dbl.filter(x => x !== id) : S.dbl.concat(id);
    persist(); renderAll(); recipeSheet(id, S.plan.indexOf(id));
  } else if (act === 'addToWeek') {
    const i = Number($('#addDay').value), id = el.dataset.id;
    S.plan = S.plan.slice(); S.plan[i] = id; S.checked = []; UI.celebrated = false;
    persist(); renderAll(); closeSheet(); setTab('menu');
    toast(t('swapped', { x: recText(id).n }));
  } else if (act === 'copy') copyList();
  else if (act === 'print') savePrint();
  else if (act === 'home') { setPantry(el.dataset.id, true); toast(t('markedHome', { x: ingName(el.dataset.id) })); }
  else if (act === 'unhome' || act === 'pantryDel') setPantry(el.dataset.id, false);
  else if (act === 'pantryAdd') { const iid = $('#pantrySel').value; if (!iid) { toast(t('pickFirst')); return; } setPantry(iid, true); }
  else if (act === 'bought') recordBought();
  else if (act === 'unbuy') { S.history = S.history.filter(h => h.w !== weekKey()); persist(); renderSavings(); toast(t('unbought')); }
  else if (act === 'newRecipe') { UI.draft = null; recipeEditor(el); }
  else if (act === 'parse') doParse();
  else if (act === 'rowAdd') { readDraftForm(); UI.draft.ing.push(['onion', 100]); recipeEditor(); }
  else if (act === 'rowDel') { readDraftForm(); UI.draft.ing.splice(Number(el.dataset.row), 1); recipeEditor(); }
  else if (act === 'saveRecipe') saveRecipe();
  else if (act === 'delRecipe') {
    const id = el.dataset.id;
    S.custom = S.custom.filter(c => c.id !== id);
    registerCustom(S.custom);
    const i = S.plan.indexOf(id);
    if (i >= 0) { const r = swapMeal(S.plan, i, S); S.plan = r ? r.ids : S.plan.filter(x => x !== id); }
    persist(); renderAll(); closeSheet(); toast(t('recipeDeleted'));
  }
}

/* תפריט בחירת שפה */
function toggleLangMenu() { if ($('#langMenu').hidden) openLangMenu(); else closeLangMenu(true); }
function openLangMenu() {
  const m = $('#langMenu');
  m.innerHTML = Object.entries(LANGS).map(([k, v]) =>
    `<button class="langOpt" role="menuitemradio" aria-checked="${S.lang === k}" data-act="langPick" data-k="${k}" lang="${k}" dir="${v.dir}">${v.label}</button>`).join('');
  m.hidden = false;
  $('#langBtn').setAttribute('aria-expanded', 'true');
  (m.querySelector('[aria-checked="true"]') || m.firstElementChild).focus();
}
function closeLangMenu(focusBtn) {
  const m = $('#langMenu');
  if (m.hidden) return;
  m.hidden = true;
  $('#langBtn').setAttribute('aria-expanded', 'false');
  if (focusBtn) $('#langBtn').focus();
}

function onKey(e) {
  if (!$('#langMenu').hidden) {
    const opts = $$('#langMenu .langOpt'), i = opts.indexOf(document.activeElement);
    if (e.key === 'Escape') { closeLangMenu(true); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); opts[(i + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length].focus(); return; }
  }
  if (e.key === 'Escape' && UI.sheet) closeSheet();
  const tab = e.target.closest && e.target.closest('.tab');
  if (tab && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    const i = TABS.indexOf(tab.dataset.tab), rtl = LANGS[L()].dir === 'rtl';
    const fwd = (e.key === 'ArrowLeft') === rtl;
    setTab(TABS[(i + (fwd ? 1 : -1) + TABS.length) % TABS.length], true);
  }
}

function start(saved) {
  UI.hostTheme = document.documentElement.dataset.theme || '';
  let d = saved && Array.isArray(saved.plan) ? saved : null;
  if (!d) { try { d = JSON.parse(localStorage.getItem(KEY)) || JSON.parse(localStorage.getItem('tsalahat-v1')); } catch (e) { d = null; } }
  if (validState(d)) applyState(d);
  if (!S.plan.length) { const r = makePlan(S); S.plan = r.ids; S.short = r.short; }
  applyLang(); applyTheme(); syncSettings(); renderAll();
  $('#printBtn').textContent = printLabel();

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
    if (e.target.classList.contains('budgetRange')) { S.budget = Number(e.target.value); if ($('#onb').hidden) replan(); else persist(); return; }
    if (e.target.classList.contains('rowSel')) { readDraftForm(); recipeEditor(); return; }
    const id = e.target.dataset && e.target.dataset.id;
    if (id && e.target.type === 'checkbox') {
      S.checked = e.target.checked ? S.checked.concat(id) : S.checked.filter(x => x !== id);
      persist();
      renderProgress();
    }
  });
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  new MutationObserver(() => {
    const v = document.documentElement.dataset.theme || '';
    if (S.theme === 'auto' && v !== UI.hostTheme) { UI.hostTheme = v; applyTheme(); }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  $('#coverBtn').textContent = S.onboarded ? t('coverBack') : t('coverStart');
  $('#coverHint').textContent = S.onboarded ? t('coverHintBack') : t('coverHint');
  if (S.onboarded) setTimeout(() => { if (!UI.inApp) enterApp(); }, CALM ? 0 : 1500);
  connectAccount();
}

const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => snapshotState());
if (hot && hot.ready) hot.ready(start);
else start(hot && hot.data ? hot.data : null);
