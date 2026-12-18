/* לוגיקה טהורה: מחירים, מבצעים, סל קניות, מזווה, חיסכון ותכנון תפריט. אין כאן DOM. */
const RMAP = Object.fromEntries(RECIPES.map(r => [r.id, r]));
const r1 = n => Math.round(n * 10) / 10;

function hashStr(s) {
  let a = 7;
  for (const c of s) a = (a * 31 + c.charCodeAt(0)) >>> 0;
  return a;
}

/* האם יש לרשת מחירים אמיתיים */
function chainReal(storeId) {
  return typeof PRICES !== 'undefined' && !!(PRICES && PRICES.chains && PRICES.chains[storeId]);
}

function todayISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

/*
  מחיר ליחידת מכירה (ק״ג או אריזה) ברשת.
  אם יש מחיר אמיתי ב־PRICES משתמשים בו, עם המבצעים שעדיין בתוקף. אחרת מחיר דמה.
  מחזיר { reg, promos: [{p, min, d}], real, size, item }
*/
function priceInfo(iid, storeId) {
  const g = ING[iid];
  const real = chainReal(storeId) && PRICES.chains[storeId].items[iid];
  if (real) {
    const today = todayISO();
    const promos = (real.promos || []).filter(x => !x.until || x.until >= today);
    return { reg: real.p, promos, real: true, size: g.m === 'pk' ? (real.size || g.size) : null, item: real.item };
  }
  const st = STORES.find(x => x.id === storeId);
  const k = 0.95 + (hashStr(iid + storeId) % 11) / 100;
  const p = Math.round(g.p * st.m * k * 10) / 10;
  return { reg: p, promos: [], real: false, size: g.size, item: null };
}

/* המבצע הזול ביותר שהכמות עומדת בתנאי שלו (q = ק״ג או מספר אריזות) */
function bestPromo(pi, q) {
  let best = null;
  for (const x of pi.promos) if (q + 1e-9 >= (x.min || 0) && (!best || x.p < best.p)) best = x;
  return best;
}

/* גודל האריזה כפי שהיא נמכרת ברשת */
function sizeText(iid, pi) {
  const g = ING[iid];
  if (g.u === 'pcs' || pi.size === g.size) return g.d;
  const x = pi.size;
  if (g.u === 'ml') return x >= 1000 ? (x / 1000) + ' ליטר' : x + ' מ״ל';
  return x >= 1000 ? (x / 1000) + ' ק״ג' : x + ' ג׳';
}

function needFor(ids, people, staplesHome) {
  const need = {};
  for (const id of ids) {
    for (const [iid, a] of RMAP[id].ing) {
      if (staplesHome && ING[iid].st) continue;
      need[iid] = (need[iid] || 0) + (a * people) / 4;
    }
  }
  return need;
}

function fmtGrams(g) {
  return g < 1000 ? g + ' ג׳' : String(g / 1000) + ' ק״ג';
}

/*
  o = { people, store, staples, pantry: [iid...] }
  פריט שמסומן "יש בבית" נשאר ברשימה (home: true) אבל לא נספר בסכום.
  מבצע נכנס רק כשהכמות בסל עומדת בתנאי שלו (למשל 4 ב־₪22 רק כשקונים 4).
*/
function basket(ids, o, storeId = o.store) {
  const need = needFor(ids, o.people, o.staples);
  const pantry = new Set(o.pantry || []);
  const lines = [];
  let total = 0, regTotal = 0, promoSaved = 0, homeValue = 0, realCount = 0;
  for (const iid in need) {
    const g = ING[iid];
    const pi = priceInfo(iid, storeId);
    let q, qty;
    if (g.m === 'kg') {
      const grams = Math.ceil(need[iid] / 100 - 1e-9) * 100;
      q = grams / 1000;
      qty = fmtGrams(grams);
    } else {
      q = Math.ceil(need[iid] / pi.size - 1e-9);
      const d = sizeText(iid, pi);
      qty = (q === 1 ? g.one : q + ' ' + g.many) + (d ? ' · ' + d : '');
    }
    const promo = bestPromo(pi, q);
    const unit = promo ? promo.p : pi.reg;
    const cost = r1(q * unit);
    const reg = r1(q * pi.reg);
    const home = pantry.has(iid);
    lines.push({ id: iid, name: g.n, s: g.s, qty, cost, reg, unit, promo: promo ? promo.d : null, real: pi.real, item: pi.item, home });
    if (pi.real) realCount++;
    if (home) { homeValue += cost; continue; }
    total += cost;
    regTotal += reg;
    promoSaved += reg - cost;
  }
  return {
    lines, total: r1(total), regTotal: r1(regTotal), promoSaved: r1(promoSaved),
    homeValue: r1(homeValue), realCount, count: lines.length,
  };
}

