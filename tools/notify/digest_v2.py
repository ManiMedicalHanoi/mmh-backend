"""Email sáng "Cập nhật thầu" v2 (03/12/2026, người dùng: bảng cũ rối, sâu quá chi tiết, không tách bạch gói đang ở giai đoạn nào).

Bố cục theo email mở thầu: Dear · 1 câu chính · BẢNG TÓM TẮT 4 giai đoạn (số gói + doanh số MMH ước tính) · từng phần riêng:
  1. KẾT QUẢ LỰA CHỌN NHÀ THẦU (mới)          — ai trúng, MANI / NPP của MMH có trúng không, doanh số MMH
  2. GÓI NPP CỦA MMH ĐANG THAM DỰ, CHƯA CÓ KẾT QUẢ — NPP, phần dự, giá dự thầu, doanh số MMH nếu trúng
  3. KẾ HOẠCH LỰA CHỌN NHÀ THẦU (mới)          — mặt hàng nhóm SP MMH trong QĐ KHLCNT, quy mô ước tính
  4. HỒ SƠ MỜI THẦU (mới)                       — mặt hàng trong HSMT, mã MANI đáp ứng, quy mô ước tính, ngày đóng thầu
  5. THÔNG BÁO KHÁC (nếu có)                   — nhắc mốc / tự cập nhật Theo dõi thầu, hồ sơ bạn yêu cầu đã tải xong, đổi nhóm khách hàng — 1 dòng
Dữ liệu: tender-info botPicDay (MMH_WatchDay.gs). Mã MANI đáp ứng: npp_report.mani_match (dao / chỉ nhãn khoa, ghim da).
"""
import re, sys, pathlib
import mailkit as K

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
    return '<b>%s</b><br>%s<br>%s%s' % (K.link(url, x.get('inv') or '—'), esc((x.get('name') or '')[:140]), K.mute(meta), tag)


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
        items = '<br>'.join(
            '%s%s%s' % (esc(l['t'][:90]), (' · ' + esc(l['brand'][:40])) if l.get('brand') else '', (' · ' + esc(qty(l.get('qty'), l.get('unit')))) if l.get('qty') else '')
            for l in lines[:3]) + more(len(lines), 3)
        if not lines: items = K.mute('Mặt hàng đọc từ HSMT (chưa có danh sách hàng hóa)')
        mine = [l for l in lines if l.get('mani') or l.get('npp')]
        if mine:
            who = K.color('MANI trúng' if any(l.get('mani') for l in mine) else 'NPP của MMH trúng', 'ok') + '<br>' + esc(', '.join(sorted({l.get('npp') or l.get('win') for l in mine if (l.get('npp') or l.get('win'))}))[:80])
        else:
            ws = sorted({l.get('win') for l in lines if l.get('win')}) or ([x['winner']] if x.get('winner') else [])
            who = esc(', '.join(ws)[:100]) or '—'
        val = (K.color(usd(x.get('usdMmh')), 'ok') + '<br>' + K.mute('MMH')) if x.get('usdMmh') else (K.mute('thị trường ' + usd(x.get('usd'))) if x.get('usd') else '—')
        rows.append([pkg_cell(x, dmy(x.get('day'))), items or '—', who, val])
    return K.table(['Gói thầu', 'Mặt hàng nhóm SP MMH', 'Nhà thầu trúng', 'USD'], rows, widths=[230, 250, 140, 80], first_bold=False, right={3},
                   hl=lambda r: 'MANI trúng' in r[2] or 'NPP của MMH' in r[2])


def sec_pend(L):
    rows = []
    for x in L:
        lots = x.get('lots') or []
        lt = '<br>'.join('%s%s' % (esc(l['lot'][:70] or 'Phần'), (' · ' + K.b(l['npp'])) if l.get('npp') else '') for l in lots[:3]) + (('<br>' + K.mute('+ %d phần khác' % (len(lots) - 3))) if len(lots) > 3 else '')
        stt = ('đã mở thầu, chờ kết quả' if x.get('opened') else 'chưa có biên bản mở thầu') if x.get('src') == 'npp' else ('thấy ' + dmy(x.get('first')) if x.get('first') else '')
        rows.append([pkg_cell(x, stt), lt or esc(', '.join(x.get('npp') or [])), mil(x.get('bid')), usd(x.get('usd'))])
    return K.table(['Gói thầu', 'NPP · mã chào / phần dự', 'Giá dự thầu', 'USD nếu trúng'], rows, widths=[250, 250, 100, 100], first_bold=False, right={2, 3})


def sec_doc(L, with_codes):
    rows, n_code = [], 0
    for x in L:
        lines = x.get('lines') or []
        items, cds = [], []
        for l in lines[:3]:
            items.append('%s%s' % (esc(l['t'][:90]), (' · ' + esc(qty(l.get('qty'), l.get('unit')))) if l.get('qty') else ''))
            if with_codes:
                r = codes_for(l)
                if r is None: continue
                if r['codes']:
                    cds.append('%s: %s%s' % (esc(l['t'][:32]), K.b(', '.join(r['codes'][:3])), (' +%d' % (len(r['codes']) - 3)) if len(r['codes']) > 3 else ''))
                else:
                    cds.append('')
        if any(cds): n_code += 1
        cds = [c for c in cds if c] or ([K.mute('Chưa có mã khớp đủ thông số HSMT')] if cds else [])
        when = ('đóng thầu ' + dmy(x.get('open'))) if x.get('open') else dmy(x.get('day'))
        row = [pkg_cell(x, when), '<br>'.join(items) + more(len(lines), 3) or '—']
        if with_codes: row.append('<br>'.join(cds) or K.mute('Nhóm SP không đối chiếu mã'))
        row.append(usd(x.get('usd')))
        rows.append(row)
        x['_kq'] = 1
    if with_codes:
        return K.table(['Gói thầu', 'Mặt hàng trong HSMT', 'Mã MANI đáp ứng', 'USD'], rows, widths=[220, 230, 170, 80], first_bold=False, right={3},
                       hl=lambda r: '<b>' in r[2]), n_code
    return K.table(['Gói thầu', 'Mặt hàng trong QĐ KHLCNT', 'USD'], rows, widths=[260, 360, 80], first_bold=False, right={2}), n_code


