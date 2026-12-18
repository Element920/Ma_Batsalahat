"""
עדכון מחירים יומי ל"מה בתפריט".

מוריד את קבצי המחירים והמבצעים (חוק שקיפות המחירים) של כל רשת ב-config.json,
מתאים מוצר לכל מרכיב, וכותב את site/prices.js ואת scraper/report.md.
רשת שנכשלת שומרת את הנתונים הקודמים שלה, כדי שהאתר לא יישאר בלי מחירים.

רק ספריות סטנדרטיות של פייתון. הרצה: python scraper/update.py
"""
import ftplib, gzip, io, json, os, re, ssl, sys, time, urllib.request, zipfile
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from parse import prices as parse_prices, promos as parse_promos  # noqa: E402

IL = timezone(timedelta(hours=2))
UA = {'User-Agent': 'Mozilla/5.0 (Ma_Batsalahat price updater; +https://github.com/Element920/Ma_Batsalahat)'}

# יחידות כמו ב-site/data.js
KG = {'tomato', 'cucumber', 'onion', 'potato', 'carrot', 'pepper', 'eggplant', 'zucchini', 'sweetpotato', 'lemon',
      'garlic', 'chickenBreast', 'thighs', 'drumsticks', 'pargiyot', 'salmon', 'musht'}
PCS = {'eggs', 'pita', 'parsley'}


def log(*a):
    print(*a, flush=True)


def unpack(raw):
    """קבצים מגיעים כ-gz, לפעמים כ-zip ולפעמים כ-XML רגיל."""
    if raw[:2] == b'\x1f\x8b':
        return gzip.decompress(raw)
    if raw[:2] == b'PK':
        z = zipfile.ZipFile(io.BytesIO(raw))
        return z.read(z.namelist()[0])
    return raw


def write_tmp(name, data):
    os.makedirs(os.path.join(HERE, 'tmp'), exist_ok=True)
    p = os.path.join(HERE, 'tmp', name)
    with open(p, 'wb') as f:
        f.write(data)
    return p


# ---------- שופרסל: אתר HTTPS עם קישורים לקבצים ----------