/*
  חיסכון שבועי: אותה רשימה במחיר רגיל (בלי מבצעים), בממוצע של הרשתות שיש להן מחירים אמיתיים,
  פחות מה שבאמת משלמים ברשת שנבחרה. מוצרים מהבית לא נכנסים לחישוב.
*/
function savingsFor(ids, o) {
  const mine = basket(ids, o);
  const real = STORES.filter(s => chainReal(s.id));
  const base = real.length ? real : STORES;
  const regs = base.map(s => basket(ids, o, s.id).regTotal);
  const baseline = r1(regs.reduce((a, b) => a + b, 0) / regs.length);
  return { baseline, paid: mine.total, saved: r1(baseline - mine.total), promo: mine.promoSaved, home: mine.homeValue, chains: base.length };
}

/* עלות משוערת של מנה אחת לפי המחיר בפועל בסל (כולל מבצע), בלי עיגול לאריזה */
function mealCost(id, o, b = basket([id], o)) {
  const unit = Object.fromEntries(b.lines.map(l => [l.id, l.unit]));
  const pantry = new Set(o.pantry || []);
  let c = 0;
  for (const [iid, a] of RMAP[id].ing) {
    const g = ING[iid];
    if ((o.staples && g.st) || pantry.has(iid)) continue;
    const pi = priceInfo(iid, o.store);
    const u = unit[iid] !== undefined ? unit[iid] : pi.reg;
    const amt = (a * o.people) / 4;
    c += g.m === 'kg' ? (amt / 1000) * u : (amt / pi.size) * u;
  }
  return r1(c);
}

/* מרכיבים של המנה שבמבצע בסל הנוכחי */
function mealPromos(id, o, b) {
  const on = new Set(b.lines.filter(l => l.promo && !l.home).map(l => l.id));
  return RMAP[id].ing.map(([iid]) => iid).filter(iid => on.has(iid));
}

function mealUsesHome(id, o) {
  const pantry = new Set(o.pantry || []);
  return RMAP[id].ing.map(([iid]) => iid).filter(iid => pantry.has(iid));
}

function amountText(iid, a, people) {
  const g = ING[iid];
  const x = (a * people) / 4;
  if (g.m === 'kg') return fmtGrams(Math.max(10, Math.round(x / 10) * 10));
  if (g.u === 'pcs') return Math.max(1, Math.round(x)) + ' ' + g.pu;
  return Math.max(1, Math.round(x)) + (g.u === 'ml' ? ' מ״ל' : ' ג׳');
}

function poolFor(o) {
  return RECIPES.filter(r => (!o.veg || r.veg) && (!o.gf || r.gf) && (!o.df || r.df));
}

/* כמה מנות חורגות ממגבלה של שתי מנות מאותה קבוצה */
function violations(ids) {
  const c = {};
  for (const id of ids) c[RMAP[id].g] = (c[RMAP[id].g] || 0) + 1;
  return Object.values(c).reduce((s, n) => s + Math.max(0, n - 2), 0);
}

