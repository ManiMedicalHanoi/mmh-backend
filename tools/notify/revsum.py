"""KHỐI SỐ LIỆU ĐẦU EMAIL TỔNG HỢP THẦU (05/12/2026, người dùng: "email tổng hợp lúc nào cũng phải ra phần số").

1 thanh ngang rộng hết email (700 px), mỗi màu 1 loại doanh số MMH (USD, tỷ giá 26.000):
  23/12/2026 (người dùng chốt): TÊN NHÓM trong email = tên trên app (MANI đang cung cấp · Đã ra hồ sơ · Chưa ra hồ sơ: Sales đã / chưa cập nhật); chú thích trong mã còn tên cũ Existing / Pending / Expected / Not Yet Updated.
  22/12/2026 (người dùng chốt): 3 nhóm GIỐNG Tender Map — Existing Tender (đã có kết quả; 2 màu: từ FY trước · có kết quả trong FY này)
  · Đã ra hồ sơ (Pending Tender: đang mời thầu / đang chấm) · Chưa ra hồ sơ (Expected + Not Yet Updated) · Thị trường còn lại (phần dung lượng ngoài 3 nhóm trên).
Cả thanh = dung lượng thị trường 1 năm (nhu cầu / năm × giá MANI → NPP) ở mọi bệnh viện của địa bàn, mọi nhóm sản phẩm
(Ngoại & Nhãn khoa: dao · chỉ khâu · ghim da · kìm vi phẫu · móc mở vùng bè; Nha khoa: từng nhóm).
+ bảng theo nhóm sản phẩm · gói thầu theo giai đoạn (kế hoạch · mời thầu · mở thầu · kết quả) · Sales tuần này cập nhật kỳ vọng · gói NPP đang dự + khả năng cao.
Nguồn: tender-info botSum (MMH_WatchSum.gs) — bộ dựng kho thị trường tính 6 lượt / ngày.
"""
import mailkit as K

# 25/12/2026: người đi cùng địa bàn (chưa chia lại) ⇒ email dùng số của người đứng tên. GIỐNG tender-info WTR.MATE
MATE = {'Thang': 'Viet Ha'}


def own(pic):
    p = str(pic or '').split(',')[0].strip()
    return MATE.get(p, p)

# màu = map/v71.css ▸ .z-c .z-w .z-p .f-exp .z-n (Tender Map), sửa 1 nơi chép nơi kia
def tiers(fy):
    return [('old', f'MANI đang cung cấp, chuyển tiếp từ {prev_fy(fy)}', '#1B6B45'), ('nw', f'MANI đang cung cấp, trúng trong {fy}', '#62B58C'), ('bid', 'Đã ra hồ sơ', '#3A5CAA'),
            ('un', 'Chưa ra hồ sơ', '#8C9BAB'), ('rest', 'Thị trường còn lại', '#D9DFE6')]


def split3(t):
    """tổng / nhóm của botSum ⇒ thêm old (từ FY trước) · un (chưa ra hồ sơ = Expected + Not Yet Updated)"""
    f = lambda k: float(t.get(k) or 0)
    nw = min(f('won'), f('nw'))
    return dict(t, nw=nw, old=f('won') - nw, un=f('exp') + f('no'))


def groups3(R):
    """{nhóm SP: split3} — phần có kết quả trong FY của từng nhóm lấy từ rev.cells"""
    nw = {}
    for c in R.get('cells') or []:
        if c[3] in ('nc', 'nr', 'nf'): nw[c[2]] = nw.get(c[2], 0) + c[4]
    return {g: split3(dict(x, nw=nw.get(g, 0))) for g, x in (R.get('g') or (R.get('tot') or {}).get('g') or {}).items()}


LINE_NAME = {'surg': 'Nhãn khoa & Ngoại khoa', 'dent': 'Nha khoa'}


def usd(v):
    v = float(v or 0)
    if v >= 1e6:
        return '$' + f'{v / 1e6:,.2f}'.replace(',', ' ').replace('.', ',').replace(' ', '.') + ' tr'
    return '$' + f'{v:,.0f}'.replace(',', '.')


