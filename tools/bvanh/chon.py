"""Kho ảnh bệnh viện công lập — bước 2: tải ảnh ứng viên, bỏ logo / ảnh nhỏ / ảnh trùng, Claude nhìn ảnh chọn đúng ảnh toà nhà, cổng, biển tên (26/12/2026).
Vào research/bvanh/ungvien.json (ungvien.py) + Wikipedia tiếng Việt ⇒ ra work/bvanh/anh/<id>-<k>.jpg (≤ 1600 px, k = 1 là ảnh chính) + work/bvanh/chon-<shard>.json
  {id: {n, p, o, t, lv, a: [{f, w, h, src, pg, ti, loai, chac, mo}], ly}}  · chac: 3 = đọc được biển tên đúng bệnh viện, 2 = tiêu đề / trang nguồn nói đúng bệnh viện và ảnh hợp lý, 1 = chưa chắc (không đưa vào làm ảnh chính).
Không có khoá API ⇒ chỉ tải + xếp theo điểm tiêu đề, chac = 1."""
import json, os, re, sys, io, base64, time, unicodedata, urllib.request, urllib.parse, concurrent.futures as cf
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import claude_api as CA
from PIL import Image, ImageOps, ImageStat
Image.MAX_IMAGE_PIXELS = 90_000_000
D = 'work/bvanh'; os.makedirs(D + '/anh', exist_ok=True)
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Safari/537.36', 'Accept': 'image/avif,image/webp,image/*,*/*;q=0.8'}
SH = os.environ.get('BV_SHARD', '0'); KEEP = int(os.environ.get('BV_KEEP', '3')); COST = [0.0]; WEB = [0]; WERR = []; T0 = time.time(); MIN = float(os.environ.get('BV_MIN2', '70'))


def wiki(r):
    """ảnh đại diện bài Wikipedia tiếng Việt có đúng tên cơ sở"""
    try:
        q = urllib.parse.urlencode(dict(action='query', format='json', generator='search', gsrlimit=4, prop='pageimages|info', inprop='url', piprop='thumbnail', pithumbsize=1400, gsrsearch='intitle:"%s"' % r['n']))
        j = json.load(urllib.request.urlopen(urllib.request.Request('https://vi.wikipedia.org/w/api.php?' + q, headers={'User-Agent': 'hospital-photo-index/1.0'}), timeout=15)); nf = lambda t: re.sub(r'[^\w ]+', ' ', unicodedata.normalize('NFC', t).lower()).strip()
        return [dict(u=x['thumbnail']['source'], t='', ti='Wikipedia: ' + x['title'], pg=x.get('fullurl') or '', s=9) for x in j.get('query', {}).get('pages', {}).values() if x.get('thumbnail') and nf(r['n']) in nf(x['title']) and not re.search(r'logo|\.svg', x['thumbnail']['source'], re.I)][:1]
    except Exception: return []


