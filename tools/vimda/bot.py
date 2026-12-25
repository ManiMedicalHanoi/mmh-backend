#!/usr/bin/env python3
"""Bot hồ sơ thiết bị y tế: cổng Bộ Y tế ⇒ Google Sheet "Danh mục hàng đăng ký Bộ Y tế" + tài liệu trên Drive. Quy tắc: docs/ho-so-byt.md

1 hỏi máy chủ các mã hồ sơ đã có · 2 quét danh sách của mọi công ty trong congty.json · 3 hồ sơ mới: đọc trang chi tiết, phân nhóm
4 nhãn khoa / nha khoa: tải tài liệu, đọc chữ, gộp + che thông tin cá nhân · 5 Claude viết mô tả, máy soát · 6 đưa PDF lên Drive, thêm dòng vào Sheet, ghi nhật ký.
Dòng "Chưa đọc tài liệu" của lượt trước được làm lại ở lượt này.

Biến môi trường: WT_BOT_KEY · ANTHROPIC_API_KEY · VM_MODE run | dry (không ghi) · VM_FORCE=1 (chạy dù tháng này đã xong) · VM_CTY (tên công ty, cách dấu phẩy)
VM_MAX (hồ sơ mới tối đa / lượt, 120) · VM_MIN (phút, 200) · VM_BOOK (ID bản sao thử, tên bắt đầu bằng "THỬ") · VM_GIA=n (thử: coi n hồ sơ mới nhất mỗi công ty là chưa có) · VM_LAI (mã hồ sơ cần viết lại mô tả) · VM_USD (trần Claude / lượt, 1)
⚠ Kho công khai, log ai cũng đọc được: chỉ in tên công ty, mã hồ sơ, số đếm. Không in chữ trong tài liệu.
"""
import base64, collections, datetime, json, os, pathlib, re, sys, time, urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

DAY = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(DAY))
import che, cong, hang, mo_ta, phan_nhom, tai_lieu   # noqa: E402

E = os.environ.get
CHAY = E('VM_MODE', 'run') == 'run'; T0 = time.time(); HET = float(E('VM_MIN') or 200) * 60
con = lambda: HET - (time.time() - T0)
log = lambda *a: print(time.strftime('%H:%M:%S'), *a, flush=True)
VN = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=7)))


def may_chu(op, lan=4, **b):
    U = json.load(open(DAY.parents[1] / 'backends.json', encoding='utf-8'))['tender-info']['url']
    d = json.dumps(dict(b, action='botVm', op=op, key=E('WT_BOT_KEY', ''), **({'thu': E('VM_BOOK')} if E('VM_BOOK') else {}))).encode(); r = {}
    for k in range(lan):
        try: r = json.loads(urllib.request.urlopen(urllib.request.Request(U, data=d, headers={'Content-Type': 'application/json'}), timeout=330).read().decode('utf8', 'replace'))
        except Exception as e: r = {'ok': False, 'error': type(e).__name__}
        if r.get('ok') or r.get('code') == 'KEY' or 'Không có lệnh' in str(r.get('error')): break
        time.sleep(12 * (k + 1))
    return r


def gon(s, n=260):
    s = re.sub(r'\s+', ' ', s or '').strip(' .;')
    if len(s) <= n: return s
    c = s[:n]; k = max(c.rfind('. '), c.rfind('; ')); k = k if k > 110 else max(c.rfind(', '), c.rfind(' ')); return c[:k].rstrip(' ,.;') + ' …'


def ban_ghi(r, ct, bang):
    "1 dòng danh sách ⇒ bản ghi: thông tin trên trang hồ sơ + nhóm, loại, chuyên khoa, hãng"
    o = cong.chi_tiet(r); o['ten'] = phan_nhom.moji(o['ten']); h, n = hang.khop(o, bang); nz = phan_nhom.nz
    g, l, k = phan_nhom.phan(o['ten'], o['mdsd'], o['tm'] + ' ' + o['cl'], macdinh='R' if ct['mang'] == 'rang' else ''); g, l, k = phan_nhom.sua(o['ten'], o['mdsd'], g, l, k, h)
    pl = lambda s: re.search('phụ lục', s, re.I)
    md = o['cl'] if o['cl'] and not pl(o['cl']) else o['tm'] if o['tm'] and nz(o['tm']) != nz(o['ten']) else o['ma'] if o['ma'] and not pl(o['ma']) else ''
    return dict(o, nt=ct['ten'], k=k, g=g, l=l, hang=h, nuoc=n, md=gon(md, 160), mdsd=gon(o['mdsd']), pbl=(re.search(r'Loại ([ABCD])', o['loai']) or ['', ''])[1])