def nfmt(v):
    return f'{float(v or 0):,.0f}'.replace(',', '.')


def fetch(post, line):
    """post = hàm gọi tender-info (dict ⇒ dict). Lỗi ⇒ None (email vẫn gửi phần khác)"""
    try:
        r = post({'action': 'botSum', 'line': line})
        for c in ((r or {}).get('rev') or {}).get('cells') or []:   # nx = Not Yet Updated bổ sung từ kho thị trường
            if c[3] == 'nx': c[3] = 'no'
        return r if r and r.get('ok') else None
    except Exception as e:
        print('botSum lỗi', line, e)
        return None


# 22/12/2026 (người dùng: "thông tin tổng hợp hay gói thầu nào cũng phải trích nguồn… không để dòng nguồn ở cuối, đưa thành hyperlink ngay ở gói thầu, con số để bấm được"):
# tên nhà phân phối, nhóm hàng, Sales, con số trong bảng = link mở thẳng tab Google Sheet nguồn. Link lấy từ máy chủ (botSum ▸ links), không ghi ID file vào kho công khai.
T_FL, T_SUP, T_FA, T_FAC = 'Doanh số FY theo cách chia', 'MANI đang cung cấp', 'Follow up by Account', 'Bệnh viện × sản phẩm'
T_BID, T_OPEN = 'Thông tin thầu MANI · NPP của MMH dự thầu', 'Thông tin thầu MANI · Đang mời thầu'


def tab_of(cat, line):
    """loại doanh số ⇒ tab nguồn"""
    if cat in ('won', 'old', 'nw', 'cf', 'nc', 'nr', 'nf', 'ex'): return T_SUP if line == 'dent' else T_FA
    if cat in ('bid', 'pend'): return T_BID
    if cat == 'po': return T_OPEN
    if cat in ('no', 'un', 'pu', 'pd', 'px'): return T_FAC
    if cat == 'exp': return T_FL if line == 'dent' else T_FA
    return T_FL


def links_of(SM):
    """SM = botSum hoặc {'surg': botSum, 'dent': botSum} ⇒ {tên tab: url}"""
    if not SM: return {}
    if 'links' in SM or 'rev' in SM: return SM.get('links') or {}
    for S in SM.values():
        if S and S.get('links'): return S['links']
    return {}


def a(SM, tab, html, rng=''):
    """bọc chữ (HTML đã escape) thành link tới tab Google Sheet nguồn; không có link / ô trống ⇒ giữ nguyên chữ"""
    u = links_of(SM).get(tab)
    if not u or not html or html in ('—', '<b>—</b>'): return html
    return f'<a href="{K.esc(u + ("&range=" + rng if rng else ""))}" style="color:#1F4E79">{html}</a>'


def supply(S, n=None, pic=None, top=15):
    """hợp đồng hàng MANI đang cung cấp theo nhà phân phối, đại lý (rev.sup) — bấm tên nhà thầu ⇒ đúng các dòng hàng của họ ở tab MANI đang cung cấp"""
    sup = ((S or {}).get('rev') or {}).get('sup') or []
    if not sup: return []
    fy, ln = S.get('fy', ''), LINE_NAME.get(S.get('line'), '')
    reg, oth = [x for x in sup if x[1]], [x for x in sup if not x[1]]
    show = reg + oth[:max(0, top - len(reg))]
    rest = oth[max(0, top - len(reg)):]
    row = lambda x: [a(S, T_SUP, K.esc(x[0]), x[7] if len(x) > 7 else '') + ('' if x[1] else '<br>' + K.mute('nhà thầu ngoài danh sách nhà phân phối')), nfmt(x[6]), nfmt(x[3]), usd(x[4]), nfmt(x[5]) if x[5] else '—']
    rows = [row(x) for x in show]
    if rest: rows.append([K.mute(f'{len(rest)} nhà thầu khác'), nfmt(sum(x[6] for x in rest)), '—', usd(sum(x[4] for x in rest)), nfmt(sum(x[5] for x in rest)) or '—'])
    ttl = f'Hợp đồng hàng MANI đang cung cấp theo nhà phân phối, đại lý · {ln}'
    return [K.h(n, ttl) if n else K.sub(ttl),
            K.p(f'<b>{len(reg)}</b> nhà phân phối, đại lý của MMH và <b>{len(oth)}</b> nhà thầu khác có hợp đồng hàng MANI phát sinh doanh số trong {fy}.'),
            K.table(['Nhà phân phối, nhà thầu', 'Gói đang hiệu lực', 'Bệnh viện', f'Doanh số MMH trong {fy}', 'Gói hết hạn ≤ 6 tháng'], rows, widths=[290, 95, 85, 125, 105], first_bold=False, right={1, 2, 3, 4})]


