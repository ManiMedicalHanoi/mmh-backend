# Ghép tài liệu (web hãng: research/dental/docs/<hãng>.json · Drive MMH: docs/drive_hits.json · tra tay: docs/manual.json) vào dòng SP (out/lines_mat.json)
# ⇒ out/docs_rows.json: mỗi dòng SP, mỗi loại tài liệu (IFU · Brochure / catalogue · Tài liệu kỹ thuật · SDS) 1 link tốt nhất + link phụ.
import json, os, re, glob, unicodedata
import sys
D = os.path.join(os.path.dirname(__file__), '../../research/dental')
SET = (sys.argv[1] if len(sys.argv) > 1 else '')
SFX = ('_' + SET) if SET else ''
na = lambda s: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().lower())
lines = json.load(open(f'{D}/out/lines_{SET or "mat"}.json'))
drive = json.load(open(f'{D}/docs/drive_hits.json')) if os.path.exists(f'{D}/docs/drive_hits.json') else []
manual = json.load(open(f'{D}/docs{SFX}/manual.json')) if os.path.exists(f'{D}/docs{SFX}/manual.json') else {}
web, KW, W2 = {}, {}, {}
for f in glob.glob(f'{D}/docs2{SFX}/*.json'):
    j = json.load(open(f))
    for l in j['lines']: W2[(na(j['brand']), l['model'])] = l['hits']
for f in glob.glob(f'{D}/docs{SFX}/*.json'):
    if os.path.basename(f) in ('drive_hits.json', 'manual.json'): continue
    j = json.load(open(f)); web[na(j['brand'])] = j
    for l in j.get('lines', []): KW[(na(j['brand']), l['model'])] = l.get('kw') or []
KINDS = ['IFU', 'Brochure / catalogue', 'Tài liệu kỹ thuật', 'SDS']
PAT = [('SDS', r'\bsds\b|msds|safety.?data|sicherheitsdaten'), ('Brochure / catalogue', r'catalog'), ('IFU', r'ifu|instruction|directions|gebrauch|manual|hdsd|hướng dẫn sử dụng'),
       ('Tài liệu kỹ thuật', r'technical|test|scientific|tpp|product.?profile|documentation|report|study|data.?sheet|whitepaper'),
       ('Brochure / catalogue', r'brochure|catalog|flyer|leaflet|prospekt|sales?.?sheet|sell.?sheet|product.?sheet|presentation|portfolio|guide|card|folleto')]
def kind(s, k0=''):
    for k, p in PAT:
        if re.search(p, s, re.I): return k
    return k0 if k0 in KINDS else ''
GENERIC = re.compile(r'downloads?/?$|download-?cent|downloadcenter|/eifu/?$|/links/|solved.?with|privacy|terms|cookie|catalogue-?general|price.?list', re.I)
def score(t, u, kw, src):
    s, x = 0, na(t + ' ' + u)
    if kw and all(k in x for k in kw[:2]): s += 6
    elif kw and kw[0] in x: s += 3
    if re.search(r'(^|[^a-z])(en|eng|english|us|en_li|en-us|int)([^a-z]|$)', (t + ' ' + u).lower()): s += 2
    if re.search(r'[-_/ ](de|fr|es|it|pl|nl|el|pt|ru|cz|cs|tr|jp|ja|kr|ko)([-_/. ]|$)|deutsch|franz|span|ital|poln|griech|niederl', (t + ' ' + u).lower()) and not re.search(r'englis', (t + u).lower()): s -= 3
    if src == 'Drive MMH': s += 1
    if u.lower().split('?')[0].endswith('.pdf'): s += 1
    return s
# link chung: cùng URL xuất hiện ở ≥ 3 dòng SP của 1 hãng
from collections import Counter
USE = Counter()
for bk, j in web.items():
    for u in {(d['u'], p['url'].rstrip('/').split('/')[-1]) for p in j['pages'] for d in (p.get('docs') or [])}: USE[(bk, u[0])] += 1
