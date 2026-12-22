#!/usr/bin/env python3
"""Email TỔNG HỢP TUẦN — mọi gói Kế hoạch LCNT / Mời thầu phát sinh trong tuần có thể có sản phẩm MANI (30/11/2026, người dùng yêu cầu).

Lưới an toàn, không phụ thuộc việc Sales có bấm theo dõi: gói khớp quy tắc nhóm SP MMH hoặc từ khoá (tên gói / HSMT đã đọc chữ),
tách Nha khoa · Nhãn khoa · Ngoại khoa và loại sản phẩm; chủ đầu tư chia 3 nhóm: Khách hàng MANI (có PIC chăm sóc trong CRM) ·
Đã có lịch sử trúng thầu MANI · Chủ đầu tư mới. Dữ liệu: tender-info ▸ botWeek (MMH_WatchWeekly.gs). Gửi bằng mmh.notify (tools/npp/notify_mail.py).

Biến môi trường: WT_BOT_KEY · TW_MODE live | test | dry · TW_TEST_TO (test, tên PIC — mặc định Giang) · TW_FROM / TW_TO (yyyy-mm-dd, tuỳ chọn) · TW_FORCE=1 gửi lại tuần đã gửi
"""
import os, sys, json, html, time, pathlib, datetime, urllib.request, re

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
MAX_ROWS = 120       # số dòng / chuyên khoa trong thân email (đủ ở file Excel đính kèm)
C = {'navy': '#2C4A5E', 'steel': '#5A84A6', 'line': '#BCD4E6', 'cream': '#FBE9B7', 'mute': '#6B7280', 'soft': '#F4F8FB'}


def H(s): return html.escape(str(s if s is not None else ''))


def post(body, tries=4):
    data = json.dumps(dict({'key': KEY}, **body)).encode()
    err = None
    for i in range(tries):
        try:
            req = urllib.request.Request(URL, data=data, headers={'Content-Type': 'application/json'})
            return json.loads(urllib.request.urlopen(req, timeout=330).read().decode('utf-8', 'replace'))
        except Exception as e:
            err = e; time.sleep(10 * (i + 1))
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


BTN = 'display:inline-block;margin:3px 5px 0 0;padding:2px 8px;border:1px solid %s;border-radius:6px;color:%s;text-decoration:none;font-size:12px;white-space:nowrap' % (C['steel'], C['navy'])


def tag_html(x):
    tone = {'cust': 'ok', 'win': 'info', 'new': 'warn'}[x['tag']]
    t = K.color(TAG[x['tag']], tone)
    pics = ', '.join(sorted({c.get('pic') or '' for c in x.get('cust') or [] if c.get('pic')}))
    if pics: t += '<br>' + K.mute('PIC: ' + pics)
    return t


def main_url(x):
    """01/12/2026 (người dùng): bấm tên gói ⇒ hồ sơ (file HSMT có dòng khớp) ⇒ trang gói muasamcong ⇒ Tender Map"""
    s = x.get('src') or {}
    return s.get('doc') or s.get('hsmt') or s.get('page') or x['link']


def src_html(x):
    s = x.get('src') or {}
    out, seen = [], set()
    for u, t in ((s.get('doc'), 'Hồ sơ (dòng khớp)'), (s.get('hsmt'), 'HSMT'), (s.get('page'), 'Trang gói muasamcong'), (x['link'], 'Tender Map')):
        if u and u not in seen: seen.add(u); out.append(K.link(u, t))
    return '<br>'.join(out) or '—'


def match_html(x, spec):
    hs = [h for h in x['hits'] if h['spec'] == spec]
    parts = []
    for h in hs[:3]:
        sn = re.sub(r'\s*\|\s*$', '', re.sub(r'\s+\|\s+', ' · ', str(h.get('snip') or '')))[:220]
        it = h.get('item') or ''
        parts.append(f'<b>{H(h["grp"])}</b>' + (f' · {H(it)}' if it else '') + (f'<br><span style="background:{K.HL}">{H(sn)}</span>' if sn else ''))
    return '<br>'.join(parts)


def pkg_html(x):
    meta = ' · '.join(s for s in [x['no'], dd(x['day']), ('Giá gói ' + money(x['price'])) if x.get('price') else '',
                                  ('đóng thầu ' + dd(x['close'])) if x.get('close') else ''] if s)
    sn = x.get('seen') or {}
    seen = ('<br>' + K.color('Đã báo ' + str(sn.get('at')) + ((' · ' + ', '.join(sn.get('who') or [])) if sn.get('who') else ''), 'mute', bold=False)) if sn.get('at') else ''
    return (K.mute(x['stage'].upper()) + '<br>' + f'<b>{K.link(main_url(x), x["name"][:200])}</b>{seen}<br>' + K.mute(meta))


