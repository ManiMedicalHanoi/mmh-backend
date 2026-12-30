"""FOLLOW UP THẦU trong email tổng hợp thầu thứ Sáu (30/12/2026, người dùng yêu cầu: Sales cập nhật bao nhiêu, gói nào đã cập nhật, gói nào chưa, gửi Sales và quản lý vào cuối tuần).
Đọc bảng "Follow up thầu MMH" qua crm-surgical, crm-dental ▸ fuFlwStat (MMH_FollowList.gs; commit=1 ⇒ ghi nhận luôn phần Sales vừa điền trên Google Sheet).
fetch() ⇒ dữ liệu 2 nhóm · section(F, d, n) ⇒ các dòng của mục trong thư · excel(wb, F) ⇒ thêm sheet "Follow up thầu". Kho công khai: nhật ký chỉ in số đếm."""
import json, pathlib, time, urllib.parse, urllib.request
import mailkit as K

ROOT = pathlib.Path(__file__).resolve().parents[2]
B = json.load(open(ROOT / 'backends.json', encoding='utf-8'))
APP = {'surg': 'crm-surgical', 'dent': 'crm-dental'}
MAP = 'https://manimedicalhanoi.github.io/Tender-Result/kqtt/'
GN = {'MK-DAO': 'Dao nhãn khoa', 'MK-CHI': 'Chỉ khâu nhãn khoa', 'NG-MANIPLER': 'Kìm đính da', 'MK-MOC-BE': 'Móc mở vùng bè', 'MK-KEP': 'Kìm vi phẫu', 'NK-MUI-KHOAN': 'Mũi khoan nha khoa', 'NK-TRAM-TAY': 'Trâm tay',
      'NK-TRAM-MAY': 'Trâm máy', 'NK-TRAM-BIT': 'Dụng cụ trám bít', 'NK-CHI': 'Chỉ khâu nha khoa', 'NK-COMPOSITE': 'Composite', 'NK-KEO-DAN': 'Keo dán', 'NK-TAY-TRANG': 'Tẩy trắng'}
TT = {'mt': 'Đang mời thầu', 'cho': 'Chờ kết quả', 'kh': 'Có kế hoạch mới', 'ma': 'MANI đang cung cấp', 'hk': 'Hãng khác đang cung cấp', 'ht': 'Hợp đồng đã hết hạn'}
UP = {'ok': 'Đã cập nhật', 'no': 'Không tham dự', 'old': 'Cần cập nhật lại', 'part': 'Thiếu SL, tháng hiệu lực', '': 'Chưa cập nhật'}
MUC = {2: ('Dự được', 'ok'), 1: ('Cần xem lại', 'warn'), -1: ('Khó dự', 'bad')}

usd = lambda v: '$' + f'{float(v or 0):,.0f}'.replace(',', '.')
so = lambda v: f'{float(v or 0):,.0f}'.replace(',', '.')
dm = lambda s: f'{s[8:10]}/{s[5:7]}/{s[:4]}' if len(str(s or '')) >= 10 else ''
mon = lambda s: f'{s[5:7]}/{s[:4]}' if len(str(s or '')) >= 7 else ''


def _get(app, q, tries=3):
    u = (B[app].get('url') or f"https://script.google.com/macros/s/{B[app]['deploymentId']}/exec") + '?' + urllib.parse.urlencode({'key': str(B[app]['sheetId'])[-8:], **q})
    for i in range(tries):
        try:
            with urllib.request.urlopen(u, timeout=170) as r: j = json.loads(r.read().decode('utf-8'))
            if j.get('ok') or j.get('code') != 'BUSY': return j
        except Exception as e: j = {'ok': False, 'error': type(e).__name__}
        time.sleep(8 * (i + 1))
    return j


def fetch():
    F = {}
    for ln, app in APP.items():
        j = _get(app, {'action': 'fuFlwStat', 'commit': '1'})
        if j.get('ok') and j.get('rows'): F[ln] = {'url': j.get('url') or '', 'rows': [dict(zip(j['cols'], r)) for r in j['rows']]}
        else: print('::warning::Follow up thầu', ln, 'chưa đọc được:', str(j.get('error') or 'trống')[:120])
    print('Follow up thầu:', {l: len(v['rows']) for l, v in F.items()})
    return F


def expect(r):
    """(giá trị, Sales đã cập nhật?) — cùng cách tính với app ▸ kqtt/moi/follow.js ▸ kv"""
    if r['up'] == 'ok': return float(r.get('exp') or 0), True
    if r['up'] == 'no': return 0.0, True
    return float(r.get('usd') or 0), False


