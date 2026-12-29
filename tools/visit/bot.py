#!/usr/bin/env python3
"""BOT TỔNG HỢP ĐI ĐỊA BÀN — 11/12/2026 (người dùng yêu cầu: tự gửi lúc 16:00 thứ Bảy).
Workflow "Đi địa bàn — bot tổng hợp tuần / tháng" (visit-bot.yml): cron 16:00 thứ Bảy + Training Hub vbkTick_ đánh thức khi lịch GitHub trễ.
  1. Chọn kỳ: tuần (thứ Hai → hôm nay; chạy T2–T6 ⇒ tuần trước) · tháng trước (thứ Bảy đầu tháng) · quý FY trước (thứ Bảy đầu tháng 12 / 3 / 6 / 9).
  2. tools/visit/export.mjs (CHỈ ĐỌC CRM Dental / Surgical, Tender Map, kho Thị trường thầu) ⇒ work/ ⇒ facts.py từng PIC.
  3. Claude (ai.py) viết nhận định từng PIC ⇒ MỖI NHÓM 1 EMAIL / KỲ (gộp các PIC — đỡ dồn email cho Giám đốc) từ hộp thư mmh.notify:
     Ngoại khoa & Nhãn khoa To Giang · Nha khoa To Viet · CC Tuyen, Nguyen Ha (config.json).
  4. Ghi nhật ký (crm-* vbSave) ⇒ app CRM ▸ KPI & Mục tiêu ▸ "Tổng hợp đi địa bàn" đọc lại (vbList).
Chế độ (VB_MODE): auto = theo config.json "live" (true ⇒ gửi thật, false ⇒ chỉ gửi bản xem trước cho Giang) · preview · live · dry (không gửi, không ghi; HTML ở out/).
Kỳ đã "Đã gửi" ⇒ bỏ qua (cron + lượt đánh thức không gửi trùng); VB_FORCE=1 gửi lại.
29/12/2026 (người dùng yêu cầu): chế độ auto đang chỉ gửi bản xem trước cũng bỏ qua kỳ đã "Xem trước" (trước đây cron trễ + lượt đánh thức ⇒ gọi Claude 2 lần, 2 email giống nhau mỗi kỳ).
Bấm tay mode=preview vẫn làm lại như cũ.
"""
import json, os, re, subprocess, sys, datetime as DT, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path[:0] = [HERE, os.path.join(ROOT, 'tools', 'notify'), os.path.join(ROOT, 'tools', 'npp')]
import facts as F, ai as A, mailkit as K, notify_mail as NM          # noqa: E402
from render import md                                                # noqa: E402

CFG = json.load(open(os.path.join(HERE, 'config.json')))
B = json.load(open(os.path.join(ROOT, 'backends.json')))
BB = B.get('backends', B)
MODE = (os.environ.get('VB_MODE') or 'auto').strip()
FORCE = os.environ.get('VB_FORCE') in ('1', 'true')
OUT = os.path.join(ROOT, 'out'); os.makedirs(OUT, exist_ok=True)
APP = 'https://manimedicalhanoi.github.io/MMH-CRM/#vb'
APPM = 'https://manimedicalhanoi.github.io/MMH-CRM/#hop'
LOG = []


def log(*a):
    s = ' '.join(str(x) for x in a); LOG.append(s); print(s, flush=True)


def today_vn():
    return (DT.datetime.now(DT.timezone.utc).replace(tzinfo=None) + DT.timedelta(hours=7)).date()


def dmy(d): return d.strftime('%d/%m')


def fy_of(d): return d.year - 1958 if d.month >= 9 else d.year - 1959


KIND_VI = {'week': 'tuần', 'month': 'tháng', 'quarter': 'quý', 'meet': 'họp'}


