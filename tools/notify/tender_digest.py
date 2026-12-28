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
import mailkit as K  # noqa: E402  01/12/2026: khung email thầu chung (mẫu WG Summary của người dùng)
sys.path.insert(0, str(HERE.parent))
import digest_v2 as V2  # noqa: E402  03/12/2026: email sáng v2 — 4 giai đoạn + doanh số ước tính
import pend_status as PS  # noqa: E402  03/12/2026: tình hình mở thầu gói đang dự + link thẳng hồ sơ
import sent_log as SL  # noqa: E402  28/12/2026: không nhắc lại gói / thông báo người nhận đã có trong email trước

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
TI_URL = json.load(open(ROOT / 'backends.json', encoding='utf-8'))['tender-info']['url']
BOT = os.environ.get('WT_BOT_KEY', '')
V2_ON = os.environ.get('TD_V2', '1') != '0'
DAYS = (os.environ.get('TD_DAYS') or '').strip()
OTHER_KINDS = {'Theo dõi thầu'}   # v2: thông báo của app khác đã nằm trong 4 phần (tin thầu theo địa bàn, Thông tin thầu MANI)


def ti_post(body, tries=2):
    """tender-info (khoá bot) — botPicDay
    18/12/2026: 3 lần × 340 s + chờ = 18,5 phút ⇒ cùng botNpp / botSum vượt giới hạn 20 phút của job (15/12 cả 3 lượt bị huỷ, không ai nhận email sáng).
    Nay 2 lần, chờ tới 370 s (quá giới hạn 6 phút của Apps Script ⇒ thấy được lỗi thật thay vì tự cắt), job 35 phút."""
    data = json.dumps(dict({'key': BOT}, **body)).encode()
    err = None
    for i in range(tries):
        t0 = time.time()
        try:
            req = urllib.request.Request(TI_URL, data=data, headers={'Content-Type': 'application/json'})
            j = json.loads(urllib.request.urlopen(req, timeout=370).read().decode('utf-8', 'replace'))
            if not j.get('ok'): raise RuntimeError(j.get('error') or j.get('code') or 'lỗi máy chủ')
            return j
        except Exception as e:
            err = e; print('::warning::%s lỗi lần %d (%.0f s): %s' % (body.get('action'), i + 1, time.time() - t0, str(e)[:160]))
            time.sleep(15 * (i + 1))
    raise err

SEC = [  # thứ tự mục trong email
    ('Theo dõi thầu', 'Gói thầu bạn đang theo dõi'),
    ('Thông tin thầu MANI', 'Thông tin thầu MANI · địa bàn của bạn'),
    ('Theo dõi gói thầu', 'Chủ đầu tư bạn đăng ký theo dõi'),
]
KIND = {'auto': 'Hệ thống tự cập nhật', 'result': 'Có kết quả', 'remind': 'Nhắc mốc', 'news': 'Gói mới',
        'week': 'Tổng hợp tuần', 'new': 'Tin mới', 'digest': 'Gói đã tải',
        'early': 'Báo trước · kế hoạch / mời thầu', 'stage': 'Đổi nhóm khách hàng'}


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


