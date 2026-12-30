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
import revsum as RS   # 22/12/2026: bảng doanh số từ thầu đầu thư kết quả
import brandstd as BS  # 22/12/2026: tên hãng chuẩn hoá (cùng bảng với kho thị trường)
import lamro as LR   # 26/12/2026: nhãn "Có n yêu cầu làm rõ HSMT"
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
if MODE == 'live' and not 7 <= VN_HOUR < 22 and os.environ.get('NPP_NIGHT') != '1':
    MODE = 'plan'      # 10/12/2026: bot tải hồ sơ chạy 24/7 ⇒ đêm chỉ đặt tải, email mở thầu / kết quả để sáng mới gửi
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
        t0 = time.time()
        try:
            req = urllib.request.Request(URL, data=data, headers={'Content-Type': 'application/json'})
            t = urllib.request.urlopen(req, timeout=timeout).read().decode('utf-8', 'replace')
            if time.time() - t0 > 20: log(f"  {body.get('action')} {body.get('op', '')}: {time.time() - t0:.0f}s")     # 26/12/2026: biết lượt nào chờ lâu
            try: return json.loads(t)
            except Exception: log('Phản hồi không phải JSON:', t[:200])
        except Exception as e: log('Lỗi mạng:', body.get('action'), body.get('op', ''), f'{time.time() - t0:.0f}s', e)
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
def usd(v): return '$' + f"{v/RATE:,.0f}".replace(',', '.')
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
        P[code.upper()] = {'max': int(mx) / int(pack), 'pub': int(pub) / int(pack), 'pubBox': int(pub), 'pack': int(pack)}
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

MAT = [('polypropylene', ['polypropylene', 'prolene']), ('nylon', ['nylon', 'polyamide', 'polyamid']), ('pga', ['polyglactin', 'polyglycolic', 'polyglicolic', 'polyglycolid', 'pga', 'vicryl', 'axit polyglycolic']),
       ('polyester', ['polyester']), ('silk', ['silk', 'lua tu nhien', 'chi lua'])]
def _ghim_re():
    """tên gọi kìm đính da: đọc thẳng quy tắc NG-MANIPLER của tender-info (1 nguồn, không chép lại)"""
    try:
        s = open(os.path.join(REPO, 'backends/tender-info/MMH_WatchSuspect.gs'), encoding='utf-8').read()
        return re.compile(json.loads(re.search(r'^  (\["NG-MANIPLER", "ten", ".*"\]),$', s, re.M).group(1))[2])
    except Exception: return None
GHIM_RE = _ghim_re()
def lot_type(name):
    t = nk(name)
    if re.search(r'\bdao\b|knife|keratome|\bmvr\b|crescent', t): return 'dao'
    if re.search(r'\bchi (khau|phau thuat|khong tieu|tieu|nylon|polypro|pga|polyglact|polyester|lua|silk)|\bsuture', t): return 'chi'
    if re.search(r'bang dan|noi soi|luoi|thoat vi|cat noi|tieu hoa|tri\b|mach mau', t) and not re.search(r'ghim (khau )?da|dinh da|manipler|skin', t): pass   # 03/12/2026: ghim nội soi / băng đạn ≠ ghim da
    elif re.search(r'ghim (khau )?da|dap ghim da|kim dinh da|kim bam da|dinh da|manipler|skin stapler|ghim khau (vet mo|ngoai da)', t): return 'ghim'
    # 25/12/2026: "ghim đóng da", "kẹp da (stapler)", "kềm bấm khâu da"… (xét chữ có dấu; dụng cụ tháo ghim không đối chiếu mã kìm)
    elif GHIM_RE and GHIM_RE.search(unicodedata.normalize('NFC', str(name or '')).lower()) and not re.search(r'thao (ghim|kep)|go ghim|remover|kim khau', t): return 'ghim'
    if re.search(r'(kim|kep|panh) (vi phau|boc mang)|micro ?forcep', t): return 'kim'
    if re.search(r'moc mo (vung )?be|trabecul', t): return 'moc'
    # 30/11/2026: nhóm nha khoa (gói Sales tự theo dõi) — chỉ để gom nhóm / lọc phần liên quan, không đối chiếu mã
    # 03/12/2026: côn gutta / côn giấy "dùng cho trâm" không phải trâm; "niti" phải là nguyên từ (Infiniti ≠ NiTi)
    if re.search(r'\bcon (gutta|giay|tram)|gutta ?percha|paper point|\bcone\b|tram bit|vat lieu tram|tram rang|tram (tam|vinh vien)', t): return ''
    if re.search(r'\btram\b.*(noi nha|ong tuy|tay|may|file)|\b[khr] ?-?files?\b|reamer|broach|tram gai|\bniti\b', t): return 'tram'
    if re.search(r'mui khoan|\bburs?\b|dia ?-?bur', t): return 'khoan'
    if re.search(r'composite|\bbond\b|keo dan (nha|rang)|tay trang rang|bleach', t): return 'mmg'
    return ''

GROUP = {'dao': 'Dao phẫu thuật nhãn khoa', 'chi': 'Chỉ khâu nhãn khoa', 'ghim': 'Ghim da (Manipler)', 'kim': 'Kìm vi phẫu', 'moc': 'Móc mở vùng bè',
         'tram': 'Trâm nội nha', 'khoan': 'Mũi khoan nha khoa', 'mmg': 'Composite, keo dán, tẩy trắng'}
GORDER = list(GROUP.values()) + ['Khác']
# 03/12/2026: phần NPP KHÔNG dự chỉ xét đúng ngành hàng NPP phân phối (Hùng Vĩ / iCare = nhãn khoa · ngoại khoa; đại lý nha khoa = nha khoa)
LINE = {'Hùng Vĩ': {'dao', 'chi', 'ghim', 'kim', 'moc'}, 'iCare': {'dao', 'chi', 'ghim', 'kim', 'moc'}}
LINE_DENT = {'tram', 'khoan', 'mmg'}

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
    if lt == 'khoan':   # 03/12/2026: mũi khoan chỉnh hình / khoan xương / khoan vít không phải hàng MANI nha khoa
        if re.search(r'chinh hinh|xuong|\bvit\b|so nao|ngan dai|mini|phau thuat than kinh|ngoai khoa', t): return False
        return bool(re.search(r'nha khoa|\brang\b|kim cuong|carbide|\bfg\b|\bra\b|dia ?-?bur|noi nha|tay khoan', t)) or bool(re.search(r'rang ham mat|nha khoa', nk(inv)))
    if lt == 'tram': return bool(re.search(r'noi nha|ong tuy|\b[khr] ?-?files?\b|reamer|tram gai|niti|tram (tay|may)', t))
    return lt in ('ghim', 'kim', 'moc', 'mmg')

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
    both = str(lot_name or '') + ' ' + str(spec or '')
    # 03/12/2026: bỏ "gập góc 45 độ" (góc gập cán của dao rạch) + vị trí vạch đánh dấu ("đánh dấu tại 1.5mm và 2.0 mm") — không phải cỡ / góc lưỡi
    both = re.sub(r'(g[ậa]p\s*g[óo]c|g[óo]c\s*g[ậa]p|b[ẻe]\s*g[óo]c)\s*\d{1,2}\s*(°|độ|do)', ' ', both, flags=re.I)
    both = re.sub(r'(đánh dấu|danh dau|vạch|vach)(?:(?!\.\s|;|\n).){0,90}', ' ', both, flags=re.I)
    t = nk(both); tl = both.lower().replace(',', '.'); tn = nk(lot_name)
    # tên phần quyết định trước (vd. "Dao mổ phaco 2.8 mm" = dao rạch dù thông số có số độ), rồi mới đến thông số
    if re.search(r'\bmvr\b|\b(19|20|21|23|24|25|27) ?g(a|auge)?\b', tn): fam = 'mvr'
    elif re.search(r'luoi liem|crescent', tn): fam = 'liem'
    elif re.search(r'phaco|slit|keratome|\brach\b', tn) and re.search(r'\d[.,]\d{1,2} ?mm', str(lot_name).lower() + ' ' + tl): fam = 'rach'
    elif re.search(r'(15|22[.,]?5|30|45) ?(do|°)|stab|luoi thang|chich', tn): fam = 'thang'
    else:
        fam = ('mvr' if re.search(r'\bmvr\b|\b(19|20|21|23|24|25|27) ?g(a|auge)?\b', t) else 'liem' if re.search(r'luoi liem|crescent', t) else 'cung' if re.search(r'cung mac', t) and not re.search(r'giac mac', t) else
               'thang' if re.search(r'(15|22[.,]?5|30|45) ?(do|°)|stab|luoi thang|chich', t) and not re.search(r'\brach\b.*\d[.,]\d+ ?mm', t) else 'rach' if re.search(r'\brach\b|slit|keratome|giac mac|phaco', t) else '')
    if fam == 'rach' and re.search(r'luoi thang', t): fam = 'rachT'
    R = {'fam': fam, 'mm': sorted({_f(x) for x in re.findall(r'(\d[.]\d{1,2})\s*mm', tl) if 0.7 <= _f(x) <= 6}),
         'deg': sorted({_f(x) for x in re.findall(r'(\d{1,2}(?:\.\d)?)\s*(?:°|độ|do\b)', tl) if _f(x) in (0, 15, 22.5, 22, 30, 45)}),
         'g': sorted({int(x) for x in re.findall(r'\b(19|20|21|23|24|25|27)\s?g(?:a|auge)?\b', t)}),
         'safe': bool(re.search(r'an toan|nap (chan|bao ve)', t)), 'curve': bool(re.search(r'luoi (dao )?cong|dao cong|\bcong (len|xuong)|bevel', t) and fam == 'rach'), 'short': bool(re.search(r'dau ngan', t))}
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
    # 03/12/2026: chỉ loại khi HSMT YÊU CẦU mà mã không có (HSMT không nêu đầu ngắn / nắp an toàn ⇒ bản có hay không đều đáp ứng); lưỡi cong vẫn phải đúng loại
    if R['safe'] and not k['safe']: return False, 'nắp an toàn'
    if R['curve'] != k['curve']: return False, 'lưỡi cong'
    if R['short'] and not k['short']: return False, 'đầu ngắn'
    return True, ''
def knife_basis(R):
    lab = {'mvr': 'MVR', 'liem': 'lưỡi liềm', 'cung': 'củng mạc', 'thang': 'lưỡi thẳng', 'rach': 'dao rạch', 'rachT': 'dao rạch lưỡi thẳng'}.get(R['fam'], '')
    return [x for x in [lab, ', '.join('%gG' % g for g in R['g']), ', '.join('%g mm' % m for m in R['mm']), ', '.join('%g°' % d for d in R['deg']),
                        'nắp an toàn' if R['safe'] else '', 'lưỡi cong' if R['curve'] else '', 'đầu ngắn' if R['short'] else ''] if x]

def mani_match(ltype, lot_name, spec):
    """⇒ {'codes': mã đáp ứng, 'basis': thông số HSMT đã đối chiếu, 'why': lý do không có mã, 'check': hàm kiểm 1 mã}"""
    lot_name, spec = str(lot_name or '').replace('°', ' độ '), str(spec or '').replace('°', ' độ ')     # 25/12/2026: "góc 15°" = "15 độ"
    if not spec.strip(): return {'codes': [], 'basis': [], 'why': 'Chưa đọc được yêu cầu kỹ thuật của phần này trong HSMT', 'check': lambda c: None}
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
def load_npp(full=False):
    """gói có số TBMT trong file thầu NPP. full=True ⇒ mọi gói (kể cả NPP đã tự ghi Win / Fail) — để gửi thư kết quả cho gói đã gửi thư mở thầu"""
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
            P['items'].append({'code': str(r.get('pcode') or '').strip(), 'qty': num(r.get('qty')), 'price': num(r.get('price')), 'unit': r.get('unit') or '',
                               'note': str(r.get('note') or '').strip()[:300]})
    return out if full else {k: v for k, v in out.items() if v['pending']}


def pending_now(S=None, P=None):
    """21/12/2026 — MỘT NGUỒN cho "gói NPP đang dự, chưa có kết quả" ở mọi email (mở thầu / kết quả, email sáng, tổng hợp tuần, tổng hợp NPP):
    gói có số TBMT trong file thầu NPP còn ghi Pending VÀ hệ thống chưa gửi thư kết quả. Kết quả đã đăng trên muasamcong ⇒ thư kết quả được gửi
    ⇒ gói không còn "đang dự" dù NPP chưa sửa file. S = trạng thái thư (botNpp op=state), không truyền thì tự hỏi máy chủ."""
    if P is None: P = load_npp()
    if S is None:
        try: S = post({'action': 'botNpp', 'op': 'state'}).get('state') or {}
        except Exception as e: log('  không đọc được trạng thái thư:', e); S = {}
    return {no: pk for no, pk in P.items() if 'kq' not in (S.get(no) or {})}

# ───────────── hồ sơ đã tải
def load_hits(want):
    """26/12/2026: gửi danh sách số gói ⇒ máy chủ lọc, 1 lần gọi (flt = 1). Trước đây lật hết ~18.000 dòng GÓI TÌM THẤY, mỗi trang máy chủ đọc lại cả sheet"""
    H, off = {}, 0; want = {bare(x) for x in want if x}
    if not want: return H
    while True:
        r = post({'action': 'botTT57', 'op': 'hits', 'off': off, 'n': 3000, 'nos': ','.join(sorted(want))})
        if not r.get('ok'): log('Lỗi đọc danh sách gói:', r.get('error')); break
        for h in r['hits']:
            b = bare(h['no'])
            if b in want: H.setdefault(b, []).append(h)
        if not r.get('next'): break
        off = r['next']
    return H

