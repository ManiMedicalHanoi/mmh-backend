"""Email sáng "Cập nhật thầu" v2 (03/12/2026, người dùng: bảng cũ rối, sâu quá chi tiết, không tách bạch gói đang ở giai đoạn nào).

Bố cục theo email mở thầu: Dear · 1 câu chính · BẢNG TÓM TẮT 4 giai đoạn (số gói + doanh số MMH ước tính) · từng phần riêng:
  1. KẾT QUẢ LỰA CHỌN NHÀ THẦU (mới)          — ai trúng, MANI / NPP của MMH có trúng không, doanh số MMH
  2. GÓI NPP CỦA MMH ĐANG THAM DỰ, CHƯA CÓ KẾT QUẢ — NPP, phần dự, giá dự thầu, doanh số MMH nếu trúng
  3. HỒ SƠ MỜI THẦU (mới)                       — mặt hàng trong HSMT + giá kế hoạch, mã MANI đáp ứng, ngày đóng thầu (bỏ gói NPP của MMH đã dự)
  4. KẾ HOẠCH LỰA CHỌN NHÀ THẦU (mới)          — mặt hàng trong QĐ KHLCNT + giá kế hoạch, mã MANI đáp ứng
(03/12/2026 người dùng chốt thứ tự 1 → 4, cột giá trúng thầu / giá kế hoạch.)
  5. THÔNG BÁO KHÁC (nếu có)                   — nhắc mốc / tự cập nhật Theo dõi thầu, hồ sơ bạn yêu cầu đã tải xong, đổi nhóm khách hàng — 1 dòng
Dữ liệu: tender-info botPicDay (MMH_WatchDay.gs). Mã MANI đáp ứng: npp_report.mani_match (dao / chỉ nhãn khoa, ghim da).
"""
import re, sys, pathlib, datetime
import mailkit as K
import lamro as LR         # 26/12/2026: nhãn "Có n yêu cầu làm rõ HSMT"
import joinlink as JL      # 28/12/2026: link "Cập nhật tham dự" ở gói kế hoạch + đang mời thầu
import revsum as RS        # 05/12/2026: thanh doanh số + gói theo giai đoạn của PIC
import pend_status as PS   # 03/12/2026: tình hình mở thầu (hạng giá, nhà thầu cùng dự) + link thẳng hồ sơ

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'npp'))
try:
    import npp_report as NR   # mani_match, lot_type
except Exception as e:  # thiếu dữ liệu catalogue ⇒ vẫn gửi email, chỉ không có cột mã
    NR = None
    print('::warning::Không nạp được bộ đối chiếu mã MANI:', e)

MAP = 'https://manimedicalhanoi.github.io/Tender-Result/map/'
GTYPE = {'MK-DAO': 'dao', 'MK-CHI': 'chi', 'NG-MANIPLER': 'ghim'}


def esc(s):
    return K.esc(s)


def usd(v):
    v = round(float(v or 0))
    return '{:,}'.format(v).replace(',', '.') if v else '—'


def mil(v):
    v = float(v or 0)
    if not v: return '—'
    m = v / 1e6
    return ('{:,.0f}'.format(m).replace(',', '.') if m >= 1 else '< 1') + ' tr đ'


def dmy(s):
    m = re.match(r'(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2}))?', str(s or ''))
    if not m: return str(s or '')
    return '%s/%s/%s' % (m.group(3), m.group(2), m.group(1)) + (' ' + m.group(4) if m.group(4) else '')


# ── doanh số theo FY: hợp đồng chia đều theo tháng, bắt đầu tháng sau mốc dự kiến (KQ: ngày phê duyệt · đang dự: tháng sau ·
#    HSMT: đóng thầu + 2 tháng · KH: + 3 tháng); không có thời gian thực hiện ⇒ 12 tháng. FY bắt đầu tháng 9, FYxx = năm bắt đầu − 1958.
TODAY = datetime.date.today()
def fy_of(d): return (d.year if d.month >= 9 else d.year - 1) - 1958
FY = fy_of(TODAY)
START = {'kq': 1, 'pend': 1, 'tb': 2, 'kh': 3}


