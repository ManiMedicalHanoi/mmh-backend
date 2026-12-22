#!/usr/bin/env python3
"""MMH · ĐÁNH GIÁ GÓI THẦU NPP — npp_board.py (09/12/2026, người dùng yêu cầu)

1 file PDF khổ ngang: MỖI gói thầu có NPP / đại lý của MMH tham dự (Hùng Vĩ · iCare · Meci · S.P.I · Nam Dũng · Việt Thái) = 1 khối,
mỗi bước 1 HÀNG (ảnh cắt từ hồ sơ đã tải + diễn giải thẳng hàng bên cạnh):
  1 Kế hoạch LCNT (có thì hiện, không có thì thôi)
  2 Hồ sơ mời thầu — ảnh dòng yêu cầu kỹ thuật của mặt hàng, KHOANH các yêu cầu (cỡ, chất liệu, kiểu kim, xuất xứ, tiêu chuẩn), khung cam = số lượng;
    bên cạnh: số lượng, thông số đọc được, mức chi tiết, mã MANI đáp ứng / mã NPP chào
  3 Biên bản mở thầu — ảnh dòng của phần, khung đỏ = NPP; bên cạnh: số nhà thầu, giá, xếp hạng giá
  4 Kết quả lựa chọn nhà thầu — nhà thầu trúng + KẾT LUẬN (vd. "MANI đạt kỹ thuật và giá thấp nhất ⇒ trúng",
    "thông số kỹ thuật mở, nhiều nhà thầu giá tốt hơn ⇒ MANI trượt về giá")
Bước chưa có ⇒ "Cập nhật sau" + ghi chú + đánh giá ngắn cơ hội trúng thầu.
Thứ tự: gói đã có kết quả ⇒ đã mở thầu ⇒ đã có HSMT ⇒ mới có kế hoạch / chưa tải hồ sơ.

Nguồn: file thầu NPP (tender-hungvi / tender-icare ▸ winMap) + Thông tin thầu MANI ② (tender-info ▸ botNpp op=board)
+ hồ sơ bot đã tải (botTT57 hits / blob) + kết quả (botNpp op=kq). Dùng lại hàm đọc / cắt ảnh của npp_report.py.

Dùng: `board(line)` ⇒ đường dẫn PDF (npp_weekly.py / npp_fy.py đính kèm) · chạy riêng: NPPB_MODE dry|test (test = gửi THỬ 1 người, NPP_TEST_TO).
Môi trường: WT_BOT_KEY · NPPB_LINE surg|dent|all · NPPB_FROM yyyy-mm-dd (mặc định đầu FY) · NPPB_NO (số TBMT, tuỳ chọn) · NPPB_MAX · NPPB_PAR (luồng, mặc định 4).
"""
import os, re, sys, json, datetime, shutil, concurrent.futures as CF
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('NPP_MODE', 'dry')
import npp_report as N
import npp_weekly as W

log, H, vnd, nk, num, bare, pct = N.log, N.H, N.vnd, N.nk, N.num, N.bare, N.pct
RATE = N.RATE
TODAY = W.TODAY
FYS = datetime.date((TODAY.year if TODAY.month >= 9 else TODAY.year - 1), 9, 1)
FROM = datetime.date.fromisoformat(os.environ['NPPB_FROM']) if os.environ.get('NPPB_FROM') else FYS
ONLY = [bare(x) for x in re.split(r'[,\s]+', os.environ.get('NPPB_NO') or '') if x.strip()]
MAXP = int(os.environ.get('NPPB_MAX') or 0)
PAR = int(os.environ.get('NPPB_PAR') or 4)
BDIR = os.path.join(N.WORK, 'board'); os.makedirs(BDIR, exist_ok=True)
SURG_NPP = ('Hùng Vĩ', 'iCare'); DENT_NPP = ('Meci', 'S.P.I', 'Nam Dũng', 'Việt Thái')
STG = [('kq', 'Đã có kết quả lựa chọn nhà thầu'), ('mo', 'Đã mở thầu, chờ kết quả'), ('ky', 'Đã có hồ sơ mời thầu'), ('kh', 'Mới có kế hoạch / chưa tải được hồ sơ')]
def usd(v): return '$' + f"{v / RATE:,.0f}".replace(',', '.')
def d2(d): return d.strftime('%d/%m/%Y') if d else ''

# ───────────── ảnh: khoanh yêu cầu kỹ thuật trong dòng HSMT
REQ = [r'^\d{1,2}\s?[-/]\s?0$', r'^\d+(?:[.,]\d+)?(mm|cm|um|micron|g|do)$', r'^(mm|cm|micron|um)$', r'^\d+(?:[.,]\d+)?$',
       r'^(nylon|polypropylene|polyamide|polyamid|polyglactin|polyglycolic|polyglicolic|pga|vicryl|silk|to|polyester|prolene|monofilament|multifilament|da|soi)$',
       r'^(spatula|tam|giac|tron|cat|nhon|cong|goc|vat|an|toan|tiet|trung|thep|khong|gi|carbon|titanium|kim|cuong|silicon|silicone|1/2|3/8|5/8|1/4)$',
       r'^(iso|13485|9001|ce|fda|cfs|g7|eu|nhat|my|duc|phap|xuat|xu|tieu|chuan|astm|usp)$', r'^(≥|≤|>|<|±)$']
UNITS = r'^(soi|cai|chiec|hop|vi|bo|cay|tep|goi|tuyp|mui|lo|chai|ong|tui)$'
def crop_marked(pdf, P, p, y0, y1, out, box=True):
    """thay N.crop_band trong lúc dựng bảng: khung xám mảnh quanh dòng + khoanh ĐỎ từng yêu cầu kỹ thuật + khung CAM số lượng"""
    from PIL import ImageDraw
    K = 150 / 72
    im = N.render(pdf, p, os.path.join(os.path.dirname(out), '_h%d_%s' % (p, os.path.basename(pdf)[:8])))
    ws = P[p - 1] if P and len(P) >= p else []
    x0 = max(0, min(w[0] for w in ws) - 8) if ws else 30
    x1 = min(im.width / K, max(w[2] for w in ws) + 8) if ws else 565
    oy = max(0, y0 - 2)
    c = im.crop((int(x0 * K), int(oy * K), int(x1 * K), int(min(im.height / K, y1 + 2) * K))).copy(); d = ImageDraw.Draw(c)
    band = sorted([w for w in ws if y0 - 1 <= w[1] < y1], key=lambda w: (round(w[1]), w[0]))
    for i, w in enumerate(band):
        t = nk(w[4]).replace(' ', ''); nx = nk(band[i + 1][4]) if i + 1 < len(band) else ''
        bx = [(w[0] - x0) * K - 4, (w[1] - oy) * K - 3, (w[2] - x0) * K + 4, (w[3] - oy) * K + 3]
        if re.match(UNITS, t) and re.match(r'^\d[\d.,]*$', nx) and not (t == 'lo' and w[4].lower() != 'lọ'):        # đơn vị + số lượng ⇒ khung cam bao cả 2 chữ
            w2 = band[i + 1]; xa, xb = sorted([bx[0], (w2[2] - x0) * K + 4]); ya, yb = sorted([bx[1], max(bx[3], (w2[3] - oy) * K + 3)])
            d.rectangle([xa, ya, max(xb, xa + 2), max(yb, ya + 2)], outline=(230, 120, 0), width=4); continue
        if not t: continue
        num_only = re.match(r'^\d+(?:[.,]\d+)?$', t)
        if num_only and not re.match(r'^(mm|cm|do|g|micron|um|0)$', nx.replace(' ', '')): continue   # số trơn (STT, tiền) ⇒ bỏ
        if any(re.match(rx, t) for rx in REQ) and bx[2] > bx[0] and bx[3] > bx[1]: d.ellipse(bx, outline=(214, 40, 40), width=3)
    if box: d.rectangle([1, 1, c.width - 2, c.height - 2], outline=(150, 160, 170), width=2)
    if c.width > 1300: c = c.resize((1300, int(c.height * 1300 / c.width)))
    c.save(out, quality=80); return out

