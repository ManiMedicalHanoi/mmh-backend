"""Link "Cập nhật tham dự" trong email thầu (28/12/2026, người dùng yêu cầu): mở Tender Map bên trong app Tender Result, tới đúng bệnh viện + hộp
Có thể tham dự / Không tham dự kèm nguyên nhân. Tham số giống Tender-Result ▸ kqtt/app.js ▸ tmJoin (đổi tên tham số thì sửa cả hai nơi).
Chỉ dùng cho gói KHLCNT và gói đang mời thầu. link(...) trả '' khi thiếu số gói hoặc tên chủ đầu tư ⇒ thư vẫn gửi như thường."""
import html, json, pathlib, re, unicodedata
from urllib.parse import quote, urlencode

APP = 'https://manimedicalhanoi.github.io/Tender-Result/kqtt/'
# mã nhóm sản phẩm app nhận (map/app.js ▸ JG) ⇐ tên nhóm trong dữ liệu email
NAMES = [('MK-DAO', r'dao'), ('NK-CHI', r'chỉ khâu nha khoa|chỉ.*nha khoa'), ('MK-CHI', r'chỉ'), ('NG-MANIPLER', r'đính da|ghim|manipler'), ('MK-MOC-BE', r'vùng bè|móc'), ('MK-KEP', r'vi phẫu|bóc màng|kìm|kẹp'),
         ('NK-TRAM-BIT', r'trám bít|trâm bít'), ('NK-TRAM-MAY', r'trâm máy|jizai|niti'), ('NK-TRAM-TAY', r'trâm|nội nha'), ('NK-MUI-KHOAN', r'mũi khoan|mài kẽ'), ('NK-COMPOSITE', r'composite'),
         ('NK-KEO-DAN', r'keo dán|bond'), ('NK-TAY-TRANG', r'tẩy trắng')]
OK = {c for c, _ in NAMES}
N = {'link': 0, 'trong_tinh': 0, 'khong_nhom': 0, 'bo': 0}      # số đếm in ra nhật ký (kho công khai: chỉ số, không tên)


def dem(): return 'Link cập nhật tham dự: %(link)d gói (trống tỉnh %(trong_tinh)d, chưa rõ nhóm hàng %(khong_nhom)d), bỏ qua %(bo)d gói' % N


# tin Báo Đấu Thầu gần như luôn để trống tỉnh (28/12/2026: 57 / 57 gói của email tuần) ⇒ tra tỉnh theo tên chủ đầu tư trong dữ liệu gói thầu của Tender Result.
# Tên không có địa danh (Bệnh viện Phục hồi chức năng…) hoặc trùng ở nhiều tỉnh ⇒ để trống, app hỏi Sales tỉnh ngay trong hộp.
DATA = pathlib.Path(__file__).resolve().parents[2] / 'research' / 'kqtt' / 'data.json'
CHUNG = re.compile(r'\b(benh vien|trung tam|vien|y te|da khoa|chuyen khoa|mat|rang ham mat|da lieu|noi tiet|ung buou|tam than|lao|phoi|benh|va|san|nhi|phu san|tim mach|truyen nhiem|nhiet doi|y hoc co truyen|y duoc|phuc hoi chuc nang|lao khoa|tinh|khu vuc|huyen|thanh pho|so)\b')
_P = None


def fold(s):
    s = unicodedata.normalize('NFD', str(s or '').lower()).replace('đ', 'd')
    return ' '.join(re.sub(r'[^a-z0-9]+', ' ', ''.join(c for c in s if not unicodedata.combining(c))).split())


def key(s): return ' '.join(re.sub(r'\b(tinh|thanh pho)\b', ' ', fold(s)).split())


def prov_of(inv):
    global _P
    if _P is None:
        _P = {}
        try:
            d = json.loads(DATA.read_text(encoding='utf-8')); pv = d['provs']
            for h in d['hosps']:
                p = pv[h[2]] if isinstance(h[2], int) and 0 <= h[2] < len(pv) else ''
                if p and 'dự thầu' not in p: _P.setdefault(key(h[1]), set()).add(p)
        except Exception as e: print('Không đọc được danh sách tỉnh theo chủ đầu tư:', str(e)[:100])
    f = fold(inv)
    if not ' '.join(CHUNG.sub(' ', f).split()): return ''
    s = _P.get(key(inv)) or ()
    return next(iter(s)) if len(s) == 1 else ''


def codes(groups):
    """mã hoặc tên nhóm (một ô có thể ghi nhiều nhóm cách ';') ⇒ mã nhóm app nhận, bỏ trùng, giữ thứ tự"""
    out = []
    for g in groups or []:
        for t in re.split(r'[;|]', unicodedata.normalize('NFC', str(g or ''))):
            t = t.strip(); m = re.search(r'\b(?:MK|NK|NG)-[A-Z]+(?:-[A-Z]+)*', t); c = m.group(0) if m and m.group(0) in OK else '' if m else next((k for k, r in NAMES if t and re.search(r, t.lower())), '')
            if c and c not in out: out.append(c)
    return out


def url(no, inv, prov='', groups=(), close='', name=''):
    b = re.sub(r'-\d{1,2}$', '', re.sub(r'\s+', '', str(no or '')).upper())
    if not re.match(r'^(IB|PL)\d{8,}$', b) or not str(inv or '').strip(): return ''
    q = [('tg', b), ('p', str(prov or '').strip()), ('h', ' '.join(str(inv).split())[:160]), ('g', ','.join(codes(groups))), ('c', str(close or '')[:10] if re.match(r'^\d{4}-\d\d-\d\d', str(close or '')) else ''), ('n', ' '.join(str(name or '').split())[:120])]
    return APP + '#' + urlencode([(k, v) for k, v in q if v], quote_via=quote, safe=',')


def link(no, inv, prov='', groups=(), close='', name='', br=True):
    """1 link; gói có cả hàng nha khoa và nhãn / ngoại khoa ⇒ 2 link (hai sổ theo dõi khác nhau)"""
    prov = str(prov or '').strip() or prov_of(inv)
    C = codes(groups); nk = [c for c in C if c.startswith('NK')]; mk = [c for c in C if not c.startswith('NK')]
    parts = [('Cập nhật tham dự: nhãn khoa, ngoại khoa', mk), ('nha khoa', nk)] if nk and mk else [('Cập nhật tham dự', C)]
    A = [(t, url(no, inv, prov, c, close, name)) for t, c in parts]
    if not all(u for _, u in A): N['bo'] += 1; return ''
    N['link'] += 1; N['trong_tinh'] += not str(prov or '').strip(); N['khong_nhom'] += not C
    st = 'color:#1F4E79;font-weight:600'
    return ('<br>' if br else '') + ' · '.join(f'<a href="{html.escape(u, quote=True)}" style="{st}">{t}</a>' for t, u in A)
