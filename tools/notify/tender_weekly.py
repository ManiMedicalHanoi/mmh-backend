#!/usr/bin/env python3
"""Email TỔNG HỢP TUẦN — mọi gói Kế hoạch LCNT / Mời thầu phát sinh trong tuần có thể có sản phẩm MANI (30/11/2026, người dùng yêu cầu).

Lưới an toàn, không phụ thuộc việc Sales có bấm theo dõi: gói khớp quy tắc nhóm SP MMH hoặc từ khoá (tên gói / HSMT đã đọc chữ),
tách Nha khoa · Nhãn khoa · Ngoại khoa và loại sản phẩm; chủ đầu tư chia 3 nhóm: Khách hàng MANI (có PIC chăm sóc trong CRM) ·
Đã có lịch sử trúng thầu MANI · Chủ đầu tư mới. Dữ liệu: tender-info ▸ botWeek (MMH_WatchWeekly.gs). Gửi bằng mmh.notify (tools/npp/notify_mail.py).

Biến môi trường: WT_BOT_KEY · TW_MODE live | test | dry · TW_TEST_TO (test, tên PIC — mặc định Giang) · TW_FROM / TW_TO (yyyy-mm-dd, tuỳ chọn) · TW_FORCE=1 gửi lại tuần đã gửi
"""
import os, sys, json, html, time, pathlib, datetime, urllib.request, re

HERE = pathlib.Path(__file__).resolve()
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parents[1] / 'npp'))
import notify_mail  # noqa: E402

B = json.load(open(ROOT / 'backends.json', encoding='utf-8'))
URL = B['tender-info']['url']
KEY = os.environ.get('WT_BOT_KEY', '')
MODE = (os.environ.get('TW_MODE') or 'live').strip()
TEST_TO = (os.environ.get('TW_TEST_TO') or 'Giang').strip()
FORCE = os.environ.get('TW_FORCE') == '1'
OUT = ROOT / 'weekly-out'
SPECS = ['Nha khoa', 'Nhãn khoa', 'Ngoại khoa']
TAG = {'cust': 'Khách hàng MANI', 'win': 'Đã trúng thầu MANI', 'new': 'Chủ đầu tư mới'}
MAX_ROWS = 120       # số dòng / chuyên khoa trong thân email (đủ ở file Excel đính kèm)
C = {'navy': '#2C4A5E', 'steel': '#5A84A6', 'line': '#BCD4E6', 'cream': '#FBE9B7', 'mute': '#6B7280', 'soft': '#F4F8FB'}


def H(s): return html.escape(str(s if s is not None else ''))


def post(body, tries=4):
    data = json.dumps(dict({'key': KEY}, **body)).encode()
    err = None
    for i in range(tries):
        try:
            req = urllib.request.Request(URL, data=data, headers={'Content-Type': 'application/json'})
            return json.loads(urllib.request.urlopen(req, timeout=330).read().decode('utf-8', 'replace'))
        except Exception as e:
            err = e; time.sleep(10 * (i + 1))
    raise err


def get_json(url):
    for i in range(3):
        try: return json.loads(urllib.request.urlopen(url, timeout=180).read().decode('utf-8', 'replace'))
        except Exception as e: print('Lỗi đọc', url[:70], e); time.sleep(5)
    return {}


def wins():
    """chủ đầu tư từng có MANI trúng thầu: file thầu NPP (Hùng Vĩ · iCare) dòng Win + KQTT toàn quốc hãng MANI"""
    out = set()
    for k in ('tender-hungvi', 'tender-icare'):
        j = get_json(B[k]['url'] + '?action=winMap&from=201901')
        for r in j.get('rows') or []:
            if re.match(r'^\s*win', str(r.get('result') or ''), re.I) and r.get('hospital'): out.add(str(r['hospital']).strip())
    j = get_json(B['tender-hungvi']['url'] + '?action=kqttMap&from=201901')
    cols = j.get('cols') or []
    if cols:
        ib, im, iy = cols.index('buyer'), cols.index('brand'), cols.index('mfr') if 'mfr' in cols else -1
        for r in j.get('rows') or []:
            t = (str(r[im]) + ' ' + (str(r[iy]) if iy >= 0 else '')).lower()
            if 'mani' in t.split() or re.search(r'\bmani\b', t): out.add(str(r[ib]).strip())
    return sorted(x for x in out if x)


