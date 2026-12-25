"""Che thông tin cá nhân trong tài liệu trước khi đưa lên Drive (tài liệu trên cổng công khai nhưng có số giấy tờ, địa chỉ nhà của người đại diện).

· Giấy đăng ký kinh doanh, giấy ủy quyền có số giấy tờ ⇒ bỏ trắng cả trang.
· Văn bản công bố, trang khác có số căn cước / CMND / hộ chiếu ⇒ che dòng đó và các dòng ngày cấp, nơi cấp, điện thoại, email, địa chỉ đi kèm.
· Hướng dẫn sử dụng ⇒ chỉ che dãy số cạnh chữ CCCD / CMND (chữ ký số), không đụng chữ sản phẩm.
· Đã nhận ra số giấy tờ mà không định vị được ô chữ ⇒ bỏ cả trang (thà thiếu 1 trang còn hơn lộ).
"""
import collections, os, re, subprocess, tempfile, unicodedata
import pymupdf as F

NHAN = r'(căn cước|chứng minh nhân|CCCD|CMND|hộ chiếu|định danh|pháp lý của cá nhân|chứng thực cá nhân)'
SO = re.compile(NHAN + r'(?! (?:mẫu|thiết bị|thăm dò))[^.]{0,60}?\b[A-Z0-9]{0,3}[\dO]{6,12}', re.I)
SO_HD = re.compile(r'(căn cước|chứng minh nhân|CCCD|CMND|hộ chiếu)[^.]{0,60}?\b[A-Z0-9]{0,3}[\dO]{6,12}', re.I)      # hướng dẫn sử dụng hay có "mã định danh" thiết bị ⇒ không tính
TEN_DK = re.compile(r'(đkkd|dkkd|gpkd|gpđk|đkdn|dkdn|đăng ký kinh doanh|dang ky kinh doanh|chứng nhận kinh doanh)', re.I)
TIEU_DK = re.compile(r'giấy chứng nhận đăng ký (doanh nghiệp|kinh doanh)', re.I)
CUM = [r'von dieu le', r'gop von', r'ma so doanh nghiep', r'dang ky lan dau', r'dang ky thay doi', r'ten cong ty viet', r'dai dien theo phap luat', r'giay to phap ly', r'truong phong', r'dang ky kinh doanh',
       r'chung nhan dang ky doanh nghiep', r'thuong tru', r'dan toc', r'ten thanh vien', r'dia chi tru so chinh', r'co dong sang lap', r'chu so huu cong ty']


def diem(s):
    "giấy đăng ký kinh doanh đọc máy kém: đếm cụm chữ quen, từ 4 cụm là giấy đăng ký"
    x = unicodedata.normalize('NFD', s.replace('đ', 'd').replace('Đ', 'D')).encode('ascii', 'ignore').decode().lower()
    x = re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]', ' ', x)); return sum(bool(re.search(c, x)) for c in CUM)


def trang_can(muc, ten, trang):
    "trang = [chữ từng trang] ⇒ {số trang (từ 1): True bỏ cả trang | 'hd' chỉ che số | False che dòng}"
    k = len(trang); r = {}; truoc = False
    if TEN_DK.search(ten) and muc != 'hd' and k <= 6: r = {p: True for p in range(1, k + 1)}
    for p, x in enumerate(trang, 1):
        x = re.sub(r'\s+', ' ', x or '')
        if not x: truoc = False; continue
        if muc != 'hd' and diem(x) >= 4: r[p] = True; truoc = True; continue
        if (TIEU_DK.search(x[:900]) and re.search(r'mã số doanh nghiệp|mã số thuế|đăng ký lần đầu', x[:1500], re.I)) or (truoc and re.search(r'người đại diện|thành viên|trưởng phòng|chủ sở hữu|cổ đông', x, re.I)):
            r[p] = True; truoc = True; continue
        truoc = False
        if muc != 'hd' and re.search(r'trưởng phòng', x, re.I) and re.search(r'người đại diện theo pháp luật', x, re.I): r[p] = True; continue
        if (SO_HD if muc == 'hd' else SO).search(x):
            uq = muc != 'hd' and (re.search(r'(ủy|uỷ|uy) ?quy[ềe]n', ten, re.I) or re.search(r'giấy ủy quyền|giấy uỷ quyền', x[:600], re.I)) and re.search(r'ngày sinh|sinh ngày|chỗ ở|địa chỉ', x, re.I)
            r.setdefault(p, True if uq else 'hd' if muc == 'hd' else False)
    return r


