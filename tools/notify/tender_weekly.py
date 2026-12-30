#!/usr/bin/env python3
"""Email TỔNG HỢP TUẦN — mọi gói Kế hoạch LCNT / Mời thầu phát sinh trong tuần có thể có sản phẩm MANI (30/11/2026, người dùng yêu cầu).

Lưới an toàn, không phụ thuộc việc Sales có bấm theo dõi: gói khớp quy tắc nhóm SP MMH hoặc từ khoá (tên gói / HSMT đã đọc chữ),
tách Nha khoa · Nhãn khoa · Ngoại khoa và loại sản phẩm; chủ đầu tư chia 3 nhóm: Khách hàng MANI (có PIC chăm sóc trong CRM) ·
Đã có lịch sử trúng thầu MANI · Chủ đầu tư mới. Dữ liệu: tender-info ▸ botWeek (MMH_WatchWeekly.gs). Gửi bằng mmh.notify (tools/npp/notify_mail.py).

Biến môi trường: WT_BOT_KEY · TW_MODE live | test | dry | send (gửi thật, CHỈ những người ở TW_TEST_TO, cách dấu phẩy; chỉ ghi nhận tuần đã gửi khi đủ mọi Sales) · TW_TEST_TO (test, tên PIC — mặc định Giang) · TW_FROM / TW_TO (yyyy-mm-dd, tuỳ chọn) · TW_FORCE=1 gửi lại tuần đã gửi
"""
import os, sys, json, html, time, pathlib, datetime, urllib.request, re, unicodedata
from concurrent.futures import ThreadPoolExecutor

HERE = pathlib.Path(__file__).resolve()
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parents[1] / 'npp'))
import notify_mail  # noqa: E402
try:
    import npp_report as NR  # noqa: E402  giá MANI → NPP theo mã (MMH_Prices.gs), cùng luật email mở thầu NPP
except Exception as _e:
    NR = None; print('Không nạp được npp_report (giá MANI → NPP):', _e)
RATE = 26000
import mailkit as K  # noqa: E402
import lamro as LR  # noqa: E402  26/12/2026: nhãn "Có n yêu cầu làm rõ HSMT"
import joinlink as JL  # noqa: E402  28/12/2026: link "Cập nhật tham dự" ở gói kế hoạch + hồ sơ mời thầu mới
import followup as FL  # noqa: E402  30/12/2026: mục Follow up thầu (Sales đã cập nhật, chưa cập nhật)
import revsum as RS  # noqa: E402  05/12/2026: thanh doanh số + gói theo giai đoạn đầu email  01/12/2026: khung email thầu chung (mẫu WG Summary của người dùng)

B = json.load(open(ROOT / 'backends.json', encoding='utf-8'))
URL = B['tender-info']['url']
KEY = os.environ.get('WT_BOT_KEY', '')
MODE = (os.environ.get('TW_MODE') or 'live').strip()
TEST_TO = (os.environ.get('TW_TEST_TO') or 'Giang').strip()
FORCE = os.environ.get('TW_FORCE') == '1'
OUT = ROOT / 'weekly-out'
SPECS = ['Nha khoa', 'Nhãn khoa', 'Ngoại khoa']
TAG = {'cust': 'Khách hàng MANI', 'win': 'Đã trúng thầu MANI', 'new': 'Chủ đầu tư mới'}


def H(s): return html.escape(str(s if s is not None else ''))


def post(body, tries=4):
    data = json.dumps(dict({'key': KEY}, **body)).encode()
    err = None; nm = ' '.join(str(body[k]) for k in ('action', 'op', 'part', 'line') if body.get(k))
    for i in range(tries):
        t0 = time.time()
        try:
            req = urllib.request.Request(URL, data=data, headers={'Content-Type': 'application/json'})
            r = json.loads(urllib.request.urlopen(req, timeout=330).read().decode('utf-8', 'replace'))
            if time.time() - t0 > 20 and body.get('action') != 'botWeek': print(f'  {nm}: {time.time() - t0:.0f}s', flush=True)     # 26/12/2026: biết lượt nào chờ lâu (chỉ tên lệnh, số giây)
            return r
        except Exception as e:
            err = e; print(f'  {nm}: lần {i + 1} lỗi sau {time.time() - t0:.0f}s ({type(e).__name__}), gọi lại', flush=True); time.sleep(10 * (i + 1))
    raise err


def get_json(url):
    for i in range(3):
        try: return json.loads(urllib.request.urlopen(url, timeout=180).read().decode('utf-8', 'replace'))
        except Exception as e: print('Lỗi đọc', url[:70], e); time.sleep(5)
    return {}


def pend_npp():
    """04/12/2026: gói NPP của MMH đang dự (file thầu Hùng Vĩ / iCare, kết quả Pending) ⇒ {số TBMT: {npp, codes}}"""
    out = {}
    # 21/12/2026: một nguồn chung với email sáng / thư mở thầu (npp_report.pending_now: file NPP còn Pending, có số TBMT, chưa gửi thư kết quả) —
    # trước đây mỗi email tự lọc 1 kiểu nên số gói lệch nhau (10 · 11 · 12)
    try:
        import npp_report as NR
        for no, x in NR.pending_now().items():
            o = out.setdefault(no, {'npp': set(), 'codes': [], 'items': [], 'hosp': x.get('hospital') or '', 'tender': x.get('tender') or '', 'city': x.get('city') or ''})
            o['npp'].add(x.get('npp') or '')
            for it in x.get('items') or []:
                c = str(it.get('code') or '').strip()
                if not c: continue
                if c not in [z.split(' × ')[0] for z in o['codes']]: o['codes'].append(c + (f" × {it['qty']:,.0f}".replace(',', '.') if it.get('qty') else ''))
                o['items'].append({'npp': x.get('npp') or '', 'code': c, 'qty': float(it.get('qty') or 0), 'price': float(it.get('price') or 0), 'total': float(it.get('qty') or 0) * float(it.get('price') or 0), 'unit': str(it.get('unit') or '')})
        return out
    except Exception as e:
        print('::warning::pending_now lỗi, dùng cách đọc file NPP cũ:', e); out = {}
    for k, nm in (('tender-hungvi', 'Hùng Vĩ'), ('tender-icare', 'iCare')):
        j = get_json(B[k]['url'] + '?action=winMap&from=' + (datetime.date.today() - datetime.timedelta(days=240)).strftime('%Y%m'))
        for r in j.get('rows') or []:
            if re.match(r'^\s*(win|fail)', str(r.get('result') or ''), re.I): continue
            no = re.sub(r'-\d+$', '', str(r.get('tbmt') or '').upper().replace(' ', ''))
            if not no.startswith('IB'): continue
            o = out.setdefault(no, {'npp': set(), 'codes': [], 'items': [], 'hosp': '', 'tender': '', 'city': ''})
            o['npp'].add(nm)
            o['hosp'] = o['hosp'] or str(r.get('hospital') or ''); o['tender'] = o['tender'] or str(r.get('tender') or ''); o['city'] = o['city'] or str(r.get('city') or '')
            c = str(r.get('pcode') or '').strip()
            if c and c not in o['codes']: o['codes'].append(c + (f" × {r['qty']:,.0f}".replace(',', '.') if r.get('qty') else ''))
            if c: o['items'].append({'npp': nm, 'code': c, 'qty': float(r.get('qty') or 0), 'price': float(r.get('price') or 0), 'total': float(r.get('total') or 0), 'unit': str(r.get('unit') or '')})
    return out


def wins():
    """chủ đầu tư từng có MANI trúng thầu: file thầu NPP (Hùng Vĩ · iCare) dòng Win + KQTT toàn quốc hãng MANI"""
    out = set()
    for k in ('tender-hungvi', 'tender-icare'):
        j = get_json(B[k]['url'] + '?action=winMap&from=201901')
        for r in j.get('rows') or []:
            if re.match(r'^\s*win', str(r.get('result') or ''), re.I) and r.get('hospital'): out.add(str(r['hospital']).strip())
    j = get_json(B['tender-hungvi']['url'] + '?action=kqttMap&from=201901')
    cols = j.get('cols') or []
    if cols:
        ib, im, iy = cols.index('buyer'), cols.index('brand'), cols.index('mfr') if 'mfr' in cols else -1
        for r in j.get('rows') or []:
            t = (str(r[im]) + ' ' + (str(r[iy]) if iy >= 0 else '')).lower()
            if 'mani' in t.split() or re.search(r'\bmani\b', t): out.add(str(r[ib]).strip())
    return sorted(x for x in out if x)


def money(v):
    v = float(v or 0)
    if not v: return ''
    return (f'{v/1e9:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.') + ' tỷ') if v >= 1e9 else (f'{v/1e6:,.0f}'.replace(',', '.') + ' tr')


def dd(s):
    m = re.match(r'(\d{4})-(\d\d)-(\d\d)', str(s or ''))
    return f'{m.group(3)}/{m.group(2)}/{m.group(1)}' if m else str(s or '')


def main_url(x):
    """01/12/2026 (người dùng): bấm tên gói ⇒ hồ sơ (file HSMT có dòng khớp) ⇒ trang gói muasamcong ⇒ Tender Map"""
    s = x.get('src') or {}
    return s.get('doc') or s.get('hsmt') or s.get('page') or x['link']


def seen_txt(x):
    sn = x.get('seen') or {}
    return ('Đã báo ' + sn['at'] + ((' · ' + ', '.join(sn.get('who') or [])) if sn.get('who') else '')) if sn.get('at') else ''