def crop_line(pdf, test, out, before=50, after=40, mark=None):
    """trang có dòng chữ thoả `test` (điểm cao nhất) ⇒ cắt vùng quanh dòng đó, khung đỏ = dòng khớp `mark` (mặc định chính dòng đó)"""
    from PIL import ImageDraw
    P = N.words(pdf); best = None
    for pi, ws in enumerate(P, 1):
        L = {}
        for w in ws: L.setdefault(round(w[1] / 3), []).append(w)
        for k, lw in L.items():
            sc = test(' '.join(x[4] for x in sorted(lw, key=lambda x: x[0])))
            if sc and (not best or sc > best[0]): best = (sc, pi, lw, L)
    if not best: return None
    _, pi, lw, L = best; K = 150 / 72
    ya = min(w[1] for w in lw); yb = max(w[3] for w in lw)
    im = N.render(pdf, pi, os.path.join(os.path.dirname(out), '_l%d_%s' % (pi, os.path.basename(pdf)[:8])))
    ws = P[pi - 1]; x0 = max(0, min(w[0] for w in ws) - 8); x1 = min(im.width / K, max(w[2] for w in ws) + 8)
    top = max(0, ya - before); bot = min(im.height / K, yb + after)
    c = im.crop((int(x0 * K), int(top * K), int(x1 * K), int(bot * K))).copy(); d = ImageDraw.Draw(c)
    hl = [v for v in L.values() if (mark or test)(' '.join(x[4] for x in sorted(v, key=lambda x: x[0]))) and top <= min(w[1] for w in v) < bot] or [lw]
    for v in hl:
        d.rectangle([(min(w[0] for w in v) - x0) * K - 5, (min(w[1] for w in v) - top) * K - 4, (max(w[2] for w in v) - x0) * K + 5, (max(w[3] for w in v) - top) * K + 4], outline=(214, 40, 40), width=4)
    if c.width > 1300: c = c.resize((1300, int(c.height * 1300 / c.width)))
    c.save(out, quality=80); return out

_SF = N.spec_find
def spec_find_ext(P, lot_name, pdf=None, d=None, code=None):
    """như N.spec_find; dòng tìm được quá ngắn (chỉ dòng tiêu đề "Phần lô 14: …") ⇒ nối thêm các dòng ngay bên dưới tới phần kế tiếp (≤ 260 pt)"""
    r = _SF(P, lot_name, pdf, d, code)
    if not r or len(nk(r[3])) >= 90: return r
    p, y0, y1, txt = r
    allw = P[p - 1]; xs = min(w[0] for w in allw) if allw else 0
    add, ny = [], y1
    for w in sorted([w for w in allw if w[1] >= y1 - 0.5], key=lambda w: (round(w[1]), w[0])):
        if w[1] > y1 + 260: break
        if add and (re.match(r'^PP\d{8,12}$', w[4]) or (w[0] < xs + 25 and re.match(r'^\d{1,3}$', w[4]) and w[1] > ny + 2)): break
        add.append(w); ny = max(ny, w[3])
    return (p, y0, ny + 2, txt + ' ' + ' '.join(w[4] for w in add)) if add else r

def small(p):
    """ảnh trong PDF: rộng ≤ 1000 px, JPEG ~72 ⇒ file PDF gọn để gửi email"""
    if not p or not os.path.exists(p): return None
    from PIL import Image
    q = os.path.join(BDIR, os.path.basename(os.path.dirname(p)) + '_' + os.path.basename(p))
    try:
        im = Image.open(p).convert('RGB')
        if im.width > 1000: im = im.resize((1000, int(im.height * 1000 / im.width)))
        im.save(q, quality=72); return q
    except Exception: return p

# ───────────── danh sách gói NPP / đại lý MMH dự
def month_map(rows):
    M = {}
    for r in rows:
        no = bare(r.get('tbmt'))
        k = r['_npp'] + '|' + (no if re.match(r'^[A-Z]{2}\d{6,}', no) else nk(r.get('hospital')) + '|' + nk(r.get('tender')) + '|' + str(r.get('approve') or r.get('month') or ''))
        m = int(r.get('month') or 0)
        if m and m > M.get(k, 0): M[k] = m
    return M