def seen_txt(x):
    sn = x.get('seen') or {}
    return ('Đã báo ' + sn['at'] + ((' · ' + ', '.join(sn.get('who') or [])) if sn.get('who') else '')) if sn.get('at') else ''


RANK_TXT = {'hi': ('Cơ hội cao', 'ok'), 'part': ('Cơ hội một phần', 'warn'), 'mid': ('Cạnh tranh', 'warn'), 'lo': ('Cơ hội thấp', 'bad'),
            'nobid': ('Chưa có biên bản mở thầu', 'mute')}


def ev_txt(lines):
    """kết luận cấu hình từ đánh giá từng dòng HSMT (tools/msc/pkg_eval.py)"""
    E = [l.get('ev') for l in lines if l.get('ev')]
    if not E: return K.mute('chưa đối chiếu thông số' if lines else 'chưa đọc được HSMT')
    ok = [e for e in E if e.get('v') == 'ok']; no = [e for e in E if e.get('v') == 'no']; gen = [e for e in E if e.get('v') == 'gen']
    out = []
    if ok:
        codes = []
        for e in ok:
            for c in e.get('c') or []:
                if c not in codes: codes.append(c)
        out.append(K.color(f'Mở · MANI đáp ứng {len(ok)}/{len(E)} mặt hàng', 'ok') + ('<br>' + K.mute('Mã: ' + ', '.join(codes[:6]) + ('…' if len(codes) > 6 else '')) if codes else ''))
    if no: out.append(K.color(f'Lệch {len(no)} mặt hàng', 'bad') + '<br>' + K.mute('; '.join((e.get('w') or '')[:70] for e in no[:2])))
    if gen and not ok and not no: out.append(K.color('Mô tả chung — MANI tham dự được', 'info'))
    elif gen: out.append(K.mute(f'{len(gen)} mặt hàng mô tả chung'))
    return '<br>'.join(out)


def lines_txt(lines, n=4):
    out = []
    for l in lines[:n]:
        e = l.get('ev') or {}
        iq = l.get('iq') or {}     # 21/12/2026: SL từ danh mục hàng hóa đầy đủ (máy chủ MMH_WatchQty.gs); dòng mơ hồ (iq.s = amb) ⇒ không in số lượng
        if iq.get('s') == 'amb': e = dict(e, q=0)
        elif iq.get('q'): e = dict(e, q=iq['q'], u=iq.get('u') or e.get('u'))
        q = f" × {e['q']:,.0f} {e.get('u') or ''}".replace(',', '.') if e.get('q') else ''
        out.append(f"<b>{H(l.get('grp') or '')}</b>" + (f" · {H((l.get('item') or '')[:60])}" if l.get('item') else '') + q)
    if len(lines) > n: out.append(K.mute(f'+{len(lines) - n} dòng'))
    return '<br>'.join(out) or K.mute('—')


def short_co(n):
    n = re.sub(r'(?i)^(công ty|cty)\s+(tnhh|cổ phần|cp)?\s*(một thành viên|mtv)?\s*', '', str(n or '')).strip()
    return n[:38]


def bid_eval(x):
    """gói đã đóng thầu: hạng giá NPP của MMH từng phần ⇒ mức cơ hội + chữ"""
    B = x.get('bid') or {}
    lots = B.get('lots') or {}
    if not lots: return 'nobid', K.mute('Chưa có biên bản / bảng nhà thầu')
    N = x.get('npp') or []
    nppn = {str(r.get('npp') or '').lower() for r in N}
    ranks, rows = [], []
    for lot, L in sorted(lots.items()):
        mine = [z for z in (L.get('npp') or [])]
        if not mine: continue
        for z in mine:
            r, pr = z[1], z[2]; ranks.append(r)
            gap = (f" · +{(pr / L['min'] - 1) * 100:.1f}% so giá thấp nhất".replace('.', ',') if L.get('min') and pr and r != 1 else '')
            rows.append(f"{H(z[0])}{(' · phần ' + H(lot)) if lot else ''}: hạng <b>{r or '?'}</b>/{L.get('n')}{gap}")
    if not ranks:
        top = sorted(((L.get('min') or 0, k) for k, L in lots.items() if L.get('min')))
        return 'lo', K.color('NPP của MMH không có tên trong biên bản', 'bad') + (('<br>' + K.mute(f"{B.get('n')} nhà thầu")) if B.get('n') else '')
    r1 = sum(1 for r in ranks if r == 1)
    lv = 'hi' if r1 == len(ranks) else 'part' if r1 else 'mid' if 2 in ranks else 'lo'
    t, tone = RANK_TXT[lv]
    return lv, K.color(t, tone) + '<br>' + '<br>'.join(rows[:4]) + ('<br>' + K.mute(f'+{len(rows) - 4} phần') if len(rows) > 4 else '')


