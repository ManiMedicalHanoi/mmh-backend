#!/usr/bin/env python3
"""Dựng bộ dữ kiện (facts) đi địa bàn cho bản tổng hợp AI tuần / tháng — 11/12/2026.
Đầu vào: thư mục work/ do tools/visit/export.mjs xuất (visitFeed, customerIndex, present, order, cbc, mk_fac, mk_ids, surg_fu).
Đầu ra: JSON gọn theo từng PIC (Claude đọc rồi viết nhận định). Không gọi mạng.
  python3 -I facts.py <work> <team dent|surg> <PIC,PIC…> <from yyyy-mm-dd> <to yyyy-mm-dd> [out.json]
"""
import json, sys, re, unicodedata, collections as C
from datetime import datetime, timedelta

def nk(s):
    s = unicodedata.normalize('NFD', str(s or '').lower()).replace('đ', 'd')
    s = ''.join(ch for ch in s if unicodedata.category(ch) != 'Mn')
    s = re.sub(r'\b(benh vien|bv|bvdk|trung tam y te|ttyt|cong ty|tnhh|co phan|phong kham|nha khoa)\b', ' ', s)
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()

VISIT = {'Visiting', 'Co-visiting with distributor', 'Event/Co-visiting with distributor'}
GAP_MIN = 20            # 2 lượt liên tiếp (khác khách, cùng ngày) cách < 20 phút ⇒ "thời gian gặp quá ngắn"
PRIV_RE = re.compile(r'\b(quoc te|tu nhan|cong ty|cp|phong kham|tam anh|vinmec|hoan my|sg|sai gon|ha noi eye|dnd|ishii|gia dinh|hong ngoc|thu cuc|medlatec|an sinh|matsuda|cao thang|bac viet|viet han|dong a|jci|visi|trieu an|a chau|gia an|tam tri|nhat tan|bach ma|phuong dong|hong duc|van hanh|xuyen a|columbia|fv|city)\b')
PUB_RE = re.compile(r'\b(quan \d+|quan [a-z]|khu vuc|tinh|thanh pho|trung uong|quan y|quan dan y|cong an|dai hoc y duoc|nguyen tri phuong|nguyen trai|bv c|da nang|cho ray|thong nhat|nhan dan|ttyt|chinh hinh va phuc hoi)\b')

def load(w, f):
    try: return json.load(open(f'{w}/{f}.json'))
    except Exception: return {}

def tmin(r):
    s = r.get('shotAt') or r.get('upAt') or ''
    m = re.match(r'(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2})', s)
    return (m.group(1), int(m.group(2)) * 60 + int(m.group(3)), s) if m else None

def result_parts(txt):
    t = str(txt or ''); out = {'met': '', 'act': '', 'sit': '', 'fb': '', 'next': ''}
    m = re.search(r'Người gặp:\s*(.*)', t); out['met'] = (m.group(1).strip() if m else '')[:80]
    for k, rx in [('act', r'1\.\s*Actions Taken:(.*?)(?=\n2\.|$)'), ('sit', r'2\.\s*Current Situation:(.*?)(?=\n3\.|$)'),
                  ('fb', r'3\.\s*Customer Feedback:(.*?)(?=\n4\.|$)'), ('next', r'4\.\s*Opportunities / Next Steps:(.*)')]:
        m = re.search(rx, t, re.S); out[k] = re.sub(r'\s+', ' ', m.group(1)).strip()[:400] if m else ''
    if not any(out[k] for k in ('act', 'sit', 'fb', 'next')): out['free'] = re.sub(r'\s+', ' ', t).strip()[:500]
    return out