# ══ 25/12/2026 (người dùng góp ý email 19–25/12): thứ tự theo tiến độ (kế hoạch ⇒ hồ sơ mời thầu ⇒ đã đóng thầu ⇒ kết quả ⇒ doanh số), nhãn Nha khoa / Nhãn khoa ở mỗi gói,
# hyperlink CHỈ ở số KHLCNT / số TBMT, không in đậm tên hàng và nhà thầu. ══
RANK_TXT = {'hi': ('Cao', 'ok'), 'part': ('Trung bình đến cao', 'ok'), 'mid': ('Trung bình', 'warn'), 'lo': ('Thấp', 'bad')}


def cut(t, n):
    """cắt chữ ở ranh giới từ"""
    t = re.sub(r'\s+', ' ', str(t or '')).strip()
    if len(t) <= n: return t
    return (t[:n].rsplit(' ', 1)[0] or t[:n]).rstrip(' ,;:·-–(') + '…'


GENERIC = [(re.compile(r'(?<!\w)' + re.escape(a) + r'(?!\w)', re.I), a) for a in sorted(('Bệnh viện', 'Đa khoa', 'khu vực', 'Trung tâm', 'Y tế', 'thành phố', 'tỉnh', 'Trung ương', 'Quân đội', 'Đại học', 'Quân y', 'Hữu nghị', 'và', 'Sở', 'Hợp tác', 'phát triển', 'Đào tạo',
            'Trang thiết bị', 'Thiết bị', 'Vật tư', 'Thương mại', 'Dịch vụ', 'Dược phẩm', 'Kỹ thuật cao', 'Kỹ thuật', 'Khoa học', 'Hoá chất', 'Hóa chất', 'Đầu tư', 'Xây dựng', 'Công nghệ', 'Nha khoa', 'Điện tử',
            'Quốc tế', 'Hỗ trợ', 'Liên danh', 'nhà thầu'), key=len)]      # cụm dài thay sau cùng ("Trang thiết bị" sau "Thiết bị")


def nice(n):
    """tên viết HOA toàn bộ ⇒ viết thường dễ đọc; danh từ chung viết thống nhất ("Bệnh Viện Đa khoa Vĩnh Lợi" ⇒ "Bệnh viện Đa khoa Vĩnh Lợi")"""
    t = unicodedata.normalize('NFC', re.sub(r'\s+', ' ', str(n or '')).strip())
    if t and t == t.upper(): t = ' '.join(w if len(w) <= 3 and not re.search('[AEIOUY]', unicodedata.normalize('NFD', w)) else w[:1] + w[1:].lower() for w in t.split(' '))   # GB, BKS, DHC giữ chữ hoa
    for r, a in GENERIC: t = r.sub(a, t)
    return t[:1].upper() + t[1:]


def co(n, k=44):
    """tên nhà thầu viết gọn"""
    t = re.sub(r'(?i)^(công ty|cty)\s+(tnhh|cổ phần|cp)?\s*(một thành viên|mtv)?\s*', '', unicodedata.normalize('NFC', str(n or '')).strip())
    return cut(nice(t), k)


def spec_of(l):
    """chuyên khoa của 1 dòng hàng: theo trường spec, không có ⇒ theo tên nhóm sản phẩm"""
    s = str(l.get('spec') or '')
    if s in SPECS: return s
    g = unicodedata.normalize('NFC', str(l.get('grp') or '')).lower()
    if not g: return ''
    return 'Ngoại khoa' if re.search(r'đính da|ghim|ngoại khoa|kim khâu', g) else 'Nhãn khoa' if re.search(r'nhãn khoa|vùng bè|dịch kính|vi phẫu', g) else 'Nha khoa'


def specs_of(lines, more=()):
    o = {spec_of(l) for l in lines or []} | set(more)
    return [s for s in ('Nhãn khoa', 'Ngoại khoa', 'Nha khoa') if s in o]


def spec_key(x):
    """xếp gói: chỉ nhãn khoa / ngoại khoa ⇒ có cả hai ⇒ chỉ nha khoa"""
    o = x if isinstance(x, list) else specs_of(x.get('hits') or x.get('lines'))
    return 1 if 'Nha khoa' in o and len(o) > 1 else 2 if o == ['Nha khoa'] else 0


def jl_of(x):
    """link Cập nhật tham dự (mở Tender Map trong app Tender Result) của 1 gói kế hoạch / đang mời thầu"""
    return JL.link(x['no'], x['inv'], x.get('prov'), [h.get('grp') for h in x.get('hits') or []], x.get('close'), x.get('name'))


def pkg_cell(inv, name, no, url, meta='', specs=()):
    """ô Chủ đầu tư · gói: nhãn chuyên khoa · tên bệnh viện · tên gói (chữ thường) · số thông báo (bấm mở hồ sơ) · ngày, giá"""
    return ((K.tag(*specs) + '<br>') if specs else '') + f"<b>{H(nice(inv))}</b><br>{H(cut(name, 120))}<br>{K.link(url, no)}" + (K.mute(' · ' + meta) if meta else '') + LR.note(no)     # LR: "Có n yêu cầu làm rõ HSMT" (26/12/2026)


def line_qty(l):
    e, iq = l.get('ev') or {}, l.get('iq') or {}     # 21/12/2026: SL từ danh mục hàng hóa đầy đủ (máy chủ MMH_WatchQty.gs); dòng mơ hồ (iq.s = amb) ⇒ không in số lượng
    q, u = (0, '') if iq.get('s') == 'amb' else (iq['q'], iq.get('u') or e.get('u') or '') if iq.get('q') else (e.get('q') or 0, e.get('u') or '')
    return f" × {float(q):,.0f} {H(str(u).lower())}".replace(',', '.').rstrip() if q else ''


def d0(v): return f'{float(v or 0):,.0f}'.replace(',', '.')


def ref_price(l):
    """giá MANI thấp nhất cho bệnh viện công (bảng giá đại lý) của các mã đáp ứng dòng hàng; chưa đối chiếu được mã ⇒ 0"""
    e = l.get('ev') or {}; c = [str(x).upper() for x in e.get('c') or []] if e.get('v') == 'ok' else []
    if not e and NR:      # dòng lấy từ danh mục đầy đủ chưa qua bước đối chiếu cấu hình ⇒ đối chiếu tại đây, cùng hàm với email mở thầu
        t = NR.lot_type(l.get('item') or '')
        if t in ('dao', 'chi', 'ghim'):
            try: c = [str(x).upper() for x in NR.mani_match(t, l['item'], l['item'] + ' ' + str(l.get('snip') or ''))['codes']]
            except Exception: c = []
    P = [NR.HOSP[x]['pub'] for x in c if NR and x in NR.HOSP and NR.HOSP[x].get('pub')]
    return min(P) if P else 0


def line_price(l):
    """25/12/2026 (người dùng: "giá kế hoạch cần được tính đến"): đơn giá kế hoạch của dòng hàng, so với giá MANI thấp nhất cho bệnh viện công. src bd = suy từ bảo đảm dự thầu"""
    iq = l.get('iq') or {}; pu = float(iq.get('pu') or 0)
    if not pu or iq.get('s') == 'amb': return ''
    rf = ref_price(l); t = f"giá kế hoạch {d0(pu)} đ" + (', suy từ bảo đảm dự thầu' if iq.get('src') == 'bd' else '')
    return '<br>' + (K.mute(t + ('' if not rf else ', cao hơn giá MANI' if pu > rf * 1.005 else f', bằng {pu / rf * 100:.0f}% giá MANI')) if not rf or pu >= rf * .7 else K.mute(t + ', ') + K.color(f'bằng {pu / rf * 100:.0f}% giá MANI', 'bad', bold=False))


def plan_of(x): return float((x.get('kh') or {}).get('vnd') or 0)


def money_cell(x):
    """2 dòng: giá kế hoạch các mặt hàng cùng nhóm · giá trị ước tính theo giá MMH"""
    p, e = plan_of(x), est_of(x)
    return '<br>'.join(t for t in (f'Kế hoạch {money(p)}' if p else '', f'MMH {est_txt(e)}' if e else '') if t) or K.mute('chưa tính được')


def goods_cell(lines, n=4):
    """mặt hàng gom theo nhóm sản phẩm: tên nhóm chữ xám 1 lần, bên dưới là từng mặt hàng × số lượng; 2 dòng giống hệt nhau chỉ in 1 lần.
    Nhóm nào cũng có ít nhất 1 mặt hàng trước khi thêm mặt hàng thứ hai (gói có cả nhãn khoa và nha khoa phải thấy đủ hai bên, khớp với nhãn chuyên khoa)"""
    G, seen = {}, {}
    for l in sorted(lines or [], key=lambda l: {'Nhãn khoa': 0, 'Ngoại khoa': 1}.get(spec_of(l), 2)):
        k = (l.get('grp') or '', cut(l.get('item'), 80).lower(), line_qty(l))
        if k in seen: seen[k] += 1; continue
        seen[k] = 1; G.setdefault(l.get('grp') or 'Nhóm khác', []).append((k, l))
    take, left = {g: 0 for g in G}, n
    while left > 0 and any(take[g] < len(L) for g, L in G.items()):
        for g, L in G.items():
            if left > 0 and take[g] < len(L): take[g] += 1; left -= 1
    out = []
    for g, L in G.items():
        if take[g]: out.append(K.mute(g))
        for k, l in L[:take[g]]: out.append((H(cut(l.get('item'), 80)) or '(tên hàng chưa rõ)') + line_qty(l) + (f' ({seen[k]} phần)' if seen[k] > 1 else '') + line_price(l))
    more = len(seen) - (n - left)
    if more > 0: out.append(K.mute(f'và {more} mặt hàng khác'))
    return '<br>'.join(out) or K.mute('—')


RE_REMOVER = re.compile(r'(tháo|gỡ|nhổ)\s+(bỏ\s+)?(kẹp|ghim|kim bấm)', re.I)     # dụng cụ tháo ghim / kẹp da cùng nhóm Manipler nhưng không phải kìm ⇒ không ghi mã kìm