# catalogue chung của hãng trên Drive MMH (dự phòng khi dòng SP không có brochure riêng)
CATB = {}
for f in drive:
    t = f['title']
    if not re.search(r'catalog|^nti\.pdf', t, re.I) or re.search(r'ortho|restoration' if SET else r'endo|burs|ortho|mui khoan|mũi khoan', t, re.I): continue
    for bkey, pat in [('voco', 'voco'), ('tokuyama', 'tokuyama'), ('gc', r'(^|[^a-z])gc([^a-z]|$)'), ('coltene', 'coltene'), ('ivoclar', 'ivoclar'), ('shofu', 'shofu'), ('3m', r'(^|[^a-z0-9])3m'),
                      ('fgm', 'fgm'), ('metabiomed', 'meta biomed'), ('vericom', 'vericom'), ('spidentdental', 'spident'), ('sdi', r'(^|[^a-z])sdi'), ('dentsplysirona', 'densply|dentsply'), ('dmg', r'(^|[^a-z])dmg'), ('kerr', 'kerr'), ('fkg', 'fkg'), ('micromega', 'micro mega|micro-mega'), ('diadent', 'diadent|dia fil'), ('mani', r'general mani|mani general'), ('komet', 'komet'), ('perfectendo', 'perfect'), ('sswhite', 'sswhite|ss white'), ('nti', r'^nti')]:
        if re.search(pat, t.lower()) and bkey not in CATB: CATB[bkey] = f
COMMON = set('file files bur burs niti k h rotary hand diamond carbide bulk fill flow flo universal nano micro composite bond injectable kit plus one ii iii x xt a1 a2 a3 b1 se up high low gel ml pack refill syringe the new'.split())
def toks(t):
    t = re.sub(r'([a-z])([A-Z])', r'\1 \2', t); t = re.sub(r'(?i)composite', ' composite', t)
    w = [x for x in re.split(r'[^a-z0-9]+', unicodedata.normalize('NFD', t).encode('ascii', 'ignore').decode().lower()) if x]
    return set(w) | {a + b for a, b in zip(w, w[1:])}
FAM = [('mani', r'mani|mmh|jizai|compath|glide ?finder|d ?finder|rt ?file|dia-?burs|^k-files _|^medium k-files|^3carbide|^36stainless'), ('dentsplysirona', r'protaper|trunatomy|waveone|dentsply|densply|ceram ?x|sdr|spectrum|prime ?& ?bond'),
       ('coltene', r'hyflex|coltene|brilliant|one coat|nt-premium'), ('3m', r'filtek|clinpro|single bond|3m'), ('ivoclar', r'tetric|ivoclar|empress|heliobond'),
       ('gc', r'g-?aenial|solare|everx|g-?bond|gc '), ('shofu', r'beautifil|shofu'), ('tokuyama', r'palfique|estelite|omnichroma|tokuyama'), ('kerr', r'kerr|optibond|harmonize|sonicfill'),
       ('fkg', r'fkg|race|xp-?endo'), ('micromega', r'micro ?mega|one ?curve'), ('diadent', r'diadent|dia fil'), ('vericom', r'vericom|denfil'), ('metabiomed', r'meta biomed|nexcomp')]
def fam_of(title):
    t = title.lower(); return {b for b, p in FAM if re.search(p, t)}
def drive_ok(title, kw, brand, NAME=''):
    f = fam_of(title)
    if f and na(brand) not in f and not (na(brand) == 'dentsplysirona' and 'dentsplysirona' in f): return False
    if not kw or re.search(r'benh.?vien|cong.?ty|bao.?gia|quotation|de.?xuat|^viet_', na(title).replace('',''), re.I) or re.search(r'bệnh viện|công ty|báo giá|^viet_', title.lower()): return False
    T = toks(title)
    ks = kw[:3]
    words = lambda t: set(re.split(r'[^a-z0-9]+', unicodedata.normalize('NFD', t).encode('ascii', 'ignore').decode().lower()))
    if {'gingiva','enamel','lx5','flow','injectable','bulk','sculpt','posterior','anterior','one','quick','stains','primer','core'} & words(title) - words(NAME): return False
    if not all(k in T for k in ks): return False
    bt = {na(x) for x in re.split(r'\W+', brand) if len(x) > 1} | ({'mani', 'mmh'} if na(brand) == 'mani' else set())
    if na(brand) == 'mani': return bool(bt & T) or any(k in ('jizai','endocompath','compath','glidefinder','dfinder','rtfile','diaburs') for k in ks)
    return bool(bt & T) or any(k not in COMMON and len(k) >= 4 for k in ks)
