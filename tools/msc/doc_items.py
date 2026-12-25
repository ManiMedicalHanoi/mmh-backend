#!/usr/bin/env python3
"""DANH MỤC HÀNG HÓA ĐẦY ĐỦ CỦA KHLCNT / HSMT (14/12/2026, người dùng: "bấm thông báo kế hoạch mà không thấy trong đó có sản phẩm nào").

tender-info botText op=itq ⇒ tài liệu (QĐ phê duyệt KHLCNT, HSMT / chương yêu cầu kỹ thuật / danh mục hàng) đã đọc chữ được, chưa dựng danh mục
⇒ botTT57 op=blob ⇒ đọc chữ như tools/msc/doc_text.py (bản scan ⇒ OCR Tesseract) ⇒ lấy vùng bảng hàng hóa ⇒ Claude Haiku dựng lại TỪNG mặt hàng
(STT · tên · thông số ngắn · hãng · nước · ĐVT · SL · đơn giá · thành tiền · phần / lô · nhóm SP MMH theo sổ tay tools/msc/ai/so-tay-san-pham-mmh.md)
⇒ botText op=itput ⇒ sheet ẩn "THEO DÕI · DANH MỤC HÀNG HÓA" (MMH_WatchItems.gs) ⇒ app Tender Result (build3 ▸ botMarket op=docl&all=1).
Chỉ chép những gì có trong tài liệu — ô không đọc được để trống / 0, không đoán.
Biến môi trường: WT_BOT_KEY · ANTHROPIC_API_KEY · IT_MIN (phút, mặc định 20) · IT_N (tài liệu / lần hỏi, 15) · IT_PAR (số tài liệu làm song song, 3) · IT_DRY=1 (không ghi) · IT_ONLY=<file id> (thử 1 file)
"""
import os, sys, json, time, re, pathlib, base64, shutil, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent))
import doc_text as DT   # noqa: E402  (post, one = tải + đọc chữ)
import claude_api as CA   # noqa: E402

ROOT = HERE.parents[1]
MODEL = os.environ.get('IT_MODEL') or 'claude-haiku-5-5'
MINUTES = float(os.environ.get('IT_MIN') or 20)
N = int(os.environ.get('IT_N') or 15)
PAR = max(1, min(6, int(os.environ.get('IT_PAR') or 3)))   # 20/12/2026: dựng song song (trước: lần lượt, 10–15 tài liệu / lượt, tồn 1.975)
DRY = os.environ.get('IT_DRY') == '1'
ONLY = os.environ.get('IT_ONLY') or ''
CHUNK = 24000          # ký tự / lần hỏi
MAXC = 240000          # tối đa ký tự vùng bảng / tài liệu
# 25/12/2026 (người dùng: gói PL2600470696 có 2 dòng dao ở STT 378, 379 mà email chỉ hiện 1): bản scan dài bị cắt ở 24 trang đầu và đọc tuần tự quá lâu nên không bao giờ dựng xong
PG_FIRST, PG_MAX, PG_PART = 24, 80, 4   # 24 trang bảng đầu + mọi trang sau có từ khoá sản phẩm MMH (tổng ≤ 80), mỗi lần hỏi 4 trang
OCR_PAR, ASK_PAR = 4, 4
os.environ.setdefault('OMP_THREAD_LIMIT', '1')   # Tesseract 1 luồng / trang, chạy 4 trang cùng lúc nhanh hơn
PROD = re.compile(r'\bdao\b|phaco|nhãn khoa|nhan khoa|chỉ (khâu|phẫu|không|tiêu|nylon|poly|lụa|silk)|trâm|composite|trám răng|mũi khoan|bond|keo dán|tẩy trắng|ghim|đính da|nội nha|ống tủy|kẹp|kìm|panh', re.I)
PRICE = {'in': 0.10, 'out': 0.50, 'cw': 0.125, 'cr': 0.01}   # USD / 1 triệu token (Claude Haiku 5.5), như ai_verify.py
GROUPS = ['NK-TRAM-TAY', 'NK-TRAM-MAY', 'NK-TRAM-BIT', 'NK-MUI-KHOAN', 'NK-CHI', 'NK-COMPOSITE', 'NK-KEO-DAN', 'NK-TAY-TRANG',
          'MK-DAO', 'MK-CHI', 'MK-TROCAR', 'MK-KEP', 'MK-MOC-BE', 'NG-MANIPLER', 'NG-DAO', 'NG-KIM', 'NONE']
