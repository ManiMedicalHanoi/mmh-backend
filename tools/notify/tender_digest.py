#!/usr/bin/env python3
"""Email sáng "Cập nhật thầu" (29/11/2026, người dùng: email thầu chỉ gửi từ mmh.notify).

1 email / người = mọi thông báo thầu MỚI trong hộp RH_Notify kể từ email trước (Training Hub ▸ RH_NotifyMail.gs, action rhNotifyMail):
Theo dõi thầu (tự cập nhật tiến độ, kết quả, nhắc mốc, gói mới, tổng hợp tuần) · Thông tin thầu MANI · chủ đầu tư đăng ký theo dõi.
Không có mục mới ⇒ không gửi. Gửi bằng hộp thư mmh.notify (tools/npp/notify_mail.py, secret NOTIFY_SMTP_PASS) — thiếu ⇒ không gửi, báo đỏ.

Biến môi trường:
  TD_MODE   live (gửi thật + đánh dấu đã gửi) · test (gửi THỬ cho TD_TEST_TO, không đánh dấu) · dry (chỉ dựng file HTML, artifact)
  TD_TEST_TO  test: tên PIC nhận thư thử (mặc định Giang)
  TD_PIC    chỉ dựng cho 1 người · TD_HOURS  test / dry: lấy n giờ gần nhất · TD_FORCE=1 gửi lại dù hôm nay đã gửi
"""
import os, sys, re, json, html, time, pathlib, datetime, urllib.request, urllib.parse

HERE = pathlib.Path(__file__).resolve()
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parents[1] / 'npp'))
import notify_mail  # noqa: E402

TH = json.load(open(ROOT / 'backends.json', encoding='utf-8'))['training']
URL, KEY = TH['url'], TH['scriptId'][-8:]
MODE = (os.environ.get('TD_MODE') or 'live').strip()
TEST_TO = (os.environ.get('TD_TEST_TO') or 'Giang').strip()
ONLY = (os.environ.get('TD_PIC') or '').strip()
HOURS = (os.environ.get('TD_HOURS') or '').strip()
FORCE = os.environ.get('TD_FORCE') == '1'
REF = (os.environ.get('TD_REF') or '').strip()      # mode now: mã lần soát (Tender Map ▸ Gửi email ngay, tender-info wNotifyNow)
OUT = ROOT / 'digest-out'
MAP = 'https://manimedicalhanoi.github.io/Tender-Result/map/?v=fu'

SEC = [  # thứ tự mục trong email
    ('Theo dõi thầu', 'GÓI THẦU BẠN ĐANG THEO DÕI'),
    ('Thông tin thầu MANI', 'THÔNG TIN THẦU MANI · ĐỊA BÀN CỦA BẠN'),
    ('Theo dõi gói thầu', 'CHỦ ĐẦU TƯ BẠN ĐĂNG KÝ THEO DÕI'),
]
KIND = {'auto': 'Hệ thống tự cập nhật', 'result': 'Có kết quả', 'remind': 'Nhắc mốc', 'news': 'Gói mới',
        'week': 'Tổng hợp tuần', 'new': 'Tin mới', 'digest': 'Gói đã tải'}


def call(q, tries=3):
    u = URL + '?' + urllib.parse.urlencode(dict(q, key=KEY))
    err = None
    for i in range(tries):
        try:
            with urllib.request.urlopen(u, timeout=180) as r:
                j = json.loads(r.read().decode('utf-8'))
            if not j.get('ok'):
                raise RuntimeError(j.get('error') or j.get('code') or 'lỗi máy chủ')
            return j
        except Exception as e:  # Apps Script đôi khi trả trang lỗi / hết giờ ⇒ thử lại
            err = e
            time.sleep(15 * (i + 1))
    raise err


def vn_now():
    return datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=7)


def esc(s):
    return html.escape(str(s or ''), quote=True)


def addr(e):
    return str(e or '').strip().lower().replace('@manimedicalhanoi.com', '@mani.inc')


