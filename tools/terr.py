"""Địa bàn nhóm Surgical cho bộ công cụ Python — CÙNG LUẬT với backends/tender-info/MMH_Terr.gs (đọc thẳng danh sách + biểu thức từ file đó, không chép tay).
who(prov, name, addr, kinds, day) ⇒ (pic, zone, sure) · to(…) ⇒ [PIC nhận tin] · mates(pic) · on(day). Kiểm: node tools/terr_test.mjs"""
import re, unicodedata, datetime, pathlib

_S = (pathlib.Path(__file__).resolve().parent.parent / 'backends/tender-info/MMH_Terr.gs').read_text(encoding='utf8')
def _str(k): return re.search(r"\b%s: '([^']*)'" % k, _S).group(1)
def _lst(k): return re.findall(r"'([^']*)'", re.search(r"\b%s: \[(.*?)\]" % k, _S, re.S).group(1))
def _re(k):
    m = re.search(r"\b%s: /(.+?)/,?\n" % k, _S)
    if m: return re.compile(m.group(1))
    return re.compile('|'.join(x.replace('\\\\', '\\') for x in re.findall(r"'([^']*)'", re.search(r"\b%s: new RegExp\(\[(.*?)\]\.join\('\|'\)\)" % k, _S, re.S).group(1))))
FROM, VH, T, K = _str('FROM'), _str('VH'), re.search(r"\bT: '([^']*)', K:", _S).group(1), re.search(r"\bK: '([^']*)'", _S).group(1)
P_V, P_T = _lst('P_V'), _lst('P_T')
QNAM, V1, HT, HV, DT, DV = (_re(k) for k in ('QNAM', 'HN_V1', 'HN_T', 'HN_V', 'D_T', 'D_V'))
LB = {'Viet Ha': 'Viet Ha', 'Thang': 'Thang', 'Khang': 'Khang'}

def fold(s):
    s = unicodedata.normalize('NFD', str(s or '').lower())
    return ' ' + re.sub(r'[^a-z0-9]+', ' ', re.sub(r'[\u0300-\u036f]', '', s).replace('đ', 'd')).strip() + ' '
def key(s):
    k = re.sub(r'^(thanhpho|tp|tinh)', '', fold(s).replace(' ', ''))
    return 'hochiminh' if k in ('hcm', 'tphcm', 'saigon') else k
def day(): return (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=7)).strftime('%Y-%m-%d')
def on(d=None): return str(d or day()) >= FROM
def who(prov, name='', addr='', kinds=(), d=None):
    k, act = key(prov), on(d)
    if not k: return '', '', False
    if k == 'quangnam': return K, 'S', True
    if k == 'danang':
        if QNAM.search(fold(name)) or QNAM.search(fold(addr)): return K, 'S', True
        if kinds and all(x == 'ghim' for x in kinds): return K, 'N', True
        return (T if act else VH), 'N', True
    v, t = k in P_V, k in P_T
    if k != 'hanoi' and not v and not t: return K, 'S', True
    if not act or v: return VH, 'N', True
    if t: return T, 'N', True
    n, a = fold(name), fold(addr)
    for rx, s, p in ((V1, n, VH), (HT, n, T), (HV, n, VH), (DT, a, T), (DV, a, VH)):
        if rx.search(s): return p, 'N', True
    return VH, 'N', False
def to(prov, name='', addr='', kinds=(), d=None):
    p, z, sure = who(prov, name, addr, kinds, d)
    if not p: return []
    return [VH, T] if z == 'N' and p != K and (not on(d) or not sure) else [p]
def mates(pic, d=None): return [] if not pic else [VH, T] if pic == VH and not on(d) else [pic]
