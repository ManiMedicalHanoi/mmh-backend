#!/usr/bin/env python3
"""28/12/2026 (người dùng: "các bot này có bị lặp nội dung không, đảm bảo không lặp") — ĐO SỐ LẦN LẶP trong email thầu đã gửi.
Đọc hộp Đã gửi của mmh.notify (CHỈ ĐỌC, không gửi, không đổi gì) DA_DAYS ngày gần nhất; bỏ thư [Thử] / [Xem trước].
Kho công khai ⇒ chỉ in số đếm: không địa chỉ email, không tên bệnh viện, không số gói. Người nhận ghi N1, N2…
Đo: ① thư giống hệt (cùng người nhận + tiêu đề) ② gói lặp lại giữa các email sáng, theo từng phần ③ gói vừa có thư riêng vừa nằm trong email sáng"""
import os, sys, re, imaplib, email, datetime, collections, html as _html
from email.header import decode_header, make_header
from email.utils import getaddresses, parsedate_to_datetime
H0 = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [H0, os.path.join(H0, '..', 'npp')]

NO = re.compile(r'\b((?:IB|PL|DC)\d{8,12})')
SECS = [('kq', r'kết quả trúng thầu mới · \d+'), ('pend', r'gói npp của mmh đang tham dự, (?:chưa có kết quả|mới hoặc có thay đổi) · \d+'), ('tb', r'hồ sơ mời thầu mới · \d+'),
        ('kh', r'kế hoạch lựa chọn nhà thầu mới · \d+'), ('khac', r'thông báo khác · \d+')]
WSECS = [('kh', r'kế hoạch lựa chọn nhà thầu mới trong tuần · \d+'), ('tb', r'hồ sơ mời thầu mới trong tuần · \d+'), ('cho', r'đã đóng thầu, chờ kết quả · \d+'),
         ('codu', r'nhà phân phối của mmh có dự · \d+'), ('khong', r'nhà phân phối của mmh không dự · \d+'), ('kq', r'(?<!chưa )có kết quả(?: trong tuần)? · \d+')]      # email tổng hợp thứ Sáu
TYPES = [('cong', r'^Tin thầu mới: '), ('sang', r'^\[Cập nhật thầu\]'), ('ngay', r'^\[Theo dõi thầu\] Tình hình'), ('khongdu', r'^\[Thầu\] Mở thầu, '), ('tuan6', r'^\[Thầu\] Tổng hợp tuần \d'),
         ('tuan2', r'^\[Thầu\] Tổng hợp tuần gói thầu NPP'), ('ketqua', r'^\[Thầu\] Kết quả gói thầu'), ('mothau', r'^\[Thầu\] Mở thầu gói thầu')]
NAME = {'cong': 'Email theo dõi công khai', 'sang': 'Email sáng', 'ngay': 'Gửi email ngay', 'khongdu': 'Mở thầu, NPP không dự', 'tuan6': 'Tổng hợp thứ Sáu', 'tuan2': 'Tổng hợp thứ Hai', 'ketqua': 'Thư kết quả', 'mothau': 'Thư mở thầu', 'khac': 'Khác'}


def text_of(b):
    b = re.sub(r'href="([^"]*)"', lambda m: '> ' + ' '.join(NO.findall(m.group(1))) + ' <a ', b)   # số gói nằm trong link vẫn tính
    return re.sub(r'\s+', ' ', _html.unescape(re.sub(r'<[^>]+>', ' ', b)))


def sections(t, secs=None):
    """email sáng (hoặc email thứ Sáu: secs = WSECS) ⇒ {phần: tập số gói}"""
    low = t.lower(); cut = []
    for k, rx in secs or SECS:
        m = None
        for m in re.finditer(rx, low): pass          # lấy lần xuất hiện cuối (tiêu đề mục, không phải bảng tóm tắt)
        if m: cut.append((m.start(), k))
    cut.sort(); out = {}
    for i, (a, k) in enumerate(cut): out[k] = set(NO.findall(t[a:cut[i + 1][0] if i + 1 < len(cut) else len(t)]))
    return out


def load(days):
    import notify_mail as NM, rev_fix as RF
    im = imaplib.IMAP4_SSL('imap.gmail.com'); im.login(NM.USER, NM.PASS); im.select(RF.sent_box(im), readonly=True)
    since = (datetime.date.today() - datetime.timedelta(days=days)).strftime('%d-%b-%Y'); L = []
    for i in im.search(None, 'SINCE', since)[1][0].split():
        h = email.message_from_bytes(im.fetch(i, '(BODY.PEEK[HEADER])')[1][0][1])
        sub = re.sub(r'\s+', ' ', str(make_header(decode_header(h.get('Subject') or ''))))
        core = re.sub(r'^Re: ', '', sub)
        if re.match(r'\[(Thử|Xem trước)\]', core): continue
        ty = next((k for k, rx in TYPES if re.search(rx, core)), '')
        if not ty: continue
        m = email.message_from_bytes(im.fetch(i, '(BODY.PEEK[])')[1][0][1])
        at = parsedate_to_datetime(h['Date']).astimezone(datetime.timezone(datetime.timedelta(hours=7)))
        L.append({'at': at, 'sub': sub, 'ty': ty, 'to': sorted({a.lower() for _, a in getaddresses(h.get_all('To') or [])}), 't': text_of(RF.body_html(m))})
    im.logout(); return sorted(L, key=lambda x: x['at'])