SCHEMA = {
    'type': 'object', 'additionalProperties': False, 'required': ['has_list', 'items', 'total'],
    'properties': {
        'has_list': {'type': 'boolean'},
        'total': {'type': 'number'},
        'items': {'type': 'array', 'items': {
            'type': 'object', 'additionalProperties': False,
            'required': ['n', 'name', 'spec', 'brand', 'origin', 'unit', 'qty', 'price', 'amount', 'lot', 'g', 'c'],
            'properties': {
                'n': {'type': 'string'}, 'name': {'type': 'string'}, 'spec': {'type': 'string'}, 'brand': {'type': 'string'}, 'origin': {'type': 'string'},
                'unit': {'type': 'string'}, 'qty': {'type': 'number'}, 'price': {'type': 'number'}, 'amount': {'type': 'number'}, 'lot': {'type': 'string'},
                'g': {'type': 'string', 'enum': GROUPS}, 'c': {'type': 'string', 'enum': ['high', 'medium', 'low']}}}}}}
RULES = """
NHIỆM VỤ: dựng lại DANH MỤC HÀNG HÓA (bảng các mặt hàng cần mua) từ chữ đọc được của một tài liệu thầu Việt Nam (Quyết định phê duyệt kế hoạch lựa chọn nhà thầu, hồ sơ mời thầu, chương yêu cầu kỹ thuật).
Chữ có thể là OCR của bản scan: một ô bảng bị tách thành nhiều dòng, cột lẫn vào nhau, ký tự sai (ví dụ "giây" = "giấy", "Sem" = "5cm"). Hãy ghép lại cho đúng từng mặt hàng.
QUY TẮC:
- Mỗi mặt hàng (mỗi dòng có STT trong bảng danh mục) = 1 phần tử items, đúng thứ tự trong tài liệu. Không gộp, không bỏ sót, không thêm mặt hàng không có trong chữ.
- n = STT như tài liệu. name = tên hàng hóa (ưu tiên cột "Tên hàng hóa" / "Danh mục"; sửa lỗi OCR rõ ràng, KHÔNG đoán phần không đọc được).
- spec = tóm tắt thông số kỹ thuật / quy cách ≤ 150 ký tự (rỗng nếu không có). brand = hãng / nhà sản xuất / tên thương mại có hãng (rỗng nếu không ghi). origin = nước sản xuất (rỗng nếu không ghi).
- unit = đơn vị tính. qty = số lượng, price = đơn giá (đồng), amount = thành tiền (đồng): đọc số kiểu Việt Nam (1.200 = 1200; 114.800.000 = 114800000). Không đọc được ⇒ 0. Có SL và đơn giá mà thiếu thành tiền ⇒ để 0, không tự nhân.
- lot = tên / mã phần (lô) chứa mặt hàng nếu tài liệu chia phần, rỗng nếu không.
- g = nhóm sản phẩm MMH theo SỔ TAY phía trên nếu mặt hàng đúng là loại sản phẩm đó, ngược lại NONE (găng tay, gạc, bông, túi hấp, dung dịch, vecni fluor, thuốc… đều NONE). c = độ chắc của g.
- total = tổng giá trị ghi trong tài liệu (dòng "Tổng"), 0 nếu không có. has_list = false nếu chữ không có bảng danh mục hàng hóa nào (khi đó items rỗng).
- Bảng chỉ liệt kê các GÓI THẦU (tên gói, giá gói, hình thức…) KHÔNG phải danh mục hàng hóa.
"""


