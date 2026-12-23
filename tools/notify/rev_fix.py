#!/usr/bin/env python3
"""22/12/2026 (người dùng yêu cầu) — 1 email ĐÍNH CHÍNH bảng doanh số FY đã in trong các thư kết quả gói thầu của 1 Sales.
Số cũ đọc lại từ chính các thư đã gửi (hộp Đã gửi của mmh.notify), số đúng = botSum lúc chạy, To / CC = đúng người nhận của các thư đó.
KHÔNG in số tiền / địa chỉ email ra log (kho công khai) — chỉ số đếm. Mỗi ngày + Sales chỉ gửi 1 lần (kiểm tiêu đề trong hộp Đã gửi).
Biến: RF_PIC · RF_DAY (yyyy-mm-dd) · RF_LINE dent|surg · RF_MODE dry|live · RF_WHY (lý do, 1 câu) · WT_BOT_KEY · NOTIFY_SMTP_USER / PASS."""
import os, sys, re, imaplib, email, datetime, html as _html
from email.header import decode_header, make_header
from email.utils import getaddresses
H0 = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [H0, os.path.join(H0, '..', 'npp')]
import mailkit as K, revsum as RS, notify_mail as NM

TOT = 'Tổng đã ra và chưa ra hồ sơ'
ITEMS = [('ex', 'MANI đang cung cấp'), ('pend', 'Đã ra hồ sơ'), ('exp', 'Chưa ra hồ sơ: Sales đã cập nhật'), ('no', 'Chưa ra hồ sơ: Sales chưa cập nhật'), ('pot', TOT)]
N = r'\$([\d.]+)'
PAT = re.compile(r'Existing Tender ' + N + r'.*?Potential ' + N + r' \(Pending Tender ' + N + r', Expected ' + N + r', Not Yet Updated ' + N + r'\)')

PAT3 = re.compile(r'Existing Tender ' + N + r'.*?đã ra hồ sơ ' + N + r' \(Pending Tender\), chưa ra hồ sơ ' + N + r' \(Expected ' + N + r', Not Yet Updated ' + N + r'\)')   # mẫu thư 22/12/2026 (3 nhóm)
PAT4 = re.compile(r'MANI đang cung cấp ' + N + r'.*?đã ra hồ sơ ' + N + r', chưa ra hồ sơ ' + N + r' \(Sales đã cập nhật ' + N + r', Sales chưa cập nhật ' + N + r'\)')   # mẫu thư từ 23/12/2026 (tên nhóm theo app)


def parse(html):
    """bảng doanh số của thư ⇒ {ex, pot, pend, exp, no} (USD) hoặc None"""
    t = re.sub(r'\s+', ' ', _html.unescape(re.sub(r'<[^>]+>', '', html)))
    m = PAT4.search(t) or PAT3.search(t)
    if m:
        ex, pe, un, ep, no = (int(x.replace('.', '')) for x in m.groups())
        return dict(ex=ex, pot=pe + un, pend=pe, exp=ep, no=no)
    m = PAT.search(t)
    return dict(zip(('ex', 'pot', 'pend', 'exp', 'no'), (int(x.replace('.', '')) for x in m.groups()))) if m else None


def current(S, pic):
    s = lambda ks: round(sum(c[4] for c in S['rev']['cells'] if c[1] == pic and c[3] in ks))
    return {'ex': s(RS.EX), 'pot': s(RS.PO), 'pend': s(RS.PE), 'exp': s(('exp',)), 'no': s(('no',))}


def build(S, pic, day, old, new, pkgs, why=''):
    d = '/'.join(reversed(day.split('-'))); fy = S.get('fy', ''); ln = RS.LINE_NAME[S.get('line')].lower()
    bad = [n for k, n in ITEMS if abs(old[k] - new[k]) > 1]
    rows = [[K.esc(n), RS.usd(old[k]), (K.b if n in bad else K.esc)(RS.usd(new[k]))] for k, n in ITEMS]
    r = [K.p(f'Dear {K.esc(pic)},'),
         K.p(f'Hệ thống Theo dõi thầu xin đính chính bảng doanh số {K.esc(fy)}, {K.esc(ln)}, địa bàn {K.esc(pic)}, trong <b>{len(pkgs)}</b> thư kết quả gói thầu đã gửi ngày {d}. '
             f'{TOT} đúng là <b>{RS.usd(new["pot"])}</b>, không phải {RS.usd(old["pot"])}.'),
         K.h(1, 'Số liệu đính chính'), K.table(['Mục', 'Trong thư đã gửi', 'Số đúng'], rows, widths=[340, 180, 180], right={1, 2}, hl=lambda x: x[0] == TOT)]
    if why: r.append(K.p('Lý do: ' + K.esc(why)))
    r.append(K.p('Thông tin gói thầu, hàng MANI trúng thầu, số lượng và giá trong các thư đã gửi không thay đổi.'))
    r += RS.person_table(S, pic, 2)
    r += [K.h(3, 'Các thư được đính chính'), K.ul([K.esc(x) for x in pkgs]), K.sign()]
    return K.doc(r)