def ev_txt(lines):
    """kết luận cấu hình từ đánh giá từng dòng HSMT (tools/msc/pkg_eval.py)"""
    E = [{'v': 'gen'} if RE_REMOVER.search(str(l.get('item') or '')) else l.get('ev') for l in lines if l.get('ev')]
    if not E: return K.mute('Chưa đối chiếu thông số' if lines else 'Chưa đọc được hồ sơ mời thầu')
    ok = [e for e in E if e.get('v') == 'ok']; no = [e for e in E if e.get('v') == 'no']; gen = [e for e in E if e.get('v') == 'gen']
    out = []
    if ok:
        codes = []
        for e in ok:
            for c in e.get('c') or []:
                if c not in codes: codes.append(c)
        out.append(K.color(f'Mở, MANI đáp ứng {len(ok)}/{len(E)} mặt hàng', 'ok', bold=False) + ('<br>' + K.mute('Mã: ' + ', '.join(codes[:6]) + ('…' if len(codes) > 6 else '')) if codes else ''))
    if no: out.append(K.color(f'Lệch {len(no)} mặt hàng', 'bad', bold=False) + '<br>' + K.mute('; '.join(cut(e.get('w'), 130) for e in no[:2])))
    if gen and not ok and not no: out.append(K.color('Mô tả chung, MANI tham dự được', 'info', bold=False))
    elif gen: out.append(K.mute(f'{len(gen)} mặt hàng mô tả chung'))
    return '<br>'.join(out)


def bid_eval(x):
    """gói đã mở thầu: hạng giá nhà phân phối của MMH từng phần ⇒ (mức, câu ngắn). Chưa có bảng nhà thầu ⇒ ('', '')"""
    B = x.get('bid') or {}
    lots = B.get('lots') or {}
    if not lots: return '', ''
    R = []
    for lot, L in sorted(lots.items()):
        for z in L.get('npp') or []:
            if z[1]: R.append((z[1], L.get('n') or 0, (z[2] / L['min'] - 1) * 100 if L.get('min') and z[2] and z[1] != 1 else 0))
    if not R:
        who = ', '.join(x.get('who') or sorted({str(r.get('npp') or '') for r in x.get('npp') or [] if r.get('npp')})) or 'nhà phân phối của MMH'
        return 'lo', f'Biên bản mở thầu không có tên {H(who)}' + (f" ({B.get('n')} nhà thầu)" if B.get('n') else '')
    r1 = sum(1 for r in R if r[0] == 1)
    lv = 'hi' if r1 == len(R) else 'part' if r1 else 'mid' if any(r[0] == 2 for r in R) else 'lo'
    f = lambda r: f'{r[0]}/{r[1]}' + (f' (+{r[2]:.1f}%)'.replace('.', ',') if r[2] else '')
    if len(R) == 1: return lv, f'Hạng giá {R[0][0]}/{R[0][1]}' + (f', cao hơn giá thấp nhất {R[0][2]:.1f}%'.replace('.', ',') if R[0][2] else '')
    if r1 == len(R): return lv, f'Giá thấp nhất ở cả {len(R)} phần'
    oth = [r for r in R if r[0] != 1]
    return lv, (f'Giá thấp nhất {r1}/{len(R)} phần' if r1 else f'Không phần nào giá thấp nhất ({len(R)} phần)') + '<br>' + K.mute('Hạng các phần khác: ' + ', '.join(f(r) for r in oth[:4]) + (f' và {len(oth) - 4} phần nữa' if len(oth) > 4 else ''))


def bidders_txt(x):
    B = x.get('bid') or {}
    if not B.get('lots'): return K.mute('—')
    top = []
    for lot, L in B['lots'].items():
        for nm, pr in (L.get('top') or [])[:3]:
            if nm not in [t[0] for t in top]: top.append((nm, pr))
    n = B.get('n') or len(top)
    return f"{n} nhà thầu<br>" + K.mute('; '.join(co(nm, 38) for nm, _ in top[:4]) + (' và các nhà thầu khác' if n > 4 else ''))


def npp_pre(x, PEND):
    """nhà phân phối của MMH đang dự (theo file thầu của họ, trước khi mở thầu)"""
    P = PEND.get(re.sub(r'-\d+$', '', str(x.get('no') or '').upper().replace(' ', '')))
    if not P: return K.mute('Chưa ghi nhận')
    return K.color(', '.join(sorted(P['npp'])) + ' đang dự', 'ok', bold=False) + ('<br>' + K.mute(', '.join(P['codes'][:5])) if P.get('codes') else '')


def usd(v):
    v = float(v or 0)
    return ('$' + f'{v:,.0f}'.replace(',', '.')) if v else '—'


DENT_NPP = re.compile(r'meci|s\.?p\.?i|nam d[ũu]ng|vi[ệe]t th[áa]i', re.I)


def part_eval(x):
    """khả năng trúng: ① biên bản mở thầu (hạng giá) ② hồ sơ mời thầu đã đọc (cấu hình) ⇒ (nhãn, tông, chữ hồ sơ mời thầu, chữ mở thầu)"""
    E = [l.get('ev') for l in x.get('lines') or [] if l.get('ev')]
    ok = sum(1 for e in E if e.get('v') == 'ok'); no = sum(1 for e in E if e.get('v') == 'no')
    hs = '' if not E else 'mô tả chung' if not ok and not no else ', '.join(t for t in (f'MANI đáp ứng {ok}/{len(E)}' if ok else '', f'lệch {no}' if no else '') if t)
    lv, bt = bid_eval(x)
    if lv: return RANK_TXT[lv][0], RANK_TXT[lv][1], hs, bt
    mo = K.mute('Đã đóng thầu, chưa có biên bản mở thầu') if is_closed(x) else ''
    if ok and not no: return 'Khá, cấu hình đáp ứng', 'ok', hs, mo
    if no and not ok: return 'Thấp, cấu hình lệch', 'bad', hs, mo
    if ok and no: return 'Trung bình', 'warn', hs, mo
    return 'Chưa đủ dữ liệu', 'mute', hs, mo


def is_closed(x):
    return bool((x.get('bid') or {}).get('lots') or (x.get('close') and x['close'] <= datetime.date.today().isoformat()))


def part_rows(d, PEND):
    """gói NPP / đại lý của MMH đang dự ⇒ dòng có nhóm, mặt hàng, giá trị dự thầu, doanh số MMH nếu trúng (USD)"""
    out = []
    for x in d.get('part') or []:
        P = PEND.get(x['b']) or {}
        items, val, mmh = [], 0.0, 0.0
        for it in P.get('items') or []:
            v = it['total'] if it.get('total') and it['total'] > 1e5 else it['qty'] * it['price']
            u = NR.unit_price(it['code']) if NR else 0
            val += v; mmh += it['qty'] * u
            items.append(it['code'] + (f" × {it['qty']:,.0f}".replace(',', '.') if it.get('qty') else ''))
        nppn = sorted(P.get('npp') or [])
        for r in x.get('npp') or []:
            if r.get('res') != 'P': continue
            if r.get('npp') and r['npp'] not in nppn: nppn.append(r['npp'])
            if not P:
                val += float(r.get('bid') or 0); mmh += float(r.get('usd') or 0) * RATE
                if r.get('lot'): items.append(str(r['lot'])[:60])
        if not items: items = [(l.get('grp') or '') + (' · ' + l['item'] if l.get('item') else '') for l in (x.get('lines') or [])[:3]]
        spec = ' '.join(str(r.get('spec') or '') for r in x.get('npp') or []) + ' ' + ' '.join(str(l.get('spec') or '') for l in x.get('lines') or [])
        grp = 'Nha khoa' if (re.search(r'nha khoa|dent', spec, re.I) or any(DENT_NPP.search(n) for n in nppn)) else 'Nhãn khoa & Ngoại khoa'
        ch, tone, hs, mo = part_eval(dict(x, who=nppn))
        out.append(dict(x=x, grp=grp, specs=specs_of(x.get('lines'), ['Nha khoa'] if grp == 'Nha khoa' else [] if specs_of(x.get('lines')) else ['Nhãn khoa']), npp=nppn, items=items, val=val / RATE, mmh=mmh / RATE or est_of(x), ch=ch, tone=tone, hs=hs, mo=mo,
                        inv=x.get('inv') or P.get('hosp') or '', name=x.get('name') or P.get('tender') or x['b']))
    return out


TONE_ORD = {'ok': 0, 'warn': 1, 'mute': 2, 'bad': 3}


def est_txt(v, pre='≈ '):
    """giá trị ước tính theo giá bán trung bình MMH"""
    return pre + usd(v) if v else ''


def est_of(x): return float((x.get('est') or {}).get('usd') or 0)


def bid_npp(x):
    """25/12/2026: nhà phân phối của MMH có tên trong biên bản mở thầu (Meci, S.P.I… không có file thầu gửi về nên trước đây bị xếp nhầm vào "không dự").
    ⇒ (gói chỉ còn các phần cùng nhóm sản phẩm MMH mà nhà phân phối dự, [nhà phân phối chỉ dự phần hàng khác])"""
    lots = (x.get('bid') or {}).get('lots') or {}
    rel = lambda L: not L.get('nm') or not NR or bool(NR.lot_type(L['nm']))
    R = {k: L for k, L in lots.items() if rel(L)}; A = {k: L for k, L in R.items() if L.get('npp')}
    if not A: return None, sorted({z[0] for L in lots.values() for z in L.get('npp') or [] if z[0]})
    e = dict(x.get('est') or {}); e['usd'] = round((e.get('usd') or 0) * len(A) / max(1, len(R)))      # ước tính theo tỷ lệ số phần nhà phân phối dự
    return dict(x, est=e, bid=dict(x['bid'], lots=A), npp=[{'npp': z[0], 'res': 'P', 'lot': L.get('nm') or k, 'bid': z[2] or 0, 'usd': 0} for k, L in A.items() for z in L['npp']]), []