def region(text):
    """vùng có bảng hàng hóa: quanh các dòng có đơn vị tính + số, hoặc dòng bắt đầu bằng STT có số tiền"""
    L = text.split('\n')
    unit = re.compile(r'(?<![\w])(cái|chiếc|sợi|tép|hộp|vỉ|vi|bộ|gói|ống|lọ|chai|tuýp|tube|mũi|cây|túi|cuộn|tấm|kit|test|lít|ml|đôi|thanh|viên|cặp|liều|kg|miếng|cuộn|bình|can|thùng|pcs|box|set)(?![\w])', re.I)
    num = re.compile(r'\d{1,3}(?:[.,]\d{3})+|\b\d{2,}\b')
    mark = [i for i, s in enumerate(L) if (unit.search(s) and num.search(s)) or (re.match(r'^\s*\|?\s*\d{1,4}[.)]?\s', s) and re.search(r'\d{1,3}(?:[.,]\d{3}){1,}', s))]
    if not mark: return text[:CHUNK] if len(text) < CHUNK * 2 else ''
    keep = set()
    for i in mark:
        for j in range(max(0, i - 12), min(len(L), i + 16)): keep.add(j)
    first = min(mark)
    for j in range(max(0, first - 25), first): keep.add(j)   # tiêu đề bảng
    out, last = [], -2
    for j in sorted(keep):
        if j != last + 1: out.append('[…]')
        out.append(L[j]); last = j
    return '\n'.join(out)[:MAXC]


def chunks(s):
    if len(s) <= CHUNK: return [s]
    out, cur = [], []
    n = 0
    for line in s.split('\n'):
        if n + len(line) > CHUNK and cur: out.append('\n'.join(cur)); cur, n = cur[-8:], sum(len(x) for x in cur[-8:])   # lặp 8 dòng để không cắt đôi mặt hàng
        cur.append(line); n += len(line) + 1
    if cur: out.append('\n'.join(cur))
    return out


def ask(client, hb, it, part, k, nk):
    head = (f"Gói thầu: {it.get('pkg') or '(không rõ)'}\nChủ đầu tư: {it.get('inv') or '(không rõ)'}\nTài liệu: {it.get('kind') or ''} — {it.get('name') or ''}\n"
            + (f"(Phần {k}/{nk} của tài liệu; chỉ trả các mặt hàng có trong phần này. Mặt hàng đã có ở phần trước thì bỏ.)\n" if nk > 1 else ''))
    if isinstance(part, list):   # ảnh trang (bản scan) — đọc thẳng ảnh, chính xác hơn chữ OCR
        content = [{'type': 'text', 'text': head + '\nẢNH CÁC TRANG TÀI LIỆU (bản scan, đọc trực tiếp bảng trong ảnh):'}]
        for pg, b64 in part:
            content += [{'type': 'text', 'text': f'Trang {pg}:'}, {'type': 'image', 'source': {'type': 'base64', 'media_type': 'image/jpeg', 'data': b64}}]
    else: content = head + '\nCHỮ TÀI LIỆU (vùng bảng):\n' + part
    with client.messages.stream(model=MODEL, max_tokens=32000,   # danh mục dài ⇒ phải stream (SDK từ chối gọi thường khi max_tokens lớn)
                                system=[{'type': 'text', 'text': hb + '\n\n' + RULES, 'cache_control': {'type': 'ephemeral'}}],
                                output_config={'format': {'type': 'json_schema', 'schema': SCHEMA}},
                                messages=[{'role': 'user', 'content': content}]) as st:
        m = st.get_final_message()
    u = m.usage
    tin = u.input_tokens or 0; cw = getattr(u, 'cache_creation_input_tokens', 0) or 0; cr = getattr(u, 'cache_read_input_tokens', 0) or 0
    usd = (tin * PRICE['in'] + (u.output_tokens or 0) * PRICE['out'] + cw * PRICE['cw'] + cr * PRICE['cr']) / 1e6
    base = {'usd': usd, 'tin': tin + cw + cr, 'tout': u.output_tokens or 0}
    if m.stop_reason == 'refusal': return dict(base, err='Claude từ chối trả lời')
    if m.stop_reason == 'max_tokens': return dict(base, err='trả lời bị cắt (max_tokens)')
    txt = next((b.text for b in m.content if b.type == 'text'), '')
    try: j = json.loads(txt)
    except Exception as e: return dict(base, err='JSON lỗi: ' + str(e)[:80])
    return dict(base, items=j.get('items') or [], total=j.get('total') or 0, has=j.get('has_list'))


