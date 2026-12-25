"""Trích đoạn tài liệu ⇒ Claude viết mô tả, chọn nhóm + loại theo quy_tac_mo_ta.md ⇒ máy soát (độ dài, con số phải có trong mục, chữ quảng cáo, loại có thật).
Mục không đạt: hỏi lại 1 lần bằng model mạnh hơn kèm lý do; vẫn không đạt ⇒ để trống, dòng ở trạng thái "Chưa đọc tài liệu", lượt sau bot làm lại."""
import collections, json, os, pathlib, re, sys

DAY = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(DAY.parent)); import claude_api as CA   # noqa: E402
LUAT = (DAY / 'quy_tac_mo_ta.md').read_text(encoding='utf-8')
NHOM = ['Thiết bị', 'Dụng cụ', 'Vật tư']
_s = {'type': 'string'}
KHUON = {'type': 'object', 'additionalProperties': False, 'required': ['muc'], 'properties': {'muc': {'type': 'array', 'items': {
    'type': 'object', 'additionalProperties': False, 'required': ['id', 'mt', 'g', 'l', 'cc', 'gc'], 'properties': {'id': _s, 'mt': _s, 'g': {'type': 'string', 'enum': NHOM}, 'l': _s, 'cc': _s, 'gc': _s}}}}}
CHO = re.compile(r'(mục đích sử dụng|chỉ định|công dụng|intended use|indications? for use|intended purpose|mô tả (sản phẩm|thiết bị|chung)|description|cấu tạo|thành phần|composition|vật liệu|material|(dùng|sử dụng) (một|1) lần|single[- ]use|disposable|tái sử dụng|reusable|autoclave|hấp|tiệt (trùng|khuẩn)|sterili|bước sóng|wavelength|kích thước|đường kính|gauge|\d\dG\b|đặc điểm|tính năng|features|nguyên lý|principle|cấy ghép|implant)', re.I)
XAU = re.compile(r'[–—]|hiện đại|tiên tiến|tối ưu|hàng đầu|hồ sơ|tài liệu', re.I)
gon = lambda s: re.sub(r'\s+', ' ', re.sub(r'[_.\-=]{5,}', ' ', s)).strip()


