"""Kho ảnh bệnh viện công lập — nguồn miễn phí thêm (26/12/2026, người dùng: "tìm free thôi"):
· website của chính cơ sở: đoán tên miền theo tên (benhvien…, bvdk…, ttyt… × .vn, .com.vn, .<tỉnh>.gov.vn…), chỉ nhận khi trang chủ có đúng tên cơ sở; lấy ảnh ở trang chủ + trang giới thiệu;
· Wikimedia Commons: ảnh có toạ độ gần cơ sở hoặc tên tệp có tên cơ sở.
Ảnh được chấm bằng mô hình CLIP mở chạy ngay trên máy (không tốn phí): toà nhà / cổng bệnh viện hay người, họp, băng rôn, logo. ⇒ work/web/<mã>-<k>.jpg + web-<shard>.json, xem bằng mắt rồi mới chọn (research/bvanh/web_chon.json).
Chạy: BV_SHARD=0 BV_OF=4 python3 tools/bvanh/web_bv.py"""
import json, os, re, sys, io, socket, time, html, hashlib, urllib.request, urllib.parse, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ungvien as UV
from PIL import Image, ImageOps, ImageStat
Image.MAX_IMAGE_PIXELS = 90_000_000; SH, OF = int(os.environ.get('BV_SHARD', '0')), int(os.environ.get('BV_OF', '1')); D = 'work/web'; os.makedirs(D, exist_ok=True); fold = UV.fold; T0 = time.time()
UA = {**UV.UA, 'Accept': '*/*'}
def lay(u, n=3_000_000, t=14, h=UA):
    try: r = urllib.request.urlopen(urllib.request.Request(u, headers=h), timeout=t); return r.url, r.read(n), r.headers.get_content_type()
    except Exception: return '', b'', ''
L = UV.danh_muc(); DA = set()
if os.environ.get('TH_URL'):
    try: j = json.loads(lay(os.environ['TH_URL'] + '?action=hsImgMap&key=' + urllib.parse.quote(os.environ['TH_KEY'], safe=''), 9_000_000, 90)[1]); DA = set(j.get('map') or {}) - set(j.get('mp') or {})
    except Exception as e: print('chưa đọc được danh sách đã có ảnh', str(e)[:80])
L = [r for r in L if r['id'] not in DA and r['t'] != 'dv']; L = [r for i, r in enumerate(L) if i % OF == SH]; print(len(L), 'cơ sở lượt này · đã có ảnh', len(DA), flush=True)
VT = {'ho chi minh': ['hcm', 'tphcm', 'hochiminhcity', 'medinet'], 'ha noi': ['hanoi', 'hn'], 'ba ria vung tau': ['bariavungtau', 'brvt'], 'thua thien hue': ['hue', 'thuathienhue'], 'hue': ['hue', 'thuathienhue']}
def tm(r):   # tên miền có thể có của 1 cơ sở
    H = {}; tt = r['t'] in ('ttyt', 'pkkv'); P = {fold(x) for x in (r['p'], r['o']) if x}; pv = [y for x in P for y in [x.replace(' ', ''), ''.join(w[0] for w in x.split())] + VT.get(x, [])]
    for n in UV.names(r):
        c = UV.core(n); k = c.replace(' ', '')
        if len(k) < 2: continue
        ts = ['ttyt', 'trungtamyte', 'ttytkhuvuc', 'ttytkv', 'ttythuyen', 'bvdk', 'benhvien'] if tt else ['benhvien', 'bvdk', 'bv', 'benhviendakhoa', 'bvdktinh', 'benhviendakhoatinh', 'bvdkkv', 'benhvienkhuvuc', 'bvdkkhuvuc']
        for a in ts:
            for b in {k} | {k + p for p in pv if p not in k and len(k) < 14}:
                for z in ('.vn', '.com.vn', '.com', '.org.vn', '.gov.vn', '.org', '.net', '.edu.vn'): H.setdefault(a + b + z, 0)
            for p in pv:
                if len(p) > 3: H.setdefault(f'{a}{k}.{p}.gov.vn', 0); H.setdefault(f'{a}{k}.soyte{p}.gov.vn', 0); H.setdefault(f'{a}{k}.soyte.{p}.gov.vn', 0)
        w = ''.join(x[0] for x in ('benh vien ' + c).split() if x)
        if UV.ck(fold(n)): H.setdefault(fold(n).replace(' ', '') + '.vn', 0); H.setdefault(fold(n).replace(' ', '').replace('benhvien', 'bv') + '.vn', 0); H.setdefault(fold(n).replace(' ', '') + '.com.vn', 0)
    return list(H)