def tender_date(p, M):
    d = p['approve'] or p['signed']
    if d: return d
    m = M.get(p['k'])
    return datetime.date(m // 100, m % 100, 1) if m else (p['bidOpen'] or None)

def collect(line):
    P = {}
    def pk(no, **kw):
        x = P.setdefault(no, {'no': no, 'npp': '', 'npps': set(), 'hospital': '', 'city': '', 'tender': '', 'items': [], 'rows': [], 'nrows': [],
                              'res': set(), 'date': None, 'link': '', 'spec': set(), 'dur': None})
        for k, v in kw.items():
            if v and not x.get(k): x[k] = v
        return x
    if line in ('surg', 'all'):
        rows = W.load_rows(); WP = W.pkgs_of(rows); M = month_map(rows)
        for p in WP.values():
            d = tender_date(p, M)          # ngày của GÓI (phê duyệt / ký / tháng tham dự) — KHÔNG dùng ngày hiệu lực / hết hạn hợp đồng
            if not d or d < FROM: continue
            no = p['no'] if re.match(r'^IB\d{8,12}$', p['no']) else p['k']
            x = pk(no, hospital=p['hospital'], city=p['city'], tender=p['tender'], link=p['link'], dur=p['dur'])
            x['npps'].add(p['npp']); x['npp'] = x['npp'] or p['npp']; x['spec'].add('Nhãn / Ngoại khoa')
            x['date'] = max(filter(None, [x['date'], d]))
            for r in p['rows']:
                x['rows'].append(dict(r, npp=p['npp']))
                x['items'].append({'code': r['code'], 'qty': r['qty'], 'price': r['price'], 'unit': r['unit']})
                x['res'].add('W' if r['res'] == 'Win' else 'F' if r['res'] in ('Fail', 'Cancel') else 'P')
    r = N.post({'action': 'botNpp', 'op': 'board', 'n': 1}, tries=3)
    if r.get('ok') and r.get('N'):
        ci = {c: i for i, c in enumerate(r['cols'])}
        for row in r['N']:
            g = lambda k: row[ci[k]] if ci.get(k) is not None and ci[k] < len(row) else ''
            no = bare(g('b')); sp = str(g('spec') or '')
            if not re.match(r'^IB\d{8,12}$', no): continue
            dent = 'nha khoa' in nk(sp)
            if (line == 'surg' and dent) or (line == 'dent' and not dent): continue
            d = N.dparse(g('close')) or N.dparse(g('appr'))
            if d and d < FROM: continue
            x = pk(no, hospital=g('inv'), city=g('prov'))
            npp = str(g('npp') or ''); x['npps'].add(npp); x['npp'] = x['npp'] or npp; x['spec'].add(sp or 'Khác')
            if d: x['date'] = max(filter(None, [x['date'], d]))
            x['nrows'].append({k: g(k) for k in ci}); x['res'].add(str(g('res') or 'P'))
    else: log('Không đọc được Thông tin thầu MANI (botNpp op=board):', r.get('error') or r.get('nErr') or 'trống')
    if ONLY: P = {k: v for k, v in P.items() if k in ONLY}
    log(f'Gói NPP / đại lý MMH dự từ {d2(FROM)} ({line}): {len(P)}')
    return P

def load_all_hits():
    A, off = {}, 0
    while True:
        r = N.post({'action': 'botTT57', 'op': 'hits', 'off': off, 'n': 3000})
        if not r.get('ok'): log('Lỗi đọc danh sách gói đã tải:', r.get('error')); break
        for h in r['hits']: A.setdefault(bare(h['no']), []).append(h)
        if not r.get('next'): break
        off = r['next']
    return A

# ───────────── kết luận / đánh giá
WHY = [('kỹ thuật', r'ky thuat|thong so|tieu chuan|cau hinh|xuat xu|dac tinh|tinh nang|chat lieu|kich thuoc|catalog'),
       ('năng lực, kinh nghiệm', r'nang luc|kinh nghiem|hop dong tuong tu|doanh thu|tai chinh'),
       ('hồ sơ, bảo đảm dự thầu', r'bao dam|bao lanh|hieu luc|ho so|chu ky|uy quyen|thoa thuan lien danh'),
       ('giá', r'\bgia\b|xep hang|gia du thau|gia danh gia|gia thap')]
def why_cat(s):
    t = nk(s)
    for lab, rx in WHY:
        if re.search(rx, t): return lab
    return ''
def short(n): return N.short_bidder(n)

def conclude(lot, ents, level='', npre=N.NPP_ANY):
    """1 phần đã có kết quả ⇒ (đúng/sai, câu kết luận)"""
    me = [e for e in ents if re.search(npre, nk(e[0]))]
    win = [e for e in ents if e[3]]
    pr = sorted([e for e in ents if e[1]], key=lambda e: e[1])
    n = len(ents)
    who = N.npp_of(me[0][0]) if me else ''
    if not me: return None, 'NPP / đại lý MMH không dự phần này' + (f' · trúng: {short(win[0][0])}' if win else '')
    m = me[0]
    if m[3]:
        if n == 1: return True, f'{who} là nhà thầu duy nhất, đạt kỹ thuật ⇒ TRÚNG'
        if pr and pr[0] is m: return True, f'{who} đạt kỹ thuật và giá thấp nhất ({n} nhà thầu) ⇒ TRÚNG'
        lower = [e for e in pr if e[1] < m[1]]
        rs = '; '.join(sorted({why_cat(e[2]) or 'không đáp ứng' for e in lower}))
        return True, f'{len(lower)} nhà thầu giá thấp hơn bị loại ({rs}) ⇒ {who} đạt kỹ thuật, TRÚNG dù giá xếp hạng {pr.index(m) + 1 if m in pr else "?"}/{n}'
    w = win[0] if win else None
    cat = why_cat(m[2])
    gap = (f"{(1 - w[1] / m[1]) * 100:.1f}%".replace('.', ',')) if w and w[1] and m[1] else ''
    if cat == 'kỹ thuật': return False, f'{who} không đạt kỹ thuật ({m[2][:140]}) ⇒ trượt' + (f'; trúng: {short(w[0])}' if w else '')
    if cat and cat != 'giá': return False, f'{who} bị loại về {cat} ({m[2][:140]}) ⇒ trượt' + (f'; trúng: {short(w[0])}' if w else '')
    if w and w[1] and m[1] and w[1] < m[1]:
        opn = 'Thông số kỹ thuật mở (mô tả chung), ' if level.startswith('Chung') else 'Thông số kỹ thuật có vài chỉ tiêu cụ thể, nhiều hãng đáp ứng, ' if level.startswith('Trung bình') else ''
        return False, f'{opn}{n} nhà thầu tham dự, {short(w[0])} giá thấp hơn {who} {gap} ⇒ {who} trượt về giá'
    return False, f'{who} không trúng' + (f' — {m[2][:140]}' if m[2] else '') + (f'; trúng: {short(w[0])}' if w else '')

def chance_bb(l):
    b = l['bids']; k = l['mine']; n = len(b)
    rk = 'mã NPP chào lệch HSMT' if any(v for v in (l.get('npp_chk') or {}).values()) else ''
    if n == 1: s, ok = 'Nhà thầu duy nhất ⇒ trúng nếu đạt kỹ thuật', True
    elif k == 0: s, ok = f'Giá thấp nhất trong {n} nhà thầu, rẻ hơn hạng 2 {pct(b[1]["price"], b[0]["price"]).lstrip("+")} ⇒ cơ hội CAO nếu đạt kỹ thuật', True
    elif k == 1: s, ok = f'Xếp hạng 2/{n}, cao hơn hạng 1 {pct(b[1]["price"], b[0]["price"])} ⇒ chỉ trúng nếu hạng 1 trượt kỹ thuật', None
    else: s, ok = f'Xếp hạng {k + 1}/{n}, cao hơn hạng 1 {pct(b[k]["price"], b[0]["price"])} ⇒ cơ hội THẤP', False
    return ok, s + (f' · rủi ro: {rk}' if rk else '')

def chance_ky(R):
    ls = R.get('lots') or []
    if not ls: return None, 'Chưa đọc được dòng hàng MMH trong HSMT ⇒ chưa đánh giá được'
    okc = [l for l in ls if l.get('codes')]; gen = [l for l in ls if str(l.get('level', '')).startswith('Chung')]
    bun = [l for l in ls if (l.get('nItems') or 0) >= 2]
    s = []
    if okc: s.append(f'{len(okc)}/{len(ls)} mặt hàng có mã MANI đáp ứng thông số')
    else: s.append('chưa thấy mã MANI khớp đủ thông số')
    if gen: s.append('thông số mở (mô tả chung) ⇒ nhiều hãng dự, cạnh tranh chủ yếu về giá')
    elif okc: s.append('thông số chi tiết, MANI đáp ứng ⇒ lợi thế kỹ thuật')
    if bun: s.append(f'{len(bun)} phần gồm nhiều mặt hàng (bundle) ⇒ NPP phải chào đủ cả phần')
    ok = True if okc and not gen else None if okc else False
    return ok, '; '.join(s)

# ───────────── dữ liệu 1 gói
def files_of(hs): return [f for h in hs for f in h.get('files', []) if f.get('id')]
def info_of(hs):
    I = {}
    for h in hs: I.update({k: v for k, v in h.items() if v and k in ('url', 'prov', 'price', 'close', 'open', 'form', 'inv', 'name', 'winner', 'win')})
    return I

def ky_only(x, hs, docs):
    """chưa có biên bản: HSMT đã tải ⇒ dòng hàng MMH (Claude xác nhận) ⇒ ảnh khoanh yêu cầu + thông số + mã MANI"""
    d = os.path.join(N.WORK, x['no']); os.makedirs(d, exist_ok=True)
    out = {'lots': [], 'ev': []}
    byf = {}
    for dc in docs or []: byf.setdefault(dc['file'], []).append(dc)
    for fid, L in list(byf.items())[:3]:
        p = N.blob({'id': fid, 'name': L[0].get('name') or fid}, d)
        if not p or not p.lower().endswith('.pdf'): continue
        KP = N.words(p)
        for dc in L[:6]:
            sp = N.spec_find(KP, dc['line'][:300], p, d) if KP else None
            txt = sp[3] if sp else dc['line']
            lt = N.lot_type(dc.get('item') or dc['line'])
            MM = N.mani_match(lt, dc.get('item') or dc['line'][:120], txt)
            q = re.findall(r'\b(Sợi|Cái|Chiếc|Hộp|Vỉ|Bộ|Cây|Tép|Gói|Tuýp)\s+(\d[\d.,]*)\b', txt)
            l = {'name': dc.get('item') or dc['line'][:90], 'grp': dc.get('grp') or '', 'spec_c': N.spec_clean(txt)[:600], 'level': N.spec_level(txt),
                 'qty': num(q[-1][1]) if q else 0, 'unit': q[-1][0].lower() if q else '', 'codes': MM['codes'], 'why': MM['why'], 'nItems': N.n_items(txt),
                 'oo': N.oq_of(txt)[0], 'qq': N.oq_of(txt)[1], 'doc': L[0].get('kind') or L[0].get('name') or ''}
            l['plan_u'], l['plan_t'] = N.plan_of(txt, l['qty'])
            out['lots'].append(l)
            if sp:
                o = crop_marked(p, KP, sp[0], sp[1], sp[2], os.path.join(d, 'kyo_%d.jpg' % len(out['ev'])))
                out['ev'].append((o, l['name']))
    return out

def kh_img(x, A, F):
    """bước 1 (tuỳ chọn): Kế hoạch LCNT đã tải ⇒ dòng của gói trong bảng danh sách gói thầu"""
    pl = bare(F.get('Mã KHLCNT') or '')
    if not pl: return None, pl
    hs = A.get(pl) or []
    f = N.pick(files_of(hs), r'kế hoạch lựa chọn nhà thầu|khlcnt|kế hoạch', ext=r'\.pdf$')
    if not f: return None, pl
    d = os.path.join(N.WORK, x['no']); p = N.blob(f, d)
    if not p: return None, pl
    toks = [t for t in nk(F.get('Tên gói thầu') or x['tender']).split() if len(t) > 2][:10]
    if not toks: return None, pl
    test = lambda s: (lambda T: sum(1 for t in toks if t in T) / len(toks) if sum(1 for t in toks if t in T) / len(toks) >= 0.5 else 0)(set(nk(s).split()))
    return crop_line(p, test, os.path.join(d, 'kh.jpg'), 30, 60), pl

def kq_img(x, files, ents):
    f = N.pick(files, r'kết quả lựa chọn nhà thầu|kqlcnt|quyết định phê duyệt', ext=r'\.pdf$')
    if not f: return None
    d = os.path.join(N.WORK, x['no']); p = N.blob(f, d)
    if not p or not p.lower().endswith('.pdf'): return None
    names = [nk(e[0])[:28] for e in ents if e[3]] + [N.NPP_ANY]
    test = lambda s: 1 if any(re.search(n if n == N.NPP_ANY else re.escape(n), nk(s)) for n in names if n) else 0
    try: return crop_line(p, test, os.path.join(d, 'kq.jpg'), 60, 90)
    except Exception as e: log('  cắt ảnh kết quả lỗi:', e); return None

def queue_missing(x, files, agent=()):
    """09/12/2026: gói NPP đã có kết quả trước đây chỉ được tải phần kết quả (TBMT · HSMT · biên bản chưa bao giờ được đặt tải)
    ⇒ đặt tải ưu tiên (botNpp op=queue: lên ĐẦU hàng đợi bot; HSMT "cần Agent" ⇒ máy có VNeGP Agent tải trước), máy chủ giữ 24 giờ / gói"""
    if not x['no'].startswith('IB'): return ''
    ks = {kind_of(f) for f in files}
    need = []
    if 'tb' not in ks: need.append('tbmt')
    if not {'bb', 'nt'} <= ks: need.append('mo')
    if 'ky' not in ks and not any(re.search(r'chương v|yêu cầu', a.get('name') or '', re.I) for a in agent): need.append('hsmt')
    if x['res'] and 'P' not in x['res'] and not ks & {'ds', 'kq'}: need += ['kq', 'nt', 'hh']
    if not need: return ''
    try:
        for k in range(4):                                  # máy chủ bận (bot đang giữ khoá) ⇒ thử lại sau 20 / 40 / 60 giây
            r = N.post({'action': 'botNpp', 'op': 'queue', 'no': x['no'], 'want': ','.join(need), 'hold': 24, 'by': 'Đánh giá gói thầu'}, tries=2, timeout=120)
            if r.get('error') != 'busy': break
            import time; time.sleep(20 * (k + 1))
        log(f"  {x['no']}: đặt tải {','.join(need)} ⇒ {r.get('why') or r.get('error') or ''}")
        return ', '.join(need) if r.get('queued') else ''
    except Exception as e: log(f"  {x['no']}: đặt tải lỗi {e}"); return ''

def one(x, A, DOCS):
    no = x['no']; hs = A.get(no, []) if no.startswith('IB') else []
    files = files_of(hs); I = info_of(hs)
    S = {'x': x, 'I': I, 'files': files, 'R': None, 'ky': None, 'kq': None, 'kh': None, 'pl': '', 'note': [], 'F': {}}
    agent = [a for h in hs for a in h.get('agent', []) if not a.get('done')]
    S['agent'] = agent
    if not no.startswith('IB'): S['note'].append('File NPP không ghi số TBMT ⇒ không tra được hồ sơ muasamcong'); return S
    if not hs: S['note'].append('Chưa có gói trong danh sách tải hồ sơ của hệ thống')
    pk = {'no': no, 'npp': x['npp'] if x['npp'] in N.NPPRE else '', 'hospital': x['hospital'], 'city': x['city'], 'tender': x['tender'], 'items': x['items'],
          'pending': True, 'dur': x.get('dur'), 'follow': True, 'nppName': x.get('npp') or ''}
    try:
        R, why = N.build_mo(pk, hs, docs=DOCS.get(no, []))
        if R: S['R'] = R; S['F'] = R['F']
        elif why: S['note'].append(why[0].upper() + why[1:])
    except Exception as e: log(f'  {no}: đọc biên bản lỗi {e}'); S['note'].append('Đọc biên bản mở thầu lỗi')
    if not S['R']:
        f_tb = N.pick(files, r'thông báo mời thầu', ext=r'\.pdf$')
        if f_tb:
            p = N.blob(f_tb, os.path.join(N.WORK, no))
            if p:
                T = N.pdftext(p)
                S['F'] = {k: N.field(T, k, N.TBL) for k in ('Tên gói thầu', 'Mã KHLCNT', 'Giá gói thầu', 'Thời điểm đóng thầu', 'Thời gian thực hiện gói thầu', 'Hình thức lựa chọn nhà thầu', 'Số lượng phần (lô)')}
        if DOCS.get(no):
            try: S['ky'] = ky_only(x, hs, DOCS[no])
            except Exception as e: log(f'  {no}: đọc HSMT lỗi {e}')
    try:
        k = N.post({'action': 'botNpp', 'op': 'kq', 'no': no}, tries=2)
        if k.get('ok') and k.get('hasKq') and k.get('lots'): S['kq'] = k
    except Exception as e: log(f'  {no}: kết quả lỗi {e}')
    if os.environ.get('NPPB_QUEUE', '1') == '1':
        q = queue_missing(x, files, S['agent'])
        if q: S['note'].append('Đã đặt tải phần hồ sơ còn thiếu: ' + q)
    if S['kq']:
        ents = [e for v in S['kq']['lots'].values() for e in v]
        S['kqimg'] = kq_img(x, files, ents)
    try: S['kh'], S['pl'] = kh_img(x, A, S['F'])
    except Exception as e: log(f'  {no}: kế hoạch lỗi {e}')
    return S

def stage_of(S):
    x = S['x']
    if S['kq'] and any(re.search(N.NPP_ANY, nk(e[0])) for v in S['kq']['lots'].values() for e in v): return 'kq'
    if x['res'] and 'P' not in x['res']: return 'kq'
    if S['R']: return 'mo'
    if S['ky'] and S['ky']['lots']: return 'ky'
    if N.pick(S['files'], r'yêu cầu về kỹ thuật|chương v\b|chuong v|hồ sơ mời thầu'): return 'ky'
    return 'kh'

# ───────────── trình bày
CSS = """body{font-family:Aptos,Calibri,Arial,sans-serif;font-size:12.5px;color:#1F2A33;line-height:1.42;margin:0}
h1{font-size:17pt;color:#2C4A5E;margin:0 0 4px}h2{font-size:13pt;color:#2C4A5E;margin:14px 0 6px;border-bottom:2px solid #BCD4E6;padding-bottom:3px}
.m{color:#6B7785;font-size:11.5px}.ok{color:#1E6B3A;font-weight:bold}.no{color:#A8433F;font-weight:bold}.wn{color:#B54708;font-weight:bold}
table.ix{border-collapse:collapse;width:100%;margin:4px 0 10px}table.ix td,table.ix th{border:1px solid #BFBFBF;padding:4px 6px;vertical-align:top;text-align:left}
table.ix th{background:#E7E6E6;font-size:11px;text-transform:uppercase}
.pk{break-before:page;padding-top:2px}.ph{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;border-bottom:2px solid #2C4A5E;padding-bottom:5px;margin-bottom:6px}
.pt{font-size:14.5px;font-weight:bold;color:#2C4A5E}.pm{font-size:12px;color:#44515C}.tag{display:inline-block;border:1px solid #2C4A5E;color:#2C4A5E;border-radius:3px;padding:1px 7px;font-size:11px;font-weight:bold;white-space:nowrap}
.tag.f{border-color:#5A84A6;color:#5A84A6;background:#F4F8FB;margin-bottom:3px}.tag.k{background:#2C4A5E;color:#fff}.tag.w{border-color:#1E6B3A;color:#1E6B3A}.tag.l{border-color:#A8433F;color:#A8433F}
table.st{border-collapse:collapse;width:100%;table-layout:fixed}table.st>tbody>tr>td{border:1px solid #BCD4E6;padding:6px 8px;vertical-align:top}
table.st tr{break-inside:avoid}td.sl{width:120px;background:#F4F8FB;font-weight:bold;color:#2C4A5E}td.sl .m{font-weight:normal}
td.si{width:56%}td.si img{display:block;max-width:100%;max-height:330px;border:1px solid #D5DDE5;margin:0 0 4px}td.si .cap{font-size:10.5px;color:#6B7785;margin:0 0 6px}
table.kq{border-collapse:collapse;width:100%;margin:0 0 8px;font-size:11px}table.kq td,table.kq th{border:1px solid #D5DDE5;padding:2px 5px;vertical-align:top;text-align:left}
table.kq th{background:#EEF3F8;color:#2C4A5E}table.kq tr.me td{background:#FFF4D6;border-top:2px solid #D62828;border-bottom:2px solid #D62828}
td.sx p{margin:0 0 4px}td.sx ul{margin:2px 0 4px;padding-left:16px}td.na{color:#8A949E;font-style:italic}
.ev{margin:6px 0 0;border:1px solid #BCD4E6;border-left:4px solid #2C4A5E;padding:6px 10px;background:#F7FAFD}.ev b{color:#2C4A5E}
.lg{font-size:11px;color:#44515C;margin:2px 0 8px}.lg i{display:inline-block;width:18px;height:10px;margin:0 3px -1px 8px;border-radius:50%;border:2px solid #D62828}.lg i.o{border-radius:0;border-color:#E67800}.lg i.r{border-radius:0;border-color:#D62828}"""

# hình thức lựa chọn nhà thầu ⇒ nhãn + tên các bước (người dùng 09/12/2026: có gói chào giá trực tuyến, chỉ định thầu… — bố cục theo hình thức)
FORMS = [
    ('cgtt', r'chao gia truc tuyen', 'Chào giá trực tuyến', 'Bản yêu cầu báo giá', 'Bảng chào giá (xếp hạng giá)', 'Kết quả chào giá',
     'Chào giá trực tuyến: nhà thầu chào giá thấp nhất mà đáp ứng yêu cầu ⇒ trúng; ít đánh giá kỹ thuật chi tiết, cạnh tranh chủ yếu về giá.'),
    ('cdt', r'chi dinh thau', 'Chỉ định thầu', 'Yêu cầu / dự thảo hợp đồng', 'Nhà thầu được chỉ định', 'Kết quả chỉ định thầu',
     'Chỉ định thầu: chủ đầu tư chọn thẳng 1 nhà thầu, không có biên bản mở thầu và không so giá công khai.'),
    ('mstt', r'mua sam truc tiep', 'Mua sắm trực tiếp', 'Yêu cầu mua sắm trực tiếp', 'Nhà thầu được mời (theo hợp đồng trước)', 'Kết quả mua sắm trực tiếp',
     'Mua sắm trực tiếp: mời lại nhà thầu đã trúng gói tương tự trước đó, giá không cao hơn hợp đồng cũ.'),
    ('chct', r'chao hang canh tranh', 'Chào hàng cạnh tranh', 'Hồ sơ yêu cầu (E-HSMT)', 'Biên bản mở thầu', 'Kết quả LCNT',
     'Chào hàng cạnh tranh: gói nhỏ, xét giá thấp nhất trong các hồ sơ đạt yêu cầu.'),
    ('dthc', r'dau thau han che', 'Đấu thầu hạn chế', 'Hồ sơ mời thầu', 'Biên bản mở thầu', 'Kết quả LCNT', ''),
    ('dtrr', r'dau thau rong rai', 'Đấu thầu rộng rãi', 'Hồ sơ mời thầu', 'Biên bản mở thầu', 'Kết quả LCNT', ''),
]
def form_of(S):
    t = nk(' '.join(str(v or '') for v in [(S.get('F') or {}).get('Hình thức lựa chọn nhà thầu'), (S.get('I') or {}).get('form'),
                                            ((S.get('R') or {}).get('F') or {}).get('Hình thức lựa chọn nhà thầu')]))
    for k, rx, lab, l2, l3, l4, note in FORMS:
        if re.search(rx, t):
            return {'k': k, 'lab': lab + (' rút gọn' if 'rut gon' in t else '') + (' (qua mạng)' if 'qua mang' in t and k in ('dtrr', 'chct') else ''),
                    'l2': l2, 'l3': l3, 'l4': l4, 'note': note}
    return {'k': '', 'lab': 'Chưa rõ hình thức', 'l2': 'Hồ sơ mời thầu', 'l3': 'Biên bản mở thầu', 'l4': 'Kết quả LCNT', 'note': ''}

def img(p, cap=''):
    q = small(p)
    return (f'<img src="file://{H(q)}">' + (f'<p class="cap">{H(cap)}</p>' if cap else '')) if q else ''
def tag(S):
    st = S['stage']
    if st == 'kq':
        w = S.get('win')
        return f'<span class="tag {"w" if w else "l" if w is False else ""}">{"TRÚNG" if w else "KHÔNG TRÚNG" if w is False else "CÓ KẾT QUẢ"}</span>'
    return f'<span class="tag">{dict(STG)[st].upper()}</span>'
def ftag(S): return f'<span class="tag f">{H(S["form"]["lab"])}</span>'

def row(lab, sub, ims, txt):
    if not ims and not txt:
        return f'<tr><td class="sl">{lab}<br><span class="m">{sub}</span></td><td class="si na" colspan="2">Cập nhật sau</td></tr>'
    return f'<tr><td class="sl">{lab}<br><span class="m">{sub}</span></td><td class="si">{ims or "<span class=m>Chưa có ảnh từ hồ sơ (cập nhật sau)</span>"}</td><td class="sx">{txt}</td></tr>'

def block(S):
    x, R, F, I = S['x'], S['R'], S['F'], S['I']; fm = S['form']
    name = (R and R['name']) or F.get('Tên gói thầu') or x['tender'] or I.get('name') or ''
    inv = (R and R['inv']) or x['hospital'] or I.get('inv') or ''
    price = (R and R['price']) or num(F.get('Giá gói thầu')) or num(I.get('price'))
    npps = ', '.join(sorted(n for n in x['npps'] if n)) or '—'
    close = (R and R['opened']) or N.dparse(F.get('Thời điểm đóng thầu') or I.get('close'))
    head = (f'<div class="ph"><div><div class="pt">{H(inv)}{" · " + H(x["city"]) if x["city"] else ""}</div><div class="pm">{H(name[:220])}</div>'
            f'<div class="m">TBMT {H(x["no"]) if x["no"].startswith("IB") else "—"} · NPP / đại lý MMH: <b>{H(npps)}</b>'
            + (f' · giá gói {N.ty(price)}' if price else '') + (f' · đóng thầu {d2(close)}' if close else '')
            + (f' · <a href="{H(I["url"])}">trang gói muasamcong</a>' if I.get('url') else '') + '</div>'
            + (f'<div class="m" style="color:#44515C">{H(fm["note"])}</div>' if fm['note'] else '') + '</div><div style="text-align:right">' + ftag(S) + ' \x00TAG\x00</div></div>')
    rows = []
    # 1 Kế hoạch LCNT (có thì hiện)
    if S['kh'] or S['pl']:
        rows.append(row('1. Kế hoạch LCNT', H(S['pl']), img(S['kh'], 'Kế hoạch LCNT · dòng của gói (khung đỏ)') if S['kh'] else '',
                        f'<p>Mã KHLCNT <b>{H(S["pl"])}</b></p>' + ('' if S['kh'] else '<p class="m">Chưa tải file kế hoạch.</p>')))
    # 2 HSMT
    ims, tx = [], []
    if R:
        mine = [l for l in R['rel'] if l['mine'] >= 0] or R['rel'][:3]
        evk = {e[0]: e for e in R['ev']}
        for l in mine[:5]:
            e = evk.get('ky%s' % l['code'])
            if e: ims.append(img(e[1], f'{l["code"]} · {l["name"][:80]}'))
            tx.append(ky_txt(l, R))
        if not R['kytxt']: tx.append('<p class="m">Chưa có HSMT (Chương V) đọc được chữ' + (' — file cần máy có VNeGP Agent tải' if S['agent'] else '') + '.</p>')
    elif S['ky'] and S['ky']['lots']:
        for o, cap in S['ky']['ev'][:5]: ims.append(img(o, cap[:90]))
        for l in S['ky']['lots'][:5]: tx.append(ky_txt(l, None))
    else:
        f_ky = N.pick(S['files'], r'yêu cầu về kỹ thuật|chương v\b|chuong v|hồ sơ mời thầu')
        ag = [a for a in S['agent'] if re.search(r'chương v|yêu cầu|kỹ thuật|hồ sơ mời', (a.get('name') or '') + (a.get('tab') or ''), re.I)]
        if f_ky: tx.append('<p class="m">Đã tải HSMT nhưng chưa đọc được dòng hàng MMH (chờ đọc chữ / Claude xác minh).</p>')
        elif ag: tx.append('<p class="m">HSMT là file cần máy có VNeGP Agent tải — chưa tải.</p>')
    sub2 = (f'đăng {H(F.get("Ngày đăng tải") or "")}' if F.get('Ngày đăng tải') else '')
    rows.append(row('2. ' + fm['l2'], sub2, ''.join(ims), ''.join(tx)) if (ims or tx) else row('2. ' + fm['l2'], '', '', ''))
    # 3 Biên bản mở thầu
    kqlots = {}
    if S['kq']:
        for lot, ents in S['kq']['lots'].items():
            if not lot.startswith('n:') and any(re.search(N.NPP_ANY, nk(e[0])) for e in ents): kqlots[lot] = ents
    if R:
        mine = [l for l in R['rel'] if l['mine'] >= 0]
        evb = {e[0]: e for e in R['ev']}
        ims = ''.join(img(evb['bb%s' % l['code']][1], f'{l["code"]} · khung đỏ = {l.get("who") or "NPP"}') for l in mine[:5] if 'bb%s' % l['code'] in evb)
        tx = []
        nb = max((len(l['bids']) for l in R['lots']), default=0)
        tx.append(f'<p>{nb} nhà thầu tham dự · {len(mine)} phần có NPP / đại lý MMH</p>' if mine else f'<p><b>Biên bản không ghi tên NPP / đại lý MMH</b> ({nb} nhà thầu).</p>')
        for j in (R.get('jv') or [])[:4]:   # 10/12/2026: NPP dự trong liên danh — xác định được thì ghi liên danh + cách xác định, không thì "Chưa xác định được"
            tx.append(f'<p class="{"m" if j["k"] >= 0 else "wn"}">{H(N.jv_text(j, R["nppl"]))}</p>')
        for l in mine[:5]:
            b = l['bids']; k = l['mine']
            top = '<br>'.join(('<b>' if i == k else '') + f'{i + 1}. {H(short(b[i]["name"]))} — {vnd(b[i]["price"])} đ' + ('</b>' if i == k else '') for i in sorted(set(list(range(min(3, len(b)))) + [k])))
            ok, s = chance_bb(l)
            tx.append(f'<p><b>{H(l["code"] or "Cả gói")}</b> · {H(l["name"][:70])}<br>{top}<br><span class="{"ok" if ok else "wn" if ok is None else "no"}">{H(s)}</span></p>')
        rows.append(row('3. ' + fm['l3'], d2(R['opened']), ims, ''.join(tx)))
    elif kqlots:          # chưa tải biên bản ⇒ xếp hạng giá theo danh sách nhà thầu của kết quả (muasamcong)
        tx = ['<p class="m">Chưa tải biên bản mở thầu — xếp hạng theo giá dự thầu trong danh sách nhà thầu của kết quả.</p>']
        for lot, ents in list(kqlots.items())[:5]:
            pr = sorted([e for e in ents if e[1]], key=lambda e: e[1]); me = next((e for e in pr if re.search(N.NPP_ANY, nk(e[0]))), None)
            top = '<br>'.join(('<b>' if e is me else '') + f'{i + 1}. {H(short(e[0]))} — {vnd(e[1])} đ' + ('</b>' if e is me else '') for i, e in enumerate(pr[:4]) ) if pr else ''
            if me and me not in pr[:4]: top += f'<br><b>{pr.index(me) + 1}. {H(short(me[0]))} — {vnd(me[1])} đ</b>'
            tx.append(f'<p><b>{H("Cả gói" if lot == "*" else lot.upper())}</b> · {len(ents)} nhà thầu<br>{top}</p>')
        rows.append(row('3. ' + fm['l3'], H(d2(close)) if close else '', '', ''.join(tx)))
    else:
        note = ('Không có biên bản mở thầu (' + fm['lab'].lower() + ')' if fm['k'] in ('cdt', 'mstt') else
                'Đã qua giờ đóng thầu, chưa có biên bản' if close and close <= TODAY else (f'Đóng thầu {d2(close)}' if close else ''))
        rows.append(row('3. ' + fm['l3'], H(note), '', ''))
    # 4 Kết quả
    S['win'] = None
    if kqlots:
        k = S['kq']; tx = []; res = []; tabs = []
        lv = {l['code'].upper(): l.get('level', '') for l in (R['rel'] if R else [])}
        if not lv and S.get('ky') and S['ky']['lots']: lv = {'*': S['ky']['lots'][0].get('level', '')}
        for lot, ents in kqlots.items():
            ok, s = conclude(lot, ents, lv.get(lot.upper(), lv.get('*', '')))
            if ok is None: continue
            res.append(ok)
            w = [e for e in ents if e[3]]
            lab = 'Cả gói' if lot == '*' else lot.upper()
            tx.append(f'<p><b>{H(lab)}</b> · trúng: {H("; ".join(short(e[0]) + " — " + vnd(e[1]) + " đ" for e in w) or "Không rõ")}<br>'
                      f'<span class="{"ok" if ok else "no"}">Kết luận: {H(s)}</span></p>')
            if len(tabs) < 4: tabs.append(kq_table(lab, ents))
        S['win'] = (True if any(res) else False) if res else None
        ims = img(S.get('kqimg'), 'Kết quả lựa chọn nhà thầu · khung đỏ = nhà thầu trúng / NPP') if S.get('kqimg') else ''
        ims += ''.join(tabs)
        rows.append(row('4. ' + fm['l4'], H(k.get('kqDate') or ''), ims, ''.join(tx)))
    elif x['res'] and 'P' not in x['res']:
        tx = []
        for r in x['rows']:
            tx.append(f'<p><b>{H(r["code"])}</b> · {H(r["npp"])}: <span class="{"ok" if r["res"] == "Win" else "no"}">{"TRÚNG" if r["res"] == "Win" else "Không trúng"}</span>'
                      + (f' — {H(r["note"][:140])}' if r.get('note') else '') + '</p>')
        for r in x['nrows']:
            tx.append(f'<p><b>{H(r.get("lot") or "")}</b> · {H(r.get("npp") or "")}: <span class="{"ok" if r.get("res") == "W" else "no"}">{"TRÚNG" if r.get("res") == "W" else "Không trúng"}</span>'
                      + (f' — trúng: {H(short(r.get("winner")))}' if r.get('winner') and r.get('res') != 'W' else '') + (f' — {H(str(r.get("why"))[:140])}' if r.get('why') else '') + '</p>')
        S['win'] = 'W' in x['res']
        rows.append(row('4. ' + fm['l4'], 'theo file thầu NPP', '', ''.join(tx) + '<p class="m">Chưa tải kết quả trên muasamcong — kết luận chi tiết cập nhật sau.</p>'))
    else:
        rows.append(row('4. ' + fm['l4'], '', '', ''))
    # đánh giá ngắn
    ev = assess(S)
    head = head.replace('\x00TAG\x00', tag(S))
    return f'<div class="pk" id="p{H(x["no"])}">{head}<table class="st"><tbody>{"".join(rows)}</tbody></table><div class="ev"><b>Đánh giá:</b> {ev}</div></div>'

def kq_table(lab, ents):
    """bảng nhà thầu của 1 phần theo kết quả muasamcong (khi không có ảnh quyết định) — dòng NPP viền đỏ"""
    pr = sorted(ents, key=lambda e: (0 if e[3] else 1, e[1] or 9e18))[:7]
    trs = ''.join(f'<tr{" class=me" if re.search(N.NPP_ANY, nk(e[0])) else ""}><td>{H(short(e[0]))}</td><td style="text-align:right">{vnd(e[1]) if e[1] else "—"}</td>'
                  f'<td>{"<b class=ok>Trúng</b>" if e[3] else "Không trúng"}</td><td class="m">{H((e[2] or "")[:110])}</td></tr>' for e in pr)
    return (f'<p class="cap"><b>{H(lab)}</b> · danh sách nhà thầu (kết quả muasamcong)</p><table class="kq"><tr><th>Nhà thầu</th><th>Giá dự thầu (đ)</th><th>Kết quả</th><th>Lý do</th></tr>{trs}</table>')

def ky_txt(l, R):
    t = [f'<p><b>{H(l.get("code") or "")}{" · " if l.get("code") else ""}{H((l.get("name") or "")[:80])}</b>'
         + (f' · SL <b>{vnd(l["qty"])} {H(l.get("unit") or "")}</b>' if l.get('qty') else '')
         + (f' · giá kế hoạch {vnd(l["plan_u"])} đ/{H(l.get("unit") or "")}' if l.get('plan_u') else '') + '</p>']
    if l.get('spec_c'): t.append(f'<p class="m">{H(l["spec_c"][:330])}{"…" if len(l["spec_c"]) > 330 else ""}</p>')
    ex = [H(l.get('level') or '')]
    if l.get('oo'): ex.append('Xuất xứ: ' + H(', '.join(l['oo'])))
    if l.get('qq'): ex.append('Chất lượng: ' + H(', '.join(l['qq'])))
    if (l.get('nItems') or 0) >= 2: ex.append(f'<span class="wn">Phần gồm {l["nItems"]} mặt hàng (bundle)</span>')
    t.append('<p>' + ' · '.join(e for e in ex if e) + '</p>')
    if R is not None: t.append('<p>' + N.tskt_concl(l) + '</p>')
    else:
        cs = [c.upper() for c in l.get('codes') or []]
        t.append('<p>' + (f'<span class="ok">Mã MANI đáp ứng: {H(", ".join(cs[:6]))}</span>' if cs else f'<span class="no">{H(l.get("why") or "Không có mã MANI khớp đủ thông số")}</span>') + '</p>')
    return ''.join(t)

def assess(S):
    st = S['stage']; R = S['R']; fm = S.get('form') or {}
    if st != 'kq' and fm.get('k') in ('cdt', 'mstt'):
        return (f'{H(fm["lab"])}: không so giá công khai; NPP / đại lý MMH ({H(", ".join(sorted(n for n in S["x"]["npps"] if n)))}) có tên trong hồ sơ dự '
                '⇒ khả năng trúng CAO nếu hồ sơ đạt yêu cầu. Kết quả cập nhật sau.')
    if st == 'kq':
        if S.get('win'): return '<span class="ok">NPP / đại lý MMH đã TRÚNG</span> — theo dõi ký hợp đồng và đơn hàng đầu tiên.'
        if S.get('win') is False: return '<span class="no">Không trúng</span> — xem kết luận từng phần ở bước 4 để chuẩn bị gói kế tiếp.'
        return 'Đã có kết quả nhưng không thấy tên NPP / đại lý MMH.'
    if st == 'mo' and R:
        mine = [l for l in R['rel'] if l['mine'] >= 0]
        if not mine:
            ju = [j for j in (R.get('jv') or []) if j['cands']]
            if ju: return (f'<span class="wn">Biên bản không ghi tên {H(R["nppl"])} — chưa xác định được liên danh có {H(R["nppl"])} tham dự</span> '
                           f'({len(ju)} phần có hàng MMH có liên danh dự, xem bước 3). Bước kết quả: cập nhật sau.')
            return '<span class="wn">Biên bản không ghi tên NPP / đại lý MMH</span> và không có liên danh nào dự phần có hàng MMH. Bước kết quả: cập nhật sau.'
        cs = [chance_bb(l) for l in mine]; hi = sum(1 for ok, _ in cs if ok); lo = sum(1 for ok, _ in cs if ok is False)
        lvl = 'CAO' if hi == len(cs) else 'THẤP' if lo == len(cs) else 'TRUNG BÌNH'
        return f'Cơ hội trúng <b>{lvl}</b> — giá thấp nhất ở {hi}/{len(cs)} phần NPP dự. Bước kết quả: chưa có, cập nhật sau.'
    if st == 'ky':
        if S['ky'] and S['ky']['lots']:
            ok, s = chance_ky(S['ky'])
            return f'{H(s[0].upper() + s[1:])}. Chưa mở thầu — biên bản và kết quả cập nhật sau.'
        return 'Đã có HSMT, chưa đọc được dòng hàng MMH ⇒ chưa đánh giá được. Biên bản và kết quả cập nhật sau.'
    n = '; '.join(S['note'][:2])
    return 'Chưa đủ hồ sơ để đánh giá' + (f' ({H(n)})' if n else '') + '. Các bước sau cập nhật khi hệ thống tải được hồ sơ.'

def index(SS):
    out = []
    for st, lab in STG:
        L = [S for S in SS if S['stage'] == st]
        if not L: continue
        out.append(f'<h2>{H(lab)} · {len(L)} gói</h2>')
        trs = []
        for i, S in enumerate(L, 1):
            x = S['x']
            ev = re.sub(r'<[^>]+>', '', assess(S))[:150]
            trs.append(f'<tr><td>{i}</td><td><a href="#p{H(x["no"])}"><b>{H(x["hospital"][:70])}</b></a><br><span class="m">{H((x["tender"] or "")[:110])}</span></td>'
                       f'<td>{H(x["city"])}</td><td>{H(", ".join(sorted(n for n in x["npps"] if n)))}</td><td>{H(x["no"] if x["no"].startswith("IB") else "—")}</td><td>{H(S["form"]["lab"])}</td><td>{H(ev)}</td></tr>')
        out.append('<table class="ix"><tr><th>#</th><th>Chủ đầu tư · gói thầu</th><th>Tỉnh</th><th>NPP / đại lý</th><th>TBMT</th><th>Hình thức</th><th>Đánh giá</th></tr>' + ''.join(trs) + '</table>')
    return ''.join(out)

def make_pdf(title, body, out):
    page = (f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS} @page{{size:A4 landscape;margin:10mm}}</style></head><body>'
            f'<h1>{H(title)}</h1><p class="lg">Ảnh cắt từ hồ sơ đã tải: <i></i>khoanh đỏ = yêu cầu kỹ thuật <i class="o"></i>khung cam = số lượng <i class="r"></i>khung đỏ = NPP / nhà thầu trúng</p>{body}</body></html>')
    hp = out[:-4] + '.html'; open(hp, 'w', encoding='utf-8').write(page)
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(); pg.goto('file://' + hp, wait_until='load')
        pg.pdf(path=out, format='A4', landscape=True, print_background=True, margin={'top': '10mm', 'bottom': '10mm', 'left': '9mm', 'right': '9mm'}); b.close()
    return out