def tom_phu_luc(pl, dai=1300):
    "phụ lục mã dài: bỏ địa chỉ / tên hãng lặp, mã lặp; lấy 10 đoạn rải đều cả phụ lục (chỉ đọc phần đầu ⇒ mô tả thiếu dòng sản phẩm)"
    w = gon(pl).split(' '); g = collections.Counter(tuple(w[i:i + 4]) for i in range(len(w) - 3)); nguong = max(4, len(w) // 400); bo = [False] * len(w); da = set()
    for i in range(len(w) - 3):
        t = tuple(w[i:i + 4])
        if g[t] >= nguong:
            if t in da: bo[i:i + 4] = [True] * 4
            da.add(t)
    o = []; thay = collections.Counter()
    for x, b in zip(w, bo):
        if b: continue
        k = re.sub(r'\d+', '#', x); thay[k] += 1
        if thay[k] > (4 if re.search(r'\d', x) else 12): continue
        o.append(x)
    t = ' '.join(o); b = dai // 10
    return t if len(t) <= dai else ' … '.join(t[int(k * (len(t) - b) / 9):int(k * (len(t) - b) / 9) + b] for k in range(10))


def trich(D, tong=2000):
    "D = [(mục, tên, [chữ từng trang])] ⇒ đoạn trích gọn: đầu tài liệu + các chỗ nói công dụng, cấu tạo, tiệt khuẩn"
    o = [(m, n, gon('\n'.join(p)), len(p)) for m, n, p in D]; o = [x for x in o if len(x[2]) >= 30 and len(re.findall(r'[Ӣ-ӿѲ-ѻͰ-ϿĀĈҥҨҰ]', x[2])) < len(x[2]) * .04]
    uu = {'hd': 0, 'kt': 1, 'khac': 2, 'ptn': 3, 'pl': 4}; o.sort(key=lambda x: uu[x[0]]); chia = max(330, tong // max(1, sum(x[0] != 'pl' for x in o))); ra = []
    for m, n, x, p in o:
        if m == 'pl':
            j = re.search(r'STT', x); x = x[j.start():] if j and j.start() < 600 else x
            t = x if len(x) <= 1100 else 'lấy rải đều cả phụ lục: ' + tom_phu_luc(x)
        else:
            q = min(chia, {'hd': 1500, 'kt': 1200, 'khac': 600, 'ptn': 800}[m]); t = x[:q] if len(x) <= q else x[:min(300, q)]; e = len(t)
            for a in CHO.finditer(x):
                if len(t) >= q or len(x) <= q: break
                if a.start() < e: continue
                c = min(len(x), a.start() + 230); t += ' … ' + x[max(e, a.start() - 30):c]; e = c
        ra.append(f'[{m} · {n[:60]} · {p} trang] {t}')
    return '\n'.join(ra)


def muc(r, D):
    return (f"### {r['id']} | {r['nt']} | hãng {r['hang']} ({r['nuoc'] or 'chưa rõ nước'}) | hiện xếp: {r['g']} / {r['l']}\nTên trên hồ sơ: {r['ten']}\nTên thương mại: {r['md'] or '-'}\n"
            f"Công dụng trên hồ sơ: {r['mdsd'] or '(để trống)'}\nTài liệu:\n{trich(D) or '(không có chữ)'}\n")


def soat(k, a, loai):
    "k = kết quả 1 mục, a = chữ của mục đó ⇒ danh sách lỗi"
    E = []; so = lambda s: s.replace(',', '.')
    if not 40 <= len(k['mt']) <= 260: E.append(f"mô tả dài {len(k['mt'])} ký tự")
    if k['l'] not in loai: E.append('loại không có trong danh sách: ' + k['l'][:40])
    x = XAU.search(k['mt'])
    if x: E.append('chữ không dùng: ' + x[0])
    thieu = [n for n in re.findall(r'\d+(?:[.,]\d+)?', k['mt']) if so(n) not in so(a)]
    if thieu: E.append('con số không có trong mục: ' + ', '.join(thieu))
    return E


def _hoi(cl, model, chu, loai, lo):
    dau = 'Danh sách loại được chọn:\n' + '\n'.join(sorted(loai)) + '\n\n' + (f'Lần trước chưa đạt, sửa đúng các lỗi này:\n{lo}\n\n' if lo else '')
    m = cl.messages.create(model=model, max_tokens=8000, system=[{'type': 'text', 'text': LUAT, 'cache_control': {'type': 'ephemeral'}}],
                           output_config={'effort': 'medium', 'format': {'type': 'json_schema', 'schema': KHUON}}, messages=[{'role': 'user', 'content': dau + chu}])
    usd = CA.usd(model, m.usage)
    if m.stop_reason != 'end_turn': return {}, usd
    return {x['id']: x for x in json.loads(next(b.text for b in m.content if b.type == 'text'))['muc']}, usd


def chot(k, khoa, may):
    "luật chắc chắn, không để Claude tự đổi: loại mà cả danh mục đang có đều là Thiết bị ⇒ Thiết bị; dao dùng lại không nằm chung loại với dao dùng một lần"
    if (khoa, k['l']) in may: k['g'] = 'Thiết bị'
    if k.get('cc'): k['cc'] = ', '.join(x if not j or x[1:2].isupper() else x[:1].lower() + x[1:] for j, x in enumerate(y.strip() for y in k['cc'].split(',') if y.strip()))
    if k['l'] == 'Dao phẫu thuật mắt' and k['g'] == 'Dụng cụ': k['l'] = 'Dụng cụ phẫu thuật mắt cầm tay'
    return k


def viet(M, loai_theo_khoa, cl=None, lo_co=5, may=()):
    """M = {mã: (khoa, chữ của mục)}, may = {(khoa, loại chỉ có Thiết bị)} ⇒ ({mã: {mt, g, l, cc, gc}}, USD, lỗi chung). Thiếu khoá / hết hạn mức ⇒ trả rỗng, bot vẫn chạy tiếp"""
    if not cl:
        if not CA.key(): return {}, 0, 'chưa có ANTHROPIC_API_KEY'
        cl = CA.client()
    ra, usd, loi = {}, 0, ''; tran = float(os.environ.get('VM_USD') or 1.0)
    for khoa in sorted({k for k, _ in M.values()}):
        L = [i for i, (k, _) in M.items() if k == khoa]; loai = loai_theo_khoa.get(khoa) or set()
        for vong, model in enumerate(['claude-haiku-5-5', CA.pick(cl, 'sonnet')]):
            can = [i for i in L if i not in ra] if not vong else [i for i in L if i in hong]
            if not vong: hong = {}
            for a in range(0, len(can), lo_co):
                nhom = can[a:a + lo_co]
                if usd >= tran: return ra, usd, f'chạm trần {tran} USD / lượt'
                try: K, u = _hoi(cl, model, '\n'.join(M[i][1] for i in nhom), loai, '\n'.join(f'{i}: {hong[i]}' for i in nhom) if vong else '')
                except Exception as e:
                    loi = CA.limit(e) or type(e).__name__
                    if CA.limit(e): return ra, usd, loi
                    continue
                usd += u
                for i in nhom:
                    e = soat(K[i], M[i][1], loai) if i in K else ['thiếu mục này']
                    if e: hong[i] = '; '.join(e)
                    else: ra[i] = chot({x: re.sub(r'\s+', ' ', K[i][x]).strip() for x in ('mt', 'g', 'l', 'cc', 'gc')}, khoa, may); hong.pop(i, None)
            if not hong or not CA.pick(cl, 'sonnet'): break
    return ra, usd, loi