socket.setdefaulttimeout(5)
def dns(h):
    try: return socket.gethostbyname(h)
    except Exception: return None
HM = {}
for r in L:
    for h in tm(r): HM.setdefault(h, []).append(r['id'])
with cf.ThreadPoolExecutor(90) as ex: IP = {h: i for h, i in zip(HM, ex.map(dns, HM)) if i}
print('tên miền thử', len(HM), 'có thật', len(IP), round(time.time() - T0), 'giây', flush=True); BY = {r['id']: r for r in L}
IMG = re.compile(r'''(?:src|data-src|data-original|data-lazy-src|data-bg|content|href)\s*=\s*["']([^"']+?\.(?:jpe?g|png|webp)(?:\?[^"']*)?)["']|url\(\s*["']?([^"')]+?\.(?:jpe?g|png|webp)[^"')]*)''', re.I); BOX = re.compile(r'logo|icon|avatar|favicon|sprite|qr|zalo|phone|hotline|flag|co-viet|bo-y-te|chung-nhan|zoom|captcha|loading|btn|button', re.I)
def trang(h):
    for s in ('https://', 'http://', 'https://www.', 'http://www.'):
        u, b, ct = lay(s + h + '/')
        if b and 'html' in ct: return u, b.decode('utf8', 'ignore')
    return '', ''
def dung_ten(r, t):   # trang phải nêu đúng tên cơ sở (lõi tên ngay sau chữ bệnh viện / trung tâm y tế) và tỉnh
    f = ' ' + fold(re.sub(r'<script.*?</script>|<style.*?</style>|<[^>]+>', ' ', t, flags=re.S)[:60000]) + ' '; ti = ' ' + fold(html.unescape(' '.join(re.findall(r'<title[^>]*>(.*?)</title>', t, re.S)[:1]))) + ' '; f = ti + f
    pv = [fold(x) for x in (r['p'], r['o']) if x]
    for n in UV.names(r):
        c = UV.core(n)
        if c and re.search(r' (benh vien|trung tam y te|ttyt|bvdk|bv)( [a-z]+){0,5} ' + re.escape(c) + ' ', f) and (any(' ' + p + ' ' in f for p in pv) or 'ho chi minh' in pv and ' hcm ' in f): return True
    return False
def mot(h):
    u, t = trang(h)
    if not t: return []
    ids = [i for i in HM[h] if dung_ten(BY[i], t)][:2]
    if not ids: return []
    P = [(u, t)]; g = [urllib.parse.urljoin(u, html.unescape(x)) for x in re.findall(r'href="([^"#]+)"', t) if re.search('gioi-?thieu|tong-quan|lich-su|about|co-so-vat-chat', x, re.I)]; g = [x for x in dict.fromkeys(g) if urllib.parse.urlparse(x).netloc == urllib.parse.urlparse(u).netloc][:3]
    for x in g: y, b, ct = lay(x); P.append((y, b.decode('utf8', 'ignore'))) if b and 'html' in ct else 0
    S = {}
    for pu, pt in P:
        for a, b in IMG.findall(pt):
            v = urllib.parse.urljoin(pu, html.unescape((a or b).strip()).replace(' ', '%20'))
            if v.startswith('http') and not BOX.search(v.split('/')[-1]): S.setdefault(re.sub(r'-\d{2,3}x\d{2,3}(?=\.\w+$)', '', v), pu)
    return [(i, v, p) for i in ids for v, p in list(S.items())[:45]]
C = []
with cf.ThreadPoolExecutor(40) as ex:
    for o in ex.map(mot, IP): C += o
print('cơ sở có website đúng tên', len({x[0] for x in C}), 'ảnh', len(C), round(time.time() - T0), 'giây', flush=True)
# Wikimedia Commons theo toạ độ
CH = {'User-Agent': 'hospital-photo-index/1.0'}
def cm(r):
    if not r['lat']: return []
    q = urllib.parse.urlencode(dict(action='query', format='json', generator='geosearch', ggscoord=f"{r['lat']}|{r['lng']}", ggsradius=160, ggsnamespace=6, ggslimit=20, prop='imageinfo', iiprop='url|mime', iiurlwidth=1400))
    for k in range(3):
        b = lay('https://commons.wikimedia.org/w/api.php?' + q, h=CH)[1]
        if b: break
        time.sleep(4 * (k + 1))
    try: return [(r['id'], x['imageinfo'][0].get('thumburl') or x['imageinfo'][0]['url'], 'https://commons.wikimedia.org/wiki/' + urllib.parse.quote(x['title'].replace(' ', '_'))) for x in json.loads(b).get('query', {}).get('pages', {}).values() if x.get('imageinfo') and 'image/' in x['imageinfo'][0].get('mime', '')]
    except Exception: return []
