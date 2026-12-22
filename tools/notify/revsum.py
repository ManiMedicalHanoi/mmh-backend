"""KHỐI SỐ LIỆU ĐẦU EMAIL TỔNG HỢP THẦU (05/12/2026, người dùng: "email tổng hợp lúc nào cũng phải ra phần số").

1 thanh ngang rộng hết email (700 px), mỗi màu 1 loại doanh số MMH (USD, tỷ giá 26.000):
  Chắc chắn (hàng MANI / NPP của MMH đã trúng, phát sinh trong FY) · Đang dự thầu (nếu trúng) · Kỳ vọng (Sales đã cập nhật)
  · Chưa cập nhật (hợp đồng hết hạn trong FY, Sales chưa cập nhật — chỉ Ngoại khoa & Nhãn khoa) · Thị trường còn lại (phần dung lượng chưa ai trong 4 nhóm trên).
Cả thanh = dung lượng thị trường 1 năm (nhu cầu / năm × giá MANI → NPP) ở mọi bệnh viện của địa bàn, mọi nhóm sản phẩm
(Ngoại & Nhãn khoa: dao · chỉ khâu · ghim da · kìm vi phẫu · móc mở vùng bè; Nha khoa: từng nhóm).
+ bảng theo nhóm sản phẩm · gói thầu theo giai đoạn (kế hoạch · mời thầu · mở thầu · kết quả) · Sales tuần này cập nhật kỳ vọng · gói NPP đang dự + khả năng cao.
Nguồn: tender-info botSum (MMH_WatchSum.gs) — bộ dựng kho thị trường tính 6 lượt / ngày.
"""
import mailkit as K

TIERS = [('won', 'Chắc chắn', '#1E6B3A'), ('bid', 'Đang dự thầu', '#3A5CAA'), ('exp', 'Kỳ vọng (Sales)', '#C77700'),
         ('no', 'Hết hạn, Sales chưa cập nhật', '#E3B341'), ('rest', 'Thị trường còn lại', '#D9D9D9')]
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
        return r if r and r.get('ok') else None
    except Exception as e:
        print('botSum lỗi', line, e)
        return None


def bar(t):
    """thanh ngang 700 px nhiều màu + chú thích (giá trị, % dung lượng)"""
    vals = [(k, n, c, max(0, float(t.get(k) or 0))) for k, n, c in TIERS]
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


def by_group(t, gname):
    g = t.get('g') or {}
    rows = []
    for code, x in sorted(g.items(), key=lambda kv: -(kv[1].get('mkt') or 0)):
        if not any(x.get(k) for k in ('won', 'bid', 'exp', 'no', 'mkt')):
            continue
        rows.append([K.esc(gname.get(code, code)), usd(x.get('won')), usd(x.get('bid')), usd(x.get('exp')), usd(x.get('no')), usd(x.get('rest')), f"<b>{usd(x.get('mkt'))}</b>"])
    if not rows:
        return []
    return [K.table(['Nhóm sản phẩm', 'Chắc chắn', 'Đang dự thầu', 'Kỳ vọng', 'Hết hạn, chưa cập nhật', 'Thị trường còn lại', 'Dung lượng / năm'], rows,
                    widths=[190, 85, 85, 85, 85, 90, 80], right={1, 2, 3, 4, 5, 6})]


def fy_table(SM, n=1):
    """22/12/2026 (người dùng: "email kết quả luôn kèm phần đầu là doanh số từ thầu FY68 — đã trúng theo hợp đồng hiện tại, đang tham dự, kỳ vọng, chưa cập nhật;
    tách nhãn khoa, nha khoa, rồi mới tới chi tiết"). SM = {'surg': botSum, 'dent': botSum} ⇒ 1 bảng: tổng · từng chuyên khoa · từng nhóm sản phẩm."""
    C = ('won', 'bid', 'exp', 'no')
    L = [(l, SM[l]) for l in ('surg', 'dent') if (SM.get(l) or {}).get('rev') and SM[l]['rev'].get('tot')]
    if not L:
        return []
    c = lambda v: usd(v) if v else '—'
    b = lambda s: f'<b>{s}</b>'
    fy, at, nw = L[0][1].get('fy', ''), L[0][1].get('revAt') or '', sum(float(S['rev']['tot'].get('nw') or 0) for _, S in L)
    rows = []
    for l, S in L:
        t, gn = S['rev']['tot'], S['rev'].get('gname') or {}
        rows.append([b(K.esc(LINE_NAME[l]))] + [b(c(t.get(k))) for k in C])
        for code, x in sorted((t.get('g') or {}).items(), key=lambda kv: -sum(float(kv[1].get(k) or 0) for k in C)):
            if any(x.get(k) for k in C):
                rows.append(['&nbsp;&nbsp;&nbsp;' + K.esc(gn.get(code, code))] + [c(x.get(k)) for k in C])
    T = {k: sum(float(S['rev']['tot'].get(k) or 0) for _, S in L) for k in C}
    rows.append([b('Tổng')] + [b(c(T[k])) for k in C])
    return [K.h(n, f'Doanh số MMH từ thầu {fy}'),
            K.p(f"Đã trúng <b>{usd(T['won'])}</b>" + (f" (trúng mới trong {K.esc(fy)}: {usd(nw)})" if nw else '') + f", đang tham dự {usd(T['bid'])}, kỳ vọng {usd(T['exp'])}."),
            K.table(['Chuyên khoa · nhóm sản phẩm', 'Đã trúng', 'Đang tham dự', 'Kỳ vọng', 'Hợp đồng hết hạn, Sales chưa cập nhật'], rows, widths=[250, 105, 105, 105, 135],
                    first_bold=False, right={1, 2, 3, 4}, hl=lambda r: r[0].startswith('<b>')),
            K.p(K.mute(f'USD theo giá MMH bán cho nhà phân phối, phần phát sinh trong {fy} · số liệu lúc {at}.'))]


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
    t = (R.get('pics') or {}).get(pic) if pic else R.get('tot')
    if not t:
        return []
    gname, unit = R.get('gname') or {}, R.get('unit') or {}
    head = title or (f"Số liệu {LINE_NAME.get(S.get('line'), '')} · {S.get('fy', '')}" + (f' · {pic}' if pic else ''))
    out = [K.h(n, head) if n else K.sub(head)]
    out.append(K.p(f"Doanh số MMH (USD, tỷ giá 26.000) so với dung lượng thị trường 1 năm <b>{usd(t.get('mkt'))}</b> ở mọi bệnh viện"
                   + (' của địa bàn' if pic else '') + ' · cập nhật ' + K.esc(S.get('revAt') or '') + '.'))
    out += bar(t)
    if t.get('nw'):
        out.append(K.p(K.mute(f"Trong Chắc chắn: trúng mới {S.get('fy', '')} {usd(t.get('nw'))}.")))
    if groups:
        out += by_group(t, gname)
    out += stages_row(S.get('stages'), pic)
    if pend:
        out.append(K.p(f"Gói NPP / đại lý của MMH đang dự, chờ kết quả: <b>{pend[0]}</b> gói, khả năng cao <b>{pend[1]}</b> gói"
                       + (f", doanh số MMH nếu trúng <b>{usd(pend[2])}</b>" if pend[2] else '') + '.'))
    if week:
        out.append(week_line((R.get('weekPics') or {}).get(pic) if pic else R.get('week'), gname, unit, 'bạn' if pic else 'Sales'))
    return out
