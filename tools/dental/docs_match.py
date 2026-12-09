# Ghép tài liệu (web hãng: research/dental/docs/<hãng>.json · Drive MMH: research/dental/docs/drive_hits.json) vào dòng SP (out/lines_mat.json)
# ⇒ research/dental/out/docs_rows.json: 1 dòng / dòng SP, cột IFU · Brochure / catalogue · Tài liệu kỹ thuật · SDS · Trang SP hãng · Nguồn.
import json, os, re, glob, unicodedata
D = os.path.join(os.path.dirname(__file__), '../../research/dental')
na = lambda s: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().lower())
lines = json.load(open(f'{D}/out/lines_mat.json'))
drive = json.load(open(f'{D}/docs/drive_hits.json')) if os.path.exists(f'{D}/docs/drive_hits.json') else []
web = {}
for f in glob.glob(f'{D}/docs/*.json'):
    if f.endswith('drive_hits.json'): continue
    j = json.load(open(f)); web[na(j['brand'])] = j
KIND = [('IFU', r'ifu|instruction|directions|gebrauch|hdsd|use'), ('Brochure / catalogue', r'brochure|catalog|flyer|leaflet|prospekt|sales.?sheet|presentation|guide|card'),
        ('Tài liệu kỹ thuật', r'technical|scientific|tpp|profile|data|documentation|report|study'), ('SDS', r'sds|msds|safety')]
def kind(s):
    for k, p in KIND:
        if re.search(p, s, re.I): return k
    return 'PDF khác'
out = []
for l in lines:
    kw = [na(k) for k in l.get('kw') or []] or [na(l['model'])]
    kw = [k for k in kw if len(k) > 1]
    row = {**l, 'docs': {}, 'page': '', 'src': []}
    if not kw: out.append(row); continue
    # web hãng
    j = web.get(na(l['brand']))
    if j:
        for p in j['pages']:
            if l['model'] not in (p.get('models') or []): continue
            row['page'] = row['page'] or p['url']
            for d in p.get('docs') or []:
                k = d.get('k') if d.get('k') in ('IFU', 'Brochure / catalogue', 'Tài liệu kỹ thuật', 'SDS') else kind(d['t'] + ' ' + d['u'])
                row['docs'].setdefault(k, [])
                if d['u'] not in [x[1] for x in row['docs'][k]]: row['docs'][k].append((d['t'] or os.path.basename(d['u']), d['u'], 'Web hãng'))
    # Drive MMH: tên file chứa mọi từ khoá model
    for f in drive:
        t = na(f['title'])
        if all(k in t for k in kw[:2]):
            k = kind(f['title']); row['docs'].setdefault(k, [])
            row['docs'][k].append((f['title'], f['url'], 'Drive MMH'))
    out.append(row)
json.dump(out, open(f'{D}/out/docs_rows.json', 'w'), ensure_ascii=False)
n = sum(1 for r in out if r['docs']); print('Dòng SP:', len(out), '· có tài liệu:', n, '· có IFU:', sum(1 for r in out if r['docs'].get('IFU')))