def in_week(x, d): return bool(x.get('close') and d['from'][:10] <= x['close'][:10] <= d['to'][:10])


def banded(wk, old, cells, cap_old=0, t_old='Đóng thầu trước đó, vẫn chưa có kết quả'):
    """2 dải trong cùng 1 bảng: đóng thầu trong tuần · đóng thầu trước đó (người dùng 25/12/2026)"""
    out = []
    if wk: out += [{'band': f'<b>Đóng thầu trong tuần · {len(wk)} gói</b>'}] + [cells(x) for x in wk]
    if old:
        out += [{'band': f'<b>{t_old} · {len(old)} gói</b>'}] + [cells(x) for x in (old[:cap_old] if cap_old else old)]
        if cap_old and len(old) > cap_old: out.append({'band': K.mute(f'và {len(old) - cap_old} gói khác trong file Excel đính kèm (gói giá trị ước tính lớn xếp trước)')})
    return out


def part_table(rows, d=None):
    """gói nhà phân phối / đại lý của MMH có dự: mặt hàng, giá trị, khả năng"""
    L = sorted(rows, key=lambda r: (TONE_ORD[r['tone']], -r['mmh']))
    cells = lambda r: _part_cells(r)
    body = banded([r for r in L if in_week(r['x'], d)], [r for r in L if not in_week(r['x'], d)], cells) if d else [cells(r) for r in L[:80]]
    return K.table(['Chủ đầu tư · gói', 'Nhà phân phối · mặt hàng dự', 'Giá trị (USD)', 'Khả năng trúng'], body, widths=[265, 165, 105, 165], first_bold=False, right=set())


def _part_cells(r):
    return [pkg_cell(r['inv'], r['name'], r['x']['b'], pu(r['x']['b'], 'mo') or r['x'].get('page') or r['x']['link'], 'đóng thầu ' + dd(r['x']['close']) if r['x'].get('close') else '', r['specs']),
          H(', '.join(r['npp']) or 'Nhà phân phối của MMH') + '<br>' + K.mute(', '.join(r['items'][:6]) + (f" và {len(r['items']) - 6} mã khác" if len(r['items']) > 6 else '')),
          f"Dự thầu {usd(r['val'])}<br>MMH {usd(r['mmh'])}" + (f"<br>Kế hoạch {money(plan_of(r['x']))}" if r['val'] and .6 <= plan_of(r['x']) / (r['val'] * 26000) <= 2 else ''),     # giá kế hoạch là của mọi mặt hàng cùng nhóm ⇒ chỉ ghi khi khớp phạm vi phần nhà phân phối dự
          '<br>'.join(t for t in (K.color(r['ch'], r['tone'], bold=False), r['mo'], K.mute('Hồ sơ mời thầu: ' + r['hs']) if r['hs'] else '') if t)]


def won_goods(d):
    """22/12/2026 (người dùng: email tổng hợp cũng phải rõ mặt hàng trúng, mã sản phẩm, số lượng): từng dòng hàng MANI trúng thầu có ngày phê duyệt trong 14 ngày
    tới hết tuần báo cáo (kết quả thường tải được sau ngày phê duyệt vài ngày). Gói lấy từ Thông tin thầu MANI ① (botMeet), dòng hàng từ file hàng hóa trúng (botNpp op=rel)."""
    if not NR: return []
    fr = (datetime.date.fromisoformat(d['to'][:10]) - datetime.timedelta(days=14)).isoformat(); P = {}
    # 25/12/2026 (người dùng: nhóm "có kết quả" là gói ra kết quả TRONG TUẦN, mọi hãng): máy chủ trả d['kq'] theo ngày đăng kết quả; máy chủ cũ chưa có ⇒ cách cũ (phê duyệt 14 ngày, chỉ gói MANI trúng)
    if 'kq' in d: P = {x['b']: {'inv': x['inv'], 'prov': x['prov'], 'appr': x.get('appr') or x['day']} for x in d['kq'] if not x.get('nodata') and re.match(r'^(IB|DC)\d{8,12}$', x['b'])}
    for line in ('surg', 'dent') if 'kq' not in d else ():
        m = post({'action': 'botMeet', 'from': fr, 'to': d['to'][:10], 'line': line})
        for r in m.get('W') or []:
            no = NR.bare(r[0])
            if r[10] and fr <= str(r[5] or '')[:10] <= d['to'][:10] and re.match(r'^IB\d{8,12}$', no): P[no] = {'inv': r[8], 'prov': r[9], 'appr': str(r[5])[:10]}
    REL = NR.load_rel(list(P)) if P else {}
    A = [dict(g, no=no, **P[no]) for no in P for g in (REL.get(no) or {}).get('rows', [])]; d['wonAll'] = A   # wonAll: cả hàng hãng khác của các gói đó (bảng hãng trúng theo loại hàng)
    out = [g for g in A if g['mani']]
    return sorted(out, key=lambda g: (SPECS.index(g['spec']) if g['spec'] in SPECS else 9, g['inv'], -(g['amt'] or 0)))


PH = {}     # 22/12/2026: số gói ⇒ hồ sơ đã tải (nạp 1 lần ở main) ⇒ tên bệnh viện / gói / mặt hàng bấm được, mở thẳng file dữ liệu của gói
def pu(no, kind):
    h = PH.get(NR.bare(no)) if NR and no else None
    return NR.pk_url(h, kind) if h else ''


def pk_name(no):
    """tên gói thầu (từ danh sách gói đã tải)"""
    return next((re.sub(r'^\s*Mã TBMT\s*:\s*[A-Z]{2}\d+(-\d+)?[\s:–-]*', '', str(h['name'])) for h in PH.get(NR.bare(no)) or [] if h.get('name')), '')


def won_pkgs(ALL):
    """[(số TBMT, dòng hàng của gói)] — gói có hàng MANI trúng trước, giá trị MANI lớn trước"""
    P = {}
    for g in ALL: P.setdefault(g['no'], []).append(g)
    m = lambda G: sum(g['amt'] or 0 for g in G if g['mani'])
    return sorted(P.items(), key=lambda kv: (0 if any(g['mani'] for g in kv[1]) else 1, spec_key(specs_of(kv[1])), -m(kv[1])))


def kq_note(x, G=()):
    """ghi chú của gói có kết quả: đóng thầu trong tuần · nhà phân phối của MMH dự mà không trúng · đăng tuần trước"""
    lose = sorted({n['npp'] for n in x.get('npp') or [] if n.get('res') == 'F'} - {n['npp'] for n in x.get('npp') or [] if n.get('res') == 'W'})
    return [t for t in ('đóng thầu ' + dd(x['close']) + ', trong tuần' if x.get('wk') else '', ', '.join(lose) + ' dự, không trúng' if lose else '', 'kết quả đăng ' + dd(x['day']) + ', nay mới tải được' if x.get('late') else '') if t]


def oth_table(L, REL, cap=20):
    """gói có kết quả mà hàng MANI không trúng: gói · hãng trúng theo loại hàng · giá trị ước tính"""
    def cells(x):
        G = REL.get(x['b']) or []; out = []
        for t, B in (NR.by_brand(G) if G else [])[:4]: out.append(K.mute(t) + '<br>' + H(cut(', '.join(b for b, _ in B if b != NR.NOBRAND) or 'hồ sơ không ghi hãng', 90)))
        return [pkg_cell(x['inv'], x['name'], x['no'], pu(x['no'], 'hh') or x.get('page') or x['link'], ' · '.join((['phê duyệt ' + dd(x['appr'])] if x.get('appr') else []) + kq_note(x)), specs_of(G) or specs_of([{'grp': g} for g in x.get('grp') or []])),
                '<br>'.join(out) or K.mute(', '.join(x.get('grp') or []) or '—'), est_txt(x.get('usd')) or K.mute('chưa tính được')]
    L = sorted(L, key=lambda x: 1 if x.get('late') else 0); wk = [x for x in L if not x.get('late')]; old = [x for x in L if x.get('late')][:max(0, cap - len(wk))]
    rows = ([{'band': f'<b>Đăng kết quả trong tuần · {len(wk)} gói</b>'}] if wk and old else []) + [cells(x) for x in wk[:cap]] + ([{'band': f'<b>Đăng trước đó, nay mới tải được · {len(L) - len(wk)} gói</b>'}] if old else []) + [cells(x) for x in old]
    if len(L) > cap: rows.append({'band': K.mute(f'và {len(L) - cap} gói khác trong file Excel đính kèm')})
    return K.table(['Chủ đầu tư · gói', 'Hãng trúng theo loại hàng', 'Ước tính MMH'], rows, widths=[340, 255, 105], first_bold=False, right={2})


