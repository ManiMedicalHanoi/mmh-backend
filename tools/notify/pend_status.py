"""TÌNH HÌNH GÓI NPP CỦA MMH ĐANG THAM DỰ (03/12/2026, người dùng: "gói đang tham dự phải ghi trạng thái đã mở thầu, nếu đã mở thầu thì tóm tắt rất ngắn
hạng mấy về giá và có các bên nào tham dự cùng; link gói thầu mở thẳng hồ sơ mời thầu, không qua app").

Dữ liệu chỉ ĐỌC: tender-info botTT57 hits (hồ sơ bot đã tải: TBMT, HSMT, biên bản mở thầu, bảng "Nhà thầu tham dự") + botNpp sheet (đọc bảng nhà thầu).
  enrich(pends, extra_nos)  ⇒ gắn vào từng gói: st (trạng thái ngắn), opened, lots_r [{lot, who, rank, n, gap, code}], others [tên nhà thầu khác], doc (link HSMT / TBMT / trang gói)
  doc_of(no)                ⇒ link mở thẳng hồ sơ của 1 số TBMT / KHLCNT (dùng cho thông báo khác: "Đã tải hồ sơ …")
Dùng ở: tender_digest.py (email sáng v2 ▸ phần 2, email mode pend).
"""
import re, datetime

try:
    import npp_report as NR
except Exception:   # thiếu dữ liệu catalogue ⇒ email vẫn gửi, chỉ không có tình hình mở thầu
    NR = None

HITS = {}       # số TBMT (bare) ⇒ [hit]
_BID = {}       # file id ⇒ lots
MMH_LT = ('dao', 'chi', 'ghim', 'kim', 'moc', 'tram', 'khoan', 'mmg')


def bare(no):
    return re.sub(r'-\d+$', '', re.sub(r'\s+', '', str(no or '').upper()))


def load(nos):
    """nạp hồ sơ đã tải của các số TBMT / KHLCNT (1 lượt đọc danh sách gói)"""
    want = {bare(n) for n in nos if n} - set(HITS)
    if not want or not NR: return
    try:
        H = NR.load_hits(want)
    except Exception as e:
        print('::warning::Không đọc được hồ sơ đã tải:', e); return
    for k in want: HITS[k] = H.get(k, [])


def files_of(no):
    return [f for h in HITS.get(bare(no), []) for f in (h.get('files') or []) if f.get('url') or f.get('id')]


def info_of(no):
    I = {}
    for h in HITS.get(bare(no), []):
        for k in ('url', 'close', 'open', 'prov', 'price'):
            if h.get(k) and not I.get(k): I[k] = h[k]
    return I


def _pick(fs, *pats, ext=None):
    for p in pats:
        for f in fs:
            s = (f.get('kind') or '') + ' ' + (f.get('name') or '')
            if f.get('url') and re.search(p, s, re.I) and (not ext or re.search(ext, f.get('name') or '', re.I)): return f
    return None


def doc_of(no, kq=False):
    """link mở THẲNG hồ sơ: HSMT (Chương V / yêu cầu kỹ thuật / hồ sơ mời thầu) ⇒ TBMT ⇒ (kết quả: danh sách hàng hóa / KQLCNT) ⇒ trang gói muasamcong"""
    fs = files_of(no)
    pats = [r'yêu cầu về kỹ thuật|yêu cầu kỹ thuật|chương v\b|chuong v\b|hồ sơ mời thầu|\bhsmt\b', r'thông báo mời thầu|\btbmt\b',
            r'kế hoạch lựa chọn|khlcnt|quyết định phê duyệt']
    if kq: pats = [r'danh sách hàng hóa|danh sách hàng hoá', r'kết quả lựa chọn|kqlcnt'] + pats
    for p in pats:
        f = _pick(fs, p)
        if f: return f['url']
    return info_of(no).get('url') or ''


def pdt(s):
    s = str(s or '')
    m = re.search(r'(\d{2})/(\d{2})/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?', s)
    if m: return datetime.datetime(int(m.group(3)), int(m.group(2)), int(m.group(1)), int(m.group(4) or 0), int(m.group(5) or 0))
    m = re.search(r'(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?', s)
    if m: return datetime.datetime(int(m.group(1)), int(m.group(2)), int(m.group(3)), int(m.group(4) or 0), int(m.group(5) or 0))
    return None


