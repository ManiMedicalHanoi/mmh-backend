"""Tên hãng chuẩn hoá (22/12/2026) — đọc CHÍNH bảng BRANDS / BRAND_NAME / BAD_BRAND của tools/market/build.mjs (1 nguồn duy nhất, thêm hãng ở đó).
std(nhãn hiệu, hãng sản xuất, tên hàng, ký mã hiệu) ⇒ tên hãng, '' khi hồ sơ không ghi và tên hàng không cho biết."""
import os, re, unicodedata
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'market', 'build.mjs')


def fold(s):
    s = unicodedata.normalize('NFD', str(s or ''))
    s = ''.join(c for c in s if not '\u0300' <= c <= '\u036f').replace('đ', 'd').replace('Đ', 'D').lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


def _load():
    t = open(SRC, encoding='utf-8').read(); out = []
    for nm in ('BRANDS', 'BRAND_NAME'):
        b = re.search(r'const ' + nm + r' = \[\n(.*?)\n\];', t, re.S).group(1)
        out.append([(a.replace("\\'", "'"), re.compile(r)) for a, r in re.findall(r"\['((?:[^'\\]|\\.)*)', /((?:[^/\\]|\\.)+)/\]", b)])
    return out[0], out[1], re.compile(re.search(r'const BAD_BRAND = /(.*)/;', t).group(1))


BRANDS, NAMES, BAD = _load()
EMPTY = re.compile(r'^(khong( co| ghi| ro)?|chua ro|n a|na|theo .*|nhieu hang|cac hang.*)$')


def std(brand, maker='', name='', code=''):
    for raw in (brand, maker):
        f = fold(raw)
        if f and not BAD.search(f) and not EMPTY.search(f):
            m = next((n for n, r in BRANDS if r.search(f)), '')
            if m: return m
    f = fold(f'{name} {code}')
    m = next((n for n, r in NAMES if r.search(f)), '')
    if m: return m
    raw = next((x for x in (maker, brand) if fold(x) and not BAD.search(fold(x)) and not EMPTY.search(fold(x)) and fold(x) != fold(code)), '')
    return re.sub(r'\s+', ' ', str(raw)).strip()[:45]