def won_table(P, cap=14, KQ=None):
    """25/12/2026 (người dùng: "4 gói thầu trên là gói nào… phải ghi tên gói thầu, số thông báo mời thầu, hyperlink vào số thông báo"): mỗi gói 1 dải tên gói, bên dưới là hãng trúng
    theo loại hàng của ĐÚNG gói đó; hàng MANI tô kem, có mã sản phẩm. Thay cho 2 bảng rời trước đây."""
    rows = []
    for no, G in P:
        g0 = G[0]; M = [g for g in G if g['mani']]
        rows.append({'band': pkg_cell(g0['inv'], pk_name(no) or 'Gói thầu', no, pu(no, 'hh'), 'phê duyệt ' + dd(g0['appr']), specs_of(G))
                     + f"<br>MANI trúng {len(M)} mặt hàng, {NR.vnd(sum(g['amt'] or 0 for g in M))} đ" * bool(M) + ('' if M else '<br>' + K.mute('Hồ sơ không ghi hãng MANI ở mặt hàng nào'))
                     + ''.join('<br>' + K.mute(t[:1].upper() + t[1:]) for t in kq_note((KQ or {}).get(no) or {}))})
        n = 0; tot = sum(len(L) for _, L in NR.by_brand(G))
        for t, L in NR.by_brand([dict(g, grp=g['grp'] or ('NK-COMPOSITE' if re.search(r'trám răng|composite', unicodedata.normalize('NFC', g['name']), re.I) else '')) for g in G]):
            L = L[:max(0, cap - n)]
            for i, (b, gs) in enumerate(L):
                n += 1; mani = b == 'MANI'
                it = [H(cut(g['name'], 70)) + (f" × {NR.qty_txt(g['qty'], g['unit'])}" if g['qty'] else '') + (('<br>' + K.mute('Mã ' + cut(g['code'], 60))) if mani and g.get('code') else '') for g in gs[:6 if mani else 2]]
                if len(gs) > len(it): it.append(K.mute(f'và {len(gs) - len(it)} mặt hàng khác'))
                w = list(dict.fromkeys(g['win'] for g in gs if g['win'])); a = sum(g['amt'] or 0 for g in gs)
                rows.append([(H(t), len(L)) if not i else None, 'MANI' if mani else H(b) if b != NR.NOBRAND else K.mute('không ghi hãng'), '<br>'.join(it), NR.vnd(a) if a else '—',
                             '<br>'.join(H(co(x)) + (' ' + K.mute(f'(nhà phân phối {NR.npp_of(x)})') if NR.npp_of(x) else '') for x in w[:2]) + (K.mute(f'<br>và {len(w) - 2} nhà thầu', raw=True) if len(w) > 2 else '')])
        if tot > n: rows.append({'band': K.mute(f'và {tot - n} dòng khác của gói này trong file Excel')})
    return K.table(['Loại hàng', 'Hãng trúng', 'Mặt hàng · số lượng', 'Thành tiền (đ)', 'Nhà thầu trúng'], rows, widths=[105, 105, 240, 95, 155], first_bold=False, right={3},
                   hl=lambda r: r[1] == 'MANI')