def _hosp(r, sub=''):
    t = ', '.join(x for x in (GN.get(r['g'], r['g']), r.get('prov') or '', sub) if x)
    return f"{K.b(r['name'])}<br>{K.mute(t)}"


def _need(r):
    return f"{so(r['need'])}<br>{K.mute(usd(r['usd']))}" if r.get('need') else K.mute('chưa rõ')


def _cap(L, n, t):
    return [K.p(K.mute(f'Còn {so(len(L) - n)} {t} trong file Excel đính kèm.'))] if len(L) > n else []


def section(F, d, n, cap=10):
    """d = {'from', 'to'} của tuần (thứ Bảy ⇒ thứ Sáu)"""
    A = [r for v in F.values() for r in v['rows']]
    if not A: return []
    S = {}
    for r in A:
        o = S.setdefault(r.get('pic') or 'Chưa phân công', dict(n=0, ok=0, old=0, chua=0, sl=0.0, ht=0.0)); v, s = expect(r); o['n'] += 1
        o['ok' if r['up'] in ('ok', 'no') else 'old' if r['up'] == 'old' else 'chua'] += 1; o['sl' if s else 'ht'] += v
    T = {k: sum(o[k] for o in S.values()) for k in ('n', 'ok', 'old', 'chua', 'sl', 'ht')}
    wk = sorted((r for r in A if r.get('by') and d['from'][:10] <= str(r.get('at') or '')[:10] <= d['to'][:10]), key=lambda r: str(r['at']), reverse=True)
    rows = [K.h(n, f"Follow up thầu · {so(len({(r['name'], r['prov']) for r in A}))} bệnh viện"),
            K.p(f"Doanh số kỳ vọng <b>{usd(T['sl'] + T['ht'])}</b>/năm: Sales đã cập nhật <b>{usd(T['sl'])}</b>, hệ thống ước tính <b>{usd(T['ht'])}</b>. Trong tuần Sales cập nhật <b>{so(len(wk))}</b> nhu cầu, còn <b>{so(T['chua'] + T['old'])}</b> nhu cầu cần cập nhật."),
            K.table(['Sales', 'Cần follow', 'Đã cập nhật', 'Cần cập nhật lại', 'Chưa cập nhật', 'Sales kỳ vọng', 'Hệ thống ước tính', 'Tổng/năm'],
                    [[K.esc(p), so(o['n']), so(o['ok']), so(o['old']), so(o['chua']), usd(o['sl']), usd(o['ht']), f"<b>{usd(o['sl'] + o['ht'])}</b>"] for p, o in sorted(S.items(), key=lambda x: -(x[1]['sl'] + x[1]['ht']))]
                    + [['<b>Cộng</b>'] + [f'<b>{x}</b>' for x in (so(T['n']), so(T['ok']), so(T['old']), so(T['chua']), usd(T['sl']), usd(T['ht']), usd(T['sl'] + T['ht']))]],
                    widths=[120, 70, 75, 80, 75, 90, 100, 90], right={1, 2, 3, 4, 5, 6, 7}),
            K.foot('Một nhu cầu là một nhóm sản phẩm tại một bệnh viện đang có gói thầu, có kế hoạch mới, có hợp đồng còn từ 6 tháng trở xuống hoặc đã hết hạn trong 12 tháng qua. Doanh số tính theo giá bán của MMH.')]
    if wk:
        def ex(r):
            if r['up'] == 'no': return K.color('Không tham dự', 'mute')
            return f"<b>{usd(r['exp'])}</b>" if r.get('exp') else K.mute('chưa có số lượng')
        rows += [K.sub(f'Sales cập nhật trong tuần · {len(wk)} nhu cầu', 'ok'),
                 K.table(['Bệnh viện, sản phẩm', 'Số lượng/năm', 'Tháng hiệu lực', 'Kỳ vọng/năm', 'Kế hoạch', 'Sales'],
                         [[_hosp(r), so(r['qty']) if r.get('qty') else '—', mon(r.get('start')) or '—', ex(r), K.esc(str((r.get('why') if r['up'] == 'no' else r.get('note')) or '')[:220]), f"{K.esc(r['by'])}<br>{K.mute(str(r['at'])[11:16] + ' ' + dm(str(r['at'])))}"] for r in wk[:30]],
                         widths=[210, 75, 75, 85, 165, 90], first_bold=False, right={1})] + _cap(wk, 30, 'lần cập nhật')
    L = [r for r in A if r['up'] in ('', 'part', 'old')]; L.sort(key=lambda r: (-float(r.get('usd') or 0), str(r.get('date') or '9')))
    M, C = [r for r in L if r['tt'] in ('mt', 'cho', 'kh')], [r for r in L if r['tt'] in ('ma', 'hk', 'ht')]
    if M:
        def muc(r):
            m = MUC.get(int(r.get('f') or 0)); return (K.color(m[0], m[1]) + (f"<br>{K.mute(r['mw'])}" if r.get('mw') else '')) if m else K.mute('chưa đủ dữ liệu')
        rows += [K.sub(f'Gói thầu chưa cập nhật · {len(M)} nhu cầu', 'warn'),
                 K.table(['Bệnh viện, sản phẩm', 'Tình trạng', 'Nhu cầu/năm', 'Mức đáp ứng MANI', 'NPP dự thầu', 'Sales'],
                         [[_hosp(r, r.get('no') or ''), K.esc(TT[r['tt']]) + (f"<br>{K.mute(dm(r['date']))}" if r.get('date') else ''), _need(r), muc(r), K.esc(r.get('npp') or 'Chưa có thông tin'), K.esc(r.get('pic') or '')] for r in M[:cap]],
                         widths=[210, 105, 85, 140, 95, 65], first_bold=False, right={2})] + _cap(M, cap, 'nhu cầu khác')
    if C:
        def gap(r):
            la = r.get('last') or None; return (f"{int(r.get('n6') or 0)} lần<br>{K.mute('gần nhất ' + dm(la[0]))}" if la else K.mute('chưa gặp'))
        rows += [K.sub(f'Hợp đồng sắp hết hạn, đã hết hạn chưa cập nhật · {len(C)} nhu cầu', 'warn'),
                 K.table(['Bệnh viện, sản phẩm', 'Hãng đang cung cấp', 'Hết hạn', 'Nhu cầu/năm', 'Số lần gặp/6 tháng', 'Sales'],
                         [[_hosp(r), K.esc(', '.join(r.get('br') or []) or ('MANI' if r.get('mani') else 'Chưa rõ hãng')), dm(r.get('date')) or '—', _need(r), gap(r), K.esc(r.get('pic') or '')] for r in C[:cap]],
                         widths=[225, 135, 80, 90, 105, 65], first_bold=False, right={3}, hl=lambda x: False)] + _cap(C, cap, 'nhu cầu khác')
    rows.append(K.p(K.links([('Mở Tender Map', MAP)] + [('Google Sheet ' + ('Nhãn khoa, ngoại khoa' if l == 'surg' else 'Nha khoa'), v['url']) for l, v in F.items() if v.get('url')])))
    return rows