def bidders_txt(x):
    B = x.get('bid') or {}
    if not B.get('lots'): return K.mute('—')
    top = []
    for lot, L in B['lots'].items():
        for nm, pr in (L.get('top') or [])[:3]:
            if nm not in [t[0] for t in top]: top.append((nm, pr))
    return f"<b>{B.get('n') or len(top)}</b> nhà thầu<br>" + '<br>'.join(K.mute(short_co(nm) + (' · ' + money(pr) if pr else '')) for nm, pr in top[:4])


def npp_pre(x, PEND):
    """NPP của MMH đang dự (theo file thầu NPP, trước khi mở thầu)"""
    P = PEND.get(re.sub(r'-\d+$', '', str(x.get('no') or '').upper().replace(' ', '')))
    if not P: return K.mute('Chưa ghi nhận')
    return K.color(', '.join(sorted(P['npp'])) + ' đang dự', 'ok') + ('<br>' + K.mute(', '.join(P['codes'][:5])) if P.get('codes') else '')


def usd(v):
    v = float(v or 0)
    return ('$' + f'{v:,.0f}'.replace(',', '.')) if v else '—'


DENT_NPP = re.compile(r'meci|s\.?p\.?i|nam d[ũu]ng|vi[ệe]t th[áa]i', re.I)


def part_eval(x):
    """khả năng trúng: ① biên bản mở thầu (hạng giá NPP) ② HSMT đã đọc (cấu hình) ⇒ (nhãn, tông, chữ HSMT, chữ mở thầu)"""
    E = [l.get('ev') for l in x.get('lines') or [] if l.get('ev')]
    ok = sum(1 for e in E if e.get('v') == 'ok'); no = sum(1 for e in E if e.get('v') == 'no')
    hs = (f'Cấu hình mở · MANI đáp ứng {ok}/{len(E)}' if ok else '') + (f'{" · " if ok else ""}lệch {no}' if no else '') if E else ''
    if E and not ok and not no: hs = 'Mô tả chung — MANI tham dự được'
    if not hs: hs = ''
    lv, bt = bid_eval(x) if (x.get('bid') or {}).get('lots') else ('', '')
    if bt and '<br>' in bt: bt = 'Mở thầu: ' + bt.split('<br>', 1)[1]   # bỏ nhãn trùng, giữ hạng giá từng phần
    if lv == 'hi': return 'Cao', 'ok', hs, bt
    if lv == 'part': return 'Trung bình – cao', 'ok', hs, bt
    if lv == 'mid': return 'Trung bình', 'warn', hs, bt
    if lv in ('lo',): return 'Thấp', 'bad', hs, bt
    closed = x.get('close') and x['close'] <= datetime.date.today().isoformat()
    mo = K.mute('Đã đóng thầu, chưa có biên bản') if closed else K.mute('Chưa mở thầu' + (' · đóng ' + dd(x['close']) if x.get('close') else ''))
    if ok and not no: return 'Khá (cấu hình đáp ứng)', 'ok', hs, mo
    if no and not ok: return 'Thấp (cấu hình lệch)', 'bad', hs, mo
    if ok and no: return 'Trung bình', 'warn', hs, mo
    return 'Chờ mở thầu', 'mute', hs, mo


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
            items.append(f"{it['code']} × {it['qty']:,.0f}".replace(',', '.'))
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
        ch, tone, hs, mo = part_eval(x)
        out.append(dict(x=x, grp=grp, npp=nppn, items=items, val=val / RATE, mmh=mmh / RATE, ch=ch, tone=tone, hs=hs, mo=mo,
                        inv=x.get('inv') or P.get('hosp') or '', name=x.get('name') or P.get('tender') or x['b']))
    return out