LEGAL = re.compile(r'^\s*(?:CÔNG\s+TY|CTY|CÔNG TY)\s+(?:(?:TNHH|CỔ\s+PHẦN|CP|TRÁCH NHIỆM HỮU HẠN)\s+)?(?:(?:MỘT|HAI)\s+THÀNH\s+VIÊN|MTV)?\s*', re.I)


def short(name):
    """tên nhà thầu gọn: bỏ "Công ty TNHH / Cổ phần …" ở đầu, viết hoa chữ đầu"""
    s = re.sub(r'\s+', ' ', str(name or '')).strip()
    s2 = LEGAL.sub('', s).strip(' -–,')
    s = s2 or s
    if s.isupper(): s = ' '.join(w if (len(w) <= 3 and w.isascii() and w not in ('NAM', 'BAC', 'HCM')) else w.capitalize() for w in s.split())   # ABC giữ nguyên, TẾ ⇒ Tế
    return s[:48]


def _rx(x):
    if not NR: return None
    if x.get('src') == 'npp':
        n = (x.get('npp') or [''])[0]
        return NR.NPPRE.get(n) or NR.NPP_ANY
    return NR.NPP_ANY


def _lot_codes(x):
    out = set()
    for l in x.get('lots') or []:
        c = str(l.get('code') or '') or str(l.get('lot') or '').split(' · ')[0]
        if c and not re.search(r'×', c): out.add(NR.lots_key(c))
    return out


def _mani(code):
    c = str(code or '').upper().split(' ')[0]
    return bool(c) and (c in getattr(NR, 'PRICE', {}) or bool(re.match(r'^M[A-Z]{2}\d', c)) or bool(re.match(r'^\d{3,4}[A-Z]?$', c)))