def dong(r, mt=None, drive=None):
    "bản ghi ⇒ dòng Sheet {tên cột: giá trị | {t: chữ, u: link}}"
    lk = lambda t, u: {'t': t, 'u': u} if u else ''; hd = r['docs'].get('hd') or r['docs'].get('kt'); m = mt or {}
    cc = '. '.join(x[:1].upper() + x[1:] for x in ((m.get('cc') or '').strip().rstrip('.'), (m.get('gc') or '').strip().rstrip('.')) if x)
    return {'Nhà thầu': r['nt'], 'Chuyên khoa': r['k'], 'Nhóm': m.get('g') or r['g'], 'Loại sản phẩm': m.get('l') or r['l'], 'Hãng': r['hang'], 'Nước': r['nuoc'] or '', 'Tên trên hồ sơ': r['ten'], 'Tên thương mại, chủng loại': r['md'],
            'Mô tả sản phẩm': m.get('mt') or '', 'Công dụng ghi trong hồ sơ': r['mdsd'], 'Trạng thái': 'Đã đọc tài liệu' if mt else 'Chưa đọc tài liệu', 'Căn cứ và lưu ý': cc + '.' if cc else '', 'Phân loại Bộ Y tế': r['pbl'],
            'Số công bố, lưu hành': r['so'], 'Ngày công bố': r['ngay'], 'Hồ sơ trên cổng': lk('Mở hồ sơ', r['url']), 'Hướng dẫn sử dụng': lk('Mở file', hd[0][1] if hd else ''), 'Phụ lục mã': lk('Mở file', r.get('pl')),
            'Tài liệu trên Drive': drive or '', 'Mã hồ sơ': r['id']}


def doc_ho_so(a):
    "chạy ở tiến trình riêng: đọc chữ + gộp + nén + che 1 hồ sơ"
    ma, ds, ra = a
    D = []
    for m, n, f in ds:          # trang có số giấy tờ cá nhân: không đưa vào đoạn trích gửi Claude
        P = tai_lieu.doc_chu(f); x = che.trang_can(m, n, P); D.append((m, n, ['' if q in x else p for q, p in enumerate(P, 1)]))
    try: g = tai_lieu.gop_ho_so(ma, ds, ra)
    except Exception as e: g = (None, 0, [], [0, 0], type(e).__name__)
    return ma, D, g