def money(v):
    v = float(v or 0)
    if not v: return ''
    return (f'{v/1e9:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.') + ' tỷ') if v >= 1e9 else (f'{v/1e6:,.0f}'.replace(',', '.') + ' tr')


def dd(s):
    m = re.match(r'(\d{4})-(\d\d)-(\d\d)', str(s or ''))
    return f'{m.group(3)}/{m.group(2)}/{m.group(1)}' if m else str(s or '')


def tag_html(x):
    col = {'cust': '#1E6B34', 'win': C['navy'], 'new': '#9A5B00'}[x['tag']]
    t = f'<b style="color:{col}">{TAG[x["tag"]]}</b>'
    if x.get('cust'):
        t += '<br><span style="color:%s">PIC: %s</span>' % (C['mute'], H(', '.join(sorted({c.get('pic') or '' for c in x['cust'] if c.get('pic')})) or '—'))
    return t


def match_html(x, spec):
    hs = [h for h in x['hits'] if h['spec'] == spec]
    parts = []
    urls = []
    for h in hs[:4]:
        lv = 'khớp quy tắc nhóm SP' if h['lv'] == 'rule' else 'trùng từ khoá "%s" — cần xem' % h.get('kw', '')
        parts.append(f'<b>{H(h["grp"])}</b> <span style="color:{C["mute"]}">· {H(lv)}</span>' +
                     (f'<br><span style="background:{C["cream"]}">«{H(h["snip"][:240])}»</span>' if h.get('snip') else ''))
        if h.get('url') and h['url'] not in [u for u, _ in urls]: urls.append((h['url'], h.get('where') or 'hồ sơ'))
    # 01/12/2026 (người dùng): bấm ⇒ mở thẳng hồ sơ có dòng danh mục khớp
    btn = ''.join(f'<a href="{H(u)}" style="display:inline-block;margin:4px 6px 0 0;padding:2px 9px;border:1px solid {C["steel"]};border-radius:6px;color:{C["navy"]};text-decoration:none">Mở hồ sơ · {H(w[:40])}</a>' for u, w in urls[:2])
    return '<br>'.join(parts) + (('<br>' + btn) if btn else '')


def pkg_html(x):
    meta = ' · '.join(s for s in [x['stage'], x['no'], dd(x['day']), ('Giá gói ' + money(x['price'])) if x.get('price') else '',
                                  ('đóng thầu ' + dd(x['close'])) if x.get('close') else '', ('HSMT: ' + x['hsmt']) if x.get('hsmt') else ''] if s)
    # 01/12/2026 (người dùng: tránh trùng): gói đã báo trong email sáng ⇒ nhãn "Đã báo dd/mm (PIC)"
    sn = x.get('seen') or {}
    seen = (f' <span style="display:inline-block;padding:0 6px;border:1px solid #BCD4E6;border-radius:4px;color:{C["mute"]};font-size:11px">'
            f'Đã báo {H(sn.get("at"))}{(" · " + H(", ".join(sn.get("who") or []))) if sn.get("who") else ""}</span>') if sn.get('at') else ''
    return f'<a href="{H(x["link"])}" style="color:{C["navy"]};text-decoration:none"><b>{H(x["name"][:200])}</b></a>{seen}<br><span style="color:{C["mute"]}">{H(meta)}</span>'


def seen_txt(x):
    sn = x.get('seen') or {}
    return ('Đã báo ' + sn['at'] + ((' · ' + ', '.join(sn.get('who') or [])) if sn.get('who') else '')) if sn.get('at') else ''


