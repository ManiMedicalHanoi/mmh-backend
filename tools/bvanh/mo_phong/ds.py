"""Danh sách cơ sở cần ảnh mô phỏng: chưa có ảnh thật và chưa có ảnh mô phỏng (BV_FORCE=1 ⇒ dựng lại cả ảnh mô phỏng cũ). Bỏ đơn vị mua sắm, Sở Y tế (không phải cơ sở khám chữa bệnh). ⇒ work/mp/ds.json
Rồi gửi: python3 tools/bvanh/mo_phong/ds.py gui  (ảnh work/mp/anh/<mã>.jpg ⇒ Training Hub hsImgPut mp: 1)"""
import base64, glob, json, os, sys, time, urllib.parse, urllib.request
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import ungvien as UV
URL, KEY, F = os.environ['TH_URL'], os.environ['TH_KEY'], os.environ.get('BV_FORCE') or '0'; os.makedirs('work/mp', exist_ok=True)
def goi(d):
    b, e = urllib.parse.urlencode({**d, 'key': KEY}).encode(), ''
    for k in range(5):
        try:
            j = json.load(urllib.request.urlopen(urllib.request.Request(URL, data=b, headers={'Content-Type': 'application/x-www-form-urlencoded'}), timeout=330))
            if j.get('ok'): return j
            e = str(j.get('error'))[:120]
        except Exception as x: e = type(x).__name__ + ' ' + str(x)[:80]
        time.sleep(12 * (k + 1))
    raise SystemExit('không gọi được máy chủ: ' + e)
if sys.argv[1:] != ['gui']:
    j = goi(dict(action='hsImgMap')); co, mp = set(j['map']), set(j.get('mp') or {}); bo = co if F != '1' else co - mp; ONLY = [x for x in (os.environ.get('BV_ONLY') or '').split(',') if x]
    L = [r for r in UV.danh_muc() if r['t'] != 'dv' and not UV.fold(r['n']).startswith(('so y te', 'trung tam tu van')) and r['id'] not in bo and (not ONLY or r['id'] in ONLY)]
    L += [dict(id=i, n=x['n'], alias='', p=x['p'], o=x['o'], t=x['t'], sp='', lv=x['lv']) for i, x in json.load(open('research/bvanh/sua.json')).get('them', {}).items() if i not in bo and (not ONLY or i in ONLY)]
    json.dump([{k: r.get(k) or '' for k in ('id', 'n', 'alias', 'p', 'o', 't', 'sp', 'lv')} for r in L], open('work/mp/ds.json', 'w'), ensure_ascii=False); print('cần dựng', len(L), '· đã có ảnh thật', len(co - mp), '· đã có ảnh mô phỏng', len(mp))
else:
    R = {r['id']: r for r in json.load(open('work/mp/ds.json'))}; A = sorted(glob.glob('work/mp/anh/**/*.jpg', recursive=True)); lo, sz, ok, bo, t0 = [], 0, 0, 0, time.time()
    for k, f in enumerate(A):
        r = R.get(os.path.basename(f)[:-4])
        if r: b = base64.b64encode(open(f, 'rb').read()).decode(); sz += len(b); lo.append(dict(id=r['id'], n=r['n'], al=r['alias'], p=r['p'], o=r['o'], t=r['t'], lv=r['lv'], mp=1, ch=0, bien='', ly='', a=[dict(b64=b)]))
        if lo and (sz > 3_300_000 or len(lo) >= 22 or k == len(A) - 1):
            x = goi(dict(action='hsImgPut', force=F, items=json.dumps(lo, ensure_ascii=False)))['items']; ok += sum(1 for y in x if y.get('n')); bo += sum(1 for y in x if y.get('skip')); lo, sz = [], 0; print(f'{k + 1}/{len(A)} · đã lưu {ok}, bỏ qua {bo} · {time.time() - t0:.0f} giây', flush=True)
    print('XONG', ok)
