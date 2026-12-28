"""GÓI ĐÃ MỞ THẦU, CÓ SẢN PHẨM NHÓM MMH, NHÀ PHÂN PHỐI CỦA MMH KHÔNG THAM DỰ ⇒ email ngay cho Sales phụ trách (23/12/2026, người dùng yêu cầu).

Trước đây chỉ gói NPP tự ghi trong file thầu, hoặc gói Sales bấm "Theo dõi gói này", mới có thư mở thầu ⇒ gói Uông Bí IB2600626884 không ai được báo.
Máy chủ: tender-info ▸ botAbsent (MMH_WatchAbsent.gs). Phần (lô) có hàng MMH: ghép mặt hàng với phần bằng npp_report.jv_lot_of.
  NPP có tên ở phần đó, hoặc gói đang ở file thầu NPP ⇒ không gửi (thư mở thầu của gói NPP dự đã có luồng riêng), chỉ ghi đã xét.
  Không có tên ⇒ 1 email / Sales / lượt, CC WTAB.CC (chị Tuyên, người dùng yêu cầu 23/12/2026; bản thử không CC), gộp mọi gói mới, sản phẩm + nhà thầu + giá dự thầu + link biên bản / HSMT.
Chạy: workflow "Thầu — gói mở thầu NPP không dự" (tender-absent.yml), TA_MODE = live | test (gửi TA_TO) | dry (chỉ in số đếm). Kho công khai ⇒ nhật ký chỉ có số đếm.
"""
import datetime, json, os, re, sys, pathlib, unicodedata

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE)); sys.path.insert(0, str(HERE.parent / 'npp'))
import mailkit as K
import notify_mail
import lamro as LR   # 26/12/2026: nhãn "Có n yêu cầu làm rõ HSMT"

MODE = os.environ.get('TA_MODE') or 'dry'
TO = os.environ.get('TA_TO') or 'Giang'
NO = os.environ.get('TA_NO') or ''
APP = 'https://manimedicalhanoi.github.io/Tender-Result/kqtt/#pk='
# đại lý từng đứng tên cho hàng của Hùng Vĩ / I-Care (người dùng 12/12/2026) ⇒ nêu tên để Sales hỏi lại, không kết luận
AGENT = [('Việt Long', r'viet long'), ('Hoàng Phương', r'hoang phuong'), ('Trần Gia', r'tran gia'), ('Thiên Trường', r'thien truong'), ('Visioncare', r'vision ?care')]
SPEC = {'surg': 'nhãn khoa, ngoại khoa', 'dent': 'nha khoa'}
NPPN = {'surg': 'Hùng Vĩ, I-Care', 'dent': 'Meci, S.P.I, Nam Dũng, Việt Thái'}


def vnd(v):
    v = float(v or 0)
    if v >= 1e9: return f'{v / 1e9:,.2f} tỷ đồng'.replace(',', 'X').replace('.', ',').replace('X', '.')
    if v >= 1e6: return f'{v / 1e6:,.1f} triệu đồng'.replace(',', 'X').replace('.', ',').replace('X', '.')
    return f'{v:,.0f} đồng'.replace(',', '.')


def cap(w):
    return w if (len(w) <= 2 and w.isascii()) else w[:1].upper() + w[1:].lower()


def short(n):
    """bỏ loại hình doanh nghiệp ở đầu tên, chữ HOA toàn bộ ⇒ viết hoa đầu từ"""
    n = re.sub(r'\s+', ' ', unicodedata.normalize('NFC', str(n or ''))).strip(' .')
    t = re.sub(r'(?i)^(công ty|cty)\s+', '', n)
    while True:
        k = re.sub(r'(?i)^(trách nhiệm hữu hạn|tnhh|cổ phần|cp|một thành viên|mtv)(?=\s|$)\s*', '', t)
        if k == t or not k: break
        t = k
    return (' '.join(cap(w) for w in t.split()) if n.upper() == n else t[:1].upper() + t[1:])[:70]


