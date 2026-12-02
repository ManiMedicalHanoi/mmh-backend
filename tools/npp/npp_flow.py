# -*- coding: utf-8 -*-
# Luồng email thầu từ đầu đến cuối cho 1 gói NPP (người dùng 02/12/2026):
#   ① Kế hoạch LCNT ⇒ cơ hội (trước khi có HSMT) · ② TBMT + HSMT ⇒ yêu cầu kỹ thuật, mã MANI đáp ứng, giá kế hoạch
#   ③ Biên bản mở thầu ⇒ (npp_report.py) · ④ Kết quả ⇒ trúng / trượt, lý do, doanh số MMH từ tháng có kết quả đến hết hợp đồng.
# FLOW_MODE = scan (liệt kê gói Hùng Vĩ / iCare đủ hồ sơ các bước) | sample (dựng + gửi MẪU cả luồng cho FLOW_TO, không ghi trạng thái) | dry
import os, sys, re, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'notify'))
import npp_report as N

FMODE = os.environ.get('FLOW_MODE', 'scan')
FROM = os.environ.get('FLOW_FROM') or '202501'
log = N.log

KINDS = [('tbmt', r'thông báo mời thầu'), ('hsmt', r'yêu cầu về kỹ thuật|chương v\b|chuong v|yeu cau ky thuat|hồ sơ mời thầu|hsmt'),
         ('bb', r'biên bản mở thầu'), ('nt_mo', r'nhà thầu tham dự'), ('kq', r'kết quả lựa chọn|quyết định phê duyệt kết quả|kqlcnt'),
         ('nt', r'danh sách nhà thầu'), ('hh', r'danh sách hàng hóa|danh sách hàng hoá'), ('kh', r'kế hoạch lựa chọn|khlcnt')]

def kinds_of(files):
    s = set()
    for f in files:
        t = (f.get('kind') or '') + ' ' + (f.get('name') or '')
        for k, rx in KINDS:
            if re.search(rx, t, re.I): s.add(k)
    return s

def rows_npp():
    out = {}
    for key, npp in (('tender-hungvi', 'Hùng Vĩ'), ('tender-icare', 'iCare')):
        j = N.get_json(N.B[key]['url'] + '?action=winMap&from=' + FROM)
        for r in j.get('rows') or []:
            no = N.bare(r.get('tbmt'))
            if not re.match(r'^IB\d{8,12}$', no): continue
            P = out.setdefault(no, {'no': no, 'npp': npp, 'hospital': r.get('hospital') or '', 'city': r.get('city') or '', 'tender': r.get('tender') or '',
                                    'items': [], 'res': set(), 'approve': r.get('approve') or '', 'signed': r.get('signed') or '', 'dur': r.get('dur'), 'month': r.get('month')})
            P['res'].add(str(r.get('result') or 'Pending'))
            P['items'].append({'code': str(r.get('pcode') or '').strip(), 'qty': N.num(r.get('qty')), 'price': N.num(r.get('price')), 'unit': r.get('unit') or '',
                               'result': r.get('result') or '', 'wonQty': r.get('wonQty'), 'wonPrice': r.get('wonPrice'), 'note': r.get('note') or ''})
    return out

def all_hits():
    H, off = {}, 0
    while True:
        r = N.post({'action': 'botTT57', 'op': 'hits', 'off': off, 'n': 3000})
        if not r.get('ok'): log('Lỗi đọc danh sách gói:', r.get('error')); break
        for h in r['hits']: H.setdefault(N.bare(h['no']), []).append(h)
        if not r.get('next'): break
        off = r['next']
    return H

def scan():
    P = rows_npp(); H = all_hits()
    log(f'Gói NPP từ {FROM}: {len(P)} · gói đã có trong Theo dõi gói thầu: {sum(1 for k in P if k in H)}')
    tab = []
    for no, pk in P.items():
        hs = H.get(no, [])
        files = [f for h in hs for f in h.get('files', [])]
        ks = kinds_of(files)
        ag = [a for h in hs for a in h.get('agent', [])]
        ks_ag = kinds_of([{'name': a['name'] + ' ' + a.get('tab', '')} for a in ag if a.get('done')])
        res = '/'.join(sorted(pk['res']))
        score = sum(k in ks | ks_ag for k in ('tbmt', 'hsmt', 'bb', 'nt_mo', 'kq', 'nt', 'hh'))
        tab.append((score, no, pk, ks | ks_ag, res, len(ag), sum(1 for a in ag if a.get('done')), [h.get('type') for h in hs]))
    tab.sort(key=lambda x: (-x[0], x[1]))
    for score, no, pk, ks, res, nag, nagd, types in tab[:60]:
        log(f"{no} · {pk['npp']} · {pk['hospital'][:40]} · KQ file NPP: {res} · có: {','.join(sorted(ks)) or '-'} · Agent {nagd}/{nag} · loại tin {','.join(t or '?' for t in types)}")