def bar(t, fy=''):
    """thanh ngang 700 px nhiều màu + chú thích (giá trị, % dung lượng)"""
    t = split3(t)
    vals = [(k, n, c, max(0, float(t.get(k) or 0))) for k, n, c in tiers(fy)]
    tot = sum(v for *_, v in vals)
    if tot <= 0:
        return []
    shown = [x for x in vals if x[3] > 0]
    ws = [max(3, int(v / tot * K.W)) for *_, v in shown]
    i_big = ws.index(max(ws)); ws[i_big] += K.W - sum(ws)   # đủ đúng 700 px
    cells = [f'<td width="{w}" height="18" bgcolor="{c}" style="background:{c};font-size:1px;line-height:18px;mso-line-height-rule:exactly" title="{K.esc(n)}">&nbsp;</td>'
             for (k, n, c, v), w in zip(shown, ws)]
    barh = f'<table cellpadding="0" cellspacing="0" border="0" width="{K.W}" style="border-collapse:collapse;width:{K.W}px"><tr>{"".join(cells)}</tr></table>'
    w5 = K.W // len(vals)
    leg = ''.join(f'<td valign="top" width="{w5}" style="{K.FONT};font-size:9.5pt;color:#000;padding:6px 6px 0 0">'
                  f'<span style="display:inline-block;width:10px;height:10px;background:{c};border:1px solid #BFBFBF">&nbsp;</span> {K.esc(n)}<br>'
                  f'<b style="font-size:11.5pt">{usd(v)}</b> <span style="color:#595959">{round(v / tot * 100) if tot else 0}%</span></td>' for k, n, c, v in vals)
    legt = f'<table cellpadding="0" cellspacing="0" border="0" width="{K.W}" style="border-collapse:collapse"><tr>{leg}</tr></table>'
    return [f'<tr><td style="padding:2px 0 0 0">{barh}</td></tr>', f'<tr><td style="padding:0 0 8px 0">{legt}</td></tr>']


def by_group(t, gname, fy=''):
    g = t.get('g') or {}
    rows = []
    for code, x in sorted(g.items(), key=lambda kv: -(kv[1].get('mkt') or 0)):
        if not any(x.get(k) for k in ('won', 'bid', 'exp', 'no', 'mkt')):
            continue
        rows.append([K.esc(gname.get(code, code)), usd(x.get('won')), usd(x.get('bid')), usd(split3(x)['un']), usd(x.get('rest')), f"<b>{usd(x.get('mkt'))}</b>"])
    if not rows:
        return []
    return [K.table(['Nhóm sản phẩm', 'MANI đang cung cấp', 'Đã ra hồ sơ', 'Chưa ra hồ sơ', 'Thị trường còn lại', 'Dung lượng / năm'], rows,
                    widths=[215, 95, 95, 95, 100, 100], right={1, 2, 3, 4, 5})]