def item_row(it):
    """01/12/2026 (người dùng gửi mẫu WG Summary): mỗi thông báo = 1 dòng bảng: Gói thầu · Nội dung · Tài liệu"""
    ks = [KIND.get(k, '') for k in (it.get('_kinds') or [it.get('kind') or ''])]
    kind = ' + '.join(x for x in dict.fromkeys(ks) if x)
    if len(it.get('_apps') or []) > 1:
        kind = (kind + ' · ' if kind else '') + 'cũng trong: ' + ', '.join(a for a in it['_apps'] if a != it.get('app'))
    at = str(it.get('at') or '')[:16].replace('T', ' ')
    when = at[8:10] + '/' + at[5:7] + ' ' + at[11:16] if len(at) >= 16 else ''
    lines = [x for x in str(it.get('text') or '').split('\n') if x.strip()]
    LB = {'Mở hồ sơ': 'Hồ sơ mời thầu', 'Danh sách hàng hóa': 'Danh sách hàng hóa', 'Trang gói': 'Trang gói muasamcong', 'Tender Map': 'Tender Map'}
    btn, keep = [], []
    for x in lines[:18]:
        m = re.match(r'^(Mở hồ sơ|Danh sách hàng hóa|Trang gói|Tender Map):\s*(https?://\S+)\s*$', x)
        if m:
            if all(u != m.group(2) for _, u in btn): btn.append((LB[m.group(1)], m.group(2)))
        else: keep.append(x)
    def fmt(x):
        if x.startswith('Danh mục'):   # dòng bảng "12 | Dao … | Cái | 2.400 |" ⇒ "12 · Dao … · Cái · 2.400", tô kem
            x = re.sub(r'\s*\|\s*(?=[»\s]*$)', '', re.sub(r'\s+\|\s+', ' · ', x))
            return '<span style="background:%s">%s</span>' % (K.HL, esc(x))
        m = re.match(r'^(Sản phẩm liên quan|Theo danh sách hàng hóa|Sản phẩm):\s*(.*)$', x)
        if m: return '<b>%s:</b> %s' % (esc(m.group(1)), esc(m.group(2)))
        return esc(x)
    body = '<br>'.join(fmt(x) for x in keep) + ('<br>…' if len(lines) > 18 else '')
    if it.get('url') and all(u != it['url'] for _, u in btn):
        u = str(it['url'])
        btn.insert(0, ('Mở bảng tính' if '/spreadsheets/' in u else 'Hồ sơ mời thầu' if re.search(r'drive\.google\.com|docs\.google\.com', u) else 'Mở trên Tender Map', u))
    meta = ' · '.join(x for x in (kind, when) if x)
    c1 = '<b>%s</b>%s' % (K.link(it.get('url') or MAP, it.get('title')) if it.get('url') else esc(it.get('title')), ('<br>' + K.mute(meta)) if meta else '')
    c3 = '<br>'.join(K.link(u, l) for l, u in btn) or '—'
    return [c1, body or '—', c3]


def section_rows(n, head, L):
    return [K.h(n, '%s · %d' % (head, len(L))),
            K.table(['Gói thầu', 'Nội dung', 'Tài liệu'], [item_row(x) for x in L], widths=[230, 340, 130], first_bold=False, right=set())]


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
    secs = [(head, [x for x in items if x.get('app') == app]) for app, head in SEC]
    secs = [(h, L) for h, L in secs if L]
    n = len(items) + int(p.get('more') or 0)
    rows = [K.p('Dear %s,' % esc(p['pic'])), K.p('Hệ thống Theo dõi thầu thông báo <b>%d</b> cập nhật mới kể từ email trước, gồm:' % n),
            K.ul(['%s: <b>%d</b>' % (esc(h), len(L)) for h, L in secs]),
            K.p('Bấm tên gói hoặc cột Tài liệu để mở thẳng hồ sơ; dòng tô vàng là mặt hàng MMH đọc được trong hồ sơ.')]
    for i, (h, L) in enumerate(secs, 1):
        rows += section_rows(i, h, L)
    if p.get('more'): rows.append(K.p(K.mute('+%d thông báo khác ở nút Nhắc tôi.' % p['more'])))
    rows.append(K.p('Tender Map: ' + K.link(MAP, 'Theo dõi thầu')))
    rows.append(K.sign())
    subj = '[Theo dõi thầu] Cập nhật ngày %s · %d mục' % (day, n)
    text = 'Dear %s,\n\nHệ thống Theo dõi thầu thông báo %d cập nhật mới. Xem email ở chế độ HTML hoặc mở %s' % (p['pic'], n, MAP)
    return subj, K.doc(rows), text


