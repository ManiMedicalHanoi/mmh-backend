"""Kho ảnh bệnh viện công lập — bước 2: tải ảnh ứng viên, bỏ logo / ảnh nhỏ / ảnh trùng, Claude nhìn ảnh chọn đúng ảnh toà nhà, cổng, biển tên (26/12/2026).
Vào research/bvanh/ungvien.json (ungvien.py) + Wikipedia tiếng Việt ⇒ ra work/bvanh/anh/<id>-<k>.jpg (≤ 1600 px, k = 1 là ảnh chính) + work/bvanh/chon-<shard>.json
  {id: {n, p, o, t, lv, a: [{f, w, h, src, pg, ti, loai, chac, mo}], ly}}  · chac: 3 = đọc được biển tên đúng bệnh viện, 2 = tiêu đề / trang nguồn nói đúng bệnh viện và ảnh hợp lý, 1 = chưa chắc (không đưa vào làm ảnh chính).
Không có khoá API ⇒ chỉ tải + xếp theo điểm tiêu đề, chac = 1."""
import json, os, re, sys, io, base64, time, unicodedata, urllib.request, urllib.parse, concurrent.futures as cf
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import claude_api as CA
from PIL import Image, ImageOps, ImageStat
Image.MAX_IMAGE_PIXELS = 90_000_000
D = 'work/bvanh'; os.makedirs(D + '/anh', exist_ok=True)
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Safari/537.36', 'Accept': 'image/avif,image/webp,image/*,*/*;q=0.8'}
SH = os.environ.get('BV_SHARD', '0'); KEEP = int(os.environ.get('BV_KEEP', '3')); COST = [0.0]; T0 = time.time(); MIN = float(os.environ.get('BV_MIN2', '70'))


def wiki(r):
    """ảnh đại diện bài Wikipedia tiếng Việt có đúng tên cơ sở"""
    try:
        q = urllib.parse.urlencode(dict(action='query', format='json', generator='search', gsrlimit=4, prop='pageimages|info', inprop='url', piprop='thumbnail', pithumbsize=1400, gsrsearch='intitle:"%s"' % r['n']))
        j = json.load(urllib.request.urlopen(urllib.request.Request('https://vi.wikipedia.org/w/api.php?' + q, headers={'User-Agent': 'hospital-photo-index/1.0'}), timeout=15)); nf = lambda t: re.sub(r'[^\w ]+', ' ', unicodedata.normalize('NFC', t).lower()).strip()
        return [dict(u=x['thumbnail']['source'], t='', ti='Wikipedia: ' + x['title'], pg=x.get('fullurl') or '', s=9) for x in j.get('query', {}).get('pages', {}).values() if x.get('thumbnail') and nf(r['n']) in nf(x['title']) and not re.search(r'logo|\.svg', x['thumbnail']['source'], re.I)][:1]
    except Exception: return []


def tai(x):
    for u in (x['u'], x.get('t')):
        if not u or not str(u).startswith('http'): continue
        try:
            r = urllib.request.urlopen(urllib.request.Request(u, headers={**UA, 'Referer': x.get('pg') or ''}), timeout=15); b = r.read(14_000_000)
            im = Image.open(io.BytesIO(b)); im.load(); im = ImageOps.exif_transpose(im)
            if im.mode in ('RGBA', 'LA', 'P'): im = im.convert('RGBA'); bg = Image.new('RGBA', im.size, '#fff'); bg.alpha_composite(im); im = bg
            im = im.convert('RGB'); w, h = im.size
            if w < 380 or h < 220 or w / h < .95 or w / h > 3.4: continue
            s = im.resize((48, 32)); st = ImageStat.Stat(s); px = list(s.getdata()); trang = sum(1 for p in px if min(p) > 244) / len(px)
            if trang > .5 or max(st.stddev) < 14: continue
            g = im.convert('L').resize((9, 8)); q = list(g.getdata()); hs = 0
            for i in range(8):
                for j in range(8): hs = hs * 2 + (q[i * 9 + j] > q[i * 9 + j + 1])
            return im, hs
        except Exception: continue
    return None


SYS = """Bạn chọn ảnh đại diện cho bệnh viện / trung tâm y tế ở Việt Nam. Ảnh đúng là ảnh chụp BÊN NGOÀI cơ sở đó: toà nhà, cổng, biển tên, khuôn viên, toàn cảnh. Ảnh phối cảnh dự án của đúng cơ sở chấp nhận được, xếp sau ảnh thật.
Không chọn: ảnh chân dung, người bệnh, ca mổ, cuộc họp, logo, bản đồ, ảnh ghép nhiều hình, ảnh có chữ quảng cáo lớn, ảnh của bệnh viện khác.
Đọc biển tên trong ảnh. Biển ghi tên cơ sở KHÁC (khác tỉnh, khác tên) thì loại ngay, kể cả khi tiêu đề nói đúng. Tên cũ của cùng cơ sở (bệnh viện huyện X = trung tâm y tế huyện X = trung tâm y tế khu vực X; tỉnh cũ trước sáp nhập) coi là đúng.
Trả về các ảnh dùng được, xếp ảnh đẹp và rõ nhất lên đầu (tối đa 3). chac: 3 = đọc được biển tên đúng cơ sở; 2 = không đọc được biển tên nhưng tiêu đề trang nguồn nói rõ đúng cơ sở này và ảnh đúng là bên ngoài một cơ sở y tế; 1 = nghi ngờ. Không ảnh nào dùng được thì trả danh sách rỗng."""
SCH = {'type': 'object', 'additionalProperties': False, 'required': ['anh', 'ly'], 'properties': {'ly': {'type': 'string', 'description': 'lý do ngắn, dưới 20 từ'}, 'anh': {'type': 'array', 'items': {'type': 'object', 'additionalProperties': False, 'required': ['so', 'loai', 'bien', 'chac'], 'properties': {
    'so': {'type': 'integer'}, 'loai': {'type': 'string', 'enum': ['toa_nha', 'cong', 'bien_ten', 'toan_canh', 'phoi_canh']}, 'bien': {'type': 'string', 'description': 'chữ đọc được trên biển tên, trống nếu không đọc được'}, 'chac': {'type': 'integer', 'enum': [1, 2, 3]}}}}}}