def fy_table(SM, n=1):
    """22/12/2026 (người dùng): đầu email = doanh số từ thầu FY68, tách chuyên khoa, nhóm sản phẩm; 3 nhóm Existing Tender (từ FY trước · có kết quả trong FY này) · Đã ra hồ sơ · Chưa ra hồ sơ.
    SM = {'surg': botSum, 'dent': botSum} ⇒ 1 bảng: tổng · từng chuyên khoa · từng nhóm sản phẩm."""
    C = ('old', 'nw', 'bid', 'un')
    L = [(l, SM[l]) for l in ('surg', 'dent') if (SM.get(l) or {}).get('rev') and SM[l]['rev'].get('tot')]
    if not L:
        return []
    c = lambda v: usd(v) if v and round(v) else '—'
    b = lambda s: f'<b>{s}</b>'
    fy, at = L[0][1].get('fy', ''), L[0][1].get('revAt') or ''
    rows, T, E = [], {k: 0 for k in C}, {'exp': 0, 'no': 0}
    for l, S in L:
        t, gn = split3(S['rev']['tot']), S['rev'].get('gname') or {}
        for k in C: T[k] += t[k] or 0
        for k in E: E[k] += float(t.get(k) or 0)
        rows.append([b(a(S, T_FL, K.esc(LINE_NAME[l])))] + [a(S, tab_of(k, l), b(c(t[k]))) for k in C])
        for code, x in sorted(groups3(S['rev']).items(), key=lambda kv: -sum(float(kv[1][k] or 0) for k in C)):
            if any(round(float(x[k] or 0)) for k in C):
                rows.append(['&nbsp;&nbsp;&nbsp;' + a(S, T_FL, K.esc(gn.get(code, code)))] + [a(S, tab_of(k, l), c(x[k])) for k in C])
    rows.append([b('Tổng')] + [b(c(T[k])) for k in C])
    return [K.h(n, f'Doanh số MMH từ thầu {fy}'),
            K.p(f"MANI đang cung cấp <b>{usd(T['old'] + T['nw'])}</b> (chuyển tiếp từ {prev_fy(fy)}: {usd(T['old'])}, trúng trong {K.esc(fy)}: {usd(T['nw'])}), đã ra hồ sơ <b>{usd(T['bid'])}</b>, "
                f"chưa ra hồ sơ <b>{usd(T['un'])}</b> (Sales đã cập nhật {usd(E['exp'])}, Sales chưa cập nhật {usd(E['no'])})."),
            K.table(['Chuyên khoa · nhóm sản phẩm', f'MANI đang cung cấp, chuyển tiếp từ {prev_fy(fy)}', f'MANI đang cung cấp, trúng trong {fy}', 'Đã ra hồ sơ', 'Chưa ra hồ sơ'], rows, widths=[250, 110, 120, 110, 110],
                    first_bold=False, right={1, 2, 3, 4}, hl=lambda r: r[0].startswith('<b>')),
            K.p(K.mute(f'USD theo giá MMH bán cho nhà phân phối, phần phát sinh trong {fy} · số liệu lúc {at}.'))]


# 22/12/2026 (người dùng): thống kê TỪNG SALES chia 3 nhóm Existing Tender (từ FY trước · có kết quả trong FY này) · Đã ra hồ sơ (Pending Tender) · Chưa ra hồ sơ (Expected · Not Yet Updated);
# bảng tổng (fy_table) CHỈ ở email tổng hợp tuần. Nguồn: rev.cells = [tỉnh, PIC, nhóm SP, loại, USD, số bệnh viện] (tools/market/build.mjs mục 9) — cùng nguồn với Tender Map.
def prev_fy(fy):
    try: return 'FY%d' % (int(str(fy).replace('FY', '')) - 1)
    except ValueError: return 'FY trước'


def cats(fy):
    """dòng con của bảng từng Sales: (khoá đếm bệnh viện, mã loại, nhãn, ghi chú)"""
    return [('cf', ('cf',), f'Chuyển tiếp từ {prev_fy(fy)}', 'hợp đồng còn hiệu lực'), ('nw', NW, f'Trúng trong {fy}', ''),
            ('exp', ('exp',), 'Sales đã cập nhật', ''), ('no', ('no',), 'Sales chưa cập nhật', f'hợp đồng hết hạn trong {fy}')]


# 22/12/2026 (người dùng): Pending Tender = MỌI gói đang mở / đang chấm có hàng MMH, không chỉ gói NPP của MMH dự; px = đang chấm mà NPP của MMH không có tên ⇒ ghi riêng, KHÔNG cộng
PE = ('bid', 'po', 'pu', 'pd')
NW, UN = ('nc', 'nr', 'nf'), ('exp', 'no')
EX, PO = ('cf',) + NW, PE + UN