def main():
    ra = cong.LAM / 'ra'; ra.mkdir(parents=True, exist_ok=True); thang = VN.strftime('%Y-%m'); CT = json.load(open(DAY / 'congty.json', encoding='utf-8')); loc = [x.strip() for x in (E('VM_CTY') or '').split(',') if x.strip()]
    if loc: CT = [c for c in CT if c['ten'] in loc]
    K = may_chu('known')
    if not K.get('ok'):
        if CHAY or not E('VM_GIA'): log('Máy chủ không trả danh sách đã có:', K.get('code') or K.get('error')); return 1
        log('Máy chủ chưa có lệnh botVm, chạy thử không cần máy chủ'); K = dict(ids=None, hang=[], loai=[], cho=[], thang='')
    if K['thang'] == thang and not E('VM_FORCE') and not E('VM_BOOK') and CHAY: log('Tháng', thang, 'đã xong, dừng'); return 0
    rieng = K['ids'] is None; K['ids'] = K['ids'] or []; co = {str(i) for i, _ in K['ids']}; cua = collections.Counter(n for _, n in K['ids']); cho = dict((str(i), d) for i, d in K['cho']); bang = hang.bang(K['hang']); gia = int(E('VM_GIA') or 0)

    lai_ma = set(re.findall(r'\d+', E('VM_LAI') or ''))          # viết lại mô tả cho đúng các hồ sơ này (đã có trong Sheet, đã có file trên Drive)
    if lai_ma:
        loc = sorted({n for i, n in K['ids'] if str(i) in lai_ma}); CT = [c for c in CT if c['ten'] in loc]; cho.update({str(i): cho.get(str(i), 1) for i, _ in K['ids'] if str(i) in lai_ma})

    # ── quét danh sách ──
    m = cong.do()
    log('Cổng Bộ Y tế:', m)
    if not m.startswith('200'): log('Không mở được cổng, dừng (lượt sau chạy lại)'); return 1
    DS, hong, mat = {}, [], []
    def quet(c):
        try: return c, cong.danh_sach(c), ''
        except Exception as e: return c, {}, str(e)[:60]
    can = CT
    for vong in range(3):          # cổng hay quá tải / trả thiếu ⇒ công ty chưa đủ thì quét lại sau vài phút
        if vong: log('Quét lại', len(can), 'công ty'); time.sleep(float(E('VM_CHO') or 120) * vong)
        lai = []
        with ThreadPoolExecutor(2) as x:
            for c, d, e in x.map(quet, can):
                if len(d) >= len(DS.get(c['ten'], (0, {}))[1]): DS[c['ten']] = (c, d)
                if e or len(d) < cua[c['ten']] * .9: lai.append(c); log('!', c['ten'], 'quét chưa đủ:', len(d), '/', cua[c['ten']], e); [os.path.exists(f) and os.remove(f) for f in cong.trang_da_luu(c)]
        can = lai
        if not can: break
    hong = [c['ten'] for c in can]          # không kết luận gì về các công ty này
    for t, (c, d) in DS.items():
        if t not in hong: mat += [str(i) for i, n in K['ids'] if n == t and str(i) not in d]
    MOI = [(c, r) for c, d in DS.values() for j, r in enumerate(d.values()) if (gia and j < gia) or (not rieng and (r['hs'] not in co or r['hs'] in cho))]
    if lai_ma: MOI = [x for x in MOI if x[1]['hs'] in lai_ma]
    tong = len(MOI); MOI = MOI[:int(E('VM_MAX') or 120)]
    log('Đã quét', len(DS), 'công ty,', sum(len(d) for _, d in DS.values()), 'hồ sơ · cần làm', tong, '(làm lại', sum(r['hs'] in cho for _, r in MOI), ') · không còn trên cổng', len(mat), '· quét hỏng', len(hong))

    # ── trang chi tiết + tài liệu ──
    R, sot = {}, []
    def chi_tiet(a):
        c, r = a
        try: return ban_ghi(r, c, bang)
        except Exception as e: sot.append(r['hs']); log('! hồ sơ', r['hs'], type(e).__name__); return None
    with ThreadPoolExecutor(3) as x: R = {o['id']: o for o in x.map(chi_tiet, MOI) if o}
    doc = [i for i, o in R.items() if o['k'] != 'Khác']; TL, loi_tai = {}, 0
    cong.HAN = time.time() + con() - HET * .3
    def tai(i):          # hết giờ khi đang tải dở ⇒ coi như chưa tải, dòng để "Chưa đọc tài liệu", lượt sau làm lại
        if con() < HET * .4: return i, None, 0
        ds, l = tai_lieu.tai_ho_so(R[i]); return (i, None, 0) if time.time() > cong.HAN - 20 else (i, ds, l)
    with ThreadPoolExecutor(4) as x:
        for i, ds, l in x.map(tai, doc): TL[i] = ds; loi_tai += l
    log('Chi tiết', len(R), '· nhãn khoa, nha khoa', len(doc), '· file tải', sum(len(d or []) for d in TL.values()), '· tải lỗi', loi_tai, '· hết giờ chưa tải', sum(d is None for d in TL.values()))
    CHU, GOP, sche = {}, {}, [0, 0]
    with ProcessPoolExecutor(int(E('VM_PAR') or os.cpu_count() or 2)) as x:
        for ma, D, g in x.map(doc_ho_so, [(i, d, ra) for i, d in TL.items() if d]):
            CHU[ma] = D; GOP[ma] = g; sche[0] += g[3][0]; sche[1] += g[3][1]
    log('Đã đọc', len(CHU), 'hồ sơ ·', sum(g[1] for g in GOP.values()), 'trang · gộp hỏng', sum(not g[0] for g in GOP.values()), '· bỏ', sche[0], 'trang giấy tờ cá nhân, che dòng', sche[1], 'trang')

    # ── mô tả ──
    loai = collections.defaultdict(set); [loai[k].add(l) for k, _, l in K['loai']]; [loai[o['k']].add(o['l']) for o in R.values()]
    nhom = collections.defaultdict(set); [nhom[(k, l)].add(g) for k, g, l in K['loai']]; may = {x for x, g in nhom.items() if g == {'Thiết bị'}}
    M = {i: (R[i]['k'], mo_ta.muc(R[i], CHU.get(i, []))) for i in doc if TL.get(i) is not None}
    MT, usd, e = mo_ta.viet(M, loai, may=may) if M else ({}, 0, '')
    log('Mô tả đạt', len(MT), '/', len(M), f'· {usd:.3f} USD', '· ' + e if e else '')
    if E('VM_XEM'): (cong.LAM / 'xem.json').write_text(json.dumps({i: dict(MT.get(i, {}), ten=R[i]['ten'], hang=R[i]['hang']) for i in doc}, ensure_ascii=False, indent=1))

    # ── ghi ──
    LINK = {}; H = collections.defaultdict(list)
    for i in doc:
        if GOP.get(i) and GOP[i][0] and not cho.get(i): H[(R[i]['nt'], R[i]['hang'])].append((i, R[i]['so'], R[i]['ten'], GOP[i][0], GOP[i][2]))
    F = [(nt, f, ten, ds) for (nt, h), L in H.items() for f, ten, ds in tai_lieu.gop_hang(L, h, VN.strftime('%m-%Y'), ra)]
    log('File PDF', len(F), '·', round(sum(os.path.getsize(f) for _, f, _, _ in F) / 1e6, 1), 'MB')
    if not CHAY: log('Chạy thử: không ghi Drive, không ghi Sheet'); return 0
    hong_len = 0
    for nt, f, ten, ds in F:
        r = may_chu('file', nt=nt, name=ten, b64=base64.b64encode(open(f, 'rb').read()).decode())
        if not r.get('ok'): hong_len += 1; log('! không đưa được file lên Drive:', nt, r.get('error') or r.get('code')); continue
        for i in ds: LINK.setdefault(i, []).append(r['url'])
    dr = lambda i: {'t': 'Mở file' if len(LINK[i]) == 1 else f'Mở phần 1/{len(LINK[i])}', 'u': LINK[i][0]} if i in LINK else ''
    # hồ sơ có tài liệu mà chưa có link Drive ⇒ để "Chưa đọc tài liệu", lượt sau làm lại
    du = lambda i: MT.get(i) if i in MT and (i in LINK or cho.get(i) or not (GOP.get(i) and GOP[i][0])) else None
    them = [dong(o, du(i), dr(i)) for i, o in R.items() if i not in co]; lam = [dong(o, du(i), dr(i)) for i, o in R.items() if i in cho and du(i)]
    for d in lam:
        if not d['Tài liệu trên Drive']: d.pop('Tài liệu trên Drive')
    n = giu = upd = 0; loi = ''
    for a in range(0, len(them), 40):
        r = may_chu('add', rows=them[a:a + 40]); n += r.get('n', 0); loi = loi or (not r.get('ok') and (r.get('error') or r.get('code'))) or r.get('loi') or ''
    for a in range(0, len(lam), 25):
        r = may_chu('upd', rows=lam[a:a + 25]); upd += r.get('n', 0); giu += r.get('giu', 0); loi = loi or (not r.get('ok') and (r.get('error') or r.get('code'))) or ''
    xong = not (hong or sot or loi or hong_len or [i for i in doc if not du(i)]) and tong == len(MOI) and not loc          # còn hồ sơ chưa đọc ⇒ hôm sau chạy tiếp
    ten_cty = collections.Counter(R[d['Mã hồ sơ']]['nt'] for d in them); con_lai = sum(1 for d in them if d['Trạng thái'].startswith('Chưa') and d['Chuyên khoa'] != 'Khác')
    chu = [f'Bot quét cổng Bộ Y tế {VN:%d/%m/%Y}: ' + (f"thêm {n} hồ sơ ({', '.join(f'{a} {b}' for a, b in ten_cty.most_common(12))})" if n else 'không có hồ sơ mới')]
    if upd: chu.append(f'viết thêm mô tả cho {upd} hồ sơ')
    if con_lai: chu.append(f'{con_lai} hồ sơ chưa viết được mô tả, lượt sau làm tiếp')
    if mat: chu.append(f"{len(mat)} hồ sơ không còn hiện trên cổng (mã {', '.join(mat[:15])}{' …' if len(mat) > 15 else ''})")
    if loi_tai: chu.append(f'{loi_tai} file tài liệu tải không được')
    if hong: chu.append('chưa quét đủ: ' + ', '.join(hong))
    if n or upd or mat or xong or E('VM_BOOK'):
        r = may_chu('log', text='. '.join(x[:1].upper() + x[1:] for x in chu) + '.', moi=n, giu=giu, **({'thang': thang} if xong else {})); log('Nhật ký:', r.get('ok'), json.dumps(r.get('stat') or r, ensure_ascii=False))
    log('XONG · thêm', n, '· bổ sung', upd, '· giữ', giu, 'ô người dùng sửa ·', 'đủ tháng ' + thang if xong else 'chưa đủ, lượt sau chạy tiếp', '· lỗi: ' + str(loi) if loi else '')
    return 1 if loi or hong_len or len(hong) > 3 else 0


if __name__ == '__main__': sys.exit(main())
