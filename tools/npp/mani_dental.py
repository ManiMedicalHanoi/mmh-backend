# -*- coding: utf-8 -*-
"""ĐỐI CHIẾU THÔNG SỐ HÀNG NHA KHOA với danh mục MANI / MMG (30/12/2026, người dùng: "liệt kê các mã theo toàn bộ SKU hiện nay của MANI và thông số kỹ thuật,
xem mức độ đáp ứng"). Nguồn: MANI General Dental Catalog 2026, brochure Carbide D10910, tờ thông tin MMG 11/2025 (thông số công khai).
dent_match(g, name, spec) ⇒ {'v': ok | gen | no, 'codes': [...], 'basis': [...], 'why': ''}
  ok  = có dòng sản phẩm / mã khớp mọi thông số hồ sơ nêu · no = hồ sơ nêu thông số mà không mã nào khớp · gen = hồ sơ không nêu đủ thông số, hoặc nêu tên thương mại của hãng khác."""
import os, re, csv, unicodedata
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
DIA = open(os.path.join(D, 'mani_diaburs.txt')).read().split()
CAR = open(os.path.join(D, 'mani_carbide.txt'), encoding='utf-8').read().split()
SUT = list(csv.DictReader(open(os.path.join(D, 'mani_dental_sutures.csv'))))
DIA0 = {re.sub(r'(?<=\d)[A-Z]{1,2}$', '', c) for c in DIA} | set(DIA)

def f(s):
    s = unicodedata.normalize('NFD', str(s or '').lower().replace('đ', 'd')); return ' ' + re.sub(r'\s+', ' ', re.sub(r'[\u0300-\u036f]', '', s)) + ' '
HANG = re.compile(r'\b(protaper|pro ?taper|wave ?one|reciproc|trunatomy|hyflex|edgefile|vortex|race|m ?two|twisted|soco|fanta|neoendo|filtek|z ?350|z ?250|tetric|charisma|gradia|herculite|premise|esthet|ceram ?x|spectrum|te ?econom|single ?bond|scotch ?bond|adper|prime ?& ?bond|optibond|gluma|vivapen|clearfil|opalescence|pola|whiteness|zoom|dentsply|3m|ivoclar|kerr|coltene|densply|voco|gc)\b')

def so(t):   # cỡ trâm ISO nêu trong hồ sơ: "số 15-40", "#25", "08, 10, 15", "N15"
    out = set()
    for a, b in re.findall(r'(?:so|#|no\.?|n|co|size|cac so)\s*0?(\d{1,3})\s*(?:-|den|toi|~|–|÷)\s*#?0?(\d{1,3})\b(?!\s*mm)', t): out |= {int(a), int(b)}
    for m in re.findall(r'(?:so|#|no\.?|size|cac so|co)\s*:?\s*((?:#?\d{1,3}\s*[,;/.]\s*)*#?\d{1,3})\b(?!\s*(?:mm|%))', t): out |= {int(x) for x in re.findall(r'\d{1,3}', m)}
    return {x for x in out if x in (6, 8, 10, 12, 13, 15, 17, 20, 22, 25, 27, 30, 32, 35, 37, 40, 45, 50, 55, 60, 70, 80, 90, 100, 110, 120, 130, 140)}
def dai(t): return {int(x) for x in re.findall(r'\b(1[5-9]|2\d|3[0-5]|52)\s*mm\b', t)} & {16, 18, 19, 21, 25, 28, 29, 31, 52}
def don(t): return {round(float(a.replace(',', '.')) * (1 if float(a.replace(',', '.')) >= 1 else 100)) for a in re.findall(r'(?:do thuon|thuon|taper)\D{0,12}(0?[.,]\d{2}|\d{1,2})\s*%?', t)}
def kq(v, codes=(), basis=(), why=''): return {'v': v, 'codes': list(codes)[:8], 'basis': list(basis), 'why': why}