def step(c):
    """bước thầu của 1 dòng rev.cells: m đang mời thầu · c đang chấm thầu (bản dữ liệu cũ chưa có phần tử thứ 7 ⇒ theo loại)"""
    return (c[6] if len(c) > 6 and c[6] else '') or {'bid': 'c', 'po': 'm', 'pu': 'c', 'pd': 'm'}.get(c[3], '')


def has_pic(S, pic):
    return bool(pic and S and S.get('rev') and any(c[1] == pic for c in S['rev'].get('cells') or []))


def person_table(S, pic, n=1):
    """1 Sales, 1 chuyên khoa: chỉ địa bàn người đó phụ trách. Không có số của người đó ⇒ [] (không thay bằng số tổng)."""
    pic = own(pic)
    if not has_pic(S, pic):
        return []
    R, fy = S['rev'], S.get('fy', '')
    C = [c for c in R['cells'] if c[1] == pic and c[3] in EX + PO]
    gn, nh = R.get('gname') or {}, R.get('nh') or {}
    gs = sorted({c[2] for c in C}, key=lambda g: -sum(c[4] for c in C if c[2] == g))
    top, more = gs[:4] if len(gs) <= 4 else gs[:3], [] if len(gs) <= 4 else gs[3:]
    m = lambda ks, g=None, st='': sum(c[4] for c in C if c[3] in ks and (g is None or c[2] in g) and (not st or step(c) == st))
    v = lambda x: usd(x) if round(x) else '—'
    cols = [[g] for g in top] + ([more] if more else [])
    h = lambda k: nfmt(nh.get(pic + '|' + k)) if nh.get(pic + '|' + k) else '—'
    ln = S.get('line'); fr = (R.get('flr') or {}).get(pic); rng = 'A%d:G%d' % tuple(fr) if fr else ''
    tb = lambda k, x: a(S, tab_of(k, ln), x) if k not in ('ex', 'pend', 'nout') else a(S, T_FL, x, rng)
    line = lambda lab, ks, k, bold, st='', tab='': [('<b>%s</b>' % lab) if bold else lab, tb(tab or k, ('<b>%s</b>' if bold else '%s') % h(k)), tb(tab or k, ('%s' if tab in PE and len(ks) == 1 else '<b>%s</b>') % v(m(ks, None, st)))] + [(('<b>%s</b>' if bold else '%s') % v(m(ks, g, st))) for g in cols]
    rows, CT = [], cats(fy)
    nwn = ', '.join(f'{x} {usd(m((k,)))}' for k, x in (('nc', 'chuyển từ hãng khác'), ('nr', 'MANI trúng lại'), ('nf', 'chưa có lịch sử thầu')) if round(m((k,))))
    for lab, ks, k in (('MANI đang cung cấp', EX, 'ex'), ('Đã ra hồ sơ', PE, 'pend'), ('Chưa ra hồ sơ', UN, 'nout')):
        rows.append(line(lab, ks, k, True))
        for c, cs, nm, note in CT:
            if cs[0] in ks:
                note = nwn if c == 'nw' else note
                rows.append(line('&nbsp;&nbsp;&nbsp;' + a(S, tab_of(c, ln), K.esc(nm)) + ('<br>&nbsp;&nbsp;&nbsp;' + K.mute(note) if note else ''), cs, c, False))
        if k == 'pend':   # nhà phân phối của MMH dự = tập con của bước đang mời / đang chấm, không phải mục ngang hàng (người dùng 22/12/2026)
            for st, nm, tab in (('m', 'Đang mời thầu', 'po'), ('c', 'Đang chấm thầu', 'pu')):
                rows.append(line('&nbsp;&nbsp;&nbsp;' + a(S, tab_of(tab, ln), nm), PE, 'st_' + st, False, st, tab))
                for c, sub in (('bid', 'nhà phân phối của MMH dự'), ('pd', 'chưa xác nhận được danh mục')):
                    if round(m((c,), None, st)):
                        rows.append(line('&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;' + K.mute('trong đó ' + sub), (c,), c + '_' + st, False, st, c))
    prov = {}
    for c in C:
        prov[c[0]] = prov.get(c[0], 0) + c[4]
    w = max(60, int(270 / len(cols))) if cols else 270
    names = [K.esc((gn.get(g[0], g[0]) if len(g) == 1 else 'Nhóm khác').replace(' nhãn khoa', '').replace(' nha khoa', '').replace(' (MMG)', '')) for g in cols]
    px, nx = sum(c[4] for c in R['cells'] if c[1] == pic and c[3] == 'px'), nh.get(pic + '|px') or 0
    ttl = f"Doanh số MMH từ thầu {fy} · {LINE_NAME.get(S.get('line'), '')} · địa bàn {pic}"
    return [K.h(n, ttl) if n else K.sub(ttl),
            K.p(f"MANI đang cung cấp <b>{usd(m(EX))}</b> (chuyển tiếp từ {prev_fy(fy)}: {usd(m(('cf',)))}, trúng trong {fy}: {usd(m(NW))}), đã ra hồ sơ <b>{usd(m(PE))}</b>, chưa ra hồ sơ <b>{usd(m(UN))}</b> (Sales đã cập nhật {usd(m(('exp',)))}, Sales chưa cập nhật {usd(m(('no',)))})."),
            K.table(['Loại', 'Số bệnh viện', 'Tổng'] + names, rows, widths=[265, 75, 90] + [w] * len(cols), first_bold=False, right=set(range(1, 3 + len(cols))), hl=lambda r: r[0].startswith('<b>'))] + ([K.p(f"Ngoài số trên: <b>{nfmt(nx)}</b> bệnh viện đang chấm thầu mà nhà phân phối của MMH không có tên trong danh sách dự ({usd(px)} nếu có dự), không cộng vào Đã ra hồ sơ.")] if nx else []) + [
            K.p(K.mute(f"USD theo giá MMH bán cho nhà phân phối, phần phát sinh trong {fy}, {len(prov)} tỉnh thành phụ trách · số liệu lúc {K.esc(S.get('revAt') or '')}."))]