def build(d):
    P = d['pkgs']
    td = f'padding:5px 7px;border-bottom:1px solid {C["line"]};vertical-align:top;font-size:12.5px'
    th = f'padding:6px 7px;background:{C["navy"]};color:#fff;text-align:left;font-size:12.5px'
    h2 = f'color:{C["navy"]};font-size:15px;margin:22px 0 6px;text-transform:uppercase;border-bottom:2px solid {C["line"]};padding-bottom:3px'
    tbl = lambda head, rows: '<table style="border-collapse:collapse;width:100%"><tr>' + ''.join(f'<th style="{th}">{h}</th>' for h in head) + '</tr>' + \
        ''.join('<tr>' + ''.join(f'<td style="{td}">{c}</td>' for c in r) + '</tr>' for r in rows) + '</table>'
    by = {s: [x for x in P if any(h['spec'] == s for h in x['hits'])] for s in SPECS}
    s = []
    s.append(f'<p>Dear all,</p><p>Hệ thống Theo dõi thầu tổng hợp các gói <b>kế hoạch lựa chọn nhà thầu</b> và <b>mời thầu</b> đăng từ <b>{dd(d["from"])}</b> đến <b>{dd(d["to"])}</b> '
             f'có thể có sản phẩm MANI: <b>{len(P)} gói</b>.'
             + (f' Nhãn <b>Đã báo dd/mm</b> = gói đã có trong email sáng của PIC ngày đó ({sum(1 for x in P if x.get("seen"))} gói).' if any(x.get('seen') for x in P) else '') + '</p>')
    rows = []
    for sp in SPECS:
        L = by[sp]
        rows.append([f'<b>{sp}</b>', str(len(L)), str(sum(1 for x in L if x['type'] == 'tbmt')), str(sum(1 for x in L if x['type'] == 'khmt')),
                     str(sum(1 for x in L if x['tag'] == 'cust')), str(sum(1 for x in L if x['tag'] == 'win')), str(sum(1 for x in L if x['tag'] == 'new')),
                     str(sum(1 for x in L if x['lv'] == 'rule'))])
    s.append(tbl(['Chuyên khoa', 'Số gói', 'Mời thầu', 'Kế hoạch', 'Khách hàng MANI', 'Đã trúng thầu MANI', 'Chủ đầu tư mới', 'Khớp quy tắc nhóm SP'], rows))
    st = d.get('stat') or {}
    s.append(f'<p style="color:{C["mute"]};font-size:12px">Chỉ xét DÒNG DANH MỤC đọc được trong hồ sơ (HSMT, quyết định KHLCNT), không đoán theo tên gói. Khớp quy tắc nhóm SP = chắc chắn hơn; trùng từ khoá = cần mở hồ sơ xem. '
             f'Gói mời thầu trong tuần: {st.get("hsmtRead", 0)} đã đọc được HSMT, {st.get("hsmtNot", 0)} chưa đọc được (gói của khách hàng MANI nằm ở mục cuối email). '
             f'Khách hàng MANI = chủ đầu tư khớp khách CRM có PIC chăm sóc · Đã trúng thầu MANI = có lịch sử MANI trúng, chưa có PIC · Chủ đầu tư mới = chưa có cả hai.</p>')
    for sp in SPECS:
        L = by[sp]
        if not L: continue
        s.append(f'<h2 style="{h2}">{sp} · {len(L)} gói</h2>')
        grp = {}
        for x in L:
            g = next((h['grp'] for h in x['hits'] if h['spec'] == sp and h['lv'] == 'rule'), None) or next(h['grp'] for h in x['hits'] if h['spec'] == sp)
            grp.setdefault(g, []).append(x)
        shown = 0
        for g, GL in sorted(grp.items(), key=lambda kv: -len(kv[1])):
            if shown >= MAX_ROWS: break
            GL = GL[:MAX_ROWS - shown]; shown += len(GL)
            s.append(f'<p style="margin:12px 0 4px"><b>{H(g)}</b> · {len(grp[g])} gói</p>')
            s.append(tbl(['Nhóm chủ đầu tư', 'Chủ đầu tư', 'Gói thầu', 'Sản phẩm liên quan'],
                         [[tag_html(x), f'<b>{H(x["inv"])}</b><br><span style="color:{C["mute"]}">{H(x["prov"])}</span>', pkg_html(x), match_html(x, sp)] for x in GL]))
        if len(L) > shown: s.append(f'<p style="color:{C["mute"]}">+{len(L) - shown} gói khác — xem file Excel đính kèm.</p>')
    V = d.get('vt') or []
    if V:
        s.append(f'<h2 style="{h2}">Gói vật tư của khách hàng MANI chưa đọc được HSMT · {len(V)} gói</h2>')
        s.append(f'<p style="color:{C["mute"]};font-size:12px">Tên gói không có từ khoá sản phẩm MANI nhưng là gói vật tư của khách hàng MANI, HSMT chưa tải / chưa đọc được ⇒ cần mở xem để không bỏ sót.</p>')
        s.append(tbl(['Chủ đầu tư', 'Gói thầu', 'PIC'], [[f'<b>{H(x["inv"])}</b><br><span style="color:{C["mute"]}">{H(x["prov"])}</span>', pkg_html(x),
                      H(', '.join(sorted({c.get('pic') or '' for c in x.get('cust') or [] if c.get('pic')})))] for x in V[:80]]))
    s.append('<p style="margin-top:18px">Bấm tên gói để mở trên Tender Map; ở gói mời thầu có nút <b>Theo dõi gói này</b> để nhận phân tích khi mở thầu và khi có kết quả.</p>'
             '<p>Best regards,<br>Hệ thống Theo dõi thầu MMH</p>'
             f'<p style="color:#8C9AAD;font-size:12px">Email tự động gửi chiều thứ Sáu hằng tuần — vui lòng không trả lời.</p>')
    body = '<div style="font-family:Aptos,Arial,sans-serif;font-size:14px;color:#1F2937;max-width:980px">' + ''.join(s) + '</div>'
    subj = f'[Thầu] Tổng hợp tuần {dd(d["from"])} – {dd(d["to"])} · {len(P)} gói có thể có sản phẩm MANI'
    return subj, body