def enrich(pends):
    """gắn tình hình mở thầu vào từng gói đang dự (dict của botPicDay ▸ pend / npp_pend)"""
    if not NR: return
    load([x.get('no') for x in pends])
    now = datetime.datetime.utcnow() + datetime.timedelta(hours=7)
    for x in pends:
        no = bare(x.get('no'))
        fs = files_of(no); I = info_of(no)
        x['doc'] = x.get('doc') or doc_of(no)
        if not x.get('page') and I.get('url'): x['page'] = I['url']
        f_nt = _pick(fs, r'nhà thầu tham dự')
        f_bb = _pick(fs, r'biên bản mở thầu')
        x['bbUrl'] = (f_bb or f_nt or {}).get('url') or ''
        close = pdt(I.get('close') or I.get('open'))
        lots = []
        if f_nt and f_nt.get('id'):
            if f_nt['id'] not in _BID:
                try: _BID[f_nt['id']] = NR.read_bidders(f_nt)
                except Exception as e: print('  không đọc được bảng nhà thầu', no, e); _BID[f_nt['id']] = []
            lots = _BID[f_nt['id']]
        if not lots:
            x['opened'] = ''
            if f_bb:
                x['opened'] = 'x'
                x['st'] = 'Đã mở thầu' + ((' ' + close.strftime('%d/%m')) if close else '') + ' · chưa tải bảng nhà thầu để xếp hạng giá'
            elif close and close <= now:
                x['st'] = 'Đã đóng thầu %s · chưa có biên bản mở thầu' % close.strftime('%d/%m')
            elif close:
                x['st'] = 'Chưa mở thầu · đóng thầu %s' % close.strftime('%d/%m %H:%M').replace(' 00:00', '')
            else:
                x['st'] = 'Chưa có hồ sơ trên hệ thống' if not fs else 'Chưa có biên bản mở thầu'
            continue
        x['opened'] = (close.strftime('%Y-%m-%d') if close else 'x')
        rx = _rx(x); codes = _lot_codes(x)
        items = [i for i in (x.get('items') or []) if i.get('qty')]
        used, R, others, seen_npp = set(), [], {}, False
        for l in lots:
            bids = [b for b in l['bids'] if b.get('name')]
            mine = [i for i, b in enumerate(bids) if re.search(rx, NR.nk(b['name']))]
            if not mine: continue
            k = mine[0]; lt = NR.lot_type(l['name']); seen_npp = True
            it = None
            for j, i in enumerate(items):
                if j in used: continue
                if abs(i['qty'] * (i.get('price') or 0) - (bids[k]['price'] or 0)) <= max(1000, (bids[k]['price'] or 0) * 0.005):
                    it = i; used.add(j); break
            whole = not l.get('code')   # gói KHÔNG chia phần (bảng nhà thầu không có cột Mã phần) ⇒ cả gói = 1 phần, giá dự thầu = tổng các mã NPP chào
            if whole and not it and any(_mani(i.get('code')) for i in items):
                it = {'code': 'Cả gói ' + ', '.join(str(i.get('code') or '?') for i in items[:4]) + (' +%d mã' % (len(items) - 4) if len(items) > 4 else ''), 'qty': sum(i['qty'] for i in items)}
            if not (lt in MMH_LT or (it and _mani(str(it.get('code') or '').replace('Cả gói ', '').split(',')[0])) or NR.lots_key(l['code']) in codes): continue   # phần hàng khác (vd. thủy tinh thể) ⇒ bỏ
            priced = [b for b in bids if b.get('price')]
            rank = (sorted(b['price'] for b in priced).index(bids[k]['price']) + 1) if bids[k].get('price') else 0
            gap = ''
            if rank == 1 and len(priced) > 1:
                p2 = sorted(b['price'] for b in priced)[1]; d = (p2 / bids[k]['price'] - 1) * 100; gap = ('rẻ hơn hạng 2 %d%%' % round(d)) if d >= 1 else 'sát giá hạng 2 (chênh < 1%)'
            elif rank > 1:
                p1 = min(b['price'] for b in priced); gap = 'cao hơn hạng 1 %d%%' % round((bids[k]['price'] / p1 - 1) * 100)
            R.append({'lot': l['code'] or 'cả gói', 'name': l['name'][:60] or 'Cả gói (không chia phần)', 'who': NR.npp_of(bids[k]['name']) or (x.get('npp') or [''])[0], 'rank': rank, 'n': len(bids), 'gap': gap,
                      'code': ('%s × %s' % (it.get('code') or '?', '{:,.0f}'.format(it['qty']).replace(',', '.'))) if it else ''})
            for j, b in enumerate(bids):
                if j != k: others[short(b['name'])] = 1
        x['lots_r'] = R; x['others'] = list(others)
        if R:
            top = sum(1 for r in R if r['rank'] == 1)
            x['st'] = 'Đã mở thầu' + ((' ' + close.strftime('%d/%m')) if close else '') + ((' · hạng 1 ở %d/%d phần' % (top, len(R)) if top else ' · chưa có phần nào giá thấp nhất') if len(R) > 1 else
                                                                                              ' · hạng %d/%d' % (R[0]['rank'], R[0]['n']) if R[0]['rank'] else '')
            x['top'] = top
        else:
            nm = ', '.join(n for n in (x.get('npp') or []) if n) or 'NPP của MMH'
            # 03/12/2026: NPP dự trong LIÊN DANH ⇒ biên bản chỉ ghi tên liên danh, không có tên NPP.
            # 10/12/2026 (người dùng): phần chứa hàng MMH (tên phần HOẶC dòng HSMT, vd. dao nằm trong phần "Thủy tinh thể") vẫn đánh giá theo các nhà thầu dự;
            # liên danh có NPP chỉ nhận khi có bằng chứng (ghi chú / giá khớp file thầu NPP), không thì "Chưa xác định được liên danh có <NPP> tham dự"
            J = []
            if not seen_npp:
                try:
                    J = NR.jv_eval(lots, x.get('items') or [], '', rx, NR.jv_docs([no]).get(no, []),
                                   NR.LINE.get(nm) or (NR.LINE_DENT if nm in ('Meci', 'S.P.I', 'Nam Dũng', 'Việt Thái') else None), nm)
                except Exception as e: print('  không đánh giá được liên danh', no, e)
            lj = []
            for j in J:
                lab = (j['code'] or 'cả gói') + (' · ' + j['name'][:40] if j['name'] else '')
                if j['k'] >= 0:
                    b = j['bids'][j['k']]
                    R.append({'lot': j['code'] or 'cả gói', 'name': j['name'][:60] or 'Cả gói', 'who': '%s (trong %s)' % (nm, short(b['name'])[:40]), 'rank': j['rank'], 'n': j['n'],
                              'gap': 'xác định theo ' + j['how'], 'code': ''})
                    continue
                lj.append({'lot': j['code'], 'name': lab, 'hs': j['hs'][:2], 'n': j['n'], 'npp': nm, 'cands': [short(c)[:40] for c in j['cands']][:3],
                           'bids': [(short(b['name'])[:34], b.get('price') or 0) for b in j['bids'][:4]]})
            x['lj'] = lj[:4]; x['lots_r'] = R
            if R:
                x['top'] = sum(1 for r in R if r['rank'] == 1)
                x['st'] = 'Đã mở thầu' + ((' ' + close.strftime('%d/%m')) if close else '') + ' · %s dự trong liên danh' % nm + (' · hạng %d/%d' % (R[0]['rank'], R[0]['n']) if len(R) == 1 and R[0]['rank'] else '')
            else:
                x['st'] = 'Đã mở thầu' + ((' ' + close.strftime('%d/%m')) if close else '') + (' · %s chỉ dự phần không phải hàng MANI' % nm if seen_npp else
                    ' · biên bản không ghi tên %s — chưa xác định được liên danh có %s tham dự' % (nm, nm) if any(r['cands'] for r in lj) else
                    ' · biên bản mở thầu KHÔNG có tên %s' % nm)