def build(d, PEND=None, SUM=None, outdir='', DANEU=(), FUP=None):
    """25/12/2026 (người dùng): 1 kế hoạch lựa chọn nhà thầu mới trong tuần ⇒ 2 hồ sơ mời thầu mới ⇒ 3 đã đóng thầu, chờ kết quả (đóng trong tuần · đóng trước đó; nhà phân phối có dự · không dự) ⇒ 4 có kết quả trong tuần, theo từng gói
    ⇒ 5 follow up thầu (30/12/2026: Sales cập nhật trong tuần, chưa cập nhật) ⇒ doanh số (thanh ngang tổng dung lượng, 2 biểu đồ tròn, theo Sales, theo nhóm sản phẩm) ⇒ 6 nhà phân phối đang cung cấp. Trả (tiêu đề, HTML, [(cid, ảnh)]).
    28/12/2026 (người dùng: bỏ bớt nội dung lặp): DANEU = gói NPP không dự đã nêu ở email thứ Sáu trước ⇒ chỉ đếm, danh sách ở file Excel; bảng tổng vẫn tính đủ. Gói NPP CÓ dự vẫn liệt kê hết mỗi tuần.
    04/12/2026 vẫn giữ: chỉ gói ĐÃ đọc được dữ liệu (kế hoạch / hồ sơ mời thầu có dòng danh mục · đã đóng thầu có bảng nhà thầu · NPP dự có mặt hàng)."""
    PEND = PEND or {}
    bare = lambda no: re.sub(r'-\d+$', '', str(no or '').upper())
    KH = [x for x in d['pkgs'] if x['type'] == 'khmt' and x.get('hits')]
    TB = [x for x in d['pkgs'] if x['type'] == 'tbmt' and x.get('hits') and not (x.get('close') and x['close'][:10] <= d['to'][:10])]     # đăng và đóng thầu ngay trong tuần ⇒ nằm ở nhóm chờ kết quả / có kết quả
    MO = (d.get('mo') or []) + (d.get('mo0') or [])
    PR = [r for r in part_rows(d, PEND) if r['items']]
    have = {r['x']['b'] for r in PR}
    oth = {}
    def seen_bid(x):
        if x.get('npp') or x.get('pend'): return x
        y, oth[bare(x['no'])] = bid_npp(x); return y or x
    MO = [seen_bid(x) for x in MO]
    MOd = [x for x in MO if (x.get('npp') or x.get('pend')) and bare(x['no']) not in have and (x.get('bid') or {}).get('lots')]
    PR += [r for r in part_rows({'part': [dict(x, b=bare(x['no']), page=(x.get('src') or {}).get('page') or '') for x in MOd]}, PEND) if r['items']]
    PRc, PRo = [r for r in PR if is_closed(r['x'])], [r for r in PR if not is_closed(r['x'])]
    PRo = [r for r in PRo if r['x']['b'] not in {bare(x['no']) for x in TB}]     # gói mới trong tuần đã có ở mục hồ sơ mời thầu
    NOa = [x for x in MO if not (x.get('npp') or x.get('pend')) and x.get('lines') and bare(x['no']) not in {r['x']['b'] for r in PR}]
    NO, NB = [x for x in NOa if (x.get('bid') or {}).get('lots')], [x for x in NOa if not (x.get('bid') or {}).get('lots')]      # NB: chưa có biên bản mở thầu
    ALLW = d.get('wonAll') or d.get('won') or []
    KQ = d['kq'] if 'kq' in d else [dict(b=no, no=no, name=pk_name(no), inv=G[0]['inv'], prov=G[0]['prov'], day=G[0]['appr'], appr=G[0]['appr'], mani=sum(1 for g in G if g['mani']), usd=0, usdM=0, npp=[], link='') for no, G in won_pkgs(ALLW)] if NR else []
    KQb = {x['b']: x for x in KQ}
    WP = [(no, G) for no, G in won_pkgs(ALLW) if any(g['mani'] for g in G)] if NR else []
    OT = [x for x in KQ if x['b'] not in {no for no, _ in WP} and not x.get('nodata')]
    ND = [x for x in KQ if x.get('nodata')]
    OTK = lambda x: (0 if x.get('npp') else 1, -(x.get('usd') or 0))
    KH.sort(key=lambda x: (x.get('late') or 0, spec_key(x), -int((x.get('day') or '0').replace('-', '')), x['inv']))
    TB.sort(key=lambda x: (0 if bare(x['no']) in PEND else 1, x.get('late') or 0, spec_key(x), x.get('close') or '9'))
    NO.sort(key=lambda x: (0, spec_key(x), x.get('close') or '') if in_week(x, d) else (1, -est_of(x), x.get('close') or ''))
    wkn = lambda L: [x for x in L if in_week(x.get('x') or x, d)]
    ev = lambda L: sum(r['mmh'] if 'mmh' in r else est_of(r) for r in L)
    W3 = [('Nhà phân phối của MMH có dự', PRc), ('Nhà phân phối của MMH không dự', NO), ('Chưa có biên bản mở thầu, chưa rõ có dự', NB)]
    WAIT = PRc + NO + NB; ww = wkn(WAIT)
    late = lambda L: f"gồm {sum(1 for x in L if x.get('late'))} gói đăng tuần trước, nay mới đọc được" if any(x.get('late') for x in L) else ''
    manip = [x for x in KQ if x.get('mani')]; nl = sum(1 for x in KQ if x.get('late')); WP.sort(key=lambda p: 1 if (KQb.get(p[0]) or {}).get('late') else 0)     # đăng kết quả trong tuần xếp trước
    has = lambda L: sum(1 for x in L if (x['mmh'] if 'mmh' in x else x.get('usd') if 'usd' in x else est_of(x)))
    totn, totk = len(KH) + len(TB) + len(WAIT) + len(KQ), has(KH) + has(TB) + has(WAIT) + has(KQ)
    build.nos = {'kh': [x['no'] for x in KH], 'tb': [x['no'] for x in d['pkgs'] if x['type'] == 'tbmt' and x.get('hits')], 'kq': [x['b'] for x in KQ if not x.get('nodata')]}

    # 28/12/2026: gói IN trong thân thư ⇒ tiêu đề ẩn X-MMH-Items (sent_log.py) ⇒ email sáng thứ Bảy, thứ Hai không báo lại
    build.hdr = ' '.join(dict.fromkeys(f'{k}:{bare(x)}' for k, L in (('kh', [x['no'] for x in KH[:40]]), ('tb', [x['no'] for x in TB[:60]]), ('kq', [no for no, _ in WP] + [x['b'] for x in sorted(OT, key=OTK)[:20]]), ('khong', [x['no'] for x in NO])) for x in L))
    pl = lambda L: sum(plan_of(r.get('x') or r) for r in L)
    np_ = lambda L: sum(1 for r in L if plan_of(r.get('x') or r))
    note = lambda L, t='': '\n'.join(z for z in ('giá kế hoạch ' + money(pl(L)) + (f' ({np_(L)} gói có giá)' if np_(L) < len(L) else '') if pl(L) else '', t) if z)
    rows = [K.p('Dear all,'), K.p(f'Hệ thống Theo dõi thầu thông báo tổng hợp thầu tuần <b>{dd(d["from"])} – {dd(d["to"])}</b>:'),
            K.stats([('Kế hoạch mới', f'{len(KH)} gói', note(KH, late(KH)), est_txt(ev(KH))), ('Hồ sơ mời thầu mới', f'{len(TB)} gói', note(TB, late(TB)), est_txt(ev(TB))),
                     ('Đã đóng thầu, chờ kết quả', f'{len(WAIT)} gói', note(WAIT, f'{len(ww)} gói đóng trong tuần, {len(WAIT) - len(ww)} gói đóng trước đó'), est_txt(ev(WAIT))),
                     ('Có kết quả', f'{len(KQ)} gói', f'MANI trúng {len(manip)} gói' + (f", ≈ {usd(sum(x.get('usdM') or 0 for x in manip))}" if any(x.get('usdM') for x in manip) else '') + (f'\n{len(KQ) - nl} gói đăng kết quả trong tuần, {nl} gói đăng trước đó, nay mới tải được' if nl else '\nđăng kết quả trong tuần'), est_txt(sum(x.get('usd') or 0 for x in KQ)))])]
    if totk: rows.append(K.foot(f'≈ Giá trị ước tính: số lượng các mặt hàng cùng nhóm sản phẩm MMH × giá bán trung bình của MMH. Giá kế hoạch chỉ tính các mặt hàng đó, lấy từ quyết định kế hoạch, hồ sơ mời thầu hoặc suy từ bảo đảm dự thầu; giá MANI để so là giá thấp nhất cho bệnh viện công. Ước tính được {totk}/{totn} gói, gói còn lại hồ sơ chưa đọc được số lượng.'))
    n = 0
    if KH:
        n += 1
        rows += [K.h(n, f'Kế hoạch lựa chọn nhà thầu mới trong tuần · {len(KH)} gói'),
                 K.table(['Chủ đầu tư · gói', 'Sản phẩm trong kế hoạch', 'Giá trị'],
                         [[pkg_cell(x['inv'], x['name'], x['no'], main_url(x), dd(x['day']) + (' · giá gói ' + money(x['price']) if x.get('price') else '') + (', nay mới đọc được hồ sơ' if x.get('late') else ''), specs_of(x['hits'])) + jl_of(x), goods_cell(x['hits'], 8), money_cell(x)] for x in KH[:40]],
                         widths=[290, 285, 125], first_bold=False, right=set())]
        if len(KH) > 40: rows.append(K.p(K.mute(f'và {len(KH) - 40} gói khác trong file Excel đính kèm.')))
    if TB or PRo:
        n += 1
        rows.append(K.h(n, f'Hồ sơ mời thầu mới trong tuần · {len(TB)} gói'))
        if TB:
            rows.append(K.table(['Chủ đầu tư · gói', 'Mặt hàng · số lượng', 'Cấu hình', 'Nhà phân phối của MMH'],
                [[pkg_cell(x['inv'], x['name'], x['no'], main_url(x), ' · '.join(t for t in ('đóng thầu ' + dd(x['close']) if x.get('close') else '', 'giá gói ' + money(x['price']) if x.get('price') else '', 'đăng ' + dd(x['day']) + ', nay mới đọc được hồ sơ' if x.get('late') else '') if t), specs_of(x['hits'])) + jl_of(x),
                  goods_cell(x['hits'], 6) + ('<br>' + money_cell(x) if plan_of(x) or est_of(x) else ''), ev_txt(x['hits']), npp_pre(x, PEND)] for x in TB[:60]], widths=[240, 200, 150, 110], first_bold=False, right=set()))
            if len(TB) > 60: rows.append(K.p(K.mute(f'và {len(TB) - 60} gói khác trong file Excel đính kèm.')))
        if PRo: rows += [K.sub(f'Ra hồ sơ từ trước, nhà phân phối của MMH đang dự, chưa đóng thầu · {len(PRo)} gói'), part_table(PRo)]
    if WAIT:
        n += 1
        c = lambda L: f"{len(L)} gói" + (f"<br>{K.mute(est_txt(ev(L)))}" if ev(L) else '') if L else '—'
        rows += [K.h(n, f'Đã đóng thầu, chờ kết quả · {len(WAIT)} gói'),
                 K.table(['', 'Đóng trong tuần', 'Đóng trước đó', 'Cộng'],
                         [[H(t), c(wkn(L)), c([x for x in L if x not in wkn(L)]), c(L)] for t, L in W3 if L] + [['<b>Cộng</b>', c(ww), c([x for x in WAIT if x not in ww]), f'<b>{c(WAIT)}</b>']],
                         widths=[310, 130, 130, 130], first_bold=False, right={1, 2, 3}),
                 K.foot('Đóng trước đó: trong 4 tháng gần nhất, muasamcong chưa đăng kết quả.')]
        m = 0
        if PRc:
            m += 1
            rows += [K.sub(f'{n}.{m} Nhà phân phối của MMH có dự · {len(PRc)} gói'),
                     K.p(f"Giá trị dự thầu {usd(sum(r['val'] for r in PRc))}, doanh số MMH nếu trúng <b>{usd(sum(r['mmh'] for r in PRc))}</b>, trong đó gói khả năng khá trở lên <b>{usd(sum(r['mmh'] for r in PRc if r['tone'] == 'ok'))}</b>."),
                     part_table(PRc, d)]
        if NO:
            m += 1
            cells = lambda x: [pkg_cell(x['inv'], x['name'], x['no'], pu(x['no'], 'mo') or (x.get('src') or {}).get('page') or x['link'], 'đóng thầu ' + dd(x['close']), specs_of(x.get('lines'))),
                               goods_cell(x.get('lines'), 4) + ('<br>' + money_cell(x) if plan_of(x) or est_of(x) else ''), bidders_txt(x) + (f"<br>{K.mute(', '.join(oth[bare(x['no'])]) + ' dự phần hàng khác')}" if oth.get(bare(x['no'])) else '')]
            old = [x for x in NO if not in_week(x, d)]; moi = [x for x in old if bare(x['no']) not in DANEU]; cu = len(old) - len(moi)
            rows.append(K.sub(f'{n}.{m} Nhà phân phối của MMH không dự · {len(NO)} gói', 'warn'))
            if wkn(NO) or moi:
                rows.append(K.table(['Chủ đầu tư · gói', 'Mặt hàng cùng nhóm sản phẩm MMH', 'Nhà thầu tham dự'], banded(wkn(NO)[:40], moi, cells, 15, 'Đóng thầu trước đó, nay mới có biên bản' if cu else 'Đóng thầu trước đó, vẫn chưa có kết quả'), widths=[280, 240, 180], first_bold=False, right=set()))
            if cu: rows.append(K.p(K.mute(f'{cu} gói đóng thầu trước đó đã nêu ở email các tuần trước, chưa có kết quả: xem sheet "Chờ kết quả" trong file Excel đính kèm.')))
        if NB: rows.append(K.p(K.mute(f'{len(NB)} gói chưa có biên bản mở thầu: xem danh sách trong file Excel, hệ thống tự cập nhật khi biên bản được đăng.')))
    if KQ:
        n += 1
        rows.append(K.h(n, f'Có kết quả · {len(KQ)} gói' if nl else f'Có kết quả trong tuần · {len(KQ)} gói'))
        if WP: rows += [K.sub(f'Hàng MANI trúng · {len(WP)} gói'), K.p(K.mute('Chỉ các loại hàng cùng nhóm sản phẩm MMH. Dòng tô vàng là hàng MANI.')), won_table(WP, KQ=KQb)]
        if OT:
            OT.sort(key=OTK); RL = {}
            for g in ALLW: RL.setdefault(g['no'], []).append(g)
            rows += [K.sub(f'Hãng khác trúng · {len(OT)} gói', 'warn'), oth_table(OT, RL)]
        if ND: rows.append(K.p(f'{len(ND)} gói nhà phân phối của MMH dự vừa đăng kết quả, hệ thống đang tải danh sách hàng trúng: ' + ', '.join(f"{H(nice(x['inv']))} {K.link(x.get('page') or x['link'], x['no'])}" for x in ND[:8]) + '.'))
    if FUP:
        fr = FL.section(FUP, d, n + 1)
        if fr: n += 1; rows += fr
    OV, imgs = RS.overview(SUM, n + 1, outdir)
    if OV:
        n += 1
        rows += OV + RS.sales_table(SUM) + RS.group_table(SUM)
    sp = RS.supply_all(SUM, n + 1, co)
    if sp: n += 1; rows += sp
    rows.append(K.sign())
    build.empty = not (KQ or PR or NO or TB or KH)
    subj = f'[Thầu] Tổng hợp tuần {dd(d["from"])} – {dd(d["to"])} · {len(KH)} kế hoạch mới · {len(TB)} hồ sơ mời thầu mới · {len(WAIT)} chờ kết quả · {len(KQ)} có kết quả'
    return subj, K.doc(rows), imgs