def _dong(pg):
    "các dòng [(chữ, khung)] từ lớp chữ, không có thì đọc máy"
    gop = lambda v: (' '.join(w[4] for w in v), F.Rect(min(w[0] for w in v), min(w[1] for w in v), max(w[2] for w in v), max(w[3] for w in v)))
    W = pg.get_text('words'); T = ' '.join(w[4] for w in W); L = collections.OrderedDict()
    if len(T) > 200 and re.search(NHAN + r'|đại diện', T, re.I):
        for w in sorted(W, key=lambda w: (round(w[3] / 4), w[0])): L.setdefault(round(w[3] / 4), []).append(w)
        return [gop(v) for v in L.values()]
    d = 200; z = 72 / d
    with tempfile.TemporaryDirectory() as t:
        pg.get_pixmap(dpi=d).save(t + '/a.png')
        o = subprocess.run(['tesseract', t + '/a.png', '-', '-l', 'vie+eng', '--psm', '4', 'tsv'], capture_output=True, text=True, env={**os.environ, 'OMP_THREAD_LIMIT': '1'}).stdout
    for r in o.splitlines()[1:]:
        c = r.split('\t')
        if len(c) < 12 or not c[11].strip(): continue
        x, y, w, h = map(int, c[6:10]); L.setdefault(tuple(c[2:5]), []).append((x * z, y * z, (x + w) * z, (y + h) * z, c[11]))
    return [(s, r * pg.derotation_matrix) for s, r in map(gop, L.values())]


def _xoa(pg, V, lui):
    for r in V: pg.add_redact_annot(r + (-lui, -1.5, lui, 1.5), fill=(.88, .88, .88))
    pg.apply_redactions(images=F.PDF_REDACT_IMAGE_PIXELS, graphics=F.PDF_REDACT_LINE_ART_NONE)


def _bo_trang(pg):
    pg.add_redact_annot(pg.rect, fill=(.93, .93, .93)); pg.apply_redactions(images=F.PDF_REDACT_IMAGE_REMOVE, graphics=F.PDF_REDACT_LINE_ART_REMOVE_IF_TOUCHED)
    for w in list(pg.widgets() or []): pg.delete_widget(w)
    for w in list(pg.annots() or []): pg.delete_annot(w)


def che_trang(pg, kieu):
    "trả 'bỏ trang' | số dòng đã che"
    if kieu is True: _bo_trang(pg); return 'bỏ trang'
    V = []
    if kieu == 'hd':
        W = [(F.Rect(w[:4]), w[4]) for w in pg.get_text('words')]
        V = [r for r, t in W if re.search(r'\d{9}', t) and not re.search(r'\d{13}', t) and any(re.search(r'CCCD|CMND|cước|chiếu', b, re.I) and abs(a.y0 - r.y0) < 45 and a.x0 - 160 < r.x0 < a.x1 + 160 for a, b in W)]
        V = V or [r for s, r in _dong(pg) if re.search(NHAN, s, re.I) and re.search(r'\d{9}', s)]
    else:
        L = _dong(pg)
        for q, (s, r) in enumerate(L):
            if not (re.search(NHAN, s, re.I) and not re.search(r'định danh (mẫu|thiết bị|thăm dò)', s, re.I) and re.search(r'\d{3}', ' '.join(x[0] for x in L[q:q + 2]))): continue
            V.append(r)
            for t, r2 in L[q + 1:q + 6]:
                if re.search(r'^\W*(\d\s*[.)]|II|Phạm vi|Thiết bị|Tên (trang|thiết))', t): break
                if re.search(r'\d{4}|@|ngày cấp|nơi cấp|điện thoại|email|địa chỉ|chức danh', t, re.I): V.append(r2)
    if not V: _bo_trang(pg); return 'bỏ trang'
    _xoa(pg, V, 1 if kieu == 'hd' else 2); return len(V)


def che_file(f, can):
    "can = {số trang (từ 0): kiểu} ⇒ ghi đè f, trả [số trang bỏ, số trang che dòng]"
    if not can: return [0, 0]
    d = F.open(f); K = [che_trang(d[p], v) for p, v in can.items()]; d.save(f + '.che', garbage=4, deflate=True); d.close(); os.replace(f + '.che', f)
    return [sum(k == 'bỏ trang' for k in K), sum(k != 'bỏ trang' for k in K)]