out = []
for l in lines:
    bk = na(l['brand']); kw = [na(k) for k in (KW.get((bk, l['model'])) or [])] or ([na(l['model'])] if l['model'] else [])
    kw = [k for k in kw if len(k) > 1 and not re.fullmatch(r'\d+(g|ml|gr|mm)?|vivadent|espe|solventum|kit|set|refill|pack|intro|starter|syringe|tube|mau|màu', k)]
    cand = []; PG = []
    j = web.get(bk)
    if j:
        for p in j['pages']:
            if l['model'] not in (p.get('models') or []): continue
            PG.append(p['url'])
            for d in p.get('docs') or []:
                t, u = d.get('t') or '', d['u']
                if (GENERIC.search(u) or GENERIC.search(t)) and 'details=' not in u: continue
                if USE[(bk, u)] >= 3 and not (kw and all(k in na(t + u) for k in kw[:2])): continue
                k = kind(t + ' ' + u, d.get('k'))
                if not k: continue
                if not (kw and kw[0] in na(t + u)):   # link không mang tên SP ⇒ chỉ nhận nếu trang chỉ có 1 dòng SP và là PDF
                    if (len(p.get('models') or []) > 1 or not u.lower().split('?')[0].endswith('.pdf')) and 'details=' not in u: continue
                cand.append((k, t or os.path.basename(u), u, 'Web hãng', p['url']))
    for h in W2.get((bk, l['model']), []):
        if not (kw and kw[0] in na(h['t'] + h['u'])) and h.get('via') == 'page' and not (kw and kw[0] in na(h.get('ptitle', ''))): continue
        k = kind(h['t'] + ' ' + h['u'], h.get('k'))
        if k: cand.append((k, h['t'] or os.path.basename(h['u']), h['u'], 'Web hãng', h.get('page', '')))
    for f in drive:
        NAME = l['name']
        if drive_ok(f['title'], kw, l['brand'], NAME):
            k = kind(f['title']) or 'Brochure / catalogue'; cand.append((k, f['title'], f['url'], 'Drive MMH', ''))
    for m in manual.get(f"{l['brand']}|{l['model']}", []): cand.append((m['k'], m['t'], m['u'], m.get('src', 'Web hãng'), m.get('page', '')))
    if not any(c[0] == 'Brochure / catalogue' for c in cand):
        for m in manual.get(f"{l['brand']}|_brand", []): cand.append((m['k'], m['t'], m['u'], m.get('src', 'Web hãng'), ''))
    if not any(c[0] == 'Brochure / catalogue' for c in cand) and bk in CATB:
        f = CATB[bk]; cand.append(('Brochure / catalogue', 'Catalogue chung của hãng: ' + f['title'], f['url'], 'Drive MMH', ''))
    row = {k: v for k, v in l.items()}; row['docs'] = {}; row['page'] = next((c[4] for c in cand if c[4]), '') or (sorted(PG, key=lambda u: (not re.search(r'/en[_-](us|li|eme)|/en/', u), len(u)))[0] if PG else '')
    for k in KINDS:
        cs = sorted([c for c in cand if c[0] == k], key=lambda c: -score(c[1], c[2], kw, c[3]))
        seen = []; [seen.append(c) for c in cs if c[2] not in [x[2] for x in seen]]
        if seen: row['docs'][k] = [{'t': c[1], 'u': c[2], 'src': c[3]} for c in seen[:3]]
    out.append(row)
json.dump(out, open(f'{D}/out/docs_rows{SFX}.json', 'w'), ensure_ascii=False)
need = [{'brand': r['brand'], 'model': r['model'], 'name': r['name'], 'kw': KW.get((na(r['brand']), r['model'])) or []} for r in out if not r['docs'].get('IFU')]
json.dump(need, open(f'{D}/out/need_docs{SFX}.json', 'w'), ensure_ascii=False)
print('Cần tìm thêm (chưa có IFU):', len(need))
print('Dòng SP:', len(out), '· có tài liệu:', sum(1 for r in out if r['docs']), '· IFU:', sum(1 for r in out if r['docs'].get('IFU')),
      '· Brochure:', sum(1 for r in out if r['docs'].get('Brochure / catalogue')), '· Kỹ thuật:', sum(1 for r in out if r['docs'].get('Tài liệu kỹ thuật')))