def part_section(rows, n):
    out = [K.h(n, f'NPP / đại lý của MMH đang tham dự · {len(rows)} gói')]
    tot = [['Tổng', f'<b>{len(rows)}</b>', usd(sum(r['val'] for r in rows)), f"<b>{usd(sum(r['mmh'] for r in rows))}</b>",
            usd(sum(r['mmh'] for r in rows if r['tone'] == 'ok'))]]
    by = {}
    for r in rows: by.setdefault(r['grp'], []).append(r)
    sumr = [[g, str(len(L)), usd(sum(r['val'] for r in L)), usd(sum(r['mmh'] for r in L)), usd(sum(r['mmh'] for r in L if r['tone'] == 'ok'))] for g, L in by.items()]
    out.append(K.table(['Nhóm', 'Số gói', 'Giá trị dự thầu', 'Doanh số MMH nếu trúng', 'Trong đó khả năng cao / khá'], sumr + tot, widths=[180, 70, 130, 160, 160], right={1, 2, 3, 4}))
    out.append(K.p(K.mute('USD theo tỷ giá cố định 26.000. Doanh số MMH = SL × giá MANI → NPP. Khả năng: theo biên bản mở thầu (hạng giá NPP) khi đã mở thầu, '
                          'trước đó theo HSMT đã đọc (cấu hình MANI đáp ứng / lệch).')))
    O = {'ok': 0, 'warn': 1, 'mute': 2, 'bad': 3}
    for g in ('Nhãn khoa & Ngoại khoa', 'Nha khoa'):
        L = sorted(by.get(g) or [], key=lambda r: (O[r['tone']], -r['mmh']))
        if not L: continue
        out.append(K.sub(f'{g} · {len(L)} gói'))
        out.append(K.table(['Chủ đầu tư · gói', 'Mặt hàng tham dự', 'Giá trị · doanh số (USD)', 'Đánh giá khả năng'],
            [[f"<b>{H(r['inv'])}</b><br>{K.link(pu(r['x']['b'], 'mo') or r['x'].get('page') or r['x']['link'], r['name'][:110])}<br>{K.mute(r['x']['b'] + (' · đóng thầu ' + dd(r['x']['close']) if r['x'].get('close') else ''))}",
              f"<b>{H(', '.join(r['npp']) or 'NPP của MMH')}</b><br>" + '<br>'.join(H(i) for i in r['items'][:5]) + (K.mute(f'<br>+{len(r["items"]) - 5} mã', raw=True) if len(r['items']) > 5 else ''),
              f"Dự thầu {usd(r['val'])}<br>MMH <b>{usd(r['mmh'])}</b>",
              K.color(r['ch'], r['tone']) + (('<br>' + K.mute('HSMT: ' + r['hs'])) if r['hs'] else '') + '<br>' + r['mo']] for r in L[:80]],
            widths=[220, 170, 120, 190], first_bold=False, right=set()))
    return out


def won_goods(d):
    """22/12/2026 (người dùng: email tổng hợp cũng phải rõ mặt hàng trúng, mã sản phẩm, số lượng): từng dòng hàng MANI trúng thầu có ngày phê duyệt trong 14 ngày
    tới hết tuần báo cáo (kết quả thường tải được sau ngày phê duyệt vài ngày). Gói lấy từ Thông tin thầu MANI ① (botMeet), dòng hàng từ file hàng hóa trúng (botNpp op=rel)."""
    if not NR: return []
    fr = (datetime.date.fromisoformat(d['to'][:10]) - datetime.timedelta(days=14)).isoformat(); P = {}
    for line in ('surg', 'dent'):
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


def won_section(G, n, ALL=()):
    out = [K.h(n, f'Hàng MANI trúng thầu · {len(G)} mặt hàng'), K.p(K.mute('Kết quả phê duyệt trong 14 ngày gần nhất.'))]
    for spec in SPECS:
        L = [g for g in G if g['spec'] == spec]
        if not L: continue
        out.append(K.sub(f"{spec} · {len(L)} mặt hàng · {NR.vnd(sum(g['amt'] or 0 for g in L))} đ"))
        out.append(K.table(['Chủ đầu tư', 'Mặt hàng · mã sản phẩm', 'Số lượng', 'Thành tiền (đ)', 'Nhà thầu trúng'],
            [[f"{K.link(pu(g['no'], 'hh'), g['inv'])}<br>{K.mute(g['no'] + ' · ' + dd(g['appr']))}", NR.goods_name(g, url=pu(g['no'], 'hh')), NR.qty_txt(g['qty'], g['unit']), NR.vnd(g['amt']) if g['amt'] else '—',
              K.link(pu(g['no'], 'nt'), NR.short_bidder(g['win'])) + (f"<br>{K.mute('NPP / đại lý MMH: ' + g['npp'])}" if g['npp'] else '')] for g in L[:60]],
            widths=[180, 230, 75, 95, 120], first_bold=False, right={2, 3}))
        if len(L) > 60: out.append(K.p(K.mute(f'+{len(L) - 60} mặt hàng trong file Excel đính kèm.')))
        X = [g for g in ALL if g['spec'] == spec]
        if len(X) > len(L): out += [K.p(f'Hãng trúng theo loại hàng trong {len({g["no"] for g in X})} gói thầu trên:'), NR.brand_table(X, 40)]   # 22/12/2026
    return out


