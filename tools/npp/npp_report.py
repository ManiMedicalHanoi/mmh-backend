#!/usr/bin/env python3
# BÁO CÁO GÓI THẦU NPP CỦA MANI ĐANG THAM DỰ (28/11/2026, người dùng yêu cầu) — chạy trong workflow "Gói thầu NPP — báo cáo mở thầu / kết quả".
#  1. Gói Pending có số TBMT trong file thầu NPP (tender-hungvi / tender-icare ▸ winMap).
#  2. Hồ sơ đã tải (tender-info ▸ botTT57 hits/blob, botNpp sheet): biên bản mở thầu + bảng nhà thầu tham dự + TBMT + HSMT Chương V.
#     Thiếu ⇒ botRoute op=pkg dry=1 (đưa vào hàng đợi bot tải), lượt sau làm tiếp.
#  3. Phân tích: thông tin gói (giá, số phần lô, chọn theo phần / cả gói, nguồn vốn, hợp đồng, thời gian thực hiện), yêu cầu kỹ thuật từng lô liên quan MMH
#     (mức chi tiết, xuất xứ), mã MANI đáp ứng, nhà thầu + giá + xếp hạng từng lô, khả năng trúng, giá trị ước tính USD (tỷ giá 26.000) + phần trong FY hiện tại.
#  4. Ảnh bằng chứng cắt từ biên bản / HSMT (khung đỏ) ⇒ email (ảnh nhúng) + PDF đính kèm ⇒ botNpp op=send (stage mo).
#  5. Gói đã gửi lần 1 có kết quả ⇒ botNpp op=kq ⇒ email trả lời trong cùng luồng (stage kq): nhà thầu trúng / không trúng + lý do.
# ⭐ 30/11/2026 (người dùng yêu cầu): + gói Sales tự tích "Theo dõi gói này đến khi có kết quả" (tender-info MMH_WatchFollow.gs ▸ botNpp op=follows):
#    cùng phân tích, email CHỈ người tích (fw), mở đầu bằng 1 câu: "Gói thầu này các NPP / đại lý của MMH không tham dự" hoặc
#    "Gói thầu này <NPP> tham dự n phần, tổng giá dự thầu …; doanh số MMH ước tính trung bình …/tháng (tính đến hết FYxx …)" — câu này dùng cho cả email NPP.
#    Doanh số khi chưa có mã chào: SL HSMT × giá bán TB MMH → NPP theo nhóm SP (botNpp op=est, MMH_WatchPrice.gs) — không quy đổi được thì ghi "chưa đủ dữ liệu".
# Biến môi trường: WT_BOT_KEY · NPP_MODE = plan | dry | preview | live · NPP_NO = 1 số TBMT (tuỳ chọn) · NPP_FROM = yyyymm (mặc định 6 tháng trước)
import notify_mail as NM
import json, os, re, sys, base64, subprocess, unicodedata, datetime, html, time, urllib.request, csv, glob, shutil
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'notify'))
import mailkit as K   # 01/12/2026: khung email thầu chung theo mẫu WG Summary của người dùng

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(ROOT, '..', '..'))
B = json.load(open(os.path.join(REPO, 'backends.json'), encoding='utf-8'))
URL = B['tender-info']['url']
KEY = os.environ.get('WT_BOT_KEY', '')
MODE = os.environ.get('NPP_MODE', 'plan')
ONLY = [re.sub(r'-\d+$', '', x) for x in re.split(r'[,\s]+', (os.environ.get('NPP_NO') or '').strip().upper()) if x]
VN_HOUR = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=7)).hour   # 29/11/2026: giờ Việt Nam (kiểm kết quả 1 lần / ngày lượt 18h)
TEST_TO = (os.environ.get('NPP_TEST_TO') or 'Giang').strip()
FORCE = os.environ.get('NPP_FORCE') == '1'
RATE = 26000
WORK = os.environ.get('NPP_WORK', '/tmp/npp')
os.makedirs(WORK, exist_ok=True)
LOG = []
FAIL = []                         # gói gửi lỗi (workflow báo đỏ)
QUEUE = []                        # (số TBMT, [loại tài liệu], giờ chờ) cần tải ưu tiên

def log(*a):
    s = ' '.join(str(x) for x in a); print(s, flush=True); LOG.append(s)

# ───────────── gọi máy chủ
def post(body, tries=4, timeout=330):
    data = json.dumps(dict({'key': KEY}, **body)).encode()
    for i in range(tries):
        try:
            req = urllib.request.Request(URL, data=data, headers={'Content-Type': 'application/json'})
            t = urllib.request.urlopen(req, timeout=timeout).read().decode('utf-8', 'replace')
            try: return json.loads(t)
            except Exception: log('Phản hồi không phải JSON:', t[:200])
        except Exception as e: log('Lỗi mạng:', e)
        time.sleep(5 * (i + 1))
    return {'ok': False, 'error': 'không gọi được máy chủ'}

def get_json(url, timeout=120):
    for i in range(3):
        try: return json.loads(urllib.request.urlopen(url, timeout=timeout).read().decode('utf-8', 'replace'))
        except Exception as e: log('Lỗi đọc', url[:60], e); time.sleep(5)
    return {}

# ───────────── chữ
def nk(s):
    s = unicodedata.normalize('NFD', str(s or '').lower())
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn').replace('đ', 'd')
    return re.sub(r'[^a-z0-9.]+', ' ', s).strip()
def bare_(no): return re.sub(r'-\d+$', '', re.sub(r'\s+', '', str(no or '').upper()))
def bare(no): return re.sub(r'-\d+$', '', re.sub(r'\s+', '', str(no or '').upper()))
def num(s):
    s = str(s or '').strip()
    if not s or s in ('-',): return 0
    s = re.sub(r'[^\d,.]', '', s)
    if re.search(r'\d\.\d{3}(\.|$)', s) or (',' in s and '.' in s and s.rfind('.') < s.rfind(',')): s = s.replace('.', '').replace(',', '.')
    else: s = s.replace(',', '')
    try: return float(s)
    except Exception: return 0
def vnd(v): return f"{round(v):,}".replace(',', '.')
def tr(v): return (f"{v/1e6:,.1f}".replace(',', 'X').replace('.', ',').replace('X', '.')) + ' tr đ'
def usd(v): return '$' + f"{v/RATE:,.0f}"
def H(s): return html.escape(str(s or ''))
def pct(a, b): return (f"{(a/b-1)*100:+.1f}%".replace('.', ',')) if b else ''

# ───────────── dữ liệu MANI (giá MANI → NPP, giá NPP → BV, catalogue chỉ khâu)
def load_prices():
    s = open(os.path.join(REPO, 'backends/crm-surgical/MMH_Prices.gs'), encoding='utf-8').read()
    P = {}
    for code, kind, pack, box, unit, name in re.findall(r'\["([^"]+)", "(dao|chi|ghim)", (\d+), (\d+), (\d+), "([^"]*)"', s):
        P[code.upper()] = {'code': code, 'kind': kind, 'unit': int(unit), 'name': name}
    return P
def load_hosp():
    s = open(os.path.join(REPO, 'backends/crm-surgical/MMH_HospPrices.gs'), encoding='utf-8').read()
    P = {}
    for code, kind, pack, mx, pub, pri in re.findall(r'\["([^"]+)", "(dao|chi|ghim)", (\d+), (\d+), (\d+), (\d+)', s):
        P[code.upper()] = {'max': int(mx) / int(pack), 'pub': int(pub) / int(pack)}
    return P
PRICE, HOSP = load_prices(), load_hosp()
PRICE_N = {re.sub(r'[^A-Z0-9]', '', k): v for k, v in PRICE.items()}
def unit_price(code):
    """giá MANI→NPP / đơn vị; ô nhiều mã hoặc mã thiếu đuôi ⇒ trung bình các mã khớp"""
    c0 = re.sub(r'[^A-Z0-9]', '', str(code or '').upper())
    if c0 in PRICE_N: return PRICE_N[c0]['unit']
    hit = []
    for part in re.split(r'[;,/&+\s]+', str(code or '').upper()):
        c = re.sub(r'[^A-Z0-9]', '', part)
        if len(c) < 4: continue
        m = [PRICE_N[c]] if c in PRICE_N else [v for k, v in PRICE_N.items() if k.startswith(c)]
        if m: hit.append(sum(x['unit'] for x in m) / len(m))
    return sum(hit) / len(hit) if hit else 0
SUT = list(csv.DictReader(open(os.path.join(ROOT, 'data/mani_sutures.csv'), encoding='utf-8-sig')))

MAT = [('polypropylene', ['polypropylene', 'prolene']), ('nylon', ['nylon', 'polyamide', 'polyamid']), ('pga', ['polyglactin', 'polyglycolic', 'pga', 'vicryl', 'axit polyglycolic']),
       ('polyester', ['polyester']), ('silk', ['silk', 'lua tu nhien', 'chi lua'])]
def lot_type(name):
    t = nk(name)
    if re.search(r'\bdao\b|knife|keratome|\bmvr\b|crescent', t): return 'dao'
    if re.search(r'\bchi (khau|phau thuat|khong tieu|tieu|nylon|polypro|pga|polyglact|polyester|lua|silk)|\bsuture', t): return 'chi'
    if re.search(r'ghim (da|khau)|dap ghim|manipler|skin stapler', t): return 'ghim'
    if re.search(r'(kim|kep|panh) (vi phau|boc mang)|micro ?forcep', t): return 'kim'
    if re.search(r'moc mo (vung )?be|trabecul', t): return 'moc'
    # 30/11/2026: nhóm nha khoa (gói Sales tự theo dõi) — chỉ để gom nhóm / lọc phần liên quan, không đối chiếu mã
    if re.search(r'\btram\b.*(noi nha|ong tuy|tay|may|file)|\b[khr] ?-?files?\b|reamer|broach|tram gai|niti', t): return 'tram'
    if re.search(r'mui khoan|\bburs?\b|dia ?-?bur', t): return 'khoan'
    if re.search(r'composite|\bbond\b|keo dan (nha|rang)|tay trang rang|bleach', t): return 'mmg'
    return ''

GROUP = {'dao': 'Dao phẫu thuật nhãn khoa', 'chi': 'Chỉ khâu nhãn khoa', 'ghim': 'Ghim da (Manipler)', 'kim': 'Kìm vi phẫu', 'moc': 'Móc mở vùng bè',
         'tram': 'Trâm nội nha', 'khoan': 'Mũi khoan nha khoa', 'mmg': 'Composite, keo dán, tẩy trắng'}
GORDER = list(GROUP.values()) + ['Khác']

def why_not(l):
    """phần NPP không dự ⇒ lý do ngắn (không khẳng định thay NPP)"""
    if not l['codes']: return l.get('why') or 'Không có mã MANI khớp thông số HSMT'
    pubs = [HOSP[c.upper()]['pub'] for c in l['codes'] if c.upper() in HOSP]
    if not pubs or not l.get('qty') or not l['bids']: return 'Cần hỏi NPP'
    return 'Giá đối thủ thấp hơn giá tối thiểu của MANI' if l['bids'][0]['price'] / l['qty'] < min(pubs) else 'MANI cạnh tranh được về giá ⇒ cần hỏi NPP'

def code_cell(l):
    """mã MANI ĐÁP ỨNG theo HSMT (không đoán) + mã NPP chào (★) kèm kết quả đối chiếu"""
    out = []
    if l.get('basis'): out.append('<span class="m">HSMT: ' + H(' · '.join(l['basis'])) + '</span>')
    for c in [c for c in l.get('npp_codes', []) if c]:
        r = (l.get('npp_chk') or {}).get(c)
        tag = '' if r is None else ' <span class="ok">✓ khớp HSMT</span>' if r == '' else f' <span class="no">✗ lệch {H(r)}</span>'
        hp = HOSP.get(c)
        out.append(f'<b>{H(c)} ★</b>' + (f' · {vnd(hp["pub"])} đ' if hp else '') + tag)
    cs = [c.upper() for c in l['codes'] if c.upper() not in l.get('npp_codes', [])]
    for c in cs[:8]:
        hp = HOSP.get(c); out.append(H(c) + (f' · {vnd(hp["pub"])} đ' if hp else ''))
    if len(cs) > 8: out.append(f'<span class="m">+{len(cs) - 8} mã khớp</span>')
    if not l['codes'] and l.get('why') != 'NOKY': out.append('<span class="no">' + H(l.get('why') or 'Không có mã MANI khớp') + '</span>')
    return '<br>'.join(out) or '—'

def status_cell(l):
    if l['mine'] < 0: return '<span class="no">Không dự</span><br><span class="m">' + H(why_not(l)) + '</span>'
    return '<span class="ok">Dự</span>'

def eye_rel(lt, name, inv=''):
    """lô NPP không dự: chỉ giữ hàng nhãn khoa / vi phẫu MANI có"""
    t = nk(name); raw = str(name)
    if re.search(r'sieu am|lang da|dien|cat dot|laser|thep|titan|kim loai|ghim khau mo|stapler noi soi|tam giac', t): return False
    if 'mat' in nk(inv).split() and lt in ('dao', 'chi'): return True   # bệnh viện mắt ⇒ mọi dao / chỉ
    if lt == 'dao': return bool(re.search(r'\bmat\b|phaco|\bmong\b|nhan khoa|mvr|luoi liem|crescent|slit|giac mac|cung mac|chich|15 do|1[05] do|2[.,]\d|3[.,]\d', t))
    if lt == 'chi':
        sz = re.findall(r'\b(\d{1,2})\s?[-/]\s?0\b', raw)
        return bool(re.search(r'\bmat\b|nhan khoa|spatula|hinh thang|giac mac', t)) or any(int(x) >= 7 for x in sz)
    return lt in ('ghim', 'kim', 'moc', 'tram', 'khoan', 'mmg')

# ───────────── mã MANI ĐÁP ỨNG theo yêu cầu kỹ thuật đọc được trong HSMT (v1.5, 28/11/2026 — người dùng: "không phỏng đoán")
# Mỗi thông số HSMT nêu ra phải khớp với dữ liệu catalogue (chỉ: mani_sutures.csv · dao: tên mã trong MMH_Prices.gs);
# HSMT không nêu thông số nào ⇒ không xét thông số đó; thiếu thông số bắt buộc (chỉ: chất liệu + cỡ · dao: loại + cỡ / góc / G) ⇒ không đưa mã.
def _f(x):
    try: return float(str(x).replace(',', '.'))
    except Exception: return None
CURVE = {'1/4': 90, '5/16': 113, '3/8': 135, '7/16': 158, '1/2': 180, '5/8': 225}
NEEDLE = [('spatula', r'spatula|hinh thang|luc giac', r'spatula'), ('tron dau cat', r'tron dau cat|cut taper|taper ?cut', r'cut taper'),
          ('tron', r'kim tron|taper', r'taper point'), ('tam giac', r'tam giac|cat nguoc|reverse|cutting', r'reverse cut'), ('chich', r'kim chich|lancet', r'lancet')]
def sut_req(lot_name, spec):
    """yêu cầu kỹ thuật của 1 phần chỉ khâu đọc từ tên phần + dòng HSMT"""
    nm, sp = str(lot_name or ''), str(spec or '')
    both = nm + ' ' + sp; t = nk(both); tl = both.lower().replace(',', '.')
    mat = next((m for m, ws in MAT if any(w in nk(nm) for w in ws)), '') or next((m for m, ws in MAT if any(w in nk(sp) for w in ws)), '')
    sz = re.search(r'\b(\d{1,2})\s?[-/]\s?0\b', nm) or re.search(r'\b(\d{1,2})\s?[-/]\s?0\b', sp)
    R = {'mat': mat, 'size': (sz.group(1) + '-0') if sz else ''}
    R['needle'] = next((k for k, rx, _ in NEEDLE if re.search(rx, t)), '')
    R['straight'] = bool(re.search(r'kim thang|straight', t))
    R['curve'] = sorted({CURVE[f] for f in re.findall(r'\b(1/4|5/16|3/8|7/16|1/2|5/8)\b', tl)})
    R['double'] = True if re.search(r'\b2 (dau )?kim|hai (dau )?kim|double', t) else False if re.search(r'\b1 (dau )?kim|mot (dau )?kim|single', t) else None
    mm = [(_f(a), _f(b)) for a, b in re.findall(r'(\d+(?:[.,]\d+)?)\s*(?:-|đến|den|~|–)\s*(\d+(?:[.,]\d+)?)\s*mm', tl)]
    one = [_f(a) for a in re.findall(r'(\d+(?:[.,]\d+)?)\s*mm', tl)]
    R['nlen'] = [r for r in mm if r[0] and r[1] and 2.5 <= r[0] <= 40] + [(v, v) for v in one if v and 2.5 <= v <= 40 and not any(a <= v <= b for a, b in mm if a and b)]
    R['ndia'] = [v for v in one if v and 0.03 <= v < 1]
    cm = re.findall(r'(≥|>=|tối thiểu|toi thieu|ít nhất|it nhat|trên|tren)?\s*(\d+(?:[.,]\d+)?)\s*cm', tl)
    R['tlen'] = [(_f(v), bool(g)) for g, v in cm if _f(v) and 5 <= _f(v) <= 150]
    return R
def sut_fit(r, R):
    """dòng catalogue r có đáp ứng R không ⇒ (đạt?, lý do không đạt)"""
    if R['mat'] and nk(r['Suture (EN)']).find({'pga': 'pga', 'silk': 'silk'}.get(R['mat'], R['mat'])) < 0: return False, 'chất liệu'
    if R['size'] and r['Cỡ chỉ (USP)'].split(' ')[0] != R['size']: return False, 'cỡ chỉ'
    ne = nk(r['Needle (EN)'])
    if R['needle']:
        rx = dict((k, x) for k, _, x in NEEDLE)[R['needle']]
        if not re.search(rx, ne) or (R['needle'] == 'tron' and 'cut' in ne): return False, 'kiểu kim'
    cv = nk(r['Độ cong'])
    if R['straight'] and 'kim thang' not in cv: return False, 'kim thẳng'
    if R['curve']:
        degs = [int(x) for x in re.findall(r'(\d{2,3})°', r['Độ cong'])]
        if not any(d in degs for d in R['curve']): return False, 'độ cong'
    if R['double'] is True and r['Một đầu kim (Single-armed)'] == 'Có': return False, 'số kim'
    if R['double'] is False and r['Một đầu kim (Single-armed)'] != 'Có': return False, 'số kim'
    nl = _f(re.sub(r'[^\d.]', '', r['Chiều dài kim']))
    if R['nlen'] and nl and not any(a - 0.5 <= nl <= b + 0.5 for a, b in R['nlen']): return False, 'chiều dài kim'
    dia = [_f(x) for x in re.findall(r'(\d+\.\d+)', r['Đường kính kim'])]
    if R['ndia'] and dia and not any(abs(d - x) <= 0.03 for d in dia for x in R['ndia']): return False, 'đường kính kim'
    tl = _f(re.sub(r'[^\d.]', '', r['Chiều dài chỉ']))
    if R['tlen'] and tl and not any((tl >= v) if ge else abs(tl - v) <= max(2, v * 0.1) for v, ge in R['tlen']): return False, 'chiều dài chỉ'
    return True, ''