def board(line='surg', out_dir=None):
    """PDF đánh giá gói thầu ⇒ (đường dẫn, số gói theo bước); không có gói ⇒ (None, {})"""
    P = collect(line)
    if not P: return None, {}
    A = load_all_hits()
    nos = [k for k in P if k.startswith('IB')]
    DOCS = {}
    for i in range(0, len(nos), 60):
        r = N.post({'action': 'botNpp', 'op': 'board', 'nos': ','.join(nos[i:i + 60])}, tries=2)
        if r.get('ok'): DOCS.update(r.get('docs') or {})
    items = sorted(P.values(), key=lambda x: x['date'] or datetime.date(1900, 1, 1), reverse=True)
    if MAXP: items = items[:MAXP]
    _cb = N.crop_band; N.crop_band = crop_marked          # khoanh yêu cầu kỹ thuật trong ảnh HSMT của build_mo
    N.spec_find = spec_find_ext
    SS = []
    try:
        with CF.ThreadPoolExecutor(PAR) as ex:
            fut = {ex.submit(one, x, A, DOCS): x for x in items}
            for f in CF.as_completed(fut):
                x = fut[f]
                try: S = f.result()
                except Exception as e: log(f'  {x["no"]}: lỗi {e}'); S = {'x': x, 'I': {}, 'files': [], 'R': None, 'ky': None, 'kq': None, 'kh': None, 'pl': '', 'note': ['Lỗi đọc hồ sơ'], 'F': {}, 'agent': []}
                S['stage'] = stage_of(S); S['form'] = form_of(S); SS.append(S)
                log(f'  {x["no"]} · {x["hospital"][:40]} · {S["stage"]}')
    finally: N.crop_band = _cb; N.spec_find = _SF
    O = {k: i for i, (k, _) in enumerate(STG)}
    SS.sort(key=lambda S: (O[S['stage']], -((S['x']['date'] or datetime.date(1900, 1, 1)).toordinal())))
    blocks = ''.join(block(S) for S in SS)      # block() điền S['win'] trước khi in mục lục
    cnt = {st: sum(1 for S in SS if S['stage'] == st) for st, _ in STG}
    lab = {'surg': 'Nhãn khoa & Ngoại khoa', 'dent': 'Nha khoa', 'all': 'mọi chuyên khoa'}[line]
    title = f'Đánh giá gói thầu NPP / đại lý MMH tham dự · {lab} · từ {d2(FROM)} đến {d2(TODAY)}'
    import collections
    fc = collections.Counter(S['form']['lab'] for S in SS)
    summ = (f'<p>{len(SS)} gói · ' + ' · '.join(f'{H(l)}: <b>{cnt[s]}</b>' for s, l in STG if cnt[s]) + '</p>'
            + '<p class="m">Theo hình thức: ' + ' · '.join(f'{H(k)} <b>{v}</b>' for k, v in fc.most_common()) + '</p>')
    out = os.path.join(out_dir or W.WORK, f'Danh gia goi thau NPP {line} - {TODAY.strftime("%Y%m%d")}.pdf')
    make_pdf(title, summ + index(SS) + blocks, out)
    log(f'PDF đánh giá gói thầu: {out} · {os.path.getsize(out) // 1024} KB')
    shutil.copy(out, os.path.join(W.OUTD, os.path.basename(out)))
    return out, cnt