def build(d, PEND=None, SUM=None):
    """04/12/2026 (người dùng): tổng hợp THEO BƯỚC, giảm dần — ① đã đóng thầu (NPP của MMH dự ⇒ nhà thầu + đánh giá sơ bộ cơ hội: giá, cấu hình)
    ② đã ra hồ sơ mời thầu (NPP của MMH dự hay chưa, cấu hình mở / đóng) ③ đã ra kế hoạch LCNT (sản phẩm dao / chỉ…). Ngắn gọn; danh sách đầy đủ ở Excel."""
    PEND = PEND or {}
    MO = d.get('mo') or []
    P = d['pkgs']
    TB = [x for x in P if x['type'] == 'tbmt']
    # 04/12/2026 (người dùng: "gói chưa đọc được gì thì không gửi"): chỉ gói ĐÃ đọc được dữ liệu —
    # HSMT / kế hoạch: có dòng danh mục đọc trong hồ sơ · đã đóng thầu: có bảng nhà thầu (biên bản / Excel) · NPP đang dự: có mặt hàng (file NPP / biên bản)
    TB = [x for x in TB if x.get('hits')]
    KH = [x for x in P if x['type'] == 'khmt' and x.get('hits')]
    MO = [x for x in MO if (x.get('bid') or {}).get('lots')]
    MOm = [x for x in MO if x.get('npp') or x.get('pend')]
    MOo = [x for x in MO if not (x.get('npp') or x.get('pend')) and x.get('lines')]
    MO = MOm + MOo
    tbm = [x for x in TB if re.sub(r'-\d+$', '', x['no'].upper()) in PEND]
    evl = {x['no']: bid_eval(x) for x in MOm}
    hi = sum(1 for x in MOm if evl[x['no']][0] in ('hi', 'part'))
    rows = [K.p('Dear all,'),
            K.p(f'Hệ thống Theo dõi thầu thông báo tổng hợp tuần <b>{dd(d["from"])} – {dd(d["to"])}</b>: ' + (f'<b>{len(d["won"])}</b> mặt hàng MANI trúng thầu, ' if d.get('won') else '')
                + f'<b>{len(d.get("part") or [])}</b> gói NPP / đại lý của MMH đang tham dự, sau đó là các gói có sản phẩm MANI theo từng bước:')]
    n = 0
    PR = [r for r in part_rows(d, PEND) if r['items']]
    # 05/12/2026 (người dùng): đầu email luôn có phần số — thanh doanh số (chắc chắn · đang dự · kỳ vọng · thị trường còn lại),
    # gói theo giai đoạn, Sales tuần này cập nhật kỳ vọng, gói NPP đang dự + khả năng cao
    # 22/12/2026 (người dùng): bảng TỔNG theo chuyên khoa + nhóm sản phẩm chỉ ở email này; thêm bảng Existing Tender / Potential theo từng Sales
    T1 = RS.fy_table(SUM or {}, n + 1)
    if T1: n += 1; rows += T1
    T2 = RS.flow_table(SUM or {}, n + 1)
    if T2: n += 1; rows += T2
    for line, gname in (('surg', 'Nhãn khoa & Ngoại khoa'), ('dent', 'Nha khoa')):
        L = [r for r in PR if r['grp'] == gname]
        if T1 and T2:
            S1 = (SUM or {}).get(line)
            if S1 and S1.get('rev'):
                rows.append(K.sub(gname))
                rows += RS.stages_row(S1.get('stages'))
                if L: rows.append(K.p(f"Gói nhà phân phối, đại lý của MMH đang dự, chờ kết quả: <b>{len(L)}</b> gói, khả năng cao <b>{sum(1 for r in L if r['tone'] == 'ok')}</b> gói."))
                rows.append(RS.week_line(S1['rev'].get('week'), S1['rev'].get('gname') or {}, S1['rev'].get('unit') or {}))
            continue
        blk = RS.block((SUM or {}).get(line), n + 1, pend=(len(L), sum(1 for r in L if r['tone'] == 'ok'), sum(r['mmh'] for r in L)))
        if blk: n += 1; rows += blk
    # 22/12/2026 (người dùng): số liệu gói thầu đang cung cấp theo từng nhà phân phối, đại lý (nha khoa có nhiều đại lý); tên đại lý, gói thầu, con số = link mở thẳng dữ liệu nguồn
    for line in ('dent', 'surg'):
        sp = RS.supply((SUM or {}).get(line), n + 1)
        if sp: n += 1; rows += sp
    WG = d.get('won') or []
    if WG:
        n += 1
        rows += won_section(WG, n, d.get('wonAll') or [])
    if PR:
        n += 1
        rows += part_section(PR, n)
    rows.append(K.p('<b>Các gói có sản phẩm MANI trong tuần, theo từng bước:</b>'))
    rows.append(K.table(['Bước', 'Số gói', 'NPP của MMH tham dự', 'Ghi chú'], [
        ['Đã đóng thầu', f'<b>{len(MO)}</b>', f'<b>{len(MOm)}</b>', f'{hi} gói cơ hội cao / một phần' if MOm else ''],
        ['Đã ra hồ sơ mời thầu', f'<b>{len(TB)}</b>', f'<b>{len(tbm)}</b>', f'{sum(1 for x in TB if any((h.get("ev") or {}).get("v") == "ok" for h in x["hits"]))} gói MANI có mã đáp ứng cấu hình'],
        ['Đã ra kế hoạch LCNT', f'<b>{len(KH)}</b>', '—', '']], widths=[200, 80, 150, 270], right=set()))
    if MO:
        n += 1
        rows.append(K.h(n, f'Đã đóng thầu · {len(MO)} gói'))
        if MOm:
            rows.append(K.sub(f'NPP của MMH tham dự · {len(MOm)} gói'))
            O = {'hi': 0, 'part': 1, 'mid': 2, 'lo': 3, 'nobid': 4}
            MOm.sort(key=lambda x: O[evl[x['no']][0]])
            rows.append(K.table(['Chủ đầu tư · gói', 'Nhà thầu tham dự', 'Đánh giá sơ bộ', 'Cấu hình'],
                [[f"<b>{H(x['inv'])}</b><br>{K.link(pu(x['no'], 'mo') or x['src'].get('page') or x['link'], x['name'][:120])}<br>{K.mute(x['no'] + ' · đóng ' + dd(x['close']) + (' · giá gói ' + money(x['price']) if x.get('price') else ''))}",
                  bidders_txt(x), evl[x['no']][1], ev_txt(x.get('lines') or [])] for x in MOm[:40]], widths=[230, 150, 190, 130], first_bold=False, right=set()))
        if MOo:
            rows.append(K.sub(f'Có sản phẩm MANI, NPP của MMH không dự · {len(MOo)} gói', 'warn'))
            rows.append(K.table(['Chủ đầu tư · gói', 'Mặt hàng MANI', 'Nhà thầu tham dự'],
                [[f"<b>{H(x['inv'])}</b><br>{K.link(pu(x['no'], 'mo') or x['src'].get('page') or x['link'], x['name'][:110])}<br>{K.mute(x['no'] + ' · đóng ' + dd(x['close']))}",
                  lines_txt(x.get('lines') or [], 3), bidders_txt(x)] for x in MOo[:25]], widths=[280, 250, 170], first_bold=False, right=set()))
    if TB:
        n += 1
        rows.append(K.h(n, f'Đã ra hồ sơ mời thầu · {len(TB)} gói'))
        TB.sort(key=lambda x: (0 if re.sub(r'-\d+$', '', x['no'].upper()) in PEND else 1, 0 if any((h.get('ev') or {}).get('v') == 'ok' for h in x['hits']) else 1, x.get('close') or '9'))
        rows.append(K.table(['Chủ đầu tư · gói', 'Mặt hàng · SL', 'Cấu hình', 'NPP của MMH'],
            [[f"<b>{H(x['inv'])}</b><br>{K.link(main_url(x), x['name'][:120])}<br>{K.mute(x['no'] + (' · đóng thầu ' + dd(x['close']) if x.get('close') else '') + (' · giá gói ' + money(x['price']) if x.get('price') else ''))}",
              lines_txt(x['hits']), ev_txt(x['hits']), npp_pre(x, PEND)] for x in TB[:60]], widths=[230, 200, 150, 120], first_bold=False, right=set()))
        if len(TB) > 60: rows.append(K.p(K.mute(f'+{len(TB) - 60} gói trong file Excel đính kèm.')))
    if KH:
        n += 1
        rows.append(K.h(n, f'Đã ra kế hoạch lựa chọn nhà thầu · {len(KH)} gói'))
        rows.append(K.table(['Chủ đầu tư · gói', 'Sản phẩm trong kế hoạch'],
            [[f"<b>{H(x['inv'])}</b><br>{K.link(main_url(x), x['name'][:130])}<br>{K.mute(x['no'] + ' · ' + dd(x['day']) + (' · giá ' + money(x['price']) if x.get('price') else ''))}",
              lines_txt(x['hits'], 5)] for x in KH[:40]], widths=[360, 340], first_bold=False, right=set()))
    rows.append(K.sign())
    build.empty = not (WG or PR or MO or TB or KH)
    subj = f'[Thầu] Tổng hợp tuần {dd(d["from"])} – {dd(d["to"])} · {len(PR)} gói NPP đang dự · {len(MO)} đóng thầu · {len(TB)} HSMT · {len(KH)} kế hoạch'
    return subj, K.doc(rows)