def build_now(p):
    """Email NGAY (Tender Map ▸ Gửi email ngay): tình hình thầu 1 cơ sở / tỉnh — dòng đầu (kind snap, tiêu đề 'Tình hình thầu · …') là tóm tắt."""
    items = p.get('items') or []
    head = next((x for x in items if str(x.get('title') or '').startswith('Tình hình thầu')), None)
    rest = sorted([x for x in items if x is not head], key=lambda x: str(x.get('at') or ''))
    label = str((head or {}).get('title') or 'Tình hình thầu').replace('Tình hình thầu · ', '').replace(' (12 tháng)', '')
    summ = [esc(x) for x in str((head or {}).get('text') or '').split('\n') if x.strip()]
    link = (head or {}).get('url') or MAP
    groups = []
    for key, name in (('[Đang mời thầu]', 'Đang mời thầu'), ('[Đã mở thầu', 'Đã mở thầu · chờ kết quả'), ('[Kết quả LCNT]', 'Kết quả lựa chọn nhà thầu'), ('[Kế hoạch LCNT]', 'Kế hoạch lựa chọn nhà thầu')):
        L = [x for x in rest if str(x.get('title') or '').startswith(key)]
        if L:
            groups.append((name, [dict(x, title=str(x.get('title') or '').split('] ', 1)[-1], kind='') for x in L]))
    rows = [K.p('Dear %s,' % esc(p['pic'])), K.p('Hệ thống Theo dõi thầu thông báo tình hình thầu của <b>%s</b> theo dữ liệu hệ thống đang có (12 tháng gần nhất):' % esc(label))]
    if summ: rows.append(K.ul(summ))
    if groups:
        rows.append(K.p('Nội dung gồm:')); rows.append(K.ul(['%s: <b>%d</b> gói' % (esc(g), len(L)) for g, L in groups]))
    for i, (g, L) in enumerate(groups, 1):
        rows += section_rows(i, g, L)
    if not groups: rows.append(K.p(K.mute('Chưa có gói thầu nào trong dữ liệu hệ thống (12 tháng gần nhất).')))
    rows.append(K.p('Tender Map: ' + K.link(link, 'xem trên bản đồ')))
    rows.append(K.sign())
    subj = '[Theo dõi thầu] Tình hình thầu · %s' % label
    text = 'Dear %s,\n\nHệ thống Theo dõi thầu thông báo tình hình thầu của %s. Xem email ở chế độ HTML hoặc mở %s' % (p['pic'], label, link)
    return subj, K.doc(rows), text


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


ITEMS = {}   # số TBMT ⇒ dòng file thầu NPP (mã · SL · đơn giá) — ghép với bảng nhà thầu tham dự để biết mã chào ở phần nào


def npp_pend():
    """gói NPP Hùng Vĩ / iCare đang chờ kết quả (file thầu NPP) + trạng thái thư mở thầu ⇒ phần 2 của email sáng"""
    NR = V2.NR
    if not NR: return []
    try:
        st = (ti_post({'action': 'botNpp', 'op': 'state'}).get('state') or {})
        P = NR.pending_now(st)     # 21/12/2026: một nguồn chung cho "gói NPP đang dự" (file NPP còn Pending, chưa gửi thư kết quả)
    except Exception as e:
        print('::warning::Không đọc được gói NPP đang dự:', e); return []
    out = []
    for no, x in P.items():
        mo = (st.get(no) or {}).get('mo') or {}
        items = x.get('items') or []
        bid = sum((i.get('qty') or 0) * (i.get('price') or 0) for i in items)
        usd = sum((l[1] or 0) for l in (mo.get('lots') or []) if isinstance(l, list) and len(l) > 1) / NR.RATE if mo.get('lots') else \
            sum((i.get('qty') or 0) * NR.unit_price(i.get('code')) for i in items) / 26000
        lots = [{'lot': '%s × %s' % (i.get('code') or '?', '{:,.0f}'.format(i.get('qty') or 0).replace(',', '.')), 'npp': x.get('npp') or ''} for i in items[:8]]
        ITEMS[no] = items
        out.append({'no': no, 'inv': x.get('hospital') or '', 'prov': x.get('city') or '', 'name': x.get('tender') or '', 'npp': [x.get('npp') or ''],
                    'bid': round(bid), 'usd': round(usd), 'lots': lots, 'opened': str(mo.get('at') or '')[:10],
                    'dur': (x.get('dur') if isinstance(x.get('dur'), (int, float)) else NR.months(str(x.get('dur') or ''), 0)) or 0})
    print('Gói NPP đang dự (file Hùng Vĩ / iCare):', len(out))
    return out


APP_LINK = re.compile(r'Tender-Result/(?:theo-doi|map)|#g=')


def enrich_all(D, L):
    """03/12/2026: gói đang dự ⇒ tình hình mở thầu (hạng giá, nhà thầu cùng dự) + link thẳng HSMT;
    thông báo khác trỏ vào app (vd. "Đã tải hồ sơ …") ⇒ link thẳng hồ sơ của gói đó"""
    pends, seen = [], {}
    for P in D.get('people') or []:
        for x in P.get('pend') or []:
            k = PS.bare(x.get('no'))
            if k in seen: P['pend'][P['pend'].index(x)] = seen[k]; continue
            if ITEMS.get(k): x['items'] = ITEMS[k]
            seen[k] = x; pends.append(x)
    nos = [x.get('no') for x in pends]
    for p in L.get('people') or []:
        for o in p.get('items') or []:
            nos += NO_RE.findall(' '.join(str(o.get(k) or '') for k in ('title', 'text')))
    PS.load(nos)
    PS.enrich(pends)
    V2.LR.load(ti_post, [x.get('no') for P in D.get('people') or [] for k in ('kq', 'tb', 'pend') for x in P.get(k) or []])
    print('Tình hình gói đang dự: %d gói · %d đã mở thầu' % (len(pends), sum(1 for x in pends if x.get('lots_r'))))
    for p in L.get('people') or []:
        for o in p.get('items') or []:
            if o.get('url') and not APP_LINK.search(str(o['url'])): continue
            no = (NO_RE.findall(' '.join(str(o.get(k) or '') for k in ('title', 'text'))) or [''])[0]
            u = PS.doc_of(no, kq='Kết quả' in str(o.get('text') or '')) if no else ''
            if u: o['url'] = u