# 22/12/2026 (người dùng: "đưa nguồn thành hyperlink ngay ở gói thầu để bấm được"): tên bệnh viện / gói thầu / mặt hàng trong email = link mở thẳng file dữ liệu của gói
# (Google Sheet Danh sách hàng hóa · Danh sách nhà thầu · Nhà thầu tham dự; chưa có ⇒ TBMT / trang gói muasamcong). Link file của gói không đổi, khác số dòng trong file tổng.
PKPAT = {'hh': [r'danh sách hàng h[oó][aá]', r'danh sách nhà thầu', r'kết quả lựa chọn|kqlcnt'], 'nt': [r'danh sách nhà thầu', r'nhà thầu tham dự', r'kết quả lựa chọn|kqlcnt'],
         'mo': [r'nhà thầu tham dự', r'biên bản mở thầu', r'yêu cầu (về )?kỹ thuật|chương v\b|hồ sơ mời thầu|hsmt', r'thông báo mời thầu|tbmt']}
def pk_url(hits, kind='hh'):
    fs = [f for h in hits or [] for f in (h.get('files') or []) if f.get('url')]
    for pt in PKPAT[kind]:
        for f in fs:
            if re.search(pt, unicodedata.normalize('NFC', (f.get('kind') or '') + ' ' + (f.get('name') or '')), re.I): return f['url']
    return next((h['url'] for h in hits or [] if h.get('url')), '') or (fs[0]['url'] if fs else '')
def lk(url, html): return f'<a href="{H(url)}" style="color:#1F4E79">{html}</a>' if url and html else html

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
    hr = next((i for i, row in enumerate(V[:15]) if any('nhà thầu' in c.lower() for c in row) and any('giá dự thầu' in c.lower() for c in row)), -1)
    if hr < 0:
        log('  bảng nhà thầu: không thấy dòng tiêu đề · ' + ' / '.join(' | '.join(c[:30] for c in row[:8]) for row in V[:5])[:600]); return []
    h = V[hr]
    def col(*ks, no=None):
        for i, c in enumerate(h):
            if any(k in c for k in ks) and not (no and no in c): return i
        return -1
    cC, cN, cB, cBid, cAfter = col('Mã phần'), col('Tên phần'), col('Tên nhà thầu'), col('Giá dự thầu', no='sau'), col('sau giảm')
    if cB < 0: cB = col('nhà thầu', 'Nhà thầu')
    lots, cur = [], None
    if cC < 0:   # 03/12/2026: gói KHÔNG chia phần ⇒ bảng không có cột Mã phần — cả gói là 1 phần
        cur = {'code': '', 'name': '', 'bids': []}; lots.append(cur)
    for row in V[hr + 1:]:
        g = lambda j: row[j].strip() if 0 <= j < len(row) else ''
        if g(cC):
            cur = {'code': g(cC), 'name': g(cN), 'bids': []}; lots.append(cur)
        if cur is not None and g(cB):
            p = num(g(cAfter)) or num(g(cBid))
            cur['bids'].append({'name': g(cB), 'price': p})
    for l in lots: l['bids'].sort(key=lambda x: x['price'] or 9e18)
    return lots

# ───────────── NPP dự trong LIÊN DANH (10/12/2026, người dùng: "HSMT đọc được phần lô chứa dao, khi mở thầu biên bản không ghi tên
# thì vẫn căn cứ các nhà thầu tham dự để đánh giá; phải xác định được liên danh mà iCare tham dự, không có thông tin thì báo Chưa xác định được")
#   jv_docs(nos)  ⇒ {số TBMT: [dòng HSMT Claude đã xác nhận: line · head (tiêu đề phần / lô gần nhất) · item · grp]} (tender-info botNpp op=board)
#   jv_eval(...)  ⇒ phần chứa hàng MMH (theo tên phần HOẶC dòng HSMT) mà biên bản không có tên NPP: nhà thầu, liên danh nào có NPP
#   Xác định liên danh CHỈ khi có bằng chứng: ghi chú file thầu NPP nêu tên liên danh / thành viên, hoặc giá dự thầu = SL × đơn giá các mã NPP chào.
#   Không có ⇒ k = -1 ("Chưa xác định được liên danh có <NPP> tham dự"), không đoán theo số liên danh.
JV_RE = re.compile(r'^\s*li[eê]n\s*danh', re.I)
_JVD = {}
def jv_docs(nos):
    want = [bare(n) for n in nos if n and bare(n) not in _JVD]
    for i in range(0, len(want), 60):
        part = want[i:i + 60]
        try: r = post({'action': 'botNpp', 'op': 'board', 'nos': ','.join(part)}, tries=2)
        except Exception as e: log('  không đọc được dòng HSMT:', e); r = {}
        D = (r or {}).get('docs') or {}
        for b in part: _JVD[b] = D.get(b) or []
    return {bare(n): _JVD.get(bare(n), []) for n in nos if n}

def jv_lot_of(d, lots):
    """dòng HSMT ⇒ phần (lô) chứa nó: mã phần PP… · tên phần trong tiêu đề · số phần (tiêu đề "Phần 4" / STT "4.11")"""
    head, line = str(d.get('head') or ''), str(d.get('line') or '')
    raw = re.sub(r'[^a-z0-9]', '', nk(head + ' ' + line))
    for l in lots:
        if l.get('code') and lots_key(l['code']) and lots_key(l['code']) in raw: return l
    hn = nk(head)
    for l in lots:
        ln = nk(l.get('name') or '')
        h2 = re.sub(r'^(phan|lo)\s*(so\s*)?\d+\s*[:.\-–]?\s*', '', hn).strip()
        if len(ln) >= 8 and hn and (ln[:30] in hn or (len(h2) >= 6 and h2[:30] in ln)): return l
    k = 0
    m = re.match(r'\s*(?:phan|lo|goi)\s*(?:so\s*)?(\d{1,2})\b', hn) or re.match(r'\s*(\d{1,2})\s*[.:]\s*[a-z]', hn)
    if m: k = int(m.group(1))
    else:
        m = re.match(r'\s*(?:\|\s*)?(\d{1,2})\s*[.,]\s*\d{1,3}\b', line)
        if m: k = int(m.group(1))
    srt = sorted([l for l in lots if l.get('code')], key=lambda l: lots_key(l['code']))
    return srt[k - 1] if 1 <= k <= len(srt) and len(srt) > 1 else None

def jv_eval(lots, items=None, note='', rx=None, docs=None, lts=None, npp=''):
    lts = set(lts or ('dao', 'chi', 'ghim', 'kim', 'moc'))
    hs = {}
    for d in docs or []:
        t = lot_type(' '.join(str(d.get(k) or '') for k in ('item', 'grp', 'line')))
        if t and t not in lts: continue
        l = jv_lot_of(d, lots)
        if l is not None: hs.setdefault(id(l), []).append(d)
    items = [i for i in (items or []) if i.get('qty')]
    tot = sum((i.get('qty') or 0) * (i.get('price') or 0) for i in items)
    singles = [(i.get('qty') or 0) * (i.get('price') or 0) for i in items]
    nn = nk(' '.join([note or ''] + [str(i.get('note') or '') for i in items]))
    out = []
    for ix, l in enumerate(lots):
        bids = [b for b in l.get('bids') or [] if b.get('name')]
        if not bids or (rx and any(re.search(rx, nk(b['name'])) for b in bids)): continue
        lt = lot_type(l.get('name') or ''); H_ = hs.get(id(l)) or []
        if not (lt in lts or H_): continue
        cands = [i for i, b in enumerate(bids) if JV_RE.match(b['name'])]
        k, how = -1, ''
        for i in cands:   # 1) ghi chú file thầu NPP nêu tên liên danh / thành viên
            core = re.sub(r'^lien danh\s*', '', nk(bids[i]['name'])).strip()
            if len(core) >= 6 and nn and ((len(core) >= 12 and core in nn) or ('lien danh ' + core) in nn): k, how = i, 'ghi chú file thầu ' + (npp or 'NPP'); break
        if k < 0 and tot:   # 2) giá dự thầu = SL × đơn giá mã NPP chào (cả gói hoặc 1 mã)
            near = lambda a, p: bool(p) and abs(a - p) <= max(1000, p * 0.005)
            hit = [i for i in cands if near(tot, bids[i].get('price')) or any(near(v, bids[i].get('price')) for v in singles)]
            if len(hit) == 1: k, how = hit[0], 'giá dự thầu khớp file thầu ' + (npp or 'NPP')
        priced = sorted(b['price'] for b in bids if b.get('price'))
        rank = (priced.index(bids[k]['price']) + 1) if k >= 0 and bids[k].get('price') else 0
        out.append({'ix': ix, 'code': l.get('code') or '', 'name': l.get('name') or '', 'lt': lt or lot_type(' '.join(str(d.get('item') or d.get('line') or '') for d in H_)) or 'dao',
                    'bids': bids, 'k': k, 'how': how, 'rank': rank, 'n': len(bids), 'cands': [bids[i]['name'] for i in cands],
                    'hs': [str(d.get('item') or d.get('line') or '')[:90] for d in H_][:6]})
    return out

def jv_text(j, npp='NPP'):
    """1 dòng tóm tắt (chữ thường, không HTML)"""
    lot = (j['code'] or 'cả gói') + (' · ' + j['name'][:50] if j['name'] else '')
    hs = (' (HSMT có: ' + '; '.join(j['hs'][:3]) + ')') if j['hs'] else ''
    bl = '; '.join('%s %s đ' % (b['name'][:45], vnd(b['price'])) for b in j['bids'][:4] if b.get('price')) + (' +%d' % (len(j['bids']) - 4) if len(j['bids']) > 4 else '')
    if j['k'] >= 0:
        return 'Phần %s%s: %s dự trong %s (xác định theo %s) · hạng giá %d/%d' % (lot, hs, npp, j['bids'][j['k']]['name'][:60], j['how'], j['rank'] or j['k'] + 1, j['n'])
    if j['cands']:
        return 'Phần %s%s: biên bản không ghi tên %s · %d nhà thầu (%s) · Chưa xác định được liên danh có %s tham dự' % (lot, hs, npp, j['n'], bl, npp)
    return 'Phần %s%s: biên bản không ghi tên %s và không có liên danh nào dự phần này (%d nhà thầu: %s)' % (lot, hs, npp, j['n'], bl)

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
def spec_find(P, lot_name, pdf=None, d=None, code=None):
    """dòng yêu cầu kỹ thuật của 1 lô trong HSMT ⇒ (trang, y0, y1, chữ). Có PDF ⇒ chia trang theo đường kẻ ngang của bảng, chấm điểm từng dòng bảng."""
    raw = str(lot_name); size = re.findall(r'\b(\d{1,2})\s?[-/]\s?0\b', raw)
    toks = [t for t in nk(re.sub(r'\b\d{1,2}\s?[-/]\s?0\b', ' ', raw)).split() if len(t) > 1 and t not in ('so', 'cac', 'loai', 'va', 'cho', 'hoac')]
    if not toks: return None
    mats = [m for m, ws in MAT if any(w in nk(raw) for w in ws)]
    # 03/12/2026 (người dùng gửi PDF: "Kim K File" ghép nhầm dòng "Mũi khoan chỉnh hình"): HSMT có mã phần (PP…) ⇒ dòng bảng chứa ĐÚNG mã phần thắng;
    # dòng bảng ghi mã phần KHÁC thì bỏ (trước đây chỉ chấm theo chữ ⇒ khung nhiều dòng / dòng khác có đủ từ khoá cũng được nhận)
    code = re.sub(r'\s+', '', str(code or '')).upper()
    has_codes = bool(code) and any(re.match(r'^PP\d{8,12}$', w[4]) for ws in P for w in ws)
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
        if not (has_codes and any(w[4] == code for w in ws)) and sum(1 for t in toks if t in pageT) / len(toks) < 0.75: continue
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
            cin = re.findall(r'PP\d{8,12}', txt)
            if has_codes and cin and code not in cin: continue          # dòng của phần khác
            bonus = 3 if has_codes and code in cin else 0
            if has_codes and len(set(cin)) > 1: bonus -= 1               # khung gộp nhiều dòng bảng
            if bi == len(bands) - 1 and pi < len(P) and P[pi]:   # dòng bảng bị ngắt sang trang sau ⇒ ghép phần đầu trang kế
                try:
                    k2 = (pdf, pi + 1)
                    if pdf and k2 not in _HL: _HL[k2] = hlines(pdf, pi + 1, d)
                    L2 = _HL.get(k2) or []
                    cut = next((y for y in L2 if y > 50), 120)
                    txt += ' ' + ' '.join(w[4] for w in sorted([w for w in P[pi] if w[1] < cut], key=lambda w: (round(w[1]), w[0])))
                except Exception: pass
            sc = score(txt) - (b - a) / 4000 + bonus
            if sc >= 0.75 and (not best or sc > best[0] + 1e-9): best = (sc, pi, a, b, txt)
    if not best: return None
    return best[1], best[2], best[3], best[4]

ORIGIN = [(r'\bg7\b', 'G7'), (r'\beu\b|chau au|lien minh chau au', 'EU / châu Âu'), (r'\bfda\b|hoa ky|\bmy\b', 'FDA / Mỹ'), (r'nhat ban|japan', 'Nhật Bản'),
          (r'\bce\b', 'CE'), (r'iso ?13485', 'ISO 13485'), (r'nhom 1\b|nhom 2\b', 'phân nhóm tiêu chí kỹ thuật')]
# 03/12/2026 (người dùng: "tách rõ yêu cầu về xuất xứ và chất lượng"): XUẤT XỨ = nước / khối sản xuất · CHẤT LƯỢNG = chứng nhận / tiêu chuẩn / nhóm tiêu chí kỹ thuật
ORIG_RX = [(r'\bg7\b', 'G7'), (r'\beu\b|chau au|lien minh chau au', 'EU / châu Âu'), (r'hoa ky|\busa\b|\bnuoc my\b|\bxuat xu my\b', 'Mỹ'), (r'nhat ban|japan', 'Nhật Bản'),
           (r'nuoc phat trien|\boecd\b', 'nước phát triển'), (r'(san xuat|xuat xu)[^.;]{0,20}viet nam|trong nuoc', 'Việt Nam / trong nước')]