def build(w, team, pics, d0, d1, p0=None, p1=None):
    """p0 / p1 (kỳ họp sáng thứ Sáu): khoảng ngày KẾ HOẠCH tuần tới ⇒ thêm P['plan'] (lượt đã lên lịch, buổi giới thiệu, công tác)."""
    vis = load(w, team + '_visit').get('rows', [])
    cust = {c['code']: c for c in load(w, team + '_cust').get('rows', [])}
    byname = {}
    for c in cust.values(): byname.setdefault(nk(c['name']), c)
    mk = load(w, 'mk_fac'); H = mk.get('head') or []; ix = {h: i for i, h in enumerate(H)}
    spec = 'Nha khoa' if team == 'dent' else None
    mkrows = []
    for r in mk.get('rows', []):
        sp = r[ix['Chuyên khoa']]
        if (spec and sp != spec) or (not spec and sp == 'Nha khoa'): continue
        mkrows.append(r)
    ids = load(w, 'mk_ids'); IH = ids.get('head') or []
    crm2mk = {}
    if IH:
        for r in ids['rows']:
            if r[IH.index('Mã khách CRM Surgical')]: crm2mk[r[IH.index('Mã khách CRM Surgical')]] = r[IH.index('Mã bệnh viện (muasamcong)')]
    mk_by_id = C.defaultdict(list); mk_by_nk = C.defaultdict(list)
    for r in mkrows:
        (mk_by_id[r[ix['Mã bệnh viện']]].append(r) if r[ix['Mã bệnh viện']] else None); mk_by_nk[nk(r[ix['Bệnh viện']])].append(r)
    def mk_of(name, code):
        cid = crm2mk.get(code, '')
        rs = (mk_by_id.get(cid, []) if cid else []) or (mk_by_nk.get(nk(name), []) if nk(name) else [])
        if not rs:
            a = set(nk(name).split())
            best, bs = None, 0
            for k, v in mk_by_nk.items():
                b = set(k.split())
                if len(a) < 2 or len(b) < 2: continue
                j = len(a & b) / len(a | b)
                if j > bs: best, bs = v, j
            if bs >= 0.75: rs = best
        return [{'grp': r[ix['Nhóm sản phẩm']], 'prio': r[ix['Mức độ ưu tiên']], 'why': r[ix['Lý do ưu tiên']], 'seg': r[ix['Nhóm khách hàng']],
                 'need': r[ix['Nhu cầu ước tính / năm (cái · sợi)']], 'until': r[ix['Hiệu lực đến (sớm nhất)']], 'brand': str(r[ix['Hãng đang giữ (gói gần nhất)']])[:60],
                 'sales': r[ix['Sales đã cập nhật (bước · ngày · người)']], 'new': str(r[ix['Kế hoạch LCNT / TBMT mới (chưa rõ danh mục)']])[:160],
                 'owner': r[ix['Loại chủ đầu tư']]} for r in rs]
    out = {'team': team, 'from': d0, 'to': d1, 'people': {}}
    for pic in pics:
        rows = [r for r in vis if r['pic'] == pic and d0 <= (r.get('start') or '') <= d1]
        allp = [r for r in vis if r['pic'] == pic]
        P = {'tasks': len(rows), 'byAction': C.Counter(r['typeAction'] for r in rows), 'byStatus': C.Counter(r['status'] for r in rows)}
        v = [r for r in rows if r['typeAction'] in VISIT]
        done = [r for r in v if r['status'] == 'Completed']
        P['visits'] = len(v); P['visitsDone'] = len(done)
        P['visitDays'] = len({r['start'] for r in done})
        P['accounts'] = len({r['account'] for r in done})
        P['byProv'] = C.Counter(r.get('accProv') or r.get('province') for r in done).most_common()
        P['byType'] = C.Counter(r.get('accType') or r.get('type') or '(trống)' for r in done).most_common()
        P['byProduct'] = C.Counter(r.get('product') or '(trống)' for r in done).most_common()
        P['byProcess'] = C.Counter(r.get('process') or '(trống)' for r in done).most_common()
        P['byFeedback'] = C.Counter(r.get('feedback') or '(trống)' for r in done).most_common()
        P['byNext'] = C.Counter(r.get('nextAction') or '(trống)' for r in done).most_common()
        P['notDone'] = [{'d': r['start'], 'acc': r['accName'], 'act': r['typeAction'], 'st': r['status']} for r in rows if r['status'] != 'Completed']
        # khách mới (lần đầu gặp trong dữ liệu xuất) / khách quen
        first = {}
        for r in sorted(allp, key=lambda r: r['start']):
            if r['typeAction'] in VISIT and r['status'] == 'Completed': first.setdefault(r['account'], r['start'])
        P['newAccounts'] = sorted({r['accName'] for r in done if first.get(r['account']) == r['start'] and r['start'] >= d0})
        # thời gian giữa các lượt
        short, days = [], C.defaultdict(list)
        for r in done:
            t = tmin(r)
            if t: days[t[0]].append((t[1], t[2], r))
        for d, arr in days.items():
            arr.sort(key=lambda x: x[0])
            for a, b in zip(arr, arr[1:]):
                if a[2]['account'] != b[2]['account'] and b[0] - a[0] < GAP_MIN:
                    short.append({'d': d, 'a': a[2]['accName'], 'ta': a[1][11:], 'b': b[2]['accName'], 'tb': b[1][11:], 'gap': b[0] - a[0],
                                  'resB': len(str(b[2].get('result') or ''))})
        P['shortGaps'] = short
        P['noPhoto'] = sum(1 for r in done if not r.get('photo'))
        # danh sách lượt (cho AI đọc)
        L = []
        for r in sorted(rows, key=lambda r: (r['start'], (tmin(r) or ('', 0))[1])):
            c = cust.get(r['account'].split('/')[0]) or byname.get(nk(r['accName'])) or {}
            item = {'d': r['start'], 'at': (r.get('shotAt') or r.get('upAt') or '')[11:], 'acc': r['accName'], 'type': r.get('accType') or r.get('type'),
                    'prov': r.get('accProv') or r.get('province'), 'act': r['typeAction'], 'st': r['status'], 'prod': r.get('product'),
                    'proc': r.get('process'), 'fbk': r.get('feedback'), 'next': r.get('nextAction'), 'plan': str(r.get('plan') or '')[:200],
                    'res': result_parts(r.get('result')), 'stop': r.get('stopReason') or '', 'photo': 1 if r.get('photo') else 0}
            if team == 'surg':
                m = mk_of(r['accName'], c.get('code', ''))
                if m: item['mk'] = m[:5]
                n0 = re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', r['accName'].lower()).replace('đ', 'd').encode('ascii', 'ignore').decode())
                pub = (m and not any(x['owner'] in ('Tư nhân',) for x in m)) or PUB_RE.search(n0)
                priv = not pub or bool(PRIV_RE.search(n0) and not PUB_RE.search(n0) and not m)
                item['chan'] = 'tư nhân' if priv else 'công lập'
            else:
                item['chan'] = 'đại lý / NPP' if (item['type'] in ('Dealer', 'Distributor')) else ('trường / viện' if item['type'] in ('University', 'Hospital') else 'phòng khám')
                m = mk_of(r['accName'], '')
                if m: item['mk'] = m
            L.append(item)
        P['list'] = L
        P['byChannel'] = C.Counter(x['chan'] for x in L if x['act'] in VISIT and x['st'] == 'Completed').most_common()
        # khách ưu tiên thầu trong địa bàn PIC mà KHÔNG được gặp trong kỳ
        met = {nk(x['acc']) for x in L}
        miss = []
        for r in mkrows:
            if r[ix['PIC phụ trách']] != pic: continue
            pr = str(r[ix['Mức độ ưu tiên']])
            if not re.match(r'^[12] ', pr): continue
            n = nk(r[ix['Bệnh viện']])
            if n in met or any(len(n) >= 10 and len(m) >= 10 and (n in m or m in n) for m in met): continue
            miss.append({'bv': r[ix['Bệnh viện']], 'prov': r[ix['Tỉnh thành']], 'grp': r[ix['Nhóm sản phẩm']], 'prio': pr, 'why': r[ix['Lý do ưu tiên']],
                         'need': r[ix['Nhu cầu ước tính / năm (cái · sợi)']], 'sales': r[ix['Sales đã cập nhật (bước · ngày · người)']]})
        miss.sort(key=lambda x: (x['prio'], -(x['need'] if isinstance(x['need'], (int, float)) else 0)))
        P['priorityNotMetN'] = len(miss)
        P['priorityNotMet'] = miss[:12]
        # thuyết trình, đơn hàng trong kỳ
        pres = [x for x in load(w, team + '_present').get('rows', []) if x.get('pic') == pic]
        P['present'] = [{'d': x.get('day'), 'acc': str(x.get('account', '')).split('/')[0], 'target': x.get('target'), 'actual': x.get('actual'),
                         'review': str(x.get('review') or '')[:600]} for x in pres if d0 <= str(x.get('day') or '')[:10] <= d1]
        orders = [x for x in load(w, team + '_order').get('rows', []) if x.get('pic') == pic and d0 <= str(x.get('day') or '')[:10] <= d1]
        P['orders'] = [{'d': x.get('day'), 'no': x.get('orderNo'), 'acc': x.get('name'), 'type': x.get('type'), 'prod': x.get('ptype'), 'detail': str(x.get('detail') or '')[:60],
                        'qty': x.get('qty'), 'amt': x.get('amount'), 'npp': str(x.get('partner') or '').split('/')[0], 'otype': x.get('otype'), 'st': x.get('appr')} for x in orders]
        fu = load(w, 'surg_fu') if team == 'surg' else []
        cols = fu[0]['cols'] if fu and isinstance(fu[0], dict) and 'cols' in fu[0] else None
        if cols:
            ri = {c: i for i, c in enumerate(cols)}
            P['tenderMap'] = [dict(zip(cols, r)) for r in fu[1:] if isinstance(r, list) and (r[ri['người cập nhật']] == pic or r[ri['PIC địa bàn']] == pic)
                              and d0[5:] <= str(r[ri['lúc']])[:5] <= d1[5:]]
        # ── doanh số ước tính (USD, 26.000) — Follow up by Account (Surgical) / cơ hội thầu (Dental) + Mở mới ──
        vb = load(w, team + '_vb'); RATE = 26000.0
        if vb.get('rev'):
            r0 = (vb['rev'].get('pics') or {}).get(pic) or {}
            P['rev'] = {k: round((r0.get(k) or 0) / RATE) for k in ('won', 'nw', 'bid', 'exp', 'no')}
            P['rev']['week'] = {'n': (r0.get('week') or {}).get('n', 0), 'exp': round(((r0.get('week') or {}).get('exp') or 0) / RATE)}
            P['rev']['fy'] = vb['rev'].get('fy')
        fa = [x for x in vb.get('fa', []) if x.get('pic') == pic]
        hv = C.defaultdict(lambda: {'valFy': 0, 'kinds': set(), 'stage': set(), 'grp': set(), 'npp': set(), 'kenh': ''})
        for x in fa:
            h = hv[x.get('hosp') or '']; h['valFy'] += float(x.get('valFy') or 0) if str(x.get('inFc', '')).startswith('Có') else 0
            for f, k in (('kind', 'kinds'), ('stage', 'stage'), ('grp', 'grp'), ('npp', 'npp')):
                if x.get(f): h[k].add(str(x[f]))
            h['kenh'] = h['kenh'] or str(x.get('kenh') or '')
        P['followUp'] = sorted([{'bv': k, 'usdFy': round(v['valFy'] / RATE), 'kinds': sorted(v['kinds'])[:4], 'stage': sorted(v['stage'])[:3],
                                 'grp': sorted(v['grp'])[:4], 'npp': sorted(v['npp'])[:2], 'kenh': v['kenh']} for k, v in hv.items() if k],
                               key=lambda r: -r['usdFy'])[:15]
        # cơ hội thầu / mua sắm (Dental, MMH_Opp.gs — bản mới nhất)
        opp = [x for x in vb.get('opp', []) if (x.get('pic') or '') == pic]
        P['opp'] = [{'acc': x.get('acc') or x.get('account') or x.get('name'), 'stage': x.get('stage'), 'usd': x.get('usd'), 'at': str(x.get('at') or '')[:10],
                     'note': str(x.get('note') or x.get('status') or '')[:160]} for x in opp][:20]
        # Mở mới & SKU mới (case trong kỳ + lũy kế FY)
        fy0 = d1[:4] + '-09-01' if d1[5:7] >= '09' else str(int(d1[:4]) - 1) + '-09-01'
        def nday(x): return str(x.get('decAt') or x.get('subAt') or x.get('created') or '')[:10]
        na = [x for x in vb.get('na', []) if x.get('pic') == pic]
        P['newAccount'] = [{'d': nday(x), 'acc': x.get('account'), 'loai': x.get('type'), 'sku': str(x.get('sku') or '')[:120], 'npp': x.get('npp'),
                            'st': x.get('status'), 'usd': round(float(x.get('amount') or 0) / RATE) if str(x.get('amount') or '').replace('.', '', 1).isdigit() else 0}
                           for x in na if d0 <= nday(x) <= d1]
        okFy = [x for x in na if x.get('status') == 'Approved' and fy0 <= nday(x) <= d1]
        lvc = leave(vb, pic, d0, d1)
        if lvc: P['leave'] = lvc
        P['newAccountFy'] = {'n': len(okFy), 'usd': sum(round(float(x.get('amount') or 0) / RATE) for x in okFy
                                                         if str(x.get('amount') or '').replace('.', '', 1).isdigit())}
        if p0 and p1:
            prow = [r for r in allp if p0 <= (r.get('start') or '') <= p1 and r.get('status') not in ('Completed', 'Cancel', 'Cancelled', 'Stop')]
            PL = []
            for r in sorted(prow, key=lambda r: r['start']):
                it = {'d': r['start'], 'acc': r['accName'], 'type': r.get('accType') or r.get('type'), 'prov': r.get('accProv') or r.get('province'),
                      'act': r['typeAction'], 'st': r['status'], 'prod': r.get('product'), 'proc': r.get('process'), 'plan': str(r.get('plan') or '')[:240]}
                if team == 'surg':
                    m = mk_of(r['accName'], (cust.get(r['account'].split('/')[0]) or {}).get('code', ''))
                    if m: it['mk'] = m[:4]
                PL.append(it)
            pres2 = [x for x in load(w, team + '_present').get('rows', []) if x.get('pic') == pic and p0 <= str(x.get('day') or '')[:10] <= p1]
            trips = [x for x in (load(w, team + '_trips').get('trips') or []) if x.get('pic') == pic and str(x.get('start') or '') <= p1 and str(x.get('planned') or x.get('start') or '') >= p0]
            P['plan'] = {'from': p0, 'to': p1, 'n': len(PL), 'visits': sum(1 for x in PL if x['act'] in VISIT),
                         'byProv': C.Counter(x['prov'] for x in PL).most_common(), 'byProduct': C.Counter(x['prod'] or '(trống)' for x in PL).most_common(),
                         'list': PL[:40],
                         'present': [{'d': x.get('day'), 'acc': str(x.get('account', '')).split('/')[0], 'target': x.get('target')} for x in pres2],
                         'trips': [{'from': x.get('start'), 'to': x.get('planned'), 'what': x.get('subTask'), 'approval': x.get('approval')} for x in trips]}
            lvp = leave(vb, pic, p0, p1)
            if lvp: P['plan']['leave'] = lvp
            # bệnh viện ưu tiên đã có trong kế hoạch tuần tới
            pn = {nk(x['acc']) for x in PL}
            P['plan']['priorityPlanned'] = [x['bv'] for x in miss if nk(x['bv']) in pn][:10]
        out['people'][pic] = P
    return out


