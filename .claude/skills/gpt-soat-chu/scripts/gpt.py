#!/usr/bin/env python3
"""Nhờ ChatGPT viết lại câu chữ, chạy ngay trong phiên Claude (cloud hoặc máy tính), dùng gói ChatGPT của người dùng qua Codex CLI. Không cần khoá API.

  gpt.py kiem                       đã cài, đã đăng nhập ChatGPT chưa
  gpt.py noi                        cài Codex CLI nếu thiếu, xin mã đăng nhập, in đường dẫn + mã (hạn 15 phút), tiến trình chờ chạy ngầm
  gpt.py soat <vào> [--ra tệp] [--boi-canh tệp.md] [--dan "góp ý"] [--loc "Tổng quan"] [--lo 80]
                                    <vào>: .xlsx (cột Mã · Nằm ở · Chữ hiện tại), .json ([{id, o, chu}]) hoặc .txt (mỗi dòng một câu)
                                    soát theo lô, lô đầu chốt thuật ngữ rồi áp dụng cho các lô sau; máy kiểm từng câu; ghi <ra>.json và <ra>.xlsx
  gpt.py hoi <đề-bài.md> [--ra tệp]  một câu hỏi tự do (bố cục nội dung, bài đăng, email), in câu trả lời
  gpt.py de-bai <vào> …             chỉ in đề bài để dán tay vào ChatGPT;  gpt.py nhan <vào> <trả-lời.txt>: nhận câu trả lời đã dán về

Máy KHÔNG gửi gì ngoài câu chữ và tệp bối cảnh bạn chỉ định. Không gửi giá, doanh số, tên khách hàng, tài liệu mật."""
import sys, os, re, json, shutil, subprocess, tempfile, time

NHAT_KY = os.path.join(tempfile.gettempdir(), 'codex_dang_nhap.txt')
CAM = ['trọng điểm', 'tốt nhất', 'số một', 'hàng đầu', 'hoàn hảo', 'tuyệt đối', 'đột phá', 'vượt trội', 'không chỉ']
SCHEMA = {'type': 'object', 'additionalProperties': False, 'required': ['thuat_ngu', 'cau'], 'properties': {
    'thuat_ngu': {'type': 'array', 'items': {'type': 'object', 'additionalProperties': False, 'required': ['khai_niem', 'dung', 'khong_dung'], 'properties': {'khai_niem': {'type': 'string'}, 'dung': {'type': 'string'}, 'khong_dung': {'type': 'string'}}}},
    'cau': {'type': 'array', 'items': {'type': 'object', 'additionalProperties': False, 'required': ['id', 'moi', 'ly_do'], 'properties': {'id': {'type': 'string'}, 'moi': {'type': 'string'}, 'ly_do': {'type': 'string'}}}}}}


def sach(s): return re.sub(r'\x1b\[[0-9;]*m', '', s)


def kiem():
    if not shutil.which('codex'): return 'Chưa cài Codex CLI. Chạy: gpt.py noi'
    r = subprocess.run(['codex', 'login', 'status'], capture_output=True, text=True)
    return None if sach(r.stdout + r.stderr).strip().lower().startswith('logged in') else 'Chưa đăng nhập ChatGPT. Chạy: gpt.py noi'


def noi():
    if kiem() is None: print('Đã nối ChatGPT.'); return
    if not shutil.which('codex'):
        r = subprocess.run(['npm', 'install', '-g', '@openai/codex'], capture_output=True, text=True)
        if r.returncode: sys.exit('Không cài được Codex CLI: ' + (r.stderr or r.stdout)[-600:])
    with open(NHAT_KY, 'w') as f: subprocess.Popen(['codex', 'login', '--device-auth'], stdout=f, stderr=subprocess.STDOUT, start_new_session=True)
    for _ in range(30):
        time.sleep(1); t = sach(open(NHAT_KY, encoding='utf-8', errors='ignore').read()); u, m = re.search(r'https://\S+', t), re.search(r'\b[A-Z0-9]{4}-[A-Z0-9]{4,6}\b', t)
        if u and m: print(f'Mở {u.group(0)}\nĐăng nhập ChatGPT rồi nhập mã: {m.group(0)}\nMã hết hạn sau 15 phút. Nhập xong chạy: gpt.py kiem'); return
    sys.exit('Chưa lấy được mã. Mạng của phiên có thể chặn auth.openai.com, chatgpt.com, api.openai.com.\n' + sach(open(NHAT_KY, errors='ignore').read())[-600:])