def pdf_pages(path):
    """[(trang, chữ, scan?)] — trang ít chữ ⇒ OCR (để biết trang nào có bảng)"""
    r = DT.run(['pdfinfo', path], 60); m = re.search(rb'Pages:\s+(\d+)', r.stdout or b''); n = int(m.group(1)) if m else 0
    def one(i):
        t = DT.run(['pdftotext', '-layout', '-f', str(i), '-l', str(i), path, '-'], 120).stdout.decode('utf-8', 'replace'); scan = False
        if len(re.sub(r'\s', '', t)) < 80 and i <= DT.OCR_PAGES:
            d = tempfile.mkdtemp(); DT.run(['pdftoppm', '-r', '200', '-gray', '-f', str(i), '-l', str(i), '-png', path, os.path.join(d, 'pg')], 180)
            img = next((os.path.join(d, f) for f in sorted(os.listdir(d)) if f.endswith('.png')), None)
            if img: t = DT.run(['tesseract', img, '-', '-l', 'vie+eng', '--psm', '6'], 300).stdout.decode('utf-8', 'replace')
            shutil.rmtree(d, ignore_errors=True); scan = True
        return i, t, scan
    with ThreadPoolExecutor(max_workers=OCR_PAR) as ex: return list(ex.map(one, range(1, n + 1)))


def page_jpg(path, i):
    d = tempfile.mkdtemp()
    try:
        DT.run(['pdftoppm', '-r', '150', '-gray', '-jpeg', '-jpegopt', 'quality=80', '-scale-to', '1568', '-f', str(i), '-l', str(i), path, os.path.join(d, 'pg')], 180)
        f = next((os.path.join(d, x) for x in sorted(os.listdir(d)) if x.endswith('.jpg')), None)
        return base64.b64encode(open(f, 'rb').read()).decode() if f else ''
    finally: shutil.rmtree(d, ignore_errors=True)


def fetch(it):
    """⇒ {'pages': [(trang, base64)]} (PDF scan) | {'text': …} | {'err': …}"""
    r = DT.post({'action': 'botTT57', 'op': 'blob', 'id': it['id'], 'maxMb': 40})
    if not r.get('ok'): return {'err': 'không tải được file: ' + str(r.get('error'))[:150]}
    if r.get('skip'): return {'err': 'bỏ qua: ' + r['skip']}
    d = tempfile.mkdtemp(); name = re.sub(r'[\\/:*?"<>|]', ' ', r.get('name') or it.get('name') or 'file')
    if 'google-apps.document' in str(r.get('mime')): name += '.pdf'
    p = os.path.join(d, name); open(p, 'wb').write(base64.b64decode(r['b64']))
    if not p.lower().endswith(DT.KNOWN_EXT):   # tên không có đuôi / đuôi lạ ⇒ nhận loại theo nội dung
        ext = DT.sniff(p)
        if ext: os.replace(p, p + ext); p += ext
    try:
        if p.lower().endswith('.pdf'):
            P = pdf_pages(p)
            if any(sc for _, _, sc in P):   # có trang scan ⇒ gửi ẢNH các trang có bảng
                mk = [i for i, t, _ in P if region(t).strip() and region(t) != t[:CHUNK] or re.search(r'\d{1,3}(?:[.,]\d{3}){1,}', t)]
                T = {i: t for i, t, _ in P}; mk = sorted(set(mk))
                pick = sorted((mk[:PG_FIRST] + [i for i in mk[PG_FIRST:] if PROD.search(T[i])])[:PG_MAX]) or [i for i, _, _ in P][:8]
                return {'pages': [(i, page_jpg(p, i)) for i in pick], 'how': 'ảnh trang (scan)'}
            return {'text': '\n'.join(t for _, t, _ in P), 'how': 'pdftotext'}
        how = set(); t = DT.any_text(p, how)
        return {'text': t, 'how': '+'.join(sorted(how))} if t.strip() else {'err': 'không đọc được chữ'}
    finally: shutil.rmtree(d, ignore_errors=True)