def excel(d, path, SUM=None, PEND=None, FUP=None):
    PEND = PEND or {}
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill
    except Exception:
        return None
    wb = Workbook(); ws = wb.active; ws.title = 'Gói trong tuần'
    head = ['Chuyên khoa', 'Loại sản phẩm', 'Mức khớp', 'Khớp ở', 'Từ khoá / trích', 'Nhóm chủ đầu tư', 'PIC', 'Chủ đầu tư', 'Tỉnh', 'Bước', 'Số', 'Tên gói', 'Ngày đăng',
            'Giá gói (đ)', 'Đóng thầu', 'HSMT', 'Đã báo trong tuần', 'Hồ sơ', 'Trang gói muasamcong', 'Tender Map', 'Số lượng', 'Đơn vị', 'Đơn giá kế hoạch (đ)', 'Thành tiền kế hoạch (đ)', 'Ước tính MMH (USD, ghi ở dòng đầu của gói)', 'Đăng tuần trước, nay mới đọc được']
    ws.append(head)
    for x in [y for y in d['pkgs'] if y.get('hits')]:
        pic = ', '.join(sorted({c.get('pic') or '' for c in x.get('cust') or [] if c.get('pic')}))
        for i, h in enumerate(x['hits']):
            ws.append([h['spec'], h['grp'], 'Quy tắc' if h['lv'] == 'rule' else 'Từ khoá', h['where'], h.get('snip') or h.get('kw') or '', TAG[x['tag']], pic,
                       x['inv'], x['prov'], x['stage'], x['no'], x['name'], dd(x['day']), x.get('price') or None, dd(x.get('close')), x.get('hsmt') or '', seen_txt(x),
                       h.get('url') or (x.get('src') or {}).get('hsmt') or '', (x.get('src') or {}).get('page') or '', x['link'], *(lambda q: [q.get('q') or None, q.get('u') or '', q.get('pu') or None, q.get('pt') or None])(h.get('iq') or {}), est_of(x) or None if not i else None, 'x' if x.get('late') else ''])
    MO = (d.get('mo') or []) + (d.get('mo0') or []); hv = {x['no'].split('-')[0] for x in MO}
    MO = MO + [x for x in d.get('part') or [] if is_closed(x) and x['b'] not in hv]     # gói nhà phân phối của MMH dự mà hồ sơ chưa đọc được danh mục
    if MO:
        w3 = wb.create_sheet('Chờ kết quả')
        w3.append(['Chủ đầu tư', 'Tỉnh', 'Số TBMT', 'Tên gói', 'Đóng thầu', 'Giá gói (đ)', 'NPP của MMH dự', 'Số nhà thầu', 'Mặt hàng cùng nhóm sản phẩm MMH', 'Trang gói', 'Đóng trong tuần', 'Ước tính MMH (USD)', 'Giá kế hoạch các mặt hàng đó (đ)'])
        for x in MO:
            w3.append([x['inv'], x['prov'], x['no'], x['name'], dd(x['close']), x.get('price') or None, ', '.join(sorted({str(r.get('npp')) for r in x.get('npp') or []} | set((PEND.get(x['no'].split('-')[0]) or {}).get('npp') or []))),
                       (x.get('bid') or {}).get('n') or None, '; '.join((l.get('grp') or '') + (' · ' + l['item'] if l.get('item') else '') for l in x.get('lines') or []),
                       (x.get('src') or {}).get('page') or x['link'], 'x' if in_week(x, d) else '', est_of(x) or None, plan_of(x) or None])
    if d.get('kq'):
        w8 = wb.create_sheet('Có kết quả trong tuần')
        w8.append(['Chủ đầu tư', 'Tỉnh', 'Số TBMT', 'Tên gói', 'Đăng kết quả', 'Ngày phê duyệt', 'Đóng thầu', 'Nhóm sản phẩm', 'Mặt hàng MANI trúng', 'Nhà phân phối MMH', 'Ước tính MMH cả gói (USD)', 'Phần MANI trúng (USD)', 'Trang gói'])
        for x in d['kq']:
            w8.append([x['inv'], x['prov'], x['no'], x['name'], dd(x['day']), dd(x.get('appr')), dd(x.get('close')), ', '.join(x.get('grp') or []), x.get('mani') or None,
                       ', '.join(f"{n['npp']} {'trúng' if n['res'] == 'W' else 'không trúng'}" for n in x.get('npp') or []), x.get('usd') or None, x.get('usdM') or None, x.get('page') or x['link']])
    if d.get('won'):
        w4 = wb.create_sheet('Hàng MANI trúng thầu')
        w4.append(['Chuyên khoa', 'Chủ đầu tư', 'Tỉnh', 'Số TBMT', 'Ngày phê duyệt', 'Phần', 'Mặt hàng trúng thầu', 'Mã sản phẩm (ký mã hiệu)', 'Hãng', 'ĐVT', 'Số lượng', 'Đơn giá (đ)', 'Thành tiền (đ)', 'Nhà thầu trúng', 'NPP / đại lý MMH'])
        for g in d['won']:
            w4.append([g['spec'], g['inv'], g['prov'], g['no'], dd(g['appr']), g['lot'], g['name'], g['code'], NR.goods_brand(g), g['unit'], g['qty'] or None, g['price'] or None, g['amt'] or None, g['win'], g['npp']])
    if d.get('wonAll'):     # 25/12/2026: hãng trúng của từng gói (thân email chỉ in tối đa 14 dòng / gói)
        w5 = wb.create_sheet('Kết quả theo gói')
        w5.append(['Số TBMT', 'Tên gói', 'Chủ đầu tư', 'Tỉnh', 'Ngày phê duyệt', 'Chuyên khoa', 'Loại hàng', 'Hãng trúng', 'Phần', 'Mặt hàng trúng thầu', 'Mã sản phẩm (ký mã hiệu)', 'ĐVT', 'Số lượng', 'Đơn giá (đ)', 'Thành tiền (đ)', 'Nhà thầu trúng', 'Nhà phân phối MMH'])
        for no, G in won_pkgs(d['wonAll']):
            for g in G:
                w5.append([no, pk_name(no), g['inv'], g['prov'], dd(g['appr']), g['spec'], NR.GNAME.get(g['grp'], ''), NR.std_brand(g), g['lot'], g['name'], g['code'], g['unit'], g['qty'] or None, g['price'] or None, g['amt'] or None, g['win'], g['npp']])
    # 25/12/2026 (người dùng: "bấm vào doanh số của Viet Ha nó lại ra cái gì"): con số trong email không còn link ⇒ tra ở đây: lọc cột Sales + Loại là ra từng tỉnh, từng nhóm sản phẩm
    L = [(l, S) for l, S in (SUM or {}).items() if S and S.get('rev')]
    if any(S['rev'].get('cells') for _, S in L):
        w6 = wb.create_sheet('Doanh số chi tiết'); fy = L[0][1].get('fy', ''); pv = RS.prev_fy(fy)
        N6 = {'cf': ('MANI đang cung cấp', f'chuyển tiếp từ {pv}'), 'nc': ('MANI đang cung cấp', f'trúng trong {fy}, chuyển từ hãng khác'), 'nr': ('MANI đang cung cấp', f'trúng trong {fy}, MANI trúng lại'),
              'nf': ('MANI đang cung cấp', f'trúng trong {fy}, chưa có lịch sử thầu'), 'bid': ('Đã ra hồ sơ', 'nhà phân phối của MMH đang dự'), 'po': ('Đã ra hồ sơ', 'đang mời thầu'), 'pu': ('Đã ra hồ sơ', 'đang chấm thầu'),
              'pd': ('Đã ra hồ sơ', 'chưa xác nhận được danh mục'), 'exp': ('Chưa ra hồ sơ', 'Sales đã cập nhật'), 'no': ('Chưa ra hồ sơ', 'Sales chưa cập nhật')}
        w6.append(['Chuyên khoa', 'Sales', 'Nhóm', 'Loại', 'Tỉnh', 'Nhóm sản phẩm', f'Doanh số MMH trong {fy} (USD)', 'Số bệnh viện'])
        for l, S in L:
            gn = S['rev'].get('gname') or {}
            for c in sorted((c for c in S['rev'].get('cells') or [] if c[3] in N6), key=lambda c: (str(c[1]), list(N6).index(c[3]), -c[4])):
                w6.append([RS.LINE_NAME[l], c[1], *N6[c[3]], c[0], gn.get(c[2], c[2]), round(c[4]), c[5]])
    if any(S['rev'].get('sup') for _, S in L):
        w7 = wb.create_sheet('Nhà phân phối cung cấp')
        w7.append(['Chuyên khoa', 'Nhà phân phối, nhà thầu', 'Nhà phân phối của MMH', 'Gói đang hiệu lực', 'Bệnh viện', 'Doanh số MMH trong ' + str(L[0][1].get('fy', '')) + ' (USD)', 'Gói hết hạn ≤ 6 tháng'])
        for l, S in L:
            for x in S['rev'].get('sup') or []: w7.append([RS.LINE_NAME[l], x[0], 'x' if x[1] else '', x[6], x[3], round(x[4]), x[5]])
    if FUP: FL.excel(wb, FUP)
    for w in wb.worksheets:
        for c in w[1]: c.font = Font(bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor='2C4A5E')
        for i, c in enumerate(w[1], 1): w.column_dimensions[c.column_letter].width = 44 if re.search(r'Tên gói|Mặt hàng|Từ khoá|Chủ đầu tư|Nhà thầu trúng|nhà thầu$|^Bệnh viện$|Nội dung gần nhất|Kế hoạch, lý do|Kết luận', str(c.value)) else 18
        w.freeze_panes = 'A2'; w.auto_filter.ref = w.dimensions
    wb.save(path); return path


def week_data(q):
    """26/12/2026: máy chủ tính cả tuần trong 1 lượt mất hơn 5 phút (Google dừng ở 6 phút) ⇒ gọi 4 phần, 2 phần cùng lúc. Phần npp / kq lỗi ⇒ dừng, không gửi email thiếu nhóm."""
    def one(k):
        t = time.time(); r = post({**q, 'part': k}); print(f"  botWeek {k}: {time.time() - t:.0f}s · máy chủ {r.get('ms')} ms · {'ok' if r.get('ok') else r.get('error')} · {json.dumps(r.get('prof') or [], ensure_ascii=False)}", flush=True); return r
    with ThreadPoolExecutor(max_workers=2) as ex: R = list(ex.map(one, ('pk', 'mo', 'kq', 'npp')))
    bad = next((r for r in R if not r.get('ok')), None)
    if bad: return bad
    d = R[0]
    for r, ks in zip(R[1:], (('mo', 'mo0'), ('kq',), ('part',))):
        d.update({k: r.get(k) or [] for k in ks}); d['stat'].update({k: v for k, v in (r.get('stat') or {}).items() if k in ks + ('kqErr', 'partErr')})
    d['ms'] = sum(r.get('ms') or 0 for r in R)
    err = {k: d['stat'][k] for k in ('kqErr', 'partErr') if d['stat'].get(k)}
    return {'ok': False, 'error': json.dumps(err, ensure_ascii=False)} if err else d