def http(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def shufersal_latest(cat, store):
    html = http(f'https://prices.shufersal.co.il/FileObject/UpdateCategory?catID={cat}&storeId={store}').decode('utf8', 'replace')
    links = [l.replace('&amp;', '&') for l in re.findall(r'https://pricesprodpublic\.blob\.core\.windows\.net/[^"\']+', html)]
    if not links:
        raise RuntimeError(f'no files for cat {cat} store {store}')
    links.sort(key=lambda u: re.search(r'-(\d{8,12})', u.split('?')[0].split('/')[-1]).group(1) if re.search(r'-(\d{8,12})', u) else '', reverse=True)
    return unpack(http(links[0]))


def shufersal_files(cfg):
    store = cfg['store']
    stores_xml = shufersal_latest(5, 0)
    branch = store_name(stores_xml, store) or cfg.get('branch', '')
    return shufersal_latest(2, store), shufersal_latest(4, store), branch


# ---------- רמי לוי, יוחננוף ועוד: שרת FTP משותף (Cerberus) ----------

def cerberus_connect(cfg):
    host = cfg.get('host', 'url.retail.publishedprices.co.il')
    ctx = ssl.create_default_context()
    # לתעודה של השרת יש שם *.publishedprices.co.il שלא מכסה את url.retail.
    # לכן בודקים שהתעודה תקפה ושייכת לדומיין publishedprices.co.il, במקום התאמה מדויקת לשם השרת.
    ctx.check_hostname = False
    ftp = ftplib.FTP_TLS(host, context=ctx, timeout=120)
    ftp.trust_server_pasv_ipv4_address = True
    ftp.login(cfg['user'], cfg.get('password', ''))
    cert = ftp.sock.getpeercert()
    names = [v for k, v in cert.get('subjectAltName', ()) if k == 'DNS'] + \
            [v for rdn in cert.get('subject', ()) for k, v in rdn if k == 'commonName']
    if not any(n.endswith('publishedprices.co.il') for n in names):
        raise RuntimeError(f'unexpected certificate names {names}')
    ftp.prot_p()
    return ftp


def ftp_get(ftp, name):
    buf = io.BytesIO()
    ftp.retrbinary('RETR ' + name, buf.write)
    return unpack(buf.getvalue())


def file_store(name):
    """מספר הסניף מתוך שם הקובץ: PriceFull<רשת>-<תת רשת>-<סניף>-<תאריך>, או בלי תת רשת."""
    m = re.match(r'^[A-Za-z]+\d{13}-(\d{3})-(\d{3})-\d{8}', name)
    if m:
        return str(int(m.group(2)))
    m = re.match(r'^[A-Za-z]+\d{13}-(\d{3,4})-\d{8}', name)
    return str(int(m.group(1))) if m else None


def stamp(name):
    m = re.search(r'-(\d{12})(?:\D|$)', name) or re.search(r'-(\d{8,14})(?:\D|$)', name)
    return m.group(1) if m else ''


def cerberus_files(cfg):
    ftp = cerberus_connect(cfg)
    try:
        names = ftp.nlst()
        log(f"  {cfg['user']}: {len(names)} files on server")
        stores = sorted([n for n in names if n.lower().startswith('stores')], key=stamp)
        stores_xml = ftp_get(ftp, stores[-1]) if stores else b''
        store = cfg.get('store') or pick_big_store(ftp, names, stores_xml, cfg.get('prefer', []))
        if not store:
            raise RuntimeError('could not choose a store')
        sid = str(int(store))
        def latest(prefix):
            c = sorted([n for n in names if n.startswith(prefix) and file_store(n) == sid], key=stamp)
            if not c:
                raise RuntimeError(f'no {prefix} for store {sid}')
            return c[-1]
        pf, rf = latest('PriceFull'), latest('PromoFull')
        log(f'  using {pf} and {rf}')
        branch = store_name(stores_xml, store) or cfg.get('branch', '')
        return ftp_get(ftp, pf), ftp_get(ftp, rf), branch
    finally:
        try:
            ftp.quit()
        except Exception:
            pass


# ---------- סניפים ----------

def stores_list(xml_bytes):
    out = []
    if not xml_bytes:
        return out
    try:
        root = ET.fromstring(xml_bytes)
    except ET.ParseError:
        return out
    for s in root.iter():
        if s.tag.lower() in ('store', 'branch'):
            f = {c.tag.lower(): (c.text or '').strip() for c in s}
            sid = f.get('storeid') or f.get('storeId'.lower())
            name = f.get('storename', '')
            city = f.get('city', '')
            if sid:
                out.append((sid.lstrip('0') or '0', name, city, f.get('address', '')))
    return out


def store_name(xml_bytes, store):
    want = str(store).lstrip('0') or '0'
    for sid, name, city, addr in stores_list(xml_bytes):
        if sid == want:
            return name
    return ''


def pick_big_store(ftp, names, xml_bytes, prefer):
    """מבין הסניפים שמתאימים למילים המועדפות, בוחר את זה עם קובץ המחירים הגדול ביותר (הכי הרבה מוצרים)."""
    st = stores_list(xml_bytes)
    log(f'  {len(st)} stores in stores file')
    cands = [sid for sid, name, city, addr in st if any(w in name or w in city or w in addr for w in prefer)] or [s[0] for s in st]
    log('  candidates: ' + ', '.join(f'{sid}:{n}' for sid, n, c, a in st if sid in cands[:25]))
    best, best_size = None, -1
    for sid in cands[:25]:
        files = sorted([n for n in names if n.startswith('PriceFull') and file_store(n) == str(int(sid))], key=stamp)
        if not files:
            continue
        try:
            size = ftp.size(files[-1]) or 0
        except ftplib.Error:
            size = 0
        if size > best_size:
            best, best_size = sid, size
    log(f'  chose store {best} ({best_size} bytes) from {len(cands)} candidates')
    return best


def pick_store(xml_bytes, prefer):
    st = stores_list(xml_bytes)
    for word in prefer:
        for sid, name, city, addr in st:
            if word in name or word in city or word in addr:
                return sid
    return st[0][0] if st else None


# ---------- התאמת מוצרים ----------

SIZE_RE = re.compile(r'(\d+(?:\.\d+)?)\s*(ק"ג|קג|קילו|ליטר|ל\b|ל$|מ"ל|מל|גרם|גר|ג\b|ג$)')


def size_from_name(it):
    """כשהיחידה בקובץ חסרה, מנסים לקרוא את הגודל מהשם, למשל 'שמן קנולה 1 ליטר'."""
    m = SIZE_RE.search(it['name'])
    if not m:
        return None
    q, u = float(m.group(1)), m.group(2)
    if u in ('ק"ג', 'קג', 'קילו'):
        return q, 'קילוגרם'
    if u in ('ליטר', 'ל'):
        return q, 'ליטר'
    if u in ('מ"ל', 'מל'):
        return q, 'מיליליטר'
    return q, 'גרם'


def known_unit(u):
    return any(x in u for x in ('קילו', 'ק"ג', 'גרם', 'ליטר', 'מ"ל', 'יחיד'))


def per_base(it, iid):
    """מחיר לק"ג (מרכיב במשקל) או לגרם/מ"ל (אריזה). None אם אי אפשר לחשב."""
    try:
        q = float(it['qty'] or 0)
    except ValueError:
        q = 0
    u = it['unit']
    if not it['w'] and not known_unit(u):
        guess = size_from_name(it)
        if guess:
            q, u = guess
    if iid in KG:
        if it['w']:
            return it['p']
        g = q * 1000 if ('קילו' in u or 'ק"ג' in u) else (q if 'גרם' in u else 0)
        return it['p'] / g * 1000 if g else None
    if iid in PCS:
        return it['p']
    if 'קילו' in u or 'ק"ג' in u or ('ליטר' in u and 'מיליליטר' not in u):
        q *= 1000
    elif not ('גרם' in u or 'מיליליטר' in u or 'מ"ל' in u):
        return None
    return it['p'] / q if q else None


def entry(it, iid):
    e = {'item': it['name'] if len(it['name']) <= 40 else it['name'][:39] + '…', 'code': it['code']}
    try:
        q = float(it['qty'] or 0)
    except ValueError:
        q = 0
    u = it['unit']
    if not it['w'] and not known_unit(u):
        guess = size_from_name(it)
        if guess:
            q, u = guess
    if iid in KG:
        e['p'] = round(per_base(it, iid), 2)
    else:
        e['p'] = it['p']
        if iid not in PCS:
            if 'קילו' in u or 'ק"ג' in u or ('ליטר' in u and 'מיליליטר' not in u):
                e['size'] = q * 1000
            else:
                e['size'] = q
    return e


def match(items, rules, prefer_codes, reference, ref_size=None):
    ref_size = ref_size or {}
    by_code = {i['code']: i for i in items}
    out, how = {}, {}
    near = {}
    for iid, rule in rules.items():
        if iid.startswith('_'):
            continue
        hit = None
        for c in prefer_codes.get(iid, []):
            if c in by_code and by_code[c]['p'] > 0 and per_base(by_code[c], iid) is not None:
                hit, method = by_code[c], 'ברקוד'
                break
        if not hit:
            cands = []
            for it in items:
                n = it['name']
                if it['p'] <= 0:
                    continue
                if not all(re.search(k, n) for k in rule['inc']) or any(re.search(k, n) for k in rule.get('exc', [])):
                    continue
                if iid not in KG and it['w']:
                    continue  # אריזה: לא מוצר במשקל
                pb = per_base(it, iid)
                if pb is None:
                    continue
                ref = reference.get(iid)
                if ref and not (0.5 * ref <= pb <= 2.0 * ref):
                    continue
                e = entry(it, iid)
                rs = ref_size.get(iid) or rule.get('size')
                fit = 0 if (not rs or not e.get('size') or 0.5 * rs <= e['size'] <= 2 * rs) else 1
                # מרכיב במשקל: עדיף מוצר שנמכר במשקל, ואז אריזה של עד 2 ק"ג
                if iid in KG and not it['w']:
                    try:
                        kg = float(it['qty'] or 0) * (1 if ('קילו' in it['unit'] or 'ק"ג' in it['unit']) else 0.001)
                    except ValueError:
                        kg = 0
                    if kg <= 0 or kg > 2:
                        continue
                    fit += 1
                cands.append((fit, pb, it))
            if cands:
                cands.sort(key=lambda x: (x[0], x[1]))
                hit, method = cands[0][2], 'לפי שם'
        if hit:
            out[iid] = hit
            how[iid] = method
        else:
            key = rule['inc'][0]
            near[iid] = [f"{it['name']} ({it['qty']} {it['unit']}{', משקל' if it['w'] else ''}) ₪{it['p']}"
                         for it in items if re.search(key, it['name'])][:8]
    NEAR.update({k: v for k, v in near.items()})
    return out, how


def promo_for(pr, item, weighted):
    if 'תו זהב' in pr['desc']:
        return None
    try:
        dprice = float(pr['dprice'] or 0)
        mn = float(pr['minqty'] or 1)
        dper = float(pr['dper']) if pr['dper'] else 0
    except ValueError:
        return None
    r = pr['reward']
    if r in ('3', '2'):
        unit = dprice
    elif r in ('10', '1'):
        unit = (dper if (weighted and dper) else dprice / mn) if mn > 0 else 0
    else:
        return None
    reg = item['p']
    if unit <= 0 or unit > reg * 0.95:
        return None
    unit = round(unit, 2)
    end = datetime.fromisoformat(pr['end'])
    endt = f'{end.day}.{end.month}'
    cond = ' בקנייה מעל ₪100' if 'מותנה' in pr['desc'] else ''
    if weighted:
        mnk = mn if mn >= 0.5 else 0
        d = f'מבצע ₪{unit:g} לק״ג' + (f' (מ־{mnk:g} ק״ג)' if mnk else '') + cond + f' · עד {endt}'
        return {'p': unit, 'min': mnk, 'd': d, 'until': pr['end']}
    mnp = int(round(mn)) if mn >= 1 else 1
    d = (f'מבצע {mnp} ב־₪{dprice:g}' if mnp > 1 else f'מבצע ₪{unit:g}') + cond + f' · עד {endt}'
    return {'p': unit, 'min': mnp, 'd': d, 'until': pr['end']}


def build_chain(price_xml, promo_xml, branch, rules, prefer_codes, reference, ref_size):
    items = parse_prices(write_tmp('p.xml', price_xml))
    promos = parse_promos(write_tmp('r.xml', promo_xml), datetime.now())
    log(f'  {len(items)} products, {len(promos)} active promo lines')
    matched, how = match(items, rules, prefer_codes, reference, ref_size)
    by = {}
    for pr in promos:
        by.setdefault(pr['code'], []).append(pr)
    out = {}
    for iid, it in matched.items():
        e = entry(it, iid)
        weighted = iid in KG and it['w']
        ps, seen = [], set()
        for x in sorted(filter(None, (promo_for(pr, it, weighted) for pr in by.get(it['code'], []))), key=lambda x: x['p']):
            if x['d'] not in seen:
                seen.add(x['d'])
                ps.append(x)
        if ps:
            e['promos'] = ps
        e['how'] = how[iid]
        out[iid] = e
    return {'branch': branch, 'date': datetime.now(IL).date().isoformat(), 'items': out}


# ---------- קבצי פלט ----------

def read_existing(path):
    try:
        s = open(path, encoding='utf8').read()
        return json.loads(s[s.index('{'):s.rstrip().rindex(';')])
    except Exception:
        return {'chains': {}}


def write_js(path, data):
    js = '/* נוצר אוטומטית מקבצי המחירים של הרשתות (חוק שקיפות המחירים). לא לערוך ידנית. */\nconst PRICES = ' + \
         json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c') + ';\n'
    open(path, 'w', encoding='utf8').write(js)


def report(data, errors, names):
    lines = ['# דוח התאמת מחירים', '', f"עודכן: {data['updated']}", '']
    for cid, c in data['chains'].items():
        lines += [f"## {names.get(cid, cid)} · {c.get('branch', '')} · {c.get('date', '')}", '',
                  '| מרכיב | מוצר | ברקוד | מחיר | התאמה | מבצע |', '|---|---|---|---|---|---|']
        for iid, e in sorted(c['items'].items()):
            pr = ' / '.join(p['d'] for p in e.get('promos', []))
            size = f" ({e['size']:g})" if e.get('size') else ''
            lines.append(f"| {iid} | {e['item']}{size} | {e['code']} | {e['p']} | {e.get('how', '')} | {pr} |")
        missing = sorted(set(k for k in RULES if not k.startswith('_')) - set(c['items']))
        if missing:
            lines += ['', 'לא נמצאו: ' + ', '.join(missing)]
            for k in missing:
                cand = NEAR_BY.get(cid, {}).get(k)
                if cand:
                    lines.append(f'- {k}, מוצרים דומים בקובץ: ' + ' | '.join(cand))
        lines.append('')
    if errors:
        lines += ['## שגיאות בהרצה האחרונה', ''] + [f'- {k}: {v}' for k, v in errors.items()]
    open(os.path.join(HERE, 'report.md'), 'w', encoding='utf8').write('\n'.join(lines) + '\n')


NEAR = {}
NEAR_BY = {}
RULES = json.load(open(os.path.join(HERE, 'maps', 'rules.json'), encoding='utf8'))


def main():
    cfg = json.load(open(os.path.join(HERE, 'config.json'), encoding='utf8'))
    out_path = os.path.join(ROOT, 'site', 'prices.js')
    old = read_existing(out_path)
    shuf_map = json.load(open(os.path.join(HERE, 'maps', 'shufersal.json'), encoding='utf8'))
    prefer = {k: [v] for k, v in shuf_map.items()}
    for k, r in RULES.items():
        if not k.startswith('_'):
            prefer.setdefault(k, [])
            prefer[k] = r.get('codes', []) + prefer[k]
    chains, errors, reference, ref_size = {}, {}, {}, {}
    names = {}
    for cid, c in cfg['chains'].items():
        names[cid] = c['name']
        log(f'== {cid}')
        try:
            fetch = shufersal_files if c['type'] == 'shufersal' else cerberus_files
            for attempt in range(4):
                try:
                    p, r, branch = fetch(c)
                    break
                except (OSError, EOFError, ftplib.Error) as e:
                    if attempt == 3:
                        raise
                    log(f'  retry {attempt + 1} after {type(e).__name__}: {e}')
                    time.sleep(20 * (attempt + 1))
            NEAR.clear()
            res = build_chain(p, r, branch, RULES, prefer, reference, ref_size)
            NEAR_BY[cid] = dict(NEAR)
            if len(res['items']) < 30:
                raise RuntimeError(f"only {len(res['items'])} ingredients matched")
            chains[cid] = res
            log(f"  matched {len(res['items'])} ingredients at {branch}")
        except Exception as e:
            errors[cid] = f'{type(e).__name__}: {e}'
            log(f'  FAILED: {errors[cid]}')
            if cid in old.get('chains', {}):
                chains[cid] = old['chains'][cid]
                log('  kept previous data')
        # הרשת הראשונה (שופרסל) משמשת מחיר ייחוס לבדיקת סבירות של התאמות לפי שם
        if cid in chains and not reference:
            for iid, e in chains[cid]['items'].items():
                reference[iid] = e['p'] / e['size'] if e.get('size') else e['p']
                if e.get('size'):
                    ref_size[iid] = e['size']
    data = {'updated': datetime.now(IL).isoformat(timespec='minutes'), 'chains': chains}
    write_js(out_path, data)
    report(data, errors, names)
    log('done:', {k: len(v['items']) for k, v in chains.items()}, 'errors:', list(errors))
    if not chains:
        sys.exit(1)


if __name__ == '__main__':
    main()