def excel(d, path):
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill
    except Exception:
        return None
    wb = Workbook(); ws = wb.active; ws.title = 'Gói trong tuần'
    head = ['Chuyên khoa', 'Loại sản phẩm', 'Mức khớp', 'Khớp ở', 'Từ khoá / trích', 'Nhóm chủ đầu tư', 'PIC', 'Chủ đầu tư', 'Tỉnh', 'Bước', 'Số', 'Tên gói', 'Ngày đăng',
            'Giá gói (đ)', 'Đóng thầu', 'HSMT', 'Đã báo trong tuần', 'Hồ sơ', 'Trang gói muasamcong', 'Tender Map']
    ws.append(head)
    for c in ws[1]: c.font = Font(bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor='2C4A5E')
    for x in [y for y in d['pkgs'] if y.get('hits')]:
        pic = ', '.join(sorted({c.get('pic') or '' for c in x.get('cust') or [] if c.get('pic')}))
        for h in x['hits']:
            ws.append([h['spec'], h['grp'], 'Quy tắc' if h['lv'] == 'rule' else 'Từ khoá', h['where'], h.get('snip') or h.get('kw') or '', TAG[x['tag']], pic,
                       x['inv'], x['prov'], x['stage'], x['no'], x['name'], dd(x['day']), x.get('price') or None, dd(x.get('close')), x.get('hsmt') or '', seen_txt(x),
                       h.get('url') or (x.get('src') or {}).get('hsmt') or '', (x.get('src') or {}).get('page') or '', x['link']])
    if d.get('mo'):
        w3 = wb.create_sheet('Đã đóng thầu')
        w3.append(['Chủ đầu tư', 'Tỉnh', 'Số TBMT', 'Tên gói', 'Đóng thầu', 'Giá gói (đ)', 'NPP của MMH dự', 'Số nhà thầu', 'Mặt hàng MANI', 'Trang gói'])
        for x in d['mo']:
            w3.append([x['inv'], x['prov'], x['no'], x['name'], dd(x['close']), x.get('price') or None, ', '.join(sorted({str(r.get('npp')) for r in x.get('npp') or []})),
                       (x.get('bid') or {}).get('n') or None, '; '.join((l.get('grp') or '') + (' · ' + l['item'] if l.get('item') else '') for l in x.get('lines') or []),
                       (x.get('src') or {}).get('page') or x['link']])
    if d.get('won'):
        w4 = wb.create_sheet('Hàng MANI trúng thầu')
        w4.append(['Chuyên khoa', 'Chủ đầu tư', 'Tỉnh', 'Số TBMT', 'Ngày phê duyệt', 'Phần', 'Mặt hàng trúng thầu', 'Mã sản phẩm (ký mã hiệu)', 'Hãng', 'ĐVT', 'Số lượng', 'Đơn giá (đ)', 'Thành tiền (đ)', 'Nhà thầu trúng', 'NPP / đại lý MMH'])
        for g in d['won']:
            w4.append([g['spec'], g['inv'], g['prov'], g['no'], dd(g['appr']), g['lot'], g['name'], g['code'], NR.goods_brand(g), g['unit'], g['qty'] or None, g['price'] or None, g['amt'] or None, g['win'], g['npp']])
    if False:   # 04/12/2026: không gửi danh sách gói chưa đọc được hồ sơ
        w2 = wb.create_sheet('Vật tư KH MANI chưa đọc HSMT')
        w2.append(['Chủ đầu tư', 'Tỉnh', 'Số', 'Tên gói', 'Ngày đăng', 'Đóng thầu', 'HSMT', 'PIC', 'Trang gói muasamcong', 'Tender Map'])
        for x in d['vt']:
            w2.append([x['inv'], x['prov'], x['no'], x['name'], dd(x['day']), dd(x.get('close')), x.get('hsmt') or '',
                       ', '.join(sorted({c.get('pic') or '' for c in x.get('cust') or [] if c.get('pic')})), (x.get('src') or {}).get('page') or '', x['link']])
    for w in wb.worksheets:
        w.freeze_panes = 'A2'; w.auto_filter.ref = w.dimensions
    wb.save(path); return path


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
    d = post(q)
    if not d.get('ok'): print('::error::' + str(d.get('error'))); return 1
    print(f"Tuần {d['from']} → {d['to']}: {len(d['pkgs'])} gói (+{d.get('more', 0)}) · vật tư KH chưa đọc HSMT {len(d.get('vt') or [])} · {d.get('stat')} · {d.get('ms')} ms")
    if MODE == 'live' and d.get('sent') and not FORCE: print('Tuần này đã gửi lúc', d['sent'], '— bỏ qua.'); return 0
    OUT.mkdir(exist_ok=True)
    print('Gói NPP của MMH đang dự (file NPP):', len(PEND), '· đang dự (gộp):', len(d.get('part') or []), '· đóng thầu trong tuần:', len(d.get('mo') or []))
    try: d['won'] = won_goods(d)
    except Exception as e: print('Lỗi đọc hàng MANI trúng:', e); d['won'] = []
    print('Hàng MANI trúng thầu (14 ngày):', len(d['won']), 'mặt hàng')
    if not d['pkgs'] and not d.get('mo') and not d.get('part') and not d['won']:
        print('Không có gói nào trong tuần — không gửi.'); return 0
    try:
        PH.update(NR.load_hits({NR.bare(n) for n in [g['no'] for g in d['won']] + [x['b'] for x in d.get('part') or []] + [x['no'] for x in d.get('mo') or []]}) if NR else {})
    except Exception as e: print('Không đọc được hồ sơ gói:', e)
    SUM = {l: RS.fetch(post, l) for l in ('surg', 'dent')}
    print('botSum:', {l: (bool(v and v.get('rev')), (v or {}).get('stagesErr')) for l, v in SUM.items()})
    subj, body = build(d, PEND, SUM)
    if build.empty:
        print('Không còn gói nào đã đọc được dữ liệu — không gửi.'); return 0
    (OUT / 'weekly.html').write_text('<!-- %s -->\n%s' % (subj, body), encoding='utf-8')
    (OUT / 'data.json').write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
    xl = excel(d, str(OUT / f"Tong_hop_thau_{d['from']}_{d['to']}.xlsx"))
    if MODE == 'dry':
        import collections
        print('dry:', subj)
        print('HSMT (gói mời thầu có khớp):', dict(collections.Counter(x.get('hsmt') for x in d['pkgs'] if x['type'] == 'tbmt')),
              '· nhóm CĐT:', dict(collections.Counter(x['tag'] for x in d['pkgs'])), '· mức:', dict(collections.Counter(x['lv'] for x in d['pkgs'])))
        for x in d['pkgs'][:60]:
            print(' -', TAG[x['tag']], '|', x['stage'], '|', x['lv'], '|', x['inv'][:45], '|', x['name'][:110], '|', '; '.join(f"{h['spec']}/{h['grp']}/{h.get('kw','')}" for h in x['hits'][:3]))
        print('Vật tư KH MANI chưa đọc HSMT:', dict(collections.Counter(x.get('hsmt') for x in d.get('vt') or [])))
        for x in (d.get('vt') or [])[:15]: print(' *', x['inv'][:45], '|', x['name'][:100], '|', x.get('hsmt'))
        try: print('Đọc chữ tài liệu (botText):', json.dumps(post({'action': 'botText', 'op': 'errs'}), ensure_ascii=False)[:3000])
        except Exception as e: print('botText lỗi', e)
        return 0
    if not notify_mail.ready(): print('::error::Chưa có mật khẩu ứng dụng mmh.notify (secret NOTIFY_SMTP_PASS) — không gửi.'); return 1
    to = [str(x).lower() for x in d.get('toMails') or []]; cc = [str(x).lower() for x in d.get('ccMails') or []]
    if not to: print('::error::Không tra được email người nhận', d.get('toNames')); return 1
    notify_mail.send(to, cc, ('[Thử] ' if MODE == 'test' else '') + subj, body, 'Vui lòng xem email ở chế độ HTML.', attach=[xl] if xl else [],
                     name='(Tổng hợp tuần) Gói thầu có thể có sản phẩm MANI')
    mask = lambda e: re.sub(r'^(.{2})[^@]*', r'\1***', e)
    print('Đã gửi tới', ', '.join(d.get('toNames') or []), '(' + ', '.join(mask(x) for x in to) + ') · CC', ', '.join(d.get('ccNames') or []), '(' + ', '.join(mask(x) for x in cc) + ')')
    if MODE == 'live': post({'action': 'botWeek', 'op': 'mark', 'to': d['to']})
    return 0


if __name__ == '__main__':
    sys.exit(main())