def pdate(s):
    m = re.search(r'(\d{4})-(\d{2})-(\d{2})', str(s or '')) or re.search(r'(\d{2})/(\d{2})/(\d{4})', str(s or ''))
    if not m: return None
    a = m.groups()
    return datetime.date(int(a[0]), int(a[1]), int(a[2])) if len(a[0]) == 4 else datetime.date(int(a[2]), int(a[1]), int(a[0]))


def fy_part(v, x, stage):
    """phần doanh số v rơi vào FY hiện tại"""
    if not v: return 0
    base = pdate(x.get('appr') or x.get('day')) if stage == 'kq' else pdate(x.get('open')) if stage == 'tb' else pdate(x.get('day')) if stage == 'kh' else None
    base = max(base or TODAY, TODAY) if stage != 'kq' else (base or TODAY)
    m = base.month - 1 + START[stage]; st = datetime.date(base.year + m // 12, m % 12 + 1, 1)
    if fy_of(st) != FY: return 0
    dur = max(1, round(float(x.get('dur') or 12)))
    rem = (8 - st.month) % 12 + 1
    return v * min(dur, rem) / dur


def dur_note(x):
    return K.mute(('HĐ %s tháng' % ('{:g}'.format(float(x['dur'])))) if x.get('dur') else 'HĐ ~12 tháng')


RATE = 26000   # tỷ giá cố định (cùng thư NPP mở thầu / kết quả). Người dùng chốt 03/12: mọi số tiền USD, chỉ giá kế hoạch / giá gói / giá dự thầu giữ VND


def usd_u(v_vnd):
    """đơn giá VND ⇒ USD (2 số lẻ)"""
    v = float(v_vnd or 0) / RATE
    if not v: return ''
    return '{:,.2f}'.format(v).replace(',', ' ').replace('.', ',').replace(' ', '.') + ' USD'


def vnd(v):
    v = float(v or 0)
    return ('{:,.0f}'.format(v).replace(',', '.') + ' đ') if v else ''


def qty(v, u):
    v = float(v or 0)
    if not v: return ''
    return ('{:,.0f}'.format(v).replace(',', '.') if v == int(v) else str(v).replace('.', ',')) + (' ' + str(u).lower() if u else '')


def pkg_cell(x, when=''):
    """cột Gói thầu: chủ đầu tư (đậm, link hồ sơ) · tên gói · tỉnh · số · ngày"""
    url = x.get('doc') or x.get('page') or (MAP + '?pk=' + str(x.get('no') or ''))
    tag = ''
    if x.get('scope') == 'cust':
        tag = '<br>' + K.color('Khách hàng của bạn' + (': ' + x['why'] if x.get('why') else ''), 'info', bold=False)
    meta = ' · '.join(t for t in [x.get('prov') or '', x.get('no') or '', when] if t)
    gp = ('<br>' + K.mute('Giá gói: ') + K.b(mil(x['price']))) if x.get('price') and x.get('stage') in ('kh', 'tb') else ''
    jl = JL.link(x.get('no'), x.get('inv'), x.get('prov'), [l.get('code') or l.get('grp') for l in x.get('lines') or []], x.get('open'), x.get('name')) if x.get('stage') in ('kh', 'tb') else ''
    return '<b>%s</b><br>%s<br>%s%s%s%s%s' % (K.link(url, x.get('inv') or '—'), esc((x.get('name') or '')[:140]), K.mute(meta), gp, tag, LR.note(x.get('no')), jl)     # LR: yêu cầu làm rõ HSMT


def more(n, shown):
    return ('<br>' + K.mute('+ %d mặt hàng khác' % (n - shown))) if n > shown else ''


def codes_for(line):
    """mã MANI đáp ứng 1 dòng HSMT (chỉ dao, chỉ khâu nhãn khoa, ghim da) ⇒ {'codes', 'why'} hoặc None (nhóm không đối chiếu mã)"""
    if not NR: return None
    g = str(line.get('code') or '')
    lt = next((v for k, v in GTYPE.items() if g.startswith(k)), '') or NR.lot_type(line.get('t') or '')
    if lt not in ('dao', 'chi', 'ghim'): return None
    try:
        return NR.mani_match(lt, line.get('t') or '', (line.get('snip') or '') + ' ' + (line.get('ctx') or ''))
    except Exception:
        return None


def sec_kq(L):
    rows = []
    for x in L:
        lines = x.get('lines') or []
        items = []
        # 22/12/2026 (người dùng): mặt hàng trúng = tên · mã sản phẩm · hãng · số lượng; hàng MANI trúng hiện đủ, hàng hãng khác tối đa 3 dòng
        nshow = max(3, sum(1 for l in lines if l.get('mani')))
        for l in lines[:nshow]:
            pr = K.b(usd_u(l['price'])) if l.get('price') else ''
            am = (' = ' + usd(l['amt'] / RATE) + ' USD') if l.get('amt') else ''
            items.append('%s<br>%s<br>%s' % (esc(l['t'][:90]), K.mute(' · '.join(t for t in [('Mã: ' + l['ma']) if l.get('ma') else '', ('Hãng: ' + l['brand'][:40]) if l.get('brand') else 'Hồ sơ không ghi hãng'] if t)),
                                         K.mute(' '.join(t for t in [qty(l.get('qty'), l.get('unit')), ('× ' if pr else '')] if t)) + pr + K.mute(am)))
        items = '<br>'.join(items).replace('<br>' + K.mute('') + '<br>', '<br>') + more(len(lines), nshow)
        if not lines: items = K.mute('Mặt hàng đọc từ HSMT (chưa có danh sách hàng hóa)')
        mine = [l for l in lines if l.get('mani')] or [l for l in lines if l.get('npp')]   # đại lý trúng không có nghĩa là hàng MANI trúng ⇒ hàng MANI: chỉ nhà thầu trúng chính hàng đó
        if mine:
            who = K.color('MANI trúng' if any(l.get('mani') for l in mine) else 'NPP của MMH trúng, hàng hãng khác', 'ok') + '<br>' + esc(', '.join(sorted({l.get('npp') or l.get('win') for l in mine if (l.get('npp') or l.get('win'))}))[:80])
        else:
            ws = sorted({l.get('win') for l in lines if l.get('win')}) or ([x['winner']] if x.get('winner') else [])
            who = esc(', '.join(ws)[:100]) or '—'
        tot = sum(l.get('amt') or 0 for l in lines)
        if x.get('win'): who += '<br>' + K.mute('Giá trúng gói: ') + K.b(usd(x['win'] / RATE) + ' USD')
        elif tot: who += '<br>' + K.mute('Giá trúng các mặt hàng: ') + K.b(usd(tot / RATE) + ' USD')
        v = x.get('usdMmh') or 0
        val = (K.color(usd(v), 'ok') + '<br>' + dur_note(x)) if v else (('—<br>' + K.mute('nhóm SP MMH trong gói ' + usd(x.get('usd')) + ' USD')) if x.get('usd') else '—')
        rows.append([pkg_cell(x, dmy(x.get('day'))), items or '—', who, val, usd(fy_part(v, x, 'kq'))])
    return K.table(['Gói thầu', 'Mặt hàng trúng · mã · SL × đơn giá (USD)', 'Nhà thầu trúng · giá trúng (USD)', 'Doanh số ước tính (USD)', 'Ước tính FY%d (USD)' % FY], rows,
                   widths=[190, 220, 140, 80, 70], first_bold=False, right={3, 4},
                   hl=lambda r: 'MANI trúng' in r[2] or 'NPP của MMH' in r[2])


def sec_pend(L):
    """03/12/2026 (người dùng): ghi rõ đã mở thầu chưa; đã mở ⇒ hạng giá từng phần + nhà thầu cùng dự (rất ngắn)"""
    rows = []
    for x in L:
        lots = x.get('lots') or []
        if x.get('lots_r') or x.get('st'):
            body = PS.cell(x, K)
            if not x.get('lots_r') and lots:   # chưa mở thầu ⇒ vẫn ghi NPP · mã chào
                body += '<br>' + '<br>'.join('%s%s' % (esc(l['lot'][:70] or 'Phần'), (' · ' + K.b(l['npp'])) if l.get('npp') else '') for l in lots[:3]) + \
                    (('<br>' + K.mute('+ %d phần khác' % (len(lots) - 3))) if len(lots) > 3 else '')
        else:
            body = '<br>'.join('%s%s' % (esc(l['lot'][:70] or 'Phần'), (' · ' + K.b(l['npp'])) if l.get('npp') else '') for l in lots[:3]) or esc(', '.join(x.get('npp') or []))
        v = x.get('usd') or 0
        npp = ', '.join(n for n in (x.get('npp') or []) if n)
        rows.append([pkg_cell(x, ('NPP: ' + npp) if npp else ''), body, mil(x.get('bid')), (usd(v) + '<br>' + dur_note(x)) if v else '—', usd(fy_part(v, x, 'pend'))])
    return K.table(['Gói thầu', 'Tình hình · hạng giá · cùng dự', 'Giá dự thầu', 'Doanh số ước tính (USD)', 'Ước tính FY%d (USD)' % FY], rows,
                   widths=[190, 250, 80, 90, 90], first_bold=False, right={2, 3, 4}, hl=lambda r: 'hạng 1 ở' in r[1] or 'hạng <b>1/' in r[1] or '<b>duy nhất</b>' in r[1])


def pend_order(L):
    """đã mở thầu trước (hạng 1 trước), rồi đã đóng thầu chưa có biên bản, rồi chưa mở thầu"""
    def k(x):
        st = x.get('st') or ''
        g = 0 if x.get('lots_r') else 1 if x.get('opened') else 2 if 'Đã đóng thầu' in st else 3
        return (g, -(x.get('top') or 0), -(x.get('usd') or 0))
    return sorted(L, key=k)


def build_pend(L, day, dear):
    """email TỔNG HỢP các gói NPP của MMH đang tham dự, chưa có kết quả — tình hình từng gói"""
    L = pend_order(L)
    op = [x for x in L if x.get('lots_r')]
    top = [x for x in op if x.get('top')]
    opn = [x for x in L if x.get('opened') and not x.get('lots_r')]          # có biên bản nhưng chưa xếp hạng được
    closed = [x for x in L if not x.get('opened') and 'Đã đóng thầu' in (x.get('st') or '')]
    wait = [x for x in L if 'Chưa mở thầu' in (x.get('st') or '')]
    rest = len(L) - len(op) - len(opn) - len(closed) - len(wait)
    bid = sum(x.get('bid') or 0 for x in L); v = sum(x.get('usd') or 0 for x in L); f = sum(fy_part(x.get('usd') or 0, x, 'pend') for x in L)
    rows = [K.p('Dear %s,' % esc(dear)),
            K.p('Hệ thống Theo dõi thầu tổng hợp <b>%d gói thầu</b> NPP / đại lý của MMH đang tham dự, chưa có kết quả (đến %s), tổng giá dự thầu <b>%s</b>, '
                'doanh số MMH ước tính <b>%s USD</b> (FY%d: <b>%s USD</b>).' % (len(L), day, mil(bid), usd(v), FY, usd(f))),
            K.table(['Tình hình', 'Số gói'], [
                ['Đã mở thầu', str(len(op) + len(opn))],
                ['· đã xếp hạng giá (có bảng nhà thầu tham dự)', str(len(op))],
                ['· trong đó NPP của MMH giá thấp nhất (hạng 1) ít nhất 1 phần', K.color(str(len(top)), 'ok')],
                ['· chưa xếp hạng được (chưa tải bảng nhà thầu / biên bản không có tên NPP)', str(len(opn))],
                ['Đã đóng thầu, chưa có biên bản mở thầu', str(len(closed))],
                ['Chưa đến giờ mở thầu', str(len(wait))]] + ([['Chưa có hồ sơ trên hệ thống', str(rest)]] if rest else []),
                widths=[480, 80], right={1}),
            K.p(K.mute('Hạng giá = thứ hạng giá dự thầu (sau giảm giá) của NPP trong từng phần theo biên bản mở thầu; hạng 1 chỉ trúng khi đạt kỹ thuật. '
                       'Bấm tên chủ đầu tư để mở thẳng hồ sơ mời thầu.')),
            K.h(1, 'Các gói đang tham dự · %d gói' % len(L)),
            sec_pend(L) if L else K.p(K.mute('Không có gói nào đang chờ kết quả.')),
            K.sign()]
    subj = '[Cập nhật thầu] Gói NPP của MMH đang tham dự · %s · %d gói · %d đã mở thầu' % (day, len(L), len(op) + len(opn))
    text = 'Dear %s,\n\nHệ thống Theo dõi thầu: %d gói NPP của MMH đang tham dự, %d gói đã mở thầu. Xem email ở chế độ HTML.' % (dear, len(L), len(op))
    return subj, K.doc(rows), text


def sec_doc(L, kind):
    """phần 3 (tb) / 4 (kh): Gói thầu | Mặt hàng · SL | Giá kế hoạch (đơn giá · thành tiền) | Mã MANI đáp ứng | USD"""
    rows, n_code = [], 0
    for x in L:
        lines = x.get('lines') or []
        items, prices, cds = [], [], []
        for l in lines[:3]:
            items.append('%s%s' % (esc(l['t'][:80]), ('<br>' + K.mute('SL ' + qty(l.get('qty'), l.get('unit')))) if l.get('qty') else ''))
            prices.append((K.b(vnd(l['price'])) + ('<br>' + K.mute('= ' + mil(l['amt'])) if l.get('amt') else '')) if l.get('price') else K.mute('chưa đọc được'))
            r = codes_for(l)
            if r is None: cds.append(K.mute('nhóm SP không đối chiếu mã')); continue
            if r['codes']:
                cds.append('%s%s' % (K.b(', '.join(r['codes'][:3])), (' +%d' % (len(r['codes']) - 3)) if len(r['codes']) > 3 else ''))
            else:
                cds.append(K.mute('chưa khớp đủ thông số'))
        if any('<b>' in c for c in cds): n_code += 1
        when = ('đóng thầu ' + dmy(x.get('open'))) if (kind == 'tb' and x.get('open')) else dmy(x.get('day'))
        sep = '<br><br>'
        tot = x.get('plan') or 0
        rows.append([pkg_cell(x, when), sep.join(items) + more(len(lines), 3) or '—',
                     sep.join(prices) + (('<br><br>' + K.mute('Cộng: ') + K.b(mil(tot))) if tot and len(lines) > 1 else ''),
                     sep.join(cds) or '—', (usd(x.get('usd')) + '<br>' + dur_note(x)) if x.get('usd') else '—', usd(fy_part(x.get('usd') or 0, x, kind))])
    doc = 'HSMT' if kind == 'tb' else 'QĐ KHLCNT'
    return K.table(['Gói thầu', 'Mặt hàng trong ' + doc + ' · SL', 'Giá kế hoạch (đơn giá)', 'Mã MANI đáp ứng', 'Doanh số ước tính (USD)', 'Ước tính FY%d (USD)' % FY], rows,
                   widths=[160, 160, 95, 125, 80, 80], first_bold=False, right={2, 4, 5}, hl=lambda r: '<b>' in r[3]), n_code


def build(P, other, day, fr, to, SUM=None):
    """P = 1 người của botPicDay; other = thông báo RH_Notify khác (Theo dõi thầu: nhắc mốc, tự cập nhật…)"""
    kq, moi, kh, tb = P.get('kq') or [], P.get('pend') or [], P.get('kh') or [], P.get('tb') or []
    bo = P.get('bo')                                      # 28/12/2026: có sổ đã gửi ⇒ phần 2 chỉ liệt kê gói mới dự / tình hình đổi; tổng số vẫn tính đủ
    pend = P['pend_all'] if bo is not None else moi
    s_kq = sum(x.get('usdMmh') or 0 for x in kq); s_kqm = sum(x.get('usd') or 0 for x in kq)
    s_pd = sum(x.get('usd') or 0 for x in pend); s_kh = sum(x.get('usd') or 0 for x in kh); s_tb = sum(x.get('usd') or 0 for x in tb)
    tb_html, n_tb = sec_doc(tb, 'tb') if tb else ('', 0)
    kh_html, n_kh = sec_doc(kh, 'kh') if kh else ('', 0)
    v_kq = sum(x.get('win') or sum(l.get('amt') or 0 for l in x.get('lines') or []) for x in kq)
    v_pd = sum(x.get('bid') or 0 for x in pend)
    v_tb = sum(x.get('price') or x.get('plan') or 0 for x in tb); v_kh = sum(x.get('price') or x.get('plan') or 0 for x in kh)
    f_kq = sum(fy_part(x.get('usdMmh') or 0, x, 'kq') for x in kq); f_pd = sum(fy_part(x.get('usd') or 0, x, 'pend') for x in pend)
    f_tb = sum(fy_part(x.get('usd') or 0, x, 'tb') for x in tb); f_kh = sum(fy_part(x.get('usd') or 0, x, 'kh') for x in kh)
    def code_note(n): return ('<br>' + K.color('%d gói có mã MANI đáp ứng' % n, 'ok', bold=False)) if n else ''
    rows = [K.p('Dear %s,' % esc(P['pic'])),
            K.p('Hệ thống Theo dõi thầu tổng hợp tình hình thầu trong phạm vi của bạn (địa bàn, khách hàng CRM, chủ đầu tư bạn theo dõi) %s, '
                'chỉ gồm gói có mặt hàng nhóm sản phẩm MMH đọc được trong hồ sơ:' % (
                    'từ <b>%s</b> đến <b>%s</b>' % (dmy(fr), dmy(to)) if bo is None else 'ngày <b>%s</b>. Email chỉ gồm tin mới hoặc có thay đổi so với các email trước' % day)),
            K.table(['Giai đoạn', 'Số gói', 'Giá trị', 'Doanh số MMH ước tính (USD)', 'Ước tính FY%d (USD)' % FY], [
                ['1. Kết quả trúng thầu mới', str(len(kq)), (usd(v_kq / RATE) + ' USD<br>' + K.mute('giá trúng')) if v_kq else '—',
                 (K.color(usd(s_kq), 'ok') + ' MMH trúng') if s_kq else '—', usd(f_kq)],
                ['2. NPP của MMH đang dự, chưa có kết quả', str(len(pend)), (mil(v_pd) + '<br>' + K.mute('giá dự thầu')) if v_pd else '—', usd(s_pd), usd(f_pd)],
                ['3. Hồ sơ mời thầu mới', str(len(tb)), (mil(v_tb) + '<br>' + K.mute('giá gói / kế hoạch')) if v_tb else '—', usd(s_tb) + code_note(n_tb), usd(f_tb)],
                ['4. Kế hoạch lựa chọn nhà thầu mới', str(len(kh)), (mil(v_kh) + '<br>' + K.mute('giá gói / kế hoạch')) if v_kh else '—', usd(s_kh) + code_note(n_kh), usd(f_kh)],
            ], widths=[230, 55, 115, 170, 130], right={1, 2, 3, 4}),
            K.p(K.mute('Tiền tính bằng USD (tỷ giá 26.000), riêng giá gói / giá kế hoạch / giá dự thầu ghi VND. Doanh số ước tính = số lượng × giá bán trung bình MMH → NPP theo nhóm sản phẩm (cả hợp đồng). Ước tính FY%d = phần rơi vào kỳ này, chia đều theo thời gian thực hiện hợp đồng. Giá kế hoạch' % FY + ' đọc từ bảng danh mục trong HSMT / QĐ KHLCNT. '
                       'Hồ sơ mời thầu mới không gồm gói NPP của MMH đã dự (ở phần 2). Bấm tên chủ đầu tư để mở thẳng hồ sơ mời thầu.'))]
    # 05/12/2026 (người dùng): email tổng hợp luôn có phần số của PIC — Existing Tender · đã ra hồ sơ · chưa ra hồ sơ · thị trường còn lại (thanh ngang),
    # gói thầu theo giai đoạn từ đầu FY, tuần này đã cập nhật kỳ vọng bao nhiêu, gói NPP đang dự + khả năng cao (hạng 1 sau mở thầu)
    for S in (SUM or {}).values():
        if S and S.get('rev') and RS.own(P['pic']) in ((S['rev'].get('pics') or {})):
            hi = sum(1 for x in pend if x.get('top') or any(r.get('rank') == 1 or r.get('n') == 1 for r in x.get('lots_r') or []))
            pt = RS.person_table(S, P['pic'], None)   # 22/12/2026: 3 nhóm của đúng địa bàn (không dùng bảng tổng)
            if pt:
                rows += pt
                rows.append(K.p(f"Gói nhà phân phối của MMH đang dự, chờ kết quả: <b>{len(pend)}</b> gói, khả năng cao <b>{hi}</b> gói" + (f", doanh số MMH nếu trúng <b>{usd(s_pd)}</b>" if s_pd else '') + '.'))
                rows.append(RS.week_line((S['rev'].get('weekPics') or {}).get(RS.own(P['pic'])), S['rev'].get('gname') or {}, S['rev'].get('unit') or {}, 'bạn'))
            else:
                rows += RS.block(S, None, pic=P['pic'], groups=False, pend=(len(pend), hi, s_pd),
                                 title='Số liệu %s %s của bạn' % (RS.LINE_NAME.get(S.get('line'), ''), S.get('fy', '')))
    rows.append(K.h(1, 'Kết quả trúng thầu mới · %d gói' % len(kq)))
    rows.append(sec_kq(kq) if kq else K.p(K.mute('Không có kết quả mới.')))
    if bo is None:
        rows.append(K.h(2, 'Gói NPP của MMH đang tham dự, chưa có kết quả · %d gói' % len(pend)))
        rows.append(sec_pend(pend_order(pend)) if pend else K.p(K.mute('Không có gói nào đang chờ kết quả.')))
    else:
        rows.append(K.h(2, 'Gói NPP của MMH đang tham dự, mới hoặc có thay đổi · %d gói' % len(moi)))
        if moi: rows.append(sec_pend(pend_order(moi)))
        cu = len(pend) - len(moi)
        rows.append(K.p(K.mute('%d gói đang dự khác không có thay đổi hoặc đã có thư riêng.' % cu if cu else '' if moi else 'Không có gói nào đang chờ kết quả.')) if cu or not moi else '')
    rows.append(K.h(3, 'Hồ sơ mời thầu mới · %d gói' % len(tb)))
    rows.append(tb_html if tb else K.p(K.mute('Không có hồ sơ mời thầu mới có mặt hàng nhóm SP MMH.')))
    rows.append(K.h(4, 'Kế hoạch lựa chọn nhà thầu mới · %d gói' % len(kh)))
    rows.append(kh_html if kh else K.p(K.mute('Không có kế hoạch mới có mặt hàng nhóm SP MMH.')))
    if other:
        rows.append(K.h(5, 'Thông báo khác · %d' % len(other)))
        rows.append(K.ul(['%s%s' % (K.link(o.get('url') or MAP + '?v=fu', (o.get('title') or '')[:150]), (' — ' + K.mute((str(o.get('text') or '').split('\n')[0])[:140])) if o.get('text') else '') for o in other[:12]]))
    rows.append(K.p('Tender Map: ' + K.link(MAP + '?v=fu', 'xem toàn bộ trên bản đồ')))
    rows.append(K.sign())
    n = len(kq) + len(kh) + len(tb)
    subj = '[Cập nhật thầu] %s · %d kết quả · %d đang dự%s · %d mời thầu · %d kế hoạch' % (day, len(kq), len(moi), ' có thay đổi' if bo is not None else '', len(tb), len(kh))
    text = 'Dear %s,\n\nHệ thống Theo dõi thầu: %d kết quả, %d gói đang dự, %d hồ sơ mời thầu, %d kế hoạch mới. Xem email ở chế độ HTML hoặc mở %s' % (
        P['pic'], len(kq), len(pend), len(tb), len(kh), MAP)
    return subj, K.doc(rows), text, n