def b64(im, w=560):
    t = im.copy(); t.thumbnail((w, w)); o = io.BytesIO(); t.save(o, 'JPEG', quality=80); return base64.b64encode(o.getvalue()).decode()


def mot(a):
    i, r = a
    if time.time() - T0 > MIN * 60: return i, None
    ims, seen = [], []
    for x in (wiki(r) if r['t'] == 'bv' else []) + r['c']:
        g = tai(x)
        if not g: continue
        if any(bin(g[1] ^ k).count('1') <= 6 for k in seen): continue
        seen.append(g[1]); ims.append((g[0], x))
        if len(ims) >= 6: break
    out = {k: r[k] for k in ('n', 'al', 'p', 'o', 't', 'lv')}; out['a'] = []; out['ly'] = '' if ims else 'không tải được ảnh nào hợp lệ'
    if not ims: return i, out
    ch = [dict(so=k + 1, loai='toa_nha', bien='', chac=1) for k in range(len(ims))][:KEEP]
    if CL:
        ct = [{'type': 'text', 'text': f"Cơ sở: {r['n']}. Tên khác: {r['al'] or 'không có'}. Tỉnh hiện nay: {r['p']}. Tỉnh cũ: {r['o'] or r['p']}."}]
        for k, (im, x) in enumerate(ims):
            ct += [{'type': 'text', 'text': f"Ảnh {k + 1}. Tiêu đề: {str(x.get('ti') or '')[:160]}. Trang: {str(x.get('pg') or '')[:160]}"}, {'type': 'image', 'source': {'type': 'base64', 'media_type': 'image/jpeg', 'data': b64(im)}}]
        try:
            m = CL.messages.create(model=MD, max_tokens=700, system=SYS, messages=[{'role': 'user', 'content': ct}], output_config={'format': {'type': 'json_schema', 'schema': SCH}})
            COST[0] += CA.usd(MD, m.usage); j = json.loads(''.join(b.text for b in m.content if b.type == 'text')); ch = [c for c in j['anh'] if 1 <= c['so'] <= len(ims)][:KEEP]; out['ly'] = j['ly'][:160]
        except Exception as e:
            if CA.limit(e): print('::error::' + CA.limit(e)); os._exit(2)
            out['ly'] = 'lỗi Claude: ' + str(e)[:120]; ch = []; out['loi'] = 1
    ch.sort(key=lambda c: c['chac'] < 2)
    for k, c in enumerate(ch):
        im, x = ims[c['so'] - 1]; g = im.copy(); g.thumbnail((1600, 1600)); f = f'{i}-{k + 1}.jpg'; g.save(f'{D}/anh/{f}', 'JPEG', quality=84, optimize=True, progressive=True)
        out['a'].append(dict(f=f, w=g.size[0], h=g.size[1], src=x['u'], pg=x.get('pg') or '', ti=str(x.get('ti') or '')[:200], loai=c['loai'], bien=c['bien'][:120], chac=c['chac']))
    return i, out


CL = CA.client() if CA.key() and not os.environ.get('BV_NOAI') else None; MD = CA.pick(CL, 'haiku') if CL else ''
R = json.load(open('research/bvanh/ungvien.json')); ONLY = [x for x in (os.environ.get('BV_ONLY') or '').split(',') if x]; OF = int(os.environ.get('BV_OF', '1')); N = int(os.environ.get('BV_N') or 0)
DA = set()
if os.environ.get('TH_URL') and not ONLY:   # cơ sở đã có ảnh trên Drive thì bỏ qua
    try: DA = set(json.load(urllib.request.urlopen(os.environ['TH_URL'] + '?action=hsImgMap&key=' + urllib.parse.quote(os.environ['TH_KEY'], safe=''), timeout=90)).get('map') or {})
    except Exception as e: print('Chưa đọc được danh sách đã có ảnh:', str(e)[:80])
I = [i for i in R if (i in ONLY if ONLY else i not in DA)]; I = [i for k, i in enumerate(I) if k % OF == int(SH)]; I = I[:N] if N else I; R = {i: R[i] for i in I}; print(len(R), 'cơ sở lượt này, đã có ảnh', len(DA))
K = {}
with cf.ThreadPoolExecutor(8) as ex:
    for n, (i, o) in enumerate(ex.map(mot, R.items())):
        if o: K[i] = o
        if n % 50 == 49: print(n + 1, '/', len(R), f'{COST[0]:.3f} USD', flush=True)
json.dump(K, open(f'{D}/chon-{SH}.json', 'w'), ensure_ascii=False)
c3 = sum(1 for v in K.values() if v['a'] and v['a'][0]['chac'] == 3); c2 = sum(1 for v in K.values() if v['a'] and v['a'][0]['chac'] == 2)
print(f"XONG {len(K)} cơ sở · đọc được biển tên {c3} · theo tiêu đề {c2} · chưa chắc / không có {len(K) - c3 - c2} · Claude {COST[0]:.3f} USD")