def flow_table(SM, n=1):
    """email tổng hợp tuần: cùng cách chia, theo chuyên khoa và từng Sales"""
    L = [(l, SM[l]) for l in ('surg', 'dent') if (SM.get(l) or {}).get('rev') and SM[l]['rev'].get('cells')]
    if not L:
        return []
    fy = L[0][1].get('fy', '')
    v = lambda x, b=False: (('<b>%s</b>' if b else '%s') % usd(x)) if round(x) else '—'
    rows, G = [], [('cf',), NW, PE, ('exp',), ('no',)]
    for l, S in L:
        C = S['rev']['cells']
        m = lambda ks, pic=None: sum(c[4] for c in C if c[3] in ks and (pic is None or c[1] == pic))
        rows.append(['<b>%s</b>' % a(S, T_FL, K.esc(LINE_NAME[l]))] + [a(S, tab_of(g[0], l), v(m(g), True)) for g in G])
        for pic in sorted({c[1] for c in C}, key=lambda p: -m(EX + PO, p)):
            if m(EX + PO, pic) and pic != '—':
                fr = (S['rev'].get('flr') or {}).get(pic); rows.append(['&nbsp;&nbsp;&nbsp;' + a(S, T_FL, K.esc(pic), 'A%d:G%d' % tuple(fr) if fr else '')] + [a(S, tab_of(g[0], l), v(m(g, pic))) for g in G])
    return [K.h(n, f'Doanh số {fy} theo Sales'),
            K.table(['Chuyên khoa · Sales', f'MANI đang cung cấp, chuyển tiếp từ {prev_fy(fy)}', f'MANI đang cung cấp, trúng trong {fy}', 'Đã ra hồ sơ', 'Chưa ra hồ sơ, Sales đã cập nhật', 'Chưa ra hồ sơ, Sales chưa cập nhật'], rows,
                    widths=[190, 100, 110, 100, 100, 100], first_bold=False, right={1, 2, 3, 4, 5}, hl=lambda r: r[0].startswith('<b>'))]