QUAL_RX = [(r'iso ?13485', 'ISO 13485'), (r'iso ?9001', 'ISO 9001'), (r'\bce\b', 'CE'), (r'\bfda\b', 'FDA'), (r'\bcfs\b|giay chung nhan luu hanh tu do', 'CFS'),
           (r'nhom ([1-6])\b', 'nhóm tiêu chí kỹ thuật'), (r'\bastm\b|\busp\b|iso ?7864|iso ?10993|en ?iso', 'tiêu chuẩn kỹ thuật (ISO / USP / ASTM)')]
def oq_of(txt):
    """(xuất xứ, chất lượng) đọc được trong 1 đoạn HSMT; nhóm tiêu chí ghi rõ số nhóm"""
    t = nk(txt); o = [lab for rx, lab in ORIG_RX if re.search(rx, t)]; q = []
    for rx, lab in QUAL_RX:
        m = re.findall(rx, t)
        if not m: continue
        q.append('Nhóm ' + ', '.join(sorted(set(m))) + ' (tiêu chí kỹ thuật)' if lab == 'nhóm tiêu chí kỹ thuật' else lab)
    return o, q
UNITQ = re.compile(r'\b(Sợi|Cái|Chiếc|Hộp|Vỉ|Bộ|Cây|Tép|Gói|Tuýp|Mũi|Lọ|Chai|Ống|Túi|Tuyp)\s+\d[\d.,]*\b', re.I)
def n_items(txt):
    """03/12/2026: số mặt hàng trong 1 đoạn bảng HSMT ≈ số cặp "đơn vị + số lượng" (mỗi dòng hàng 1 cặp)"""
    return len(UNITQ.findall(str(txt or '')))
def plan_of(txt, qty):
    """03/12/2026: giá kế hoạch của phần đọc từ dòng bảng HSMT (đơn giá + thành tiền / dự toán) ⇒ (đơn giá, thành tiền); không chắc ⇒ (0, 0)"""
    if not txt or not qty: return 0, 0
    ns = [num(x) for x in re.findall(r'(?<![\d.,])\d{1,3}(?:[.,]\d{3})+(?![\d])', str(txt))]
    ns = [n for n in ns if n >= 1000 and abs(n - qty) > 0.5]
    for a in ns:                       # đơn giá × SL = thành tiền
        for b in ns:
            if b > a and abs(a * qty - b) <= max(1000, b * 0.002): return a, b
    big = [n for n in ns if n >= 1e5]
    if big:
        t = big[-1]; u = t / qty
        if u >= 1000: return u, t
    return 0, 0

def spec_clean(txt, code=''):
    """chữ yêu cầu kỹ thuật gọn (bỏ STT, mã phần, đơn vị · SL · thành tiền ở cuối dòng)"""
    t = re.sub(r'\s+', ' ', str(txt or '')).strip()
    t = re.sub(r'^\d{1,4}\s+', '', t)
    if code: t = t.replace(code, ' ')
    t = re.sub(r'\s+(Sợi|Cái|Chiếc|Hộp|Vỉ|Bộ|Cây|Tép|Gói|Tuýp)\s+[\d.,]+(\s+[\d.,]{5,})*\s*$', '', t, flags=re.I)
    # cột đơn vị · SL · thành tiền lọt giữa đoạn (bảng PDF ngắt dòng) — vd. "… không rỉ độ cứng ≥ 500Hv, Cái 2034 305,100,000 phủ silicon…"
    t = re.sub(r'\s(Sợi|Cái|Chiếc|Hộp|Vỉ|Bộ|Cây|Tép|Gói|Tuýp)\s+\d[\d.,]*\s+\d{1,3}(?:[.,]\d{3}){2,}(?=\s|$)', ' ', t, flags=re.I)
    return re.sub(r'\s+', ' ', t).strip()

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
        ju = [j for j in (R.get('jv') or []) if j['k'] < 0 and j['cands']]
        if ju:   # 10/12/2026: NPP có thể dự trong liên danh nhưng không có thông tin ⇒ không kết luận "không tham dự"
            return (f"<p class=\"big\"><b>Biên bản mở thầu không ghi tên {H(R['nppl'])}. Chưa xác định được liên danh có {H(R['nppl'])} tham dự</b> "
                    f"({len(ju)} phần có hàng MMH có liên danh dự).{H(tail)}</p>")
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

def struct_of(lots, rel, ktxt, byPart):
    """03/12/2026 (người dùng: "gói chào từng phần — mỗi dòng 1 SP là 1 lô — hay gói sản phẩm / bundle"): đọc theo HSMT (số cặp đơn vị + SL trong dòng của phần)"""
    if not ktxt: return {'txt': 'Chưa có HSMT — chưa xác định phần có 1 hay nhiều mặt hàng', 'bundle': [], 'single': None}
    if len(lots) <= 1:
        n = n_items(ktxt)
        return {'txt': ('Cả gói là 1 phần, gồm khoảng ' + str(n) + ' mặt hàng (bundle — chào trọn gói)') if n > 1 else 'Cả gói là 1 phần, 1 mặt hàng', 'bundle': [l['code'] or 'cả gói' for l in lots] if n > 1 else [], 'single': n <= 1}
    chk = [l for l in rel if l.get('spec_c')]
    bun = [l for l in chk if (l.get('nItems') or 0) >= 2]
    if not chk: return {'txt': f'Chia {len(lots)} phần · chưa đọc được dòng HSMT của phần hàng MANI', 'bundle': [], 'single': None}
    if bun: return {'txt': f'Chia {len(lots)} phần · có {len(bun)} phần gồm nhiều mặt hàng (bundle): ' + ', '.join(l['code'] for l in bun[:6]), 'bundle': [l['code'] for l in bun], 'single': False}
    return {'txt': f'Chia {len(lots)} phần · mỗi phần 1 mặt hàng (chào từng mặt hàng)', 'bundle': [], 'single': True}

def build_mo(pk, hits, line=None, docs=None):
    LR.load(post, [pk['no']])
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
    F = {k: field(T, k, TBL) for k in ('Tên gói thầu', 'Chủ đầu tư', 'Tên chủ đầu tư', 'Nguồn vốn', 'Hình thức lựa chọn nhà thầu', 'Phương thức lựa chọn nhà thầu', 'Loại hợp đồng',
                                         'Thời gian thực hiện gói thầu', 'Gói thầu có nhiều phần/lô', 'Số lượng phần (lô)', 'Hình thức dự thầu', 'Thời điểm đóng thầu', 'Giá gói thầu',
                                         'Số tiền đảm bảo dự thầu', 'Hiệu lực hồ sơ dự thầu', 'Số lượng nhà thầu', 'Thời điểm hoàn thành mở thầu', 'Số quyết định phê duyệt')}
    name = F['Tên gói thầu'] or pk['tender'] or I.get('name', '')
    for l in lots:   # 03/12/2026: gói không chia phần ⇒ tên phần = tên gói
        if not l['name']: l['name'] = name
    inv = F['Chủ đầu tư'] or F['Tên chủ đầu tư'] or pk['hospital']
    price = num(F['Giá gói thầu']) or num(I.get('price'))
    dur = months(F['Thời gian thực hiện gói thầu'] or str(pk.get('dur') or ''), 12)
    opened = dparse(F['Thời điểm hoàn thành mở thầu'] or F['Thời điểm đóng thầu'] or I.get('close')) or datetime.date.today()
    multi = re.search(r'\bco\b', nk(F['Gói thầu có nhiều phần/lô'])) or len(lots) > 1
    ktxt = pdftext(p_ky) if p_ky else ''
    byPart = multi or re.search(r'tung phan|tung lo|theo phan', nk(ktxt))
    dent = line == 'dent'                            # 03/12/2026: thư riêng phần NHA KHOA của gói (gói NPP nhãn khoa có cả dòng nha khoa) ⇒ PIC nha khoa theo miền
    fol = bool(pk.get('follow')) or dent             # 30/11/2026: gói Sales tự theo dõi ⇒ xét MỌI NPP / đại lý của MMH
    npre = NPP_ANY if fol else NPPRE[pk['npp']]
    # lô liên quan: NPP tham dự + lô thuộc nhóm sản phẩm MMH
    rel = []
    for l in lots:
        mine = [i for i, b in enumerate(l['bids']) if re.search(npre, nk(b['name']))]
        lt = lot_type(l['name'])
        if dent:
            if lt not in LINE_DENT or not (mine or eye_rel(lt, l['name'], inv)): continue
        elif not (mine or (lt and eye_rel(lt, l['name'], inv) and (fol or lt in LINE.get(pk['npp'], LINE_DENT)))): continue
        rel.append(dict(l, mine=mine[0] if mine else -1, lt=lt, who=(npp_of(l['bids'][mine[0]]['name']) if fol else pk['npp']) if mine else ''))
    # mã NPP chào: SL × đơn giá trong file NPP = giá dự thầu của lô
    used = set()
    kind_of = lambda c: 'dao' if (PRICE.get(c.upper(), {}).get('kind') == 'dao' or re.match(r'^M[A-Z]{2}\d', c.upper())) else 'ghim' if PRICE.get(c.upper(), {}).get('kind') == 'ghim' else 'chi' if re.match(r'^\d{3,4}[A-Z]?$', c.upper()) else ''
    is_mani = lambda c: bool(c) and (c.upper().split(' ')[0] in PRICE or bool(kind_of(c.split(' ')[0])))
    for l in rel:
        if l['mine'] < 0 or dent: continue
        bid = l['bids'][l['mine']]['price']
        for k, it in enumerate(pk['items']):
            if k in used or not it['qty']: continue
            if abs(it['qty'] * it['price'] - bid) <= max(1000, bid * 0.005): l['item'] = it; used.add(k); break
    # 01/12/2026 (người dùng: "Hùng Vĩ dự cả thủy tinh thể — không cần đưa vào báo cáo"): CHỈ giữ phần thuộc nhóm SP MMH
    # (tên phần khớp nhóm dao / chỉ / ghim / kìm / móc / nha khoa) hoặc mã NPP chào là mã MANI; phần hàng khác của NPP bỏ hẳn khỏi báo cáo + doanh số
    # 10/12/2026: biên bản KHÔNG có tên NPP ở phần nào ⇒ NPP có thể dự trong LIÊN DANH: phần chứa hàng MMH (tên phần hoặc dòng HSMT, vd. dao nằm trong phần
    # "Thủy tinh thể") ⇒ xác định liên danh có NPP (ghi chú / giá khớp file NPP); không xác định được ⇒ ghi rõ "Chưa xác định được", vẫn liệt kê nhà thầu để đánh giá
    jv = []
    if not dent and not any(l['mine'] >= 0 for l in rel):
        try:
            dl = docs if docs is not None else jv_docs([pk['no']]).get(bare(pk['no']), [])
            nn = pk['npp'] or npp_of(pk.get('nppName') or '') or pk.get('nppName') or ''
            lts = LINE.get(nn) or (LINE_DENT if nn in ('Meci', 'S.P.I', 'Nam Dũng', 'Việt Thái') else LINE['iCare'] | LINE_DENT)
            jv = jv_eval(lots, pk.get('items') or [], pk.get('note') or '', npre, dl, lts, nn or 'NPP / đại lý MMH')
        except Exception as e: log('  không đánh giá được liên danh:', e)
        for j in jv:
            l = next((x for x in rel if x is lots[j['ix']] or (x.get('code') == j['code'] and x.get('name') == j['name'])), None)
            if l is None:
                l = dict(lots[j['ix']], mine=-1, lt=j['lt'], who=''); rel.append(l)
            if not l.get('lt'): l['lt'] = j['lt']
            l['jv'] = j
            if j['k'] >= 0:
                l['mine'] = j['k']; l['who'] = nn or npp_of(l['bids'][j['k']]['name']) or 'NPP / đại lý MMH'
                its = [it for it in pk['items'] if it.get('qty')]
                if sum(1 for y in jv if y['k'] >= 0) == 1 and its: l['items'] = its; l['jvb'] = sum(it['qty'] * (it.get('price') or 0) for it in its)
        for j in jv: log('  ' + jv_text(j, nn or 'NPP'))
    if not any(l['mine'] >= 0 for l in rel) and len(lots) <= 3:   # gói ít phần mà không thấy NPP ⇒ ghi tên nhà thầu để soát cách viết
        for l in lots: log(f"  phần {l['code'] or '(cả gói)'} · {l['name'][:60]} · {len(l['bids'])} nhà thầu: " + ' ; '.join(b['name'][:50] for b in l['bids'][:8]))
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
    allO, allQ = oq_of(ktxt)
    ev = []   # (cid, file, chú thích)
    if p_bb:
        idx = minutes_index(p_bb)
        for l in [x for x in rel if x['mine'] >= 0][:12]:
            o = crop_lot(p_bb, idx, l['code'], os.path.join(d, 'bb_%s.jpg' % l['code']), npre)
            if o: ev.append(('bb%s' % l['code'], o, 'Biên bản mở thầu · %s · %s' % (l['code'], l['name'][:90])))
    for l in rel:
        sp = spec_find(KP, l['name'], p_ky, d, l['code']) if KP else None
        l['spec'] = sp[3][:600] if sp else ''
        l['level'] = spec_level(sp[3]) if sp else ('Chưa tìm thấy dòng của phần này trong HSMT' if KP else 'Chưa có HSMT')
        l['orig'] = origin_of(sp[3]) if sp else []
        l['oo'], l['qq'] = oq_of(sp[3]) if sp else ([], [])
        l['nItems'] = n_items(sp[3]) if sp else 0
        MM = mani_match(l['lt'] or lot_type(l['name']), l['name'], sp[3] if sp else '')   # v1.5: chỉ mã khớp thông số đọc được trong HSMT
        if not KP: MM = {'codes': [], 'basis': [], 'why': 'NOKY', 'check': lambda c: None}   # v1.6: chưa có HSMT ⇒ không đối chiếu, không đoán
        l['codes'], l['basis'], l['why'] = MM['codes'], MM['basis'], MM['why']
        q = re.findall(r'\b(Sợi|Cái|Chiếc|Hộp|Vỉ|Bộ|Cây|Tép|Gói|Tuýp)\s+(\d[\d.,]*)\b', sp[3]) if sp else []
        l['unit'] = q[-1][0].lower() if q else ''; l['qty'] = l['qty_h'] = num(q[-1][1]) if q else 0
        l['plan_u'], l['plan_t'] = plan_of(sp[3], l['qty']) if sp else (0, 0)
        l['spec_c'] = spec_clean(sp[3], l['code'])[:700] if sp else ''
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
    # giá trị ước tính — giá theo BIÊN BẢN, số lượng theo HSMT (file NPP nhập tay có thể sai ⇒ chỉ dùng để biết mã NPP chào, lệch thì ghi chú)
    start = add_month(opened, 1)
    val, diff = [], []
    for l in rel:
        if l['mine'] < 0: continue
        bid = l.get('jvb') or l['bids'][l['mine']]['price']   # NPP trong liên danh ⇒ giá phần của NPP (file NPP), không lấy cả giá liên danh
        its = [l['item']] if l.get('item') else l.get('items') or []
        if l.get('jv'):
            diff.append(f"Phần {l['code'] or 'cả gói'}: {pk['npp']} dự trong {l['bids'][l['mine']]['name'][:70]} (xác định theo {l['jv']['how']}); "
                        f"giá liên danh cả phần {vnd(l['bids'][l['mine']]['price'])} đ gồm cả hàng của thành viên khác")
        cs = [(str(it.get('code') or '').upper().strip(), it.get('qty') or 0) for it in its]
        if not its and not fol: diff.append(f"Phần {l['code']}: biên bản có {pk['npp']} dự (giá {vnd(bid)} đ) nhưng file thầu của NPP không có dòng khớp")
        elif its and not l.get('item') and not l.get('jv'):
            fq = sum(q for _, q in cs); fv = sum((it.get('qty') or 0) * (it.get('price') or 0) for it in its)
            diff.append(f"Phần {l['code']}: file NPP ghi {', '.join(c for c, _ in cs)} SL {vnd(fq)} = {vnd(fv)} đ, biên bản {vnd(bid)} đ")
        hq = l.get('qty_h') or 0
        if hq and len(cs) == 1 and cs[0][1] and abs(cs[0][1] - hq) > 0.5:
            diff.append(f"Phần {l['code']}: file NPP SL {vnd(cs[0][1])}, HSMT SL {vnd(hq)} ⇒ tính theo HSMT")
            cs = [(cs[0][0], hq)]
        if not cs and l.get('codes') and hq: cs = []          # chưa biết mã NPP chào ⇒ không ước tính doanh số MMH
        mmh = sum(unit_price(c) * q for c, q in cs if q)
        how = 'mã NPP chào × giá MANI→NPP' if mmh else ''
        code = ', '.join(c for c, _ in cs); qty = sum(q for _, q in cs) or hq
        fy, rem, cw, fy2, nw = fy_split(bid, start, dur)
        _, _, cm, _, nm = fy_split(mmh, start, dur) if mmh else (0, 0, 0, 0, 0)
        val.append({'lot': l, 'code': code or '—', 'qty': qty, 'bid': bid, 'mmh': mmh, 'how': how, 'start': start, 'dur': dur, 'fy': fy, 'rem': rem, 'cw': cw, 'cm': cm, 'fy2': fy2, 'nw': nw, 'nm': nm})
    for j in jv:
        if j['k'] < 0: diff.append(jv_text(j, pk['npp'] or npp_of(pk.get('nppName') or '') or 'NPP / đại lý MMH'))
    est_fill(val)   # 30/11/2026: phần chưa có mã chào ⇒ SL HSMT × giá bán TB MMH → NPP theo nhóm SP (không đoán khi thiếu SL / nhóm)
    left = [it for k, it in enumerate(pk['items']) if k not in used and not any(it is x for l in rel for x in (l.get('items') or []))]
    for it in ([] if dent else left):
        if it.get('qty') and is_mani(str(it.get('code') or '')): diff.append(f"File NPP có {it.get('code') or '(không mã)'} SL {vnd(it['qty'])} × {vnd(it.get('price') or 0)} đ — không khớp phần nào {pk['npp']} dự trong biên bản")
    whos = sorted({l['who'] for l in rel if l['mine'] >= 0 and l.get('who')})
    nppl = (', '.join(whos) or 'NPP / đại lý của MMH') if dent else (pk['npp'] or ', '.join(whos) or 'NPP của MMH')
    return dict(u=pk_url(hits, 'mo'), pk=pk, I=I, F=F, name=name, inv=inv, fol=fol, nppl=nppl, whos=whos, price=price, dur=dur, opened=opened, start=start, lots=lots, rel=rel, byPart=byPart, allorig=allorig, allO=allO, allQ=allQ, struct=struct_of(lots, rel, ktxt, byPart), ev=ev, val=val, diff=diff, jv=jv,
                links={'bb': f_bb, 'nt': f_nt, 'tb': f_tb, 'ky': f_ky, 'dg': f_dg}, kytxt=bool(ktxt), line=line or ''), ''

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