def judge(x, spec, NR):
    """⇒ (kết quả, [phần liên quan]) — kết quả: 'vang' NPP không có tên · 'du' NPP có tên · 'khongro' không ghép được phần, không NPP nào có tên · 'phankhac' không ghép được phần, NPP có tên ở gói"""
    L = [l for l in x['lines'] if l['spec'] == spec]
    lots = [{'code': k, 'name': v.get('nm') or '', 'all': v.get('all') or []} for k, v in x['lots'].items()]
    if x.get('pend') and spec == 'surg': return 'du', []        # file thầu Hùng Vĩ, I-Care (nhãn khoa, ngoại khoa)
    hit = []
    if len(lots) == 1: hit = [(lots[0], L)]
    else:
        by = {}
        def tag(t):                                     # "Phần III: …" / "III" / "3" ⇒ "iii" | "3"
            m = re.match(r'\s*(?:(?:phần|lô)\s*(?:số\s*)?)?([ivxlc]+|\d+)(?=$|[\s:.\-–])', str(t or '').lower())
            return (m.group(1).lstrip('0') or '0') if m else ''
        for l in L:
            t0 = tag(l.get('lot'))                      # số phần khớp số phần (mã phần ngắn "I" nằm trong mọi chuỗi ⇒ không so chứa chuỗi)
            same = [z for z in lots if t0 and t0 in (tag(z['code']), tag(z['name']))]
            o = same[0] if len(same) == 1 else None
            if not o: o = NR.jv_lot_of({'head': l.get('lot') or '', 'line': l.get('item') or ''}, [z if len(re.sub(r'[^a-z0-9]', '', z['code'].lower())) >= 5 else dict(z, code='', _z=z) for z in lots])
            if o and o.get('_z'): o = o['_z']
            if not o:                                   # tên phần chính là tên mặt hàng
                t = NR.nk(l.get('item') or '')
                o = next((z for z in lots if len(t) >= 6 and (t in NR.nk(z['name']) or (len(z['name']) >= 6 and NR.nk(z['name']) in t))), None)
            if not o and NR.lot_type(l.get('item') or ''):   # cùng loại hàng: đúng 1 phần có tên thuộc loại này
                same = [z for z in lots if NR.lot_type(z['name']) == NR.lot_type(l['item'])]
                if len(same) == 1: o = same[0]
            if o: by.setdefault(o['code'], (o, []))[1].append(l)
        hit = list(by.values())
    if not hit:
        if any(NR.npp_of(n[0]) for z in lots for n in z['all']): return 'phankhac', [(None, L)]
        return 'khongro', [(None, L)]
    if any(NR.npp_of(n[0]) for z, _ in hit for n in z['all']): return 'du', []
    return 'vang', hit


def agents(rows, NR):
    out = []
    for n in rows:
        t = NR.nk(n[0])
        for nm, rx in AGENT:
            if re.search(rx, t) and nm not in out: out.append(nm)
    return out