def goi(de, schema=None):
    """một lượt gọi ChatGPT trong thư mục rỗng: chỉ đọc, không vào mạng, không lưu phiên"""
    loi = kiem()
    if loi: sys.exit(loi)
    with tempfile.TemporaryDirectory() as t:
        L = ['codex', 'exec', '--ephemeral', '--skip-git-repo-check', '-s', 'read-only', '--web-search', 'disabled', '--color', 'never', '-o', 'tra-loi.txt']
        if schema:
            json.dump(schema, open(os.path.join(t, 'dang.json'), 'w')); L += ['--output-schema', 'dang.json']
        r = subprocess.run(L + ['-'], input=de, text=True, capture_output=True, cwd=t, timeout=900); f = os.path.join(t, 'tra-loi.txt')
        x = open(f, encoding='utf-8').read().strip() if os.path.exists(f) else ''
    if not x: sys.exit('ChatGPT không trả lời: ' + sach(r.stderr or r.stdout)[-1200:])
    return x


def doc(p):
    """⇒ [{id, o, chu}]"""
    e = os.path.splitext(p)[1].lower()
    if e == '.xlsx':
        import openpyxl
        V = list(openpyxl.load_workbook(p, read_only=True).worksheets[0].iter_rows(values_only=True)); H = [str(h or '').lower() for h in V[0]]
        c = lambda *k: next((i for i, h in enumerate(H) if any(x in h for x in k)), None); a, b, d = c('mã'), c('nằm ở', 'vị trí'), c('hiện tại')
        if d is None: sys.exit('File Excel cần cột "Chữ hiện tại".')
        return [{'id': str(r[a] if a is not None else n), 'o': str(r[b] or '') if b is not None else '', 'chu': str(r[d])} for n, r in enumerate(V[1:], 1) if r[d]]
    if e == '.json': return [x if isinstance(x, dict) and 'chu' in x else {'id': str(n), 'o': '', 'chu': x} for n, x in enumerate(json.load(open(p, encoding='utf-8')), 1)]
    return [{'id': str(n), 'o': '', 'chu': l.strip()} for n, l in enumerate(open(p, encoding='utf-8'), 1) if l.strip()]