def short_bidder(n):
    t = re.sub(r'^(c[ôo]ng ty|cty)\s*(tnhh|c[ổo] ph[ầa]n|cp)?\s*(m[ộo]t th[àa]nh vi[êe]n|mtv)?\s*', '', str(n or '').strip(), flags=re.I)
    t = re.sub(r'^(li[êe]n danh)\s*', 'LD ', t, flags=re.I)
    return t[:48] + ('…' if len(t) > 48 else '')

def mani_min(l):
    """giá tối thiểu BV công thấp nhất trong các mã MANI đáp ứng — theo đơn vị của HSMT (hộp / vỉ ⇒ giá hộp)"""
    box = (l.get('unit') or '') in ('hộp', 'vỉ')
    v = [(HOSP[c.upper()]['pubBox'] if box else HOSP[c.upper()]['pub'], c.upper()) for c in (l.get('codes') or []) if c.upper() in HOSP]
    return min(v) if v else (0, '')

def tskt_concl(l):
    """03/12/2026 (người dùng): kết luận mã nào đáp ứng HSMT + NPP đang chào mã nào · xuất xứ / chất lượng riêng của phần · phần bundle"""
    if not l.get('spec_c'): return K.mute('Chưa tìm thấy dòng của phần này trong HSMT')
    ex = []
    if (l.get('nItems') or 0) >= 2: ex.append(K.color(f"Phần gồm {l['nItems']} mặt hàng (bundle) — phải chào đủ cả phần", 'bad', bold=False))
    if l.get('oo'): ex.append('Xuất xứ: ' + H(', '.join(l['oo'])))
    if l.get('qq'): ex.append('Chất lượng: ' + H(', '.join(l['qq'])))
    tail = ('<br>' + '<br>'.join(ex)) if ex else ''
    return _tskt_concl(l) + tail

def _tskt_concl(l):
    npc = [c for c in l.get('npp_codes', []) if c]; chk = l.get('npp_chk') or {}
    cs = [c.upper() for c in l.get('codes') or []]
    ok_txt = ('Mã MANI đáp ứng: <b>' + H(', '.join(cs[:6])) + (f' +{len(cs) - 6}' if len(cs) > 6 else '') + '</b>') if cs else K.color(l.get('why') or 'Không có mã MANI khớp đủ thông số', 'bad', bold=False)
    if l['mine'] < 0: return ok_txt
    if not npc: return ok_txt + '<br>' + K.mute('Chưa biết mã NPP chào (file thầu NPP không có dòng khớp)')
    good = [c for c in npc if chk.get(c) == '']; bad = [(c, chk.get(c)) for c in npc if chk.get(c)]
    if good: return ok_txt + '<br>' + K.color('NPP chào ' + ', '.join(good) + ' — đáp ứng HSMT', 'ok')
    if bad: return ok_txt + '<br>' + K.color('NPP chào ' + ', '.join(c for c, _ in bad) + ' — lệch ' + '; '.join(w for _, w in bad) + ' ⇒ kiểm tra lại với NPP', 'bad')
    return ok_txt + '<br>' + K.mute('NPP chào ' + ', '.join(npc) + ' (không đối chiếu được với HSMT)')

def nb_verdict(l):
    """phần MANI đáp ứng TSKT mà NPP không dự ⇒ so giá kế hoạch phần với giá tối thiểu MANI (BV công)"""
    mp, mc = mani_min(l); pu = l.get('plan_u') or 0; q = l.get('qty') or 0
    low = (l['bids'][0]['price'] / q) if l.get('bids') and q else 0
    if mp and pu:
        if mp > pu: return K.color(f'Giá MANI tối thiểu cao hơn giá kế hoạch {pct(mp, pu)} ⇒ NPP không dự là hợp lý', 'mute', bold=False)
        return K.color(f'Giá kế hoạch cao hơn giá MANI tối thiểu ({pct(pu, mp)}) mà NPP không dự ⇒ cần hỏi lại NPP', 'bad')
    if mp and low:
        if mp > low: return K.color('Chưa đọc được giá kế hoạch · giá đối thủ thấp nhất thấp hơn giá MANI tối thiểu', 'mute', bold=False)
        return K.color('Chưa đọc được giá kế hoạch · MANI cạnh tranh được với giá đối thủ ⇒ cần hỏi lại NPP', 'bad')
    return K.color('Chưa đủ dữ liệu giá ⇒ cần hỏi NPP', 'warn', bold=False)

def nb_table(ls):
    trs = []
    for l in ls:
        q = l.get('qty') or 0; mp, mc = mani_min(l); u = l.get('unit') or ''
        low = l['bids'][0] if l.get('bids') else None
        trs.append([H(l['code']), H(l['name'][:70]) + (f'<br>{K.mute("SL " + vnd(q) + " " + u)}' if q else ''),
                    (f"{vnd(l['plan_u'])} đ/{H(u)}" + (f"<br>{K.mute('phần ' + ty(l['plan_t']))}" if l.get('plan_t') else '')) if l.get('plan_u') else K.mute('chưa đọc được'),
                    (f'{vnd(mp)} đ/{H(u)}<br>{K.mute(mc)}' if mp else '—'),
                    (f"{vnd(low['price'] / q)} đ/{H(u)}<br>{K.mute(short_bidder(low['name']) + ' · ' + str(len(l['bids'])) + ' nhà thầu')}" if low and q else (f"{K.mute(str(len(l['bids'])) + ' nhà thầu')}" if l.get('bids') else '—')),
                    nb_verdict(l)])
    return K.table(['Phần', 'Mặt hàng', 'Giá kế hoạch', 'Giá MANI tối thiểu (BV công)', 'Giá thấp nhất dự thầu', 'Nhận định'], trs, widths=[95, 165, 95, 100, 120, 125], right=set(),
                   hl=lambda r: 'cần hỏi lại NPP' in r[5])

def bidders_table(mine):
    """03/12/2026 (người dùng): đối thủ tham dự + giá dự thầu từng phần NPP dự"""
    trs = []
    for l in mine:
        q = l.get('qty') or 0; b = l['bids']; me = b[l['mine']]['price'] if l['mine'] >= 0 else 0
        show = list(range(min(len(b), 8)))
        if l['mine'] >= 8: show = list(range(6)) + [l['mine']]
        for k, i in enumerate(show):
            x = b[i]; mine_row = i == l['mine']
            trs.append([H(l['code']) if k == 0 else '', f'{i + 1}/{len(b)}', ('<b>' + H(short_bidder(x['name'])) + '</b>' if mine_row else H(short_bidder(x['name']))),
                        f"{vnd(x['price'])} đ", f"{vnd(x['price'] / q)} đ" if q and x['price'] else '—', '' if mine_row or not me else pct(x['price'], me)])
        if len(b) > len(show): trs.append(['', '', K.mute(f'+{len(b) - len(show)} nhà thầu khác'), '', '', ''])
    return K.table(['Phần', 'Hạng', 'Nhà thầu', 'Giá dự thầu', 'Đơn giá', 'So với NPP'], trs, widths=[105, 50, 250, 110, 90, 95], right={1, 3, 4, 5},
                   hl=lambda r: str(r[2]).startswith('<b>'))

