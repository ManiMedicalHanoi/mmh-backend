#!/usr/bin/env python3
"""ĐÁNH GIÁ CẤU HÌNH TỪNG DÒNG HSMT (04/12/2026, người dùng: "đã ra hồ sơ mời thầu ⇒ đánh giá cấu hình mở hay đóng, MANI có thể tham dự hay không").

tender-info botText op=evq ⇒ dòng danh mục hàng hóa Claude đã xác nhận là sản phẩm MMH (MMH_WatchText.gs v1.5) chưa đánh giá
⇒ đối chiếu thông số trong dòng HSMT với catalogue MANI bằng đúng hàm của báo cáo NPP (tools/npp/npp_report.py ▸ mani_match: chỉ khâu theo
mani_sutures.csv, dao theo MMH_Prices.gs) + yêu cầu xuất xứ / chất lượng (oq_of), SL + đơn vị, giá kế hoạch (plan_of)
⇒ botText op=evput. Kết luận mỗi dòng:
  ok  = có mã MANI khớp đủ mọi thông số HSMT nêu  ⇒ "MANI đáp ứng được"
  no  = HSMT nêu thông số mà không mã MANI nào khớp ⇒ "cấu hình lệch MANI" (ghi thông số lệch)
  gen = HSMT không nêu đủ thông số để loại trừ / chưa có dữ liệu đối chiếu ⇒ "cấu hình mở (mô tả chung)"
Không đoán: chỉ dùng chữ của chính dòng HSMT (+ tiêu đề phần / dòng kế tiếp khi dòng bị ngắt).
Biến môi trường: WT_BOT_KEY · EV_MIN (phút, mặc định 10) · EV_DRY=1 (không ghi máy chủ, in kết quả)
"""
import os, sys, re, json, time, pathlib, urllib.request

HERE = pathlib.Path(__file__).resolve()
sys.path.insert(0, str(HERE.parents[1] / 'npp'))
os.environ.setdefault('NPP_WORK', '/tmp/npp-eval')
import npp_report as N  # noqa: E402  (mani_match, oq_of, lot_type, plan_of, num — cùng luật với email mở thầu NPP)

ROOT = HERE.parents[2]
URL = json.load(open(ROOT / 'backends.json', encoding='utf-8'))['tender-info']['url']
KEY = os.environ.get('WT_BOT_KEY', '')
MINUTES = float(os.environ.get('EV_MIN') or 10)
DRY = os.environ.get('EV_DRY') == '1'
T0 = time.time()
# mã nhóm SP (WTQ_GROUPS, cổng Claude) ⇒ loại hàng của npp_report.lot_type
G2T = {'MK-DAO': 'dao', 'NG-DAO': 'dao', 'MK-CHI': 'chi', 'NK-CHI': 'chi', 'NG-MANIPLER': 'ghim', 'MK-KEP': 'kim', 'MK-MOC-BE': 'moc',
       'NK-TRAM-TAY': 'tram', 'NK-TRAM-MAY': 'tram', 'NK-TRAM-BIT': 'tram', 'NK-MUI-KHOAN': 'khoan', 'NK-COMPOSITE': 'mmg', 'NK-KEO-DAN': 'mmg', 'NK-TAY-TRANG': 'mmg'}
UNIT_Q = re.compile(r'\b(Sợi|Cái|Chiếc|Hộp|Vỉ|Bộ|Cây|Tép|Gói|Tuýp|Mũi|Lọ|Chai|Ống|Túi|Kit|Cuộn)\b\s*[|:]?\s*(\d[\d.,]*)', re.I)


def post(body, tries=3, timeout=330):
    data = json.dumps(dict({'key': KEY}, **body)).encode()
    err = None
    for i in range(tries):
        try:
            req = urllib.request.Request(URL, data=data, headers={'Content-Type': 'application/json'})
            return json.loads(urllib.request.urlopen(req, timeout=timeout).read().decode('utf-8', 'replace'))
        except Exception as e:
            err = e; time.sleep(8 * (i + 1))
    raise err


def qty_of(txt):
    """SL + đơn vị trong dòng bảng HSMT (cặp "đơn vị  số lượng")"""
    for u, q in UNIT_Q.findall(str(txt or '')):
        n = N.num(q)
        if 0 < n < 1e7: return n, u.lower()
    return 0, ''


def eval_row(r):
    line = str(r.get('line') or '')
    spec = line if len(line) >= 60 else (line + ' ' + str(r.get('next') or ''))
    name = str(r.get('it') or '') or line[:120]
    t = G2T.get(r.get('g') or '') or N.lot_type(name + ' ' + line)
    q, u = qty_of(line)
    pu, pt = N.plan_of(line, q) if q else (0, 0)
    o, ql = N.oq_of(spec)
    m = N.mani_match(t, name + ' ' + str(r.get('head') or ''), spec) if t in ('dao', 'chi', 'ghim') else {'codes': [], 'basis': [], 'why': ''}
    codes = list(m.get('codes') or [])
    why = m.get('why') or ''
    if codes: v = 'ok'
    elif why.startswith('Không có mã MANI khớp'):
        v = 'no'
        why = 'HSMT nêu ' + ', '.join(m.get('basis') or []) + ' — không mã MANI nào khớp đủ' if m.get('basis') else why
    else:
        v = 'gen'
        if not why: why = 'Chưa có dữ liệu thông số MANI để đối chiếu nhóm này' if t not in ('dao', 'chi', 'ghim') else ''
    return {'i': r['i'], 't': t, 'c': codes[:8], 'nc': len(codes), 'b': m.get('basis') or [], 'w': why[:120], 'v': v,
            'q': q, 'u': u, 'pu': round(pu), 'pt': round(pt), 'o': o, 'ql': ql}


def main():
    if not KEY: print('Chưa có WT_BOT_KEY — bỏ qua.'); return 0
    done = 0
    while time.time() - T0 < MINUTES * 60:
        r = post({'action': 'botText', 'op': 'evq', 'n': 40})
        if not r.get('ok'): print('::warning::evq lỗi', r.get('error')); return 0
        items = r.get('items') or []
        print(f"Còn {r.get('total')} tài liệu chờ đánh giá · lượt này {len(items)}")
        if not items: break
        for d in items:
            rows = [eval_row(x) for x in d.get('rows') or []]
            k = {v: sum(1 for x in rows if x['v'] == v) for v in ('ok', 'no', 'gen')}
            print(f" · {d['bare']} | {(d.get('inv') or '')[:40]} | {(d.get('name') or '')[:50]} ⇒ đáp ứng {k['ok']} · lệch {k['no']} · chung {k['gen']}")
            for x in rows[:4]:
                print(f"     [{x['v']}] {x['t']} SL {x['q']:g} {x['u']} · mã {','.join(x['c'][:4])}{'…' if x['nc'] > 4 else ''} · {x['w'][:80]}")
            if DRY: continue
            w = post({'action': 'botText', 'op': 'evput', 'id': d['id'], 'rows': rows})
            if not w.get('ok'): print('   ::warning::evput lỗi', w.get('error'))
            done += 1
        if DRY: break
    print('Đã ghi đánh giá', done, 'tài liệu.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
