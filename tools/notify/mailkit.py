"""KHUNG EMAIL THẦU DÙNG CHUNG (01/12/2026, người dùng gửi mẫu "Q1 FY68 WG Summary Email": bố cục mạch lạc, header rõ, highlight số).

Kiểu thư thường Outlook / Gmail: bảng ngoài rộng 700 px, Calibri 11 pt chữ đen, mục đánh số CHỮ HOA in đậm, nhãn phụ in đậm có màu,
bảng viền #BFBFBF + dòng tiêu đề nền #E7E6E6 chữ hoa 9 pt, cột đầu in đậm, gạch đầu dòng ô vuông. MỌI kiểu chữ ghi thẳng trong thẻ
(Gmail app / Outlook bỏ thẻ <style>) — không dùng class.
Dùng ở: tools/npp/npp_report.py · npp_weekly.py · npp_fy.py · tools/notify/tender_digest.py · tender_weekly.py.
"""
import html as _h
import re

W = 700
FONT = 'font-family:Calibri,Arial,sans-serif'
TXT = f'{FONT};font-size:11pt;color:#000;line-height:1.35'
CELL = f'{FONT};font-size:10.5pt;color:#000;border:1px solid #BFBFBF;padding:5px 8px;line-height:1.35'
HEAD = f'{FONT};font-size:9pt;background:#E7E6E6;color:#000;border:1px solid #BFBFBF;padding:4px 8px'
TONE = {'ok': '#1E6B3A', 'warn': '#B54708', 'bad': '#9A2B2B', 'info': '#1F4E79', 'mute': '#595959'}
HL = '#FFF2CC'   # dòng / ô cần chú ý (kem)


def esc(s):
    return _h.escape(str(s if s is not None else ''))


def b(s):
    """highlight con số / chữ quan trọng (đã escape)"""
    return f'<b>{esc(s)}</b>'


def color(s, tone='ok', bold=True, raw=False):
    t = s if raw else esc(s)
    return f'<span style="color:{TONE.get(tone, tone)};{"font-weight:bold;" if bold else ""}">{t}</span>'


def mute(s, raw=False):
    return f'<span style="color:{TONE["mute"]};font-size:9.5pt">{s if raw else esc(s)}</span>'


def link(url, text):
    return f'<a href="{esc(url)}" style="color:#1F4E79">{esc(text)}</a>' if url else esc(text)


def links(pairs, sep=' · '):
    """[(text, url)] ⇒ "HSMT · Biên bản mở thầu · …" (bỏ mục không có link)"""
    return sep.join(link(u, t) for t, u in pairs if u)


def _row(inner, pad='0 0 8px 0'):
    return f'<tr><td style="{TXT};padding:{pad}">{inner}</td></tr>'


def p(inner, raw=True):
    """đoạn văn (inner = HTML đã escape)"""
    return _row(inner if raw else esc(inner))


def h(n, title):
    """tiêu đề mục: "1. THÔNG TIN SƠ BỘ" """
    t = ((f'{n}. ' if isinstance(n, int) else f'{n} · ') if n else '') + str(title).upper()
    return f'<tr><td style="{TXT};font-weight:bold;padding:20px 0 8px 0">{esc(t)}</td></tr>'


def sub(title, tone='info'):
    """nhãn phụ in đậm có màu (vd. Trúng thầu / Cần lưu ý)"""
    return _row(f'<b style="color:{TONE.get(tone, tone)}">{esc(title)}</b>', '8px 0 4px 0')


def ul(items, inner=False):
    """gạch đầu dòng ô vuông; mục = HTML đã escape, hoặc (HTML, [mục con])"""
    li = []
    for it in items:
        if isinstance(it, tuple):
            li.append(f'<li style="margin:0 0 4px 0">{it[0]}{ul(it[1], inner=True)}</li>')
        else:
            li.append(f'<li style="margin:0 0 {3 if inner else 4}px 0">{it}</li>')
    typ = 'circle' if inner else 'square'
    u = f'<ul type="{typ}" style="margin:0;padding-left:{16 if inner else 22}px;list-style-type:{typ}">{"".join(li)}</ul>'
    return u if inner else _row(u)


NUM = re.compile(r'^\s*[-+]?[$]?[\d.,]+\s*(%|đ|tr đ|tỷ đ|cái|sợi|hộp|vỉ|phần|gói|USD)?\s*$')