def tim_web(r):
    """tìm trang web có ảnh cơ sở bằng công cụ tìm web chính thức của Claude API (0,01 USD / lượt) ⇒ mở từng trang, lấy ảnh. Chỉ khi BV_WEB=1 và nguồn miễn phí chưa ra ảnh."""
    try:
        m = CL.messages.create(model=MD, max_tokens=1200, tools=[{'type': 'web_search_20250305', 'name': 'web_search', 'max_uses': 1, 'user_location': {'type': 'approximate', 'country': 'VN', 'timezone': 'Asia/Ho_Chi_Minh'}}],
                               messages=[{'role': 'user', 'content': f"Tìm web 1 lần với đúng cụm: {r['n']}{'' if r['p'] in r['n'] else ' ' + r['p']} địa chỉ cơ sở vật chất. Tìm xong chỉ trả lời: xong."}])
    except Exception as e:
        if CA.limit(e): print('::error::' + CA.limit(e)); os._exit(2)
        if not WERR: print('tìm web lỗi:', str(e)[:300], flush=True)
        WERR.append(1); return []
    n = getattr(getattr(m.usage, 'server_tool_use', None), 'web_search_requests', 0) or 0; COST[0] += CA.usd(MD, m.usage) + n * .01; WEB[0] += n; P = []
    for b in m.content:
        if b.type == 'web_search_tool_result' and isinstance(b.content, list): P += [(x.url, x.title or '') for x in b.content if getattr(x, 'url', '')]
    o = []; import ungvien as UV
    P = [x for x in P if not re.search(r'\.(pdf|docx?|xlsx?)($|\?)|facebook\.|youtube\.|tiktok\.', x[0], re.I)][:7]
    for u, ti in P:
        try:
            for x in UV.trang(u, r)[:4]: x['s'] = x['s'] + (3 if UV.lien(r, ti + ' ' + x['ti']) else 0); o.append(x)
        except Exception: pass
    return sorted(o, key=lambda x: -x['s'])[:12]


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
Không chọn: công trường đang xây, lễ khởi công, đám cháy, xe cứu hoả, sảnh hoặc hành lang bên trong, ảnh mà người đứng trước là chủ thể chính, ảnh chân dung, người bệnh, ca mổ, cuộc họp, logo, bản đồ, ảnh ghép nhiều hình, ảnh có chữ quảng cáo lớn, ảnh của bệnh viện khác.
Đọc biển tên trong ảnh. Biển ghi tên cơ sở KHÁC (khác tỉnh, khác tên) thì loại ngay, kể cả khi tiêu đề nói đúng. Tên cũ của cùng cơ sở (bệnh viện huyện X = trung tâm y tế huyện X = trung tâm y tế khu vực X; tỉnh cũ trước sáp nhập) coi là đúng.
Nếu đề bài liệt kê "Cơ sở khác cùng địa danh" thì đó là các đơn vị RIÊNG: ảnh có biển tên của đơn vị đó phải loại, không coi là tên cũ. Trung tâm y tế có bệnh viện riêng cùng địa danh thì biển phải ghi Trung tâm Y tế.
Trả về các ảnh dùng được, xếp ảnh đẹp và rõ nhất lên đầu (tối đa 3). chac: 3 = đọc được biển tên đúng cơ sở; 2 = không đọc được biển tên nhưng tiêu đề trang nguồn nói rõ đúng cơ sở này và ảnh đúng là bên ngoài một cơ sở y tế; 1 = nghi ngờ. Không ảnh nào dùng được thì trả danh sách rỗng."""
SCH = {'type': 'object', 'additionalProperties': False, 'required': ['anh', 'ly'], 'properties': {'ly': {'type': 'string', 'description': 'lý do ngắn, dưới 20 từ'}, 'anh': {'type': 'array', 'items': {'type': 'object', 'additionalProperties': False, 'required': ['so', 'loai', 'bien', 'chac'], 'properties': {
    'so': {'type': 'integer'}, 'loai': {'type': 'string', 'enum': ['toa_nha', 'cong', 'bien_ten', 'toan_canh', 'phoi_canh']}, 'bien': {'type': 'string', 'description': 'chữ đọc được trên biển tên, trống nếu không đọc được'}, 'chac': {'type': 'integer', 'enum': [1, 2, 3]}}}}}}


def b64(im, w=560):
    t = im.copy(); t.thumbnail((w, w)); o = io.BytesIO(); t.save(o, 'JPEG', quality=80); return base64.b64encode(o.getvalue()).decode()


def nhin(r, C):
    """tải tối đa 6 ảnh khác nhau trong C, Claude chọn ⇒ (danh sách chọn, lý do, lỗi?)"""
    ims, seen = [], []
    for x in C:
        g = tai(x)
        if not g or any(bin(g[1] ^ k).count('1') <= 6 for k in seen): continue
        seen.append(g[1]); ims.append((g[0], x))
        if len(ims) >= 6: break
    if not ims: return [], 'không tải được ảnh nào hợp lệ', 0
    if not CL: return [(im, x, dict(loai='toa_nha', bien='', chac=1)) for im, x in ims][:KEEP], '', 0
    ct = [{'type': 'text', 'text': f"Cơ sở: {r['n']}. Tên khác: {r['al'] or 'không có'}. Tỉnh hiện nay: {r['p']}. Tỉnh cũ: {r['o'] or r['p']}.{' Cơ sở khác cùng địa danh: ' + '; '.join(r['gan']) + '.' if r.get('gan') else ''}"}]
    for k, (im, x) in enumerate(ims):
        ct += [{'type': 'text', 'text': f"Ảnh {k + 1}. Tiêu đề: {str(x.get('ti') or '')[:160]}. Trang: {str(x.get('pg') or '')[:160]}"}, {'type': 'image', 'source': {'type': 'base64', 'media_type': 'image/jpeg', 'data': b64(im)}}]
    e = ''
    for lan in range(2):
        try:
            m = CL.messages.create(model=MD, max_tokens=3000 + lan * 3000, system=SYS, messages=[{'role': 'user', 'content': ct}], output_config={'format': {'type': 'json_schema', 'schema': SCH}})
            COST[0] += CA.usd(MD, m.usage); j = json.loads(''.join(b.text for b in m.content if b.type == 'text'))
            ch = sorted([c for c in j['anh'] if 1 <= c['so'] <= len(ims)][:KEEP], key=lambda c: c['chac'] < 2); return [(*ims[c['so'] - 1], c) for c in ch], j['ly'][:160], 0
        except Exception as x:
            if CA.limit(x): print('::error::' + CA.limit(x)); os._exit(2)
            e = str(x)[:120]
    return [], 'lỗi Claude: ' + e, 1


def mot(a):
    i, r = a
    if time.time() - T0 > MIN * 60: return i, None
    out = {k: r[k] for k in ('n', 'al', 'p', 'o', 't', 'lv')}; ch, ly, loi = nhin(r, (wiki(r) if r['t'] == 'bv' else []) + r['c'])
    if os.environ.get('BV_WEB') == '1' and CL and not any(c['chac'] >= 2 for _, _, c in ch):
        W = tim_web(r)
        if W: c2, ly2, loi = nhin(r, W); ch, ly = (c2, 'tìm web · ' + ly2) if c2 or not ch else (ch, ly)
    if r['t'] == 'ttyt' and any(re.match(r'(bệnh viện|bv)\b', x.lower()) for x in r['gan']):   # có bệnh viện riêng cùng địa danh ⇒ biển phải ghi Trung tâm Y tế
        ch = [x for x in ch if not re.search(r'bệnh viện', x[2]['bien'].lower()) or 'trung tâm' in x[2]['bien'].lower()]
    out['a'] = []; out['ly'] = ly
    if loi and not ch: out['loi'] = 1
    for k, (im, x, c) in enumerate(ch):
        g = im.copy(); g.thumbnail((1600, 1600)); f = f'{i}-{k + 1}.jpg'; g.save(f'{D}/anh/{f}', 'JPEG', quality=84, optimize=True, progressive=True)
        out['a'].append(dict(f=f, w=g.size[0], h=g.size[1], src=x['u'], pg=x.get('pg') or '', ti=str(x.get('ti') or '')[:200], loai=c['loai'], bien=c['bien'][:120], chac=c['chac']))
    return i, out


CL = CA.client() if CA.key() and not os.environ.get('BV_NOAI') else None; MD = CA.pick(CL, 'haiku') if CL else ''
import ungvien as UV0
R = json.load(open('research/bvanh/ungvien.json')); SUA = json.load(open('research/bvanh/sua.json')); R.update(SUA['them'])   # sua.json: ảnh sai đã loại bằng mắt, tên khác đúng, cơ sở danh mục đang gộp nhầm
for i, u in SUA['bo'].items(): R[i]['c'] = [x for x in R[i]['c'] if x['u'] not in u and x.get('t') not in u]
for i, a in SUA['al'].items(): R[i]['al'] = a
GN = lambda t: frozenset(re.sub(r'\bbv\b', 'benh vien', UV0.fold(t).replace('hcm', 'ho chi minh')).split()) - {'tinh', 'tp', 'thanh', 'pho', 'da', 'khoa'} | ({'tp'} if re.search(r'\b(tp|thanh pho)\b', UV0.fold(t)) else set())   # cùng tên, chỉ khác dấu / chữ "tỉnh" ⇒ là một
DD = lambda r: ' '.join(w for w in UV0.core(r['n']).split() if w not in ('quan', 'huyen', 'tp', 'tinh', 'khu', 'vuc', 'thanh', 'pho')); NH = {}
for i, r in R.items(): r['_dd'] = DD(r); NH.setdefault((r['p'], r['_dd']), []).append(i)
for i, r in R.items(): r['gan'] = [R[k]['n'] for k in NH[(r['p'], r['_dd'])] if k != i and GN(R[k]['n']) != GN(r['n'])][:6] if len(r['_dd']) > 1 else []
ONLY = [x for x in (os.environ.get('BV_ONLY') or '').split(',') if x]
OF = int(os.environ.get('BV_OF', '1')); N = int(os.environ.get('BV_N') or 0)
DA = set()
if os.environ.get('TH_URL') and not ONLY:   # cơ sở đã có ảnh trên Drive thì bỏ qua
    try: j = json.load(urllib.request.urlopen(os.environ['TH_URL'] + '?action=hsImgMap&key=' + urllib.parse.quote(os.environ['TH_KEY'], safe=''), timeout=90)); DA = set(j.get('map') or {}) - set(j.get('mp') or {})   # ảnh mô phỏng coi như chưa có ảnh
    except Exception as e: print('Chưa đọc được danh sách đã có ảnh:', str(e)[:80])
I = [i for i in R if (i in ONLY if ONLY else i not in DA)]; I = [i for k, i in enumerate(I) if k % OF == int(SH)]; I = I[:N] if N else I; R = {i: R[i] for i in I}; print(len(R), 'cơ sở lượt này, đã có ảnh', len(DA))
K = {}
with cf.ThreadPoolExecutor(8) as ex:
    for n, (i, o) in enumerate(ex.map(mot, R.items())):
        if o: K[i] = o
        if n % 50 == 49: print(n + 1, '/', len(R), f'{COST[0]:.3f} USD', flush=True)
json.dump(K, open(f'{D}/chon-{SH}.json', 'w'), ensure_ascii=False)
c3 = sum(1 for v in K.values() if v['a'] and v['a'][0]['chac'] == 3); c2 = sum(1 for v in K.values() if v['a'] and v['a'][0]['chac'] == 2)
print(f"XONG {len(K)} cơ sở · đọc được biển tên {c3} · theo tiêu đề {c2} · chưa chắc / không có {len(K) - c3 - c2} · Claude {COST[0]:.3f} USD, tìm web {WEB[0]} lượt")