def excel(d, path):
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill
    except Exception:
        return None
    wb = Workbook(); ws = wb.active; ws.title = 'Gói trong tuần'
    head = ['Chuyên khoa', 'Loại sản phẩm', 'Mức khớp', 'Khớp ở', 'Từ khoá / trích', 'Nhóm chủ đầu tư', 'PIC', 'Chủ đầu tư', 'Tỉnh', 'Bước', 'Số', 'Tên gói', 'Ngày đăng',
            'Giá gói (đ)', 'Đóng thầu', 'HSMT', 'Đã báo trong tuần', 'Link']
    ws.append(head)
    for c in ws[1]: c.font = Font(bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor='2C4A5E')
    for x in d['pkgs']:
        pic = ', '.join(sorted({c.get('pic') or '' for c in x.get('cust') or [] if c.get('pic')}))
        for h in x['hits']:
            ws.append([h['spec'], h['grp'], 'Quy tắc' if h['lv'] == 'rule' else 'Từ khoá', h['where'], h.get('snip') or h.get('kw') or '', TAG[x['tag']], pic,
                       x['inv'], x['prov'], x['stage'], x['no'], x['name'], dd(x['day']), x.get('price') or None, dd(x.get('close')), x.get('hsmt') or '', seen_txt(x), x['link']])
    if d.get('vt'):
        w2 = wb.create_sheet('Vật tư KH MANI chưa đọc HSMT')
        w2.append(['Chủ đầu tư', 'Tỉnh', 'Số', 'Tên gói', 'Ngày đăng', 'Đóng thầu', 'HSMT', 'PIC', 'Link'])
        for x in d['vt']:
            w2.append([x['inv'], x['prov'], x['no'], x['name'], dd(x['day']), dd(x.get('close')), x.get('hsmt') or '',
                       ', '.join(sorted({c.get('pic') or '' for c in x.get('cust') or [] if c.get('pic')})), x['link']])
    for w in wb.worksheets:
        w.freeze_panes = 'A2'; w.auto_filter.ref = w.dimensions
    wb.save(path); return path