def tram_tay(t):
    s, l = so(t), dai(t); B = ([('số ' + ', '.join(map(str, sorted(s))))] if s else []) + ([', '.join('%d mm' % x for x in sorted(l))] if l else [])
    niti = re.search(r'\bni-?ti\b|nickel|niken', t)
    if niti and not re.search(r'thep|stainless', t): return kq('no', [], B + ['NiTi'], 'Trâm tay MANI là thép không gỉ')
    def ok(line, sizes, lens):
        xs, xl = [x for x in s if x not in sizes], [x for x in l if x not in lens]
        if xs or (l and len(xl) == len(l)): return kq('no', [], B, line + ' không có ' + ', '.join((['số %d' % x for x in xs]) + (['%d mm' % x for x in xl] if l and len(xl) == len(l) else [])))
        return kq('ok', [line], B)
    iso = [6, 8, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80, 90, 100, 110, 120, 130, 140]
    if re.search(r'tram gai|barbed|lay tuy|rut tuy|cham gai|kim gai', t): return kq('ok', ['Barbed Broaches'], B)
    if re.search(r'tram tron|smooth broach', t): return kq('ok', ['Smooth Broaches'], B)
    if re.search(r'c ?\+ ?file|\bc ?-? ?(pilot|file)|voi hoa|tham do|glide|pathfinder', t): return ok('D Finders', [8, 10, 12, 15], [21, 25])
    if re.search(r'flex|r-?t ?file|deo|linh hoat', t): return ok('RT Files', [x for x in iso if 15 <= x <= 80], [21, 25, 28, 31])
    if re.search(r'\bh ?-? ?files?\b|hedstr|\b(dua|tram|file|cay) h\b', t): return ok('H-Files', iso[1:], [21, 25, 28, 31])
    if re.search(r'reamer|tram r\b|nong tuy|cay nong', t): return ok('Reamers', [x for x in iso if x <= 140], [21, 25, 28, 31])
    if re.search(r'\bk ?-? ?files?\b|\bk ?-? ?reamer|tram k\b|dua k\b|trung gian|\bfile k\b|\bcay k\b', t): return ok('K-Files', iso + [12, 17, 22, 27, 32, 37], [18, 21, 25, 28, 31])
    if s or l: return ok('K-Files', iso, [18, 21, 25, 28, 31])
    return kq('gen', ['K-Files', 'H-Files', 'Reamers'], B, 'Hồ sơ chưa nêu loại trâm, cỡ, chiều dài')
def tram_may(t):
    s, l, d = so(t), dai(t), don(t)
    for a, b in re.findall(r'\b(\d{2})\s*[./]\s*\.?(0[2-9]|14)\b', t): s.add(int(a)); d.add(int(b))
    B = (['số ' + ', '.join(map(str, sorted(s)))] if s else []) + (['độ thuôn ' + ', '.join('%d%%' % x for x in sorted(d))] if d else []) + (['%d mm' % x for x in sorted(l)] if l else [])
    if re.search(r'gate', t): return kq('ok', ['Gates Drills'], B)
    if re.search(r'pees+o|largo', t): return kq('ok', ['Peeso Reamers'], B)
    if re.search(r'endo ?-?z', t): return kq('ok', ['M15EZ'], B)
    if re.search(r'^mui\b.*(loi vao|lay chat tram|mo rong|hinh tru)', t): return kq('gen', ['Gates Drills', 'Peeso Reamers'], B, 'Hồ sơ chưa nêu Gates hay Peeso')
    if re.search(r'len nhiet|\bguta|gutta', t): return kq('no', [], B, 'MANI không có loại này')
    m = HANG.search(t)
    if m: return kq('gen', ['JIZAI'], B, 'Hồ sơ nêu tên thương mại ' + m.group(1))
    if d and not d & {4, 6, 14}: return kq('no', [], B, 'JIZAI có độ thuôn 4%, 6%, 14%')
    bad = [x for x in s if x not in (13, 20, 25, 30, 35, 40, 45, 50)]
    if s and len(bad) == len(s): return kq('no', [], B, 'JIZAI không có cỡ ' + ', '.join(map(str, bad)))
    if l and not l & {18, 21, 25, 28, 31}: return kq('no', [], B, 'JIZAI dài 21, 25, 28, 31 mm')
    if re.search(r'mo (mieng|duong|tuy)|orifice|opener', t): return kq('ok', ['JIZAI Orifice Opener'], B)
    return kq('ok', ['JIZAI'], B) if (s or d or re.search(r'ni-?ti|nickel|niken|tram may|xoay', t)) else kq('gen', ['JIZAI'], B, 'Hồ sơ chưa nêu cỡ, độ thuôn')
def tram_bit(t):
    s, l = so(t), dai(t); B = (['số ' + ', '.join(map(str, sorted(s)))] if s else []) + (['%d mm' % x for x in sorted(l)] if l else [])
    if re.search(r'len?t?l?ul+o|lent|letu|paste|(dua|dat) (chat|thuoc|vat lieu|ximang|xi mang)|xoan', t):
        bad = [x for x in s if x not in (25, 30, 35, 40)]
        return kq('no', [], B, 'Paste Carriers có số 25, 30, 35, 40') if s and len(bad) == len(s) else kq('ok', ['Paste Carriers'], B)
    if re.search(r'nhiet|gutta|guta', t): return kq('no', [], B, 'MANI không có dụng cụ lèn nhiệt')
    if re.search(r'plug|nhoi|len doc|len tay|finger', t): return kq('ok', ['Finger Pluggers'], B)
    if re.search(r'spread|len ngang|cay len|lèn', t): return kq('ok', ['Finger Spreaders'], B)
    return kq('gen', ['Paste Carriers', 'Finger Spreaders'], B, 'Hồ sơ chưa nêu loại dụng cụ')
