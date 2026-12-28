"""28/12/2026 (người dùng: "đảm bảo email thầu không lặp nội dung") — SỔ ĐÃ GỬI đọc thẳng từ hộp Đã gửi của mmh.notify (thư thật, không cần bảng riêng).
Đo 14 ngày trước khi sửa: 85% gói "đang dự" trong email sáng là gói đã báo; tin thứ Sáu, thứ Bảy lặp lại vào thứ Hai (tools/notify/dup_audit.py).
Mỗi email sáng mang tiêu đề ẩn X-MMH-Items = "kq:IB… tb:IB… kh:PL… pend:IB…=<dấu tình hình> o:<dấu thông báo>" ⇒ lần sau chỉ đọc tiêu đề thư.
Thư cũ chưa có tiêu đề này ⇒ đọc số gói theo từng phần trong thân thư (dup_audit.sections).
28/12/2026 (chiều): email tổng hợp thứ Sáu cũng mang tiêu đề ẩn (kh · tb · kq = gói đã in trong thân thư, khong = gói NPP không dự) ⇒ email sáng thứ Bảy, thứ Hai không báo lại các gói đó;
người nhận CC thư kết quả / mở thầu cũng tính là đã nhận.
  L = load(days) ⇒ {'week': {số gói NPP không dự: ngày email thứ Sáu ĐẦU TIÊN nêu gói đó}, 'last': ngày gửi email sáng gần nhất, 'by': {người: {'kq': {số gói}, 'tb', 'kh', 'pend': {số gói: dấu | None}, 'o': {dấu: ngày}, 'khac': {số gói}, 'at': ngày}}, 'let': {người: {số gói: {'mo', 'kq'}}}}
người = phần trước @ của email (1 người có thể nhận ở 2 tên miền)."""
import datetime, email, hashlib, imaplib, re
from email.header import decode_header, make_header
from email.utils import getaddresses, parsedate_to_datetime

HDR = 'X-MMH-Items'
NO = re.compile(r'\b((?:IB|PL|DC)\d{8,12})')
VN = datetime.timezone(datetime.timedelta(hours=7))


def bare(no):
    m = NO.search(str(no or '').upper()); return m.group(1) if m else str(no or '').strip().upper()


def who(mail): return str(mail or '').split('@')[0].strip().lower()


def note_key(o):
    """dấu 1 thông báo khác: cùng loại + cùng tiêu đề + cùng chữ (bỏ số đếm file) ⇒ cùng dấu"""
    t = re.sub(r'\s+', ' ', re.sub(r'\d+ file', '', '%s|%s|%s' % (o.get('kind') or '', o.get('title') or '', o.get('text') or ''))).strip().lower()
    return hashlib.sha1(t.encode()).hexdigest()[:10]


def pend_sig(x):
    """tình hình 1 gói đang dự: đã mở thầu chưa + hạng giá từng phần + NPP nào dự (không gồm số tiền ước tính vì tỷ giá, giá TB có thể đổi)"""
    r = sorted('%s/%s/%s' % (a.get('lot') or '', a.get('rank') or '', a.get('n') or '') for a in x.get('lots_r') or [])
    t = '|'.join(['mo' if x.get('opened') else '', ';'.join(r), ','.join(sorted(str(n) for n in x.get('npp') or [] if n))])
    return hashlib.sha1(t.encode()).hexdigest()[:8]


def pack(P, other):
    """nội dung tiêu đề ẩn của 1 email sáng: P gồm MỌI gói đã xét (kể cả gói không in lại)"""
    out = ['%s:%s' % (k, bare(x.get('no'))) for k in ('kq', 'tb', 'kh') for x in P.get(k) or []]
    out += ['pend:%s=%s' % (bare(x.get('no')), pend_sig(x)) for x in P.get('pend') or []]
    return ' '.join(dict.fromkeys(out + ['o:' + note_key(o) for o in other or []]))


def _new(): return {'kq': set(), 'tb': set(), 'kh': set(), 'pend': {}, 'o': {}, 'khac': set(), 'at': ''}


WEEK = re.compile(r'\[Thầu\] Tổng hợp tuần \d')      # email thứ Sáu (email thứ Hai: "… tuần gói thầu NPP")


def feed(L, to, sub, frm, at, items=None, body=None, cc=()):
    """ghi 1 thư đã gửi vào sổ L (hàm thuần, dùng cho cả bài thử)"""
    day = at.strftime('%Y-%m-%d'); core = re.sub(r'^Re: ', '', sub)
    if re.match(r'\[(Thử|Xem trước)\]', core): return
    if core.startswith('[Cập nhật thầu]'):
        L['last'] = max(L['last'], day)
        S = {'kq': [], 'tb': [], 'kh': [], 'pend': [], 'o': [], 'khac': []}
        if items:
            for t in items.split():
                k, _, v = t.partition(':')
                if k in S and v: S[k].append(v)
        elif body is not None:
            import dup_audit
            for k, s in dup_audit.sections(dup_audit.text_of(body)).items(): S[k] = sorted(s)
        for w in to:
            b = L['by'].setdefault(w, _new()); b['at'] = max(b['at'], day)
            for k in ('kq', 'tb', 'kh', 'khac'): b[k].update(S[k])
            for v in S['pend']:
                n, _, sg = v.partition('='); b['pend'][n] = sg or None
            for v in S['o']: b['o'][v] = max(b['o'].get(v, ''), day)
    elif WEEK.match(core):
        S = {'kh': [], 'tb': [], 'kq': [], 'khong': []}
        if items:
            for t in items.split():
                k, _, v = t.partition(':')
                if k in S and v: S[k].append(v)
        elif body is not None:                                # thư trước 28/12/2026: chỉ lấy nhóm "không dự" (các nhóm kia email sáng đã báo sau đó)
            import dup_audit
            S['khong'] = sorted(dup_audit.sections(dup_audit.text_of(body), dup_audit.WSECS).get('khong') or [])
        for n in S['khong']: L['week'][n] = min(L['week'].get(n, day), day)
        for w in {*to, *cc}:
            b = L['by'].setdefault(w, _new())
            for k in ('kh', 'tb', 'kq'): b[k].update(S[k])
    elif core.startswith(('[Thầu] Kết quả gói thầu', '[Thầu] Mở thầu gói thầu')):
        st = 'kq' if core.startswith('[Thầu] Kết quả') or 'kết quả' in frm.lower() else 'mo'
        for n in NO.findall(core):
            for w in {*to, *cc}: L['let'].setdefault(w, {}).setdefault(n, set()).add(st)