def kind_of(f):
    s = nk((f.get('kind') or '') + ' ' + (f.get('name') or ''))
    for k, rx in (('bb', r'bien ban mo thau'), ('nt', r'nha thau tham du'), ('ky', r'yeu cau ve ky thuat|chuong v\b|hsmt|ho so moi thau|ho so yeu cau|yeu cau bao gia'),
                  ('tb', r'thong bao moi thau|tbmt'), ('kq', r'ket qua lua chon|kqlcnt'), ('ds', r'danh sach nha thau'), ('hh', r'hang hoa'), ('qd', r'quyet dinh')):
        if re.search(rx, s): return k
    return 'khac'

def diag():
    """NPPB_DIAG=1: thống kê tải hồ sơ của gói NPP (đầu FY + gói cũ từ 2025) — không dựng PDF"""
    import collections as C
    rows = W.load_rows(); WP = W.pkgs_of(rows); M = month_map(rows)
    A = load_all_hits()
    oldq = int(os.environ.get('NPPB_OLDQ') or 0); nq = 0
    by = C.defaultdict(lambda: C.Counter())
    for p in WP.values():
        d = tender_date(p, M)
        y = (d.strftime('%Y') + ('a' if d.month < 9 else 'b')) if d else '?'
        live = bool(p['end'] and p['end'] > TODAY)
        c = by[y]; c['goi'] += 1
        if p['win']: c['trung'] += 1
        if live and p['win']: c['con_hieu_luc'] += 1
        if not re.match(r'^IB\d{8,12}$', p['no']): c['khong_so_TBMT'] += 1; continue
        hs = A.get(p['no'], [])
        if live and p['win'] and d and d < FROM and nq < oldq:     # thử tải gói CŨ đang cung cấp (hợp đồng còn hiệu lực)
            nq += 1; log(f"OLD {p['no']} · {p['npp']} · {p['hospital'][:40]} · {d} · hết hạn {p['end']} · đã có {len(hs)} dòng tải")
            queue_missing({'no': p['no'], 'res': {'W'}}, [f for h in hs for f in h.get('files', [])])
        if not hs: c['chua_vao_hang_tai'] += 1; continue
        ks = {kind_of(f) for h in hs for f in h.get('files', [])}
        for k in ('tb', 'ky', 'bb', 'nt', 'kq', 'ds', 'hh'):
            if k in ks: c['co_' + k] += 1
        st = {h.get('status') for h in hs}
        for t in st: c['tt_' + str(t)] += 1
        if any(not a.get('done') for h in hs for a in h.get('agent', [])): c['cho_Agent'] += 1
    for y in sorted(by): log(f'DIAG {y}: ' + ' · '.join(f'{k}={v}' for k, v in sorted(by[y].items())))
    P = collect(os.environ.get('NPPB_LINE') or 'all')
    for x in sorted(P.values(), key=lambda x: x['no']):
        hs = A.get(x['no'], [])
        if os.environ.get('NPPB_QUEUE', '1') == '1': queue_missing(x, [f for h in hs for f in h.get('files', [])], [a for h in hs for a in h.get('agent', [])])
        log(f"PKG {x['no']} · {x['hospital'][:34]} · {','.join(sorted(x['npps']))} · KQ={''.join(sorted(x['res']))} · form={(info_of(hs).get('form') or '')[:40]}")
        for h in hs:
            ks = C.Counter(kind_of(f) for f in h.get('files', []))
            ag = [a.get('name', '')[:40] + ('✓' if a.get('done') else '') for a in h.get('agent', [])]
            log(f"   {h.get('type')} · {h.get('status')} · want={','.join(h.get('want') or [])} · pri={h.get('pri')} · tìm thấy {str(h.get('found'))[:16]} · xong {str(h.get('done'))[:16]} · file {dict(ks)}" + (f" · Agent {ag[:4]}" if ag else ''))