def pkg_html(x, spec, res, hit, NR):
    items, tot = [], {}
    for z, L in hit:
        for l in L:
            q = f" × {l['q']:,.0f} {l.get('u') or ''}".replace(',', '.').rstrip() if l.get('q') else ''
            items.append(f"{K.b(l['item'])}{K.esc(q)}")
    use = [z for z, _ in hit if z] or [{'all': v.get('all') or []} for v in x['lots'].values()]
    for z in use:
        for n in z.get('all') or []:
            t = tot.setdefault(short(n[0]), [0, 0, n[0]]); t[0] += float(n[1] or 0); t[1] += 1
    allb = sorted(([k, v[0], v[1], v[2]] for k, v in tot.items()), key=lambda a: (-a[2], a[1] or 9e18))
    many = len(use) > 1
    lots = ', '.join(dict.fromkeys(z['name'] or z['code'] for z, _ in hit if z and (z['name'] or z['code'])))
    bid = '<br>'.join(K.esc(n[0]) + (f' · dự {n[2]}/{len(use)} phần' if many else '') + (' · ' + K.esc(vnd(n[1])) if n[1] else '') for n in allb[:8]) + (('<br>' + K.mute(f'và {len(allb) - 8} nhà thầu khác')) if len(allb) > 8 else '')
    ag = agents([[n[3]] for n in allb], NR) if spec == 'surg' else []
    if res == 'phankhac':
        who = list(dict.fromkeys(NR.npp_of(n[0]) for v in x['lots'].values() for n in v.get('all') or [] if NR.npp_of(n[0])))
        where = [v.get('nm') or k for k, v in x['lots'].items() if any(NR.npp_of(n[0]) for n in v.get('all') or [])]
        npp = K.color(f"{', '.join(who)} có tên ở: {'; '.join(where)[:300]}. Chưa xác định được phần có sản phẩm nhóm MMH.", 'warn')
    else: npp = K.color('Không có tên ' + NPPN[spec], 'bad') + ('' if res == 'vang' else '<br>' + K.mute('Chưa xác định được phần có sản phẩm; đã xét toàn bộ danh sách nhà thầu.'))
    if ag: npp += '<br>' + K.esc(', '.join(ag) + ' có tham dự; đại lý này từng phân phối hàng của Hùng Vĩ, I-Care, cần hỏi lại hãng chào.')
    d = '/'.join(reversed(x['close'].split('-')))
    rows = [('Gói thầu', K.link(APP + x['b'], x['b']) + '<br>' + K.esc(x['name']) + LR.note(x['b'])), ('Mở thầu', K.esc(d) + (' · giá gói ' + K.esc(vnd(x['price'])) if x.get('price') else ''))]
    if lots: rows.append(('Phần có sản phẩm MMH', K.esc(lots)))
    rows += [('Sản phẩm nhóm MMH', '<br>'.join(dict.fromkeys(items[:10]))), ('Nhà phân phối của MMH', npp), (f'{len(allb)} nhà thầu tham dự', bid or K.mute('Chưa đọc được')),
             ('Tài liệu', K.links([('Biên bản mở thầu', x['src'].get('mo')), ('Hồ sơ mời thầu', x['src'].get('hsmt')), ('Trang gói thầu', x['src'].get('page'))]) or K.mute('—'))]
    return K.sub(f"{x['inv']} · {x.get('prov') or 'chưa rõ tỉnh, đề nghị Sales kiểm tra địa bàn'}") + K.kv(rows)


def build(pic, spec, L, NR):
    A, C = [z for z in L if z[1] != 'phankhac'], [z for z in L if z[1] == 'phankhac']
    n, sec = len(A), 1
    lead = (f"{K.b(f'{n} gói thầu có sản phẩm {SPEC[spec]} nhóm MMH vừa mở thầu')} mà nhà phân phối của MMH không tham dự" if A else f"{K.b(f'{len(C)} gói thầu có sản phẩm {SPEC[spec]} nhóm MMH vừa mở thầu')}, chưa xác định được nhà phân phối của MMH có dự phần này hay không")
    body = [K.p(f'Dear {K.esc(pic)},'), K.p(f'Hệ thống Theo dõi thầu thông báo {lead}.')]
    for T, G in (('Gói nhà phân phối không tham dự', A), ('Gói cần kiểm tra lại phần tham dự', C)):
        if not G: continue
        body.append(K.h(sec, T)); sec += 1
        for x, res, hit in G: body.append(pkg_html(x, spec, res, hit, NR))
    body += [K.h(sec, 'Việc cần làm'), K.ul(['Hỏi nhà phân phối lý do không tham dự: chưa biết gói, giá không phù hợp hay không đủ mặt hàng của phần.', 'Cập nhật tình hình vào Tender Map để chuẩn bị cho kỳ thầu sau.']), K.sign()]
    L = A or C; n = len(L)
    first = L[0][0]
    subj = f"[Thầu] Mở thầu, {'nhà phân phối MMH không dự' if A else 'cần kiểm tra phần nhà phân phối dự'} – {first['inv']}" + (f' và {n - 1} gói khác' if n > 1 else f" – {first['b']}")
    return subj, K.doc(body)