with cf.ThreadPoolExecutor(3) as ex: W = [x for o in ex.map(cm, L) for x in o]
print('Commons', len({x[0] for x in W}), 'cơ sở', len(W), 'ảnh', round(time.time() - T0), 'giây', flush=True); C += W
def anh(x):
    u, b, _ = lay(x[1], 12_000_000, 15, CH if 'wikimedia' in x[1] else {**UA, 'Referer': x[2]})
    try:
        im = Image.open(io.BytesIO(b)); im.load(); im = ImageOps.exif_transpose(im).convert('RGB'); w, h = im.size
        if w < 420 or h < 240 or not .7 < w / h < 3.6: return None
        s = im.resize((40, 28)); px = list(s.getdata())
        if sum(1 for p in px if min(p) > 246) / len(px) > .45 or max(ImageStat.Stat(s).stddev) < 16: return None
        im.thumbnail((1500, 1500)); return x, im, hashlib.md5(im.convert('L').resize((16, 16)).tobytes()).hexdigest()
    except Exception: return None
import torch, open_clip
M, _, PP = open_clip.create_model_and_transforms('ViT-B-32', pretrained='laion2b_s34b_b79k'); M.eval(); TK = open_clip.get_tokenizer('ViT-B-32')
TOT = ['a photo of a hospital building exterior', 'a photo of the front gate of a hospital with a sign', 'an aerial photo of a hospital campus', 'a photo of a public building facade in Vietnam', 'an architectural rendering of a hospital building']
XAU = ['a group photo of people', 'doctors performing surgery', 'a meeting or conference in a hall', 'a banner or poster with text', 'a portrait of a person', 'a hospital room interior', 'medical equipment', 'a logo', 'a certificate or document', 'food', 'a landscape without buildings', 'a street with vehicles', 'people sitting in a waiting room', 'an infographic', 'a ceremony on a stage']
with torch.no_grad(): TX = M.encode_text(TK(TOT + XAU)); TX /= TX.norm(dim=-1, keepdim=True)
O = {}; seen = {}; n = 0
with cf.ThreadPoolExecutor(24) as ex:
    B = []
    def cham():
        with torch.no_grad(): V = M.encode_image(torch.stack([PP(z[1]) for z in B])); V /= V.norm(dim=-1, keepdim=True); Q = (100 * V @ TX.T).softmax(-1)
        for z, q in zip(B, Q):
            d = float(q[:len(TOT)].sum())
            if d > .55: O.setdefault(z[0][0], []).append((round(d, 3), z))
        B.clear()
    for i in range(0, len(C), 400):
        for z in ex.map(anh, C[i:i + 400]):
            if not z: continue
            seen.setdefault((z[2]), set()).add(z[0][0]); B.append(z); n += 1
            if len(B) == 48: cham()
        if B: cham()
        for k in O: O[k] = sorted(O[k], key=lambda a: -a[0])[:12]
        print(i, '/', len(C), 'ảnh chấm', n, 'cơ sở', len(O), round(time.time() - T0), 'giây', flush=True)
        if time.time() - T0 > 60 * 60: break
J = {}
for i, a in O.items():
    k = 0; h = set()
    for d, (x, im, m) in a:
        if m in h or len(seen[m]) > 2 or k >= 5: continue   # ảnh dùng chung nhiều website là ảnh của giao diện mẫu
        h.add(m); f = f'{i}-{k}.jpg'; im.save(f'{D}/{f}', quality=84); r = BY[i]; J.setdefault(i, dict(n=r['n'], p=r['p'], t=r['t'], lv=r['lv'], a=[]))['a'].append(dict(f=f, d=d, src=x[1], pg=x[2])); k += 1
json.dump(J, open(f'{D}/web-{SH}.json', 'w'), ensure_ascii=False); print('XONG', len(J), 'cơ sở có ảnh toà nhà', sum(len(v['a']) for v in J.values()), 'ảnh', round(time.time() - T0), 'giây')
