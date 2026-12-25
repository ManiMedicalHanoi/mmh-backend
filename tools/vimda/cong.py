#!/usr/bin/env python3
"""Cổng thiết bị y tế Bộ Y tế (vimda.moh.gov.vn): danh sách hồ sơ theo tên công ty + chi tiết từng hồ sơ. Chỉ GET, ít luồng, không né chặn.

· Máy chủ của cổng gửi thiếu chứng chỉ trung gian ⇒ ghép inter.pem (GlobalSign GCC R46 OV TLS CA 2025, công khai) vào bộ chứng chỉ của máy. KHÔNG tắt kiểm tra TLS.
· Cổng hay trả trang rỗng hoặc đứt giữa chừng ⇒ chỉ nhận trang có </html>, PDF có %%EOF; hỏng thì tải lại.
"""
import collections, hashlib, json, os, pathlib, re, subprocess, time, urllib.parse
from bs4 import BeautifulSoup, NavigableString

DAY = pathlib.Path(__file__).resolve().parent
LAM = pathlib.Path(os.environ.get('VM_DIR') or 'work/vimda').resolve()
GOC = 'https://vimda.moh.gov.vn'
P = '&_vanbancongbo_WAR_trangthietbiyteportlet_'
B = GOC + '/web/guest/van-ban-cong-bo?p_p_id=vanbancongbo_WAR_trangthietbiyteportlet&p_p_lifecycle=0&p_p_state=normal&p_p_mode=view&p_p_col_id=column-1&p_p_col_count=1'
J = P + 'jspPage=%2Fhtml%2Fttbyte%2Fportlet%2Fvanbancongbo%2Fxemhoso_tuybien.jsp'
# hồ sơ không phải sản phẩm: xét nghiệm, đủ điều kiện kinh doanh, quảng cáo, CFS, nghiên cứu
BO_LOAI = re.compile(r'IVD|đủ điều kiện|quảng cáo|lưu hành tự do|nghiên cứu khoa học', re.I)
MO_DAU = (b'%PDF', b'PK\x03\x04', b'\xd0\xcf\x11\xe0', b'\x89PNG', b'Rar!', b'7z\xbc\xaf')


HAN = None      # mốc giờ (time.time) phải ngừng tải tài liệu, bot đặt; quá mốc ⇒ tai() báo lỗi ngay


def _ca():
    LAM.mkdir(parents=True, exist_ok=True); (LAM / 'cache').mkdir(exist_ok=True)
    f = LAM / 'ca.pem'
    if not f.exists():
        goc = next(p for p in (os.environ.get('CURL_CA_BUNDLE'), os.environ.get('SSL_CERT_FILE'), '/etc/ssl/certs/ca-certificates.crt') if p and os.path.exists(p))
        f.write_text(open(goc).read() + '\n' + (DAY / 'inter.pem').read_text())
    return str(f)


def kho(u): return str(LAM / 'cache' / hashlib.md5(u.encode()).hexdigest())


def _du(p, trang):
    b = open(p, 'rb').read()
    if trang: return len(b) > 8000 and b'</html>' in b[-4000:]
    return len(b) > 200 and (b[:4] in MO_DAU or b[:3] == b'\xff\xd8\xff') and (b[:4] != b'%PDF' or b'%%EOF' in b[-4096:])


