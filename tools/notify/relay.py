#!/usr/bin/env python3
"""Phát email tự động bằng hộp thư hệ thống mmh.notify (03/12/2026, người dùng: mmh.product hạn chế gửi email).

Hàng chờ = sheet ẩn _MAIL_RELAY của Training Master (backend ghi qua MMH_MailRelay.gs ▸ mmhRelayPut_).
Lấy thư: Training Hub action mailRelay op=take ⇒ gửi SMTP (smtp.gmail.com, mật khẩu ứng dụng NOTIFY_SMTP_PASS) ⇒ op=done.
Thư lỗi ⇒ máy chủ để "wait" thử lại (≤ 3 lần); quá 30 phút chưa gửi ⇒ Training Hub gửi thay bằng mmh.product.
Biến môi trường: NOTIFY_SMTP_USER · NOTIFY_SMTP_PASS · MR_MAX_MIN (phút chạy tối đa, mặc định 12).
"""
import os, re, sys, json, time, base64, smtplib, pathlib, urllib.request, urllib.parse
from email.message import EmailMessage
from email.utils import formataddr, make_msgid, getaddresses

ROOT = pathlib.Path(__file__).resolve().parents[2]
TH = json.load(open(ROOT / 'backends.json', encoding='utf-8'))['training']
URL, KEY = TH['url'], TH['scriptId'][-8:]
USER = (os.environ.get('NOTIFY_SMTP_USER') or '').strip()
PASS = (os.environ.get('NOTIFY_SMTP_PASS') or '').replace(' ', '').strip()
MAX_S = 60 * float(os.environ.get('MR_MAX_MIN') or 12)


def call(q, tries=3):
    u = URL + '?' + urllib.parse.urlencode(dict(q, action='mailRelay', key=KEY))
    err = None
    for i in range(tries):
        try:
            with urllib.request.urlopen(u, timeout=180) as r:
                j = json.loads(r.read().decode('utf-8'))
            if not j.get('ok'):
                if j.get('code') == 'BUSY':
                    raise RuntimeError('BUSY')
                raise SystemExit('Máy chủ báo lỗi: %s' % (j.get('error') or j.get('code')))
            return j
        except SystemExit:
            raise
        except Exception as e:
            err = e
            time.sleep(10 * (i + 1))
    raise err


def addrs(s):
    return [a for _, a in getaddresses([s or '']) if a and '@' in a]


def build(m):
    msg = EmailMessage()
    msg['From'] = formataddr((m.get('name') or 'MMH Hệ thống', USER))
    to, cc, bcc = addrs(m.get('to')), addrs(m.get('cc')), addrs(m.get('bcc'))
    msg['To'] = ', '.join(to)
    if cc:
        msg['Cc'] = ', '.join(cc)
    if m.get('replyTo'):
        msg['Reply-To'] = m['replyTo']
    msg['Subject'] = m.get('subject') or ''
    mid, refs = '', []   # 29/12/2026: <!--mmh-thread {"id","refs"}--> ở đầu thư ⇒ nối vào luồng thư trước (meeting note, RH_MeetFollow.gs)
    k = re.match(r'\s*<!--mmh-thread (\{.*?\})-->', m.get('htmlBody') or '', re.S)
    if k:
        m = dict(m, htmlBody=m['htmlBody'][k.end():])
        try:
            j, ok = json.loads(k.group(1)), re.compile(r'<[^<>\s@]+@[^<>\s@]+>')
            mid = j['id'] if ok.fullmatch(str(j.get('id') or '')) else ''
            refs = [x for x in (j.get('refs') or []) if ok.fullmatch(str(x))]
        except (ValueError, TypeError, AttributeError):
            pass
    msg['Message-ID'] = mid or make_msgid(domain=USER.split('@')[-1] or 'gmail.com')
    if refs:
        msg['In-Reply-To'] = refs[-1]
        msg['References'] = ' '.join(refs)
    msg.set_content(m.get('body') or 'Vui lòng xem email ở chế độ HTML.')
    if m.get('htmlBody'):
        msg.add_alternative(m['htmlBody'], subtype='html')
        hp = msg.get_payload()[-1]
        for cid, x in (m.get('inl') or {}).items():
            mt = (x.get('type') or 'image/png').split('/')
            hp.add_related(base64.b64decode(x['b64']), maintype=mt[0], subtype=mt[1], cid='<%s>' % cid, filename=cid)
    for a in (m.get('att') or []):
        mt = (a.get('type') or 'application/octet-stream').split('/')
        msg.add_attachment(base64.b64decode(a['b64']), maintype=mt[0], subtype=(mt[1] if len(mt) > 1 else 'octet-stream'), filename=a.get('name') or 'file')
    return msg, to + cc + bcc


def main():
    if not (USER and PASS):
        print('Thiếu NOTIFY_SMTP_USER / NOTIFY_SMTP_PASS ⇒ không gửi (Training Hub sẽ để mmh.product gửi thay sau 30 phút).')
        sys.exit(1)
    t0, sent, bad = time.time(), 0, 0
    smtp = None
    try:
        while time.time() - t0 < MAX_S:
            try:
                items = call({'op': 'take', 'n': 10}).get('items') or []
            except RuntimeError:
                time.sleep(20)
                continue
            if not items:
                break
            res = []
            for it in items:
                try:
                    msg, rcpt = build(it['m'])
                    if not rcpt:
                        raise ValueError('không có người nhận')
                    for k in range(2):
                        try:
                            if smtp is None:
                                smtp = smtplib.SMTP('smtp.gmail.com', 587, timeout=90)
                                smtp.starttls()
                                smtp.login(USER, PASS)
                            smtp.send_message(msg, from_addr=USER, to_addrs=rcpt)
                            break
                        except (smtplib.SMTPServerDisconnected, smtplib.SMTPConnectError, OSError):
                            smtp = None
                            if k:
                                raise
                    res.append({'id': it['id'], 'ok': 1, 'msg': msg['Message-ID']})
                    sent += 1
                    print('Đã gửi', it['id'], '·', (it['m'].get('subject') or '')[:80])
                except smtplib.SMTPAuthenticationError as e:
                    res.append({'id': it['id'], 'ok': 0, 'msg': 'Đăng nhập mmh.notify lỗi: %s' % e})
                    call({'op': 'done', 'res': json.dumps(res)})
                    raise SystemExit('Mật khẩu ứng dụng mmh.notify sai / hết hiệu lực — cần tạo lại (NOTIFY_SMTP_PASS).')
                except Exception as e:
                    bad += 1
                    res.append({'id': it['id'], 'ok': 0, 'msg': str(e)[:250]})
                    print('Lỗi', it['id'], e)
                    if '5.4.5' in str(e) or 'Daily' in str(e) and 'limit' in str(e).lower():
                        call({'op': 'done', 'res': json.dumps(res)})
                        raise SystemExit('mmh.notify đã hết hạn mức gửi trong ngày — thư còn lại để mmh.product gửi thay.')
            call({'op': 'done', 'res': json.dumps(res)})
    finally:
        if smtp is not None:
            try:
                smtp.quit()
            except Exception:
                pass
    print('Xong: đã gửi %d thư, lỗi %d.' % (sent, bad))


if __name__ == '__main__':
    main()