def de_bai(L, boi='', dan='', tn=None):
    return f"""Bạn là biên tập viên giao diện tiếng Việt cho ứng dụng nội bộ của một công ty phân phối thiết bị y tế. Chỉ trả lời bằng văn bản theo đúng dạng yêu cầu, không chạy lệnh, không tạo tệp.

BỐI CẢNH
{boi.strip() or 'Người dùng là nhân viên kinh doanh phụ trách bệnh viện, đa số dùng điện thoại, không rành kỹ thuật.'}
{('GÓP Ý CỦA NGƯỜI ĐẶT HÀNG: ' + dan) if dan else ''}

QUY TẮC
- Một khái niệm chỉ dùng một từ ở mọi câu.{' Thuật ngữ đã chốt ở dưới, phải dùng đúng.' if tn else ' Chốt bảng thuật ngữ trước rồi áp dụng.'}
- Ngắn, rõ, trang trọng. Nút tối đa 4 từ, tiêu đề tối đa 7 từ. Câu mới không dài hơn câu cũ quá 30 phần trăm.
- Giữ nguyên số lượng ký hiệu {{1}}, {{2}}, {{3}} trong từng câu: ứng dụng điền số hoặc tên vào đó. Được đổi vị trí.
- Giữ nguyên tên riêng: MANI, MMH, MMG, Sales, Tender Map, PDF, Excel, USD, VNĐ và chữ viết hoa hay viết thường ở đầu câu.
- Không đổi ý nghĩa, không thêm con số hay cam kết. Không quảng cáo, không biểu tượng cảm xúc, không dấu gạch dài. Không dùng: {', '.join(CAM)}.
- Câu đã ổn: trả lại đúng câu cũ, "ly_do" để rỗng. Câu có đổi: "ly_do" tối đa 12 từ.
{('THUẬT NGỮ ĐÃ CHỐT' + chr(10) + chr(10).join('- ' + x['khai_niem'] + ': dùng "' + x['dung'] + '"' + (', không dùng "' + x['khong_dung'] + '"' if x['khong_dung'] else '') for x in tn)) if tn else ''}

CÁC CÂU (id | nằm ở | câu hiện tại)
""" + '\n'.join(f"{x['id']} | {x['o']} | {x['chu']}" for x in L) + f"""

TRẢ VỀ một khối JSON: {{"thuat_ngu": [{{"khai_niem", "dung", "khong_dung"}}], "cau": [{{"id", "moi", "ly_do"}}]}}. Đủ {len(L)} câu, đúng id."""


def soi(cu, moi):
    """lý do không dùng được câu mới; rỗng = đạt"""
    O = []; ph = lambda s: sorted(re.findall(r'\{\d+\}', s))
    if not moi.strip(): O.append('trống')
    if ph(cu) != ph(moi): O.append('mất hoặc thừa ký hiệu {n}')
    if len(moi) > len(cu) * 1.3 + 8: O.append('dài hơn câu cũ quá nhiều')
    for t in ('MANI', 'MMH', 'USD', 'PDF', 'Excel'):
        if t in cu and t not in moi: O.append('mất chữ ' + t)
    O += [f'có từ không dùng "{w}"' for w in CAM if w in moi.lower() and w not in cu.lower()]
    if cu.isascii() and cu.islower() and ' ' in cu and not moi.isascii(): O.append('câu gốc viết không dấu, có thể là chữ dùng để so khớp trong mã, đừng đổi')
    if re.search(r'[—–]|[\U0001F300-\U0001FAFF]', moi): O.append('có gạch dài hoặc biểu tượng')
    if re.findall(r'\d+', re.sub(r'\{\d+\}', '', moi)) != re.findall(r'\d+', re.sub(r'\{\d+\}', '', cu)): O.append('con số khác câu cũ')
    return O


def json_cua(x):
    m = re.search(r'\{.*\}', x, re.S)
    if not m: sys.exit('Không thấy khối JSON trong câu trả lời')
    return json.loads(m.group(0))