def item_html(it):
    ks = [KIND.get(k, '') for k in (it.get('_kinds') or [it.get('kind') or ''])]
    kind = ' + '.join(x for x in dict.fromkeys(ks) if x)
    if len(it.get('_apps') or []) > 1:
        kind = (kind + ' · ' if kind else '') + 'cũng trong: ' + ', '.join(a for a in it['_apps'] if a != it.get('app'))
    at = str(it.get('at') or '')[:16].replace('T', ' ')
    when = at[8:10] + '/' + at[5:7] + ' ' + at[11:16] if len(at) >= 16 else ''
    lines = [x for x in str(it.get('text') or '').split('\n') if x.strip()]
    # 01/12/2026 (người dùng): dòng "Mở hồ sơ: <link>" / "Tender Map: <link>" ⇒ nút bấm mở thẳng hồ sơ (file Drive) để xem danh mục khớp
    btn = []
    keep = []
    for x in lines[:16]:
        m = re.match(r'^(Mở hồ sơ|Tender Map):\s*(https?://\S+)\s*$', x)
        if m: btn.append((m.group(1), m.group(2)))
        else: keep.append(x)
    def fmt(x):
        t = esc(x)
        return '<span style="background:#FBE9B7">' + t + '</span>' if x.startswith('Danh mục') else t
    body = '<br>'.join(fmt(x) for x in keep) + ('<br>…' if len(lines) > 16 else '')
    if btn:
        body += '<div style="margin-top:6px">' + ' '.join('<a href="%s" style="display:inline-block;padding:3px 10px;border:1px solid #5A84A6;border-radius:6px;color:#2C4A5E;text-decoration:none;font-size:12.5px;margin-right:6px">%s</a>' % (esc(u), esc(l)) for l, u in btn) + '</div>'
    lab = 'Mở hồ sơ' if re.search(r'drive\.google\.com|docs\.google\.com', str(it.get('url') or '')) else 'Mở trên app'
    link = ' · <a href="%s" style="color:#3A5CAA;text-decoration:none">%s</a>' % (esc(it['url']), lab) if it.get('url') and not any(u == it['url'] for _, u in btn) else ''
    meta = ' · '.join(x for x in (kind, when) if x)
    return ('<div style="margin:0 0 12px;padding:8px 12px;border:1px solid #BCD4E6;border-radius:8px">'
            '<div style="font-weight:600;color:#1F2937">%s</div>'
            '<div style="font-size:12px;color:#5A84A6;margin:2px 0 4px">%s%s</div>'
            '<div style="font-size:13px;color:#374151;line-height:1.5">%s</div></div>') % (esc(it.get('title')), esc(meta), link, body)


NO_RE = re.compile(r'\b((?:IB|PL)\d{8,12})(?:-\d{2})?\b')
APP_ORD = {a: i for i, (a, _) in enumerate(SEC)}


def merge_pkg(items):
    """01/12/2026 (người dùng: tránh trùng): nhiều thông báo cùng 1 số TBMT / KHLCNT ⇒ 1 thẻ, ghi đủ các lý do.
    Thẻ nằm ở mục đứng trước nhất (SEC); dòng chữ gộp không lặp; nút / link giữ đủ."""
    out, by = [], {}
    for it in items:
        nos = set(NO_RE.findall(' '.join(str(it.get(k) or '') for k in ('title', 'text', 'url'))))
        if len(nos) != 1:          # thông báo tổng hợp nhiều gói (vd. Thông tin thầu MANI) ⇒ giữ nguyên, không gộp
            out.append(it); continue
        k = nos.pop()
        if k not in by:
            by[k] = dict(it, _kinds=[it.get('kind') or ''], _apps=[it.get('app') or ''])
            out.append(by[k]); continue
        g = by[k]
        if APP_ORD.get(it.get('app'), 9) < APP_ORD.get(g.get('app'), 9):
            g['app'] = it.get('app'); g['title'] = it.get('title') or g.get('title')
        for kk, lst in (('kind', '_kinds'), ('app', '_apps')):
            v = it.get(kk) or ''
            if v and v not in g[lst]: g[lst].append(v)
        old = [x.strip() for x in str(g.get('text') or '').split('\n')]
        add = [x for x in str(it.get('text') or '').split('\n') if x.strip() and x.strip() not in old]
        if add: g['text'] = str(g.get('text') or '') + '\n' + '\n'.join(add)
        if not g.get('url') and it.get('url'): g['url'] = it['url']
        if str(it.get('at') or '') > str(g.get('at') or ''): g['at'] = it['at']
    return out