def _ty(v):
    if not v: return ''
    return ('%.2f tỷ' % (v / 1e9)).replace('.', ',') if v >= 1e9 else ('%.0f tr' % (v / 1e6))


def cell(x, K, max_lots=4):
    """ô "Tình hình": trạng thái (màu) · từng phần: hạng giá · cùng dự"""
    st = x.get('st') or ('Đã mở thầu' if x.get('opened') else '')
    if not st: return ''
    tone = 'ok' if x.get('top') else 'warn' if x.get('lots_r') or x.get('lj') or 'KHÔNG có tên' in st else 'info' if x.get('opened') else 'mute'
    out = [K.color(st, tone)]
    for r in (x.get('lots_r') or [])[:max_lots]:
        lab = r['code'] or (r['name'][:45] or 'Phần ' + r['lot'])
        rk = ('hạng <b>%d/%d</b>' % (r['rank'], r['n'])) if r['rank'] else 'chưa rõ giá'
        if r['n'] == 1: rk = '<b>duy nhất</b>'
        out.append('%s · %s%s%s' % (K.esc(lab), K.esc(r['who']) + ' ' if r['who'] else '', rk, (' ' + K.mute(r['gap'])) if r['gap'] else ''))
    for r in (x.get('lj') or []):   # phần có hàng MMH, biên bản không ghi tên NPP: nhà thầu + giá để đánh giá, liên danh có NPP chưa xác định được
        bl = ' · '.join('%d. %s %s' % (i + 1, K.esc(n), K.mute(_ty(p))) for i, (n, p) in enumerate(r.get('bids') or []))
        out.append('%s%s · %d nhà thầu: %s%s' % (K.esc(r['name'][:45]), K.mute(' (HSMT: ' + '; '.join(r['hs'])[:80] + ')') if r.get('hs') else '', r['n'], bl,
                   ' · ' + K.color('Chưa xác định được liên danh có %s tham dự' % (r.get('npp') or 'NPP'), 'warn', bold=False) if r.get('cands') else ' · ' + K.mute('không có liên danh')))
    n = len(x.get('lots_r') or [])
    if n > max_lots: out.append(K.mute('+ %d phần khác' % (n - max_lots)))
    if x.get('lots_r'):
        o = x.get('others') or []
        out.append(K.mute('Cùng dự: ') + (K.esc(', '.join(o[:5])) + (K.mute(' +%d' % (len(o) - 5)) if len(o) > 5 else '') if o else K.color('không có nhà thầu khác', 'ok', bold=False)))
    if x.get('bbUrl'): out.append(K.link(x['bbUrl'], 'Biên bản mở thầu'))
    return '<br>'.join(out)