def excel(wb, F):
    A = [r for v in F.values() for r in v['rows']]
    if not A: return
    ws = wb.create_sheet('Follow up thầu')
    ws.append(['Sales', 'Sales cập nhật', 'Nhóm sản phẩm', 'Bệnh viện', 'Tỉnh', 'Tình trạng', 'Ngày đóng thầu, hết hạn', 'Nhu cầu/năm', 'Dung lượng/năm (USD)', 'Hãng đang cung cấp', 'Số gói thầu', 'NPP dự thầu', 'Mức đáp ứng MANI', 'Mã MANI đáp ứng', 'Giá kế hoạch (đ)', 'Giá trúng thầu TB MANI (đ)', 'Kết luận',
               'Số lần gặp trong 6 tháng', 'Lần gặp gần nhất', 'Nội dung gần nhất', 'Số lượng/năm Sales nhập', 'Tháng hiệu lực', 'Mã sản phẩm', 'Kế hoạch, lý do', 'Kỳ vọng/năm (USD)', 'Người cập nhật', 'Cập nhật lúc'])
    for r in sorted(A, key=lambda r: (-float(r.get('usd') or 0), str(r.get('date') or '9'))):
        la = r.get('last') or ['', '', '', '']
        ws.append([r.get('pic'), UP.get(r['up'], ''), GN.get(r['g'], r['g']), r['name'], r['prov'], TT.get(r['tt'], ''), dm(r.get('date')), r.get('need') or None, round(float(r.get('usd') or 0)) or None, ', '.join(r.get('br') or []), r.get('no'), r.get('npp'), (MUC.get(int(r.get('f') or 0)) or ('',))[0],
                   r.get('mc'), r.get('gk') or None, r.get('gt') or None, r.get('mw'), r.get('n6') or 0, dm(la[0]), ': '.join(x for x in (la[1], la[3]) if x), r.get('qty') or None, mon(r.get('start')), r.get('code'), '. '.join(x for x in (r.get('why'), r.get('note')) if x), round(expect(r)[0]) or None, r.get('by'), r.get('at')])