def table(head, rows, widths=None, first_bold=True, hl=None, right=None, inner=False, top=None):
    """head = [chữ]; rows = [[HTML đã escape]]; widths = [px]; hl(row) ⇒ True = tô kem; right = {chỉ số cột canh phải} (mặc định: tự nhận ô số)
    25/12/2026: 1 dòng = {'band': HTML} ⇒ dải nền xám trải hết bảng (tên gói thầu / nhóm) · ô = None ⇒ ô gộp với ô trên (ô trên = (HTML, số dòng)) · top = [(chữ, số cột)] ⇒ dòng tiêu đề nhóm cột phía trên"""
    ws = widths or []
    th = ''.join(f'<th align="left" valign="middle"{f" width={ws[i]}" if i < len(ws) and ws[i] else ""} style="{HEAD}"><span style="font-size:9pt;font-weight:bold">{esc(str(c).upper())}</span></th>'
                 for i, c in enumerate(head)) if head else ''
    if top:
        th = ''.join(f'<th align="left" valign="middle" colspan="{n}" style="{HEAD}"><span style="font-size:9pt;font-weight:bold">{esc(str(c).upper()) or "&nbsp;"}</span></th>' for c, n in top) + '</tr><tr>' + th
    tr = []
    for r in rows:
        if isinstance(r, dict):
            tr.append(f'<tr><td colspan="{len(head or []) or 1}" valign="top" style="{CELL};background:#F3F3F3">{r["band"]}</td></tr>'); continue
        bg = f';background:{HL}' if hl and hl(r) else ''
        tds = []
        for i, c in enumerate(r):
            if c is None and any(isinstance(z, list) and i < len(z) and isinstance(z[i], tuple) for z in rows): continue   # ô đã gộp vào ô phía trên
            span = ''
            if isinstance(c, tuple): c, n = c; span = f' rowspan="{n}"' if n > 1 else ''
            c = '' if c is None else str(c)
            plain = re.sub(r'<[^>]+>', '', c)
            al = ';text-align:right;white-space:nowrap' if ((right is not None and i in right) or (right is None and i > 0 and plain and NUM.match(plain))) else ''
            bold = ';font-weight:bold' if first_bold and i == 0 else ''
            tds.append(f'<td valign="top"{span}{f" width={ws[i]}" if i < len(ws) and ws[i] else ""} style="{CELL}{bold}{al}{"" if span else bg}">{c or "&nbsp;"}</td>')
        tr.append('<tr>' + ''.join(tds) + '</tr>')
    t = f'<table cellpadding="0" cellspacing="0" border="0" width="{W}" style="border-collapse:collapse"><tr>{th}</tr>{"".join(tr)}</table>' if th else \
        f'<table cellpadding="0" cellspacing="0" border="0" width="{W}" style="border-collapse:collapse">{"".join(tr)}</table>'
    return t if inner else f'<tr><td style="padding:0 0 6px 0">{t}</td></tr>'


# 25/12/2026 (người dùng: "phải có cái tag gói thầu nha khoa hay nhãn khoa"): nhãn chuyên khoa, chữ đậm trên nền nhạt (không dùng padding cho Outlook ⇒ thêm khoảng trắng 2 đầu)
TAGS = {'Nhãn khoa': ('#DCE9F7', '#1F4E79'), 'Nha khoa': ('#DDF0E4', '#1E6B3A'), 'Ngoại khoa': ('#F7E6CF', '#8A4B08')}


def tag(*names):
    return ' '.join(f'<span style="background:{TAGS[n][0]};color:{TAGS[n][1]};font-size:9pt;font-weight:bold;padding:1px 4px;border-radius:3px;white-space:nowrap">&nbsp;{esc(n)}&nbsp;</span>' for n in names if n in TAGS)


def kv(pairs, w1=170):
    """bảng 2 cột Mục | Nội dung (cột đầu in đậm, không dòng tiêu đề)"""
    return table(None, [[esc(k), v] for k, v in pairs if v not in (None, '')], widths=[w1, W - w1], right=set())


def stats(cells):
    """1 hàng số nổi bật: [(nhãn, số, ghi chú[, giá trị])] ⇒ bảng tiêu đề xám + số in đậm cỡ lớn; giá trị (25/12/2026) = dòng thứ hai, vd. "≈ $12.300" """
    w = W // max(1, len(cells))
    th = ''.join(f'<th align="left" width="{w}" style="{HEAD}"><span style="font-size:9pt;font-weight:bold">{esc(str(l).upper())}</span></th>' for l, *_ in cells)
    td = ''.join(f'<td valign="top" width="{w}" style="{CELL}"><span style="font-size:14pt;font-weight:bold">{esc(v)}</span>'
                 + (f'<br><span style="font-size:10.5pt">{esc(x[0])}</span>' if x and x[0] else '')
                 + (f'<br><span style="color:{TONE["mute"]};font-size:9pt">{esc(n).replace(chr(10), "<br>")}</span>' if n else '') + '</td>' for _, v, n, *x in cells)
    return f'<tr><td style="padding:0 0 6px 0"><table cellpadding="0" cellspacing="0" border="0" width="{W}" style="border-collapse:collapse"><tr>{th}</tr><tr>{td}</tr></table></td></tr>'


def foot(s):
    """ghi chú rất nhỏ ngay dưới bảng"""
    return f'<tr><td style="{FONT};font-size:8pt;color:{TONE["mute"]};line-height:1.3;padding:0 0 8px 0">{esc(s)}</td></tr>'