def tai(u, trang=False, lan=5, giay=None):
    """tải 1 địa chỉ vào kho tạm, trả đường dẫn; hỏng ⇒ báo lỗi"""
    f, e = kho(u), ''
    if os.path.exists(f): return f
    t, ca = f + '.t', _ca()
    for k in range(lan):
        con = 1800 if trang or not HAN else HAN - time.time()      # cổng có lúc chỉ 25 KB/s mỗi kết nối, không tải tiếp được file dở ⇒ cho file lớn tới 30 phút
        if con < 20: raise IOError('hết giờ tải')
        r = subprocess.run(['curl', '-sS', '-L', '-m', str(giay or (90 if trang else int(min(1800, con)))), '--speed-limit', '300', '--speed-time', '60', '--cacert', ca, '-o', t, '-w', '%{http_code}', u], capture_output=True, text=True)
        e = r.stdout[:3] + ' ' + r.stderr[:100].strip()
        if os.path.exists(t):
            if r.returncode == 0 and _du(t, trang): os.replace(t, f); time.sleep(.3); return f
            os.remove(t)
        if r.stdout[:3] == '404': break
        time.sleep(min(60, 12 * (k + 1)) if r.stdout[:1] == '5' else 2 + k * 2)      # 5xx: cổng quá tải ⇒ chờ lâu hơn, không gọi dồn
    raise IOError('tải không được: ' + e)


def do(lan=6):
    "mở thử trang đầu của cổng ⇒ '200 1.2s' hoặc lỗi cuối (cổng hay quá tải ⇒ thử lại trong khoảng 5 phút)"
    e = ''
    for k in range(lan):
        r = subprocess.run(['curl', '-sS', '-m', '40', '--cacert', _ca(), '-o', '/dev/null', '-w', '%{http_code} %{time_total}s', GOC + '/web/guest/van-ban-cong-bo'], capture_output=True, text=True); e = (r.stdout + ' ' + r.stderr[:120]).strip()
        if e.startswith('200'): break
        time.sleep(15 * (k + 1))
    return e


chu = lambda e: re.sub(r'\s+', ' ', e.get_text(' ', strip=True))


def dia_chi_ds(ten, cur=1): return B + P + 'showHide=1' + P + 'tenDoanhNghiep=' + urllib.parse.quote(ten) + P + 'delta=75' + (P + f'cur={cur}' if cur > 1 else '')


def trang_da_luu(ct): return [kho(dia_chi_ds(ct['tim'], k)) for k in range(1, 41)]


def trang_ds(ten, cur=1):
    d = BeautifulSoup(open(tai(dia_chi_ds(ten, cur), True)).read(), 'lxml'); O = []
    for a in d.find_all('a'):
        h = a.get('href', '')
        if 'hoSoId' not in h: continue
        tr = a.find_parent('tr'); g = lambda k: (re.search(k + r'=(\d+)', h) or [0, ''])[1]
        O.append(dict(hs=g('hoSoId'), vb=g('vanBanId'), dn=g('doanhNghiepId'), td=[chu(x) for x in tr.find_all('td', recursive=False)],
                      docs=[x['href'] for x in tr.find_all('a') if '/documents/' in x.get('href', '')]))
    return O


def danh_sach(ct):
    """mọi hồ sơ sản phẩm còn hiện trên cổng của 1 công ty (congty.json) ⇒ {mã hồ sơ: dòng}. Khớp đúng pháp nhân, bỏ hồ sơ không phải sản phẩm"""
    R, cur = [], 1
    while cur <= 40:
        o = trang_ds(ct['tim'], cur); R += o
        if len(o) < 75: break
        cur += 1
    return {r['hs']: r for r in R if len(r['td']) > 6 and re.search(ct['phap_nhan'], r['td'][4]) and (not ct.get('dn') or r['dn'] in ct['dn']) and not BO_LOAI.search(r['td'][3])}


def dia_chi(r): return B + P + 'hoSoId=' + r['hs'] + P + 'vanBanId=' + r['vb'] + P + 'doanhNghiepId=' + r['dn'] + J