def sut_basis(R):
    b = []
    if R['mat']: b.append(R['mat'])
    if R['size']: b.append(R['size'])
    if R['needle']: b.append('kim ' + R['needle'])
    if R['straight']: b.append('kim thẳng')
    if R['curve']: b.append('cong ' + '/'.join(k for k, v in CURVE.items() if v in R['curve']))
    if R['double'] is not None: b.append('2 kim' if R['double'] else '1 kim')
    if R['nlen']: b.append('kim ' + ', '.join(('%g' % a if a == b2 else '%g–%g' % (a, b2)) for a, b2 in R['nlen'][:2]) + ' mm')
    if R['ndia']: b.append('Ø kim ' + ', '.join('%g' % x for x in R['ndia'][:2]) + ' mm')
    if R['tlen']: b.append('chỉ ' + ', '.join(('≥ ' if g else '') + '%g' % v for v, g in R['tlen'][:2]) + ' cm')
    return b

KNIFE = []
for _c, _p in PRICE.items():
    if _p['kind'] != 'dao': continue
    n = nk(_p['name']); nr = _p['name'].replace(',', '.')
    fam = ('mvr' if re.match(r'^M(VR|PK)', _c) else 'liem' if 'luoi liem' in n else 'cung' if 'cung mac' in n else 'thang' if _c.startswith('MST') else
           'rachR' if _c.startswith('MRS') else 'rachT' if _c.startswith('MSS') else 'rach' if _c.startswith('MSL') else '')
    m = re.search(r'(\d+(?:\.\d+)?)\s*mm', nr); a = re.search(r'(\d+(?:\.\d+)?)°', nr); g = re.search(r'(\d{2})G', nr)
    KNIFE.append({'code': _p['code'], 'fam': fam, 'mm': float(m.group(1)) if m else None, 'deg': float(a.group(1)) if a else None, 'g': int(g.group(1)) if g else None,
                  'safe': bool(re.search(r'an toan|nap chan', n) or re.search(r'SK$', _c)), 'short': 'dau ngan' in n or _c.endswith('SH'), 'curve': 'cong' in n and _c.endswith('AB'), 'mark': 'danh dau' in n})
def knife_req(lot_name, spec):
    both = str(lot_name or '') + ' ' + str(spec or ''); t = nk(both); tl = both.lower().replace(',', '.')
    fam = ('mvr' if re.search(r'\bmvr\b|\b(19|20|21|23|24|25|27) ?g\b', t) else 'liem' if re.search(r'luoi liem|crescent', t) else 'cung' if re.search(r'cung mac', t) and not re.search(r'giac mac', t) else
           'thang' if re.search(r'(15|22[.,]?5|30|45) ?(do|°)|stab|luoi thang|chich', t) and not re.search(r'\brach\b.*\d[.,]\d+ ?mm', t) else 'rach' if re.search(r'\brach\b|slit|keratome|giac mac|phaco', t) else '')
    if fam == 'rach' and re.search(r'luoi thang', t): fam = 'rachT'
    R = {'fam': fam, 'mm': sorted({_f(x) for x in re.findall(r'(\d[.]\d{1,2})\s*mm', tl) if 0.7 <= _f(x) <= 6}),
         'deg': sorted({_f(x) for x in re.findall(r'(\d{1,2}(?:\.\d)?)\s*(?:°|độ|do\b)', tl) if _f(x) in (0, 15, 22.5, 22, 30, 45)}),
         'g': sorted({int(x) for x in re.findall(r'\b(19|20|21|23|24|25|27)\s?g\b', t)}),
         'safe': bool(re.search(r'an toan|nap (chan|bao ve)', t)), 'curve': bool(re.search(r'cong\b', t) and fam == 'rach'), 'short': bool(re.search(r'dau ngan', t))}
    R['deg'] = [22.5 if d == 22 else d for d in R['deg']]
    return R
def knife_fit(k, R):
    if not R['fam']: return False, 'loại dao'
    fam = k['fam'] if k['fam'] not in ('rachR',) else 'rach'
    if fam != R['fam']: return False, 'loại dao'
    if R['fam'] == 'mvr':
        if not R['g'] and not R['mm']: return False, 'thiếu cỡ G'
        if R['g'] and k['g'] not in R['g']: return False, 'cỡ G'
    elif R['fam'] == 'thang':
        if not R['deg']: return False, 'thiếu góc'
        if k['deg'] not in R['deg']: return False, 'góc lưỡi'
    else:
        if not R['mm']: return False, 'thiếu cỡ mm'
        if k['mm'] is None or not any(abs(k['mm'] - x) <= 0.051 for x in R['mm']): return False, 'cỡ mm'
    if R['safe'] != k['safe']: return False, 'nắp an toàn'
    if R['curve'] != k['curve']: return False, 'lưỡi cong'
    if R['short'] != k['short']: return False, 'đầu ngắn'
    return True, ''
def knife_basis(R):
    lab = {'mvr': 'MVR', 'liem': 'lưỡi liềm', 'cung': 'củng mạc', 'thang': 'lưỡi thẳng', 'rach': 'dao rạch', 'rachT': 'dao rạch lưỡi thẳng'}.get(R['fam'], '')
    return [x for x in [lab, ', '.join('%gG' % g for g in R['g']), ', '.join('%g mm' % m for m in R['mm']), ', '.join('%g°' % d for d in R['deg']),
                        'nắp an toàn' if R['safe'] else '', 'lưỡi cong' if R['curve'] else '', 'đầu ngắn' if R['short'] else ''] if x]

def mani_match(ltype, lot_name, spec):
    """⇒ {'codes': mã đáp ứng, 'basis': thông số HSMT đã đối chiếu, 'why': lý do không có mã, 'check': hàm kiểm 1 mã}"""
    if not spec: return {'codes': [], 'basis': [], 'why': 'Chưa đọc được yêu cầu kỹ thuật của phần này trong HSMT', 'check': lambda c: None}
    if ltype == 'chi':
        R = sut_req(lot_name, spec)
        if not R['mat'] or not R['size']:
            return {'codes': [], 'basis': sut_basis(R), 'why': 'HSMT không nêu đủ chất liệu và cỡ chỉ', 'check': lambda c: None}
        ok = [r['Mã đặt hàng'] for r in SUT if sut_fit(r, R)[0]]
        def chk(c):
            r = next((x for x in SUT if x['Mã đặt hàng'].upper() == c.upper()), None)
            return None if not r else sut_fit(r, R)[1]
        return {'codes': ok, 'basis': sut_basis(R), 'why': '' if ok else 'Không có mã MANI khớp đủ thông số HSMT', 'check': chk}
    if ltype == 'dao':
        R = knife_req(lot_name, spec)
        ok = [k['code'] for k in KNIFE if knife_fit(k, R)[0]]
        def chk(c):
            k = next((x for x in KNIFE if x['code'].upper() == c.upper()), None)
            return None if not k else knife_fit(k, R)[1]
        why = '' if ok else ('HSMT không nêu rõ loại dao' if not R['fam'] else 'Không có mã MANI khớp đủ thông số HSMT')
        return {'codes': ok, 'basis': knife_basis(R), 'why': why, 'check': chk}
    if ltype == 'ghim':
        return {'codes': [c for c in ('AZ35WS', 'DS35WS') if c in PRICE], 'basis': ['ghim da'], 'why': '', 'check': lambda c: ''}
    return {'codes': [], 'basis': [], 'why': 'Chưa có dữ liệu thông số để đối chiếu', 'check': lambda c: None}

# ───────────── NPP: gói Pending
def month_back(n):
    d = datetime.date.today(); y, m = d.year, d.month - n
    while m <= 0: m += 12; y -= 1
    return y * 100 + m
NPPRE = {'Hùng Vĩ': r'hung vi', 'iCare': r'\bi ?-? ?care\b'}
# 30/11/2026: mọi NPP / đại lý của MMH (giống WTR.NPP ở MMH_WatchRoute.gs) — gói Sales tự theo dõi: ai trong số này dự?
NPP_ALL = [('Hùng Vĩ', r'hung vi'), ('iCare', r'\bi ?-? ?care\b'), ('Meci', r'\bmeci\b'), ('S.P.I', r'\bs ?\.? ?p ?\.? ?i\b'), ('Nam Dũng', r'nam dung'), ('Việt Thái', r'viet thai')]
NPP_ANY = '|'.join('(?:%s)' % r for _, r in NPP_ALL)
def npp_of(name):
    t = nk(name)
    return next((n for n, r in NPP_ALL if re.search(r, t)), '')
def load_npp():
    frm = os.environ.get('NPP_FROM') or str(month_back(8))
    out = {}
    for key, npp in (('tender-hungvi', 'Hùng Vĩ'), ('tender-icare', 'iCare')):
        j = get_json(B[key]['url'] + '?action=winMap&from=' + frm)
        rows = j.get('rows') or []
        log(f'{npp}: {len(rows)} dòng thầu từ {frm}')
        for r in rows:
            no = bare(r.get('tbmt'))
            if not re.match(r'^IB\d{8,12}$', no): continue
            res = str(r.get('result') or '').lower()
            P = out.setdefault(no, {'no': no, 'npp': npp, 'hospital': r.get('hospital') or '', 'city': r.get('city') or '', 'tender': r.get('tender') or '', 'items': [], 'pending': False, 'dur': r.get('dur')})
            if not res or res.startswith('pend'): P['pending'] = True
            P['items'].append({'code': str(r.get('pcode') or '').strip(), 'qty': num(r.get('qty')), 'price': num(r.get('price')), 'unit': r.get('unit') or ''})
    return {k: v for k, v in out.items() if v['pending']}

# ───────────── hồ sơ đã tải
def load_hits(want):
    H, off = {}, 0
    while True:
        r = post({'action': 'botTT57', 'op': 'hits', 'off': off, 'n': 3000})
        if not r.get('ok'): log('Lỗi đọc danh sách gói:', r.get('error')); break
        for h in r['hits']:
            b = bare(h['no'])
            if b in want: H.setdefault(b, []).append(h)
        if not r.get('next'): break
        off = r['next']
    return H

def pick(files, *pats, ext=None):
    for p in pats:
        for f in files:
            s = (f.get('kind', '') + ' ' + f.get('name', ''))
            if re.search(p, s, re.I) and (not ext or re.search(ext, f.get('name', ''), re.I)): return f
    return None

def blob(f, d):
    if not f: return None
    r = post({'action': 'botTT57', 'op': 'blob', 'id': f['id'], 'maxMb': 25})
    if not r.get('ok') or not r.get('b64'): log('  không tải được', f.get('name'), r.get('error') or r.get('skip')); return None
    name = re.sub(r'[\\/:*?"<>|]', ' ', r.get('name') or f['name'])
    p = os.path.join(d, name); open(p, 'wb').write(base64.b64decode(r['b64']))
    if re.search(r'\.(rar|7z|zip)$', p, re.I): return unpack_spec(p, d)
    if re.search(r'\.(docx?|rtf|odt|xlsx?)$', p, re.I) or 'google-apps.document' in (r.get('mime') or ''):
        if not p.lower().endswith('.pdf') and 'google-apps.document' not in (r.get('mime') or ''):
            subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', d, p], capture_output=True, timeout=240)
            q = os.path.splitext(p)[0] + '.pdf'
            return q if os.path.exists(q) else None
        if 'google-apps.document' in (r.get('mime') or ''): q = os.path.splitext(p)[0] + '.pdf'; os.rename(p, q); return q
    return p

def to_pdf(p, d):
    if p.lower().endswith('.pdf'): return p
    subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', d, p], capture_output=True, timeout=240)
    q = os.path.join(d, os.path.splitext(os.path.basename(p))[0] + '.pdf')
    return q if os.path.exists(q) else None

def unpack_spec(p, d, depth=0):
    """v1.5: HSMT Chương V thường là .rar / .7z / .zip ⇒ giải nén, lấy file yêu cầu kỹ thuật / phụ lục thông số (bỏ Mục 3 tiêu chuẩn đánh giá), ghép 1 PDF"""
    out = os.path.join(d, '_x%d_' % depth + re.sub(r'\W+', '_', os.path.basename(p))[:40]); os.makedirs(out, exist_ok=True)
    for cmd in (['7zz', 'x', '-y', '-o' + out, p], ['7z', 'x', '-y', '-o' + out, p], ['unar', '-f', '-q', '-o', out, p]):
        try:
            if subprocess.run(cmd, capture_output=True, timeout=300).returncode == 0 and any(os.scandir(out)): break
        except Exception: continue
    if not any(os.scandir(out)) and p.lower().endswith('.zip'):
        try:
            import zipfile; zipfile.ZipFile(p).extractall(out)
        except Exception as e: log('  giải nén zip:', e)
    docs = []
    for root, _, fs in os.walk(out):
        for f in fs:
            fp = os.path.join(root, f)
            if re.search(r'\.(rar|7z|zip)$', f, re.I) and depth < 1:
                q = unpack_spec(fp, d, depth + 1)
                if q: docs.append((2, q))
            elif re.search(r'\.(pdf|docx?|xlsx?|rtf|odt)$', f, re.I):
                t = nk(f)
                if re.search(r'muc 3|tieu chuan danh gia|chuong iii|\bhsdt\b|mau so|bieu mau', t): continue
                docs.append((1 if re.search(r'chuong ?v|chuong 5|yeu cau|ky thuat|thong so|phu luc|danh muc|cau hinh', t) else 0, fp))
    if not docs: log('  giải nén HSMT: không có file đọc được trong', os.path.basename(p)); return None
    top = max(x[0] for x in docs)
    pdfs = [q for q in (to_pdf(fp, os.path.dirname(fp)) for k, fp in sorted(docs, key=lambda x: x[1]) if k == top) if q][:8]
    if not pdfs: return None
    if len(pdfs) == 1: return pdfs[0]
    m = os.path.splitext(p)[0] + ' - HSMT ghep.pdf'
    subprocess.run(['pdfunite'] + pdfs + [m], capture_output=True, timeout=120)
    log('  giải nén HSMT:', os.path.basename(p), '⇒', len(pdfs), 'file')
    return m if os.path.exists(m) else pdfs[0]

def pdftext(p):
    try: return subprocess.run(['pdftotext', '-layout', p, '-'], capture_output=True, text=True, timeout=120).stdout
    except Exception: return ''

# ───────────── bảng nhà thầu tham dự (Google Sheet) ⇒ lô
def read_bidders(f):
    if not f: return []
    r = post({'action': 'botNpp', 'op': 'sheet', 'id': f['id']})
    if not r.get('ok'): log('  không đọc được bảng nhà thầu:', r.get('error')); return []
    V = r['sheets'][0]['values']
    hr = next((i for i, row in enumerate(V[:15]) if any('Tên nhà thầu' in c for c in row) and any('Giá dự thầu' in c for c in row)), -1)
    if hr < 0: return []
    h = V[hr]
    if os.environ.get('NPP_TARGET') == 'dry': log('  [diag] cột bảng nhà thầu:', ' | '.join(h)); log('  [diag] dòng đầu:', ' | '.join(V[hr+1][:20]) if len(V) > hr + 1 else '')
    def col(*ks, no=None):
        for i, c in enumerate(h):
            if any(k in c for k in ks) and not (no and no in c): return i
        return -1
    cC, cN, cB, cBid, cAfter = col('Mã phần'), col('Tên phần'), col('Tên nhà thầu'), col('Giá dự thầu', no='sau'), col('sau giảm')
    cSec, cId = col('Bảo đảm dự thầu'), col('Mã định danh')
    lots, cur = [], None
    for row in V[hr + 1:]:
        g = lambda j: row[j].strip() if 0 <= j < len(row) else ''
        if g(cC):
            cur = {'code': g(cC), 'name': g(cN), 'bids': []}; lots.append(cur)
        if cur is not None and g(cB):
            p = num(g(cAfter)) or num(g(cBid))
            cur['bids'].append({'name': g(cB), 'id': g(cId) or nk(g(cB)), 'price': p, 'sec': num(g(cSec))})
    for l in lots: l['bids'].sort(key=lambda x: x['price'] or 9e18)
    lot_secs(lots)
    return lots

def lot_secs(lots):
    """bảo đảm dự thầu TỪNG PHẦN. Cột "Bảo đảm dự thầu cho các phần NT tham dự" = TỔNG bảo đảm của nhà thầu cho mọi phần họ dự
    (02/12/2026: Tây Bắc — lấy thẳng số này ⇒ giá kế hoạch sai gấp trăm lần). Nhà thầu dự đúng 1 phần ⇒ biết bảo đảm phần đó;
    nhà thầu dự nhiều phần mà chỉ còn 1 phần chưa biết ⇒ tổng − các phần đã biết; lặp tới khi không suy thêm được. Không suy được ⇒ để trống."""
    from collections import Counter, defaultdict
    by = defaultdict(list)          # nhà thầu ⇒ [(lô, tổng bảo đảm)]
    for l in lots:
        for b in l['bids']:
            if b.get('sec'): by[b['id']].append((l['code'], b['sec']))
    known = {}
    for _ in range(6):
        cand = defaultdict(list)
        for who, L in by.items():
            tot = Counter(round(x) for _, x in L).most_common(1)[0][0]
            codes = sorted({c for c, _ in L})
            left = [c for c in codes if c not in known]
            if len(left) == 1:
                v = tot - sum(known[c] for c in codes if c in known)
                if v > 0: cand[left[0]].append(round(v))
        if not cand: break
        for c, vs in cand.items():
            cc = Counter(vs); top = max(cc.values()); known[c] = min(v for v, k in cc.items() if k == top)   # nộp thừa có thể có, thiếu thì bị loại ⇒ lấy mức nhỏ
    for l in lots:
        if l['code'] in known: l['sec'] = known[l['code']]

# ───────────── ảnh bằng chứng (cắt PDF, khung đỏ)
WRE = re.compile(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)</word>')
def words(pdf):
    t = subprocess.run(['pdftotext', '-bbox', pdf, '-'], capture_output=True, text=True, timeout=180).stdout
    return [[(float(a), float(b), float(c), float(d), html.unescape(w)) for a, b, c, d, w in WRE.findall(pg)] for pg in t.split('<page ')[1:]]
def render(pdf, p, out, dpi=150):
    if not os.path.exists(out + '.png'):
        subprocess.run(['pdftoppm', '-f', str(p), '-l', str(p), '-r', str(dpi), '-png', '-singlefile', pdf, out], check=True)
    from PIL import Image
    return Image.open(out + '.png').convert('RGB')