def ask_split(client, hb, it, part, k, nk, depth=0):
    """câu trả lời bị cắt (danh mục quá dài) ⇒ chia đôi phần đó hỏi lại, trước đây bỏ cả tài liệu"""
    r = ask(client, hb, it, part, k, nk)
    if 'max_tokens' not in str(r.get('err') or '') or depth > 3 or len(part) < 2: return r
    if isinstance(part, list): h = len(part) // 2; A, B = part[:h], part[h:]
    else: L = part.split('\n'); h = len(L) // 2; A, B = '\n'.join(L[:h]), '\n'.join(L[max(0, h - 6):])
    a, b = ask_split(client, hb, it, A, k, max(2, nk), depth + 1), ask_split(client, hb, it, B, k, max(2, nk), depth + 1)
    o = {x: r.get(x, 0) + a.get(x, 0) + b.get(x, 0) for x in ('usd', 'tin', 'tout')}
    if a.get('err') and b.get('err'): return dict(o, err=a['err'])
    return dict(o, items=(a.get('items') or []) + (b.get('items') or []), total=a.get('total') or b.get('total') or 0, has=True)


def build(client, hb, it):
    r = fetch(it)
    if r.get('err'): return {'err': r['err'], 'usd': 0}
    if r.get('pages'):
        pg = [x for x in r['pages'] if x[1]]; P = [pg[i:i + PG_PART] for i in range(0, len(pg), PG_PART)]
    else:
        reg = region(r['text'])
        if not reg.strip(): return {'items': [], 'total': 0, 'usd': 0, 'how': r.get('how'), 'note': 'không thấy bảng'}
        P = chunks(reg)
    items, tot, acc = [], 0, {'usd': 0, 'tin': 0, 'tout': 0}
    with ThreadPoolExecutor(max_workers=ASK_PAR) as ex: R = list(ex.map(lambda z: ask_split(client, hb, it, z[1], z[0], len(P)), enumerate(P, 1)))
    for res in R:
        for x in ('usd', 'tin', 'tout'): acc[x] += res.get(x, 0)
        if res.get('err'): return dict(acc, err=res['err'])
        seen = {(str(x.get('n')), (x.get('name') or '')[:40].lower()) for x in items}
        items += [x for x in res['items'] if (str(x.get('n')), (x.get('name') or '')[:40].lower()) not in seen]
        tot = tot or res.get('total') or 0
    return dict(acc, items=items, total=tot, how=r.get('how'))


