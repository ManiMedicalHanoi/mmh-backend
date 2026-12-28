"""Thử luật KHÔNG LẶP của email thầu (sent_log.py + digest_v2.build + khoá chống gửi trùng). Dữ liệu bịa, không mạng. Chạy: python3 tools/notify/test_sent_log.py"""
import copy, datetime, os, sys, types
H0 = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H0, os.path.join(H0, '..', 'npp')]
os.environ.setdefault('NOTIFY_SMTP_USER', 'x@example.com'); os.environ.setdefault('NOTIFY_SMTP_PASS', 'x')
import digest_v2 as V, dup_audit as D, notify_mail as NM, sent_log as SL
import email, smtplib

bad = 0
def check(n, ok, more=''):
    global bad; bad += 0 if ok else 1; print('✅' if ok else '❌', n, '' if ok else more)

def g(no, **k): return dict({'no': no, 'inv': 'BV A', 'name': 'Gói', 'prov': 'X', 'day': '2026-12-27', 'lines': [{'t': 'Dao', 'grp': '', 'qty': 1, 'unit': 'cái'}], 'usd': 1, 'usdMmh': 1}, **k)
def pd(no, **k): return g(no, **dict({'lots': [], 'npp': ['iCare']}, **k))
def box(): return {'last': '', 'by': {}, 'let': {}}
def day(n): return datetime.datetime.now(SL.VN) - datetime.timedelta(days=n)
def P(**k): return dict({'pic': 'A', 'line': 'surg', 'mail': 'a@mani.inc', 'kq': [], 'tb': [], 'kh': [], 'pend': []}, **k)
def gui(L, p, oth, n, hdr=True):
    """dựng thư như tender_digest, ghi vào sổ; trả (P mới, thông báo mới, thân thư)"""
    p = copy.deepcopy(p); Q, o, bo = SL.fresh(p, oth, L, p['mail']); Q['pend_all'], Q['bo'] = p['pend'], bo
    s, b, _, _ = V.build(Q, o, '28/12/2026', '', '')
    if any(Q[k] for k in ('kq', 'tb', 'kh', 'pend')) or o: SL.feed(L, ['a'], s, '', day(n), SL.pack(p, o) if hdr else None, b)
    return Q, o, (s, b)
num = lambda Q: {k: [x['no'] for x in Q[k]] for k in ('kq', 'tb', 'kh', 'pend')}