def minutes_index(pdf):
    P = words(pdf); lots, vns = [], []
    for pi, ws in enumerate(P, 1):
        ws = sorted(ws, key=lambda w: (round(w[1]), w[0]))
        col = [w for w in ws if w[0] < 80]; i = 0
        while i < len(col):
            if re.match(r'^PP\d\d$', col[i][4]) and i + 2 < len(col): lots.append({'code': col[i][4] + col[i+1][4] + col[i+2][4], 'p': pi, 'y': col[i][1] - 4}); i += 3
            else: i += 1
        for w in ws:
            if re.match(r'^vn\w{2,}$', w[4]) and 120 < w[0] < 200: vns.append((pi, w[1] - 3))
    return P, lots, sorted(set(vns))

def segs(P, a, b):
    out = []; (p0, y0), (p1, y1) = a, b
    for p in range(p0, p1 + 1):
        ft = [w[1] for w in P[p-1] if w[4] == 'Tài' and w[1] > 700]
        top = y0 if p == p0 else 36; bot = y1 if p == p1 else (min(ft) - 6 if ft else 800)
        if p == p1 and ft: bot = min(bot, min(ft) - 6)
        if bot - top > 6: out.append((p, top, bot))
    return out

def crop_lot(pdf, idx, code, out, mark):
    from PIL import Image, ImageDraw
    P, lots, vns = idx; K = 150 / 72
    L = [l for l in lots if l['code'] == code]
    if not L: return None
    l = L[0]; j = lots.index(l)
    end = (lots[j+1]['p'], lots[j+1]['y']) if j + 1 < len(lots) else (len(P), 800)
    S = segs(P, (l['p'], l['y']), end)
    rows = [v for v in vns if (l['p'], l['y']) <= v < end]; hits = []
    for k, v in enumerate(rows):
        nx = rows[k+1] if k + 1 < len(rows) else end
        txt = ' '.join(w[4] for p, y0, y1 in segs(P, v, nx) for w in P[p-1] if y0 <= w[1] < y1 and 180 < w[0] < 330)
        if re.search(mark, nk(txt)): hits.append((v, nx))
    ims = []
    for p, y0, y1 in S:
        im = render(pdf, p, os.path.join(os.path.dirname(out), f'_bb{p}'))
        c = im.crop((int(30*K), int(y0*K), int(580*K), int(y1*K))).copy(); d = ImageDraw.Draw(c)
        for a, b in hits:
            for pp, ya, yb in segs(P, a, b):
                if pp == p:
                    ya, yb = max(ya, y0), min(yb, y1)
                    if yb > ya: d.rectangle([int(118*K), int((ya-y0)*K), int(547*K), int((yb-y0)*K)], outline=(214, 40, 40), width=4)
        ims.append(c)
    if not ims: return None
    Hh = sum(i.height for i in ims) + 8 * (len(ims) - 1); img = Image.new('RGB', (ims[0].width, Hh), 'white'); y = 0
    for i in ims: img.paste(i, (0, y)); y += i.height + 8
    img.save(out, quality=84); return out

def crop_band(pdf, P, p, y0, y1, out, box=True):
    from PIL import ImageDraw
    K = 150 / 72
    im = render(pdf, p, os.path.join(os.path.dirname(out), '_h%d_%s' % (p, os.path.basename(pdf)[:8])))
    x0 = max(0, min(w[0] for w in P[p-1]) - 8) if P[p-1] else 30
    x1 = min(im.width / K, max(w[2] for w in P[p-1]) + 8) if P[p-1] else 565
    c = im.crop((int(x0*K), int(max(0, y0-2)*K), int(x1*K), int(min(im.height/K, y1+2)*K))).copy()
    if box: ImageDraw.Draw(c).rectangle([2, 2, c.width-3, c.height-3], outline=(214, 40, 40), width=4)
    if c.width > 1300: c = c.resize((1300, int(c.height * 1300 / c.width)))
    c.save(out, quality=84); return out

def hlines(pdf, p, d):
    """đường kẻ ngang của bảng trên trang p (đơn vị pt)"""
    import numpy as np
    im = render(pdf, p, os.path.join(d, '_hl%d_%s' % (p, os.path.basename(pdf)[:6])))
    a = np.asarray(im.convert('L')) < 140; K = 150 / 72
    fr = a.mean(axis=1); ys = []
    for y, v in enumerate(fr):
        if v > 0.35 and (not ys or y - ys[-1] > 3): ys.append(y)
    return [y / K for y in ys]

_HL = {}
def spec_find(P, lot_name, pdf=None, d=None):
    """dòng yêu cầu kỹ thuật của 1 lô trong HSMT ⇒ (trang, y0, y1, chữ). Có PDF ⇒ chia trang theo đường kẻ ngang của bảng, chấm điểm từng dòng bảng."""
    raw = str(lot_name); size = re.findall(r'\b(\d{1,2})\s?[-/]\s?0\b', raw)
    toks = [t for t in nk(re.sub(r'\b\d{1,2}\s?[-/]\s?0\b', ' ', raw)).split() if len(t) > 1 and t not in ('so', 'cac', 'loai', 'va', 'cho', 'hoac')]
    if not toks: return None
    mats = [m for m, ws in MAT if any(w in nk(raw) for w in ws)]
    def score(txt):
        T = set(nk(txt).split()); sc = sum(1 for t in toks if t in T) / len(toks)
        sz = re.findall(r'\b(\d{1,2})\s?[-/]\s?0\b', txt)
        if size: sc += 0.5 if size[0] in sz else -0.5 if sz else 0
        if mats:
            tm = [m for m, ws in MAT if any(w in nk(txt) for w in ws)]
            if tm and mats[0] not in tm: sc -= 0.6
        return sc
    best = None
    for pi, ws in enumerate(P, 1):
        if not ws: continue
        pageT = set(nk(' '.join(w[4] for w in ws)).split())
        if sum(1 for t in toks if t in pageT) / len(toks) < 0.75: continue
        bands = []
        if pdf:
            try:
                key = (pdf, pi)
                if key not in _HL: _HL[key] = hlines(pdf, pi, d)
                L = _HL[key]; bands = [(a, b) for a, b in zip(L, L[1:]) if 12 < b - a < 420]
            except Exception as e: log('  hlines:', e)
        if not bands:   # không có đường kẻ ⇒ khung 10 dòng chữ
            lines = sorted(set(round(w[1] / 3) * 3 for w in ws))
            bands = [(y - 2, y + 90) for y in lines]
        for bi, (a, b) in enumerate(bands):
            txt = ' '.join(w[4] for w in sorted([w for w in ws if a - 1 <= w[1] < b], key=lambda w: (round(w[1]), w[0])))
            if bi == len(bands) - 1 and pi < len(P) and P[pi]:   # dòng bảng bị ngắt sang trang sau ⇒ ghép phần đầu trang kế
                try:
                    k2 = (pdf, pi + 1)
                    if pdf and k2 not in _HL: _HL[k2] = hlines(pdf, pi + 1, d)
                    L2 = _HL.get(k2) or []
                    cut = next((y for y in L2 if y > 50), 120)
                    txt += ' ' + ' '.join(w[4] for w in sorted([w for w in P[pi] if w[1] < cut], key=lambda w: (round(w[1]), w[0])))
                except Exception: pass
            sc = score(txt) - (b - a) / 4000
            if sc >= 0.75 and (not best or sc > best[0] + 1e-9): best = (sc, pi, a, b, txt)
    if not best: return None
    return best[1], best[2], best[3], best[4]

ORIGIN = [(r'\bg7\b', 'G7'), (r'\beu\b|chau au|lien minh chau au', 'EU / châu Âu'), (r'\bfda\b|hoa ky|\bmy\b', 'FDA / Mỹ'), (r'nhat ban|japan', 'Nhật Bản'),
          (r'\bce\b', 'CE'), (r'iso ?13485', 'ISO 13485'), (r'nhom 1\b|nhom 2\b', 'phân nhóm tiêu chí kỹ thuật')]
def spec_level(txt):
    t = nk(txt)
    dims = len(re.findall(r'\d+(?:[.,]\d+)?\s?(mm|cm|do|g\b|micron|um|vong)', t)); crit = len(re.split(r';|\n| - ', txt))
    if dims >= 3 or crit >= 8: return 'Chi tiết (nhiều thông số đo cụ thể)'
    if dims >= 1 or crit >= 4: return 'Trung bình (có vài thông số cụ thể)'
    return 'Chung (mô tả tổng quát)'
def origin_of(txt):
    t = nk(txt); return [lab for rx, lab in ORIGIN if re.search(rx, t)]

def field(text, label, labels):
    t = re.sub(r'[ \t]+', ' ', text)
    m = re.search(re.escape(label) + r'\s*:?\s*(.+)', t)
    if not m: return ''
    v = m.group(1)
    cut = len(v)
    for l in labels:
        if l == label: continue
        k = v.find(l)
        if 0 <= k < cut: cut = k
    return re.sub(r'\s+', ' ', v[:cut]).strip(' ,;:')[:160]
TBL = ['Mã TBMT', 'Ngày đăng tải', 'Phiên bản thay đổi', 'Mã KHLCNT', 'Phân loại KHLCNT', 'Tên dự toán mua sắm', 'Tên gói thầu', 'Mã gói thầu', 'Chủ đầu tư', 'Nguồn vốn', 'Lĩnh vực',
       'Hình thức lựa chọn nhà thầu', 'Loại hợp đồng', 'Trong nước/ Quốc tế', 'Phương thức lựa chọn nhà thầu', 'Thời gian thực hiện gói thầu', 'Gói thầu có nhiều phần/lô', 'Số lượng phần (lô)',
       'Cách thức dự thầu', 'Hình thức dự thầu', 'Địa điểm phát hành', 'Chi phí nộp', 'Địa điểm nhận', 'Địa điểm thực hiện gói thầu', 'Thông tin dự thầu', 'Thời điểm đóng thầu', 'Thời điểm mở thầu',
       'Địa điểm mở thầu', 'Hiệu lực hồ sơ dự thầu', 'Số tiền đảm bảo dự thầu', 'Hình thức đảm bảo dự thầu', 'Thông tin quyết định', 'Số quyết định phê duyệt', 'Ngày phê duyệt', 'Cơ quan ban hành',
       'Quyết định phê duyệt', 'Tài liệu được in', 'Giá gói thầu', 'Số lượng nhà thầu', 'Thời điểm hoàn thành mở thầu', 'Thông tin gói thầu', 'Thông tin nhà thầu', 'Tên kế hoạch LCNT', 'Tên chủ đầu tư']

def months(s, default=12):
    t = nk(s); m = re.search(r'(\d+)\s*thang', t)
    if m: return int(m.group(1))
    m = re.search(r'(\d+)\s*ngay', t)
    if m: return max(1, round(int(m.group(1)) / 30))
    return default
def fy_split(value, start, dur):
    """giá trị phân bổ đều theo tháng của hợp đồng ⇒ (FY hiện tại, số tháng, FY kế, phần FY kế)"""
    m, y = start.month, start.year
    fy = (y if m >= 9 else y - 1) - 1958
    rem = (8 - m) % 12 + 1
    cur = value * min(dur, rem) / dur
    nxt = value * min(max(dur - rem, 0), 12) / dur
    return fy, rem, cur, fy + 1, nxt
