"""Kho ảnh bệnh viện công lập — bước 3: gửi ảnh đã chọn lên Drive qua Training Hub hsImgPut (RH_HospImg.gs), mỗi lần ≤ 4 MB (26/12/2026).
Chỉ gửi ảnh có mức chắc ≥ 2 (đọc được biển tên / trang nguồn nói đúng cơ sở). Cơ sở chưa có ảnh vẫn có 1 dòng trong bảng danh mục. env: TH_URL, TH_KEY, BV_FORCE=1 ghi đè."""
import glob, json, os, time, base64, urllib.request, urllib.parse
URL, KEY, D = os.environ['TH_URL'], os.environ['TH_KEY'], 'work/bvanh'


def goi(items):
    b = urllib.parse.urlencode(dict(action='hsImgPut', key=KEY, force=os.environ.get('BV_FORCE') or '0', items=json.dumps(items, ensure_ascii=False))).encode(); e = ''
    for k in range(5):
        try:
            j = json.load(urllib.request.urlopen(urllib.request.Request(URL, data=b, headers={'Content-Type': 'application/x-www-form-urlencoded'}), timeout=300))
            if j.get('ok'): return j['items']
            e = str(j.get('error'))[:120]
        except Exception as x: e = type(x).__name__ + ' ' + str(x)[:90]
        time.sleep(12 * (k + 1))
    print('  không gửi được:', e, flush=True); return []


R = {}
for f in sorted(glob.glob(D + '/**/chon-*.json', recursive=True)):
    for i, v in json.load(open(f)).items(): v['_d'] = os.path.dirname(f); R[i] = v
lo, sz, ok, anh, bo, t0 = [], 0, 0, 0, 0, time.time()
for n, (i, v) in enumerate(R.items()):
    if v.get('loi'): continue
    a = []
    for x in v['a']:
        if x['chac'] < 2: continue
        b = base64.b64encode(open(f"{v['_d']}/anh/{x['f']}", 'rb').read()).decode(); sz += len(b); a.append(dict(b64=b, pg=x['pg'], src=x['src'], loai=x['loai']))
    lo.append(dict(id=i, n=v['n'], al=v['al'], p=v['p'], o=v['o'], t=v['t'], lv=v['lv'], ch=v['a'][0]['chac'] if a else 0, bien=v['a'][0]['bien'] if a else '', ly=v['ly'], a=a))
    if sz > 3_600_000 or len(lo) >= 25 or n == len(R) - 1:
        r = goi(lo); ok += len(r); anh += sum(x.get('n') or 0 for x in r); bo += sum(1 for x in r if x.get('skip')); lo, sz = [], 0
        print(f'{n + 1}/{len(R)} · đã ghi {ok} cơ sở, {anh} ảnh, bỏ qua {bo} · {time.time() - t0:.0f} giây', flush=True)
        if time.time() - t0 > 330 * 60: print('hết giờ'); break
if lo: r = goi(lo); ok += len(r)
print('XONG', ok, 'cơ sở', anh, 'ảnh')