if __name__ == '__main__':
    if not N.KEY: log('Thiếu WT_BOT_KEY'); sys.exit(1)
    if FMODE == 'scan': scan()

# ═════════════ MẪU CẢ LUỒNG EMAIL (người dùng 02/12/2026) ═════════════
K, H, vnd, usd, nk = N.K, N.H, N.vnd, N.usd, N.nk

def pdf_text_of(files, rx, d):
    f = N.pick(files, rx, ext=r'\.pdf$')
    p = N.blob(f, d) if f else None
    return N.pdftext(p) if p else ''

def hist_of(inv, no):
    """lịch sử thầu của chủ đầu tư: KQTT dao nhãn khoa (mọi hãng) + gói NPP Hùng Vĩ / iCare trước đây"""
    key = nk(inv); toks = [w for w in key.split() if len(w) > 2]
    same = lambda s: (lambda t: t == key or (len(t) > 12 and (t in key or key in t)) or (toks and sum(w in t for w in toks) >= max(3, len(toks) - 1)))(nk(s))
    j = N.get_json(N.B['tender-hungvi']['url'] + '?action=kqttMap&from=201901')
    cols = j.get('cols') or []
    kq = [dict(zip(cols, r)) for r in (j.get('rows') or [])]
    kq = [r for r in kq if same(r.get('buyer', '')) and N.bare(r.get('tbmt')) != no]
    return kq

def why_cat(t):
    t = nk(t)
    if not t: return ''
    if re.search(r'ky thuat|thong so|dap ung yeu cau|tieu chuan|cau hinh|mau', t): return 'Kỹ thuật'
    if re.search(r'nang luc|kinh nghiem|hop dong tuong tu|tai chinh|doanh thu', t): return 'Năng lực, kinh nghiệm'
    if re.search(r'bao dam|hieu luc|tu cach|giay phep|cam ket|ho so|uy quyen', t): return 'Hồ sơ, bảo đảm dự thầu'
    if re.search(r'gia|xep hang|thap nhat|xep thu', t): return 'Giá'
    return 'Khác'

def chance_tone(c): return {'Cao': 'ok', 'Trung bình': 'warn', 'Thấp': 'bad'}.get(c, 'mute')

