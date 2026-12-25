"""Tài liệu của 1 hồ sơ: chọn file cần tải, đọc chữ, gộp thành 1 PDF có mục lục, nén, che thông tin cá nhân; gộp nhiều hồ sơ cùng hãng thành 1 file.

Mục lấy: hướng dẫn sử dụng ≤ 12 file · tài liệu kỹ thuật ≤ 6 · tài liệu khác ≤ 6 · phụ lục mã 1 · bản thông tin công bố 1 (chỉ khi không có hướng dẫn / kỹ thuật).
Hồ sơ nhiều link lấy đầu, cuối, giữa rồi rải đều; gặp 2 file liền nhau trùng nội dung thì dừng. Không tải giấy ủy quyền, ISO, CFS, bảo hành, nhãn, giấy đăng ký kinh doanh.
"""
import hashlib, io, json, os, re, subprocess, tempfile, zipfile
import cong, che
from pypdf import PdfReader, PdfWriter

SO_FILE = dict(hd=12, kt=6, khac=6, pl=1, ptn=1)
TEN = {'hd': 'Hướng dẫn sử dụng', 'kt': 'Tài liệu kỹ thuật', 'khac': 'Tài liệu khác', 'pl': 'Phụ lục mã', 'ptn': 'Bản thông tin công bố'}
BO = re.compile(r'đkkd|gcn|uy ?quyen|(?<![a-z])uq(?![a-z])|giải trình|giai trinh|thông báo|thong bao|ủy quyền|loa\b|đăng ký|dang ky|iso|cfs|warrant|bảo hành|cam kết|label|nhãn|nhan\b|GPKD|GPĐK|giấy phép|đkdn|certificate|kinh doanh', re.I)
MAX_FILE = 24e6     # máy chủ nhận tối đa 35 MB / file
MAX_OCR = 60        # số trang ảnh quét đọc máy tối đa / tài liệu