def leave(vb, pic, a, b):
    """25/12/2026: nghỉ phép của PIC (vbData ▸ lv, MMH_Leave.gs) trong [a, b] ⇒ [{'from','to'}] cắt đúng khoảng"""
    out = []
    for x in (vb or {}).get('lv') or []:
        if str(x.get('pic') or '').strip().lower() != pic.lower(): continue
        f, t = max(str(x.get('from') or ''), a), min(str(x.get('to') or ''), b)
        if f and t and f <= t: out.append({'from': f, 'to': t})
    return sorted(out, key=lambda x: x['from'])


def before(fx, frm, to):
    """23/12/2026: tóm tắt KỲ LIỀN TRƯỚC (fx = build() của kỳ đó) cho từng PIC ⇒ Claude so sánh hai kỳ. con_mo = việc kỳ trước tới nay vẫn chưa xong / chưa huỷ."""
    out = {}
    for pic, P in (fx.get('people') or {}).items():
        mo = [x for x in P.get('notDone') or [] if not str(x.get('st') or '').lower().startswith(('cancel', 'stop'))]
        out[pic] = {'from': frm, 'to': to, **{k: P.get(k, 0) for k in ('visitsDone', 'visits', 'accounts', 'visitDays', 'tasks', 'noPhoto')},
                    'byProduct': (P.get('byProduct') or [])[:6], 'byProv': (P.get('byProv') or [])[:6], 'newAccounts': len(P.get('newAccounts') or []),
                    'newAccount': len(P.get('newAccount') or []), 'con_mo': {'n': len(mo), 'list': mo[:10]}}
    return out


def json_default(o):
    if isinstance(o, set): return sorted(o)
    if isinstance(o, C.Counter): return dict(o)
    raise TypeError(str(type(o)))


if __name__ == '__main__':
    w, team, pics, d0, d1 = sys.argv[1:6]
    res = build(w, team, [p.strip() for p in pics.split(',') if p.strip()], d0, d1)
    txt = json.dumps(res, ensure_ascii=False, default=json_default)
    if len(sys.argv) > 6: open(sys.argv[6], 'w').write(txt)
    else: print(txt)