def mail_kh(R, KH, hist, who_to):
    """① Kế hoạch LCNT ⇒ cơ hội trước khi có HSMT"""
    inv = R['inv']; pk = R['pk']
    rows = [K.p(f'Dear {H(who_to)},'), K.p(f"Kế hoạch lựa chọn nhà thầu: <b>{H(inv)}</b>" + (f" · {H(KH['no'])}" if KH.get('no') else '') + '.')]
    # hợp đồng hiện tại (KQTT gần nhất) + hãng
    hist = sorted(hist, key=lambda r: str(r.get('dec') or r.get('pub') or ''), reverse=True)
    last = hist[0] if hist else None
    brands = {}
    for r in hist[:40]:
        b = (r.get('mfrNorm') or r.get('mfr') or r.get('brand') or '?').strip()
        brands[b] = brands.get(b, 0) + (N.num(r.get('qty')) or 0) * (N.num(r.get('price')) or 0)
    tot = sum(brands.values()) or 1
    mani = sum(v for b, v in brands.items() if 'mani' in nk(b))
    exp = str((last or {}).get('exp') or '')[:10]
    if not hist: ch, why = 'Chưa rõ', 'Chưa có kết quả trúng thầu dao nhãn khoa trước đây ở đơn vị này.'
    elif mani / tot >= 0.5: ch, why = 'Cao', f"MANI đang chiếm {round(mani / tot * 100)}% giá trị dao nhãn khoa đã trúng ở đơn vị này."
    elif mani: ch, why = 'Trung bình', f"MANI chiếm {round(mani / tot * 100)}% giá trị dao nhãn khoa đã trúng, còn lại là hãng khác."
    else: ch, why = 'Thấp', 'Các gói dao nhãn khoa trước đây ở đơn vị này đều do hãng khác trúng.'
    rows.append(K.h(1, 'Tổng quan'))
    rows.append(K.stats([('Giá gói thầu', f"{vnd(KH['price'])} đ" if KH.get('price') else '—', ''),
                         ('Thời gian hợp đồng', KH.get('dur') or '—', ''),
                         ('Hợp đồng gần nhất hết hạn', exp or '—', str((last or {}).get('brand') or '')[:30] if last else ''),
                         ('Cơ hội', ch, '')]))
    rows.append(K.kv([('Chủ đầu tư', H(inv)), ('Gói thầu', H(KH.get('name') or R['name'])),
                      ('Hình thức', H(' · '.join(x for x in [KH.get('form'), KH.get('method')] if x)) or '—'),
                      ('Nguồn vốn', H(KH.get('src') or '—')), ('Dự kiến mời thầu', H(KH.get('when') or '—')),
                      ('Phê duyệt kế hoạch', H(KH.get('date') or '—'))], 150))
    if hist:
        rows.append(K.sub('Dao nhãn khoa đã trúng thầu tại đơn vị (gần nhất)'))
        rows.append(K.table(['Ngày QĐ', 'Mặt hàng', 'Hãng · mã', 'SL', 'Đơn giá trúng', 'Hết hạn'],
                            [[H(str(r.get('dec') or r.get('pub') or '')[:10]), H(str(r.get('pname') or '')[:42]), H(' · '.join(x for x in [str(r.get('brand') or r.get('mfr') or '')[:22], str(r.get('pcode') or '')[:20]] if x)),
                              vnd(N.num(r.get('qty')) or 0), f"{vnd(N.num(r.get('price')) or 0)} đ", H(str(r.get('exp') or '')[:10])] for r in hist[:8]],
                            widths=[80, 220, 120, 60, 120, 100], hl=lambda x: 'mani' in nk(x[2])))
    rows.append(K.p('<b>Kết luận:</b> ' + K.color(f"Cơ hội {ch.lower()}: {why}", chance_tone(ch))))
    return rows

def mail_tb(R, who_to):
    """② TBMT + HSMT ⇒ yêu cầu kỹ thuật, mã MANI đáp ứng, giá kế hoạch, cơ hội trước mở thầu"""
    F = R['F']; VS, mine, nrel = N.mo_views(R)
    rows = [K.p(f'Dear {H(who_to)},'), K.p(f"Mời thầu: <b>{H(R['inv'])}</b> · TBMT {H(R['pk']['no'])}.")]
    fit = [V for V in VS if V['codes']]
    okp = [V for V in fit if V['mins'] and V['plu'] and min(p for _, p in V['mins']) <= V['plu']]
    rows.append(K.h(1, 'Tổng quan'))
    rows.append(K.stats([('Giá gói thầu', f"{vnd(R['price'])} đ" if R['price'] else '—', f"{F.get('Số lượng phần (lô)') or len(R['lots'])} lô"),
                         ('Lô có hàng MANI', f'{nrel} lô', f'{len(fit)} lô có mã đáp ứng'),
                         ('Đóng thầu', (F.get('Thời điểm đóng thầu') or '—')[:16], ''),
                         ('Cơ hội', 'Cao' if okp else ('Trung bình' if fit else 'Thấp'), f'{len(okp)} lô giá min ≤ giá KH' if fit else 'chưa có mã đáp ứng')]))
    rows.append(K.kv([('Chủ đầu tư', H(R['inv'])), ('Gói thầu', H(N.name_or(R['name']))),
                      ('Hình thức', H(' · '.join(x for x in [F.get('Hình thức lựa chọn nhà thầu'), F.get('Phương thức lựa chọn nhà thầu')] if x)) or '—'),
                      ('Hợp đồng', H(' · '.join(x for x in [F.get('Loại hợp đồng'), F.get('Thời gian thực hiện gói thầu')] if x)) or '—'),
                      ('Bảo đảm dự thầu', H(F.get('Số tiền đảm bảo dự thầu') or '—'))], 150))
    trs = []
    for V in VS:
        l = V['l']; mn = min((p for _, p in V['mins']), default=0)
        L = [f"Mã MANI đáp ứng: {', '.join(V['codes'])}." if V['codes'] else ('Chưa có HSMT để đối chiếu mã.' if not R['kytxt'] else 'Không có mã MANI khớp HSMT.')]
        if mn and V['plu']: L.append(f"Giá min BV công MANI {vnd(mn)} đ, {N._cmp(mn, V['plu'], 'giá KH')}.")
        trs.append([H(l['code']) + '<br>' + K.mute(l['name'][:40] + (f" · {vnd(V['q'])} {V['u']}" if V['q'] else '')),
                    f"{vnd(V['plu'])} đ" if V['plu'] else '—', H((l.get('spec') or '')[:160]) or K.mute('chưa tìm thấy trong HSMT'), '<br>'.join(H(x) for x in L)])
    rows.append(K.h(2, 'Yêu cầu kỹ thuật và mã MANI'))
    rows.append(K.table(['Lô', 'Đơn giá KH', 'Yêu cầu chính', 'Nhận định'], trs, widths=[140, 85, 255, 220], right={1}))
    ch = 'Cao' if okp else ('Trung bình' if fit else 'Thấp')
    kl = (f"Cơ hội cao: {len(okp)} lô có mã MANI đáp ứng và giá min BV công không vượt giá KH." if okp else
          f"Cơ hội trung bình: có mã MANI đáp ứng nhưng chưa đủ giá KH để so." if fit else 'Cơ hội thấp: chưa có mã MANI khớp yêu cầu kỹ thuật.')
    rows.append(K.p('<b>Kết luận:</b> ' + K.color(kl, chance_tone(ch))))
    return rows