HINH = [(r'(?<!dau )tron(?! dau)|round|hinh cau|\bbi\b|nao (?:nga|sau)', 'BR'), (r'ngon lua|bup|flame', 'FO'), (r'thuon dau tron|tru thuon|dau tron|duoi chuot', 'TR'), (r'thuon dau (bang|phang)', 'TF'), (r'tru (thang )?dau (bang|phang)', 'SF'), (r'tru dau tron', 'SR'), (r'chop nguoc|non nguoc|inverted', 'SI'), (r'banh xe|wheel|dia\b', 'WR'), (r'dau nhon|kim\b|needle', 'TC'), (r'qua tram|egg|football|trai xoan', 'EX')]
def khoan(t, raw):
    U = raw.upper(); c1 = [c for c in re.findall(r'\b([A-Z]{2,3}-?\s?S?\d{2,3})(?:[A-Z]{1,2})?\b', U)]; c1 = [re.sub(r'\s', '', c) if '-' in c else re.sub(r'([A-Z]+)\s?(S?\d+)', r'\1-\2', c) for c in c1]; hit = [c for c in c1 if c in DIA0]
    if hit: return kq('ok', dict.fromkeys(hit), ['mã ' + ', '.join(dict.fromkeys(hit))])
    n = [x for x in re.findall(r'(?<![\d.,/])(169L|170L?|171|172|699|700|701[LX]?|702|703|245|33[0-2]|55[7-9]|560|115[789]|155[789]|195[78]|790[123]|7408)(?![\d.,]|\s*(?:mm|%))', U) if x in CAR]
    if n: return kq('ok', dict.fromkeys(n), ['số ' + ', '.join(dict.fromkeys(n))])
    if re.search(r'endo ?-?z', t): return kq('ok', ['M15EZ'])
    if re.search(r'nham ke|mai ke|\bipr\b|strip', t): return kq('ok', ['IPR-01EF'])
    if re.search(r'gate', t): return kq('ok', ['Gates Drills'])
    if re.search(r'pees+o|largo', t): return kq('ok', ['Peeso Reamers'])
    if re.search(r'implant|cay ghep|xuong ham|chinh hinh|cam chot|dat chot|\bchot\b|danh bong|silicon|cao su|da mai|mai nhua|nhua tu cung|arkansas|dia cat|mai su ngoai', t): return kq('no', [], [], 'MANI không có loại này')
    cb = re.search(r'carbide|tungsten|thep|hop kim|xuong|rang (?:so )?8|rang khon|phau thuat|cat rang|nao (?:nga|sau)', t); kc = re.search(r'kim cuong|diamond|tr|mai (cui|kim)|zirconia|su\b', t) if not cb else None
    h = next((k for r, k in HINH if re.search(r, t)), '')
    if cb and re.search(r'xuong|rang (?:so )?8|rang khon|phau thuat|28 ?mm|25 ?mm', t): return kq('ok', ['Surgical Burs 1557', '1559'], ['mũi khoan phẫu thuật'])
    if cb: return kq('ok' if h else 'gen', ['Carbide Burs' + (' ' + {'BR': 'Round', 'SI': 'Inverted Cone', 'SF': 'Straight Fissure', 'TF': 'Taper Fissure', 'TR': 'Taper Fissure', 'FO': 'Finishing'}.get(h, '') if h else '')], [h] if h else [], '' if h else 'Hồ sơ chưa nêu hình dạng, cỡ')
    if h: return kq('ok', [c for c in DIA if c.startswith(h + '-')][:6], ['DIA-BURS dạng ' + h])
    if re.search(r'kim cuong|diamond', t): return kq('gen', ['DIA-BURS'], ['kim cương'], 'Hồ sơ chưa nêu hình dạng, mã')
    return kq('gen', ['DIA-BURS', 'Carbide Burs'], [], 'Hồ sơ chưa nêu loại mũi khoan')
