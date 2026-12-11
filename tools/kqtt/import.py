"""Nhập 39 file KQTT người dùng đã tải tay (28/10/2026) vào Google Sheet "KQTT theo từ khoá" (MMH_WatchKqtt.gs, lệnh botKqtt put).
Nguồn: kho CÔNG KHAI ManiMedicalHanoi/Tender-Result ▸ raw/KQTT/<đợt>/ + manifest.csv (từ khoá của từng file).
Chạy trong workflow "KQTT theo từ khoá — nhập dữ liệu cũ" (secret WT_BOT_KEY). Máy chủ bỏ dòng trùng ⇒ chạy lại không nhân đôi.
  KQ_SRC=<thư mục raw/KQTT>  KQ_ONLY=<từ khoá, cách dấu phẩy>  KQ_DRY=1 (chỉ đếm)"""
import csv, json, os, sys, time, urllib.request
from openpyxl import load_workbook

SRC = os.environ.get('KQ_SRC', 'tr/raw/KQTT')
ONLY = [x.strip().lower() for x in os.environ.get('KQ_ONLY', '').split(',') if x.strip()]
DRY = os.environ.get('KQ_DRY') == '1'
KEY = os.environ.get('WT_BOT_KEY', '')
URL = json.load(open('backends.json'))['tender-info']['url']
CHUNK = 1500

def post(body):
    data = json.dumps(dict(body, key=KEY)).encode()
    for i in range(5):
        try:
            req = urllib.request.Request(URL, data=data, headers={'Content-Type': 'application/json'})
            t = urllib.request.urlopen(req, timeout=330).read().decode()
            r = json.loads(t)
            if r.get('ok') or r.get('code') != 'BUSY': return r
        except Exception as e:
            print('  lỗi mạng / phản hồi:', str(e)[:200])
        time.sleep(10 * (i + 1))
    return {'ok': False, 'error': 'không gọi được máy chủ'}

def cell(v):
    if v is None: return ''
    if hasattr(v, 'strftime'): return v.strftime('%d/%m/%Y')
    if isinstance(v, float) and v.is_integer(): v = int(v)
    return str(v)

if not KEY and not DRY: sys.exit('Thiếu secret WT_BOT_KEY')
man = list(csv.DictReader(open(os.path.join(SRC, 'manifest.csv'), encoding='utf-8-sig')))
tot = 0
for m in man:
    kw = m['tu_khoa'].strip()
    if ONLY and kw.lower() not in ONLY: continue
    path = os.path.join(SRC, m['dot_tai'], m['file'])
    ws = load_workbook(path, read_only=True, data_only=True).worksheets[0]
    rows = [[cell(c) for c in r] for r in ws.iter_rows(values_only=True)]
    hi = next((i for i, r in enumerate(rows) if 'STT' in [x.strip() for x in r] and any('Mã TBMT' in x for x in r)), -1)
    if hi < 0: print('✗', m['file'], 'không thấy dòng tiêu đề'); continue
    head = [x.strip() for x in rows[hi]]
    data = [r[:len(head)] + [''] * (len(head) - len(r)) for r in rows[hi + 1:] if any(x.strip() for x in r)]
    to = m['dot_tai']
    print(f'· {kw}: {len(data)} dòng ({m["ngay_dang_tai_min"]} → {m["ngay_dang_tai_max"]})', flush=True)
    tot += len(data)
    if DRY: continue
    add = dup = 0
    for i in range(0, max(len(data), 1), CHUNK):
        part = data[i:i + CHUNK]; last = i + CHUNK >= len(data)
        r = post({'action': 'botKqtt', 'op': 'put', 'kw': kw, 'from': m['ngay_dang_tai_min'], 'to': to, 'head': head, 'rows': part,
                  'last': 1 if last else 0, 'total': len(data), 'add0': add, 'dup0': dup, 'dev': 'Nhập dữ liệu tải tay 28/10/2026'})
        if not r.get('ok'): print('  ✗', r.get('error')); break
        add += r.get('add', 0); dup += r.get('dup', 0)
    print(f'  ✓ mới {add} · trùng {dup}', flush=True)
print('Tổng', tot, 'dòng')
