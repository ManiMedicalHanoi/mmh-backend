"""Kho ảnh bệnh viện: đưa ảnh từ website của cơ sở đã xem bằng mắt và chọn (research/bvanh/web_chon.json: {mã: {n, a: [[ảnh, trang nguồn, khung cắt?]]}}) lên Drive. Ảnh thật tự thay ảnh mô phỏng."""
import base64, io, json, os, sys, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import urllib.request
import ungvien as UV
from PIL import Image, ImageOps
import urllib.parse, urllib.request, time
URL, KEY = os.environ['TH_URL'], os.environ['TH_KEY']; CH = json.load(open('research/bvanh/web_chon.json')); L = {r['id']: r for r in UV.danh_muc()}
def goi(items):
    b, e = urllib.parse.urlencode(dict(action='hsImgPut', key=KEY, force=os.environ.get('BV_FORCE') or '0', items=json.dumps(items, ensure_ascii=False))).encode(), ''
    for k in range(5):
        try:
            j = json.load(urllib.request.urlopen(urllib.request.Request(URL, data=b, headers={'Content-Type': 'application/x-www-form-urlencoded'}), timeout=330))
            if j.get('ok'): return j['items']
            e = str(j.get('error'))[:120]
        except Exception as x: e = type(x).__name__ + ' ' + str(x)[:80]
        time.sleep(12 * (k + 1))
    print('không gửi được', e); return []
def anh(x):
    u = x[0]; ua = {'User-Agent': 'hospital-photo-index/1.0'} if 'wikimedia' in u else {**UV.UA, 'Referer': x[1]}
    for _ in range(3):
        try:
            im = ImageOps.exif_transpose(Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(u, headers=ua), timeout=30).read(15_000_000)))).convert('RGB'); w, h = im.size; c = x[2] if len(x) > 2 else (0, 0, 1, 1)
            im = im.crop((int(c[0] * w), int(c[1] * h), int(c[2] * w), int(c[3] * h))); im.thumbnail((1500, 1500)); o = io.BytesIO(); im.save(o, 'JPEG', quality=85); return dict(b64=base64.b64encode(o.getvalue()).decode(), pg=x[1], src=u)
        except Exception as e: er = str(e)[:60]; time.sleep(3)
    print('  không tải được', u[:90], er); return None
lo, sz, ok, bo = [], 0, 0, 0; I = [i for i in CH if i in L]
with cf.ThreadPoolExecutor(8) as ex:
    for n, (i, A) in enumerate(zip(I, ex.map(lambda i: [a for a in map(anh, CH[i]['a']) if a], I))):
        r = L[i]
        if A: sz += sum(len(a['b64']) for a in A); lo.append(dict(id=i, n=r['n'], al=r.get('alias') or '', p=r['p'], o=r['o'], t=r['t'], lv=r['lv'], ch=2, bien='', ly='Ảnh từ website của cơ sở, đã xem bằng mắt', a=A))
        if lo and (sz > 3_000_000 or len(lo) >= 12 or n == len(I) - 1): x = goi(lo); ok += sum(1 for y in x if y.get('n')); bo += sum(1 for y in x if y.get('skip')); lo, sz = [], 0; print(n + 1, '/', len(I), 'đã lưu', ok, 'bỏ qua', bo, flush=True)
print('XONG', ok)