def _thu_tu(n):
    if n <= 4: return list(range(n))
    return list(dict.fromkeys(x for x in [0, 1, n // 2, n // 2 + 1, n - 2, n - 1] + [int(n * k / 12) for k in range(12)] if 0 <= x < n))


def tai_ho_so(o):
    """⇒ ([(mục, tên, đường dẫn)], số file tải lỗi)"""
    ra, thay, loi = [], set(), 0
    for m in ('hd', 'kt', 'khac', 'pl', 'ptn'):
        if m == 'ptn' and any(z[0] in ('hd', 'kt') for z in ra): continue
        L = ([('Phụ lục mã', o['pl'])] if o.get('pl') else []) if m == 'pl' else o['docs'].get(m, [])
        if m == 'khac': L = [x for x in L if not BO.search(x[0])]
        trung = sl = 0
        for j in _thu_tu(len(L)):
            if sl >= SO_FILE[m] or trung >= 2: break
            n, u = L[j]
            try: f = cong.tai(u, lan=3)
            except IOError: loi += 1; continue
            h = hashlib.sha256(open(f, 'rb').read()).hexdigest()
            if h in thay: trung += 1; continue
            trung = 0; sl += 1; thay.add(h); ra.append((m, re.sub(r'\.pdf$', '', n, flags=re.I)[:80], f))
    return ra, loi


def _chay(*a, t=120):
    try: return subprocess.run(a, capture_output=True, timeout=t, env={**os.environ, 'OMP_THREAD_LIMIT': '1'}).stdout.decode('utf8', 'ignore')
    except subprocess.TimeoutExpired: return ''


def doc_chu(f):
    """chữ từng trang (chữ thật trong PDF, trang ảnh ⇒ Tesseract vie+eng); nhớ kết quả cạnh file"""
    j = f + '.json'
    if os.path.exists(j): return json.load(open(j))
    b = open(f, 'rb').read(8); pg = []
    if b[:4] == b'%PDF':
        m = re.search(r'Pages:\s+(\d+)', _chay('pdfinfo', f)); T0 = _chay('pdftotext', '-layout', f, '-').split('\f'); q = 0
        for i in range(int(m[1]) if m else 0):
            t = (T0[i] if i < len(T0) else '').strip()
            if len(re.sub(r'\W', '', t)) < 60 and q < MAX_OCR:
                q += 1
                with tempfile.TemporaryDirectory() as d:
                    _chay('pdftoppm', '-r', '170', '-gray', '-f', str(i + 1), '-l', str(i + 1), '-singlefile', '-png', f, d + '/a')
                    if os.path.exists(d + '/a.png'): t = _chay('tesseract', d + '/a.png', '-', '-l', 'vie+eng', '--psm', '3', t=90).strip()
            pg.append(re.sub(r'\n\s*\n+', '\n', t))
    elif b[:2] == b'PK':
        try: pg = [re.sub(r'<[^>]+>', ' ', zipfile.ZipFile(f).read('word/document.xml').decode('utf8', 'ignore'))]
        except Exception: pg = []
    json.dump(pg, open(j, 'w'), ensure_ascii=False); return pg


def _nen(a, b, dpi):
    "nén ảnh trong PDF. Đưa file qua stdin / stdout: Ghostscript trên máy GitHub (AppArmor) không được tự mở file trong thư mục làm việc"
    with open(a, 'rb') as vao, open(b, 'wb') as ra:
        subprocess.run(['gs', '-q', '-dNOPAUSE', '-dBATCH', '-dSAFER', '-sDEVICE=pdfwrite', '-sstdout=%stderr', '-dCompatibilityLevel=1.6', '-dDetectDuplicateImages=true', '-dPDFSETTINGS=/ebook', '-dDownsampleColorImages=true', f'-dColorImageResolution={dpi}',
                        '-dColorImageDownsampleThreshold=1.05', '-dDownsampleGrayImages=true', f'-dGrayImageResolution={dpi}', '-dGrayImageDownsampleThreshold=1.05', '-dMonoImageResolution=300', '-sOutputFile=-', '-'],
                       stdin=vao, stdout=ra, stderr=subprocess.DEVNULL, timeout=900)


def gop_ho_so(ma, ds, ra):
    """gộp + nén + che ⇒ (đường dẫn PDF | None, số trang, [[mục, tên, trang đầu, số trang]], [trang bỏ, trang che dòng], số file không gộp được)"""
    W = PdfWriter(); muc = []; pg = 0; bo = 0; can = {}
    for m, n, f in ds:
        b = open(f, 'rb').read()
        if b[:4] != b'%PDF': bo += 1; continue
        try:
            R = PdfReader(io.BytesIO(b)); R.is_encrypted and R.decrypt(''); k = len(R.pages); W.append(R, import_outline=False)
        except Exception: bo += 1; continue
        for p, v in che.trang_can(m, n, doc_chu(f)).items():
            if p <= k: can[pg + p - 1] = v
        muc.append([m, n, pg + 1, k]); pg += k
    if not pg: return None, 0, [], [0, 0], bo
    f = str(ra / f'{ma}.pdf'); W.write(f + '.goc'); co = os.path.getsize(f + '.goc')
    try:
        _nen(f + '.goc', f, 110 if co < 60e6 else 85); ok = os.path.getsize(f) > 3000 and PdfReader(f).get_num_pages() == pg and os.path.getsize(f) < co
    except Exception: ok = False
    if ok: os.remove(f + '.goc')
    else: os.replace(f + '.goc', f)
    return f, pg, muc, che.che_file(f, can), bo


sach = lambda s: re.sub(r'\s+', ' ', re.sub(r'[\\/:*?"<>|]+', '-', s)).strip()


def gop_hang(L, hang, dot, ra):
    """L = [(mã, số công bố, tên, đường dẫn PDF, mục lục)] cùng công ty + cùng hãng ⇒ [(đường dẫn, tên file, [mã hồ sơ])], mỗi file ≤ MAX_FILE"""
    B, b, s = [], [], 0
    for x in L:
        z = os.path.getsize(x[3])
        if b and s + z > MAX_FILE * .95: B.append(b); b = []; s = 0
        b.append(x); s += z
    if b: B.append(b)
    O = []
    for q, b in enumerate(B, 1):
        W = PdfWriter(); pg = 0
        for ma, so, ten, f, muc in b:
            R = PdfReader(f); W.append(R, import_outline=False); cha = W.add_outline_item(f'{so} · {ten[:70]}', pg)
            for m, n, a, k in muc: W.add_outline_item(f'{TEN[m]} · {n[:60]}', pg + a - 1, parent=cha)
            pg += len(R.pages)
        try: W.compress_identical_objects()
        except Exception: pass
        ten = sach(hang)[:60] + (f' · {sach(b[0][1])} · {sach(b[0][2])[:50]}' if len(b) == 1 else f' · bổ sung {dot} · {len(b)} hồ sơ') + (f' · phần {q}' if len(B) > 1 and len(b) > 1 else '')
        f = str(ra / ('gop_' + hashlib.md5((ten + b[0][0]).encode()).hexdigest()[:10])); W.write(f + '.pdf'); f += '.pdf'
        if os.path.getsize(f) <= 32e6: O.append((f, ten + '.pdf', [x[0] for x in b])); continue
        R = PdfReader(f); buoc = max(1, int(pg * MAX_FILE * .9 / os.path.getsize(f)))      # 1 hồ sơ quá lớn: tách theo trang
        for i, a in enumerate(range(0, pg, buoc), 1):
            w = PdfWriter(); [w.add_page(p) for p in R.pages[a:a + buoc]]; g = f[:-4] + f'_{i}.pdf'; w.write(g); O.append((g, f'{ten} · phần {i}.pdf', [x[0] for x in b]))
    return O