def extended(d):
    """26/12/2026: gói GIA HẠN (thông báo mời thầu mới có giờ đóng thầu sau tuần báo cáo) ⇒ chưa đóng thầu: bỏ khỏi nhóm chờ kết quả, gói NPP dự dùng giờ đóng thầu mới. Trả danh sách số TBMT."""
    b = lambda no: re.sub(r'-\d+$', '', str(no or '').upper()); N = {}
    for x in d.get('pkgs') or []:
        c = str(x.get('close') or '')
        if x['type'] == 'tbmt' and x.get('hits') and c[:10] > d['to'][:10]: N[b(x['no'])] = max(c, N.get(b(x['no']), ''))
    hit = {b(x['no']) for k in ('mo', 'mo0') for x in d.get(k) or [] if b(x['no']) in N}
    for k in ('mo', 'mo0'): d[k] = [x for x in d.get(k) or [] if b(x['no']) not in N]
    for x in d.get('part') or []:
        if x.get('b') in N and str(x.get('close') or '') < N[x['b']]: x['close'] = N[x['b']]; hit.add(x['b'])
    return sorted(hit)


def only_mails(d, names):
    """mode send (26/12/2026): chỉ gửi cho những người ghi ở ô to, lấy email trong danh sách nhận của tuần. Không khớp chắc chắn ⇒ None (không gửi)."""
    M = {}
    for ns, ms in ((d.get('toNames') or [], d.get('toMails') or []), (d.get('ccNames') or [], d.get('ccMails') or [])):
        i = 0
        for n in ns:
            if i >= len(ms): return None
            loc = ms[i].split('@')[0]; M[n] = []
            while i < len(ms) and ms[i].split('@')[0] == loc: M[n].append(ms[i].lower()); i += 1
        if i != len(ms): return None
    return [M[n] for n in names] if names and all(M.get(n) for n in names) else None


def main():
    if not KEY: print('::error::Thiếu WT_BOT_KEY'); return 1
    if MODE == 'live':                                   # 11/12/2026: lượt cron trễ sang đêm / sang thứ Bảy ⇒ bỏ (chỉ gửi thứ Sáu 16:30–21:30)
        late = notify_mail.late_cron('16:30', '21:30', {4})
        if late: print(late); return 0
    W = wins(); print('Chủ đầu tư có lịch sử MANI trúng (file NPP + KQTT):', len(W))
    try: PEND = pend_npp()
    except Exception as e: print('Lỗi đọc file thầu NPP:', e); PEND = {}
    q = {'action': 'botWeek', 'wins': W, 'pend': sorted(PEND)}
    if os.environ.get('TW_FROM') and os.environ.get('TW_TO'): q.update(**{'from': os.environ['TW_FROM'], 'to': os.environ['TW_TO']})
    if MODE == 'test': q['testTo'] = TEST_TO
    d = week_data(q)
    if not d.get('ok'): print('::error::' + str(d.get('error'))); return 1
    print(f"Tuần {d['from']} → {d['to']}: {len(d['pkgs'])} gói (+{d.get('more', 0)}) · vật tư KH chưa đọc HSMT {len(d.get('vt') or [])} · {d.get('stat')} · {d.get('ms')} ms")
    if MODE == 'live' and d.get('sent') and not FORCE: print('Tuần này đã gửi lúc', d['sent'], '— bỏ qua.'); return 0
    OUT.mkdir(exist_ok=True)
    print('Gói gia hạn, chưa đóng thầu:', len(extended(d)))
    print('Gói NPP của MMH đang dự (file NPP):', len(PEND), '· đang dự (gộp):', len(d.get('part') or []), '· đóng thầu trong tuần:', len(d.get('mo') or []))
    try: d['won'] = won_goods(d)
    except Exception as e: print('Lỗi đọc hàng MANI trúng:', e); d['won'] = []
    print('Có kết quả trong tuần:', len(d.get('kq') or []), 'gói · hàng MANI trúng:', len(d['won']), 'mặt hàng · đóng trước đó, chờ kết quả:', len(d.get('mo0') or []))
    if not d['pkgs'] and not d.get('mo') and not d.get('part') and not d['won']:
        print('Không có gói nào trong tuần — không gửi.'); return 0
    try:
        PH.update(NR.load_hits({NR.bare(n) for n in [g['no'] for g in d['won']] + [x['b'] for x in d.get('part') or []] + [x['no'] for x in (d.get('mo') or []) + (d.get('mo0') or []) + (d.get('kq') or [])]}) if NR else {})
    except Exception as e: print('Không đọc được hồ sơ gói:', e)
    LR.load(post, [g['no'] for g in d['won']] + [x.get('b') or x['no'] for k in ('part', 'mo', 'mo0', 'kq', 'pkgs') for x in d.get(k) or []])
    with ThreadPoolExecutor(2) as ex: SUM = dict(zip(('surg', 'dent'), ex.map(lambda l: RS.fetch(post, l), ('surg', 'dent'))))     # 26/12/2026: 2 chuyên khoa cùng lúc (126 + 79 giây nếu lần lượt)
    print('botSum:', {l: (bool(v and v.get('rev')), (v or {}).get('stagesErr')) for l, v in SUM.items()})
    DANEU = set()
    if notify_mail.ready():
        try: import sent_log as SL; DANEU = {n for n, day in SL.load(130)['week'].items() if day < d['to'][:10]}      # chỉ email của các tuần TRƯỚC (bản cập nhật cùng tuần vẫn đủ gói)
        except Exception as e: print('::warning::Không đọc được sổ đã gửi, liệt kê đủ gói như cũ:', type(e).__name__)
    try: FUP = FL.fetch()
    except Exception as e: FUP = {}; print('::warning::Follow up thầu lỗi:', type(e).__name__)
    subj, body, imgs = build(d, PEND, SUM, str(OUT), DANEU, FUP)
    print('Gói NPP không dự đã nêu ở email thứ Sáu trước (chỉ đếm, không liệt kê lại):', len(DANEU))
    print(JL.dem())
    if MODE == 'send' and d.get('sent'):                 # tuần này đã có email gửi mọi người ⇒ ghi rõ đây là bản cập nhật
        at = re.search(r'(\d{4})-(\d\d)-(\d\d)', str(d['sent'])); ng = f' ngày {at[3]}/{at[2]}/{at[1]}' if at else ''
        a, b = subj.split(' · ', 1); subj = f'{a} (bản cập nhật) · {b}'
        body = body.replace(K.p('Dear all,'), K.p('Dear all,') + K.p(f'Email này là bản cập nhật, thay cho bản đã gửi{ng}.'), 1)
    if build.empty:
        print('Không còn gói nào đã đọc được dữ liệu — không gửi.'); return 0
    (OUT / 'weekly.html').write_text('<!-- %s -->\n%s' % (subj, body), encoding='utf-8')
    (OUT / 'data.json').write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
    xl = excel(d, str(OUT / f"Tong_hop_thau_{d['from']}_{d['to']}.xlsx"), SUM, PEND, FUP)
    print('Email:', len(body) // 1024, 'KB ·', len(imgs), 'biểu đồ')
    if MODE == 'dry':
        import collections
        print('dry:', subj)      # kho công khai: chỉ in số đếm (28/12/2026: bỏ danh sách gói + bệnh viện khách hàng), xem mẫu bằng mode=test
        print('HSMT (gói mời thầu có khớp):', dict(collections.Counter(x.get('hsmt') for x in d['pkgs'] if x['type'] == 'tbmt')),
              '· nhóm CĐT:', dict(collections.Counter(x['tag'] for x in d['pkgs'])), '· mức:', dict(collections.Counter(x['lv'] for x in d['pkgs'])))
        print('Vật tư KH MANI chưa đọc HSMT:', dict(collections.Counter(x.get('hsmt') for x in d.get('vt') or [])))
        try: print('Đọc chữ tài liệu (botText):', json.dumps(post({'action': 'botText', 'op': 'errs'}), ensure_ascii=False)[:3000])
        except Exception as e: print('botText lỗi', e)
        return 0
    if not notify_mail.ready(): print('::error::Chưa có mật khẩu ứng dụng mmh.notify (secret NOTIFY_SMTP_PASS) — không gửi.'); return 1
    to = [str(x).lower() for x in d.get('toMails') or []]; cc = [str(x).lower() for x in d.get('ccMails') or []]
    if MODE == 'send':
        N = [x.strip() for x in TEST_TO.split(',') if x.strip()]; L = only_mails(d, N)
        if not L: print('::error::Không khớp được người nhận', N, '— không gửi.'); return 1
        full = set(d.get('toNames') or []) <= set(N)          # gửi đủ mọi Sales ⇒ ghi nhận như thư chính của tuần (tuần sau không báo lại các gói này)
        to, cc, d['toNames'], d['ccNames'] = [m for x in L for m in x], [], N, []
    if not to: print('::error::Không tra được email người nhận', d.get('toNames')); return 1
    notify_mail.send(to, cc, ('[Thử] ' if MODE == 'test' else '') + subj, body, 'Vui lòng xem email ở chế độ HTML.', inline=imgs, attach=[xl] if xl else [],
                     name='(Tổng hợp tuần) Gói thầu có thể có sản phẩm MANI', key='tuan6|' + str(d['to']) if MODE == 'live' and not FORCE else '',
                     headers={'X-MMH-Items': build.hdr} if MODE != 'test' else None)
    mask = lambda e: re.sub(r'^(.{2})[^@]*', r'\1***', e)
    print('Đã gửi tới', ', '.join(d.get('toNames') or []), '(' + ', '.join(mask(x) for x in to) + ') · CC', ', '.join(d.get('ccNames') or []), '(' + ', '.join(mask(x) for x in cc) + ')')
    if MODE == 'live' or (MODE == 'send' and full): post({'action': 'botWeek', 'op': 'mark', 'to': d['to'], 'nos': build.nos})
    return 0


if __name__ == '__main__':
    sys.exit(main())