def email_mo(R, stage='mo', who='', fw=''):
    """01/12/2026 (người dùng gửi mẫu WG Summary): thư mở thầu = 4 mục đánh số + Cần lưu ý, bảng rõ, chỉ hàng MANI; chi tiết + ảnh ở PDF"""
    pk, F = R['pk'], R['F']; L = R['links']
    mine = [l for l in R['rel'] if l['mine'] >= 0]
    others = [l for l in R['rel'] if l['mine'] < 0 and (l['codes'] or R.get('fol'))]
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
    hosp = f"<b>{H(R['inv'])}</b>" + (' (<b>phần hàng nha khoa</b> của gói)' if R.get('line') == 'dent' else '')
    if stage == 'ky':
        rows.append(K.p(f'Hệ thống Theo dõi thầu bổ sung <b>mã MANI đáp ứng</b> theo HSMT vừa tải của gói thầu tại {hosp} (mở thầu ngày {H(R["opened"].strftime("%d/%m/%Y"))}).'))
    elif not mine and [j for j in (R.get('jv') or []) if j['k'] < 0 and j['cands']]:
        ju = [j for j in R['jv'] if j['k'] < 0 and j['cands']]
        rows.append(K.p(f'Hệ thống Theo dõi thầu thông báo gói thầu tại {hosp} đã mở thầu. <b>Biên bản không ghi tên {who_l}; chưa xác định được liên danh có {who_l} tham dự</b> '
                        f'(phần có hàng MMH: ' + '; '.join(H((j['code'] or 'cả gói') + ' ' + j['name'][:40] + ' – ' + str(j['n']) + ' nhà thầu') for j in ju[:3]) + '). Chi tiết ở mục Cần lưu ý.'))
    elif not mine:
        rows.append(K.p(f'Hệ thống Theo dõi thầu thông báo gói thầu tại {hosp} đã mở thầu. <b>Các nhà phân phối và đại lý của MMH không tham dự gói thầu này.</b>'))
    else:
        rows.append(K.p(f'Hệ thống Theo dõi thầu thông báo kết quả mở thầu gói thầu tại {hosp}: <b>{who_l} dự {len(mine)} phần hàng MANI</b>, '
                        f'giá thấp nhất <b>{len(w1)}/{len(mine)}</b> phần' + (f', doanh số MMH ước tính <b>{usd(tm)}</b> cả hợp đồng (<b>{usd(cm)}</b> trong FY{fyn}).' if tm else '.')))
    nbl = [l for l in others if l.get('codes')]          # phần MANI đáp ứng TSKT mà NPP không dự
    items = ['Thông tin sơ bộ gói thầu', f'Mặt hàng MANI {who_l} dự thầu và số lượng' if mine else 'Phần có sản phẩm MMH']
    if mine and R['kytxt']: items.append('Yêu cầu kỹ thuật (HSMT) · mã MANI đáp ứng · mã NPP chào')
    if mine: items += ['Khả năng trúng thầu · đối thủ và giá dự thầu', 'Doanh số MMH ước tính (nếu trúng)']
    if mine and nbl: items.append('Sản phẩm MANI đáp ứng TSKT nhưng NPP không dự')
    rows.append(K.p('Nội dung gồm:')); rows.append(K.ul([H(x) for x in items] + ['Các điểm cần lưu ý']))
    rows.append(K.p('Biên bản mở thầu, yêu cầu kỹ thuật từng phần và ảnh bằng chứng trong file PDF đính kèm.'))
    # 1
    n = 1
    rows.append(K.h(n, 'Thông tin sơ bộ'))
    rows.append(K.kv([
        ('Chủ đầu tư', lk(R.get('u'), H(R['inv']))), ('Gói thầu', lk(R.get('u'), H(name_or(R['name']))) + f'<br>{K.mute("TBMT " + pk["no"])}{LR.note(pk["no"])}'),
        ('Giá gói thầu', f"<b>{ty(R['price'])}</b>"), ('Số phần · cách chọn', f"<b>{len(R['lots'])} phần</b> · chọn nhà thầu <b>{'theo từng phần' if R['byPart'] else 'cả gói'}</b>"),
        ('Cấu trúc gói', ('<b>' + H(R['struct']['txt']) + '</b>') if R.get('struct') else K.mute('—')),
        ('Yêu cầu xuất xứ (HSMT)', (H(', '.join(R['allO'])) + ' — MANI đáp ứng') if R.get('allO') else K.mute('Không thấy yêu cầu xuất xứ' if R['kytxt'] else 'Chưa có HSMT')),
        ('Yêu cầu chất lượng (HSMT)', (H(', '.join(R['allQ'])) + ' — MANI đáp ứng') if R.get('allQ') else K.mute('Không thấy yêu cầu chứng nhận / tiêu chuẩn' if R['kytxt'] else 'Chưa có HSMT')),
        ('Thời gian hợp đồng', f'<b>{H(dur)}</b>'), ('Mở thầu', f"{H((F['Thời điểm hoàn thành mở thầu'] or R['opened'].strftime('%d/%m/%Y'))[:10])} · {lk(R.get('u'), '<b>' + H(nb) + '</b> nhà thầu tham dự')}"),
        (f'{R["nppl"]} dự thầu' if mine else 'NPP / đại lý MMH', (f"<b>{len(mine)} phần</b> hàng MANI · giá dự thầu <b>{ty(tw)}</b> ({usd(tw)})" if mine else 'Không tham dự')),
        ('Tài liệu', src)]))
    # 2
    n += 1
    if mine:
        rows.append(K.h(n, f'Mặt hàng MANI {R["nppl"]} dự thầu'))
        qg = {}
        for v in V:
            if v['qty']: k = (v['lot'].get('group') or 'Khác', v['lot'].get('unit') or ''); qg[k] = qg.get(k, 0) + v['qty']
        if qg: rows.append(K.p('Tổng số lượng: ' + ' · '.join(f'{H(g)} <b>{vnd(q)} {H(u)}</b>' for (g, u), q in qg.items())))
        head = ['Nhóm hàng', 'Phần', 'Mặt hàng', 'Mã NPP chào', 'SL', 'Giá dự thầu']
        if R['kytxt']: head = ['Nhóm hàng', 'Phần', 'Mặt hàng', 'Mã MANI đáp ứng HSMT', 'SL', 'Giá dự thầu']
        trs = []
        for v in sorted(V, key=lambda v: GORDER.index(v['lot'].get('group') or 'Khác') if (v['lot'].get('group') or 'Khác') in GORDER else 99):
            l = v['lot']
            trs.append([H(l.get('group') or 'Khác'), H(l['code']), H(l['name'][:80]), mani_cell(l) if R['kytxt'] else (H(v['code']) if v['code'] != '—' else '—'),
                        f"{vnd(v['qty'])} {H(l.get('unit') or '')}" if v['qty'] else '—', f"{vnd(v['bid'])} đ"])
        rows.append(K.table(head, trs, widths=[120, 105, 205, 120, 65, 85], right={4, 5}))
    elif others:
        rows.append(K.h(n, 'Phần có sản phẩm MMH'))
        if nbl:
            rows.append(K.p('Các phần MANI đáp ứng yêu cầu kỹ thuật (HSMT) — so giá kế hoạch với giá MANI tối thiểu bán bệnh viện công và giá đối thủ thấp nhất:'))
            rows.append(nb_table(nbl[:20]))
        rest = [l for l in others if not l.get('codes')]
        if rest:
            rows.append(K.table(['Phần', 'Mặt hàng', 'Số nhà thầu', 'Giá thấp nhất · nhà thầu'], [[H(l['code']), H(l['name'][:80]), str(len(l['bids'])),
                        f"{vnd(l['bids'][0]['price'])} đ · {H(short_bidder(l['bids'][0]['name']))}" if l['bids'] else '—'] for l in rest[:20]], widths=[110, 260, 80, 250], right={2}))
    if mine and R['kytxt']:
        # 03/12/2026 (người dùng): TSKT trong HSMT + kết luận mã đáp ứng / mã NPP chào
        n += 1
        rows.append(K.h(n, 'Yêu cầu kỹ thuật (HSMT) · mã đáp ứng'))
        okn = sum(1 for l in mine if any((l.get('npp_chk') or {}).get(c) == '' for c in l.get('npp_codes', [])))
        badn = sum(1 for l in mine if any((l.get('npp_chk') or {}).get(c) for c in l.get('npp_codes', [])))
        rows.append(K.p(f'Mã NPP chào đáp ứng HSMT <b>{okn}/{len(mine)}</b> phần' + (f' · <b>{badn}</b> phần mã chào lệch thông số — cần kiểm tra lại với NPP' if badn else '') + '.'))
        rows.append(K.table(['Phần', 'Yêu cầu kỹ thuật trong HSMT', 'Kết luận'],
                            [[H(l['code']) + f"<br>{K.mute(l['name'][:50])}", (H(l['spec_c'][:420]) + ('…' if len(l.get('spec_c', '')) > 420 else '')) if l.get('spec_c') else K.mute('Chưa tìm thấy dòng của phần này trong HSMT'),
                              tskt_concl(l)] for l in mine], widths=[120, 350, 230], right=set(), hl=lambda r: '⇒ kiểm tra lại' in r[2]))
    if mine:
        # 3
        n += 1
        rows.append(K.h(n, 'Khả năng trúng thầu'))
        rows.append(K.p(f"Giá thấp nhất <b>{len(w1)}/{len(mine)}</b> phần" + (f" · cao hơn đối thủ <b>{len(mine) - len(w1)}</b> phần" if len(mine) > len(w1) else '') + '.'))
        rows.append(K.table(['Phần', 'Mặt hàng', 'Hạng giá', 'Nhận định'], [[H(l['code']), H(l['name'][:70]), plain_rank(l), plain_chance(l)] for l in mine],
                            widths=[105, 255, 150, 190], right=set(), hl=lambda r: 'trúng nếu đạt' in r[3]))
        rows.append(K.sub('Đối thủ tham dự và giá dự thầu (theo biên bản mở thầu, giá sau giảm giá)'))
        rows.append(bidders_table(mine))
        # 4
        n += 1
        rows.append(K.h(n, 'Doanh số MMH ước tính (nếu trúng)'))
        rows.append(K.stats([('Giá trị NPP chào', usd(tw), ty(tw)), ('Doanh số MMH cả hợp đồng', usd(tm) if tm else '—', f'{dmo} tháng'),
                             ('Trung bình / tháng', usd(tm / dmo) if tm else '—', ''), (f'Trong FY{fyn}', usd(cm) if tm else '—', f'{min(dmo, rem)} tháng từ {R["start"].strftime("%m/%Y")}')]))
        # không hiện giá MANI→NPP và cách tính (người dùng 01/12/2026)
        trs = [[H(v['lot']['code']), H(v['code']), vnd(v['qty']) if v['qty'] else '—', usd(v['mmh']) if v['mmh'] else '—', f"<b>{usd(v['cm'])}</b>" if v['mmh'] else '—'] for v in V]
        trs.append(['Tổng', '', '', f'<b>{usd(tm)}</b>' if tm else '—', f'<b>{usd(cm)}</b>' if tm else '—'])
        rows.append(K.table(['Phần', 'Mã', 'SL', 'MMH cả HĐ', f'FY{fyn}'], trs, widths=[140, 220, 90, 125, 125], right={2, 3, 4}))
    if mine and nbl:
        n += 1
        rows.append(K.h(n, 'Sản phẩm MANI đáp ứng TSKT nhưng NPP không dự'))
        ask = sum(1 for l in nbl if 'cần hỏi lại NPP' in nb_verdict(l))
        rows.append(K.p(f'<b>{len(nbl)}</b> phần MANI có mã đáp ứng yêu cầu kỹ thuật mà {who_l} không dự' + (f' · <b>{ask}</b> phần giá kế hoạch vẫn cao hơn giá MANI tối thiểu ⇒ cần hỏi lại NPP' if ask else '') + '.'))
        rows.append(nb_table(nbl[:20]))
    # lưu ý
    note = [H(x) for x in R.get('diff', [])]
    if mine and others and len(others) > len(nbl): note.append(f'{len(others) - len(nbl)} phần cùng nhóm hàng MANI mà {who_l} không dự chưa đối chiếu được mã (chi tiết trong PDF).')
    if R.get('struct') and R['struct'].get('bundle'): note.append('Gói có phần gồm nhiều mặt hàng (bundle): ' + H(', '.join(R['struct']['bundle'][:8])) + ' — nhà thầu phải chào đủ mọi mặt hàng của phần.')
    if not R['kytxt']: note.append('Chưa có HSMT (yêu cầu kỹ thuật): chưa đối chiếu mã MANI. Có HSMT hệ thống sẽ gửi bổ sung trong cùng luồng thư.')
    if note:
        n += 1
        rows.append(K.h(n, 'Cần lưu ý')); rows.append(K.ul(note))
    return rows

def html_mo(R, for_pdf=False, stage='mo', who='', fw=''):
    """email = các mục chính; PDF = các mục chính + phụ lục (biên bản từng phần, yêu cầu kỹ thuật, ảnh bằng chứng)"""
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
                              H(l['level']) + ('<br>' + K.mute(' · '.join(x for x in ['Xuất xứ: ' + ', '.join(l.get('oo') or []) if l.get('oo') else '', 'Chất lượng: ' + ', '.join(l.get('qq') or []) if l.get('qq') else ''] if x)) if (l.get('oo') or l.get('qq')) else ''), code_cell(l).replace('class="m"', 'style="color:#595959"').replace('class="ok"', 'style="color:#1E6B3A;font-weight:bold"').replace('class="no"', 'style="color:#9A2B2B;font-weight:bold"'),
                              K.color('Dự', 'ok') if l['mine'] >= 0 else K.color('Không dự', 'bad') + '<br>' + K.mute(why_not(l))] for l in ls],
                            widths=[100, 180, 160, 190, 70], right=set(), hl=lambda r: '>Dự<' in r[4]))
    for cid, f, cap in [e for e in R['ev'] if e[0].startswith('ky')]: rows.append(K.img('file://' + f, cap))
    bx = [e for e in R['ev'] if e[0].startswith('bx')]
    if bx: rows.append(K.h('Phụ lục C', 'Phần NPP không dự · khung đỏ = giá thấp nhất'))
    for cid, f, cap in bx: rows.append(K.img('file://' + f, cap.split(' (NPP')[0]))
    return K.doc(rows)

def name_or(s): return s or 'Không rõ'

def to_name(R):
    w = post({'action': 'botNpp', 'op': 'who', 'prov': R['pk']['city'] or R['I'].get('prov', ''), 'text': R['inv'] + ' ' + R['pk']['hospital'], 'line': R.get('line') or ''})
    return ', '.join(w.get('to') or ['Vinh' if R.get('line') == 'dent' else 'Viet Ha'])

