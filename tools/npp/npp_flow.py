# -*- coding: utf-8 -*-
# Luồng email thầu từ đầu đến cuối cho 1 gói NPP (người dùng 02/12/2026):
#   ① Kế hoạch LCNT ⇒ cơ hội (trước khi có HSMT) · ② TBMT + HSMT ⇒ yêu cầu kỹ thuật, mã MANI đáp ứng, giá kế hoạch
#   ③ Biên bản mở thầu ⇒ (npp_report.py) · ④ Kết quả ⇒ trúng / trượt, lý do, doanh số MMH từ tháng có kết quả đến hết hợp đồng.
# FLOW_MODE = scan (liệt kê gói Hùng Vĩ / iCare đủ hồ sơ các bước) | sample (dựng + gửi MẪU cả luồng cho FLOW_TO, không ghi trạng thái) | dry
import os, sys, re, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'notify'))
import npp_report as N

FMODE = os.environ.get('FLOW_MODE', 'scan')
FROM = os.environ.get('FLOW_FROM') or '202501'
log = N.log

KINDS = [('tbmt', r'thông báo mời thầu'), ('hsmt', r'yêu cầu về kỹ thuật|chương v\b|chuong v|yeu cau ky thuat|hồ sơ mời thầu|hsmt'),
         ('bb', r'biên bản mở thầu'), ('nt_mo', r'nhà thầu tham dự'), ('kq', r'kết quả lựa chọn|quyết định phê duyệt kết quả|kqlcnt'),
         ('nt', r'danh sách nhà thầu'), ('hh', r'danh sách hàng hóa|danh sách hàng hoá'), ('kh', r'kế hoạch lựa chọn|khlcnt')]

def kinds_of(files):
    s = set()
    for f in files:
        t = (f.get('kind') or '') + ' ' + (f.get('name') or '')
        for k, rx in KINDS:
            if re.search(rx, t, re.I): s.add(k)
    return s

def rows_npp():
    out = {}
    for key, npp in (('tender-hungvi', 'Hùng Vĩ'), ('tender-icare', 'iCare')):
        j = N.get_json(N.B[key]['url'] + '?action=winMap&from=' + FROM)
        for r in j.get('rows') or []:
            no = N.bare(r.get('tbmt'))
            if not re.match(r'^IB\d{8,12}$', no): continue
            P = out.setdefault(no, {'no': no, 'npp': npp, 'hospital': r.get('hospital') or '', 'city': r.get('city') or '', 'tender': r.get('tender') or '',
                                    'items': [], 'res': set(), 'approve': r.get('approve') or '', 'signed': r.get('signed') or '', 'dur': r.get('dur'), 'month': r.get('month')})
            P['res'].add(str(r.get('result') or 'Pending'))
            P['items'].append({'code': str(r.get('pcode') or '').strip(), 'qty': N.num(r.get('qty')), 'price': N.num(r.get('price')), 'unit': r.get('unit') or '',
                               'result': r.get('result') or '', 'wonQty': r.get('wonQty'), 'wonPrice': r.get('wonPrice'), 'note': r.get('note') or ''})
    return out

def all_hits():
    H, off = {}, 0
    while True:
        r = N.post({'action': 'botTT57', 'op': 'hits', 'off': off, 'n': 3000})
        if not r.get('ok'): log('Lỗi đọc danh sách gói:', r.get('error')); break
        for h in r['hits']: H.setdefault(N.bare(h['no']), []).append(h)
        if not r.get('next'): break
        off = r['next']
    return H

def scan():
    P = rows_npp(); H = all_hits()
    log(f'Gói NPP từ {FROM}: {len(P)} · gói đã có trong Theo dõi gói thầu: {sum(1 for k in P if k in H)}')
    tab = []
    for no, pk in P.items():
        hs = H.get(no, [])
        files = [f for h in hs for f in h.get('files', [])]
        ks = kinds_of(files)
        ag = [a for h in hs for a in h.get('agent', [])]
        ks_ag = kinds_of([{'name': a['name'] + ' ' + a.get('tab', '')} for a in ag if a.get('done')])
        res = '/'.join(sorted(pk['res']))
        score = sum(k in ks | ks_ag for k in ('tbmt', 'hsmt', 'bb', 'nt_mo', 'kq', 'nt', 'hh'))
        tab.append((score, no, pk, ks | ks_ag, res, len(ag), sum(1 for a in ag if a.get('done')), [h.get('type') for h in hs]))
    tab.sort(key=lambda x: (-x[0], x[1]))
    for score, no, pk, ks, res, nag, nagd, types in tab[:60]:
        log(f"{no} · {pk['npp']} · {pk['hospital'][:40]} · KQ file NPP: {res} · có: {','.join(sorted(ks)) or '-'} · Agent {nagd}/{nag} · loại tin {','.join(t or '?' for t in types)}")

if __name__ == '__main__':
    if not N.KEY: log('Thiếu WT_BOT_KEY'); sys.exit(1)
    if FMODE == 'scan': scan()