def stages_row(st, pic=None):
    """1 bảng: số gói theo giai đoạn (từ đầu FY, chỉ gói đọc được dữ liệu có sản phẩm MMH)"""
    if not st:
        return []
    n = (lambda s: (s.get('by') or {}).get(pic, 0)) if pic else (lambda s: s.get('n') or 0)
    kh, tb, mo, kq = st.get('kh') or {}, st.get('tb') or {}, st.get('mo') or {}, st.get('kq') or {}
    kqn = n(kq)
    note_kq = (f"MANI / NPP trúng {kq.get('win', 0)} · NPP trượt {kq.get('lose', 0)} · hãng khác {kq.get('oth', 0)}") if not pic else ''
    return [K.p(K.mute('Gói thầu theo giai đoạn từ 01/09 đầu FY — chỉ gói đã đọc được hồ sơ có sản phẩm MMH:')), K.stats([('Kế hoạch LCNT', str(n(kh)), 'có danh mục SP MMH'), ('Đang mời thầu', str(n(tb)), 'HSMT có hàng MANI'),
                     ('Mở thầu · chờ kết quả', str(n(mo)), (usd(mo.get('usd')) + ' nếu trúng') if (mo.get('usd') and not pic) else ''),
                     ('Đã có kết quả', str(kqn), note_kq)])]


def week_line(w, gname, unit, who='Sales'):
    if not w or not w.get('n'):
        return K.p(f'Tuần này {who} <b>chưa cập nhật</b> cơ hội / doanh số kỳ vọng mới.')
    q = '; '.join(f"{K.esc(gname.get(g, g))} {K.b(nfmt(v))} {K.esc(unit.get(g, 'cái'))}" for g, v in sorted((w.get('q') or {}).items(), key=lambda x: -x[1]) if v)
    return K.p(f"Tuần này {who} cập nhật <b>{w['n']}</b> dòng kỳ vọng ở <b>{w.get('nHosp', 0)}</b> bệnh viện, doanh số kỳ vọng <b>{usd(w.get('exp'))}</b>" + (f': {q}.' if q else '.'))


def block(S, n=None, pic=None, pend=None, week=True, groups=True, title=None):
    """S = kết quả botSum; pend = (số gói NPP đang dự, số gói khả năng cao, doanh số nếu trúng USD) — tuỳ chọn"""
    if not S or not S.get('rev'):
        return []
    R = S['rev']
    pic = own(pic) if pic else pic
    t = (R.get('pics') or {}).get(pic) if pic else R.get('tot')
    if not t:
        return []
    gname, unit = R.get('gname') or {}, R.get('unit') or {}
    head = title or (f"Số liệu {LINE_NAME.get(S.get('line'), '')} · {S.get('fy', '')}" + (f' · {pic}' if pic else ''))
    out = [K.h(n, head) if n else K.sub(head)]
    out.append(K.p(f"Doanh số MMH (USD, tỷ giá 26.000) so với dung lượng thị trường 1 năm <b>{usd(t.get('mkt'))}</b> ở mọi bệnh viện"
                   + (' của địa bàn' if pic else '') + ' · cập nhật ' + K.esc(S.get('revAt') or '') + '.'))
    out += bar(t, S.get('fy', ''))
    if groups:
        out += by_group(t, gname)
    out += stages_row(S.get('stages'), pic)
    if pend:
        out.append(K.p(f"Gói NPP / đại lý của MMH đang dự, chờ kết quả: <b>{pend[0]}</b> gói, khả năng cao <b>{pend[1]}</b> gói"
                       + (f", doanh số MMH nếu trúng <b>{usd(pend[2])}</b>" if pend[2] else '') + '.'))
    if week:
        out.append(week_line((R.get('weekPics') or {}).get(pic) if pic else R.get('week'), gname, unit, 'bạn' if pic else 'Sales'))
    return out