def make_pdf(title, body_html, out):
    page = f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS} @page{{size:A4;margin:12mm}} h1{{font-size:15pt;color:#1F4E79;font-family:Calibri,Arial,sans-serif;margin:0 0 10px}}</style></head><body style="margin:0"><h1>{H(title)}</h1>{body_html}</body></html>'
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
        mid = NM.send(pr['to'], pr.get('cc') or [], subj, body['html'], inline=inl, attach=att, reply_id=rep.get('msgId') or '', name=from_name(body),
                      key='' if pr.get('preview') or pr.get('test') or body.get('force') else '|'.join(['npp', str(body.get('no') or body.get('wk')), str(body.get('stage')), str(body.get('line') or ''), str(body.get('fw') or '')]))
    except Exception as e:
        r = {'ok': False, 'via': 'mmh.notify', 'error': 'SMTP mmh.notify lỗi: ' + str(e)[:300]}
        log('  gửi:', json.dumps(r, ensure_ascii=False)); FAIL.append(body.get('no') or body.get('wk')); return r
    mk = post(dict(meta, op='mark', msgId=mid, subject=body['subject'], replied=1 if rep.get('msgId') else ''), tries=3)
    r = {'ok': True, 'via': 'mmh.notify', 'stage': pr.get('stage'), 'to': ', '.join(pr.get('toNames') or []), 'cc': ', '.join(pr.get('ccNames') or []), 'replied': bool(rep.get('msgId')), 'mark': mk.get('ok')}
    log('  gửi:', json.dumps(r, ensure_ascii=False)); return r

def send(no, stage, subject, html_body, inl, att, R, noKy=False, fw='', extra=None):
    if R.get('line'): extra = dict(extra or {}, line=R['line'])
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
    if MODE == 'dry': log('  (dry) không gửi:', subject, '· người tích ' + fw if fw else ''); return {'ok': True, 'dry': True}
    if not NM.ready():                               # v1.3: chỉ mmh.notify — thiếu secret NOTIFY_SMTP_PASS ⇒ không gửi
        log('  KHÔNG gửi: thiếu NOTIFY_SMTP_USER / NOTIFY_SMTP_PASS (hộp thư mmh.notify).'); FAIL.append(no); return {'ok': False, 'error': 'thiếu mmh.notify'}
    return notify_send(body, [(c, f) for c, f, _ in inl], att)

def lots_key(code): return re.sub(r'[^a-z0-9]', '', nk(code))

def run_mo(pk, hits, stage='mo', fws=None, line=None):
    """fws = [(fw, pic)] người tích (gói Sales tự theo dõi) — mỗi người 1 email riêng, cùng nội dung · line='dent' = thư riêng phần nha khoa"""
    R, why = build_mo(pk, hits, line)
    if not R: log('  bỏ qua:', why); return False
    if line == 'dent' and not R['rel']:
        log('  không có phần hàng nha khoa ⇒ không gửi PIC nha khoa')
        if MODE == 'live': post({'action': 'botNpp', 'op': 'mark', 'no': pk['no'], 'stage': 'mo', 'line': 'dent', 'none': 1, 'subject': '(không có phần nha khoa)', 'mode': 'live'}, tries=2)
        return False
    if stage == 'ky' and not R['kytxt']: log('  HSMT chưa đọc được ⇒ chưa gửi thư bổ sung'); return False
    subj = f"[Thầu] Mở thầu gói thầu – {R['inv'][:80]} – {pk['no']}" + (' · phần nha khoa' if line == 'dent' else '')
    pdf = make_pdf(f"Mở thầu · {R['inv']} · {pk['no']}" + (' · phần nha khoa' if line == 'dent' else ''), html_mo(R, True, stage), os.path.join(WORK, pk['no'], f"{pk['no']} - Phan tich mo thau" + (' - nha khoa' if line == 'dent' else '') + ".pdf"))
    shutil.copy(pdf, os.path.join(OUTD, os.path.basename(pdf)))
    # phần liên quan + doanh số MMH ước tính từng phần (thư kết quả dùng lại để tính doanh số thực tế)
    lots = [[lots_key(v['lot']['code']), round(v['mmh']), v['lot'].get('who') or ''] for v in R['val']][:30]
    lots += [[lots_key(l['code']), 0, ''] for l in R['rel'] if l['mine'] < 0][:max(0, 40 - len(lots))]
    extra = {'lots': json.dumps(lots, ensure_ascii=False), 'none': '' if R['val'] else 1}
    ok = False
    for fw, pic in (fws or [('', '')]):
        who = pic or to_name(R)
        bodyE = html_mo(R, False, stage, who, fw)
        open(os.path.join(OUTD, pk['no'] + (f' - {fw}' if fw else '') + (' - nha khoa' if line == 'dent' else '') + ' - email.html'), 'w', encoding='utf-8').write(K.page(bodyE, subj))
        r = send(pk['no'], stage, subj, bodyE, [], [pdf], R, noKy=not R['kytxt'], fw=fw, extra=extra if stage == 'mo' else None)   # 01/12/2026: ảnh bằng chứng chỉ ở PDF
        ok = ok or bool(r.get('ok'))
    return ok

SUMS = {}     # 22/12/2026: doanh số MMH từ thầu theo FY (botSum) — đầu mọi thư kết quả, đọc 1 lần / lượt
def sums():
    if not SUMS:
        for l in ('surg', 'dent'): SUMS[l] = RS.fetch(lambda b: post(b, tries=2), l)
    return SUMS
def fy_rows(who, dent):   # chỉ số ĐỊA BÀN của Sales nhận thư (Existing Tender · đã ra hồ sơ · chưa ra hồ sơ); bảng tổng chỉ ở email tổng hợp tuần (người dùng 22/12/2026)
    sums()
    S = SUMS.get('dent' if dent else 'surg')
    try: return RS.person_table(S, who, 1)
    except Exception as e: log('  không dựng được bảng doanh số FY:', e); return []

REL = {}      # 21/12/2026: phần (lô) có hàng nhóm SP MMH thật của từng gói (botNpp op=rel) — nạp 1 lần ở main()
SPECS = {'surg': ('Nhãn khoa', 'Ngoại khoa'), 'dent': ('Nha khoa',), 'all': ('Nhãn khoa', 'Ngoại khoa', 'Nha khoa')}
LINE_SURG = {'dao', 'chi', 'ghim', 'kim', 'moc'}
GCOL = ('lot', 'lotName', 'name', 'code', 'brand', 'maker', 'unit', 'qty', 'price', 'amt', 'win', 'spec', 'grp', 'mani', 'npp')
def goods_of(x):
    g = dict(zip(GCOL, list(x) + [''] * (len(GCOL) - len(x)))); g['npp'] = npp_of(g['win'])   # cùng tên gọi với NPP_ALL
    return g
def qty_txt(q, unit=''): return (f'{q:,.0f}'.replace(',', '.') if float(q or 0).is_integer() else f'{q:g}'.replace('.', ',')) + (f' {str(unit).lower()}' if unit else '') if q else '—'
def goods_brand(g):
    b, m = str(g.get('brand') or '').strip(), str(g.get('maker') or '').strip()
    return b if nk(b) and nk(b) in nk(m) or not m else (m if not b or nk(m) in nk(b) else f'{b} / {m}')
def goods_name(g, brand=False, url=''):
    """22/12/2026: tên hàng · mã sản phẩm (Ký mã hiệu trong hồ sơ) · phần; hàng hãng khác ghi thêm hãng"""
    sub = ['Mã: ' + (f"<b>{H(g['code'])}</b>" if g.get('code') else 'hồ sơ không ghi')]
    if brand: sub.append('Hãng: ' + H(std_brand(g)))
    if g.get('lot'): sub.append('Phần ' + H(g['lot']))
    return lk(url, H(g['name'][:150])) + '<br>' + K.mute(' · '.join(sub), raw=True)
def goods_table(rows, brand=False, cap=40, hl=None, url=''):
    r = [[goods_name(g, brand, url), qty_txt(g['qty'], g['unit']), vnd(g['price']) if g['price'] else '—', vnd(g['amt']) if g['amt'] else '—',
          H(short_bidder(g['win'])) + (f"<br>{K.mute('NPP / đại lý MMH: ' + g['npp'])}" if g.get('npp') else '')] for g in rows[:cap]]
    t = K.table(['Mặt hàng trúng thầu', 'Số lượng', 'Đơn giá (đ)', 'Thành tiền (đ)', 'Nhà thầu trúng'], r, widths=[290, 80, 85, 105, 140], first_bold=False, right={1, 2, 3}, hl=hl)
    return t + (K.p(K.mute(f'+ {len(rows) - cap} mặt hàng khác (xem PDF đính kèm)')) if len(rows) > cap else '')
# 22/12/2026 (sếp Hà: "bổ sung thêm hãng nào trúng; bên nha khoa đại lý trúng không có nghĩa là hàng MANI trúng") — hãng trúng THEO LOẠI HÀNG
GNAME = {'NK-TRAM-TAY': 'Trâm nội nha (tay, máy)', 'NK-TRAM-MAY': 'Trâm nội nha (tay, máy)', 'NK-TRAM-BIT': 'Dụng cụ trám bít ống tủy', 'NK-MUI-KHOAN': 'Mũi khoan nha khoa', 'NK-CHI': 'Chỉ khâu nha khoa',
         'NK-COMPOSITE': 'Composite', 'NK-KEO-DAN': 'Keo dán (bond)', 'NK-TAY-TRANG': 'Tẩy trắng răng', 'MK-DAO': 'Dao phẫu thuật nhãn khoa', 'MK-CHI': 'Chỉ khâu nhãn khoa', 'MK-KEP': 'Kìm vi phẫu',
         'MK-MOC-BE': 'Móc mở vùng bè', 'NG-MANIPLER': 'Kìm đính da, ghim da'}
NOBRAND = 'Hồ sơ không ghi hãng'
def std_brand(g): return 'MANI' if g.get('mani') else BS.std(g.get('brand'), g.get('maker'), g.get('name'), g.get('code')) or NOBRAND
def by_brand(G):
    """[(loại hàng, [(hãng, [dòng hàng])])] — loại có giá trị lớn trước; trong 1 loại: MANI trước, rồi hãng giá trị lớn, không ghi hãng cuối"""
    amt = lambda L: sum(g['amt'] or 0 for g in L); T = {}
    for g in G: T.setdefault(GNAME.get(g['grp'], 'Hàng MANI khác' if g['mani'] else 'Loại khác'), {}).setdefault(std_brand(g), []).append(g)
    return [(t, sorted(o.items(), key=lambda x: (x[0] != 'MANI', x[0] == NOBRAND, -amt(x[1])))) for t, o in sorted(T.items(), key=lambda x: -sum(amt(v) for v in x[1].values()))]
def brand_line(G):
    """"Composite: Coltene, Ivoclar Vivadent; Tẩy trắng răng: Ultradent" (chỉ hãng khác MANI)"""
    out = []
    for t, L in by_brand(G):
        n = [b for b, _ in L if b not in ('MANI', NOBRAND)]
        if n: out.append(f"{H(t)}: <b>{H(', '.join(n[:4]))}</b>" + (f' và {len(n) - 4} hãng khác' if len(n) > 4 else ''))
    return '; '.join(out)
def brand_table(G, cap=30):
    r = []; n = 0
    for t, L in by_brand(G):
        for i, (b, gs) in enumerate(L):
            n += 1
            if n > cap: continue
            it = '<br>'.join(f"{H(g['name'][:80])} · {qty_txt(g['qty'], g['unit'])}" for g in gs[:4]) + ('<br>' + K.mute(f'+ {len(gs) - 4} mặt hàng khác') if len(gs) > 4 else '')
            w = list(dict.fromkeys(g['win'] for g in gs if g['win'])); a = sum(g['amt'] or 0 for g in gs)
            r.append([f'<b>{H(t)}</b>' if not i else '', f'<b>{H(b)}</b>' if b != NOBRAND else K.mute(b), it, vnd(a) if a else '—',
                      '<br>'.join(H(short_bidder(x)) + (f"<br>{K.mute('NPP / đại lý MMH: ' + npp_of(x))}" if npp_of(x) else '') for x in w[:2]) + (f"<br>{K.mute(f'+ {len(w) - 2} nhà thầu')}" if len(w) > 2 else '')])
    t = K.table(['Loại hàng', 'Hãng trúng', 'Mặt hàng · số lượng', 'Thành tiền (đ)', 'Nhà thầu trúng'], r, widths=[110, 115, 240, 100, 135], first_bold=False, right={3}, hl=lambda x: x[1] == '<b>MANI</b>')
    return t + (K.p(K.mute(f'+ {n - cap} dòng khác (xem PDF đính kèm)')) if n > cap else '')
def load_rel(nos):
    """gói ⇒ {lots:{lots_key: {spec, grp, items, name}}, coded}. Máy chủ chưa có lệnh / lỗi ⇒ {} (đoán theo tên phần)"""
    out = {}; nos = sorted(set(nos))
    for i in range(0, len(nos), 40):
        r = post({'action': 'botNpp', 'op': 'rel', 'nos': ','.join(nos[i:i + 40])}, tries=2)
        if not r.get('ok'): log('  không đọc được phần có hàng MMH:', r.get('error')); break
        for b, o in (r.get('rel') or {}).items():
            out[b] = {'coded': bool(o.get('coded')), 'lots': {('*' if k == '*' else lots_key(k)): v for k, v in (o.get('lots') or {}).items()},
                      'rows': [goods_of(x) for x in (o.get('rows') or [])]}
    return out

def rel_lot(no, lot, ents, line='surg', inv='', saved=None):
    """21/12/2026 (người dùng: thư kết quả báo cả thủy tinh thể, cả chỉ khâu không phải nhãn khoa): phần có hàng nhóm SP MMH thật của đúng chuyên khoa?
    ⇒ (có báo?, thông tin phần). Ưu tiên file hàng hóa đã lọc chặt (REL); chưa có ⇒ đoán theo tên phần (lot_type + eye_rel, như phần NPP không dự)."""
    R = REL.get(no); lk = lots_key(lot)
    if R:                                              # gói đã có trong file hàng hóa (kết quả)
        x = R['lots'].get(lk) or (R['lots'].get('*') if not R['coded'] else None)
        if x is not None: return x.get('spec') in SPECS[line], x
        return False, None                             # phần không có hàng nhóm SP MMH (thủy tinh thể, chỉ khâu thường, vật tư khác…)
    nm = next((e[4] for e in ents if len(e) > 4 and e[4]), '')
    if not nm: return True, None                       # không có tên phần (gói không chia phần / dữ liệu cũ) ⇒ không đủ căn cứ để bỏ
    lt = lot_type(nm)
    if lt: return lt in (LINE_DENT if line == 'dent' else LINE_SURG | LINE_DENT if line == 'all' else LINE_SURG) and eye_rel(lt, nm, inv), None
    return bool(saved is not None and lk in saved), None   # tên phần chung chung ("Phần 3") ⇒ chỉ giữ phần đã báo lúc mở thầu

def npp_code(pk, me):
    """mã NPP đã chào ở phần không trúng: muasamcong không công bố ⇒ chỉ biết khi file thầu của NPP (Hùng Vĩ / iCare) có dòng SL × đơn giá = giá dự thầu"""
    bid = me[1] or 0
    c = [x for x in (pk.get('items') or []) if x.get('code') and x.get('qty') and x.get('price') and bid and abs(x['qty'] * x['price'] - bid) <= bid * 0.005]
    return f"{c[0]['code']} · {qty_txt(c[0]['qty'], c[0].get('unit'))}" if len({x['code'] for x in c}) == 1 else ''

def run_kq(pk, hits, st, fws=None, line='surg', solo=False):
    """Thư KẾT QUẢ gói thầu (viết lại 22/12/2026, người dùng: "làm sao xác định là NPP / đại lý MMH; mặt hàng trúng là gì phải ghi rõ từng dòng: tên, mã, số lượng, giá trị;
    không trúng thì làm sao biết MANI tham dự dòng nào, chỉ trúng thì mới biết").
    · Hàng MANI trúng = dòng hàng hóa trúng thầu ghi hãng / nhãn hiệu MANI trên muasamcong (botNpp op=rel ▸ rows), BẤT KỂ nhà thầu nào trúng.
    · "NPP / đại lý MMH" CHỈ gọi 6 tên đã đăng ký (NPP_ALL). Nhà thầu khác trúng hàng MANI ⇒ chỉ ghi tên, không gọi là đại lý, không liệt kê phần họ trượt.
    · Phần NPP đã đăng ký dự mà không trúng ⇒ hàng nào trúng, ai trúng, giá, lý do; mã NPP chào chỉ ghi khi file thầu của NPP có dòng khớp giá."""
    LR.load(post, [pk['no']])
    k = post({'action': 'botNpp', 'op': 'kq', 'no': pk['no']})
    if not k.get('ok') or not k.get('hasKq') or not k.get('lots'): log('  chưa có kết quả'); return False
    dent = line == 'dent'; ln = 'all' if fws else line
    def mark_none(why):
        log('  ' + why + ' ⇒ không gửi thư, ghi nhận đã xét')
        if MODE == 'live' and not fws:
            post({'action': 'botNpp', 'op': 'mark', 'no': pk['no'], 'stage': 'kq', 'none': 1, 'subject': '(' + why + ')', 'mode': 'live', 'line': 'dent' if dent else ''}, tries=2)
        return False
    kqd = dparse(k.get('kqDate')); G = [g for g in (REL.get(pk['no']) or {}).get('rows', []) if g['spec'] in SPECS[ln]]
    if pk['no'] not in REL and not ONLY and kqd and (datetime.date.today() - kqd).days <= 5:
        log('  danh sách hàng hóa của gói chưa tải / chưa gộp ⇒ chờ (tối đa 5 ngày sau ngày phê duyệt)'); return False
    saved = {x[0]: x for x in ((st.get('mo') or {}).get('lots') or []) if isinstance(x, list) and x}
    MANI = sorted([g for g in G if g['mani']], key=lambda g: -(g['amt'] or 0))
    OWN = sorted([g for g in G if g['npp'] and not g['mani']], key=lambda g: -(g['amt'] or 0))     # NPP đã đăng ký trúng hàng hãng khác cùng nhóm SP
    lost = []; named = False; nskip = 0; mmh = 0; nmine = 0
    for lot, ents in k['lots'].items():
        if lot.startswith('n:'): continue
        me = next((e for e in ents if npp_of(e[0]) and not (dent and npp_of(e[0]) in ('Hùng Vĩ', 'iCare'))), None)
        if me: named = True
        if not rel_lot(pk['no'], lot, ents, ln, pk.get('hospital', ''), saved)[0]: nskip += 1; continue
        if not me: continue
        nmine += 1
        if me[3]: mmh += (saved.get(lots_key(lot)) or [0, 0])[1] or 0; continue
        w = [e for e in ents if e[3]]; gl = [g for g in G if g['lot'] and lots_key(g['lot']) == lots_key(lot)] or ([g for g in G if not g['lot']] if len([x for x in k['lots'] if not x.startswith('n:')]) == 1 else [])
        lnm = next((e[4] for e in ents if len(e) > 4 and e[4]), '')
        what = '<br>'.join(f"{H(g['name'][:90])}<br>" + K.mute(' · '.join(x for x in ['Mã: ' + H(g['code']) if g['code'] else '', H(goods_brand(g)[:40]), qty_txt(g['qty'], g['unit'])] if x), raw=True) for g in gl[:3])
        if len(gl) > 3: what += '<br>' + K.mute(f'+ {len(gl) - 3} mặt hàng khác')
        c = npp_code(pk, me)
        lost.append([(what or H(lnm[:110]) or '—') + (f"<br>{K.mute('Phần ' + lot.upper())}" if lot != '*' else ''),
                     '<br>'.join(f'{H(short_bidder(e[0]))}<br>{vnd(e[1])} đ' for e in w[:2]) or 'Không nhà thầu nào trúng',
                     f'{H(npp_of(me[0]))}<br>{vnd(me[1])} đ' + (f"<br>{K.mute('Mã chào: ' + c)}" if c else ''), H(me[2] or 'Hồ sơ không ghi lý do')])
    if nskip: log(f'  bỏ {nskip} phần không có hàng nhóm SP MMH')
    reg = pk['npp'] if npp_of(pk['npp']) or pk['npp'] in NPPRE else ''
    if not MANI and not OWN and not lost:
        if not reg and not fws: return mark_none('không có hàng MANI trúng')          # gói chỉ vào danh sách vì nhà thầu ngoài trúng hàng MANI ⇒ dữ liệu đã đổi
        if not G:
            if pk['no'] in REL or nskip: return mark_none('kết quả không có phần hàng nhóm SP MMH')
            log('  chưa xác định được phần có hàng MMH ⇒ chờ lượt sau'); return False
    R = {'pk': pk, 'I': {}, 'inv': pk['hospital'], 'name': pk['tender']}
    if dent: R['line'] = 'dent'
    kd = kqd or datetime.date.today(); dur = months(str(pk.get('dur') or ''), 12); start = add_month(kd, 1)
    ta = sum(g['amt'] or 0 for g in MANI); fy, _, cw, _, _ = fy_split(ta, start, dur) if ta else (0, 0, 0, 0, 0)
    _, _, cm, _, _ = fy_split(mmh, start, dur) if mmh else (0, 0, 0, 0, 0)
    winners = list(dict.fromkeys(g['win'] for g in MANI))
    wtxt = ', '.join(H(short_bidder(w)) + (f' (NPP / đại lý MMH: {npp_of(w)})' if npp_of(w) else '') for w in winners[:4]) + (f' và {len(winners) - 4} nhà thầu khác' if len(winners) > 4 else '')
    if MANI: head = f"<b>hàng MANI trúng {len(MANI)} mặt hàng</b>" + (f", tổng giá trị <b>{vnd(ta)} đ</b>" if ta else '')
    elif OWN: head = f"<b>không có hàng MANI trúng thầu</b>; {H(', '.join(sorted({g['npp'] for g in OWN})))} trúng {len(OWN)} mặt hàng của hãng khác"
    else: head = '<b>không có hàng MANI trúng thầu</b>'
    if not MANI and reg and not named: head += f"; danh sách nhà thầu của kết quả không có tên {H(reg)} (có thể dự trong liên danh, hoặc không dự)"
    elif not MANI and fws and not named: head += '; các nhà phân phối và đại lý của MMH không tham dự'
    BB = by_brand(G); oth = [(t, L) for t, L in BB if not any(b == 'MANI' for b, _ in L)]     # loại hàng không có MANI trúng
    if MANI: head = head.replace(' mặt hàng</b>', ' mặt hàng</b> (' + H(', '.join(t.split(' (')[0].lower() if not t.startswith('Hàng') else t for t, L in BB if any(b == 'MANI' for b, _ in L))) + ')', 1)
    if 0 < len(oth) <= 3 and brand_line([g for _, L in oth for _, gs in L for g in gs]): head += '. Hãng khác trúng: ' + brand_line([g for _, L in oth for _, gs in L for g in gs])
    elif oth: head += f". {len(oth)} loại hàng {'còn lại ' if MANI else ''}do hãng khác trúng ({H(', '.join(t.split(' (')[0].lower() for t, _ in oth))}), tên hãng ở bảng Hãng trúng theo loại hàng"
    src = K.links([(f.get('kind') or f.get('name'), f.get('url')) for f in k.get('files', []) if re.search(r'kết quả|danh sách', (f.get('kind') or '') + (f.get('name') or ''), re.I)])
    uh, un = pk_url(hits, 'hh'), pk_url(hits, 'nt')
    lostn = sorted({npp_of(n) for n in [re.sub(r'<br>.*', '', r[2]) for r in lost]} - {''})
    def core_rows(who, cap=40, withFy=True):   # withFy=False: PDF không in bảng doanh số FY (artifact của kho công khai)
        r = []; n = [0]
        def sec(t): n[0] += 1; r.append(K.h(n[0], t))
        if who: r.append(K.p(f'Dear {H(who)},'))
        r.append(K.p(f"Hệ thống Theo dõi thầu thông báo gói thầu tại {lk(uh, '<b>' + H(pk['hospital']) + '</b>')} đã có kết quả lựa chọn nhà thầu"
                     + (f" ngày {kd.strftime('%d/%m/%Y')}" if kqd else '') + f": {head}."))
        fr = fy_rows(who, dent) if withFy else []
        if fr: n[0] = 1; r += fr
        sec('Thông tin gói thầu')
        kvp = [('Chủ đầu tư', lk(uh, H(pk['hospital']))), ('Gói thầu', lk(uh, H(pk['tender'] or 'Xem hồ sơ gói thầu')) + f'<br>{K.mute("TBMT " + pk["no"])}{LR.note(pk["no"])}')]
        if MANI:
            kvp.append(('Hàng MANI trúng', f'<b>{len(MANI)}</b> mặt hàng' + (f' · <b>{vnd(ta)} đ</b> ({usd(ta)})' if ta else '')))
            kvp.append(('Nhà thầu trúng hàng MANI', lk(un, wtxt)))
            if ta: kvp.append((f'Giá trị trong FY{fy}', f'{usd(cw)} · hợp đồng {dur} tháng từ {start.strftime("%m/%Y")}' + ('' if pk.get('dur') else ' (tạm tính)')))
        if mmh: kvp.append(('Doanh số MMH ước tính', f'{usd(mmh / dur)}/tháng · trong FY{fy_split(mmh, start, dur)[0]} {usd(cm)}'))
        if src: kvp.append(('Tài liệu', src))
        r.append(K.kv(kvp))
        if G: sec('Hãng trúng theo loại hàng'); r.append(brand_table(G, 30 if cap < 100 else 400))
        if MANI: sec('Chi tiết hàng MANI trúng thầu'); r.append(goods_table(MANI, cap=cap, url=uh))
        if lost:
            sec(f"Phần {', '.join(lostn) or 'nhà phân phối MMH'} dự thầu, không trúng")
            r.append(K.table(['Mặt hàng trúng của phần', 'Nhà thầu trúng · giá trúng', 'NPP / đại lý MMH dự thầu', 'Lý do không trúng'], lost[:cap], widths=[260, 150, 130, 160], first_bold=False, right=set()))
            if len(lost) > cap: r.append(K.p(K.mute(f'+ {len(lost) - cap} phần khác (xem PDF đính kèm)')))
            r.append(K.p(K.mute('Muasamcong chỉ công bố mặt hàng của nhà thầu trúng, không công bố mặt hàng nhà thầu không trúng đã chào.')))
        if cap >= 100 and len(G) > len(MANI): sec('Chi tiết hàng hãng khác trúng thầu'); r.append(goods_table(sorted([g for g in G if not g['mani']], key=lambda g: (GNAME.get(g['grp'], ''), -(g['amt'] or 0))), brand=True, cap=cap))   # chỉ PDF
        r.append(K.sign())
        return r
    d = os.path.join(WORK, pk['no']); os.makedirs(d, exist_ok=True)
    pdf = make_pdf(f"Kết quả · {pk['hospital']} · {pk['no']}" + (' · phần nha khoa' if dent else ''), K.doc(core_rows('', 400, False)), os.path.join(d, f"{pk['no']} - Ket qua" + (' - nha khoa' if dent else '') + ".pdf"))
    shutil.copy(pdf, os.path.join(OUTD, os.path.basename(pdf)))
    ok = False
    for fw, pic in (fws or [('', '')]):
        b = K.doc(core_rows(pic or to_name(R)))
        subj = f"[Thầu] Kết quả gói thầu – {pk['hospital'][:80]} – {pk['no']}" + (' · phần nha khoa' if dent else '')
        open(os.path.join(d, pk['no'] + (f' - {fw}' if fw else '') + (' - nha khoa' if dent else '') + ' - ket qua.html'), 'w', encoding='utf-8').write(K.page(b, subj))
        r = send(pk['no'], 'kq', subj, b, [], [pdf], R, fw=fw, extra={'solo': 1} if solo else None)
        ok = ok or bool(r.get('ok'))
    return ok

def resend_kq(day):
    """22/12/2026 (người dùng: "gửi lại các thông báo sáng nay, gửi vào đúng luồng email đã gửi"): mọi thư KẾT QUẢ đã gửi ngày `day` ⇒ dựng lại theo mẫu hiện tại,
    trả lời ngay trong luồng cũ (máy chủ botNpp op=prep force=1 trả msgId thư kết quả đã gửi). Chỉ thư kết quả (stage kq), cùng người nhận như cũ."""
    global FORCE
    st = post({'action': 'botNpp', 'op': 'state'}); S, DS, FS = st.get('state') or {}, st.get('dstate') or {}, st.get('fstate') or {}
    # đã gửi lại 1 lần rồi ⇒ thôi, trừ khi chạy tay có chọn "force" VÀ nêu đích danh số TBMT (vd. đổi mẫu thư, người dùng yêu cầu gửi lại đúng 1 gói)
    again = bool(ONLY) and os.environ.get('NPP_FORCE') == '1'
    sent = lambda x: bool(x and str((x.get('kq') or {}).get('at') or '')[:10] == day and (x.get('kq') or {}).get('msgId') and (again or not (x.get('kq') or {}).get('re')))   # re = đã gửi lại rồi
    J = [(no, 'surg', x, None) for no, x in S.items() if no.startswith('IB') and sent(x)] + [(no, 'dent', x, None) for no, x in DS.items() if no.startswith('IB') and sent(x)]
    J += [(no, 'surg', x, fw) for no, o in FS.items() if no.startswith('IB') for fw, x in o.items() if sent(x)]
    if ONLY: J = [j for j in J if j[0] in ONLY]
    log(f'Thư kết quả đã gửi ngày {day}: {len(J)} (phần nha khoa {sum(1 for j in J if j[1] == "dent")} · gói theo dõi riêng {sum(1 for j in J if j[3])})')
    if not J or MODE == 'plan': return len(J)
    nos = sorted({j[0] for j in J}); ALL = load_npp(full=True); H1 = load_hits(set(nos)); REL.update(load_rel(nos)); META = {}
    for ln in ('surg', 'dent'):
        mt = post({'action': 'botMeet', 'from': '2026-09-01', 'to': datetime.date.today().isoformat(), 'line': ln}, tries=2)
        for r in mt.get('N') or []: META.setdefault(bare(r[0]), (r[7], r[8], npp_of(r[2]) or r[2]))
        for r in mt.get('W') or []: META.setdefault(bare(r[0]), (r[8], r[9], ''))
    FORCE = True; ONLY[:] = nos; done = 0
    for no, ln, x, fw in sorted(J, key=lambda j: j[0]):
        m = META.get(no) or ('', '', ''); hs = H1.get(no, [])
        pk = dict(ALL.get(no) or {'no': no, 'npp': m[2], 'hospital': m[0], 'city': m[1], 'tender': '', 'items': [], 'dur': None})
        pk['hospital'] = pk['hospital'] or next((h.get('inv') for h in hs if h.get('inv')), ''); pk['tender'] = pk['tender'] or next((h.get('name') for h in hs if h.get('name')), '')
        log(f'== gửi lại {no} ({pk["hospital"]}) · {ln}' + (f' · theo dõi' if fw else ''))
        try: done += 1 if run_kq(pk, hs, x, fws=[(fw, '')] if fw else None, line=ln, solo='mo' not in x) else 0
        except Exception as e:
            import traceback; log('  LỖI:', e); traceback.print_exc(); FAIL.append(no)
    log(f'Đã gửi lại {done}/{len(J)} thư.')
    return len(J)

OUTD = os.path.join(REPO, 'npp-out'); os.makedirs(OUTD, exist_ok=True)

def main():
    if not KEY: log('Thiếu WT_BOT_KEY'); sys.exit(1)
    day = os.environ.get('NPP_RESEND') or ''
    if day:                                              # gửi lại thư kết quả của 1 ngày (workflow mode = resend)
        n = resend_kq(datetime.date.today().isoformat() if day == 'today' else day)
        go = os.environ.get('GITHUB_OUTPUT')
        if MODE == 'plan' and go: open(go, 'a').write(f'need={1 if n else 0}\n')
        open(os.path.join(OUTD, 'log.txt'), 'w', encoding='utf-8').write('\n'.join(LOG))
        if FAIL: log('Gửi lỗi:', ', '.join(map(str, FAIL))); sys.exit(1)
        return
    ALL = load_npp(full=True)
    P = {k: v for k, v in ALL.items() if v['pending']}
    if ONLY: P = {k: v for k, v in P.items() if k in ONLY}
    sw = os.environ.get('NPP_SWITCH') or ''
    if MODE == 'plan' and sw in ('on', 'off'):           # bật / tắt gửi thật (Script Property NPPM_ON)
        r = post({'action': 'botNpp', 'op': sw}); log(f'Gửi thật: {"BẬT" if r.get("on") else "TẮT"}', '' if r.get('ok') else r.get('error'))
    st = post({'action': 'botNpp', 'op': 'state'}); S = st.get('state') or {}
    # 21/12/2026 (rà soát: 5 gói có kết quả từ 01–09/12 mà chưa từng có thư kết quả): NPP tự ghi Win / Fail vào file trước khi hệ thống thấy kết quả
    # ⇒ gói rời danh sách Pending ⇒ không bao giờ được xét. Nay mọi gói ĐÃ GỬI thư mở thầu (≤ 150 ngày) mà chưa gửi thư kết quả đều được xét tiếp.
    def _recent(x):
        try: return (datetime.date.today() - datetime.date.fromisoformat(str(x or '')[:10])).days <= 150
        except Exception: return False
    LATE = {no: ALL[no] for no in S if no in ALL and no not in P and 'mo' in (S.get(no) or {}) and 'kq' not in S[no] and _recent((S[no].get('mo') or {}).get('at'))
            and (not ONLY or no in ONLY)}
    log(f'Gói NPP Pending: {len(P)} · đang dự (chưa gửi thư kết quả): {len(pending_now(S, P))} · đã gửi thư mở thầu, chờ kết quả dù file NPP đã ghi kết quả: {len(LATE)} · đã gửi: {len(S)} · gửi thật: {"bật" if st.get("on") else "tắt"}')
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
    H = load_hits(set(P) | set(FP) | set(LATE))
    if MODE != 'plan': LR.load(post, set(P) | set(FP) | set(LATE))
    todo = []
    for no, pk in sorted(list(P.items()) + list(LATE.items())):
        late = no in LATE
        tgt = os.environ.get('NPP_TARGET') if MODE == 'plan' else MODE
        s = (S.get('_test', {}) if tgt == 'test' else S).get(no, {}); files = [f for h in H.get(no, []) for f in h.get('files', [])]
        has_bb = bool(pick(files, r'biên bản mở thầu') and pick(files, r'nhà thầu tham dự'))
        has_ky = bool(pick(files, r'yêu cầu về kỹ thuật|chương v\b|chuong v|yeu cau ky thuat'))
        has_tb = bool(pick(files, r'thông báo mời thầu'))
        if late: pass                                      # chỉ còn chờ thư kết quả
        elif tgt not in ('live', 'test') or 'mo' not in s or (FORCE and ONLY):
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
    # 03/12/2026 (người dùng: gói có cả dòng nha khoa ⇒ vẫn gửi PIC sales nha khoa): thư riêng phần nha khoa, 1 lần / gói (trạng thái NPPD_)
    DS = st.get('dstate') or {}
    for no, pk in sorted(P.items()):
        tgt = os.environ.get('NPP_TARGET') if MODE == 'plan' else MODE
        ds = DS.get(('T:' if tgt == 'test' else '') + no) or {}
        files = [f for h in H.get(no, []) for f in h.get('files', [])]
        if not (pick(files, r'biên bản mở thầu') and pick(files, r'nhà thầu tham dự')): continue
        live = tgt in ('live', 'test')
        if not live or 'mo' not in ds or (FORCE and ONLY): todo.append((no, 'dmo'))
        elif (ds.get('mo') or {}).get('noKy') and not (ds.get('mo') or {}).get('none') and 'ky' not in ds and pick(files, r'yêu cầu về kỹ thuật|chương v\b|chuong v|yeu cau ky thuat'): todo.append((no, 'dky'))
        # 21/12/2026 (người dùng: "không thấy gửi kết quả bên nha khoa"): thư kết quả phần nha khoa (trả lời luồng thư mở thầu phần nha khoa)
        if live and 'mo' in ds and not (ds.get('mo') or {}).get('none') and 'kq' not in ds and not (FORCE and ONLY):
            if any(re.search(r'danh sách nhà thầu', f.get('kind', '') + ' ' + f.get('name', ''), re.I) for f in files) or ONLY or VN_HOUR == 18: todo.append((no, 'dkq'))
    # 21/12/2026: gói ĐẠI LÝ NHA KHOA của MMH (Meci · S.P.I · Nam Dũng · Việt Thái) dự — không có file thầu riêng ⇒ lấy từ sổ "Thông tin thầu MANI" ②
    # (phần có hàng nhóm SP nha khoa, đã có kết quả Win / Fail) ⇒ 1 thư kết quả phần nha khoa / gói tới PIC nha khoa theo miền (không có thư mở thầu trước).
    DSOLO = {}
    tgt = os.environ.get('NPP_TARGET') if MODE == 'plan' else MODE
    if tgt in ('live', 'test', 'dry', 'preview') or MODE == 'plan':
        days = int(os.environ.get('NPP_DKQ_DAYS') or 45); cut = (datetime.date.today() - datetime.timedelta(days=days)).isoformat()
        mt = post({'action': 'botMeet', 'from': '2026-09-01', 'to': datetime.date.today().isoformat(), 'line': 'dent'}, tries=2)
        if mt.get('ok'):
            for r in mt.get('N') or []:
                no, npp, res, appr, inv, prov = bare(r[0]), npp_of(r[2]) or r[2], r[4], str(r[6] or ''), r[7], r[8]
                if not re.match(r'^IB\d{8,12}$', no) or res not in ('W', 'F') or npp in ('Hùng Vĩ', 'iCare') or (appr and appr < cut and not ONLY): continue
                if ONLY and no not in ONLY: continue
                ds = DS.get(('T:' if tgt == 'test' else '') + no) or {}
                if 'kq' in ds or 'mo' in ds or no in DSOLO: continue          # đã xét / đi luồng có thư mở thầu phần nha khoa
                DSOLO[no] = {'no': no, 'npp': npp, 'hospital': inv or '', 'city': prov or '', 'tender': '', 'items': [], 'pending': False, 'dur': None}
            nag = 0
            # 22/12/2026: hàng MANI nha khoa TRÚNG (sổ Thông tin thầu MANI ①) do BẤT KỲ nhà thầu nào ⇒ cũng gửi thư kết quả phần nha khoa.
            # Nhà thầu không nằm trong 6 NPP / đại lý đã đăng ký ⇒ thư chỉ ghi tên nhà thầu ở dòng hàng trúng, KHÔNG gọi là đại lý (run_kq).
            for r in mt.get('W') or []:
                no = bare(r[0]); appr = str(r[5] or ''); win = (r[13] if len(r) > 13 else '') or ''
                if not re.match(r'^IB\d{8,12}$', no) or not r[10] or not win or (appr and appr < cut and not ONLY): continue
                if ONLY and no not in ONLY: continue
                ds = DS.get(('T:' if tgt == 'test' else '') + no) or {}
                if 'kq' in ds or 'mo' in ds: continue
                if no not in DSOLO:
                    DSOLO[no] = {'no': no, 'npp': '', 'hospital': r[8] or '', 'city': r[9] or '', 'tender': '', 'items': [], 'pending': False, 'dur': None}
                    nag += 0 if npp_of(win) else 1
            log(f'Gói đại lý nha khoa có kết quả (≤ {days} ngày, chưa gửi thư): {len(DSOLO)} · trong đó {nag} gói hàng MANI do nhà thầu ngoài danh sách NPP / đại lý trúng')
        else: log('  không đọc được sổ Thông tin thầu MANI (nha khoa):', mt.get('error'))
    for no in sorted(DSOLO):
        if tgt in ('live', 'test') or MODE in ('dry', 'preview'): todo.append((no, 'dsolo'))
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
    need = sum(1 for _, t, _ in todo if t in ('mo', 'kq', 'ky', 'dmo', 'dky', 'dkq', 'dsolo'))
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
    kqn = {no for no, t, _ in todo if t in ('kq', 'dkq', 'dsolo')}
    if kqn:
        REL.update(load_rel(kqn)); log(f'Phần có hàng nhóm SP MMH: {len(REL)}/{len(kqn)} gói đã có trong file hàng hóa')
    miss = {no for no in DSOLO if no not in H}
    if miss: H.update(load_hits(miss))
    for no, pk in DSOLO.items():
        hs = H.get(no, [])
        pk['tender'] = next((h.get('name') for h in hs if h.get('name')), '') or pk['tender']
        pk['hospital'] = pk['hospital'] or next((h.get('inv') for h in hs if h.get('inv')), '')
    for no, t, fws in todo:
        if t == 'queue': continue   # bước plan đã đặt tải
        if done >= MAXN: continue
        done += 1
        pk = FP[no] if fws else (P.get(no) or LATE.get(no) or DSOLO[no])
        log(f'== {no} ({"theo dõi: " + ", ".join(w[1] for w in fws) if fws else pk["npp"]}, {pk["hospital"]}) · {t}')
        try:
            if t in ('mo', 'ky'): run_mo(pk, H.get(no, []), t, fws=fws)
            elif t in ('dmo', 'dky'): run_mo(pk, H.get(no, []), t[1:], line='dent')
            elif t == 'dkq': run_kq(pk, H.get(no, []), DS.get(('T:' if MODE == 'test' else '') + no) or {}, line='dent')
            elif t == 'dsolo': run_kq(pk, H.get(no, []), {}, line='dent', solo=True)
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
