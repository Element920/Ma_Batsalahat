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

function needFor(ids, people, staplesHome, dbl) {
  const need = {};
  const two = new Set(dbl || []);
  for (const id of ids) {
    const k = two.has(id) ? 2 : 1;
    for (const [iid, a] of RMAP[id].ing) {
      if (staplesHome && ING[iid].st) continue;
      need[iid] = (need[iid] || 0) + (a * people * k) / 4;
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
  const need = needFor(ids, o.people, o.staples, o.dbl);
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
    const qp = g.m === 'kg' ? { m: 'kg', grams: Math.round(q * 1000) } : { m: 'pk', packs: q, size: pi.size, u: g.u };
    lines.push({ id: iid, name: g.n, s: g.s, qty, qp, cost, reg, unit, promo: promo ? promo.d : null, promoObj: promo, real: pi.real, item: pi.item, home });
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
    const amt = (a * o.people * ((o.dbl || []).includes(id) ? 2 : 1)) / 4;
    c += g.m === 'kg' ? (amt / 1000) * u : (amt / pi.size) * u;
  }
  return r1(c);
}

/* ערכים תזונתיים למנה אחת (המתכונים כתובים לארבעה), כולל שמן ותבלינים */
function nutritionOf(id) {
  let k = 0, p = 0, f = 0, c = 0;
  for (const [iid, a] of RMAP[id].ing) {
    const v = NUTR[iid];
    if (!v) continue;
    const grams = (GPU[iid] ? a * GPU[iid] : a) / 4;
    k += v[0] * grams / 100; p += v[1] * grams / 100; f += v[2] * grams / 100; c += v[3] * grams / 100;
  }
  return { kcal: Math.round(k), p: Math.round(p), f: Math.round(f), c: Math.round(c) };
}

/* אחוז הקלוריות מחלבון, שומן ופחמימות (4/9/4 קלוריות לגרם) */
function macroShare(n) {
  const kp = n.p * 4, kf = n.f * 9, kc = n.c * 4, t = kp + kf + kc || 1;
  const p = Math.round(kp / t * 100), f = Math.round(kf / t * 100);
  return { p, f, c: 100 - p - f };
}

/*
  מה אפשר לבשל ממה שיש בבית: לכל מנה, אילו מרכיבים חסרים (תבלינים ושמן נחשבים קיימים אם סומן שיש).
  מחזיר רשימה ממוינת: קודם מנות שלא חסר בהן כלום.
*/
function cookable(o) {
  const have = new Set(o.pantry || []);
  return poolFor(o).map(r => {
    const need = Array.from(new Set(r.ing.map(([iid]) => iid))).filter(iid => !(o.staples && ING[iid].st));
    const missing = need.filter(iid => !have.has(iid));
    return { id: r.id, missing, have: need.length - missing.length, need: need.length };
  }).filter(x => x.have > 0)
    .sort((a, b) => a.missing.length - b.missing.length || b.have - a.have);
}

/* ---------- ייבוא מתכון מטקסט חופשי ---------- */

function parseNumber(s) {
  const frac = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
  const m = s.match(/(\d+)\s*\/\s*(\d+)|(\d+(?:[.,]\d+)?)\s*([½¼¾⅓⅔])?|([½¼¾⅓⅔])/);
  if (!m) return null;
  if (m[1]) return Number(m[1]) / Number(m[2]);
  if (m[3]) return Number(m[3].replace(',', '.')) + (m[4] ? frac[m[4]] : 0);
  return frac[m[5]];
}

/* כמות ביחידות המרכיב: גרם/מ״ל, או מספר יחידות לביצים, פיתות ואגודות */
function parseAmount(line, iid) {
  const g = ING[iid];
  const n = parseNumber(line);
  const re = p => new RegExp(p.replace(/<</g, '(?<!\\p{L})').replace(/>>/g, '(?!\\p{L})'), 'iu');
  const U = [
    [re('ק"?ג|קילו|<<kg>>|<<кг>>'), x => x * 1000], [re('<<lbs?>>|<<pounds?>>'), x => x * 454], [re('<<oz>>|<<ounces?>>'), x => x * 28],
    [re('מ"?ל|<<ml>>|<<мл>>'), x => x], [re('ליטר|<<liters?>>|<<litres?>>|<<l>>|<<литр(а|ов)?>>|<<л>>'), x => x * 1000],
    [re("גרם|<<גר>>|<<ג׳>>|<<ג'>>|<<g>>|<<gr>>|<<грамм?(а|ов)?>>|<<гр>>|<<г>>"), x => x],
    [/כפית|כפיות|\btsp|teaspoon|ч\.? ?л|чайн/i, x => x * 5], [/כף|כפות|\btbsp|tablespoon|ст\.? ?л|столов/i, x => x * 15],
    [/כוס|כוסות|\bcups?\b|стакан/i, x => x * (CUP_G[iid] || 200)],
    [/שן|שיני|cloves?|зубч/i, x => x * 5], [/קופס|פחית|\bcans?\b|банк/i, x => x * (g.size || 400)],
    [/אגוד|bunch|пучок/i, x => (g.u === 'pcs' ? x : x * 50)],
  ];
  if (n !== null) for (const [re, f] of U) if (re.test(line)) return Math.round(f(n));
  if (g.u === 'pcs') return Math.max(1, Math.round(n || 1));
  if (n !== null) return Math.round(n * (PIECE_G[iid] || (g.m === 'pk' ? g.size : 100)));
  return g.st ? 10 : (PIECE_G[iid] || (g.m === 'pk' ? Math.min(g.size, 200) : 200));
}

/*
  מתכון מטקסט: מזהה מרכיבים, כמויות ושלבים, ומציע חלופות.
  מחזיר { name, ing: [[iid, amount]], extras: [שמות], unknown: [שורות], steps: [], subs: [{he,en,ru}] }
*/
function parseRecipe(text) {
  const lines = String(text || '').split(/\r?\n|•|·|;/).map(l => l.replace(/[#*_>]+/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const out = { name: '', ing: [], extras: [], unknown: [], steps: [], subs: [] };
  const seen = new Set();
  let mode = 'auto';
  const isStepHead = l => /^(אופן ה?הכנה|הוראות|ההכנה|הכנה|instructions|method|directions|steps|preparation|приготовление|способ приготовления|как готовить)(?=[\s:：.-]|$)/iu.test(l);
  const isIngHead = l => /^(מצרכים|רכיבים|מרכיבים|ingredients|ингредиенты|продукты)(?=[\s:：.-]|$)/iu.test(l);
  for (const raw of lines) {
    const l = raw.replace(/^[-–—\d]+[.)]\s+/, m => (/\d/.test(m) && mode === 'steps' ? '' : m.replace(/^[-–—]+/, ''))).trim();
    if (!out.name && !isIngHead(l) && !isStepHead(l) && l.length < 70 && !/https?:/i.test(l) && !/\d/.test(l.slice(0, 2))) { out.name = l.replace(/[^\p{L}\p{N} ,'"׳״-]/gu, '').trim(); continue; }
    if (isIngHead(l)) { mode = 'ing'; continue; }
    if (isStepHead(l)) { mode = 'steps'; continue; }
    if (/https?:|@\w/.test(l)) continue;
    const sub = SUBS.find(x => x.re.test(l));
    const hit = PARSE_ING.find(([, re]) => re.test(l));
    const long = l.length > 70 || /\.\s|[.!]$/.test(l) && l.split(' ').length > 9;
    if (mode === 'steps' || (mode === 'auto' && long && !(/^\d/.test(raw) && l.length < 60))) {
      if (l.split(' ').length >= 3) out.steps.push(l.replace(/^\d+[.)]\s*/, ''));
      continue;
    }
    if (sub && sub.he && !out.subs.includes(sub)) out.subs.push(sub);
    if (sub && sub.x && !sub.to) { const nm = sub.x; if (!out.extras.some(e => e.he === nm.he)) out.extras.push(nm); continue; }
    const iid = sub && sub.to ? sub.to : hit && hit[0];
    if (iid) {
      if (seen.has(iid)) continue;
      seen.add(iid);
      out.ing.push([iid, parseAmount(l, iid)]);
    } else if (!PARSE_SKIP.test(l) && l.length < 60 && /\p{L}/u.test(l)) out.unknown.push(l);
  }
  out.steps = out.steps.slice(0, 10);
  return out;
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

/* אלרגנים לפי מרכיב */
const ALLERGEN = { sesame: ['tahini'], egg: ['eggs'], fish: ['salmon', 'musht', 'tuna'], soy: ['soy'] };

function poolFor(o, m) {
  const al = (o.allergy || []).flatMap(a => ALLERGEN[a] || []);
  const likes = o.likes || {};
  const goal = o.goal || {};
  return RECIPES.filter(r => (!o.veg || r.veg) && (!o.gf || r.gf) && (!o.df || r.df)
    && (o.kosher === false || r.kosher !== false)
    && likes[r.id] !== -1
    && !r.ing.some(([iid]) => al.includes(iid))
    && (!goal.protein || ['b', 's'].some(x => mealsOf(r).includes(x)) || nutritionOf(r.id).p >= 30)
    && (!goal.light || mealsOf(r).includes('s') || nutritionOf(r.id).kcal <= 600)
    && (!m || mealsOf(r).includes(m))
    && (m !== 's' || !o.dessert || o.dessert.type === 'both' || (o.dessert.type === 'pareve' ? r.df : !r.df)));
}

/* לאילו ארוחות מתאימה מנה: b בוקר, l צהריים, d ערב, s קינוח */
function mealsOf(r) { return r.mt || ['l', 'd']; }
const MEAL_ORDER = ['b', 'l', 'd', 's'];

/* ימים עם קינוח לפי התדירות שנבחרה */
function dessertDays(o, n) {
  const f = (o.dessert && o.dessert.freq) || 'daily';
  const all = Array.from({ length: n }, (_, i) => i);
  if (f === '3') return all.filter(i => [1, 3, 5].includes(i));
  if (f === 'weekend') return all.filter(i => i >= 5);
  return all;
}

/* כל המנות של השבוע ברשימה אחת (לסל הקניות ולחיסכון) */
function weekIds(week, meals) {
  const out = [];
  for (const m of MEAL_ORDER) if ((meals || MEAL_ORDER).includes(m)) for (const id of (week[m] || [])) if (id) out.push(id);
  return out;
}

/* קינוח מתאים ליום: מי ששומר כשרות מקבל פרווה כשארוחת הערב בשרית */
function dessertOk(r, dinnerId, o) {
  if (o.kosher === false || !dinnerId) return true;
  const d = RMAP[dinnerId];
  return !(d && d.k === 'בשרי' && !r.df);
}

function weekPenalty(week) {
  let v = violations((week.d || []).filter(Boolean)) + violations((week.l || []).filter(Boolean));
  const n = Math.max((week.d || []).length, (week.l || []).length);
  for (let i = 0; i < n; i++) {
    const a = week.l && week.l[i] && RMAP[week.l[i]], b = week.d && week.d[i] && RMAP[week.d[i]];
    if (a && b && a.g === b.g) v++;
  }
  return v;
}

/*
  תכנון שבוע לכמה ארוחות ביום. o.meals = ['b','l','d','s'] (כל שילוב).
  לא חוזרת אותה מנה פעמיים בשבוע אם יש מספיק מנות, ונמנעים מאותו סוג חלבון בצהריים ובערב של אותו יום.
*/
function makeWeek(o, rng = Math.random) {
  const meals = MEAL_ORDER.filter(m => (o.meals || ['d']).includes(m));
  const n = o.nights;
  const pools = Object.fromEntries(meals.map(m => [m, poolFor(o, m)]));
  const sDays = new Set(dessertDays(o, n));
  let best = null, cheapest = null;
  const fit = [];
  for (let it = 0; it < 300; it++) {
    const used = new Set(), week = {};
    for (const m of ['d', 'l', 'b', 's'].filter(x => meals.includes(x))) {
      const pool = shuffle(pools[m], rng);
      const list = [];
      for (let i = 0; i < n; i++) {
        if (m === 's' && !sDays.has(i)) { list.push(null); continue; }
        const ok = r => (m !== 's' || dessertOk(r, week.d && week.d[i], o));
        let r = pool.find(x => !used.has(x.id) && ok(x));
        if (!r) r = pool.find(ok);
        if (!r) { list.push(null); continue; }
        used.add(r.id);
        list.push(r.id);
      }
      if (m === 'd' && n >= 6) {
        const j = list.findIndex(id => id && RMAP[id].sh);
        if (j >= 0 && j !== 5) [list[5], list[j]] = [list[j], list[5]];
      }
      week[m] = list;
    }
    const ids = weekIds(week, meals);
    const b = basket(ids, o);
    const c = { week, total: b.total, v: weekPenalty(week), score: scoreOf(b, ids, o) };
    if (!cheapest || c.total < cheapest.total) cheapest = c;
    if (c.total <= o.budget) fit.push(c);
  }
  if (fit.length) {
    const mv = Math.min(...fit.map(c => c.v));
    const top = fit.filter(c => c.v === mv).sort((a, b) => b.score - a.score);
    const k = top.slice(0, Math.max(1, Math.ceil(top.length / 4)));
    best = k[Math.floor(rng() * k.length)];
  } else best = cheapest;
  const short = meals.some(m => m !== 's' && pools[m].length < n);
  return { week: best ? best.week : {}, total: best ? best.total : 0, over: best ? best.total > o.budget : false, short };
}

/* החלפת מנה אחת בשבוע */
function swapSlot(week, m, i, o, rng = Math.random) {
  const meals = MEAL_ORDER.filter(x => (o.meals || ['d']).includes(x));
  const used = new Set(weekIds(week, meals));
  const cur = week[m][i];
  let pool = poolFor(o, m).filter(r => r.id !== cur && (m !== 's' || dessertOk(r, week.d && week.d[i], o)));
  const fresh = pool.filter(r => !used.has(r.id));
  if (fresh.length) pool = fresh;
  if (!pool.length) return null;
  const v0 = weekPenalty(week);
  const opts = pool.map(r => {
    const w = Object.assign({}, week, { [m]: week[m].slice() });
    w[m][i] = r.id;
    return { week: w, v: weekPenalty(w), total: basket(weekIds(w, meals), o).total };
  });
  const ok = opts.filter(x => x.total <= o.budget && x.v <= v0);
  if (ok.length) { const x = ok[Math.floor(rng() * ok.length)]; return { week: x.week, id: x.week[m][i], fit: true }; }
  const x = opts.sort((a, b) => a.total - b.total)[0];
  return { week: x.week, id: x.week[m][i], fit: false };
}

/* מתכונים שהמשתמש הוסיף: נכנסים ל־RECIPES בזמן ריצה, והתכונות שלהם מחושבות מהמרכיבים */
const MEAT = ['chickenBreast', 'thighs', 'drumsticks', 'pargiyot', 'beef'];
const FISH = ['salmon', 'musht', 'tuna'];
const DAIRY = ['feta', 'mozz', 'cream'];
const GLUTEN = ['pasta', 'couscous', 'petitim', 'breadcrumbs', 'flour', 'soy', 'pita', 'bulgur'];

function recipeFlags(ing, extras) {
  const ids = ing.map(([iid]) => iid);
  const ex = (extras || []).map(x => (typeof x === 'string' ? x : [x.he, x.en, x.ru].join(' '))).join(' ');
  const meat = ids.some(i => MEAT.includes(i)) || /פסטרמה|pastrami|пастром/i.test(ex);
  const dairy = ids.some(i => DAIRY.includes(i)) || /שמנת|גבינה|חמאה|יוגורט|לבן|cream|cheese|butter|yogh?urt|kefir|leben|сметан|сыр|масло|йогурт|кефир|творог/i.test(ex);
  const fish = ids.some(i => FISH.includes(i));
  return {
    veg: !meat && !fish, gf: !ids.some(i => GLUTEN.includes(i)), df: !dairy,
    kosher: !(meat && dairy), k: meat && dairy ? 'לא כשר' : meat ? 'בשרי' : dairy ? 'חלבי' : 'פרווה',
    g: meat ? (ids.includes('beef') ? 'בקר' : 'עוף') : fish ? 'דג' : ids.includes('pasta') ? 'פסטה' : ids.some(i => ['lentils', 'chickpeas'].includes(i)) ? 'קטניות' : 'ירקות',
  };
}

function registerCustom(list) {
  for (let i = RECIPES.length - 1; i >= 0; i--) if (RECIPES[i].custom) { delete RMAP[RECIPES[i].id]; RECIPES.splice(i, 1); }
  for (const c of list || []) {
    if (!c || !c.id || !Array.isArray(c.ing)) continue;
    const ing = c.ing.filter(([iid, a]) => ING[iid] && a > 0);
    const r = Object.assign({ t: 30, sh: false, steps: [] }, c, recipeFlags(ing, c.extras), { ing, custom: true });
    RECIPES.push(r);
    RMAP[r.id] = r;
  }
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
function scoreOf(b, ids, o) {
  const likes = (o && o.likes) || {};
  return b.promoSaved + b.homeValue + ids.filter(id => likes[id] === 1).length * 8;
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
    const c = { ids, total: b.total, v: violations(ids), score: scoreOf(b, ids, o) };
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
  module.exports = { makeWeek, swapSlot, weekIds, mealsOf, dessertDays, makePlan, swapMeal, basket, mealCost, poolFor, violations, savingsFor, weekKey, savingsTotals, priceInfo, chainReal, nutritionOf, macroShare, cookable, parseRecipe, registerCustom, recipeFlags };
}