def build(p, day):
    items = merge_pkg(p.get('items') or [])
    parts = []
    for app, head in SEC:
        L = [x for x in items if x.get('app') == app]
        if not L:
            continue
        parts.append('<div style="margin:18px 0 8px;font-size:12px;font-weight:700;letter-spacing:.04em;color:#2C4A5E;'
                     'border-bottom:1px solid #BCD4E6;padding-bottom:4px">%s · %d</div>' % (esc(head), len(L)))
        parts.extend(item_html(x) for x in L)
    more = '<p style="color:#6B7280;font-size:12px">… và %d thông báo khác — xem đủ ở nút Nhắc tôi.</p>' % p['more'] if p.get('more') else ''
    n = len(items) + int(p.get('more') or 0)
    body = ('<div style="font-family:Aptos,Arial,sans-serif;font-size:14px;color:#1F2937;max-width:760px">'
            '<p>Dear %s,</p><p>Hệ thống Theo dõi thầu thông báo <b>%d</b> cập nhật mới kể từ email trước:</p>%s%s'
            '<p style="margin-top:18px">Cập nhật tiến độ gói thầu / mua sắm: <a href="%s" style="color:#3A5CAA">Tender Map ▸ Theo dõi thầu</a>. '
            'Các thông báo này cũng có ở nút <b>Nhắc tôi</b> của Report Hub / CRM.</p>'
            '<p>Best regards,<br>Hệ thống Theo dõi thầu MMH</p>'
            '<p style="color:#8C9AAD;font-size:12px">Email tự động, gửi mỗi sáng ngày làm việc khi có cập nhật — vui lòng không trả lời.</p></div>'
            ) % (esc(p['pic']), n, ''.join(parts), more, MAP)
    subj = '[Theo dõi thầu] Cập nhật ngày %s · %d mục' % (day, n)
    text = 'Dear %s,\n\nHệ thống Theo dõi thầu thông báo %d cập nhật mới. Xem email ở chế độ HTML hoặc mở %s' % (p['pic'], n, MAP)
    return subj, body, text


def build_now(p):
    """Email NGAY (Tender Map ▸ Gửi email ngay): tình hình thầu 1 cơ sở / tỉnh — dòng đầu (kind snap, tiêu đề 'Tình hình thầu · …') là tóm tắt."""
    items = p.get('items') or []
    head = next((x for x in items if str(x.get('title') or '').startswith('Tình hình thầu')), None)
    rest = sorted([x for x in items if x is not head], key=lambda x: str(x.get('at') or ''))
    label = str((head or {}).get('title') or 'Tình hình thầu').replace('Tình hình thầu · ', '').replace(' (12 tháng)', '')
    summ = '<br>'.join(esc(x) for x in str((head or {}).get('text') or '').split('\n') if x.strip())
    link = (head or {}).get('url') or MAP
    groups = []
    for key, name in (('[Đang mời thầu]', 'ĐANG MỜI THẦU'), ('[Đã mở thầu', 'ĐÃ MỞ THẦU · CHỜ KẾT QUẢ'), ('[Kết quả LCNT]', 'KẾT QUẢ LỰA CHỌN NHÀ THẦU'), ('[Kế hoạch LCNT]', 'KẾ HOẠCH LỰA CHỌN NHÀ THẦU')):
        L = [x for x in rest if str(x.get('title') or '').startswith(key)]
        if not L:
            continue
        groups.append('<div style="margin:18px 0 8px;font-size:12px;font-weight:700;letter-spacing:.04em;color:#2C4A5E;'
                      'border-bottom:1px solid #BCD4E6;padding-bottom:4px">%s · %d</div>' % (esc(name), len(L)))
        for x in L:
            y = dict(x); y['title'] = str(x.get('title') or '').split('] ', 1)[-1]; y['kind'] = ''
            groups.append(item_html(y))
    if not groups:
        groups.append('<p style="color:#6B7280">Chưa có gói thầu nào trong dữ liệu hệ thống (12 tháng gần nhất).</p>')
    body = ('<div style="font-family:Aptos,Arial,sans-serif;font-size:14px;color:#1F2937;max-width:760px">'
            '<p>Dear %s,</p><p>Hệ thống Theo dõi thầu thông báo tình hình thầu của <b>%s</b> theo dữ liệu hệ thống đang có (12 tháng gần nhất):</p>'
            '<p style="padding:8px 12px;background:#F0F7FF;border:1px solid #BCD4E6;border-radius:8px">%s</p>%s'
            '<p style="margin-top:18px">Xem trên bản đồ: <a href="%s" style="color:#3A5CAA">Tender Map</a>. Khi bạn đã bấm <b>Theo dõi</b>, gói mới, mở thầu và kết quả của mục này '
            'sẽ có trong email sáng "Cập nhật thầu" và ở nút <b>Nhắc tôi</b>.</p>'
            '<p>Best regards,<br>Hệ thống Theo dõi thầu MMH</p>'
            '<p style="color:#8C9AAD;font-size:12px">Email tự động gửi theo yêu cầu của bạn trên Tender Map — vui lòng không trả lời.</p></div>'
            ) % (esc(p['pic']), esc(label), summ, ''.join(groups), esc(link))
    subj = '[Theo dõi thầu] Tình hình thầu · %s' % label
    text = 'Dear %s,\n\nHệ thống Theo dõi thầu thông báo tình hình thầu của %s. Xem email ở chế độ HTML hoặc mở %s' % (p['pic'], label, link)
    return subj, body, text