# mục tài liệu trên trang hồ sơ ⇒ mã: hd hướng dẫn · kt kỹ thuật · khac khác · ptn bản thông tin công bố · pl phụ lục mã (các mục còn lại không tải)
MUC = [('uq', r'gi[ấa]y [ủu]y quy[ềe]n'), ('iso', r'ISO 13485'), ('bh', r'x[áa]c nh[ậa]n đủ điều kiện bảo hành'),
       ('cfs', r'(giấy )?(chứng nhận )?lưu hành (tự do|đối với|được cấp)|giấy lưu hành'), ('ce', r'giấy chứng nhận hợp chuẩn|bản tiêu chuẩn'),
       ('vb', r'^văn bản (công bố|đề nghị)'), ('kt', r'tài liệu (mô tả tóm tắt )?kỹ thuật'), ('hd', r'tài liệu hướng dẫn'), ('nhan', r'mẫu nhãn'),
       ('khac', r'tài liệu khác|giấy tờ chứng minh sự thay đổi')]


def chi_tiet(r):
    """đọc trang 1 hồ sơ ⇒ tên, hãng, công dụng, phân loại, danh sách tài liệu theo mục"""
    u = dia_chi(r); m = BeautifulSoup(open(tai(u, True)).read(), 'lxml').find(id='p_p_id_vanbancongbo_WAR_trangthietbiyteportlet_')
    if m is None: raise IOError('trang hồ sơ thiếu nội dung')
    for x in m.find_all(['script', 'style']): x.extract()
    S = []
    for n in m.descendants:
        if not isinstance(n, NavigableString): continue
        a = n.find_parent('a'); t = re.sub(r'\s+', ' ', str(n)).strip()
        if not t: continue
        if a is not None and '/documents/' in a.get('href', ''):
            if not S or S[-1][2] != a['href']: S.append(('L', t, a['href']))
        else: S.append(('T', t, ''))

    def lay(nhan, dung=r'^-|^\d+\.|:$', mx=6):
        for i, (k0, t0, _) in enumerate(S):
            if k0 == 'T' and re.match(nhan, t0, re.I):
                v = re.sub(nhan, '', t0, flags=re.I).strip(' :'); w = [v] if v else []; lk = ''
                for k, t, h in S[i + 1:i + 1 + mx]:
                    if k == 'T' and re.match(dung, t): break
                    w.append(t); lk = lk or h
                return re.sub(r'\s+,', ',', ' '.join(w)).strip(' ,'), lk
        return '', ''
    td = r['td']; ngay = re.search(r'Ngày công bố: (\d+/\d+/\d+)', td[3])
    o = dict(id=r['hs'], so=td[2], ngay=ngay[1] if ngay else '', ten=td[5], url=u, ptn=GOC + r['docs'][0] if r['docs'] else '')
    o['tm'] = lay(r'- ?Tên thương mại.*?:')[0]; o['cl'], o['pl'] = lay(r'- ?Chủng loại:?'); o['ma'], p2 = lay(r'- ?Mã sản phẩm:?'); o['pl'] = o['pl'] or p2
    o['loai'] = lay(r'- ?Loại (trang )?thiết bị y tế:?')[0]; o['mdsd'] = lay(r'- ?Mục đích sử dụng:?')[0]; o['dcsx'] = lay(r'- ?Địa chỉ cơ sở sản xuất:?')[0]
    o['csh'] = lay(r'(- ?)?Tên chủ sở hữu:?')[0]; o['dccsh'] = lay(r'(- ?)?Địa chỉ chủ sở hữu:?')[0]
    o['docs'] = {}; cur = None; seen = set()
    for k, t, h in S:
        if k == 'T':
            if len(t) < 220: cur = next((a for a, p in MUC if re.search(p, t, re.I)), cur)
        elif h not in seen:
            seen.add(h); c = 'pl' if 'phụ lục' in t.lower() and h == o['pl'] else 'ptn' if re.match('Thông tin công bố|Số lưu hành', t) else cur or 'khac'
            o['docs'].setdefault(c, []).append((t, GOC + h))
    if o['pl']: o['pl'] = GOC + o['pl']
    if not (o['ten'] and (o['loai'] or o['csh'] or o['mdsd'])): raise IOError('trang hồ sơ thiếu nội dung')
    return o