L = box(); p1 = P(kq=[g('IB2600000001-00')], tb=[g('IB2600000002')], kh=[g('PL2600000003')], pend=[pd('IB2600000004'), pd('IB2600000005')])
n1 = [{'app': 'Theo dõi thầu', 'kind': 'files', 'title': 'Đã tải hồ sơ: Gói B', 'text': 'Mời thầu · BV B · IB2600000009 · 3 file'}, {'kind': 'remind', 'title': 'Nhắc mốc', 'text': 'BV C'}]
Q, o, _ = gui(L, p1, n1, 3); check('Lần đầu: báo đủ', num(Q) == {'kq': ['IB2600000001-00'], 'tb': ['IB2600000002'], 'kh': ['PL2600000003'], 'pend': ['IB2600000004', 'IB2600000005']} and len(o) == 2, num(Q))
Q, o, m = gui(L, p1, [dict(n1[0], text='Mời thầu · BV B · IB2600000009 · 5 file'), n1[1]], 2)
check('Hôm sau dữ liệu y hệt (số gói ghi khác đuôi -00, số file đổi): không còn gì để gửi', not any(num(Q).values()) and not o, (num(Q), o))
p2 = copy.deepcopy(p1); p2['pend'][0].update(opened='2026-12-27', lots_r=[{'lot': 'P1', 'rank': 1, 'n': 3, 'code': 'MST15', 'name': 'Dao', 'who': 'iCare', 'gap': None}]); p2['tb'].append(g('IB2600000006')); p2['kq'].append(g('IB2600000007'))
Q, o, m = gui(L, p2, [], 1); check('Có tin mới: chỉ báo gói mới + gói vừa mở thầu', num(Q) == {'kq': ['IB2600000007'], 'tb': ['IB2600000006'], 'kh': [], 'pend': ['IB2600000004']}, num(Q))
check('Thư ghi số gói đang dự không đổi, bảng tổng vẫn đủ 2 gói', '1 gói đang dự khác không có thay đổi' in m[1] and '1 đang dự có thay đổi' in m[0] and 'IB2600000005' not in m[1], m[0])
Q, o, _ = gui(L, p2, [], 0); check('Gửi lại lần nữa: không lặp', not any(num(Q).values()))
L2 = box(); SL.feed(L2, ['a'], 'Re: [Thầu] Mở thầu gói thầu – BV A – IB2600000001', '(Kết quả lựa chọn nhà thầu) BV A', day(0)); SL.feed(L2, ['a'], '[Thầu] Mở thầu gói thầu – BV A – IB2600000004', '(Biên bản mở thầu) BV A', day(0))
Q, o, _ = gui(L2, p1, [{'kind': 'auto', 'title': 'NPP trúng', 'text': 'IB2600000001'}, {'kind': 'auto', 'title': 'Khác', 'text': 'IB2600000088'}], 0)
check('Đã có thư riêng (kết quả, mở thầu): email sáng không nhắc lại', num(Q)['kq'] == [] and num(Q)['pend'] == ['IB2600000005'] and [x['title'] for x in o] == ['Khác'], (num(Q), o))
SL.feed(L2, ['b'], '[Thử] [Cập nhật thầu] x', '', day(0), 'kq:IB2600000001'); check('Thư thử không tính là đã gửi', 'b' not in L2['by'])
L3 = box(); Q = dict(P(kq=p1['kq'], pend=p1['pend'], tb=p1['tb'])); s, b, _, _ = V.build(Q, [], '26/12/2026', '2026-12-24', '2026-12-26'); SL.feed(L3, ['a'], s, '', day(2), None, b)
b0 = L3['by']['a']; check('Thư cũ chưa có tiêu đề ẩn: đọc số gói từ thân thư', b0['kq'] == {'IB2600000001'} and b0['tb'] == {'IB2600000002'} and set(b0['pend']) == {'IB2600000004', 'IB2600000005'}, b0)
p3 = copy.deepcopy(p1); p3['pend'][1]['opened'] = day(0).strftime('%Y-%m-%d'); p3['pend'][0]['opened'] = 'x'
check('Thư cũ: chỉ báo lại gói mở thầu sau thư đó', [x['no'] for x in SL.fresh(p3, [], L3, 'a@mani.inc')[0]['pend']] == ['IB2600000005'])
check('Nhắc mốc được nhắc lại sau 6 ngày', len(SL.fresh(P(), [n1[1]], {'let': {}, 'by': {'a': dict(SL._new(), o={SL.note_key(n1[1]): day(7).strftime('%Y-%m-%d')})}}, 'a@x')[1]) == 1)
check('Người khác vẫn nhận đủ', len(SL.fresh(p1, n1, L, 'b@mani.inc')[0]['kq']) == 1)

# khoá chống gửi trùng: máy chủ thư giả
sent = []
class FS:
    def __init__(s, *a, **k): pass
    def __enter__(s): return s
    def __exit__(s, *a): pass
    def starttls(s): pass
    def login(s, *a): pass
    def send_message(s, m, **k): sent.append(m)
smtplib.SMTP = FS; NM.in_sent = lambda mid: any(m['Message-ID'] == mid for m in sent)
h = {SL.HDR: SL.pack(P(kq=[g('IB26%08d' % i) for i in range(80)]), n1)}
a = NM.send(['a@x'], [], 't', '<p>x</p>', key='npp|IB1|kq', headers=h); b = NM.send(['a@x'], [], 't', '<p>x</p>', key='npp|IB1|kq'); NM.send(['a@x'], [], 't', '<p>x</p>', key='npp|IB1|mo'); NM.send(['a@x'], [], 't', '<p>x</p>'); NM.send(['a@x'], [], 't', '<p>x</p>')
check('Cùng khoá chỉ gửi 1 lần; khác khoá / không khoá vẫn gửi', a == b and len(sent) == 4, len(sent))
r = email.message_from_bytes(sent[0].as_bytes()); import re
check('Tiêu đề ẩn 80 gói đọc lại nguyên vẹn', re.sub(r'\s+', ' ', r[SL.HDR]).strip() == h[SL.HDR], r[SL.HDR][:200])
print('Không đạt: %d' % bad if bad else 'Tất cả đạt.'); sys.exit(1 if bad else 0)