def send_pend(D, L, now):
    """mode pend: 1 email tổng hợp MỌI gói NPP của MMH đang tham dự (gộp mọi PIC) ⇒ người nhận thử (ô to)"""
    allp, seen = [], set()
    for P in D.get('people') or []:
        for x in P.get('pend') or []:
            k = PS.bare(x.get('no'))
            if k in seen: continue
            seen.add(k); allp.append(x)
    t = L.get('test') or {}
    subj, body, text = V2.build_pend(allp, now.strftime('%d/%m/%Y'), t.get('pic') or TEST_TO)
    OUT.mkdir(exist_ok=True)
    (OUT / 'pend.html').write_text('<!-- %s -->\n%s' % (subj, body), encoding='utf-8')
    print('·', subj)
    if MODE == 'pendry': return 0
    if not notify_mail.ready():
        print('::error::Chưa có mật khẩu ứng dụng mmh.notify (secret NOTIFY_SMTP_PASS) — không gửi.'); return 1
    if not t.get('email'): print('::error::Không tìm thấy email của', TEST_TO); return 1
    notify_mail.send([addr(t['email'])], [], subj, body, text)
    print('Đã gửi', subj, '⇒', t['pic'])
    return 0


def main_v2():
    """03/12/2026: email sáng v2 — botPicDay (4 giai đoạn) + nhắc việc Theo dõi thầu (RH_Notify)"""
    now = vn_now(); day = now.strftime('%d/%m/%Y')
    days = int(DAYS) if DAYS.isdigit() else (max(1, int(HOURS) // 24) if HOURS.isdigit() and MODE != 'live' else (3 if now.weekday() == 0 else 1))
    q = {'action': 'rhNotifyMail', 'op': 'list'}
    if ONLY: q['pic'] = ONLY
    if HOURS and MODE != 'live': q['hours'] = HOURS
    if FORCE or MODE != 'live': q['force'] = '1'
    if MODE in ('test', 'pend', 'pendry'): q['testTo'] = TEST_TO
    L = call(q)
    if L.get('skip') and MODE == 'live':
        print('Máy chủ:', L['skip']); return 0
    # 28/12/2026 (người dùng: "đảm bảo không lặp"): sổ đã gửi = hộp Đã gửi thật. Có sổ ⇒ lấy tin rộng từ lần gửi trước (không sót ngày bị lỗi), rồi bỏ những gì từng người đã nhận
    H = None
    for i in range(0 if FORCE else 2):       # force = cố ý gửi lại cả thư ⇒ không lọc
        try: H = SL.load(); break
        except Exception as e: print('::warning::Không đọc được sổ đã gửi (lần %d): %s' % (i + 1, type(e).__name__)); time.sleep(10)
    if H and H['last'] and not DAYS.isdigit():
        days = max(2, min(5, (now.date() - datetime.date.fromisoformat(H['last'])).days + 1))
    skip = {w: {k: sorted(b[k]) for k in ('kq', 'tb', 'kh')} for w, b in H['by'].items()} if H else {}
    D = ti_post({'action': 'botPicDay', 'days': days, 'pic': ONLY, 'pend': npp_pend(), 'skip': skip})
    print('botPicDay: %s → %s · %d người · %s ms' % (D.get('from'), D.get('to'), len(D.get('people') or []), D.get('ms')))
    enrich_all(D, L)
    if MODE in ('pend', 'pendry'):
        return send_pend(D, L, now)
    notes = {str(p.get('pic') or '').lower(): p for p in (L.get('people') or [])}
    SUM = {}
    for line in ('surg', 'dent'):
        try:
            r = ti_post({'action': 'botSum', 'line': line}); SUM[line] = r if r.get('ok') else None
        except Exception as e: print('botSum lỗi', line, e); SUM[line] = None
    mails, jobs = [], []
    for P in D.get('people') or []:
        nt = notes.get(P['pic'].lower()) or {}
        other = [x for x in (nt.get('items') or []) if x.get('app') in OTHER_KINDS or x.get('kind') in ('files', 'stage')]
        if not (P.get('kq') or P.get('kh') or P.get('tb') or P.get('pend') or other): continue
        hdr = {}
        if H:
            P0 = P; P, other, bo = SL.fresh(P0, other, H, P0.get('mail') or nt.get('email'))
            P['pend_all'], P['bo'] = P0.get('pend') or [], bo
            hdr = {SL.HDR: SL.pack(P0, other)}
            print('·', P['pic'], '· mới: %d kết quả, %d đang dự, %d mời thầu, %d kế hoạch, %d thông báo · không nhắc lại: %d gói đang dự không đổi, %d đã có thư riêng, %d đã báo' % (
                len(P.get('kq') or []), len(P['pend']), len(P.get('tb') or []), len(P.get('kh') or []), len(other), bo['pend'], bo['thu'], bo['cu']))
            if MODE == 'live' and not (P.get('kq') or P.get('kh') or P.get('tb') or P['pend'] or other): continue
        # 04/12/2026 (người dùng: "không có gói nào thì đừng gửi như ngày thứ Hai"): chỉ còn danh sách gói NPP đang dự (không có tin mới) ⇒ không gửi, kể cả thứ Hai
        if not H and not (P.get('kq') or P.get('kh') or P.get('tb') or other) and MODE == 'live': continue
        subj, body, text, n = V2.build(P, other, day, D.get('from'), D.get('to'), SUM)
        jobs.append((P, nt, subj, body, text, hdr))
    OUT.mkdir(exist_ok=True)
    for P, nt, subj, body, text, hdr in jobs:
        (OUT / ('v2_%s.html' % P['pic'].replace(' ', '_'))).write_text('<!-- %s -->\n%s' % (subj, body), encoding='utf-8')
        print('·', P['pic'], '·', subj)
    (OUT / 'picday.json').write_text(json.dumps(D, ensure_ascii=False, indent=1), encoding='utf-8')
    print(V2.JL.dem())
    if MODE == 'dry': return 0
    if not notify_mail.ready():
        print('::error::Chưa có mật khẩu ứng dụng mmh.notify (secret NOTIFY_SMTP_PASS) — không gửi.'); return 1
    if MODE == 'test':
        t = L.get('test') or {}
        if not t.get('email'): print('::error::Không tìm thấy email của', TEST_TO); return 1
        for P, nt, subj, body, text, hdr in jobs[:6]:
            notify_mail.send([addr(t['email'])], [], '[Thử] ' + subj + ' (' + P['pic'] + ')', body, text)
            print('Đã gửi thử', P['pic'], '⇒', t['pic'])
        return 0
    sent, fail = [], []
    for P, nt, subj, body, text, hdr in jobs:
        em = addr(P.get('mail') or nt.get('email'))
        if not em: fail.append(P['pic']); continue
        try:
            notify_mail.send([em], [], subj, body, text, headers=hdr, key='' if FORCE else 'sang|%s|%s' % (now.strftime('%Y-%m-%d'), SL.who(em))); sent.append(P['pic']); print('Đã gửi', P['pic'])
        except Exception as e:
            fail.append(P['pic']); print('::warning::Không gửi được', P['pic'], ':', str(e)[:200])
            if 'Authentication' in type(e).__name__: break
    if jobs and not sent:
        print('::error::Không gửi được email nào — chưa đánh dấu, lượt sau gửi lại.'); return 1
    marks = sorted(set(sent) | {p['pic'] for p in (L.get('people') or []) if p['pic'] not in fail})
    call({'action': 'rhNotifyMail', 'op': 'mark', 'pics': ','.join(marks), 'at': L['at'], 'fail': ','.join(fail)})
    print('Đã đánh dấu:', len(marks), 'người' + (' · lỗi: ' + ', '.join(fail) if fail else ''))
    return 0


def main():
    if MODE == 'now':
        return main_now()
    if MODE == 'live':                                   # 11/12/2026: lượt cron trễ sang đêm ⇒ bỏ (email sáng chỉ gửi 06:30–11:30, T2–T7)
        late = notify_mail.late_cron('06:30', '11:30', {0, 1, 2, 3, 4, 5})
        if late: print(late); return 0
    if V2_ON and BOT:
        return main_v2()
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