def mail_kq(R, k, who_to):
    """④ Kết quả ⇒ trúng / trượt từng lô, lý do, doanh số MMH từ tháng có kết quả đến hết hợp đồng"""
    VS, mine, nrel = N.mo_views(R)
    who = R['nppl']
    kd = N.dparse(k.get('kqDate')) or datetime.date.today()
    dur = R['dur'] or 12
    kl = {N.lots_key(x): v for x, v in (k.get('lots') or {}).items() if not x.startswith('n:')}
    val = {id(v['lot']): v for v in R['val']}
    trs, won, lost, mmh = [], [], [], 0
    for V in VS:
        l, me = V['l'], V['me']
        ents = kl.get(N.lots_key(l['code'])) or []
        w = [e for e in ents if e[3]]
        my = next((e for e in ents if me is not None and (nk(e[0]) == nk(me['name']) or re.search(N.NPPRE.get(R['pk']['npp'], '^$'), nk(e[0])))), None)
        if me is None and not w: continue
        wp = V['up'](w[0][1]) if w else 0
        L = []
        if me is not None and my and my[3]:
            res = K.color('Trúng', 'ok'); won.append(V); mmh += (val.get(id(l)) or {}).get('mmh') or 0
            L.append(f"{who} trúng {vnd(wp)} đ" + (f", {N._cmp(wp, V['plu'], 'giá KH')}." if V['plu'] else '.'))
        elif me is not None:
            res = K.color('Không trúng', 'bad'); lost.append(V)
            c = why_cat(my[2] if my else '')
            if w: L.append(f"{N.short_name(w[0][0])} trúng {vnd(wp)} đ" + (f", {N._cmp(wp, V['plu'], 'giá KH')}." if V['plu'] else '.'))
            mu = V['up'](me['price'])
            if w and wp: L.append(f"{who} chào {vnd(mu)} đ, {N._cmp(mu, wp, 'giá trúng')}.")
            L.append('Lý do: ' + (f"{c} — {my[2][:120]}" if my and my[2] else ('Giá' if w and mu > wp else 'chưa ghi trong kết quả')) + '.')
        else:
            res = K.mute('Không dự')
            if w: L.append(f"{N.short_name(w[0][0])} trúng {vnd(wp)} đ" + (f", {N._cmp(wp, V['plu'], 'giá KH')}." if V['plu'] else '.'))
        G = [g for g in (l.get('won_goods') or []) if g.get('brand') or g.get('code')]
        hg = '<br>'.join(H(' · '.join(x for x in [g['brand'], g['code']] if x)) for g in G[:3]) or K.mute('chưa có danh sách hàng hóa')
        trs.append([H(l['code']) + '<br>' + K.mute(l['name'][:36]), (H(N.short_name(w[0][0])) if w else '—') + '<br>' + hg, res, '<br>'.join(H(x) for x in L)])
    fy, rem, cm, _, _ = N.fy_split(mmh, kd, dur) if mmh else (N.fy_of(kd), 0, 0, 0, 0)
    end = N.add_month(kd, dur - 1)
    nd = len(won) + len(lost)
    if won and not lost: ch, txt = 'ok', f"{who} trúng cả {len(won)} lô dự. Doanh số MMH {usd(mmh / dur)}/tháng từ {kd.strftime('%m/%Y')} đến {end.strftime('%m/%Y')}, FY{fy}: {usd(cm)}."
    elif won: ch, txt = 'warn', f"{who} trúng {len(won)}/{nd} lô. Doanh số MMH {usd(mmh / dur)}/tháng, FY{fy}: {usd(cm)}."
    elif lost: ch, txt = 'bad', f"{who} không trúng lô nào. Lý do chính: {', '.join(sorted({why_cat((next((e for e in (kl.get(N.lots_key(V['l']['code'])) or []) if nk(e[0]) == nk(V['me']['name'])), ['', 0, '']))[2]) or 'Giá' for V in lost}))}."
    else: ch, txt = 'mute', f"{who} không dự lô nào có hàng MANI."
    rows = [K.p(f'Dear {H(who_to)},'), K.p(f"Kết quả lựa chọn nhà thầu: <b>{H(R['inv'])}</b> · TBMT {H(R['pk']['no'])}" + (f", phê duyệt {kd.strftime('%d/%m/%Y')}." if k.get('kqDate') else '.'))]
    rows.append(K.h(1, 'Tổng quan'))
    rows.append(K.stats([('Kết quả', f'{len(won)}/{nd} lô' if nd else '—', 'NPP trúng'),
                         ('Giá trị trúng', f"{vnd(sum(V['me']['price'] for V in won))} đ" if won else '—', ''),
                         ('Doanh số MMH / tháng', usd(mmh / dur) if mmh else '—', f"{kd.strftime('%m/%Y')} – {end.strftime('%m/%Y')}" if mmh else ''),
                         (f'Doanh số MMH FY{fy}', usd(cm) if mmh else '—', f'{min(dur, rem)} tháng' if mmh else '')]))
    rows.append(K.h(2, 'Kết quả từng lô'))
    rows.append(K.table(['Lô', 'Nhà thầu trúng · hãng · mã', who, 'Nhận định'], trs, widths=[130, 170, 80, 320], right=set(), hl=lambda x: 'Trúng' in x[2] and 'Không' not in x[2]))
    rows.append(K.p('<b>Kết luận:</b> ' + K.color(txt, ch)))
    return rows

