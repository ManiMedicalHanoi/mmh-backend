# Dòng sản phẩm (hãng × model) cho luồng 2 từ research/dental/out/rows.json.  python3 tools/dental/lines.py <set> <nhóm,nhóm>
# vd. python3 tools/dental/lines.py endo "Trâm tay,Trâm máy,Mũi khoan"  ⇒ research/dental/out/lines_endo.json
import json, sys, os, collections
D = os.path.join(os.path.dirname(__file__), '../../research/dental/out')
R = json.load(open(f'{D}/rows.json')); G = sys.argv[2].split(',')
by = collections.defaultdict(list)
for r in R:
    if r['g1'] in G and r['brand'] and r['model']: by[(r['brand'], r['model'], r['g1'])].append(r)
out = []
for (b, m, g1), rs in by.items():
    nm = collections.Counter(r['name'] for r in rs).most_common(1)[0][0]
    out.append({'brand': b, 'model': m, 'name': nm, 'g1': g1, 'g2': collections.Counter(r['g2'] for r in rs).most_common(1)[0][0], 'n': len(rs)})
out.sort(key=lambda x: (G.index(x['g1']), x['brand'].lower(), x['name']))
json.dump(out, open(f'{D}/lines_{sys.argv[1]}.json', 'w'), ensure_ascii=False)
print(len(out), collections.Counter(x['g1'] for x in out))
