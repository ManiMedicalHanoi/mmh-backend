"""Gửi email bằng hộp thư hệ thống mmh.notify (Gmail SMTP + mật khẩu ứng dụng) — 28/11/2026, người dùng yêu cầu
(đỡ quá tải hạn mức email của mmh.product). Biến môi trường: NOTIFY_SMTP_USER (địa chỉ) · NOTIFY_SMTP_PASS (mật khẩu ứng dụng,
GitHub secret — KHÔNG ghi vào repo). Chưa có ⇒ ready() = False ⇒ KHÔNG gửi (v1.3: email thầu chỉ gửi bằng mmh.notify).
"""
import hashlib, imaplib, os, re, smtplib, mimetypes, time
from email.message import EmailMessage
from email.utils import make_msgid, formataddr

USER = (os.environ.get('NOTIFY_SMTP_USER') or '').strip()
PASS = (os.environ.get('NOTIFY_SMTP_PASS') or '').replace(' ', '').strip()
NAME = os.environ.get('NOTIFY_FROM_NAME') or 'Hệ thống Theo dõi thầu MMH'


def ready():
    return bool(USER and PASS)


def late_cron(lo, hi, days=None):
    """11/12/2026 — lịch hẹn giờ của GitHub có lúc trễ 8–15 giờ (email sáng 11/12 đi lúc 01:14 đêm; tổng hợp thứ Sáu chạy 01:55 sáng thứ Bảy).
    Lượt 'schedule' chạy ngoài khung giờ Việt Nam lo–hi ('HH:MM') hoặc sai thứ (days = tập weekday(), thứ Hai = 0) ⇒ trả lý do để KHÔNG gửi.
    Lượt gọi tay / Training Hub gọi (workflow_dispatch) không bị chặn — Training Hub tự giữ khung giờ."""
    if os.environ.get('GITHUB_EVENT_NAME') != 'schedule': return ''
    import datetime
    n = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=7)
    hm = n.strftime('%H:%M')
    if (days is not None and n.weekday() not in days) or hm < lo or hm > hi:
        return 'Lịch GitHub chạy trễ (%s giờ VN, ngoài khung %s–%s) ⇒ không gửi.' % (n.strftime('%a %H:%M'), lo, hi)
    return ''


def key_id(key):
    return '<mmh.%s@%s>' % (hashlib.sha1(key.encode()).hexdigest()[:28], USER.split('@')[-1] or 'gmail.com')


def in_sent(mid):
    """thư có Message-ID này đã nằm trong hộp Đã gửi chưa (không đọc được hộp thư ⇒ False, vẫn gửi)"""
    try:
        with imaplib.IMAP4_SSL('imap.gmail.com', timeout=60) as im:
            im.login(USER, PASS)
            for x in im.list()[1] or []:
                x = x.decode('utf-8', 'replace')
                if '\\Sent' in x:
                    im.select(re.search(r'("[^"]*"|\S+)$', x).group(1), readonly=True)
                    return bool(im.search(None, 'HEADER', 'Message-ID', '"%s"' % mid)[1][0].split())
    except Exception as e:
        print('::warning::Không kiểm được hộp Đã gửi:', type(e).__name__)
    return False


def send(to, cc, subject, html, text='Vui lòng xem email ở chế độ HTML.', inline=(), attach=(), reply_id='', name='', key='', headers=None):
    """to / cc: danh sách email · inline: [(cid, đường dẫn ảnh)] · attach: [đường dẫn] · reply_id: Message-ID thư gốc (trả lời cùng luồng).
    key (28/12/2026): dấu cố định của thư (vd. "npp|<số gói>|mo") ⇒ Message-ID cố định; thư đó đã có trong hộp Đã gửi ⇒ KHÔNG gửi lại
    (máy chủ bận không ghi được "đã gửi", lượt bị ngắt giữa chừng, 2 lượt chạy chồng). Gửi lại có chủ ý ⇒ để trống key.
    headers: tiêu đề ẩn thêm vào thư. Trả Message-ID của thư vừa gửi."""
    if key and in_sent(key_id(key)):
        print('Thư này đã có trong hộp Đã gửi, không gửi lại.'); return key_id(key)
    m = EmailMessage()
    m['From'] = formataddr((name or NAME, USER))   # tên người gửi = bước thầu, vd. "(Biên bản mở thầu) BV Mắt Trung ương"
    m['To'] = ', '.join(to)
    if cc: m['Cc'] = ', '.join(cc)
    m['Subject'] = subject
    mid = key_id(key) if key else make_msgid(domain=USER.split('@')[-1] or 'gmail.com')
    for k, v in (headers or {}).items():
        if v: m[k] = v
    m['Message-ID'] = mid
    if reply_id:
        m['In-Reply-To'] = reply_id
        m['References'] = reply_id
    m.set_content(text)
    m.add_alternative(html, subtype='html')
    hp = m.get_payload()[-1]
    for cid, path in inline:
        mt = (mimetypes.guess_type(path)[0] or 'image/jpeg').split('/')
        hp.add_related(open(path, 'rb').read(), maintype=mt[0], subtype=mt[1], cid='<%s>' % cid, filename=os.path.basename(path))
    for path in attach:
        mt = (mimetypes.guess_type(path)[0] or 'application/octet-stream').split('/')
        m.add_attachment(open(path, 'rb').read(), maintype=mt[0], subtype=mt[1], filename=os.path.basename(path))
    err = None
    for i in range(3):
        try:
            with smtplib.SMTP('smtp.gmail.com', 587, timeout=90) as s:
                s.starttls(); s.login(USER, PASS)
                s.send_message(m, from_addr=USER, to_addrs=list(to) + list(cc or []))
            return mid
        except smtplib.SMTPAuthenticationError:
            raise
        except Exception as e:
            err = e; time.sleep(10 * (i + 1))
    raise err