def img(src, cap=''):
    c = f'<br><span style="color:{TONE["mute"]};font-size:9pt">{esc(cap)}</span>' if cap else ''
    return f'<tr><td style="padding:4px 0 10px 0"><img src="{esc(src)}" width="{W}" style="max-width:{W}px;border:1px solid #BFBFBF;display:block">{c}</td></tr>'


def gap():
    return '<tr><td style="font-size:6pt;line-height:6pt">&nbsp;</td></tr>'


def doc(rows, title=''):
    """ghép các dòng (chuỗi <tr>…</tr>) thành thân email"""
    t = f'<tr><td style="{TXT};font-size:13pt;font-weight:bold;color:#1F4E79;padding:0 0 10px 0">{esc(title)}</td></tr>' if title else ''
    return f'<table cellpadding="0" cellspacing="0" border="0" width="{W}" style="width:{W}px;border-collapse:collapse">{t}{"".join(rows)}</table>'


def page(body, title=''):
    """bản HTML đầy đủ (PDF / lưu file xem trước)"""
    return f'<!doctype html><html><head><meta charset="utf-8"><title>{esc(title)}</title></head><body style="margin:20px;background:#fff">{body}</body></html>'


def sign():
    return _row('Trân trọng,<br>Hệ thống Theo dõi thầu MMH.', '14px 0 8px 0')


def raw(inner):
    """1 dòng chứa HTML đã dựng sẵn (đã đổi sang kiểu inline bằng from_html)"""
    return f'<tr><td style="{TXT};padding:0 0 6px 0">{inner}</td></tr>'


def _up(x):
    """chữ hoa phần chữ, giữ nguyên thẻ và ký tự HTML (&amp; …)"""
    return re.sub(r'(<[^>]+>|&#?\w+;)|([^<&]+)', lambda m: m.group(1) or m.group(2).upper(), x)


def from_html(s):
    """đổi HTML kiểu class cũ (bảng class="t", td.r, tr.me, span.ok / no / m, h3, p, ul, table.kp) sang kiểu inline của khung này
    — dùng cho phần dựng sẵn của tổng hợp tuần / FY NPP. Chỉ thân email; PDF vẫn dùng CSS riêng."""
    s = str(s)
    def tr_me(m):
        return re.sub(r'<td(\s[^>]*)?>', lambda t: f'<td{t.group(1) or ""} data-hl="1">', m.group(1))
    s = re.sub(r'<tr class="me">(.*?)</tr>', lambda m: '<tr>' + tr_me(m) + '</tr>', s, flags=re.S)
    s = re.sub(r'<table class="kp">', f'<table cellpadding="0" cellspacing="0" border="0" width="{W}" style="border-collapse:collapse;margin:0 0 8px 0">', s)
    s = re.sub(r'<div class="kv">(.*?)</div>', r'<span style="font-size:14pt;font-weight:bold">\1</span><br>', s, flags=re.S)
    s = re.sub(r'<div class="kl">(.*?)</div>', rf'<span style="color:{TONE["mute"]};font-size:9pt">\1</span>', s, flags=re.S)
    s = re.sub(r'<table class="t">', f'<table cellpadding="0" cellspacing="0" border="0" width="{W}" style="border-collapse:collapse;margin:0 0 8px 0">', s)
    s = re.sub(r'<th>(.*?)</th>', lambda m: f'<th align="left" valign="middle" style="{HEAD}"><span style="font-size:9pt;font-weight:bold">{_up(m.group(1))}</span></th>', s, flags=re.S)
    s = re.sub(r'<td class="?r"?( data-hl="1")?>', lambda m: f'<td valign="top" style="{CELL};text-align:right;white-space:nowrap{";background:" + HL if m.group(1) else ""}">', s)
    s = re.sub(r'<td( data-hl="1")?>', lambda m: f'<td valign="top" style="{CELL}{";background:" + HL if m.group(1) else ""}">', s)
    s = s.replace('<span class="ok">', f'<span style="color:{TONE["ok"]};font-weight:bold">').replace('<span class="no">', f'<span style="color:{TONE["bad"]};font-weight:bold">')
    s = s.replace('<span class="m">', f'<span style="color:{TONE["mute"]};font-size:9.5pt">')
    s = re.sub(r'<h3>(.*?)</h3>', lambda m: f'<p style="{TXT};font-weight:bold;margin:20px 0 8px 0">{_up(m.group(1))}</p>', s, flags=re.S)
    s = s.replace('<p class="m">', f'<p style="{TXT};color:{TONE["mute"]};font-size:9.5pt;margin:0 0 8px 0">').replace('<p>', f'<p style="{TXT};margin:0 0 8px 0">')
    s = s.replace('<ul>', '<ul type="square" style="margin:0 0 8px 0;padding-left:22px;list-style-type:square">').replace('<li>', '<li style="margin:0 0 4px 0">')
    s = re.sub(r'<a href=', '<a style="color:#1F4E79" href=', s)
    return s