def main():
    if not KEY: print('::error::Thiếu WT_BOT_KEY'); return 1
    W = wins(); print('Chủ đầu tư có lịch sử MANI trúng (file NPP + KQTT):', len(W))
    q = {'action': 'botWeek', 'wins': W}
    if os.environ.get('TW_FROM') and os.environ.get('TW_TO'): q.update(**{'from': os.environ['TW_FROM'], 'to': os.environ['TW_TO']})
    if MODE == 'test': q['testTo'] = TEST_TO
    d = post(q)
    if not d.get('ok'): print('::error::' + str(d.get('error'))); return 1
    print(f"Tuần {d['from']} → {d['to']}: {len(d['pkgs'])} gói (+{d.get('more', 0)}) · vật tư KH chưa đọc HSMT {len(d.get('vt') or [])} · {d.get('stat')} · {d.get('ms')} ms")
    if MODE == 'live' and d.get('sent') and not FORCE: print('Tuần này đã gửi lúc', d['sent'], '— bỏ qua.'); return 0
    OUT.mkdir(exist_ok=True)
    subj, body = build(d)
    (OUT / 'weekly.html').write_text('<!-- %s -->\n%s' % (subj, body), encoding='utf-8')
    (OUT / 'data.json').write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
    xl = excel(d, str(OUT / f"Tong_hop_thau_{d['from']}_{d['to']}.xlsx"))
    if MODE == 'dry':
        import collections
        print('dry:', subj)
        print('HSMT (gói mời thầu có khớp):', dict(collections.Counter(x.get('hsmt') for x in d['pkgs'] if x['type'] == 'tbmt')),
              '· nhóm CĐT:', dict(collections.Counter(x['tag'] for x in d['pkgs'])), '· mức:', dict(collections.Counter(x['lv'] for x in d['pkgs'])))
        for x in d['pkgs'][:60]:
            print(' -', TAG[x['tag']], '|', x['stage'], '|', x['lv'], '|', x['inv'][:45], '|', x['name'][:110], '|', '; '.join(f"{h['spec']}/{h['grp']}/{h.get('kw','')}" for h in x['hits'][:3]))
        print('Vật tư KH MANI chưa đọc HSMT:', dict(collections.Counter(x.get('hsmt') for x in d.get('vt') or [])))
        for x in (d.get('vt') or [])[:15]: print(' *', x['inv'][:45], '|', x['name'][:100], '|', x.get('hsmt'))
        try: print('Đọc chữ tài liệu (botText):', json.dumps(post({'action': 'botText', 'op': 'errs'}), ensure_ascii=False)[:3000])
        except Exception as e: print('botText lỗi', e)
        return 0
    if not d['pkgs'] and not d.get('vt'): print('Không có gói nào trong tuần — không gửi.'); return 0
    if not notify_mail.ready(): print('::error::Chưa có mật khẩu ứng dụng mmh.notify (secret NOTIFY_SMTP_PASS) — không gửi.'); return 1
    to = [str(x).lower() for x in d.get('toMails') or []]; cc = [str(x).lower() for x in d.get('ccMails') or []]
    if not to: print('::error::Không tra được email người nhận', d.get('toNames')); return 1
    notify_mail.send(to, cc, ('[Thử] ' if MODE == 'test' else '') + subj, body, 'Vui lòng xem email ở chế độ HTML.', attach=[xl] if xl else [],
                     name='(Tổng hợp tuần) Gói thầu có thể có sản phẩm MANI')
    mask = lambda e: re.sub(r'^(.{2})[^@]*', r'\1***', e)
    print('Đã gửi tới', ', '.join(d.get('toNames') or []), '(' + ', '.join(mask(x) for x in to) + ') · CC', ', '.join(d.get('ccNames') or []), '(' + ', '.join(mask(x) for x in cc) + ')')
    if MODE == 'live': post({'action': 'botWeek', 'op': 'mark', 'to': d['to']})
    return 0


if __name__ == '__main__':
    sys.exit(main())