def main_now():
    if not (ONLY and REF):
        print('::error::mode now cần pic + ref')
        return 1
    L = call({'action': 'rhNotifyMail', 'op': 'list', 'pic': ONLY, 'ref': REF, 'force': '1'})
    people = L.get('people') or []
    if not people:
        print('::warning::Không có dòng nào của lần soát', REF, '· chưa có email:', ', '.join(L.get('miss') or []) or '—')
        return 1
    if not notify_mail.ready():
        print('::error::Chưa có mật khẩu ứng dụng mmh.notify (secret NOTIFY_SMTP_PASS) — không gửi.')
        return 1
    p = people[0]
    em = addr(p.get('email'))
    subj, body, text = build_now(p)
    OUT.mkdir(exist_ok=True)
    (OUT / 'now.html').write_text('<!-- %s -->\n%s' % (subj, body), encoding='utf-8')
    notify_mail.send([em], [], subj, body, text)
    print('Đã gửi', p['pic'], '·', len(p['items']), 'dòng ·', subj)
    return 0


def main():
    if MODE == 'now':
        return main_now()
    day = vn_now().strftime('%d/%m/%Y')
    q = {'action': 'rhNotifyMail', 'op': 'list'}
    if ONLY: q['pic'] = ONLY
    if HOURS and MODE != 'live': q['hours'] = HOURS
    if FORCE or MODE != 'live': q['force'] = '1'
    if MODE == 'test': q['testTo'] = TEST_TO
    L = call(q)
    people = L.get('people') or []
    print('Máy chủ:', L.get('skip') or '%d người có cập nhật' % len(people), '· chưa có email:', ', '.join(L.get('miss') or []) or '—')
    if L.get('skip'):
        return 0
    OUT.mkdir(exist_ok=True)
    if MODE == 'dry':
        for p in people:
            subj, body, _ = build(p, day)
            (OUT / ('%s.html' % p['pic'].replace(' ', '_'))).write_text('<!-- %s -->\n%s' % (subj, body), encoding='utf-8')
            print('·', p['pic'], '·', len(p['items']), 'mục ·', subj)
        (OUT / 'list.json').write_text(json.dumps(L, ensure_ascii=False, indent=1), encoding='utf-8')
        return 0
    if not notify_mail.ready():
        print('::error::Chưa có mật khẩu ứng dụng mmh.notify (secret NOTIFY_SMTP_PASS) — không gửi.')
        return 1
    if MODE == 'test':
        t = L.get('test') or {}
        if not t.get('email'):
            print('::error::Không tìm thấy email của', TEST_TO)
            return 1
        for p in people[:6]:
            subj, body, text = build(p, day)
            notify_mail.send([addr(t['email'])], [], '[Thử] ' + subj + ' (' + p['pic'] + ')', body, text)
            print('Đã gửi thử', p['pic'], '⇒', t['pic'])
        return 0
    sent, fail = [], []
    for p in people:
        em = addr(p.get('email'))
        if not em:
            fail.append(p['pic']); continue
        subj, body, text = build(p, day)
        try:
            notify_mail.send([em], [], subj, body, text)
            sent.append(p['pic'])
            print('Đã gửi', p['pic'], '·', len(p['items']), 'mục')
        except Exception as e:
            fail.append(p['pic'])
            print('::warning::Không gửi được', p['pic'], ':', str(e)[:200])
            if 'Authentication' in type(e).__name__:
                break
    if people and not sent:
        print('::error::Không gửi được email nào — chưa đánh dấu, lượt sau gửi lại.')
        return 1
    call({'action': 'rhNotifyMail', 'op': 'mark', 'pics': ','.join(sent), 'at': L['at'], 'fail': ','.join(fail)})
    print('Đã đánh dấu:', len(sent), 'người' + (' · lỗi: ' + ', '.join(fail) if fail else ''))
    return 0


if __name__ == '__main__':
    sys.exit(main())