def composite(t):
    m = HANG.search(t); long = re.search(r'long\b|flow|loang', t); mau = re.findall(r'\b(o?[abcd] ?[1-4](?:[.,]5)?)\b', t); B = (['lỏng'] if long else ['đặc'] if re.search(r'dac\b', t) else []) + ([', '.join(dict.fromkeys(x.upper().replace(' ', '') for x in mau))] if mau else [])
    if re.search(r'gold label|ionomer|\bgic\b|fuji|che mau|nhuom|\btint|tao mau|bit ho ranh|sealant|gia ma tam|phuc hinh tam|lam cui|core', t) and not long: return kq('no', [], B, 'MMG không có loại này')
    codes = ['MANI Flo-V', 'MANI Flo'] if long else ['MANI Bulk'] if re.search(r'bulk|khoi|mot lop', t) else ['MANI Nano', 'MANI Micro Hybrid', 'MANI Hybrid Ease']
    if m: return kq('gen', codes, B, 'Hồ sơ nêu tên thương mại ' + m.group(1))
    xa = [x for x in dict.fromkeys(y.upper().replace(' ', '').replace(',', '.') for y in mau) if x not in ('A1', 'A2', 'A3', 'A3.5', 'B1', 'C2', 'OA2', 'OB2')]
    if mau and len(xa) == len(set(x.upper().replace(' ', '').replace(',', '.') for x in mau)): return kq('no', [], B, 'MMG không có màu ' + ', '.join(xa))
    return kq('ok', codes, B)
def bond(t):
    m = HANG.search(t); a = re.search(r'the he (?:thu )?(\d)', t)
    if a and a.group(1) in '3456': return kq('no', [], ['thế hệ ' + a.group(1)], 'MANI Bond là keo thế hệ 7, một bước')
    if re.search(r'gan (su|rang gia|phuc hinh|cau)|xi mang|mac cai|chinh nha', t): return kq('no', [], [], 'MANI Bond không dùng để gắn phục hình, mắc cài')
    if m: return kq('gen', ['MANI Bond'], [], 'Hồ sơ nêu tên thương mại ' + m.group(1))
    return kq('ok', ['MANI Bond'], ['thế hệ ' + a.group(1)] if a else [])
def tay_trang(t):
    p = [float(x.replace(',', '.')) for x in re.findall(r'(\d{1,2}(?:[.,]\d)?)\s*%', t)]; B = [', '.join('%g%%' % x for x in p)] if p else []
    if re.search(r'tai nha|mang|carbamide|noi tuy|trong tuy', t): return kq('no', [], B, 'MANI Bleach Office dùng tại ghế, hydrogen peroxide 35%')
    if p and not any(30 <= x <= 40 for x in p): return kq('no', [], B, 'MANI Bleach Office có nồng độ 35%')
    if re.search(r'bao ve (loi|nuou)', t): return kq('ok', ['MANI Gingiva Protector'], B)
    return kq('ok', ['MANI Bleach Office'], B)
def chi(t):
    u = re.search(r'(?<!\d)(1?\d)\s*[-/.]\s*0(?!\d)', t); u = u.group(1) + '-0' if u else ''; m = 'Silk' if re.search(r'silk|\bto\b|lua', t) else 'Nylon' if re.search(r'nylon|polyamid', t) else 'Polyester' if re.search(r'polyester', t) else ''
    B = [x for x in [m, u] if x]; l = [int(x) for x in re.findall(r'kim\D{0,40}?(\d{1,2})\s*mm', t)]
    if re.search(r'(?<!khong )(?<!khong tu )tieu\b(?! chuan)|pga|pgla|polygl|catgut|vicryl|safil|pdo|polydioxa', t) and not re.search(r'khong (tu )?tieu', t): return kq('no', [], B + ['chỉ tiêu'], 'MANI chỉ có chỉ nha khoa không tiêu')
    if re.search(r'prolene|polyprop', t): return kq('no', [], B + ['polypropylene'], 'MANI không có chỉ nha khoa polypropylene')
    if not u or not m: return kq('gen', ['Dental Sutures'], B, 'Hồ sơ chưa nêu đủ chất liệu và cỡ chỉ')
    R = [r for r in SUT if r['USP'] == u and r['ChatLieu'].startswith(m)]
    if not R: return kq('no', [], B, 'MANI không có %s %s' % (m, u))
    if l:
        R2 = [r for r in R if any(abs(int(r['Dai']) - x) <= 1 for x in l)]
        if not R2: return kq('no', [], B + ['kim %s mm' % ', '.join(map(str, l))], 'Kim MANI cỡ này dài ' + ', '.join(sorted({r['Dai'] for r in R}, key=int)) + ' mm')
        R = R2; B = B + ['kim %s mm' % ', '.join(map(str, l))]
    return kq('ok', ['No.' + r['No'] for r in R], B)
def dent_match(g, name, spec):
    raw = str(name or '') + ' ' + str(spec or ''); t = f(raw)
    return {'NK-TRAM-TAY': lambda: tram_tay(t), 'NK-TRAM-MAY': lambda: tram_may(t), 'NK-TRAM-BIT': lambda: tram_bit(t), 'NK-MUI-KHOAN': lambda: khoan(t, raw), 'NK-COMPOSITE': lambda: composite(t), 'NK-KEO-DAN': lambda: bond(t), 'NK-TAY-TRANG': lambda: tay_trang(t), 'NK-CHI': lambda: chi(t)}.get(g, lambda: kq('gen', [], [], ''))()