def build(P, other, day, fr, to):
    """P = 1 người của botPicDay; other = thông báo RH_Notify khác (Theo dõi thầu: nhắc mốc, tự cập nhật…)"""
    kq, pend, kh, tb = P.get('kq') or [], P.get('pend') or [], P.get('kh') or [], P.get('tb') or []
    s_kq = sum(x.get('usdMmh') or 0 for x in kq); s_kqm = sum(x.get('usd') or 0 for x in kq)
    s_pd = sum(x.get('usd') or 0 for x in pend); s_kh = sum(x.get('usd') or 0 for x in kh); s_tb = sum(x.get('usd') or 0 for x in tb)
    tb_html, n_code = sec_doc(tb, True) if tb else ('', 0)
    rows = [K.p('Dear %s,' % esc(P['pic'])),
            K.p('Hệ thống Theo dõi thầu tổng hợp tình hình thầu trong phạm vi của bạn (địa bàn, khách hàng CRM, chủ đầu tư bạn theo dõi) từ <b>%s</b> đến <b>%s</b>, '
                'chỉ gồm gói có mặt hàng nhóm sản phẩm MMH đọc được trong hồ sơ:' % (dmy(fr), dmy(to))),
            K.table(['Giai đoạn', 'Số gói', 'Doanh số MMH ước tính (USD)'], [
                ['1. Kết quả mới', str(len(kq)), (K.color(usd(s_kq), 'ok') + ' MMH trúng' if s_kq else '—') + (('<br>' + K.mute('nhóm SP MMH trong các gói: ' + usd(s_kqm))) if s_kqm else '')],
                ['2. NPP của MMH đang dự, chờ kết quả', str(len(pend)), usd(s_pd) + (' nếu NPP trúng' if s_pd else '')],
                ['3. Kế hoạch mới', str(len(kh)), usd(s_kh) + (' quy mô' if s_kh else '')],
                ['4. Hồ sơ mời thầu mới', str(len(tb)), usd(s_tb) + (' quy mô' if s_tb else '') + (('<br>' + K.color('%d gói có mã MANI đáp ứng' % n_code, 'ok', bold=False)) if n_code else '')],
            ], widths=[300, 80, 320], right={1}),
            K.p(K.mute('Doanh số ước tính = số lượng × giá bán trung bình MMH → NPP theo nhóm sản phẩm. Bấm tên chủ đầu tư để mở hồ sơ.'))]
    rows.append(K.h(1, 'Kết quả lựa chọn nhà thầu · %d gói' % len(kq)))
    rows.append(sec_kq(kq) if kq else K.p(K.mute('Không có kết quả mới.')))
    rows.append(K.h(2, 'Gói NPP của MMH đang dự thầu, chưa có kết quả · %d gói' % len(pend)))
    rows.append(sec_pend(pend) if pend else K.p(K.mute('Không có gói nào đang chờ kết quả.')))
    rows.append(K.h(3, 'Kế hoạch lựa chọn nhà thầu mới · %d gói' % len(kh)))
    rows.append(sec_doc(kh, False)[0] if kh else K.p(K.mute('Không có kế hoạch mới có mặt hàng nhóm SP MMH.')))
    rows.append(K.h(4, 'Hồ sơ mời thầu mới · %d gói' % len(tb)))
    rows.append(tb_html if tb else K.p(K.mute('Không có hồ sơ mời thầu mới có mặt hàng nhóm SP MMH.')))
    if other:
        rows.append(K.h(5, 'Thông báo khác · %d' % len(other)))
        rows.append(K.ul(['%s%s' % (K.link(o.get('url') or MAP + '?v=fu', (o.get('title') or '')[:150]), (' — ' + K.mute((str(o.get('text') or '').split('\n')[0])[:140])) if o.get('text') else '') for o in other[:12]]))
    rows.append(K.p('Tender Map: ' + K.link(MAP + '?v=fu', 'xem toàn bộ trên bản đồ')))
    rows.append(K.sign())
    n = len(kq) + len(kh) + len(tb)
    subj = '[Cập nhật thầu] %s · %d kết quả · %d đang dự · %d kế hoạch · %d mời thầu' % (day, len(kq), len(pend), len(kh), len(tb))
    text = 'Dear %s,\n\nHệ thống Theo dõi thầu: %d kết quả, %d gói đang dự, %d kế hoạch, %d hồ sơ mời thầu mới. Xem email ở chế độ HTML hoặc mở %s' % (
        P['pic'], len(kq), len(pend), len(kh), len(tb), MAP)
    return subj, K.doc(rows), text, n