def kh_fields(txt):
    lab = ['Tên KHLCNT', 'Tên kế hoạch LCNT', 'Tên gói thầu', 'Giá gói thầu', 'Nguồn vốn', 'Hình thức lựa chọn nhà thầu', 'Phương thức lựa chọn nhà thầu',
           'Thời gian bắt đầu tổ chức lựa chọn nhà thầu', 'Thời gian tổ chức lựa chọn nhà thầu', 'Loại hợp đồng', 'Thời gian thực hiện gói thầu', 'Thời gian thực hiện hợp đồng',
           'Ngày phê duyệt', 'Số quyết định phê duyệt', 'Ngày đăng tải', 'Mã KHLCNT', 'Chủ đầu tư', 'Bên mời thầu']
    g = lambda *ks: next((N.field(txt, k, lab + N.TBL) for k in ks if N.field(txt, k, lab + N.TBL)), '')
    return {'name': g('Tên gói thầu'), 'price': N.num(g('Giá gói thầu')), 'src': g('Nguồn vốn'), 'form': g('Hình thức lựa chọn nhà thầu'), 'method': g('Phương thức lựa chọn nhà thầu'),
            'when': g('Thời gian bắt đầu tổ chức lựa chọn nhà thầu', 'Thời gian tổ chức lựa chọn nhà thầu'), 'dur': g('Thời gian thực hiện gói thầu', 'Thời gian thực hiện hợp đồng'),
            'date': g('Ngày phê duyệt', 'Ngày đăng tải')[:10]}