def report(L):
    ids = {}; who = lambda a: ids.setdefault(a, 'N%d' % (len(ids) + 1)); out = []
    p = lambda *a: out.append(' '.join(str(x) for x in a))
    p('Thư đã gửi:', ' · '.join('%s %d' % (NAME[k], n) for k, n in collections.Counter(x['ty'] for x in L).most_common()))
    same = collections.Counter((x['ty'], tuple(x['to']), x['sub']) for x in L)
    d = {k: n for k, n in same.items() if n > 1}
    p('① Thư trùng tiêu đề + người nhận:', len(d), 'nhóm ·', dict(collections.Counter(NAME[k[0]] for k in d)))
    seen, tot = collections.defaultdict(dict), collections.defaultdict(lambda: [0, 0])       # (người, phần) ⇒ {số gói: ngày}
    letters = collections.defaultdict(dict)                                                  # người ⇒ {số gói: loại thư riêng}
    cross = collections.Counter()
    p('② Email sáng (phần: số gói / đã nằm trong email sáng trước đó)')
    for x in L:
        for a in x['to']:
            if x['ty'] == 'sang':
                S = sections(x['t']); row = []
                for k, _ in SECS:
                    s = S.get(k) or set(); old = {n for n in s if n in seen[(a, k)]}
                    tot[k][0] += len(s); tot[k][1] += len(old)
                    for n in s: seen[(a, k)].setdefault(n, x['at'])
                    if s: row.append('%s %d/%d' % (k, len(s), len(old)))
                    if k in ('kq', 'tb', 'khac'): cross[k] += sum(1 for n in s if n in letters[a])
                p('  ', x['at'].strftime('%a %d/%m %H:%M'), who(a), ' · '.join(row) or '(không có số gói)')
            elif x['ty'] in ('ketqua', 'mothau', 'khongdu'):
                for n in set(NO.findall(x['sub'] if x['ty'] != 'khongdu' else x['t'])):
                    if x['ty'] == 'khongdu' and n in letters[a]: cross['khongdu sau thư riêng'] += 1
                    if x['ty'] == letters[a].get(n) and not x['sub'].startswith('Re:'): cross['thư riêng gửi lại · ' + NAME[x['ty']]] += 1
                    letters[a][n] = x['ty']
    p('   Cộng:', ' · '.join('%s %d/%d (%d%%)' % (k, v[0], v[1], round(100 * v[1] / max(1, v[0]))) for k, v in tot.items()))
    p('③ Gói đã có thư riêng tới cùng người mà vẫn vào email sáng / thư khác:', dict(cross))
    p('④ Email tổng hợp thứ Sáu (phần: số gói / đã nằm trong email thứ Sáu trước đó)')
    wk = collections.defaultdict(set); last = {}
    for x in L:
        if x['ty'] == 'tuan6':
            S = sections(x['t'], WSECS)
            p('  ', x['at'].strftime('%a %d/%m %H:%M'), len(x['to']), 'người ·', ' · '.join('%s %d/%d' % (k, len(S[k]), len(S[k] & wk[k])) for k, _ in WSECS if S.get(k)) or '(không đọc được mục)')
            for k in S: wk[k] |= S[k]
            for a in x['to']: last[a] = (x['at'], S)
        elif x['ty'] == 'sang':
            for a in x['to']:
                if a in last and (x['at'] - last[a][0]).days < 4:
                    S = sections(x['t']); n = {k: len((S.get(k) or set()) & (last[a][1].get(k) or set())) for k in ('kq', 'tb', 'kh')}
                    if any(n.values()): p('     email sáng', x['at'].strftime('%a %d/%m'), who(a), 'báo lại gói vừa nêu ở email thứ Sáu:', n)
    pub = {a for x in L if x['ty'] == 'cong' for a in x['to']}; noi = {a for x in L if x['ty'] != 'cong' for a in x['to']}
    p('⑤ Email theo dõi công khai:', sum(1 for x in L if x['ty'] == 'cong'), 'thư ·', len(pub), 'người, trong đó', len({a.split('@')[0] for a in pub} & {a.split('@')[0] for a in noi}), 'người cũng nhận email thầu nội bộ')
    return out


if __name__ == '__main__':
    import notify_mail as NM
    if not NM.ready(): sys.exit('Thiếu mật khẩu mmh.notify')
    print('\n'.join(report(load(int(os.environ.get('DA_DAYS') or 14)))))
    import sent_log as SL                       # khoá chống gửi trùng có dùng được không: tìm lại 1 thư thật theo Message-ID
    im = SL.box(); ids = im.search(None, 'ALL')[1][0].split(); mid = email.message_from_bytes(im.fetch(ids[-1], '(BODY.PEEK[HEADER])')[1][0][1])['Message-ID'].strip(); im.logout()
    print('Khoá chống gửi trùng:', 'tìm lại được thư đã gửi' if NM.in_sent(mid) else 'KHÔNG tìm được thư đã gửi', '· mã lạ:', 'không nhầm' if not NM.in_sent(NM.key_id('khong-co')) else 'NHẦM')