def periods(t, kinds=None, d0=None, d1=None):
    """kinds trống (lịch tự động) ⇒ tuần + tháng trước (thứ Bảy đầu tháng) + quý FY trước (thứ Bảy đầu tháng 12 / 3 / 6 / 9);
    kinds nêu rõ (chạy tay) ⇒ đúng các loại đó; d0 + d1 ⇒ 1 kỳ tự chọn."""
    if d0 and d1:
        a, b = DT.date.fromisoformat(d0), DT.date.fromisoformat(d1)
        k = KIND_VI.get((kinds or ['week'])[0], 'tuần')
        if k == 'họp': return [meet_period(a, b)]
        lab = {'tuần': f'tuần {dmy(a)} – {dmy(b)}/{b.year}', 'tháng': f'tháng {b.month:02d}/{b.year}'}.get(k, f'{dmy(a)}/{a.year} – {dmy(b)}/{b.year}')
        return [{'kind': k, 'from': a, 'to': b, 'label': lab}]
    if not kinds and t.weekday() == 4: return [meet_period(t - DT.timedelta(days=6), t)]   # sáng thứ Sáu ⇒ bản chuẩn bị họp nhóm
    if kinds == ['meet']: return [meet_period(t - DT.timedelta(days=6), t)]
    auto = not kinds; kinds = kinds or ['week', 'month', 'quarter']; first = t.day <= 7; out = []
    if 'week' in kinds:
        if t.weekday() >= 5: a, b = t - DT.timedelta(days=t.weekday()), t           # thứ Bảy / CN ⇒ tuần này tới hôm nay
        else: b = t - DT.timedelta(days=t.weekday() + 1); a = b - DT.timedelta(days=6)   # T2–T6 ⇒ tuần trước
        out.append({'kind': 'tuần', 'from': a, 'to': b, 'label': f'tuần {dmy(a)} – {dmy(b)}/{b.year}'})
    if 'month' in kinds and (first or not auto):
        b = t.replace(day=1) - DT.timedelta(days=1); a = b.replace(day=1)
        out.append({'kind': 'tháng', 'from': a, 'to': b, 'label': f'tháng {b.month:02d}/{b.year}'})
    if 'quarter' in kinds and ((first and t.month in (12, 3, 6, 9)) or not auto):
        qm = {9: 9, 10: 9, 11: 9, 12: 12, 1: 12, 2: 12, 3: 3, 4: 3, 5: 3, 6: 6, 7: 6, 8: 6}[t.month]
        qs = DT.date(t.year if qm <= t.month else t.year - 1, qm, 1)                    # đầu quý hiện tại
        b = qs - DT.timedelta(days=1); a = b.replace(day=1)
        for _ in range(2): a = (a - DT.timedelta(days=1)).replace(day=1)
        qn = {9: 1, 12: 2, 3: 3, 6: 4}[a.month]
        out.append({'kind': 'quý', 'from': a, 'to': b, 'label': f'quý {qn} FY{fy_of(a)} ({a.month:02d} – {b.month:02d}/{b.year})'})
    return out


def prev_range(kind, a, b):
    """kỳ liền trước để so sánh: tháng ⇒ tháng trước · quý ⇒ 3 tháng trước · tuần / họp / khác ⇒ lùi 7 ngày (khoảng dài hơn 7 ngày ⇒ lùi đúng độ dài)"""
    n = {'tháng': 1, 'quý': 3}.get(kind)
    if n:
        e = a - DT.timedelta(days=1); s = e.replace(day=1)
        for _ in range(n - 1): s = (s - DT.timedelta(days=1)).replace(day=1)
        return s, e
    d = DT.timedelta(days=max(7, (b - a).days + 1)); return a - d, b - d


def meet_period(a, b):
    """18/12/2026 (người dùng): bản tổng hợp cho HỌP NHÓM sáng thứ Sáu — kết quả thứ Bảy tuần trước → hôm nay + kế hoạch 8 ngày tới (thứ Bảy → thứ Bảy).
    Lưu nhật ký Loại kỳ "họp" ⇒ app CRM ▸ Họp nhóm ▸ Tình hình & kế hoạch đi địa bàn hiện bản này."""
    p0, p1 = b + DT.timedelta(days=1), b + DT.timedelta(days=8)
    return {'kind': 'họp', 'from': a, 'to': b, 'p0': p0, 'p1': p1,
            'label': f'kỳ họp {dmy(a)} – {dmy(b)}/{b.year}', 'plabel': f'{dmy(p0)} – {dmy(p1)}/{p1.year}'}


def url(k): return BB[k].get('url') or f"https://script.google.com/macros/s/{BB[k]['deploymentId']}/exec"


def skey(k): return str(BB[k].get('sheetId', ''))[-8:]