def fy_of(d): return (d.year if d.month >= 9 else d.year - 1) - 1958
def add_month(d, n=1):
    m = d.month - 1 + n; return datetime.date(d.year + m // 12, m % 12 + 1, 1)
def dparse(s):
    m = re.search(r'(\d{2})/(\d{2})/(\d{4})', str(s or ''))
    if m: return datetime.date(int(m.group(3)), int(m.group(2)), int(m.group(1)))
    m = re.search(r'(\d{4})-(\d{2})-(\d{2})', str(s or ''))
    return datetime.date(int(m.group(1)), int(m.group(2)), int(m.group(3))) if m else None

# ───────────── trình bày
CSS = """body{font-family:Aptos,Calibri,Arial,sans-serif;font-size:14px;color:#1F2A33;line-height:1.5}
h3{font-size:14.5px;color:#2C4A5E;margin:18px 0 6px;text-transform:uppercase}
table.t{border-collapse:collapse;margin:4px 0 8px}table.t td,table.t th{border:1px solid #C9D6E2;padding:4px 7px;font-size:13px;vertical-align:top;text-align:left}
table.t th{background:#EEF3F8;color:#2C4A5E}td.r{text-align:right;white-space:nowrap}tr.me td{background:#FFF4D6}
.ok{color:#1E6B34;font-weight:bold}.no{color:#9A2B2B;font-weight:bold}.m{color:#6B7785;font-size:12.5px}
img.ev{max-width:100%;border:1px solid #C9D6E2;margin:4px 0 2px}a{color:#2F6FB0}
.sum{border:1px solid #BCD4E6;border-radius:6px;padding:8px 12px;margin:6px 0 14px;background:#F7FAFD}.sum p{margin:4px 0}.big{font-size:15px;color:#2C4A5E}ul{margin:4px 0;padding-left:20px}"""
def tbl(head, rows, me=None):
    def cell(c):
        if isinstance(c, (int, float)): return f'<td class="r">{vnd(c)}</td>'
        c = str(c)
        raw = c if (c.startswith('<') or re.search(r'<(br|span|b|a)\b', c)) else H(c)
        right = bool(re.match(r'^[\d.$,+%\- ]+(tr đ| đ)?$', c))
        return f'<td{" class=r" if right else ""}>{raw}</td>'
    h = ''.join(f'<th>{H(c)}</th>' for c in head)
    b = ''.join('<tr%s>%s</tr>' % (' class="me"' if me and me(r) else '', ''.join(cell(c) for c in r)) for r in rows)
    return f'<table class="t"><tr>{h}</tr>{b}</table>'

def est_fill(V):
    """phần MMH NPP dự mà chưa ước tính được (không có mã chào): hỏi máy chủ giá bán TB MMH → NPP theo nhóm SP (botNpp op=est)"""
    need = [v for v in V if not v['mmh'] and v.get('qty')]
    if not need: return
    rows = [[(v['lot']['name'] + ' ' + (v['lot'].get('spec') or ''))[:400], v['lot'].get('unit') or '', v['qty']] for v in need]
    r = post({'action': 'botNpp', 'op': 'est', 'rows': rows}, tries=2)
    for v, e in zip(need, (r.get('items') or []) if r.get('ok') else []):
        if e.get('usd'):
            v['mmh'] = e['usd'] * RATE; v['how'] = 'SL HSMT × giá bán TB MMH→NPP nhóm ' + (e.get('grpName') or e.get('l2') or '')
            fy, rem, cw, fy2, nw = fy_split(v['mmh'], v['start'], v['dur']) if v.get('start') else (0, 0, 0, 0, 0)
            v['cm'] = cw; v['nm'] = nw

def lead(R):
    """câu MỞ ĐẦU email (người dùng 30/11/2026): NPP / đại lý MMH có dự không, dự mấy phần, tổng giá, doanh số MMH TB / tháng + đến hết FY"""
    V = R['val']
    if not V:
        rl = [l for l in R['rel'] if l['bids']]
        tail = (f" {len(rl)} phần có sản phẩm liên quan MMH, {max(len(l['bids']) for l in rl)} nhà thầu dự ở phần đông nhất." if rl else '')
        return f"<p class=\"big\"><b>Gói thầu này các nhà phân phối và đại lý của MMH không tham dự.</b>{H(tail)}</p>"
    out = []
    dur = R['dur'] or 12
    for who in (R['whos'] or [R['pk']['npp']]):
        vv = [v for v in V if (v['lot'].get('who') or R['pk']['npp']) == who] or V
        bid = sum(v['bid'] for v in vv); mm = sum(v['mmh'] for v in vv); cm = sum(v['cm'] for v in vv)
        fyn = vv[0]['fy']
        t = f"Gói thầu này <b>{H(who)}</b> tham dự <b>{len(vv)} phần</b>, tổng giá dự thầu <b>{ty(bid)}</b> ({usd(bid)})"
        if mm: t += f"; doanh số MMH ước tính trung bình <b>{usd(mm / dur)}/tháng</b> (tính đến hết FY{fyn} phát sinh <b>{usd(cm)}</b>)"
        else: t += '; chưa đủ dữ liệu để ước tính doanh số MMH (cần số lượng và nhóm sản phẩm trong HSMT)'
        out.append(t + '.')
    return '<p class="big">' + '<br>'.join(out) + '</p>'

def build_mo(pk, hits):
    d = os.path.join(WORK, pk['no']); os.makedirs(d, exist_ok=True)
    files = [f for h in hits for f in h.get('files', []) if f.get('id')]
    I = {}
    for h in hits: I.update({k: v for k, v in h.items() if v and k in ('url', 'prov', 'price', 'close', 'open', 'form', 'inv', 'name')})
    f_bb = pick(files, r'biên bản mở thầu', ext=r'\.pdf$'); f_nt = pick(files, r'nhà thầu tham dự')
    if not f_bb or not f_nt: return None, 'chưa có biên bản mở thầu'
    f_tb = pick(files, r'thông báo mời thầu', ext=r'\.pdf$')
    f_ky = pick(files, r'yêu cầu về kỹ thuật|chương v\b|chuong v|yeu cau ky thuat')
    f_dg = pick(files, r'tiêu chuẩn đánh giá|mục 3|muc 3')
    p_bb, p_tb = blob(f_bb, d), blob(f_tb, d)
    p_ky = blob(f_ky, d) if f_ky else None          # v1.6: chưa có HSMT ⇒ vẫn phân tích biên bản, chỉ hiện mã NPP chào
    if p_ky and not pdftext(p_ky).strip(): log('  HSMT không đọc được chữ (ảnh quét?)'); p_ky = None
    lots = read_bidders(f_nt)
    if not lots: return None, 'không đọc được bảng nhà thầu tham dự'
    T = (pdftext(p_tb) if p_tb else '') + '\n' + (pdftext(p_bb) if p_bb else '')
    if os.environ.get('NPP_TARGET') == 'dry':
        for c in [l['code'] for l in lots[:2]]:
            for src, tx in (('TBMT', pdftext(p_tb) if p_tb else ''), ('BB', pdftext(p_bb) if p_bb else '')):
                ln = tx.split('\n'); ks = [i for i, x in enumerate(ln) if c in x][:3]
                for k in ks: log(f'  [diag] {src} {c}:', ' ⏎ '.join(re.sub(r'\s+', ' ', x)[:200] for x in ln[max(0, k - 2):k + 4]))
        for src, tx in (('TBMT', pdftext(p_tb) if p_tb else ''), ('BB', pdftext(p_bb) if p_bb else '')):
            for x in [x for x in tx.split('\n') if re.search(r'(?i)giá|dự toán', x)][:25]: log(f'  [diag] {src} giá:', re.sub(r'\s+', ' ', x)[:200])
    F = {k: field(T, k, TBL) for k in ('Tên gói thầu', 'Chủ đầu tư', 'Tên chủ đầu tư', 'Nguồn vốn', 'Hình thức lựa chọn nhà thầu', 'Phương thức lựa chọn nhà thầu', 'Loại hợp đồng',
                                         'Thời gian thực hiện gói thầu', 'Gói thầu có nhiều phần/lô', 'Số lượng phần (lô)', 'Hình thức dự thầu', 'Thời điểm đóng thầu', 'Giá gói thầu',
                                         'Số tiền đảm bảo dự thầu', 'Hiệu lực hồ sơ dự thầu', 'Số lượng nhà thầu', 'Thời điểm hoàn thành mở thầu', 'Số quyết định phê duyệt')}
    name = F['Tên gói thầu'] or pk['tender'] or I.get('name', '')
    inv = F['Chủ đầu tư'] or F['Tên chủ đầu tư'] or pk['hospital']
    price = num(F['Giá gói thầu']) or num(I.get('price'))
    dur = months(F['Thời gian thực hiện gói thầu'] or str(pk.get('dur') or ''), 12)
    opened = dparse(F['Thời điểm hoàn thành mở thầu'] or F['Thời điểm đóng thầu'] or I.get('close')) or datetime.date.today()
    multi = re.search(r'\bco\b', nk(F['Gói thầu có nhiều phần/lô'])) or len(lots) > 1
    ktxt = pdftext(p_ky) if p_ky else ''
    byPart = multi or re.search(r'tung phan|tung lo|theo phan', nk(ktxt))
    fol = bool(pk.get('follow'))                     # 30/11/2026: gói Sales tự theo dõi ⇒ xét MỌI NPP / đại lý của MMH
    npre = NPP_ANY if fol else NPPRE[pk['npp']]
    # lô liên quan: NPP tham dự + lô thuộc nhóm sản phẩm MMH
    # 02/12/2026 (người dùng: NPP có thể dự dưới TÊN KHÁC — liên danh / ủy quyền cho công ty khác):
    # dòng file thầu NPP có SL × đơn giá = đúng giá dự thầu của 1 nhà thầu ở 1 phần ⇒ nhà thầu đó là tên NPP dự (alias)
    alias = {}
    if not fol and pk.get('items') and not any(re.search(npre, nk(b['name'])) for l in lots for b in l['bids']):
        from collections import Counter
        cnt, nm = Counter(), {}
        for it in pk['items']:
            tot = (it.get('qty') or 0) * (it.get('price') or 0)
            if not tot: continue
            for l in lots:
                for b in l['bids']:
                    if b.get('price') and not re.search(npre, nk(b['name'])) and abs(b['price'] - tot) <= max(1000, tot * 0.002):
                        k = b.get('id') or nk(b['name']); cnt[k] += 2 if lot_type(l['name']) else 1; nm[k] = b['name']
        for k, c in cnt.items():
            if c >= 2: alias[k] = nm[k]
        if alias: log('  NPP dự dưới tên khác (giá khớp file NPP):', ' · '.join(alias.values()))
    is_me = lambda b: bool(re.search(npre, nk(b['name']))) or (b.get('id') or nk(b['name'])) in alias
    # loại hàng trong file thầu NPP (dao / chỉ / ghim) ⇒ giữ mọi phần cùng loại, kể cả khi tên phần không ghi "mắt" (sở y tế mua chung…)
    kinds = set()
    for it in pk.get('items') or []:
        c = str(it.get('code') or '').upper().split(' ')[0]
        k = PRICE.get(c, {}).get('kind') or ('dao' if re.match(r'^M[A-Z]{2}\d', c) else 'chi' if re.match(r'^\d{3,4}[A-Z]?$', c) else '')
        if k: kinds.add(k)
    rel = []
    for l in lots:
        mine = [i for i, b in enumerate(l['bids']) if is_me(b)]
        lt = lot_type(l['name'])
        if mine or (lt and (eye_rel(lt, l['name'], inv) or (not fol and lt in kinds))):
            rel.append(dict(l, mine=mine[0] if mine else -1, lt=lt, who=(npp_of(l['bids'][mine[0]]['name']) if fol else pk['npp']) if mine else ''))
    # mã NPP chào: SL × đơn giá trong file NPP = giá dự thầu của lô
    used = set()
    kind_of = lambda c: 'dao' if (PRICE.get(c.upper(), {}).get('kind') == 'dao' or re.match(r'^M[A-Z]{2}\d', c.upper())) else 'ghim' if PRICE.get(c.upper(), {}).get('kind') == 'ghim' else 'chi' if re.match(r'^\d{3,4}[A-Z]?$', c.upper()) else ''
    is_mani = lambda c: bool(c) and (c.upper().split(' ')[0] in PRICE or bool(kind_of(c.split(' ')[0])))
    for l in rel:
        if l['mine'] < 0: continue
        bid = l['bids'][l['mine']]['price']
        for k, it in enumerate(pk['items']):
            if k in used or not it['qty']: continue
            if abs(it['qty'] * it['price'] - bid) <= max(1000, bid * 0.005): l['item'] = it; used.add(k); break
    # 01/12/2026 (người dùng: "Hùng Vĩ dự cả thủy tinh thể — không cần đưa vào báo cáo"): CHỈ giữ phần thuộc nhóm SP MMH
    # (tên phần khớp nhóm dao / chỉ / ghim / kìm / móc / nha khoa) hoặc mã NPP chào là mã MANI; phần hàng khác của NPP bỏ hẳn khỏi báo cáo + doanh số
    n0 = len(rel)
    rel = [l for l in rel if l['lt'] or (l.get('item') and is_mani(str(l['item'].get('code') or '')))]
    if len(rel) < n0: log(f'  bỏ {n0 - len(rel)} phần không phải hàng MANI (vd. thủy tinh thể)')
    for lt in ('chi', 'dao', 'ghim'):
        un = [l for l in rel if l['mine'] >= 0 and not l.get('item') and (l['lt'] or lot_type(l['name'])) == lt]
        left = [it for k, it in enumerate(pk['items']) if k not in used and kind_of(it['code']) == lt]
        if len(un) == 1 and left: un[0]['items'] = left
    # HSMT ⇒ thông số từng lô
    KP = words(p_ky) if p_ky else []
    allorig = origin_of(ktxt)
    ev = []   # (cid, file, chú thích)
    if p_bb:
        idx = minutes_index(p_bb)
        for l in [x for x in rel if x['mine'] >= 0][:12]:
            o = crop_lot(p_bb, idx, l['code'], os.path.join(d, 'bb_%s.jpg' % l['code']), '|'.join([npre] + [re.escape(nk(a)[:40]) for a in alias.values()]))
            if o: ev.append(('bb%s' % l['code'], o, 'Biên bản mở thầu · %s · %s' % (l['code'], l['name'][:90])))
    for l in rel:
        sp = spec_find(KP, l['name'], p_ky, d) if KP else None
        l['spec'] = sp[3][:600] if sp else ''
        l['level'] = spec_level(sp[3]) if sp else ('Chưa tìm thấy dòng của phần này trong HSMT' if KP else 'Chưa có HSMT')
        l['orig'] = origin_of(sp[3]) if sp else []
        MM = mani_match(l['lt'] or lot_type(l['name']), l['name'], sp[3] if sp else '')   # v1.5: chỉ mã khớp thông số đọc được trong HSMT
        if not KP: MM = {'codes': [], 'basis': [], 'why': 'NOKY', 'check': lambda c: None}   # v1.6: chưa có HSMT ⇒ không đối chiếu, không đoán
        l['codes'], l['basis'], l['why'] = MM['codes'], MM['basis'], MM['why']
        q = re.findall(r'\b(Sợi|Cái|Chiếc|Hộp|Vỉ|Bộ|Cây|Tép|Gói|Tuýp)\s+(\d[\d.,]*)\b', sp[3]) if sp else []
        l['unit'] = q[-1][0].lower() if q else ''; l['qty'] = l['qty_h'] = num(q[-1][1]) if q else 0
        its = [l['item']] if l.get('item') else l.get('items') or []
        l['npp_codes'] = [str(it.get('code') or '').upper().split(' ')[0] for it in its if it.get('code')]
        l['npp_chk'] = {c: MM['check'](c) for c in l['npp_codes']}
        if not l['qty'] and len(its) == 1: l['qty'] = its[0].get('qty') or 0
        if not l['unit']: l['unit'] = 'sợi' if (l['lt'] or lot_type(l['name'])) == 'chi' else 'cái'
        l['group'] = GROUP.get(l['lt'] or lot_type(l['name']), 'Khác')
        if sp and len([e for e in ev if e[0].startswith('ky')]) < 16:
            o = crop_band(p_ky, KP, sp[0], sp[1], sp[2], os.path.join(d, 'ky_%s.jpg' % l['code']))
            ev.append(('ky%s' % l['code'], o, 'HSMT · yêu cầu kỹ thuật · %s%s' % (l['name'][:90], '' if l['mine'] >= 0 else ' (NPP không dự)')))
    # biên bản: phần MMH đáp ứng được mà NPP không dự ⇒ khung đỏ = nhà thầu giá thấp nhất
    if p_bb:
        for l in [x for x in rel if x['mine'] < 0 and x['bids']][:10]:
            o = crop_lot(p_bb, idx, l['code'], os.path.join(d, 'bbx_%s.jpg' % l['code']), re.escape(nk(l['bids'][0]['name'])[:40]))
            if o: ev.append(('bx%s' % l['code'], o, 'Biên bản mở thầu · %s · %s (NPP không dự · khung đỏ = giá thấp nhất)' % (l['code'], l['name'][:90])))
    # giá kế hoạch từng phần
    f_dl = pick(files, r'bảng dữ liệu|e-bdl|chương ii\b|chỉ dẫn nhà thầu')
    p_dl = blob(f_dl, d) if f_dl and f_dl is not f_ky else None
    dtxt = pdftext(p_dl) if p_dl and p_dl.lower().endswith('.pdf') else ''
    rate, rsrc = sec_rate(ktxt + '\n' + dtxt, F, price, lots)
    for l in rel:
        l['plan'], l['plan_src'] = lot_plan(l, [ktxt, dtxt, T], rate)
    log(f"  giá kế hoạch: tỷ lệ bảo đảm {rate or '?'}% ({rsrc or 'không đọc được'}) · biết bảo đảm {sum(1 for l in rel if l.get('sec'))}/{len(rel)} phần · có giá {sum(1 for l in rel if l['plan'])}/{len(rel)} phần")
    # giá trị ước tính — giá theo BIÊN BẢN, số lượng theo HSMT (file NPP nhập tay có thể sai ⇒ chỉ dùng để biết mã NPP chào, lệch thì ghi chú)
    start = add_month(opened, 1)
    val, diff = [], []
    for l in rel:
        if l['mine'] < 0: continue
        bid = l['bids'][l['mine']]['price']
        its = [l['item']] if l.get('item') else l.get('items') or []
        cs = [(str(it.get('code') or '').upper().strip(), it.get('qty') or 0) for it in its]
        if not its and not fol: diff.append(f"Lô {l['code']}: NPP dự {vnd(bid)} đ, file NPP không có dòng khớp")
        elif its and not l.get('item'):
            fq = sum(q for _, q in cs); fv = sum((it.get('qty') or 0) * (it.get('price') or 0) for it in its)
            diff.append(f"Lô {l['code']}: file NPP {vnd(fv)} đ, biên bản {vnd(bid)} đ")
        hq = l.get('qty_h') or 0
        if hq and len(cs) == 1 and cs[0][1] and abs(cs[0][1] - hq) > 0.5:
            diff.append(f"Lô {l['code']}: SL file NPP {vnd(cs[0][1])}, HSMT {vnd(hq)} (tính theo HSMT)")
            cs = [(cs[0][0], hq)]
        if not cs and l.get('codes') and hq: cs = []          # chưa biết mã NPP chào ⇒ không ước tính doanh số MMH
        mmh = sum(unit_price(c) * q for c, q in cs if q)
        how = 'mã NPP chào × giá MANI→NPP' if mmh else ''
        code = ', '.join(c for c, _ in cs); qty = sum(q for _, q in cs) or hq
        fy, rem, cw, fy2, nw = fy_split(bid, start, dur)
        _, _, cm, _, nm = fy_split(mmh, start, dur) if mmh else (0, 0, 0, 0, 0)
        val.append({'lot': l, 'code': code or '—', 'qty': qty, 'bid': bid, 'mmh': mmh, 'how': how, 'start': start, 'dur': dur, 'fy': fy, 'rem': rem, 'cw': cw, 'cm': cm, 'fy2': fy2, 'nw': nw, 'nm': nm})
    est_fill(val)   # 30/11/2026: phần chưa có mã chào ⇒ SL HSMT × giá bán TB MMH → NPP theo nhóm SP (không đoán khi thiếu SL / nhóm)
    left = [it for k, it in enumerate(pk['items']) if k not in used and not any(it is x for l in rel for x in (l.get('items') or []))]
    for it in left:
        if it.get('qty') and is_mani(str(it.get('code') or '')): diff.append(f"File NPP có {it.get('code') or '(không mã)'} × {vnd(it['qty'])}, không khớp lô nào trong biên bản")
    whos = sorted({l['who'] for l in rel if l['mine'] >= 0 and l.get('who')})
    nppl = pk['npp'] or ', '.join(whos) or 'NPP của MMH'
    brand_fill(rel, pk['no'])   # 02/12/2026: hãng dự đoán của từng nhà thầu (lịch sử trúng thầu) + hãng / mã thật khi gói đã có kết quả
    return dict(pk=pk, I=I, F=F, name=name, inv=inv, fol=fol, nppl=nppl, whos=whos, price=price, dur=dur, opened=opened, start=start, lots=lots, rel=rel, byPart=byPart, allorig=allorig, ev=ev, val=val, diff=diff,
                links={'bb': f_bb, 'nt': f_nt, 'tb': f_tb, 'ky': f_ky, 'dg': f_dg}, kytxt=bool(ktxt), rate=rate, rsrc=rsrc, alias=list(alias.values())), ''

# ───────────── hãng của nhà thầu (người dùng 02/12/2026)
# Nguồn: file tổng "Kết quả trúng thầu - Tổng hợp danh mục hàng hóa" (botSheetRead file=hh, chỉ đọc): nhà thầu trúng · danh mục · ký mã hiệu · nhãn hiệu · hãng.
# Trước kết quả: hãng mà nhà thầu đã trúng ở các gói khác, cùng loại hàng với lô ⇒ DỰ ĐOÁN. Có kết quả: hãng + ký mã hiệu thật của lô.
HH_COLS = ['Số TBMT', 'Mã phần/lô', 'Tên phần/lô', 'Nhà thầu trúng thầu', 'Danh mục hàng hóa', 'Ký mã hiệu', 'Nhãn hiệu', 'Hãng sản xuất', 'Xuất xứ', 'Đơn vị tính', 'Khối lượng', 'Đơn giá trúng thầu', 'Khoá']
HH_ALL = None
def hh_all():
    """02/12/2026: đọc file tổng hàng hóa 1 LẦN / lượt chạy (trước: mỗi gói đọc lại cả file bằng bộ lọc chữ ⇒ quá 40 phút)"""
    global HH_ALL
    if HH_ALL is None:
        t0 = time.time(); HH_ALL = hh_read('')
        log(f'  file tổng hàng hóa: {len(HH_ALL)} dòng ({round(time.time() - t0)} giây)')
        for r in HH_ALL: r['_w'] = nk(r.get('Nhà thầu trúng thầu')); r['_b'] = bare(r.get('Khoá') or r.get('Số TBMT'))
    return HH_ALL

def hh_read(rx):
    out, off = [], 0
    for _ in range(40):
        r = post(dict({'action': 'botSheetRead', 'file': 'hh', 'cols': HH_COLS, 'off': off, 'n': 20000}, **({'re': rx} if rx else {})), tries=2)
        if not r.get('ok'): log('  đọc file tổng hàng hóa lỗi:', r.get('error')); break
        out += [dict(zip(HH_COLS, x)) for x in r.get('rows') or []]
        if (r.get('next') if r.get('next') is not None else -1) < 0: break
        off = r['next']
    return out

def brand_name(r):
    b = str(r.get('Hãng sản xuất') or r.get('Nhãn hiệu') or '').strip()
    b = re.sub(r'(?i)[,.]?\s*(co\.?,?\s*ltd\.?|inc\.?|corporation|corp\.?|gmbh|ltd\.?|s\.?a\.?|llc)\b\.?', '', b).strip(' ,.-')
    return b[:28]

SUT_MAT = [('nylon', r'nylon|polyamid'), ('polypropylen', r'polypropyl|prolene'), ('pga', r'\bpga\b|polyglycol'), ('polyglactin', r'polyglactin|vicryl'),
           ('silk', r'\bsilk\b|\blua\b|to tam'), ('polyester', r'polyester'), ('pdo', r'\bpdo\b|polydioxanon'), ('catgut', r'catgut|chromic')]
def subtype(name):
    """02/12/2026 người dùng: hãng chỉ tính trên đúng dòng sản phẩm của lô (dao nhãn khoa · chỉ khâu cùng chất liệu …), không lấy hãng của sản phẩm khác"""
    lt = lot_type(name); t = nk(name)
    if lt == 'dao':
        return 'dao-mat' if re.search(r'\bmat\b|nhan khoa|phaco|giac mac|cung mac|slit|crescent|\bmvr\b|keratome|\d+ ?do\b|\b(1|2|3)[ .,]?(0|2|4|5|8) ?mm', t) else 'dao'
    if lt == 'chi':
        return 'chi-' + next((k for k, rx in SUT_MAT if re.search(rx, t)), '')
    return lt

def brand_fill(rel, no):
    names = {short_name(b['name']) for l in rel for b in l['bids'] if b.get('name')}
    keys = sorted({n for n in names if len(nk(n)) >= 4})
    if not keys: return
    try: ALL = hh_all()
    except Exception as e: log('  hãng nhà thầu: lỗi', e); return
    kk = [nk(k) for k in keys]
    HR = [r for r in ALL if r['_b'] == no or any(k in r['_w'] for k in kk)]
    mine = [r for r in HR if r['_b'] == no]
    for l in rel:
        lt = l.get('lt') or lot_type(l['name'])
        for b in l['bids']:
            sk = nk(short_name(b['name']))
            if len(sk) < 4: continue
            rs = [r for r in HR if sk in r['_w'] and r['_b'] != no]
            st = subtype(l['name'])
            if not st or st == 'chi-': st = st or ''
            if not st: b['brands'] = []; continue          # không rõ dòng sản phẩm của lô ⇒ không đoán
            def same(r):
                x = subtype(str(r.get('Danh mục hàng hóa') or '') + ' ' + str(r.get('Tên phần/lô') or ''))
                return x == st or (st == 'chi-' and x.startswith('chi-'))
            rs = [r for r in rs if same(r)]
            cnt = {}
            for r in rs:
                bn = brand_name(r)
                if bn: cnt[bn] = cnt.get(bn, 0) + 1
            b['brands'] = sorted(cnt.items(), key=lambda x: -x[1])[:3]
        # gói đã có kết quả ⇒ hãng + ký mã hiệu thật của lô
        lk = nk(l['code'])
        won = [r for r in mine if nk(r.get('Mã phần/lô')) == lk or (not r.get('Mã phần/lô') and nk(r.get('Tên phần/lô'))[:30] == nk(l['name'])[:30])]
        l['won_goods'] = [{'win': r.get('Nhà thầu trúng thầu'), 'item': r.get('Danh mục hàng hóa'), 'code': str(r.get('Ký mã hiệu') or '').strip(),
                           'brand': brand_name(r), 'orig': r.get('Xuất xứ'), 'qty': r.get('Khối lượng'), 'price': r.get('Đơn giá trúng thầu')} for r in won]

def brand_txt(b, me=False):
    """chữ hãng dự đoán cho 1 nhà thầu: "Alcon, Kai" / "MANI" (NPP của MMH) / "" """
    if me: return 'MANI'
    bs = b.get('brands') or []
    return ', '.join(x for x, _ in bs[:2])

# ───────────── giá kế hoạch từng phần (người dùng 02/12/2026): ① HSMT / TBMT ghi thẳng · ② bảo đảm dự thầu của phần ÷ tỷ lệ bảo đảm trong HSMT
def sec_rate(htxt, F, price, lots):
    """tỷ lệ bảo đảm dự thầu (%): ghi trong HSMT ⇒ tổng bảo đảm TBMT ÷ giá gói ⇒ gói 1 phần: bảo đảm ÷ giá gói; không có ⇒ None (không đoán)"""
    t = re.sub(r'[^a-z0-9.,%]+', ' ', ''.join(c for c in unicodedata.normalize('NFD', str(htxt or '').lower()) if unicodedata.category(c) != 'Mn').replace('đ', 'd')); hit = []
    for m in re.finditer(r'bao dam du thau', t):
        w = t[m.start():m.start() + 320]
        for x in re.findall(r'(\d+(?:[.,]\d+)?)\s*%', w):
            v = float(x.replace(',', '.'))
            if 0.5 <= v <= 3: hit.append(v)
    if hit:
        from collections import Counter
        return Counter(hit).most_common(1)[0][0], 'HSMT'
    tot = num(F.get('Số tiền đảm bảo dự thầu'))
    if tot and price:
        r = round(tot / price * 100, 2)
        if 0.5 <= r <= 3 and abs(r * 10 - round(r * 10)) < 0.05: return round(r, 1), 'TBMT'
    if len(lots) == 1 and lots[0].get('sec') and price:
        r = round(lots[0]['sec'] / price * 100, 2)
        if 0.5 <= r <= 3: return round(r, 1), 'biên bản'
    return None, ''

def lot_plan(l, texts, rate):
    """① dòng có mã phần + chữ giá kế hoạch / dự toán / giá phần ⇒ số tiền lớn nhất trên dòng · ② bảo đảm dự thầu ÷ tỷ lệ"""
    code = l['code']
    for tx in texts:
        for ln in tx.split('\n'):
            if code not in ln.replace(' ', ''): continue
            k = nk(ln)
            if not re.search(r'ke hoach|du toan|gia phan|gia lo|gia goi', k): continue
            vs = [num(x) for x in re.findall(r'\d{1,3}(?:[.,]\d{3}){2,}', ln)]
            vs = [v for v in vs if v and v != l.get('sec')]
            if vs: return max(vs), 'HSMT ghi'
    if rate and l.get('sec'):
        pl = round(l['sec'] / (rate / 100) / 1000) * 1000
        lo = min((b['price'] for b in l['bids'] if b.get('price')), default=0)
        if lo and not (0.15 <= lo / pl <= 1.5): log(f"  {code}: giá kế hoạch suy từ bảo đảm ({vnd(pl)} đ) lệch giá dự thầu thấp nhất ({vnd(lo)} đ) ⇒ bỏ"); return 0, ''
        return pl, f'bảo đảm dự thầu {vnd(l["sec"])} đ ÷ {str(rate).replace(".", ",")}%'
    return 0, ''

def ty(v):
    if not v: return 'Không rõ'
    return (f"{v/1e9:,.2f}".replace(',', 'X').replace('.', ',').replace('X', '.') + ' tỷ đ') if v >= 1e9 else (f"{v/1e6:,.0f}".replace(',', '.') + ' tr đ')

def chance(l):
    b = l['bids']; k = l['mine']; n = len(b)
    if k < 0: return ''
    if n == 1: return '<span class="ok">Duy nhất ⇒ trúng nếu đạt kỹ thuật</span>'
    if k == 0: return '<span class="ok">Giá thấp nhất ⇒ trúng nếu đạt kỹ thuật</span>'
    return f'<span class="no">Hạng {k + 1}/{n} · chỉ trúng nếu {k} bên rẻ hơn trượt kỹ thuật</span>'
def rank_cell(l):
    b = l['bids']; k = l['mine']
    if k < 0 or not b: return ''
    if k == 0: return f'<b>1/{len(b)}</b>' + (f'<br><span class="m">rẻ hơn hạng 2 {pct(b[1]["price"], b[0]["price"]).lstrip("+")}</span>' if len(b) > 1 else '')
    return f'<b>{k + 1}/{len(b)}</b><br><span class="m">cao hơn hạng 1 {pct(b[k]["price"], b[0]["price"])}</span>'

def gwho(R): return H(R['nppl'])

def vs_plan(p, plan):
    """giá dự thầu so giá kế hoạch: "thấp hơn 12,3%" (xanh) / "cao hơn 2,0%" (đỏ)"""
    if not p or not plan: return '—'
    d = (p / plan - 1) * 100
    t = f"{abs(d):.1f}%".replace('.', ',')
    return K.color('bằng giá KH', 'info') if abs(d) < 0.05 else K.color('thấp hơn ' + t, 'ok') if d < 0 else K.color('cao hơn ' + t, 'bad')

def unit_txt(v, l):
    """người dùng 02/12/2026: giá ghi theo ĐƠN GIÁ (phần 1 mặt hàng, biết SL); phần nhiều mặt hàng / không rõ SL ⇒ giá cả phần"""
    if not v: return '—'
    q = l.get('qty') or 0
    return f"{vnd(v / q)} đ/{H(l.get('unit') or 'cái')}" if q else f"{vnd(v)} đ (cả phần)"

def short_name(s):
    t = re.sub(r'(?i)^\s*(liên danh\s+)?(công ty|cong ty|cty|ct)\.?\s+(tnhh|cổ phần|cp|trách nhiệm hữu hạn)?(\s+(một|1|hai|2) thành viên|\s+mtv)?\s*', '', str(s or '')).strip()
    t = re.sub(r'(?i)\b(thương mại và dịch vụ|thương mại|dịch vụ|đầu tư|xuất nhập khẩu|và)\b', ' ', t)
    t2 = re.sub(r'(?i)^\s*((trang )?thiết bị|vật tư|dược phẩm|dược)?\s*(y tế)?\s+', '', t).strip()   # 02/12/2026: "Y tế Hùng Vĩ" ⇒ "Hùng Vĩ"
    if len(t2) >= 3: t = t2
    t = re.sub(r'\s+', ' ', t).strip(' -,')
    return (t or str(s))[:38]

def plain_rank(l):
    b = l['bids']; k = l['mine']
    if k < 0 or not b: return ''
    if k == 0: return f'<b>1/{len(b)}</b>' + (f' · rẻ hơn hạng 2 {pct(b[1]["price"], b[0]["price"]).lstrip("+")}' if len(b) > 1 else '')
    return f'<b>{k + 1}/{len(b)}</b> · cao hơn hạng 1 {pct(b[k]["price"], b[0]["price"])}'

def plain_chance(l):
    b = l['bids']; k = l['mine']; n = len(b)
    if n == 1: return K.color('Nhà thầu duy nhất ⇒ trúng nếu đạt kỹ thuật', 'ok')
    if k == 0: return K.color('Giá thấp nhất ⇒ trúng nếu đạt kỹ thuật', 'ok')
    return K.color(f'Chỉ trúng nếu {k} nhà thầu rẻ hơn trượt kỹ thuật', 'warn')

def mani_cell(l):
    """mã MANI đáp ứng HSMT (gọn, không class)"""
    out = []
    for c in [c for c in l.get('npp_codes', []) if c]:
        r = (l.get('npp_chk') or {}).get(c)
        out.append(f'<b>{H(c)}</b> (NPP chào)' + ('' if r is None else ' ' + (K.color('✓ khớp', 'ok') if r == '' else K.color('✗ lệch ' + r, 'bad'))))
    cs = [c.upper() for c in l['codes'] if c.upper() not in l.get('npp_codes', [])]
    if cs: out.append(H(', '.join(cs[:6])) + (f' +{len(cs) - 6}' if len(cs) > 6 else ''))
    if not l['codes'] and l.get('why') not in ('NOKY', None, ''): out.append(K.color(l.get('why'), 'bad', bold=False))
    return '<br>'.join(out) or '—'

def email_mo(R, stage='mo', who='', fw=''):
    """01/12/2026 (người dùng gửi mẫu WG Summary): thư mở thầu = 4 mục đánh số + Cần lưu ý, bảng rõ, chỉ hàng MANI; chi tiết + ảnh ở PDF"""
    pk, F = R['pk'], R['F']; L = R['links']
    mine = [l for l in R['rel'] if l['mine'] >= 0]
    others = [l for l in R['rel'] if l['mine'] < 0 and (l['codes'] or R.get('fol') or not mine)]
    V = R['val']; fyn = V[0]['fy'] if V else fy_of(R['start'])
    tw = sum(v['bid'] for v in V); tm = sum(v['mmh'] for v in V); cm = sum(v['cm'] for v in V)
    dmo = R['dur'] or 12; rem = V[0]['rem'] if V else 0
    nb = F['Số lượng nhà thầu'] or str(max((len(l['bids']) for l in R['lots']), default=0))
    dur = F['Thời gian thực hiện gói thầu'] or f"{R['dur']} tháng"
    w1 = [l for l in mine if l['mine'] == 0]
    who_l = gwho(R)
    src = K.links([('HSMT – yêu cầu kỹ thuật', (L['ky'] or {}).get('url')), ('Biên bản mở thầu', (L['bb'] or {}).get('url')), ('Nhà thầu tham dự', (L['nt'] or {}).get('url')),
                   ('Thông báo mời thầu', (L['tb'] or {}).get('url')), ('Trang gói muasamcong', R['I'].get('url'))])
    rows = []
    if who: rows.append(K.p(f'Dear {H(who)},'))
    hosp = f"<b>{H(R['inv'])}</b>"
    if stage == 'ky':
        rows.append(K.p(f'Hệ thống Theo dõi thầu bổ sung <b>mã MANI đáp ứng</b> theo HSMT vừa tải của gói thầu tại {hosp} (mở thầu ngày {H(R["opened"].strftime("%d/%m/%Y"))}).'))
    elif not mine and not R.get('fol'):
        # 02/12/2026: gói có trong file thầu NPP mà biên bản không thấy tên / giá khớp ⇒ KHÔNG kết luận "không tham dự"
        rows.append(K.p(f'Hệ thống Theo dõi thầu thông báo gói thầu tại {hosp} đã mở thầu. Gói này có trong file thầu của <b>{H(pk["npp"])}</b> nhưng '
                        f'<b>biên bản mở thầu không có tên {H(pk["npp"])} và không có giá dự thầu nào khớp file thầu của NPP</b> '
                        '(đã xét cả liên danh / ủy quyền cho công ty khác). Cần hỏi lại NPP dự dưới tên nhà thầu nào, phần nào.'))
    elif not mine:
        rows.append(K.p(f'Hệ thống Theo dõi thầu thông báo gói thầu tại {hosp} đã mở thầu. <b>Các nhà phân phối và đại lý của MMH không tham dự gói thầu này.</b>'))
    else:
        rows.append(K.p(f'Hệ thống Theo dõi thầu thông báo kết quả mở thầu gói thầu tại {hosp}: <b>{who_l} dự {len(mine)} phần hàng MANI</b>, '
                        f'giá thấp nhất <b>{len(w1)}/{len(mine)}</b> phần' + (f', doanh số MMH ước tính <b>{usd(tm)}</b> cả hợp đồng (<b>{usd(cm)}</b> trong FY{fyn}).' if tm else '.')))
    # 02/12/2026 (người dùng): không liệt kê trước các mục lớn — mục đã đánh số 1, 2, 3…
    rows.append(K.p('Biên bản mở thầu, yêu cầu kỹ thuật từng phần và ảnh bằng chứng trong file PDF đính kèm.'))
    # 1
    n = 1
    rows.append(K.h(n, 'Thông tin sơ bộ'))
    rows.append(K.kv([
        ('Chủ đầu tư', H(R['inv'])), ('Gói thầu', H(name_or(R['name'])) + f'<br>{K.mute("TBMT " + pk["no"])}'),
        ('Giá gói thầu', f"<b>{ty(R['price'])}</b>"), ('Số phần · cách chọn', f"<b>{len(R['lots'])} phần</b> · chọn nhà thầu <b>{'theo từng phần' if R['byPart'] else 'cả gói'}</b>"),
        ('Thời gian hợp đồng', f'<b>{H(dur)}</b>'), ('Mở thầu', f"{H((F['Thời điểm hoàn thành mở thầu'] or R['opened'].strftime('%d/%m/%Y'))[:10])} · <b>{H(nb)}</b> nhà thầu tham dự"),
        (f'{R["nppl"]} dự thầu' if mine else 'NPP / đại lý MMH', (f"<b>{len(mine)} phần</b> hàng MANI · giá dự thầu <b>{ty(tw)}</b> ({usd(tw)})"
            + (f"<br>Dự dưới tên <b>{H(' · '.join(R['alias']))}</b> (liên danh / ủy quyền — giá dự thầu khớp file thầu NPP)" if R.get('alias') else '')
            if mine else ('Chưa xác định — biên bản không có tên / giá khớp file NPP' if not R.get('fol') else 'Không tham dự'))),
        ('Tài liệu', src)]))
    if mine:
        # 2 · người dùng 02/12/2026: doanh số ước tính ngay sau thông tin sơ bộ
        n += 1
        rows.append(K.h(n, 'Doanh số MMH ước tính (nếu trúng)'))
        rows.append(K.stats([('Giá trị NPP chào', usd(tw), ty(tw)), ('Doanh số MMH cả hợp đồng', usd(tm) if tm else '—', f'{dmo} tháng'),
                             ('Trung bình / tháng', usd(tm / dmo) if tm else '—', ''), (f'Trong FY{fyn}', usd(cm) if tm else '—', f'{min(dmo, rem)} tháng từ {R["start"].strftime("%m/%Y")}')]))
        # không hiện giá MANI→NPP và cách tính (người dùng 01/12/2026)
        trs = [[H(v['lot']['code']), H(v['code']), vnd(v['qty']) if v['qty'] else '—', usd(v['mmh']) if v['mmh'] else '—', f"<b>{usd(v['cm'])}</b>" if v['mmh'] else '—'] for v in V]
        trs.append(['Tổng', '', '', f'<b>{usd(tm)}</b>' if tm else '—', f'<b>{usd(cm)}</b>' if tm else '—'])
        rows.append(K.table(['Phần', 'Mã', 'SL', 'MMH cả HĐ', f'FY{fyn}'], trs, widths=[140, 220, 90, 125, 125], right={2, 3, 4}))
    # 3
    n += 1
    if mine:
        rows.append(K.h(n, f'Mặt hàng MANI {R["nppl"]} dự thầu'))
        qg = {}
        for v in V:
            if v['qty']: k = (v['lot'].get('group') or 'Khác', v['lot'].get('unit') or ''); qg[k] = qg.get(k, 0) + v['qty']
        if qg: rows.append(K.p('Tổng số lượng: ' + ' · '.join(f'{H(g)} <b>{vnd(q)} {H(u)}</b>' for (g, u), q in qg.items())))
        head = ['Nhóm hàng', 'Phần', 'Mặt hàng', 'Mã NPP chào', 'SL', 'Đơn giá dự thầu']
        if R['kytxt']: head = ['Nhóm hàng', 'Phần', 'Mặt hàng', 'Mã MANI đáp ứng HSMT', 'SL', 'Đơn giá dự thầu']
        trs = []
        for v in sorted(V, key=lambda v: GORDER.index(v['lot'].get('group') or 'Khác') if (v['lot'].get('group') or 'Khác') in GORDER else 99):
            l = v['lot']
            trs.append([H(l.get('group') or 'Khác'), H(l['code']), H(l['name'][:80]), mani_cell(l) if R['kytxt'] else (H(v['code']) if v['code'] != '—' else '—'),
                        f"{vnd(v['qty'])} {H(l.get('unit') or '')}" if v['qty'] else '—', unit_txt(v['bid'], l)])
        rows.append(K.table(head, trs, widths=[120, 105, 205, 120, 65, 85], right={4, 5}))
    elif others and not R.get('fol'):
        rows.append(K.h(n, f'Phần cùng loại hàng {R["nppl"]} chào · nhà thầu tham dự'))
        rows.append(K.p(K.mute('Đối chiếu tên nhà thầu với công ty NPP liên danh / ủy quyền.'), True))
        rows.append(K.table(['Phần', 'Mặt hàng', 'Nhà thầu tham dự · giá dự thầu'], [[H(l['code']), H(l['name'][:80]),
                    '<br>'.join(f"{i + 1}. {H(short_name(b['name']))}: {vnd(b['price'])} đ" for i, b in enumerate(l['bids'][:6])) or '—'] for l in others[:20]],
                    widths=[120, 230, 350], right=set()))
    elif others:
        rows.append(K.h(n, 'Phần có sản phẩm MMH'))
        rows.append(K.table(['Phần', 'Mặt hàng', 'Số nhà thầu', 'Giá thấp nhất · nhà thầu'], [[H(l['code']), H(l['name'][:80]), str(len(l['bids'])),
                    f"{vnd(l['bids'][0]['price'])} đ · {H(l['bids'][0]['name'][:45])}" if l['bids'] else '—'] for l in others[:20]], widths=[110, 260, 80, 250], right={2}))
    if mine and any(l.get('plan') for l in mine):
        # 4 · giá kế hoạch (người dùng 02/12/2026): NPP thấp hơn giá kế hoạch bao nhiêu, nhà thầu khác thấp hơn bao nhiêu, rồi mới xếp hạng
        n += 1
        rows.append(K.h(n, 'Giá kế hoạch và giá dự thầu'))
        trs = []
        for l in mine:
            pl = l.get('plan') or 0; b = l['bids'][l['mine']]
            me = f"<b>{unit_txt(b['price'], l)}</b>" + (f"<br>{vs_plan(b['price'], pl)}" if pl else '') + f" · hạng {l['mine'] + 1}/{len(l['bids'])}"
            oth = [f"{i + 1}. {H(short_name(x['name']))}: {unit_txt(x['price'], l)}" + (f" · {vs_plan(x['price'], pl)}" if pl else '') for i, x in enumerate(l['bids']) if i != l['mine']][:5]
            if len(l['bids']) - 1 > 5: oth.append(K.mute(f"+{len(l['bids']) - 6} nhà thầu"))
            trs.append([H(l['code']) + '<br>' + K.mute(l['name'][:45]), f"<b>{unit_txt(pl, l)}</b>" if pl else K.mute('chưa có'), me, '<br>'.join(oth) or K.mute('không có nhà thầu khác')])
        rows.append(K.table(['Phần', 'Đơn giá kế hoạch', f'Giá dự thầu {R["nppl"]} (đơn giá)', 'Nhà thầu khác (đơn giá) · so kế hoạch'], trs, widths=[140, 130, 170, 260], right=set()))
    if mine:
        # 5
        n += 1
        rows.append(K.h(n, 'Khả năng trúng thầu'))
        rows.append(K.p(f"Giá thấp nhất <b>{len(w1)}/{len(mine)}</b> phần" + (f" · cao hơn đối thủ <b>{len(mine) - len(w1)}</b> phần" if len(mine) > len(w1) else '') + '.'))
        rows.append(K.table(['Phần', 'Mặt hàng', 'Hạng giá', 'Nhận định'], [[H(l['code']), H(l['name'][:70]), plain_rank(l), plain_chance(l)] for l in mine],
                            widths=[105, 255, 150, 190], right=set(), hl=lambda r: 'trúng nếu đạt' in r[3]))
    # lưu ý
    note = [H(x) for x in R.get('diff', [])]
    if mine and others: note.append(f'{len(others)} phần MANI đáp ứng mà {who_l} không dự (chi tiết trong PDF).')
    if R['allorig']: note.append(f"Xuất xứ / tiêu chuẩn: {H(', '.join(R['allorig']))} — MANI đáp ứng.")
    if not R['kytxt']: note.append('Chưa có HSMT (yêu cầu kỹ thuật): chưa đối chiếu mã MANI. Có HSMT hệ thống sẽ gửi bổ sung trong cùng luồng thư.')
    if note:
        n += 1
        rows.append(K.h(n, 'Cần lưu ý')); rows.append(K.ul(note))
    return rows

# ───────────── 02/12/2026 (người dùng gửi mẫu "IB2600555234_Phan_tich_Mani.pdf"): thư + PDF mở thầu theo bố cục
# PHẦN 1 TỔNG QUAN (4 ô số · bảng thông tin gói · các lô sản phẩm Mani) · PHẦN 2 CÁC LÔ LIÊN QUAN (2.1 bảng tổng hợp theo lô · 2.2 đánh giá từng lô) · Kết luận.
# NPP tham dự lô nào = theo BIÊN BẢN MỞ THẦU; file thầu Hùng Vĩ / iCare chỉ cho mã dự kiến chào.
def lot_view(R, l):
    """số liệu 1 lô cho bảng 2.1 / 2.2"""
    q = l.get('qty') or 0; u = l.get('unit') or 'cái'
    up = (lambda v: v / q) if q else (lambda v: v)
    pl = l.get('plan') or 0
    bids = [b for b in l['bids'] if b.get('price')]
    n = len(bids)
    lo = min(bids, key=lambda b: b['price']) if bids else None
    me = l['bids'][l['mine']] if l['mine'] >= 0 else None
    # 1/n = cao nhất, n/n = thấp nhất (theo mẫu người dùng)
    desc = sorted(bids, key=lambda b: -b['price'])
    rank = {id(b): i + 1 for i, b in enumerate(desc)}
    cheaper = [b for b in bids if me is not None and b is not me and b['price'] < me['price']]
    codes = [c for c in (l.get('npp_codes') or []) if c] if me else [c.upper() for c in (l.get('codes') or [])][:4]
    mins = [(c, HOSP[c]['pub']) for c in codes if c in HOSP]
    if me is None: chance_t, tone = 'Không có', 'mute'
    elif n == 1 or not cheaper: chance_t, tone = 'Cao', 'ok'
    elif len(cheaper) == 1: chance_t, tone = 'Trung bình', 'warn'
    else: chance_t, tone = 'Thấp', 'bad'
    return dict(l=l, q=q, u=u, up=up, pl=pl, plu=(pl / q if (pl and q) else 0), bids=bids, desc=desc, rank=rank, n=n, lo=lo, me=me, cheaper=cheaper,
                codes=codes, mins=mins, chance=chance_t, tone=tone, val=next((v for v in R['val'] if v['lot'] is l), None))

def _cmp(a, b, ten):
    """"thấp hơn giá KH 9%" / "cao hơn giá thấp nhất 116%" / "bằng giá KH" """
    d = (a / b - 1) * 100
    if abs(d) < 0.5: return f'bằng {ten}'
    return f"{'thấp' if d < 0 else 'cao'} hơn {ten} {round(abs(d))}%"

def note_html(R, V):
    L = lot_note(R, V)
    return '<br>'.join(('<b>Nhận xét:</b>' + H(x[9:])) if x.startswith('Nhận xét:') else H(x) for x in L)

def lot_note(R, V):
    """02/12/2026 người dùng: mỗi ý 1 dòng — (1) giá NPP so giá KH, (2) so nhà thầu khác, (3) giá min BV công MANI so KH + giá thấp nhất, (4) nhận xét ngắn.
    Trả danh sách dòng (chữ thuần)."""
    l, me, lo = V['l'], V['me'], V['lo']
    who = short_name(me['name']) if me is not None else ''
    kh = V['plu'] if V['q'] else V['pl']                     # đơn giá KH (biết SL) hoặc giá KH cả lô
    lou = V['up'](lo['price']) if lo else 0
    mn = min((p for _, p in V['mins']), default=0)
    L = []
    if me is not None:
        mu = V['up'](me['price'])
        L.append(f"{who} chào {vnd(mu)} đ" + (f", {_cmp(mu, kh, 'giá KH')}." if kh else '.'))
        if V['n'] == 1: L.append('Nhà thầu duy nhất.')
        elif not V['cheaper']:
            nx = sorted(V['bids'], key=lambda b: b['price'])[1]
            L.append(f"Giá thấp nhất, thấp hơn {short_name(nx['name'])} {round((1 - me['price'] / nx['price']) * 100)}%.")
        else: L.append(f"Cao hơn {short_name(lo['name'])} (thấp nhất) {round((me['price'] / lo['price'] - 1) * 100)}%.")
    if mn and V['q']:
        parts = [_cmp(mn, V['plu'], 'giá KH')] if V['plu'] else []
        if lo and (me is None or V['cheaper']): parts.append(_cmp(mn, lou, 'giá thấp nhất'))
        L.append(f"Giá min BV công MANI {vnd(mn)} đ" + (': ' + ', '.join(parts) + '.' if parts else '.'))
    # nhận xét
    if me is not None:
        if V['n'] == 1 or not V['cheaper']: nx = 'Trúng nếu đạt kỹ thuật.'
        else:
            ns = ', '.join(short_name(b['name']) for b in V['cheaper'][:2]) + (' …' if len(V['cheaper']) > 2 else '')
            nx = f"Chỉ trúng nếu {ns} trượt kỹ thuật."
        bad = [c for c, r in (l.get('npp_chk') or {}).items() if r]
        if bad: nx += ' Mã lệch HSMT: ' + ', '.join(bad) + '.'
    elif not V['codes']: nx = 'Chưa có HSMT để đối chiếu mã.' if not R['kytxt'] else 'Không có mã MANI khớp HSMT.'
    elif mn and V['plu'] and mn > V['plu']: nx = 'Giá min cao hơn giá KH, MANI không dự được.'
    elif mn and lou and mn > lou: nx = 'MANI khó cạnh tranh về giá.'
    elif mn and lou: nx = 'MANI cạnh tranh được về giá, nên hỏi NPP vì sao không dự.'
    else: nx = ''
    if nx: L.append('Nhận xét: ' + nx)
    return L

def mo_views(R):
    rel = sorted(R['rel'], key=lambda l: (GORDER.index(l.get('group') or 'Khác') if (l.get('group') or 'Khác') in GORDER else 99, l['mine'] < 0, l['code']))
    mine = [l for l in rel if l['mine'] >= 0]
    keep = mine + [l for l in rel if l['mine'] < 0 and (l.get('codes') or not mine)][:max(0, 40 - len(mine))]
    return [lot_view(R, l) for l in keep], mine, len(rel)

def mo_parts(R, VS, mine, nrel, for_pdf):
    """dữ liệu chung email / PDF: (ô số, bảng thông tin, bảng lô, kết luận)"""
    F, pk = R['F'], R['pk']
    who = R['nppl']
    tw = sum(v['bid'] for v in R['val']); tm = sum(v['mmh'] for v in R['val']); cm = sum(v['cm'] for v in R['val'])
    dmo = R['dur'] or 12
    fyn = R['val'][0]['fy'] if R['val'] else fy_of(R['start'])
    order = {'Cao': 3, 'Trung bình': 2, 'Thấp': 1, 'Không có': 0}
    bv = [V for V in VS if V['me'] is not None]
    best = max((V['chance'] for V in bv), key=lambda c: order[c], default='Không có')
    btone = {'Cao': 'ok', 'Trung bình': 'warn', 'Thấp': 'bad', 'Không có': 'mute'}[best]
    nd = len(mine)
    nlow = sum(1 for V in bv if not V['cheaper'])
    if not nd: btxt = 'biên bản không có tên NPP' if not R.get('fol') else 'NPP không dự'
    elif len(bv) == 1: btxt = 'giá thấp nhất' if nlow else f"{len(bv[0]['cheaper'])} nhà thầu rẻ hơn"
    else: btxt = f'thấp nhất {nlow}/{len(bv)} lô'
    cards = [(f'{nrel} lô', f'NPP dự {nd}'),
             (f'{vnd(tw)} đ' if tw else '—', 'tổng giá dự thầu' if tw else 'NPP không dự'),
             (usd(tm) if tm else '—', f'FY{fyn}: {usd(cm)}' if tm else ''),
             (best if nd else ('Chưa rõ' if not R.get('fol') else 'Không dự'), btxt, btone)]
    nlot = F.get('Số lượng phần (lô)') or str(len(R['lots']))
    nb = F.get('Số lượng nhà thầu') or str(len({b.get('id') or nk(b['name']) for x in R['lots'] for b in x['bids']}))
    nppl = []
    for V in bv:
        l = V['l']
        nppl.append(f"Lô {H(l['code'])}: " + (f"{H(', '.join(V['codes']))} · " if V['codes'] else '') +
                    (f"{vnd(V['q'])} {H(V['u'])} × {vnd(V['up'](V['me']['price']))} đ" if V['q'] else f"{vnd(V['me']['price'])} đ"))
    if R.get('alias'): nppl.append(f"Dự dưới tên <b>{H(' · '.join(R['alias']))}</b>")
    hd = ' · '.join(x for x in [H(F.get('Loại hợp đồng')), H(F.get('Thời gian thực hiện gói thầu') or str(dmo) + ' tháng')] if x)
    kv = [('Chủ đầu tư', H(R['inv'])),
          ('Gói thầu', H(name_or(R['name']))),
          ('Giá gói thầu', f"<b>{vnd(R['price'])} đ</b> · {H(nlot)} lô · xét {'theo lô' if R['byPart'] else 'cả gói'}" if R['price'] else '—'),
          ('Hợp đồng', hd or '—'),
          ('Mở thầu', f"{H((F.get('Thời điểm hoàn thành mở thầu') or R['opened'].strftime('%d/%m/%Y'))[:10])} · {H(nb)} nhà thầu"),
          (f'{who} tham dự', '<br>'.join(nppl) if nd else ('Không thấy tên NPP trong biên bản, cần hỏi NPP' if not R.get('fol') else 'Không tham dự'))]
    lotrows = []
    for V in VS:
        l = V['l']; lo = V['lo']
        par = ('Có' + (f" · {H(', '.join(V['codes']))}" if V['codes'] else '')) if V['me'] is not None else 'Không'
        lot_lo = H(short_name(lo['name'])) if lo else '—'
        lotrows.append((l.get('group') or 'Khác', l['code'], l['name'], V['n'], par, lot_lo, V['me'] is not None))
    win = [V for V in bv if not V['cheaper']]
    if not nd:
        kl, ktone = (f"Chưa xác định: biên bản không có tên {who}, cần hỏi NPP dự dưới tên nhà thầu nào.", 'warn') if not R.get('fol') else ('NPP và đại lý của MMH không dự gói này.', 'mute')
    elif len(win) == nd:
        kl, ktone = f"Khả năng trúng cao: {who} giá thấp nhất {'ở cả ' + str(nd) + ' lô' if nd > 1 else ''}, trúng nếu đạt kỹ thuật. Doanh số MMH dự kiến {usd(tm)} (FY{fyn}: {usd(cm)}).".replace('  ', ' ').replace(' ,', ','), 'ok'
    elif win:
        kl, ktone = f"Khả năng trúng trung bình: {who} giá thấp nhất ở lô {', '.join(V['l']['code'] for V in win)}; các lô còn lại có nhà thầu rẻ hơn.", 'warn'
    elif best == 'Trung bình':
        one = [V for V in bv if len(V['cheaper']) == 1]
        kl, ktone = f"Khả năng trúng trung bình: {who} chỉ đứng sau {short_name(one[0]['cheaper'][0]['name'])} về giá, trúng nếu nhà thầu này trượt kỹ thuật.", 'warn'
    else:
        kl, ktone = f"Khả năng trúng thấp: {who} không có lô nào giá thấp nhất.", 'bad'
    src = [x for x, ok in (('biên bản mở thầu', R['links'].get('bb')), ('HSMT Chương V', R['links'].get('ky')), ('TBMT', R['links'].get('tb'))) if ok] + [f'file thầu {who}']
    note = 'Nguồn: ' + ', '.join(src) + '.'
    return cards, kv, lotrows, kl, note, dict(tw=tw, tm=tm, cm=cm, fyn=fyn, dmo=dmo, nd=nd, ktone=ktone)

def bid_line(V, b, email=True):
    """1 dòng nhà thầu: tên · đơn giá · so giá KH"""
    me = b is V['me']; lo = b is V['lo'] and V['n'] > 1
    nm = H(short_name(b['name']))
    nm = f'★ <b>{nm}</b>' if me else nm
    pr = f"{vnd(V['up'](b['price']))} đ"
    if lo: pr = K.color(pr, 'ok') if email else f"<span class='lo'>{pr}</span>"
    kh = ''
    if V['pl']:
        d = (b['price'] / V['pl'] - 1) * 100
        kh = f" {'−' if d < 0 else '+'}{abs(d):.0f}%"
    bt = brand_txt(b, me)
    br = (K.mute(' · hãng: ' + bt) if email else f"<span class=m> · {H(bt)}</span>") if (bt and not me) else ''
    return f"{nm}: {pr}{K.mute(kh) if (kh and email) else (f'<span class=m>{kh}</span>' if kh else '')}{br}"

def mo_email(R, stage, who_to):
    """thư (mailkit, 700 px) — câu gọn, mỗi ý 1 dòng"""
    VS, mine, nrel = mo_views(R)
    cards, kv, lotrows, kl, note, S = mo_parts(R, VS, mine, nrel, False)
    rows = []
    if who_to: rows.append(K.p(f'Dear {H(who_to)},'))
    if stage == 'ky': rows.append(K.p(f"Bổ sung mã MANI đáp ứng theo HSMT: <b>{H(R['inv'])}</b> · TBMT {H(R['pk']['no'])}."))
    else: rows.append(K.p(f"Biên bản mở thầu: <b>{H(R['inv'])}</b> · TBMT {H(R['pk']['no'])}."))
    rows.append(K.h(1, 'Tổng quan'))
    rows.append(K.stats([(lb, c[0], c[1]) for lb, c in zip(['Lô có hàng MANI', 'Giá NPP chào', 'Doanh số MMH nếu trúng', 'Khả năng trúng'], cards)]))
    rows.append(K.kv(kv, 130))
    rows.append(K.table(['Lô', 'Mặt hàng', 'Số NT', 'NPP dự', 'Giá thấp nhất'],
                        [[H(c), H(nm[:48]), str(n), K.color(p, 'ok') if y else K.mute(p), lo] for g, c, nm, n, p, lo, y in lotrows],
                        widths=[110, 220, 50, 140, 180], right={2}, hl=lambda r: r[3].find('Có') >= 0))
    rows.append(K.h(2, 'Chi tiết từng lô'))
    trs = []
    for V in VS:
        l = V['l']; v = V['val']
        bl = '<br>'.join(bid_line(V, b) for b in sorted(V['bids'], key=lambda b: b['price'])[:6])
        kh = f"{vnd(V['plu'])} đ" if V['plu'] else (f"{vnd(V['pl'])} đ<br>{K.mute('cả lô')}" if V['pl'] else '—')
        mn = '<br>'.join(f"{H(c)}: {vnd(p)}" for c, p in V['mins']) or (H(', '.join(V['codes'])) if V['codes'] else '—')
        trs.append([H(l['code']) + '<br>' + K.mute(l['name'][:36] + (f" · {vnd(V['q'])} {V['u']}" if V['q'] else '')), kh, bl or '—', mn,
                    (f"<b>{usd(v['mmh'])}</b>" if v and v['mmh'] else '—')])
    rows.append(K.table(['Lô', 'Đơn giá KH', 'Đơn giá dự thầu (so KH) · hãng dự đoán', 'Min BV công (đ)', 'Doanh số MMH'], trs,
                        widths=[150, 85, 235, 130, 80], right={1, 4}, hl=lambda r: '★' in r[2]))
    trs = [[H(V['l']['code']), note_html(R, V), K.color(V['chance'], V['tone'])] for V in VS]
    rows.append(K.table(['Lô', 'Nhận định', 'Khả năng'], trs, widths=[150, 470, 80], right=set()))
    rows.append(K.p('<b>Kết luận:</b> ' + K.color(kl, S['ktone'])))   # 02/12/2026: đỏ = thấp, xanh = cao, cam = trung bình / chưa rõ
    if R.get('diff'): rows.append(K.sub('Cần lưu ý', 'warn')); rows.append(K.ul([H(x) for x in R['diff']]))
    return rows

PDF_CSS = """@page{size:A4 landscape;margin:10mm}
body{font-family:Aptos,Inter,Calibri,Arial,sans-serif;font-size:10.5px;color:#1F2A33;margin:0}
h1{font-size:19px;line-height:1.45;color:#1F4E79;margin:0;padding-top:3px;font-weight:800}.subt{color:#5B6B7A;font-size:11px;margin:2px 0 12px}
.bar{background:#1F4E79;color:#fff;font-weight:700;font-size:13px;padding:7px 10px;border-radius:3px;margin:14px 0 8px;text-transform:uppercase}
h3{font-size:12.5px;color:#1F4E79;margin:12px 0 6px}
.cards{display:flex;gap:8px;margin:0 0 8px}.card{flex:1;border:1px solid #D5DEE8;border-radius:4px;padding:8px 10px}
.card b{display:block;font-size:16px;color:#1F4E79;margin:2px 0}.card span{display:block;color:#5B6B7A;font-size:10px}.card b.ok{color:#1E6B3A}.card b.warn{color:#B54708}.card b.bad{color:#A8433F}.card b.mute{color:#5B6B7A}
table{border-collapse:collapse;width:100%;margin:0 0 6px}td,th{border:1px solid #D5DEE8;padding:4px 6px;vertical-align:top;text-align:left}
th{background:#EEF3F8;color:#1F2A33;font-weight:700;text-align:center;vertical-align:middle}
table.kv td:first-child{width:22%;font-weight:600;background:#F7FAFD}
td.r{text-align:right;white-space:nowrap}td.c{text-align:center}tr.me td{background:#EAF2FB}tr.grp td{background:#F3F6F9;font-weight:700;color:#1F4E79}
tr.tot td{background:#F3F6F9;font-weight:700}.lo{color:#1E6B3A;font-weight:700}.m{color:#6B7785;font-size:9.5px}
.tag{display:inline-block;border-radius:8px;padding:0 6px;font-weight:700;font-size:9.5px}.t-ok{background:#E3F2E8;color:#1E6B3A}.t-no{background:#ECEFF3;color:#5B6B7A}
.chip{display:inline-block;border-radius:8px;padding:1px 8px;font-weight:700}.c-ok{background:#E3F2E8;color:#1E6B3A}.c-warn{background:#FDF0E1;color:#B54708}.c-bad{background:#FBE7E6;color:#A8433F}.c-mute{background:#ECEFF3;color:#5B6B7A}
.kl{border-left:4px solid #BCD4E6;background:#F7FAFD;padding:8px 10px;margin:10px 0 6px;font-size:11.5px}.k-ok{border-color:#1E6B3A;color:#1E6B3A;background:#EEF7F1}.k-warn{border-color:#B54708;color:#B54708;background:#FDF5EC}.k-bad{border-color:#A8433F;color:#A8433F;background:#FBEEED}.k-mute{border-color:#8A96A3;color:#5B6B7A}.kl br+b,.kl span{color:#1F2A33}.src{color:#6B7785;font-size:9.5px}
img.ev{max-width:100%;border:1px solid #D5DEE8;margin:4px 0 2px}.cap{color:#6B7785;font-size:9.5px;margin:0 0 8px}
.pb{page-break-before:always}"""

def mo_pdf_html(R, stage):
    VS, mine, nrel = mo_views(R)
    cards, kv, lotrows, kl, note, S = mo_parts(R, VS, mine, nrel, True)
    who = H(R['nppl'])
    o = [f"<h1>{H(('Mở thầu · ' + R['inv']).upper())}</h1><div class='subt'>TBMT {H(R['pk']['no'])} · {H(name_or(R['name']))}</div>",
         "<div class='bar'>Phần 1. Tổng quan</div><div class='cards'>"]
    for lb, c in zip(['Lô có hàng MANI', 'Giá NPP chào', 'Doanh số MMH nếu trúng', 'Khả năng trúng'], cards):
        o.append(f"<div class='card'><span>{lb}</span><b class='{c[2] if len(c) > 2 else ''}'>{H(c[0])}</b><span>{H(c[1])}</span></div>")
    o.append("</div><table class='kv'>" + ''.join(f'<tr><td>{H(k)}</td><td>{v}</td></tr>' for k, v in kv) + '</table>')
    o.append(f"<h3>Các lô có hàng MANI · {who} dự {S['nd']}/{nrel}</h3>")
    o.append('<table><tr><th>Nhóm</th><th>Lô</th><th>Mặt hàng</th><th>Số NT</th><th>NPP dự</th><th>Giá thấp nhất</th></tr>')
    from itertools import groupby
    for g, it in groupby(lotrows, key=lambda r: r[0]):
        it = list(it); first = True
        for _, c, nm, n, p, lo, y in it:
            gcell = f"<td rowspan='{len(it)}'><b>{H(g)}</b></td>" if first else ''
            o.append(f"<tr class='{'me' if y else ''}'>{gcell}<td>{H(c)}</td><td>{H(nm[:70])}</td><td class='c'>{n}</td><td><span class='tag {'t-ok' if y else 't-no'}'>{p}</span></td><td>{lo}</td></tr>")
            first = False
    o.append('</table>')
    o.append("<div class='bar pb'>Phần 2. Chi tiết từng lô</div>")
    o.append('<table><tr><th>Lô</th><th>Mặt hàng</th><th>SL</th><th>Đơn giá KH</th><th>Nhà thầu</th><th>Hãng (dự đoán)</th><th>Đơn giá dự thầu</th><th>So giá KH</th><th>Hạng giá<br>(1 = thấp nhất)</th><th>Mã MANI · min BV công</th><th>Doanh số MMH</th></tr>')
    gl = None
    for V in VS:
        l = V['l']; g = l.get('group') or 'Khác'
        if g != gl:
            o.append(f"<tr class='grp'><td colspan='11'>{H(g.upper())}</td></tr>"); gl = g
        asc = sorted(V['bids'], key=lambda b: b['price'])
        bs = asc or [None]; rs = len(bs)
        mn = '<br>'.join(f"<b>{H(c)}</b>: {vnd(p)}" for c, p in V['mins']) or (H(', '.join(V['codes'])) if V['codes'] else '—')
        v = V['val']
        for i, b in enumerate(bs):
            tr = "<tr class='me'>" if V['me'] is not None else '<tr>'
            if i == 0:
                tr += (f"<td rowspan='{rs}'>{H(l['code'])}</td><td rowspan='{rs}'>{H(l['name'][:60])}</td><td rowspan='{rs}' class='r'>{vnd(V['q']) + ' ' + H(V['u']) if V['q'] else '—'}</td>"
                       f"<td rowspan='{rs}' class='r'>{vnd(V['plu']) if V['plu'] else (vnd(V['pl']) + '<br><span class=m>cả lô</span>' if V['pl'] else '—')}</td>")
            if b is None: tr += "<td colspan='5' class='m'>Không có nhà thầu</td>"
            else:
                lo = b is V['lo'] and V['n'] > 1; cl = " class='r lo'" if lo else " class='r'"
                kh = ''
                if V['pl']:
                    d = (b['price'] / V['pl'] - 1) * 100; kh = f"{'−' if d < 0 else '+'}{abs(d):.1f}%".replace('.', ',')
                tr += (f"<td>{'★ <b>' if b is V['me'] else ''}{H(short_name(b['name']))}{'</b>' if b is V['me'] else ''}</td><td>{H(brand_txt(b, b is V['me'])) or '<span class=m>—</span>'}</td>"
                       f"<td{cl}>{vnd(V['up'](b['price'])) if V['q'] else vnd(b['price'])}</td><td class='r'>{kh or '—'}</td><td class='c{' lo' if lo else ''}'>{i + 1}/{V['n']}</td>")
            if i == 0:
                tr += f"<td rowspan='{rs}' class='r'>{mn}</td><td rowspan='{rs}' class='r'>{('<b>' + usd(v['mmh']) + '</b>') if v and v['mmh'] else '—'}</td>"
            o.append(tr + '</tr>')
    o.append(f"<tr class='tot'><td colspan='10'>Tổng ({len(VS)} lô)</td><td class='r'>{('<b>' + usd(S['tm']) + '</b><br><span class=m>FY' + str(S['fyn']) + ': ' + usd(S['cm']) + '</span>') if S['tm'] else '—'}</td></tr></table>")
    o.append('<h3>Nhận định</h3><table><tr><th>Lô</th><th>Mặt hàng</th><th>NPP dự</th><th>Nhận định</th><th>Khả năng</th></tr>')
    for V in VS:
        l = V['l']
        cc = {'ok': 'c-ok', 'warn': 'c-warn', 'bad': 'c-bad', 'mute': 'c-mute'}[V['tone']]
        o.append(f"<tr><td>{H(l['code'])}</td><td>{H(l['name'][:45])}</td><td>{('Có' + (' · ' + H(', '.join(V['codes'])) if V['codes'] else '')) if V['me'] is not None else 'Không'}</td><td>{note_html(R, V)}</td><td class='c'><span class='chip {cc}'>{V['chance']}</span></td></tr>")
    o.append('</table>')
    o.append(f"<div class='kl k-{S['ktone']}'><b>Kết luận: {H(kl)}</b></div>")
    if R.get('diff'): o.append("<div class='kl k-mute'><b>Cần lưu ý</b>" + ''.join(f"<br>• {H(x)}" for x in R['diff']) + '</div>')
    o.append(f"<div class='src'>{H(note)}</div>")
    ev = [e for e in R['ev'] if e[0].startswith('bb')] + [e for e in R['ev'] if e[0].startswith('ky')] + [e for e in R['ev'] if e[0].startswith('bx')]
    if ev:
        o.append("<div class='bar pb'>Phụ lục · ảnh biên bản và yêu cầu kỹ thuật</div>")
        for cid, f, cap in ev: o.append(f"<img class='ev' src='file://{H(f)}'><div class='cap'>{H(cap)}</div>")
    return '<!doctype html><html><head><meta charset="utf-8"><style>' + PDF_CSS + '</style></head><body>' + ''.join(o) + '</body></html>'

def html_mo(R, for_pdf=False, stage='mo', who='', fw=''):
    """email = các mục chính; PDF = các mục chính + phụ lục (biên bản từng phần, yêu cầu kỹ thuật, ảnh bằng chứng)"""
    if for_pdf: return mo_pdf_html(R, stage)                   # 02/12/2026: bố cục mẫu người dùng (PDF ngang)
    return K.doc(mo_email(R, stage, who) + [K.sign()])
    rows = email_mo(R, stage, who if not for_pdf else '', fw)
    if not for_pdf:
        return K.doc(rows + [K.sign()])
    mine = [l for l in R['rel'] if l['mine'] >= 0]; others = [l for l in R['rel'] if l['mine'] < 0 and l['codes']]
    rows.append(K.h('Phụ lục A', 'Biên bản mở thầu · các phần NPP dự'))
    trs = []
    for l in mine:
        bs = '<br>'.join(('<b>' if i == l['mine'] else '') + f"{i+1}. {H(b['name'][:55])} — {vnd(b['price'])} đ" + ('</b>' if i == l['mine'] else '') for i, b in enumerate(l['bids'][:6]))
        trs.append([H(l['code']), H(l['name'][:80]), bs + (f'<br>{K.mute("+" + str(len(l["bids"]) - 6) + " nhà thầu")}' if len(l['bids']) > 6 else '')])
    rows.append(K.table(['Phần', 'Mặt hàng', 'Nhà thầu · giá dự thầu (thấp ⇒ cao)'], trs, widths=[110, 220, 370], right=set()) if trs else K.p('NPP không dự phần nào.'))
    for cid, f, cap in [e for e in R['ev'] if e[0].startswith('bb')]: rows.append(K.img('file://' + f, cap + ' · khung đỏ = ' + R['nppl']))
    rows.append(K.h('Phụ lục B', 'Yêu cầu kỹ thuật · mã MANI đáp ứng' if R['kytxt'] else 'Mã NPP chào (chưa có HSMT)'))
    shown = mine + others[:25]
    for g in GORDER:
        ls = [l for l in shown if l.get('group') == g]
        if not ls: continue
        rows.append(K.sub(f'{g} · {len(ls)} phần'))
        rows.append(K.table(['Phần', 'Mặt hàng', 'Thông số HSMT', 'Mã MANI · giá tối thiểu BV công', 'NPP'],
                            [[H(l['code']), H(l['name'][:90]) + (f'<br>{K.mute("SL " + vnd(l["qty"]) + " " + l.get("unit", ""))}' if l.get('qty') else ''),
                              H(l['level']) + ('<br>' + K.mute(', '.join(l['orig'])) if l['orig'] else ''), code_cell(l).replace('class="m"', 'style="color:#595959"').replace('class="ok"', 'style="color:#1E6B3A;font-weight:bold"').replace('class="no"', 'style="color:#9A2B2B;font-weight:bold"'),
                              K.color('Dự', 'ok') if l['mine'] >= 0 else K.color('Không dự', 'bad') + '<br>' + K.mute(why_not(l))] for l in ls],
                            widths=[100, 180, 160, 190, 70], right=set(), hl=lambda r: '>Dự<' in r[4]))
    for cid, f, cap in [e for e in R['ev'] if e[0].startswith('ky')]: rows.append(K.img('file://' + f, cap))
    bx = [e for e in R['ev'] if e[0].startswith('bx')]
    if bx: rows.append(K.h('Phụ lục C', 'Phần NPP không dự · khung đỏ = giá thấp nhất'))
    for cid, f, cap in bx: rows.append(K.img('file://' + f, cap.split(' (NPP')[0]))
    return K.doc(rows)

def name_or(s): return s or 'Không rõ'

def to_name(R):
    w = post({'action': 'botNpp', 'op': 'who', 'prov': R['pk']['city'] or R['I'].get('prov', ''), 'text': R['inv'] + ' ' + R['pk']['hospital']})
    return (w.get('to') or ['Viet Ha'])[0]

def make_pdf(title, body_html, out):
    body_html = unicodedata.normalize('NFC', body_html); title = unicodedata.normalize('NFC', title)   # 02/12/2026: tránh mất dấu
    if body_html.lstrip().startswith('<!doctype'):           # trang đầy đủ (bố cục mẫu, A4 ngang)
        hp = out[:-4] + '.html'; open(hp, 'w', encoding='utf-8').write(body_html)
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            b = p.chromium.launch(); pg = b.new_page(); pg.goto('file://' + hp); pg.pdf(path=out, format='A4', landscape=True, print_background=True, margin={'top': '10mm', 'bottom': '10mm', 'left': '9mm', 'right': '9mm'}); b.close()
        return out
    page = f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS} @page{{size:A4;margin:12mm}} h1{{font-size:15pt;color:#1F4E79;font-family:Aptos,Calibri,Arial,sans-serif;margin:0 0 10px}}</style></head><body style="margin:0"><h1>{H(title)}</h1>{body_html}</body></html>'
    hp = out[:-4] + '.html'; open(hp, 'w', encoding='utf-8').write(page)
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(); pg.goto('file://' + hp); pg.pdf(path=out, format='A4', print_background=True, margin={'top': '12mm', 'bottom': '12mm', 'left': '11mm', 'right': '11mm'}); b.close()
    return out

STAGE_LAB = {'mo': 'Biên bản mở thầu', 'ky': 'HSMT · mã MANI đáp ứng', 'kq': 'Kết quả lựa chọn nhà thầu', 'wk': 'Tổng hợp tuần', 'tb': 'Thông báo mời thầu'}
def from_name(body):
    """tên người gửi hiện trong hộp thư = (bước thầu) + bệnh viện — người dùng 28/11/2026: không để "Hệ thống Theo dõi thầu" """
    if body.get('fromName'): return body['fromName']
    hosp = re.sub(r'^\s*(Bệnh viện|BV)\s+', 'BV ', str(body.get('hosp') or '').strip())
    return (f"({STAGE_LAB.get(body.get('stage'), 'Thầu')}) {hosp}".strip())[:70]

def notify_send(body, inl, att):
    """gửi qua mmh.notify: máy chủ kiểm + tra người nhận (prep) ⇒ SMTP ⇒ ghi đã gửi (mark).
    v1.3 (28/11/2026, người dùng yêu cầu): CHỈ gửi bằng mmh.notify — lỗi SMTP ⇒ báo lỗi, KHÔNG gửi bằng mmh.product."""
    meta = {k: v for k, v in body.items() if k not in ('html', 'inl', 'att')}
    pr = post(dict(meta, op='prep'), tries=2)
    if not pr.get('ok') or pr.get('skip'):
        log('  gửi (mmh.notify):', json.dumps({k: pr.get(k) for k in ('ok', 'skip', 'error', 'code') if pr.get(k)}, ensure_ascii=False)); return pr
    subj = ('[Xem trước] ' if pr.get('preview') else '[Thử] ' if pr.get('test') else '') + body['subject']
    rep = pr.get('reply') or {}
    if rep.get('subject'): subj = 'Re: ' + rep['subject']
    try:
        mid = NM.send(pr['to'], pr.get('cc') or [], subj, body['html'], inline=inl, attach=att, reply_id=rep.get('msgId') or '', name=from_name(body))
    except Exception as e:
        r = {'ok': False, 'via': 'mmh.notify', 'error': 'SMTP mmh.notify lỗi: ' + str(e)[:300]}
        log('  gửi:', json.dumps(r, ensure_ascii=False)); FAIL.append(body.get('no') or body.get('wk')); return r
    mk = post(dict(meta, op='mark', msgId=mid, subject=body['subject'], replied=1 if rep.get('msgId') else ''), tries=3)
    r = {'ok': True, 'via': 'mmh.notify', 'stage': pr.get('stage'), 'to': ', '.join(pr.get('toNames') or []), 'cc': ', '.join(pr.get('ccNames') or []), 'replied': bool(rep.get('msgId')), 'mark': mk.get('ok')}
    log('  gửi:', json.dumps(r, ensure_ascii=False)); return r

def vi_check(*txt):
    """02/12/2026 người dùng: không gửi sai chính tả — sau NFC không còn dấu rời, ký tự hỏng, chữ 'Phần' lẫn 'Lô'"""
    bad = []
    for t in txt:
        t = unicodedata.normalize('NFC', t or '')
        t = re.sub(r'<[^>]+>', ' ', t)
        if re.search(r'[\u0300-\u036f]', t): bad.append('còn dấu tổ hợp rời')
        if '\ufffd' in t: bad.append('có ký tự hỏng (�)')
        for w in re.findall(r'\b(?:thau|gia thap|nha thau|kha nang|trung thau|ket luan|nhan dinh)\b', t.lower()): bad.append('chữ thiếu dấu: ' + w)
    return sorted(set(bad))

def send(no, stage, subject, html_body, inl, att, R, noKy=False, fw='', extra=None):
    b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
    body = {'action': 'botNpp', 'op': 'send', 'no': no, 'stage': stage, 'subject': subject, 'html': html_body,   # 01/12/2026: thân thư dựng bằng mailkit (mọi kiểu chữ inline — Gmail / Outlook giống nhau)
            'inl': [{'cid': c, 'name': os.path.basename(f), 'mime': 'image/jpeg', 'b64': b64(f)} for c, f, _ in inl],
            'att': [{'name': os.path.basename(a), 'mime': 'application/pdf', 'b64': b64(a)} for a in att],
            'prov': R['pk']['city'] or R['I'].get('prov', ''), 'text': R['inv'] + ' ' + R['pk']['hospital'], 'mode': 'live' if MODE in ('live', 'test') else 'preview', 'hosp': R['pk']['hospital'] or R['inv']}
    if fw: body['fw'] = fw              # 30/11/2026: gói Sales tự theo dõi ⇒ chỉ gửi người tích (trạng thái NPPF_<số>_<fw>)
    if extra: body.update(extra)
    if MODE == 'test': body['testTo'] = TEST_TO
    if noKy and stage == 'mo': body['noKy'] = 1
    if FORCE and ONLY: body['force'] = 1
    subject, html_body = unicodedata.normalize('NFC', subject), unicodedata.normalize('NFC', html_body)
    body['subject'], body['html'] = subject, html_body
    chk = vi_check(subject, html_body)
    if chk: log('  CẢNH BÁO chính tả:', '; '.join(chk))
    if MODE == 'dry': log('  (dry) không gửi:', subject, '· người tích ' + fw if fw else ''); return {'ok': True, 'dry': True}
    if not NM.ready():                               # v1.3: chỉ mmh.notify — thiếu secret NOTIFY_SMTP_PASS ⇒ không gửi
        log('  KHÔNG gửi: thiếu NOTIFY_SMTP_USER / NOTIFY_SMTP_PASS (hộp thư mmh.notify).'); FAIL.append(no); return {'ok': False, 'error': 'thiếu mmh.notify'}
    return notify_send(body, [(c, f) for c, f, _ in inl], att)

def lots_key(code): return re.sub(r'[^a-z0-9]', '', nk(code))

def run_mo(pk, hits, stage='mo', fws=None):
    """fws = [(fw, pic)] người tích (gói Sales tự theo dõi) — mỗi người 1 email riêng, cùng nội dung"""
    R, why = build_mo(pk, hits)
    if not R: log('  bỏ qua:', why); return False
    if stage == 'ky' and not R['kytxt']: log('  HSMT chưa đọc được ⇒ chưa gửi thư bổ sung'); return False
    subj = f"[Thầu] Mở thầu gói thầu – {R['inv'][:80]} – {pk['no']}"
    pdf = make_pdf(f"Mở thầu · {R['inv']} · {pk['no']}", html_mo(R, True, stage), os.path.join(WORK, pk['no'], f"{pk['no']} - Phan tich mo thau.pdf"))
    shutil.copy(pdf, os.path.join(OUTD, os.path.basename(pdf)))
    # phần liên quan + doanh số MMH ước tính từng phần (thư kết quả dùng lại để tính doanh số thực tế)
    lots = [[lots_key(v['lot']['code']), round(v['mmh']), v['lot'].get('who') or '', v['lot']['bids'][v['lot']['mine']]['name'][:80]] for v in R['val']][:30]   # [3] = tên nhà thầu NPP dự (liên danh / ủy quyền)
    lots += [[lots_key(l['code']), 0, ''] for l in R['rel'] if l['mine'] < 0][:max(0, 40 - len(lots))]
    extra = {'lots': json.dumps(lots, ensure_ascii=False), 'none': '' if R['val'] else 1}
    ok = False
    for fw, pic in (fws or [('', '')]):
        who = pic or to_name(R)
        bodyE = html_mo(R, False, stage, who, fw)
        open(os.path.join(OUTD, pk['no'] + (f' - {fw}' if fw else '') + ' - email.html'), 'w', encoding='utf-8').write(K.page(bodyE, subj))
        r = send(pk['no'], stage, subj, bodyE, [], [pdf], R, noKy=not R['kytxt'], fw=fw, extra=extra if stage == 'mo' else None)   # 01/12/2026: ảnh bằng chứng chỉ ở PDF
        ok = ok or bool(r.get('ok'))
    return ok

def run_kq(pk, hits, st, fws=None):
    """NPP: phần NPP dự · trúng / không trúng + lý do. Gói Sales tự theo dõi (fws): phần MMH NPP dự + phần liên quan đã lưu lúc mở thầu,
    nhà thầu trúng, lý do NPP / đại lý MMH trượt, doanh số MMH thực tế (= ước tính lúc mở thầu của các phần NPP MMH trúng)."""
    k = post({'action': 'botNpp', 'op': 'kq', 'no': pk['no']})
    if not k.get('ok') or not k.get('hasKq') or not k.get('lots'): log('  chưa có kết quả'); return False
    fol = bool(fws)
    npre = NPP_ANY if fol else NPPRE[pk['npp']]
    saved = {}
    for x in ((st.get('mo') or {}).get('lots') or []):
        if isinstance(x, list) and x: saved[x[0]] = x
    rows = []; won = []; mmh = 0
    for lot, ents in k['lots'].items():
        if lot.startswith('n:'): continue
        sv = saved.get(lots_key(lot)) or []
        mine_e = [e for e in ents if re.search(npre, nk(e[0])) or (len(sv) > 3 and sv[3] and nk(e[0]) == nk(sv[3]))]
        if not mine_e and not (fol and lots_key(lot) in saved): continue
        w = [e for e in ents if e[3]]
        me = mine_e[0] if mine_e else None
        if me and me[3]:
            won.append((lot, me)); mmh += (saved.get(lots_key(lot)) or [0, 0])[1] or 0
        res = (K.color('TRÚNG', 'ok') if me[3] else K.color('Không trúng', 'bad')) if me else K.mute('Không dự')
        who_l = (npp_of(me[0]) if fol else pk['npp']) if me else ''
        rows.append([lot.upper(), '<br>'.join(H(e[0][:50]) + f' — {vnd(e[1])} đ' for e in w) or 'Không rõ', (H(who_l) + '<br>' if fol and who_l else '') + res, H(me[2]) if me and not me[3] else ''])
    if not rows: log('  kết quả chưa có phần liên quan'); return False
    R = {'pk': pk, 'I': {}, 'inv': pk['hospital'], 'name': pk['tender']}
    kd = dparse(k.get('kqDate')) or datetime.date.today()
    dur = months(str(pk.get('dur') or ''), 12); start = add_month(kd, 1)
    tw = sum(e[1] for _, e in won); fy, rem, cw, fy2, nw = fy_split(tw, start, dur) if tw else (0, 0, 0, 0, 0)
    _, _, cm, _, _ = fy_split(mmh, start, dur) if mmh else (0, 0, 0, 0, 0)
    nlab = (', '.join(sorted({npp_of(e[0]) for _, e in won})) if fol else pk['npp'])
    anyme = any('Không dự' not in r[2] for r in rows)
    if won:
        head = f"<b>{H(nlab)} trúng {len(won)}/{len(rows)} phần</b> · giá trị trúng <b>{usd(tw)}</b>"
    elif fol and not anyme: head = '<b>Các nhà phân phối và đại lý của MMH không tham dự gói thầu này.</b>'
    else: head = f"<b>{H(nlab or 'NPP của MMH')} không trúng phần nào.</b>"
    src = K.links([(f.get('kind') or f.get('name'), f.get('url')) for f in k.get('files', []) if re.search(r'kết quả|danh sách', (f.get('kind') or '') + (f.get('name') or ''), re.I)])
    def core_rows(who):
        r = []
        if who: r.append(K.p(f'Dear {H(who)},'))
        r.append(K.p(f"Hệ thống Theo dõi thầu thông báo gói thầu tại <b>{H(pk['hospital'])}</b> đã có kết quả lựa chọn nhà thầu"
                     + (f" ngày <b>{kd.strftime('%d/%m/%Y')}</b>" if k.get('kqDate') else '') + f": {head}."))
        r.append(K.h(1, 'Kết quả'))
        kvp = [('Chủ đầu tư', H(pk['hospital'])), ('Gói thầu', H(pk['tender'] or '') + f'<br>{K.mute("TBMT " + pk["no"])}'), ('Kết quả', head)]
        if won: kvp.append((f'Giá trị trong FY{fy}', f'<b>{usd(cw)}</b> · hợp đồng {dur} tháng từ {start.strftime("%m/%Y")}'))
        if mmh: kvp.append(('Doanh số MMH ước tính', f'<b>{usd(mmh / dur)}/tháng</b> · trong FY{fy} <b>{usd(cm)}</b>'))
        elif won: kvp.append(('Doanh số MMH ước tính', 'Chưa đủ dữ liệu (chưa có mã NPP chào)'))
        if src: kvp.append(('Tài liệu', src))
        r.append(K.kv(kvp))
        r.append(K.h(2, 'Chi tiết từng phần'))
        r.append(K.table(['Phần', 'Nhà thầu trúng · giá trúng', 'NPP / đại lý MMH' if fol else pk['npp'], 'Lý do không trúng'], rows, widths=[120, 260, 130, 190], right=set(),
                         hl=lambda x: 'TRÚNG' in x[2]))
        r.append(K.sign())
        return r
    core = K.doc(core_rows(''))
    d = os.path.join(WORK, pk['no']); os.makedirs(d, exist_ok=True)
    pdf = make_pdf(f"Kết quả · {pk['hospital']} · {pk['no']}", core, os.path.join(d, f"{pk['no']} - Ket qua.pdf"))
    shutil.copy(pdf, os.path.join(OUTD, os.path.basename(pdf)))
    ok = False
    for fw, pic in (fws or [('', '')]):
        b = K.doc(core_rows(pic or to_name(R)))
        r = send(pk['no'], 'kq', f"[Thầu] Kết quả gói thầu – {pk['hospital'][:80]} – {pk['no']}", b, [], [pdf], R, fw=fw)
        ok = ok or bool(r.get('ok'))
    return ok

OUTD = os.path.join(REPO, 'npp-out'); os.makedirs(OUTD, exist_ok=True)

def main():
    if not KEY: log('Thiếu WT_BOT_KEY'); sys.exit(1)
    P = load_npp()
    if ONLY: P = {k: v for k, v in P.items() if k in ONLY}
    sw = os.environ.get('NPP_SWITCH') or ''
    if MODE == 'plan' and sw in ('on', 'off'):           # bật / tắt gửi thật (Script Property NPPM_ON)
        r = post({'action': 'botNpp', 'op': sw}); log(f'Gửi thật: {"BẬT" if r.get("on") else "TẮT"}', '' if r.get('ok') else r.get('error'))
    st = post({'action': 'botNpp', 'op': 'state'}); S = st.get('state') or {}
    log(f'Gói NPP Pending: {len(P)} · đã gửi: {len(S)} · gửi thật: {"bật" if st.get("on") else "tắt"}')
    # 30/11/2026: gói Sales tự tích "Theo dõi gói này đến khi có kết quả" (MMH_WatchFollow.gs)
    fr = post({'action': 'botNpp', 'op': 'follows'}, tries=2)
    FP = {}
    for x in (fr.get('items') or []) if fr.get('ok') else []:
        no = bare(x.get('no'))
        if not re.match(r'^IB\d{8,12}$', no) or (ONLY and no not in ONLY) or not x.get('who'): continue
        FP[no] = {'no': no, 'npp': '', 'hospital': x.get('inv') or '', 'city': x.get('prov') or '', 'tender': x.get('name') or '', 'items': [], 'pending': True,
                  'dur': None, 'follow': True, 'who': [(w['fw'], w.get('pic') or w['fw']) for w in x['who']]}
    # 01/12/2026 (người dùng: tránh trùng email): gói NPP mà người tích đã là To / CC thư NPP của gói ⇒ không gửi thêm thư theo dõi
    for no in [k for k in FP if k in P]:
        w = post({'action': 'botNpp', 'op': 'who', 'prov': P[no]['city'] or FP[no]['city'], 'text': P[no]['hospital'] or FP[no]['hospital']}, tries=2)
        if not w.get('ok'): continue
        got = {str(x).lower() for x in (w.get('to') or []) + (w.get('cc') or [])}
        keep = [x for x in FP[no]['who'] if str(x[1]).lower() not in got]
        if len(keep) < len(FP[no]['who']):
            log(f'  {no}: gói NPP — {", ".join(x[1] for x in FP[no]["who"] if x not in keep)} đã nhận thư NPP ⇒ không gửi thư theo dõi riêng')
        if keep: FP[no]['who'] = keep
        else: del FP[no]
    FS = st.get('fstate') or {}
    log(f'Gói Sales tự theo dõi: {len(FP)} · người tích: {sum(len(v["who"]) for v in FP.values())}')
    H = load_hits(set(P) | set(FP))
    todo = []
    for no, pk in sorted(P.items()):
        tgt = os.environ.get('NPP_TARGET') if MODE == 'plan' else MODE
        s = (S.get('_test', {}) if tgt == 'test' else S).get(no, {}); files = [f for h in H.get(no, []) for f in h.get('files', [])]
        has_bb = bool(pick(files, r'biên bản mở thầu') and pick(files, r'nhà thầu tham dự'))
        has_ky = bool(pick(files, r'yêu cầu về kỹ thuật|chương v\b|chuong v|yeu cau ky thuat'))
        has_tb = bool(pick(files, r'thông báo mời thầu'))
        if tgt not in ('live', 'test') or 'mo' not in s or (FORCE and ONLY):
            if has_bb: todo.append((no, 'mo'))
            else: todo.append((no, 'queue'))
            # v1.4: tải ƯU TIÊN tài liệu còn thiếu (TBMT, HSMT Chương V, biên bản mở thầu)
            w = [x for x, ok in (('tbmt', has_tb), ('hsmt', has_ky), ('mo', has_bb)) if not ok]
            if w: QUEUE.append((no, w, 6))
        else:
            if (s.get('mo') or {}).get('noKy') and 'ky' not in s:      # v1.6: thư mở thầu gửi khi chưa có HSMT ⇒ HSMT về thì gửi bổ sung
                if has_ky: todo.append((no, 'ky'))
                else: QUEUE.append((no, ['hsmt'], 6))
        if tgt in ('live', 'test') and 'mo' in s and not (FORCE and ONLY) and 'kq' not in s:
            has_kq = any(re.search(r'danh sách nhà thầu', f.get('kind', '') + ' ' + f.get('name', ''), re.I) for f in files)
            # 29/11/2026: chỉ kiểm kết quả khi đã tải Danh sách nhà thầu, hoặc 1 lần / ngày lượt 18h (sau bản tin 17h) / khi chọn tay số TBMT —
            # trước đây lượt nào cũng kiểm lại mọi gói chưa có kết quả (~30 giây / gói, cài cả bộ công cụ PDF) dù không có dữ liệu mới
            if has_kq or ONLY or VN_HOUR == 18: todo.append((no, 'kq'))
            if not has_kq:
                QUEUE.append((no, ['kq', 'nt', 'hh'], 12))     # kết quả chưa đăng thì 12 giờ mới thử lại
    todo = [(no, t, None) for no, t in todo]
    tgt = os.environ.get('NPP_TARGET') if MODE == 'plan' else MODE
    for no, pk in sorted(FP.items()):                  # gói Sales tự theo dõi: mỗi người tích 1 trạng thái riêng
        fst = FS.get(('T:' if tgt == 'test' else '') + no) or {}
        files = [f for h in H.get(no, []) for f in h.get('files', [])]
        has_bb = bool(pick(files, r'biên bản mở thầu') and pick(files, r'nhà thầu tham dự'))
        has_ky = bool(pick(files, r'yêu cầu về kỹ thuật|chương v\b|chuong v|yeu cau ky thuat'))
        has_tb = bool(pick(files, r'thông báo mời thầu'))
        has_kq = any(re.search(r'danh sách nhà thầu', f.get('kind', '') + ' ' + f.get('name', ''), re.I) for f in files)
        live = tgt in ('live', 'test')
        w_mo = [w for w in pk['who'] if not live or 'mo' not in (fst.get(w[0]) or {}) or (FORCE and ONLY)]
        w_ky = [w for w in pk['who'] if live and w not in w_mo and ((fst.get(w[0]) or {}).get('mo') or {}).get('noKy') and 'ky' not in (fst.get(w[0]) or {})]
        w_kq = [w for w in pk['who'] if live and w not in w_mo and 'kq' not in (fst.get(w[0]) or {})]
        if w_mo:
            todo.append((no, 'mo' if has_bb else 'queue', w_mo))
            miss = [x for x, ok in (('tbmt', has_tb), ('hsmt', has_ky), ('mo', has_bb)) if not ok]
            if miss: QUEUE.append((no, miss, 6))
        if w_ky:
            if has_ky: todo.append((no, 'ky', w_ky))
            else: QUEUE.append((no, ['hsmt'], 6))
        if w_kq:
            if has_kq or ONLY or VN_HOUR == 18: todo.append((no, 'kq', w_kq))
            if not has_kq: QUEUE.append((no, ['kq', 'nt', 'hh'], 12))
    need = sum(1 for _, t, _ in todo if t in ('mo', 'kq', 'ky'))
    if (MODE == 'live' or os.environ.get('NPP_TARGET') == 'live') and not st.get('on'):
        log('Gửi thật đang TẮT (botNpp op=on để bật) ⇒ chỉ đặt tải hồ sơ còn thiếu.'); need = 0
        if MODE == 'live': todo = [x for x in todo if x[1] == 'queue']
    log('Việc:', ', '.join(f'{n}:{t}' + (f'[theo dõi: {",".join(w[1] for w in fw)}]' if fw else '') for n, t, fw in todo) or '(không có)')
    if MODE == 'plan':
        go = os.environ.get('GITHUB_OUTPUT')
        if go: open(go, 'a').write(f'need={1 if need else 0}\n')
        nq = 0
        for no, w, hold in QUEUE:          # v1.4: gói NPP lên ĐẦU hàng đợi tải (info.pri = -1)
            q = {'action': 'botNpp', 'op': 'queue', 'no': no, 'want': ','.join(w), 'hold': hold}
            if ONLY: q.update(pri=-2, force=1)   # gói chọn tay (ô tbmt) ⇒ tải trước cả các gói NPP khác, đặt lại ngay
            r = post(q, tries=2)
            log(f'  {no}: tải ưu tiên {",".join(w)} →', r.get('why') or r.get('error'))
            if r.get('queued'): nq += 1
        if go: open(go, 'a').write(f'queued={nq}\n')
        return
    if MODE in ('live', 'test', 'preview') and not NM.ready():
        log('LỖI: thiếu hộp thư mmh.notify (NOTIFY_SMTP_USER / secret NOTIFY_SMTP_PASS) ⇒ không gửi email nào.'); sys.exit(1)
    MAXN = int(os.environ.get('NPP_MAX') or (99 if MODE in ('live', 'test') or ONLY else 1)); done = 0
    for no, t, fws in todo:
        if t == 'queue': continue   # bước plan đã đặt tải
        if done >= MAXN: continue
        done += 1
        pk = FP[no] if fws else P[no]
        log(f'== {no} ({"theo dõi: " + ", ".join(w[1] for w in fws) if fws else pk["npp"]}, {pk["hospital"]}) · {t}')
        try:
            if t in ('mo', 'ky'): run_mo(pk, H.get(no, []), t, fws=fws)
            elif fws:
                fst = FS.get(('T:' if MODE == 'test' else '') + no) or {}
                st0 = next((fst[w[0]] for w in fws if (fst.get(w[0]) or {}).get('mo')), {})
                run_kq(pk, H.get(no, []), st0, fws=fws)
            else: run_kq(pk, H.get(no, []), (S.get('_test', {}) if MODE == 'test' else S).get(no, {}))
        except Exception as e:
            import traceback; log('  LỖI:', e); traceback.print_exc()
    open(os.path.join(OUTD, 'log.txt'), 'w', encoding='utf-8').write('\n'.join(LOG))
    if FAIL: log('Gửi lỗi:', ', '.join(map(str, FAIL))); sys.exit(1)

if __name__ == '__main__': main()