def main():
    import npp_report as NR
    now = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=7)
    if MODE in ('on', 'off'): print(NR.post({'action': 'botAbsent', 'op': MODE})); return 0
    if MODE == 'live' and (now.weekday() == 6 or not ('07:00' <= now.strftime('%H:%M') <= '21:30')):
        print('Ngoài giờ gửi (07:00–21:30, thứ Hai đến thứ Bảy) — để lượt sau.'); return 0
    try: P = NR.load_npp()
    except Exception as e: print('Không đọc được file thầu NPP ⇒ dừng, tránh báo nhầm:', str(e)[:120]); return 1
    d = NR.post({'action': 'botAbsent', 'op': 'list', 'days': int(os.environ.get('TA_DAYS') or 10), 'pend': sorted(P), 'no': NO})
    if not d.get('ok'): print('::error::' + str(d.get('error') or d)[:200]); return 1
    LR.load(NR.post, [x['b'] for x in d['pkgs']])
    send, mark, cnt = {}, [], {}
    LT, rieng = {}, 0                                       # 28/12/2026: Sales tích "Theo dõi gói này" đã nhận thư mở thầu riêng của gói ⇒ không báo lại ở đây
    if MODE == 'live':
        try: import sent_log as SL; LT = SL.load(45)['let']
        except Exception as e: print('::warning::Không đọc được hộp Đã gửi:', type(e).__name__)
    for x in d['pkgs']:
        for spec, pics in x['pics'].items():
            res, hit = judge(x, spec, NR); cnt[res] = cnt.get(res, 0) + 1
            row = [x['no'], spec, ', '.join(pics), '', x['inv'], x['prov'], x['close']]
            if res == 'du': row[3] = 'NPP có dự'; mark.append(row)
            else:
                can = [pic for pic in pics if x['b'] not in LT.get(str(d['mails'].get(pic) or '').split('@')[0].lower(), {})]
                rieng += len(pics) - len(can)
                if not can: row[3] = 'Đã có thư mở thầu riêng'; mark.append(row)
                for pic in can: send.setdefault((pic, spec), []).append((x, res, hit, row))
    print('Gói đã mở thầu có sản phẩm MMH:', len(d['pkgs']), '· người CC:', len(d.get('cc') or []), '· chưa có biên bản:', d.get('wait'), '· chưa rõ tỉnh:', d.get('noProv'), '· kết quả xét:', cnt, '· email cần gửi:', len(send), '·', d.get('ms'), 'ms')
    if MODE == 'live' and not d.get('on'): print('Chưa bật gửi thật (mode = on).'); return 0
    if MODE == 'dry':
        out = pathlib.Path(os.environ.get('TA_OUT') or 'absent-out'); out.mkdir(exist_ok=True)
        for (pic, spec), L in send.items(): (out / f'{pic}_{spec}.html').write_text(build(pic, spec, [z[:3] for z in L], NR)[1], encoding='utf-8')
        return 0
    if not notify_mail.ready(): print('::error::Thiếu mật khẩu ứng dụng mmh.notify'); return 1
    bad = 0
    tests = (NR.post({'action': 'botAbsent', 'op': 'mails', 'pic': TO}).get('mails') or []) if MODE == 'test' else []
    cc = [m for m in (d.get('cc') or []) if m] if MODE == 'live' else []
    if MODE == 'live' and not cc: print('::warning::Không tra được email CC, thư chỉ gửi Sales')
    for (pic, spec), L in send.items():
        L.sort(key=lambda z: z[0]['close'], reverse=True)
        for i in range(0, len(L), 12):                      # ≤ 12 gói / thư
            part = L[i:i + 12]; subj, html = build(pic, spec, [z[:3] for z in part], NR)
            to = [d['mails'].get(pic)] if MODE == 'live' else tests
            if not any(to): print('Không tra được email người nhận'); bad += 1; continue
            try: notify_mail.send(to, [m for m in cc if m not in to], ('[Thử] ' if MODE == 'test' else '') + subj, html, name='(Mở thầu, NPP không dự) Theo dõi thầu',
                                      key='khongdu|%s|%s|%s' % (pic, spec, ','.join(sorted(z[0]['b'] for z in part))) if MODE == 'live' and not NO else '')
            except Exception as e: print('Gửi lỗi:', type(e).__name__); bad += 1; continue
            if MODE == 'live':
                for z in part: z[3][3] = 'Đã báo Sales · ' + {'vang': 'NPP không dự', 'khongro': 'NPP không dự, chưa ghép được phần', 'phankhac': 'NPP dự phần khác, chưa ghép được phần'}[z[1]]
                NR.post({'action': 'botAbsent', 'op': 'mark', 'rows': [z[3] for z in part]})
    if rieng: print('Đã có thư mở thầu riêng, không báo lại:', rieng)
    if MODE == 'live' and mark: NR.post({'action': 'botAbsent', 'op': 'mark', 'rows': mark})
    print('Xong.', 'Lỗi gửi: %d' % bad if bad else '')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