def post(k, body, tries=4):
    data = json.dumps(body).encode()
    for i in range(tries):
        try:
            req = urllib.request.Request(url(k), data=data, headers={'Content-Type': 'application/json'})
            with urllib.request.urlopen(req, timeout=120) as r:
                j = json.loads(r.read().decode())
            if j.get('code') == 'BUSY': raise RuntimeError('BUSY')
            return j
        except Exception as e:
            log('  ', k, body.get('action'), 'lỗi:', str(e)[:120])
            import time; time.sleep(8 * (i + 1))
    return {'ok': False, 'error': 'không gọi được'}


def plain(s): return re.sub(r'\[\[(?:ok|warn|bad|info)\|(.+?)\]\]', r'\1', str(s or '')).replace('**', '')


def fallback_note(P):
    return [['Lượt gặp', str(P.get('visitsDone', 0)), f"{P.get('visits', 0)} lượt đã lên lịch"],
            ['Khách hàng', str(P.get('accounts', 0)), ''], ['Ngày đi địa bàn', str(P.get('visitDays', 0)), ''],
            ['Việc khác (gọi, tin nhắn…)', str(max(0, P.get('tasks', 0) - P.get('visits', 0))), '']]


SEC = 'font-family:Aptos,Arial,sans-serif;font-size:11pt;font-weight:bold;color:#1F4E79;padding:14px 0 4px 0;border-bottom:1px solid #BFBFBF'


def pic_block(n, pic, a):
    R = [K.h(n, pic)]
    if a.get('lead'): R.append(K.p(md(a['lead'])))
    if a.get('stats'): R.append(K.stats([(l, v, x) for l, v, x in a['stats'][:5]]))
    for s in a.get('sections') or []:
        R.append(f'<tr><td style="{SEC}">{K.esc(s["title"])}</td></tr>')
        for bl in s['blocks']:
            if 'sub' in bl: R.append(K.sub(bl['sub'], bl.get('tone', 'info')))
            elif 'p' in bl: R.append(K.p(md(bl['p'])))
            elif 'ul' in bl: R.append(K.ul([md(x) for x in bl['ul']]))
            elif 'table' in bl:
                t = bl['table']; R.append(K.table(t['head'], [[md(c) for c in r] for r in t['rows']]))
    return R


def bo_qua(mode, live, force):
    """trạng thái nhật ký nào coi như kỳ đã làm xong ⇒ bỏ qua; () = luôn làm"""
    if force or mode in ('dry', 'preview'): return ()
    return ('Đã gửi',) if live else ('Đã gửi', 'Xem trước')