def main():
    if not N.KEY: log('Thiếu WT_BOT_KEY'); sys.exit(1)
    if os.environ.get('NPPB_DIAG') == '1': diag(); return
    line = os.environ.get('NPPB_LINE') or 'all'
    pdf, cnt = board(line)
    if not pdf: log('Không có gói nào.'); return
    if (os.environ.get('NPPB_MODE') or 'dry') != 'test': log('(dry) không gửi'); return
    to = (os.environ.get('NPP_TEST_TO') or 'Giang').strip()
    pr = N.post({'action': 'botNpp', 'op': 'prep', 'stage': 'wk', 'wk': W.WK, 'mode': 'live', 'force': 1, 'testTo': to}, tries=2)
    if not pr.get('ok') or not pr.get('to') or not N.NM.ready(): log('Không gửi được (người nhận / hộp thư mmh.notify)'); sys.exit(1)
    K = N.K
    mail = K.doc([K.p(f'Dear {H(", ".join(pr.get("toNames") or [to]))},'),
                  K.p(f'Hệ thống Theo dõi thầu gửi file <b>đánh giá các gói thầu NPP / đại lý MMH tham dự</b> từ {d2(FROM)}: '
                      + ', '.join(f'{lab.lower()} <b>{cnt[s]}</b>' for s, lab in STG if cnt.get(s)) + '.'),
                  K.p('Mỗi gói 1 trang: kế hoạch, hồ sơ mời thầu (khoanh yêu cầu kỹ thuật), biên bản mở thầu (xếp hạng giá), kết quả và kết luận.'), K.sign()])
    N.NM.send(pr['to'], [], f'[Thử] Đánh giá gói thầu NPP / đại lý MMH – đến {d2(TODAY)}', mail, attach=[pdf], name='(Đánh giá gói thầu) NPP / đại lý MMH')
    log('Đã gửi thử tới', ', '.join(pr['to']))

if __name__ == '__main__':
    try: main()
    finally: open(os.path.join(W.OUTD, 'board-log.txt'), 'w', encoding='utf-8').write('\n'.join(N.LOG))