function shuffle(a, rng) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/* ליל שבת (שישי) מקבל מנה חגיגית אם יש */
function arrange(ids, n, rng) {
  const rest = shuffle(ids, rng);
  if (n >= 6) {
    const i = rest.findIndex(id => RMAP[id].sh);
    if (i >= 0) {
      const [x] = rest.splice(i, 1);
      rest.splice(5, 0, x);
    }
  }
  return rest;
}

/*
  ציון תפריט שנשאר בתקציב: כמה הוא חוסך במבצעים ועד כמה הוא משתמש במה שיש בבית.
  לכן תפריט שבנוי על המבצעים של השבוע ועל המזווה עולה לראש.
*/
function scoreOf(b) {
  return b.promoSaved + b.homeValue;
}

function makePlan(o, rng = Math.random) {
  const pool = poolFor(o);
  const n = Math.min(o.nights, pool.length);
  if (n === 0) return { ids: [], total: 0, n: 0, short: true, over: false };
  const sh = pool.filter(r => r.sh);
  const needSh = n >= 6 && sh.length > 0;
  let cheapest = null;
  const fit = [];
  for (let it = 0; it < 400; it++) {
    const pick = [];
    if (needSh) pick.push(sh[Math.floor(rng() * sh.length)]);
    for (const r of shuffle(pool, rng)) {
      if (pick.length >= n) break;
      if (!pick.includes(r)) pick.push(r);
    }
    const ids = pick.map(r => r.id);
    const b = basket(ids, o);
    const c = { ids, total: b.total, v: violations(ids), score: scoreOf(b) };
    if (!cheapest || c.total < cheapest.total) cheapest = c;
    if (c.total <= o.budget) fit.push(c);
  }
  let chosen = cheapest;
  if (fit.length) {
    const mv = Math.min(...fit.map(c => c.v));
    const best = fit.filter(c => c.v === mv).sort((a, b) => b.score - a.score);
    /* מהרבע העליון בציון, כדי לשמור על גיוון בין לחיצות */
    const top = best.slice(0, Math.max(1, Math.ceil(best.length / 4)));
    chosen = top[Math.floor(rng() * top.length)];
  }
  return {
    ids: arrange(chosen.ids, n, rng),
    total: chosen.total,
    n,
    short: n < o.nights,
    over: chosen.total > o.budget,
  };
}

/* מחליף מנה אחת. מעדיף החלפה שנשארת בתקציב, ואם אין כזו בוחר את הזולה ביותר. */
function swapMeal(ids, i, o, rng = Math.random) {
  const pool = poolFor(o).filter(r => !ids.includes(r.id));
  if (!pool.length) return null;
  const v0 = violations(ids);
  const opts = pool.map(r => {
    const next = ids.slice();
    next[i] = r.id;
    return { next, sh: r.sh, v: violations(next), total: basket(next, o).total };
  });
  let ok = opts.filter(x => x.total <= o.budget && x.v <= v0);
  if (i === 5 && ids.length >= 6) {
    const s = ok.filter(x => x.sh);
    if (s.length) ok = s;
  }
  if (ok.length) {
    const x = ok[Math.floor(rng() * ok.length)];
    return { ids: x.next, total: x.total, fit: true };
  }
  const x = opts.sort((a, b) => a.total - b.total)[0];
  return { ids: x.next, total: x.total, fit: false };
}

/* מזהה שבוע: תאריך יום ראשון של השבוע (שבוע ישראלי) */
function weekKey(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());
  const p = n => String(n).padStart(2, '0');
  return x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate());
}

function savingsTotals(history, now = new Date()) {
  const month = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
  let all = 0, thisMonth = 0;
  for (const h of history || []) {
    all += h.saved;
    if (h.w.slice(0, 7) === month) thisMonth += h.saved;
  }
  return { all: r1(all), month: r1(thisMonth), weeks: (history || []).length };
}

if (typeof module !== 'undefined') {
  module.exports = { makePlan, swapMeal, basket, mealCost, poolFor, violations, savingsFor, weekKey, savingsTotals, priceInfo, chainReal };
}