def main():
    t = today_vn()
    kinds = [x.strip() for x in (os.environ.get('VB_KINDS') or '').split(',') if x.strip()] or None
    P = periods(t, kinds, os.environ.get('VB_FROM') or None, os.environ.get('VB_TO') or None)
    live = MODE == 'live' or (MODE == 'auto' and CFG.get('live'))
    send = MODE != 'dry'
    log('Hôm nay', t, '· chế độ', MODE, '· gửi thật' if live else ('· chỉ gửi bản xem trước cho ' + CFG['previewTo']) if send else '· không gửi', '· model', A.MODEL)
    log('Kỳ:', '; '.join(f"{p['kind']} {p['from']}→{p['to']}" for p in P))
    if not P: return 0
    teams = [x for x in (os.environ.get('VB_TEAMS') or '').split(',') if x] or list(CFG['teams'])
    # 1. xuất dữ liệu (chỉ đọc) — từ đầu FY của kỳ sớm nhất (khách lần đầu gặp)
    a0 = min(p['from'] for p in P); fy0 = DT.date(a0.year if a0.month >= 9 else a0.year - 1, 9, 1)
    env = dict(os.environ, VB_FROM=str(fy0), VB_TO=str(max(p.get('p1') or p['to'] for p in P)))
    if not os.environ.get('VB_SKIP_EXPORT'):
        subprocess.run(['node', os.path.join(HERE, 'export.mjs')], cwd=ROOT, env=env, check=True)
    W = os.path.join(ROOT, 'work')
    client = A._client() if os.environ.get('ANTHROPIC_API_KEY') else None
    if not client: log('::warning::Chưa có ANTHROPIC_API_KEY — email chỉ có số liệu, không có nhận định')
    usd_all = 0.0
    for tk in teams:
        T = CFG['teams'][tk]; crm = T['crm']
        people = F.load(W, tk + '_vb').get('people') or {}
        done, pref = {}, bo_qua(MODE, live, FORCE)
        if pref:
            r = post(crm, {'action': 'vbSave', 'key': skey(crm), 'op': 'keys'})
            for ln in r.get('keys') or []:
                k, _, st = ln.partition('\t'); done[k] = st
        for p in P:
            d0, d1 = str(p['from']), str(p['to'])
            pk = lambda pic: '|'.join([p['kind'], d0, d1, T['team'], pic])
            if pref and all(done.get(pk(pic), '').startswith(pref) for pic in T['pics']):
                log(f"Bỏ qua nhóm {tk} {p['kind']}: đã gửi" + ('' if live else ' (bản xem trước)')); continue
            mt = p['kind'] == 'họp'
            fx = F.build(W, tk, T['pics'], d0, d1, str(p['p0']) if mt else None, str(p['p1']) if mt else None)
            txt = json.dumps(fx, ensure_ascii=False, default=F.json_default)
            fx = json.loads(txt)
            q0, q1 = prev_range(p['kind'], p['from'], p['to']); before = {}
            if q0 >= fy0:   # dữ liệu xuất từ đầu FY ⇒ kỳ trước nằm ngoài thì không so sánh (tránh báo 0 lượt sai)
                try: before = json.loads(json.dumps(F.before(F.build(W, tk, T['pics'], str(q0), str(q1)), str(q0), str(q1)), ensure_ascii=False, default=F.json_default))
                except Exception as e: log('  không so được kỳ trước:', type(e).__name__)
            blocks, rows, over = [], [], []
            for i, pic in enumerate(T['pics'], 2):
                Pf = fx['people'].get(pic) or {}
                facts = dict(Pf, ky_truoc=before[pic]) if before.get(pic) else Pf
                meta = {'kind': p['kind'], 'label': p['label'] + (f" · kế hoạch tuần tới {p['plabel']}" if mt else ''), 'teamName': T['name'], 'pic': pic, 'from': d0, 'to': d1}
                a, usd, err = None, 0, ''
                if (Pf.get('tasks', 0) or (Pf.get('plan') or {}).get('n')) and client:
                    raw, usd, err = A.write(meta, facts, client)
                    if raw: a = A.to_render(raw)
                usd_all += usd
                if not a:
                    a = {'lead': (f"CRM không có lượt nào của **{pic}** trong {p['label']}." if not Pf.get('tasks') else
                                  f"{pic} có **{Pf.get('visitsDone', 0)} lượt gặp hoàn thành / {Pf.get('accounts', 0)} khách** trong {p['label']}." + (f' (Chưa có nhận định: {err}.)' if err else '')),
                         'headline': 'Không có lượt nào trên CRM' if not Pf.get('tasks') else '', 'stats': fallback_note(Pf), 'sections': []}
                log(f"  nhóm {tk} · {p['kind']} · PIC {i - 1}: {usd:.3f} USD" + (f' · lỗi: {err}' if err else ''))   # kho công khai: không in tên / số liệu
                nf = (Pf.get('newAccountFy') or {})
                over.append([f'<b>{K.esc(pic)}</b>', str(Pf.get('visitsDone', 0)), str(Pf.get('accounts', 0)), str(Pf.get('visitDays', 0)),
                             str(len(Pf.get('newAccount') or [])), md(a.get('headline') or '')])
                blocks += pic_block(i, pic, a)
                rows.append({'pic': pic, 'a': a, 'usd': usd, 'naFy': nf.get('usd', 0)})
            subj = (f"[MMH CRM] Chuẩn bị họp nhóm {dmy(p['to'])}/{p['to'].year} · Đi địa bàn & kế hoạch tuần tới · {T['name']}" if mt
                    else f"[MMH CRM] Tổng hợp đi địa bàn {p['label']} · {T['name']}")
            to_n, cc_n = T['to'], ([] if mt else T['cc'])                 # bản họp: chỉ gửi Team leader (đã có trong biên bản họp)
            body = [K.p(md('Dear ' + to_n + ',')),
                    K.p(md(f"Hệ thống CRM gửi bản chuẩn bị họp nhóm **{T['name']}** ({', '.join(T['pics'])}): kết quả đi địa bàn **{dmy(p['from'])} – {dmy(p['to'])}/{p['to'].year}** "
                           f"và **kế hoạch tuần tới {p['plabel']}** đã nhập trên CRM. Bản này đã có sẵn trong MMH CRM ▸ Họp nhóm ▸ Tình hình & kế hoạch đi địa bàn.") if mt else
                           md(f"Hệ thống CRM gửi bản tổng hợp hoạt động đi địa bàn **{p['label']}** của nhóm **{T['name']}** "
                           f"({', '.join(T['pics'])}). Mỗi PIC có nhận định riêng ở các mục dưới; bản đầy đủ xem lại trên MMH CRM ▸ KPI & Mục tiêu ▸ Tổng hợp đi địa bàn.")),
                    K.h(1, 'Tổng quan theo PIC'),
                    K.table(['PIC', 'Lượt gặp', 'Khách', 'Ngày', 'Mở mới', 'Điểm chính'], over, widths=[90, 70, 60, 50, 60, 370])] + blocks + [
                    K.p('Xem trên app: ' + (K.link(APPM, 'MMH CRM ▸ Họp nhóm') if mt else K.link(APP, 'MMH CRM ▸ Tổng hợp đi địa bàn'))),
                    K._row(md('Trân trọng,\nHệ thống CRM MMH (bản tổng hợp tự động · doanh số MMH = SL × giá MANI → NPP, tỷ giá 26.000)'), '14px 0 8px 0')]
            html = K.page(K.doc(body), subj).replace('Calibri', 'Aptos')
            fn = os.path.join(OUT, f"{tk}_{p['kind']}_{d0}.html"); open(fn, 'w').write(html)
            status = ''
            if send:
                if not NM.ready(): log('::error::Thiếu NOTIFY_SMTP_PASS — không gửi được'); return 1
                if live:
                    to = [people.get(to_n)]; cc = [people.get(x) for x in cc_n]
                    s2 = subj
                else:
                    to = [people.get(CFG['previewTo'])]; cc = []; s2 = '[Xem trước] ' + subj
                to = [x for x in to if x]; cc = [x for x in cc if x and x not in to]
                if not to: log('::error::Không có email người nhận', to_n); continue
                NM.send(to, cc, s2, html, name='MMH CRM · ' + ('Chuẩn bị họp nhóm' if mt else 'Tổng hợp đi địa bàn'))
                now = (DT.datetime.now(DT.timezone.utc).replace(tzinfo=None) + DT.timedelta(hours=7)).strftime('%d/%m/%Y %H:%M')
                status = ('Đã gửi email ' if live else 'Xem trước (chỉ gửi ' + CFG['previewTo'] + ') ') + now
                log(f"Đã gửi {'thật' if live else 'xem trước'}: nhóm {tk} · {p['kind']} ({len(to)} To · {len(cc)} CC)")
            if send or os.environ.get('VB_SAVE_DRY'):
                save = []
                for x in rows:
                    a = x['a']
                    j = {'subject': subj, 'to': to_n, 'cc': ', '.join(cc_n), 'dear': to_n, 'lead': a['lead'], 'headline': a.get('headline', ''),
                         'stats': a['stats'], 'sections': a['sections'], 'model': A.MODEL, 'usd': x['usd']}
                    if mt: j.update({'planFrom': str(p['p0']), 'planTo': str(p['p1'])})
                    save.append({'Thời điểm tạo': (DT.datetime.now(DT.timezone.utc).replace(tzinfo=None) + DT.timedelta(hours=7)).strftime('%Y-%m-%d %H:%M'), 'Loại kỳ': p['kind'],
                                 'Từ': d0, 'Đến': d1, 'Nhóm': T['team'], 'PIC': x['pic'], 'Gửi tới': to_n, 'CC': ', '.join(cc_n),
                                 'Tiêu đề': subj, 'Kết luận': plain(a['lead']), 'Doanh số Mở mới FY68 (USD)': x['naFy'],
                                 'Google Doc': '', 'Trạng thái': status or 'Bản nháp (chưa gửi email)', 'Nội dung (JSON)': json.dumps(j, ensure_ascii=False)})
                r = post(crm, {'action': 'vbSave', 'key': skey(crm), 'rows': save})
                log('  Ghi nhật ký:', 'ok' if r.get('ok') else r.get('error'))
    log(f'Chi phí Claude ước tính: {usd_all:.3f} USD')
    open(os.path.join(OUT, 'log.txt'), 'w').write('\n'.join(LOG))
    return 0


if __name__ == '__main__':
    sys.exit(main())