def sample(no):
    FROMS = '201901'
    global FROM; FROM = FROMS
    P = rows_npp(); pk = P.get(no)
    if not pk: log('Không thấy gói trong file thầu NPP:', no); return
    pk = dict(pk, pending=True)
    q = N.post({'action': 'botRoute', 'op': 'pkg', 'no': no, 'dry': 1}, tries=2)   # đặt tải phần còn thiếu (KHLCNT, HSMT…) cho lượt sau
    log(f"  phân tích gói: KHLCNT {q.get('plan') or '-'} · thiếu {','.join(q.get('missing') or []) or 'không'}{' + KHLCNT' if q.get('needKh') else ''} · đặt tải: {q.get('queued') or '-'}")
    Hh = all_hits(); hits = Hh.get(no, [])
    log(f"== {no} · {pk['npp']} · {pk['hospital']} · KQ file NPP: {'/'.join(sorted(pk['res']))}")
    R, why = N.build_mo(pk, hits)
    if not R: log('  không dựng được:', why); return
    d = os.path.join(N.WORK, no); os.makedirs(d, exist_ok=True)
    files = [f for h in hits for f in h.get('files', [])]
    ttb = pdf_text_of(files, r'thông báo mời thầu', d)
    m = re.search(r'\b(PL\d{8,12})', ttb); plan = (m.group(1) if m else '') or N.bare(q.get('plan') or '')
    khf = [f for h in Hh.get(plan, []) for f in h.get('files', [])] if plan else []
    tkh = pdf_text_of(khf, r'kế hoạch', d) if khf else ''
    log(f"  KHLCNT: {plan or 'không thấy số'} · đã tải: {'có' if tkh else 'chưa'} · file: {', '.join((f.get('kind') or f.get('name') or '')[:30] for f in khf) or '-'}")
    if tkh: log('  [KH]', re.sub(r'\s+', ' ', tkh)[:1500])
    KH = kh_fields(tkh) if tkh else {}
    if not KH.get('name'): KH = dict(KH, name=R['name'], price=KH.get('price') or R['price'], src=KH.get('src') or R['F'].get('Nguồn vốn'),
                                     form=KH.get('form') or R['F'].get('Hình thức lựa chọn nhà thầu'), method=KH.get('method') or R['F'].get('Phương thức lựa chọn nhà thầu'),
                                     dur=KH.get('dur') or R['F'].get('Thời gian thực hiện gói thầu'))
    KH['no'] = plan
    hist = hist_of(R['inv'], no)
    log(f"  lịch sử KQTT dao nhãn khoa tại đơn vị: {len(hist)} dòng")
    k = N.post({'action': 'botNpp', 'op': 'kq', 'no': no})
    log(f"  kết quả: {'có' if k.get('hasKq') else 'chưa'} · ngày {k.get('kqDate') or '-'} · lô {len(k.get('lots') or {})}")
    to = os.environ.get('NPP_TEST_TO') or 'Giang'
    mails = [('1', 'Kế hoạch lựa chọn nhà thầu', mail_kh(R, KH, hist, to)), ('2', 'Mời thầu · HSMT', mail_tb(R, to)),
             ('3', 'Biên bản mở thầu', N.mo_email(R, 'mo', to))]
    if k.get('hasKq'): mails.append(('4', 'Kết quả lựa chọn nhà thầu', mail_kq(R, k, to)))
    else: log('  chưa có kết quả ⇒ không có email bước 4')
    for i, lab, rows in mails:
        html_ = K.doc(rows + [K.sign()])
        subj = f"[Mẫu luồng {i}/4] {lab} – {R['inv'][:70]} – {no}"
        open(os.path.join(N.OUTD, f'{no}_{i}.html'), 'w', encoding='utf-8').write(html_)
        chk = N.vi_check(subj, html_)
        if chk: log('  CẢNH BÁO chính tả:', '; '.join(chk))
        if os.environ.get('FLOW_SEND', '1') != '1': log('  (không gửi)', subj); continue
        pr = N.post({'action': 'botNpp', 'op': 'prep', 'no': no, 'stage': 'mo', 'testTo': to, 'mode': 'test', 'prov': R['pk']['city'], 'text': R['inv']}, tries=2)
        if not pr.get('ok') or not pr.get('to'): log('  không tra được người nhận:', pr.get('error') or pr.get('skip')); return
        mid = N.NM.send(pr['to'], [], subj, html_, name=f'(Mẫu luồng thầu) {R["inv"][:40]}')
        log(f'  đã gửi mẫu {i}/4 → {to}')

import datetime
if FMODE == 'sample' and __name__ == '__main__':
    for x in N.ONLY or []: sample(x)