def gop(L, B, ra):
    """B = [câu trả lời từng lô]; ghi kết quả, chỉ nhận câu qua được bước kiểm"""
    X = {str(c['id']): c for b in B for c in b['cau']}; tn = [t for b in B for t in b.get('thuat_ngu', [])]; tn = list({t['khai_niem'].lower(): t for t in reversed(tn)}.values())[::-1]; R = []
    for x in L:
        c = X.get(x['id']); moi = (c or {}).get('moi', '').strip(); loi = ['ChatGPT bỏ sót câu này'] if not c else soi(x['chu'], moi) if moi != x['chu'] else []
        R.append({**x, 'moi': moi if moi and moi != x['chu'] else '', 'ly_do': (c or {}).get('ly_do', ''), 'xem_lai': '; '.join(loi)})
    json.dump({'thuat_ngu': tn, 'cau': R}, open(ra + '.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill, Alignment
        w = Workbook()
        for ws, ten, cot, rows in ((w.active, 'Câu chữ', [('Mã', 7), ('Nằm ở', 24), ('Chữ hiện tại', 52), ('Chữ mới', 52), ('Lý do đổi', 34), ('Cần xem lại', 30)], [[r['id'], r['o'], r['chu'], r['moi'], r['ly_do'], r['xem_lai']] for r in R]), (w.create_sheet(), 'Thuật ngữ', [('Khái niệm', 34), ('Dùng', 34), ('Không dùng', 34)], [[t['khai_niem'], t['dung'], t['khong_dung']] for t in tn])):
            ws.title = ten; ws.append([c[0] for c in cot]); [ws.append(r) for r in rows]; ws.freeze_panes = 'A2'; ws.auto_filter.ref = ws.dimensions
            for i, c in enumerate(cot): ws.column_dimensions['ABCDEF'[i]].width = c[1]; ws.cell(1, i + 1).font = Font(name='Aptos', bold=True, color='FFFFFF'); ws.cell(1, i + 1).fill = PatternFill('solid', fgColor='1F3442')
            for row in ws.iter_rows(min_row=2):
                for x in row: x.font = Font(name='Aptos', size=11); x.alignment = Alignment(wrap_text=True, vertical='top')
        w.save(ra + '.xlsx')
    except ImportError: print('(chưa có openpyxl nên chỉ ghi JSON)')
    doi = [r for r in R if r['moi']]; bi = [r for r in R if r['xem_lai']]
    for t in tn: print(f"  {t['khai_niem']}: {t['dung']}" + (f"  (không dùng: {t['khong_dung']})" if t['khong_dung'] else ''))
    print(f'{len(R)} câu, đổi {len(doi)}, cần xem lại {len(bi)}. Kết quả: {ra}.json, {ra}.xlsx')
    for r in bi[:20]: print(f"  ! {r['id']} {r['chu']} => {r['moi']}  ({r['xem_lai']})")
    return R


def main():
    A = sys.argv[1:]; v = lambda n, m='': A[A.index(n) + 1] if n in A else m; c = A[0] if A else 'kiem'
    if c == 'kiem': print(kiem() or 'Đã nối ChatGPT.'); return
    if c == 'noi': noi(); return
    if c == 'hoi':
        x = goi(open(A[1], encoding='utf-8').read())
        if v('--ra'): open(v('--ra'), 'w', encoding='utf-8').write(x)
        print(x); return
    if c not in ('soat', 'de-bai', 'nhan') or len(A) < 2: sys.exit(__doc__)
    L = doc(A[1]); L = [x for x in L if v('--loc').lower() in x['o'].lower()] if v('--loc') else L; boi = open(v('--boi-canh'), encoding='utf-8').read() if v('--boi-canh') else ''; ra = v('--ra') or os.path.splitext(A[1])[0] + '_gpt'
    if c == 'de-bai': print(de_bai(L, boi, v('--dan'))); return
    if c == 'nhan': gop(L, [json_cua(open(A[2], encoding='utf-8').read())], ra); return
    from concurrent.futures import ThreadPoolExecutor
    n = int(v('--lo', '80')); TN = [x for x in L if 'thuật ngữ' in x['o'].lower()]; kh = [x for x in L if x not in TN]; lo = ([TN] if TN else []) + [kh[i:i + n] for i in range(0, len(kh), n)]
    mot = lambda i, tn=None: (lambda b: (print(f'  lô {i + 1}/{len(lo)}: {len(b["cau"])} câu', flush=True), b)[1])(json_cua(goi(de_bai(lo[i], boi, v('--dan'), tn), SCHEMA)))
    B = [mot(0)]; tn = B[0]['thuat_ngu']      # lô đầu chốt thuật ngữ, các lô sau chạy cùng lúc và dùng đúng bảng đó
    with ThreadPoolExecutor(3) as ex: B += list(ex.map(lambda i: mot(i, tn), range(1, len(lo))))
    gop(L, B, ra)


if __name__ == '__main__': main()