def main():
    if not DT.KEY: print('::error::Thiếu WT_BOT_KEY'); return 1
    if os.environ.get('IT_CHECK') == '1':
        q = DT.post({'action': 'botText', 'op': 'itq', 'peek': 1}); n = int(q.get('total') or 0) if q.get('ok') else 0
        print('Tài liệu chờ dựng danh mục:', n, '· gói app cần:', q.get('want'), '' if q.get('ok') else q.get('error'))
        go = os.environ.get('GITHUB_OUTPUT')
        if go: open(go, 'a').write(f'it={n}\n')
        return 0
    if not CA.key(): print('Chưa có ANTHROPIC_API_KEY — bỏ qua'); return 0
    import anthropic
    client = CA.client()
    hb = (ROOT / 'tools/msc/ai/so-tay-san-pham-mmh.md').read_text(encoding='utf-8')
    T0 = time.time(); S = {'docs': 0, 'items': 0, 'mmh': 0, 'err': 0, 'usd': 0.0}
    while time.time() - T0 < MINUTES * 60:
        if ONLY: q = {'ok': True, 'items': [{'id': ONLY, 'bare': '', 'sec': '', 'kind': '', 'name': '', 'url': '', 'pkg': '', 'inv': ''}], 'total': 1}
        else: q = DT.post({'action': 'botText', 'op': 'itq', 'n': N})
        if not q.get('ok'): print('::error::itq', q.get('error')); return 1
        if q.get('over'): print('::warning::Đã chạm hạn mức Claude tháng (WTE_AI_CAP) — dừng'); break
        L = q.get('items') or []
        if not L and q.get('busy'): time.sleep(20); continue
        print(f"Chờ dựng danh mục: {q.get('total')} (gói app cần: {q.get('want')}) · lượt này {len(L)}", flush=True)
        if not L: break
        stop = []

        def work(it):
            if stop or time.time() - T0 > MINUTES * 60: return None   # hết giờ ⇒ tài liệu còn lại để lượt sau (máy chủ giữ chỗ 2 giờ)
            t1 = time.time()
            try: res = build(client, hb, it)
            except anthropic.APIStatusError as e:
                if CA.limit(e): stop.append('Claude API lỗi, tài khoản đã chạm giới hạn chi tiêu: ' + CA.limit(e)); return None
                if e.status_code in (401, 403): stop.append(f'Claude API lỗi {e.status_code}: khoá không dùng được'); return None
                if e.status_code != 400: return it, {'err': f'API {e.status_code} (thử lại lượt sau)'}, {'status': 'không ghi'}, time.time() - t1   # máy chủ API bận ⇒ không tính vào 3 lần thử
                res = {'err': 'Claude không nhận nội dung (400)', 'usd': 0}
            except anthropic.APIConnectionError: return it, {'err': 'mất kết nối API (thử lại lượt sau)'}, {'status': 'không ghi'}, time.time() - t1
            except Exception as e: res = {'err': 'lỗi: ' + str(e)[:150], 'usd': 0}
            body = dict(action='botText', op='itput', model=MODEL, usd=round(res.get('usd', 0), 6), tin=res.get('tin', 0), tout=res.get('tout', 0),
                        **{k: it.get(k, '') for k in ('id', 'bare', 'sec', 'kind', 'name', 'url')})
            if res.get('err'): body['err'] = res['err']
            else: body['items'] = res['items']; body['total'] = res.get('total') or 0
            w = {'ok': True, 'status': '(thử, không ghi)'} if DRY else DT.post(body)
            return it, res, w, time.time() - t1

        with ThreadPoolExecutor(max_workers=1 if ONLY else PAR) as ex:
            for r in ex.map(work, L):
                if not r: continue
                it, res, w, sec = r
                S['docs'] += 1; S['usd'] += res.get('usd', 0)
                if res.get('err'): S['err'] += 1
                else:
                    S['items'] += len(res['items']); mm = [x for x in res['items'] if x.get('g') != 'NONE' and x.get('c') != 'low']; S['mmh'] += len(mm)
                print(f"  {it.get('bare')} · {it.get('name','')[:60]} · {res.get('err') or str(len(res.get('items') or [])) + ' mặt hàng'} · {res.get('usd',0):.4f} USD · {w.get('status') or w.get('error')} · {sec:.0f}s", flush=True)
                if DRY or ONLY:
                    for x in res.get('items') or []: print('     ', x.get('n'), '|', x.get('name'), '|', x.get('brand'), '|', x.get('unit'), x.get('qty'), x.get('price'), x.get('amount'), '|', x.get('g'), x.get('c'))
        if stop: print('::error::' + stop[0]); return 1
        if ONLY: break
    S['usd'] = round(S['usd'], 4)
    print('Kết quả:', json.dumps(S, ensure_ascii=False))
    return 0


if __name__ == '__main__':
    sys.exit(main())
