#!/usr/bin/env python3
"""Dựng email tổng hợp đi địa bàn từ bản nhận định (JSON do Claude viết) — 11/12/2026.
  python3 -I render.py <ai.json> <out.html>
ai.json = {subject, to, cc, dear, lead, stats:[[nhãn, số, ghi chú]], sections:[{title, blocks:[{sub,tone}|{p}|{ul:[…]}|{table:{head,rows,widths,hl}}]}]}
Khung theo MMH_MailStyle (Aptos 11pt, mục đánh số CHỮ HOA, bảng viền #BFBFBF). Chữ trong JSON là văn bản thường; **…** = in đậm.
"""
import json, re, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'notify'))
import mailkit as K

def md(s):
    t = K.esc(s)
    t = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', t)
    t = re.sub(r'\[\[(ok|warn|bad|info)\|(.+?)\]\]', lambda m: f'<span style="color:{K.TONE[m.group(1)]};font-weight:bold">{m.group(2)}</span>', t)
    return t.replace('\n', '<br>')

def render(a):
    R = [K.p(md('Dear ' + a.get('dear', '') + ',')), K.p(md(a['lead']))]
    if a.get('stats'): R.append(K.stats([(l, v, n) for l, v, n in a['stats']]))
    for i, s in enumerate(a['sections'], 1):
        R.append(K.h(i, s['title']))
        for bl in s['blocks']:
            if 'sub' in bl: R.append(K.sub(bl['sub'], bl.get('tone', 'info')))
            elif 'p' in bl: R.append(K.p(md(bl['p'])))
            elif 'ul' in bl: R.append(K.ul([md(x) if isinstance(x, str) else (md(x[0]), [md(y) for y in x[1]]) for x in bl['ul']]))
            elif 'table' in bl:
                t = bl['table']; hl = set(t.get('hl', []))
                R.append(K.table(t['head'], [[md(c) for c in r] for r in t['rows']], widths=t.get('widths'), hl=(lambda r, _h=hl, _rows=t['rows']: False) if not hl else None))
    R.append(K._row(md(a.get('sign', 'Trân trọng,\nHệ thống CRM MMH (bản tổng hợp tự động)')), '14px 0 8px 0'))
    body = K.doc(R)
    return K.page(body, a['subject']).replace('Calibri', 'Aptos')

if __name__ == '__main__':
    a = json.load(open(sys.argv[1]))
    head = f'<div style="font-family:Aptos,Arial;font-size:10pt;color:#595959;margin:0 0 12px 0;border-bottom:1px solid #BFBFBF;padding-bottom:8px"><b>Tiêu đề:</b> {K.esc(a["subject"])}<br><b>To:</b> {K.esc(a.get("to",""))} · <b>CC:</b> {K.esc(a.get("cc",""))}</div>'
    html = render(a).replace('<body style="margin:20px;background:#fff">', '<body style="margin:20px;background:#fff">' + head, 1)
    open(sys.argv[2], 'w').write(html)