def dec(s): return re.sub(r'\s+', ' ', str(make_header(decode_header(s or '')))).strip()


def box():
    import notify_mail as NM
    im = imaplib.IMAP4_SSL('imap.gmail.com', timeout=60); im.login(NM.USER, NM.PASS)
    for x in im.list()[1] or []:
        x = x.decode('utf-8', 'replace')
        if '\\Sent' in x: im.select(re.search(r'("[^"]*"|\S+)$', x).group(1), readonly=True); return im
    raise RuntimeError('Không thấy hộp Đã gửi')


def load(days=45):
    L = {'last': '', 'by': {}, 'let': {}, 'week': {}}
    im = box()
    try:
        since = (datetime.date.today() - datetime.timedelta(days=days)).strftime('%d-%b-%Y')
        ids = im.search(None, 'SINCE', since)[1][0].split(); M = []
        for a in range(0, len(ids), 200):          # chỉ tiêu đề, 200 thư / lần ⇒ vài giây
            for r in im.fetch(b','.join(ids[a:a + 200]), '(BODY.PEEK[HEADER.FIELDS (SUBJECT TO CC FROM DATE X-MMH-ITEMS)])')[1]:
                if not isinstance(r, tuple): continue
                h = email.message_from_bytes(r[1])
                try: at = parsedate_to_datetime(h['Date']).astimezone(VN)
                except Exception: continue
                ng = lambda k: sorted({who(x) for _, x in getaddresses(h.get_all(k) or [])})
                M.append((at, r[0].split()[0], dec(h.get('Subject')), dec(h.get('From')), ng('To'), re.sub(r'\s+', ' ', h.get(HDR) or '').strip(), ng('Cc')))
        old = 0
        for at, i, sub, frm, to, items, cc in sorted(M, key=lambda x: x[0]):
            body = None
            if (sub.startswith('[Cập nhật thầu]') or WEEK.match(sub)) and not items and (datetime.datetime.now(VN) - at).days <= 14:
                import rev_fix
                body = rev_fix.body_html(email.message_from_bytes(im.fetch(i, '(BODY.PEEK[])')[1][0][1])); old += 1
            feed(L, to, sub, frm, at, items, body, cc)
        print('Sổ đã gửi: %d thư trong %d ngày · email sáng gần nhất %s · đọc thân thư cũ %d' % (len(M), days, L['last'] or '—', old))
    finally:
        try: im.logout()
        except Exception: pass
    return L


def fresh(P, other, L, mail):
    """bỏ những gì người này đã nhận ⇒ (P mới, thông báo mới, {đếm phần bỏ}). Gói đang dự: chỉ gói mới dự hoặc tình hình đổi (mở thầu, hạng giá)."""
    w = who(mail); b = L['by'].get(w) or _new(); LT = L['let'].get(w) or {}; N = {'pend': 0, 'thu': 0, 'cu': 0}
    out = dict(P)
    for k in ('kq', 'tb', 'kh'):
        keep = []
        for x in P.get(k) or []:
            n = bare(x.get('no'))
            if n in b[k]: N['cu'] += 1
            elif k == 'kq' and 'kq' in LT.get(n, ()): N['thu'] += 1          # đã có thư kết quả riêng, chi tiết hơn
            else: keep.append(x)
        out[k] = keep
    keep = []
    for x in P.get('pend') or []:
        n = bare(x.get('no')); had = n in b['pend']; sg = b['pend'].get(n)
        moi = (sg != pend_sig(x)) if sg else (not had or bool(re.match(r'\d{4}-', str(x.get('opened') or ''))) and str(x['opened']) > b['at'])     # thư cũ không có dấu ⇒ chỉ báo lại khi mở thầu sau thư đó
        if moi and LT.get(n): N['thu'] += 1; moi = False                                                    # tình hình mở thầu đã có thư riêng
        elif not moi: N['pend'] += 1
        if moi: keep.append(x)
    out['pend'] = keep
    here = {bare(x.get('no')) for k in ('kq', 'tb', 'kh', 'pend') for x in out[k]}; today = datetime.datetime.now(VN).date(); O = []; seen = set()
    for o in other or []:
        k = note_key(o); ns = set(NO.findall(' '.join(str(o.get(z) or '') for z in ('title', 'text')))); n = next(iter(ns)) if len(ns) == 1 else ''
        d = b['o'].get(k); hold = 6 if o.get('kind') in ('remind', 'week') else 9999             # nhắc mốc, tổng hợp tuần được nhắc lại sau 6 ngày
        cu = k in seen or (d and (today - datetime.date.fromisoformat(d)).days < hold) or (o.get('kind') == 'files' and n and n in b['khac'])
        if not cu and n and o.get('kind') in ('auto', 'result', 'files', 'stage') and (n in here or n in LT): cu = True   # cùng gói đã ở phần trên của thư này hoặc đã có thư riêng
        seen.add(k)
        if cu: N['cu'] += 1
        else: O.append(o)
    return out, O, N