def sent_box(im):
    for x in im.list()[1] or []:
        x = x.decode('utf-8', 'replace')
        if '\\Sent' in x: return re.search(r'("[^"]*"|\S+)$', x).group(1)
    raise RuntimeError('Không thấy hộp Đã gửi')


def body_html(m):
    return next((p.get_payload(decode=True).decode(p.get_content_charset() or 'utf-8', 'replace') for p in m.walk() if p.get_content_type() == 'text/html'), '')


def main():
    E = os.environ.get; pic, line, mode = E('RF_PIC') or '', E('RF_LINE') or 'dent', E('RF_MODE') or 'dry'
    day = E('RF_DAY') or (datetime.datetime.utcnow() + datetime.timedelta(hours=7)).strftime('%Y-%m-%d')
    if not pic or not NM.ready(): sys.exit('Thiếu RF_PIC hoặc mật khẩu mmh.notify')
    import npp_report as R
    S = RS.fetch(R.post, line)
    if not RS.has_pic(S, pic): sys.exit('Không lấy được số liệu hiện tại của Sales này')
    new = current(S, pic); fy = S.get('fy', '')
    subject = f"[Thầu] Đính chính doanh số {fy} · {RS.LINE_NAME[line]} · địa bàn {pic} (các thư kết quả ngày {'/'.join(reversed(day.split('-')))})"
    im = imaplib.IMAP4_SSL('imap.gmail.com'); im.login(NM.USER, NM.PASS); im.select(sent_box(im), readonly=True)
    since = (datetime.date.fromisoformat(day) - datetime.timedelta(days=1)).strftime('%d-%b-%Y')
    got, who = {}, None
    for i in im.search(None, 'SINCE', since)[1][0].split():
        h = email.message_from_bytes(im.fetch(i, '(BODY.PEEK[HEADER])')[1][0][1])
        sub = re.sub(r'\s+', ' ', str(make_header(decode_header(h.get('Subject') or ''))))
        if sub == subject and mode == 'live': print('Đã gửi thư đính chính này rồi, không gửi lại.'); return
        no = re.search(r'IB\d{8,12}', sub)
        if not no or 'Kết quả gói thầu' not in sub or ('phần nha khoa' in sub) != (line == 'dent'): continue
        m = email.message_from_bytes(im.fetch(i, '(BODY.PEEK[])')[1][0][1]); b = body_html(m)
        if f'địa bàn {pic}'.lower() not in _html.unescape(b).lower(): continue
        o = parse(b)
        if o: got[no.group(0)] = (o, re.sub(r'^(Re: )?\[Thầu\] Kết quả gói thầu – ', '', sub).replace(' · phần nha khoa', ''), m)
    im.logout()
    bad = {k: v for k, v in got.items() if any(abs(v[0][x] - new[x]) > 1 for x in new)}
    kinds = {tuple(sorted(v[0].items())) for v in bad.values()}
    addr = {tuple(tuple(sorted(a for _, a in getaddresses(v[2].get_all(f) or []))) for f in ('To', 'Cc')) for v in bad.values()}
    print(f'Thư có bảng doanh số của {pic}: {len(got)} · khác số hiện tại: {len(bad)} · bộ số cũ: {len(kinds)} · bộ người nhận: {len(addr)}')
    if not bad: print('Không có thư nào cần đính chính.'); return
    if len(kinds) != 1 or len(addr) != 1: sys.exit('Các thư không cùng số / người nhận ⇒ dừng, không gửi')
    old = dict(next(iter(kinds))); to, cc = (list(x) for x in next(iter(addr)))
    ok = all(abs(v['pend'] + v['exp'] + v['no'] - v['pot']) <= 3 for v in (old, new))
    print('Số khớp tổng:', ok, '· Đang cung cấp giữ nguyên:', abs(old['ex'] - new['ex']) <= 1, '· mục thay đổi:', ', '.join(n for k, n in ITEMS if abs(old[k] - new[k]) > 1), '· To', len(to), '· CC', len(cc))
    if not ok or not to: sys.exit('Số liệu không khớp ⇒ không gửi')
    html = build(S, pic, day, old, new, [v[1] for _, v in sorted(bad.items())], E('RF_WHY') or '')
    if mode != 'live': print('dry: không gửi'); return
    NM.send(to, cc, subject, html, name='(Đính chính) Doanh số từ thầu ' + fy)
    print('Đã gửi 1 thư đính chính.')


if __name__ == '__main__': main()
