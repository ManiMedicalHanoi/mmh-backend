#!/usr/bin/env python3
"""SỨC KHOẺ LUỒNG THẦU (13/12/2026, người dùng: "đảm bảo các luồng cào, tải, lọc, xuất data không bị lỗi hay miss thông tin").
Chạy trong workflow "Thầu — kiểm tra sức khoẻ" (tender-health.yml). CHỈ ĐỌC, trừ: lưu trạng thái (tender-info botHealth op=put)
và gửi 1 email cảnh báo (mmh.notify) khi có vấn đề MỚI (mỗi vấn đề tối đa 1 email / 20 giờ).

Kiểm:
  ① workflow GitHub: lần chạy thành công gần nhất · số lần lỗi liên tiếp · email theo lịch đã đi chưa (sáng T2–T7, thứ Sáu, thứ Hai)
  ② tender-info wPing: lượt quét tin thầu 30 phút (lỗi / quá lâu) · bot tải hồ sơ còn chạy không · hàng chờ
  ③ tender-info botCover (độ phủ từ đầu FY): nguồn Báo Đấu Thầu có tin mới không · gói có kết quả thiếu Danh sách hàng hóa / nhà thầu ·
     gói mời thầu thiếu HSMT · gói địa bàn MMH chưa vào hàng tải
  ④ dữ liệu app Tender Result: lượt kqtt-push gần nhất dựng lại từ nguồn được hay phải dùng bản cũ (work/st/status.json)
Biến môi trường: GH_TOKEN · GITHUB_REPOSITORY · WT_BOT_KEY · NOTIFY_SMTP_USER / PASS · HEALTH_MODE (run | dry | test)."""
import datetime as dt, json, os, sys, urllib.request

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'npp'))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'notify'))
import notify_mail as NM   # noqa: E402
import mailkit as K        # noqa: E402

MODE = os.environ.get('HEALTH_MODE', 'run')
REPO = os.environ.get('GITHUB_REPOSITORY', 'ManiMedicalHanoi/mmh-backend')
TOK = os.environ.get('GH_TOKEN', '')
KEY = os.environ.get('WT_BOT_KEY', '')
B = json.load(open('backends.json', encoding='utf-8'))
WT_URL = B['tender-info'].get('url') or 'https://script.google.com/macros/s/%s/exec' % B['tender-info']['deploymentId']
UTC = dt.timezone.utc
NOW = dt.datetime.now(UTC)
VN = NOW + dt.timedelta(hours=7)
CHECKS = []


def add(cid, name, lv, msg, area):
    CHECKS.append({'id': cid, 'name': name, 'lv': lv, 'msg': msg, 'area': area})


def gh(path):
    r = urllib.request.Request('https://api.github.com/repos/%s/%s' % (REPO, path), headers={'Authorization': 'Bearer ' + TOK, 'Accept': 'application/vnd.github+json'})
    with urllib.request.urlopen(r, timeout=60) as f:
        return json.load(f)


def wt(body, timeout=300):
    data = json.dumps(dict(body, key=KEY)).encode()
    last = ''
    for i in range(3):
        try:
            r = urllib.request.Request(WT_URL, data=data, headers={'Content-Type': 'application/json'})
            with urllib.request.urlopen(r, timeout=timeout) as f:
                j = json.loads(f.read().decode('utf-8', 'replace'))
            if j.get('ok'):
                return j
            last = j.get('error') or str(j)[:200]
        except Exception as e:  # noqa: BLE001
            last = str(e)[:200]
    return {'ok': False, 'error': last}


def ts(s):
    return dt.datetime.fromisoformat(s.replace('Z', '+00:00')) if s else None


def hours(t):
    return (NOW - t).total_seconds() / 3600 if t else 1e9


def ago(h):
    h = max(0, h)
    if h >= 1e8:
        return 'chưa từng'
    return ('%d phút' % round(h * 60)) if h < 2 else ('%.0f giờ' % h if h < 48 else '%.0f ngày' % (h / 24))


# ① workflow
WF = [  # file, tên, cảnh báo nếu lâu hơn (giờ), lỗi nếu lâu hơn (giờ), chỉ xét trong giờ VN [từ, đến)
    ('tender-dl.yml', 'Bot tải hồ sơ muasamcong', 2, 4, (6, 23)),
    ('tender-npp.yml', 'Báo cáo mở thầu / kết quả gói NPP', 3, 6, (8, 22)),
    ('tender-doctext.yml', 'Đọc chữ hồ sơ + Claude xác minh', 6, 12, (8, 23)),
    ('market-build.yml', 'Dựng kho Thị trường thầu', 8, 14, (0, 24)),
    ('kqtt-push.yml', 'Dữ liệu app Tender Result', 6, 12, (8, 23)),
    ('tender-names.yml', 'Đối chiếu tên chủ đầu tư ⇄ khách CRM', 30, 54, (0, 24)),
]
runs_cache = {}
for f, name, warn_h, err_h, win in WF:
    try:
        rs = gh('actions/workflows/%s/runs?per_page=30' % f).get('workflow_runs', [])
    except Exception as e:  # noqa: BLE001
        add('wf:' + f, name, 'warn', 'không đọc được lịch sử chạy (%s)' % str(e)[:80], 'Lịch chạy'); continue
    runs_cache[f] = rs
    done = [r for r in rs if r['status'] == 'completed' and r['conclusion'] in ('success', 'failure', 'timed_out')]
    ok = next((r for r in done if r['conclusion'] == 'success'), None)
    fails = 0
    for r in done:
        if r['conclusion'] == 'success':
            break
        fails += 1
    h = hours(ts(ok['updated_at']) if ok else None)
    inwin = win[0] <= VN.hour < win[1]
    if fails >= 3:
        add('wf:' + f, name, 'err', '%d lượt chạy lỗi liên tiếp (lượt thành công cuối: %s trước)' % (fails, ago(h)), 'Lịch chạy')
    elif inwin and h > err_h:
        add('wf:' + f, name, 'err', 'chưa chạy thành công %s' % ago(h), 'Lịch chạy')
    elif inwin and h > warn_h:
        add('wf:' + f, name, 'warn', 'chưa chạy thành công %s' % ago(h), 'Lịch chạy')
    elif fails:
        add('wf:' + f, name, 'warn', '%d lượt lỗi gần nhất (lượt thành công cuối %s trước)' % (fails, ago(h)), 'Lịch chạy')
    else:
        add('wf:' + f, name, 'ok', 'chạy thành công %s trước' % ago(h), 'Lịch chạy')

# email theo lịch: đã đi trong ngày chưa (theo giờ VN)
def sent_today(f):
    try:
        rs = runs_cache.get(f) or gh('actions/workflows/%s/runs?per_page=20' % f).get('workflow_runs', [])
    except Exception:  # noqa: BLE001
        return None
    d0 = VN.date()
    return any(r['conclusion'] == 'success' and (ts(r['created_at']) + dt.timedelta(hours=7)).date() == d0 for r in rs)


wd = VN.weekday()  # thứ Hai = 0
for f, name, days, after in [('tender-digest.yml', 'Email sáng "Cập nhật thầu"', range(0, 6), 11),
                              ('tender-weekly.yml', 'Email tổng hợp tuần (thứ Sáu)', [4], 21),
                              ('tender-npp-weekly.yml', 'Email tổng hợp NPP (thứ Hai)', [0], 12)]:
    if wd in days and VN.hour >= after:
        s = sent_today(f)
        if s is False:
            add('mail:' + f, name, 'err', 'hôm nay chưa có lượt gửi thành công', 'Email')
        elif s:
            add('mail:' + f, name, 'ok', 'đã chạy hôm nay', 'Email')

# ② lượt quét tin thầu + bot
p = wt({'action': 'wPing'}, 180)
if not p.get('ok'):
    add('wt:ping', 'Máy chủ Theo dõi gói thầu', 'err', 'không trả lời: %s' % p.get('error', ''), 'Máy chủ')
else:
    ls = p.get('lastScan', '')
    def vn(s):
        try:
            return dt.datetime.strptime(s[:19], '%Y-%m-%d %H:%M:%S').replace(tzinfo=dt.timezone(dt.timedelta(hours=7)))
        except Exception:  # noqa: BLE001
            return None
    lok = vn(p.get('scanOk', '')) if p.get('scanOk') else (None if ('lỗi' in ls or 'bận' in ls) else vn(ls))
    if 'lỗi' in ls:
        add('wt:scan', 'Quét tin thầu 30 phút / lần', 'err', 'lượt cuối lỗi: ' + ls[22:160], 'Máy chủ')
    elif hours(lok) > 1.6:
        add('wt:scan', 'Quét tin thầu 30 phút / lần', 'err', 'không có lượt quét thành công %s' % ago(hours(lok)) + (' (' + ls[22:80] + ')' if 'bận' in ls else ''), 'Máy chủ')
    else:
        add('wt:scan', 'Quét tin thầu 30 phút / lần', 'ok', ls[:60], 'Máy chủ')
    # lượt 30 phút bắt đầu mà không ghi xong (Google dừng ở 6 phút) ⇒ báo bước đang chạy dở
    tl = p.get('tickLast') or {}
    if p.get('tick') and tl.get('at') != p.get('tick') and hours(vn(p.get('tick'))) > 0.2:
        add('wt:tick', 'Lượt 30 phút của máy chủ chạy hết', 'warn', 'lượt %s không chạy xong (bị dừng giữa chừng) · lượt xong trước: %s' % (p.get('tick')[11:16], ', '.join('%s %s' % (a, b) for a, b in (tl.get('st') or [])[:10])) + (' · đang ở bước: ' + p.get('tickNow') if p.get('tickNow') else ''), 'Máy chủ')
    elif tl.get('at'):
        add('wt:tick', 'Lượt 30 phút của máy chủ chạy hết', 'ok', 'lượt %s · %s giây' % (tl.get('at', '')[11:16], tl.get('sec', '?')), 'Máy chủ')
    # 20/12/2026: 4 bước dựng danh sách cho app chạy ở lượt riêng (wtTickB) — cũ quá 2 giờ hoặc có bước bị bỏ ⇒ báo
    tb = p.get('tickB') or {}
    if tb.get('at'):
        bad = ['%s %s' % (a, b) for a, b in (tb.get('st') or []) if str(b).startswith(('bỏ', 'lỗi'))]
        late = hours(vn(tb.get('at'))) > 2
        add('wt:tickb', 'Danh sách gói cho app dựng lại', 'warn' if (late or bad) else 'ok',
            ('lượt cuối %s trước' % ago(hours(vn(tb.get('at')))) if late else 'lượt %s · %s giây' % (tb.get('at', '')[11:16], tb.get('sec', '?'))) + (' · ' + ', '.join(bad) if bad else ''), 'Máy chủ')
    wait, work, agw = int(p.get('wait') or 0), int(p.get('work') or 0), int(p.get('agWait') or 0)
    try:
        bt = dt.datetime.strptime(p.get('botSeen', '')[:19], '%Y-%m-%d %H:%M:%S').replace(tzinfo=dt.timezone(dt.timedelta(hours=7)))
    except Exception:  # noqa: BLE001
        bt = None
    if wait and hours(bt) > 1:
        add('wt:bot', 'Bot tải hồ sơ đang làm việc', 'err', 'còn %d gói chờ nhưng bot im lặng %s' % (wait, ago(hours(bt))), 'Tải hồ sơ')
    else:
        add('wt:bot', 'Bot tải hồ sơ đang làm việc', 'ok', 'bot hỏi việc %s trước' % ago(hours(bt)), 'Tải hồ sơ')
    add('wt:queue', 'Hàng chờ tải (bot GitHub)', 'warn' if wait > 2500 else 'ok', '%d gói chờ · %d đang tải' % (wait, work), 'Tải hồ sơ')
    # 13/12/2026: gói có kết quả thiếu danh sách nhà thầu ⇒ tải lại DẦN (bot rảnh mới đặt thêm, ≤ 300 gói / giờ, gói mới trước)
    if MODE == 'run' and KEY and wait < 400:
        try:
            r = wt({'action': 'botHealth', 'op': 'ntfix', 'run': '1', 'max': '300'}, 280)
            print('tải lại danh sách nhà thầu:', {k: r.get(k) for k in ('found', 'tried', 'set', 'more', 'code')})
        except Exception as e:  # noqa: BLE001
            print('ntfix lỗi:', e)
    # file đã lưu Drive mà chưa ghi vào danh sách file của gói (lỗi trước 13/12/2026) ⇒ ghi bù mỗi giờ;
    # gói mời thầu thiếu file Thông báo mời thầu (có danh mục hàng hóa) ⇒ tải lại 120 gói / giờ dù hàng chờ dài
    if MODE == 'run' and KEY:
        try:
            r = wt({'action': 'botHealth', 'op': 'tbfix', 'run': '1', 'max': '120'}, 280)
            print('tải lại TBMT:', {k: r.get(k) for k in ('found', 'tried', 'set', 'more', 'code')})
        except Exception as e:  # noqa: BLE001
            print('tbfix lỗi:', e)
        try:
            r = wt({'action': 'botHealth', 'op': 'filefix', 'run': '1', 'max': '200'}, 280)
            print('ghi bù danh sách file:', {k: r.get(k) for k in ('found', 'fixed', 'added', 'noFolder', 'more')})
        except Exception as e:  # noqa: BLE001
            print('filefix lỗi:', e)
    add('wt:agent', 'File chờ máy có VNeGP Agent', 'warn' if agw > 1500 else 'ok', '%d file (HSMT, QĐ… chỉ tải được trên máy có Agent)' % agw, 'Tải hồ sơ')

# ③ độ phủ (đệm 30 phút của máy chủ, không ép đọc lại)
fy0 = dt.date(VN.year if VN.month >= 9 else VN.year - 1, 9, 1).isoformat()
c = wt({'action': 'botCover', 'from': fy0}, 600)
if not c.get('ok'):
    add('cov', 'Độ phủ dữ liệu thầu', 'warn', 'không đọc được (%s)' % c.get('error', ''), 'Độ phủ')
else:
    names = {'khmt': 'Kế hoạch LCNT', 'tbmt': 'Mời thầu', 'kqdt': 'Kết quả LCNT'}
    for k, s in (c.get('src') or {}).items():
        mx = s.get('max', '')
        try:
            lag = (VN.date() - dt.date.fromisoformat(mx)).days
        except Exception:  # noqa: BLE001
            lag = 99
        biz = sum(1 for i in range(1, lag + 1) if (VN.date() - dt.timedelta(days=i)).weekday() < 5)   # ngày làm việc không có tin
        lv = 'err' if biz >= 2 else 'ok'
        add('src:' + k, 'Nguồn Báo Đấu Thầu · ' + names.get(k, k), lv, 'tin mới nhất ngày %s' % mx + (' — %d ngày làm việc không có tin mới' % biz if biz >= 2 else ''), 'Nguồn tin')
    D = c.get('docs') or {}
    def doc(sec, k, label, thr):
        x = (D.get(sec) or {}).get(k)
        if not x or not x.get('pk'):
            return
        miss = x.get('none', 0) / x['pk']
        lv = 'warn' if miss > thr else 'ok'
        add('doc:%s:%s' % (sec, k), label, lv, '%d / %d gói chưa có (%d%%)' % (x.get('none', 0), x['pk'], round(miss * 100)) + (' · %d chờ máy Agent' % x['agent'] if x.get('agent') else ''), 'Độ phủ')
    doc('kqdt', 'hh', 'Gói có kết quả · Danh sách hàng hóa', 0.12)
    doc('kqdt', 'nt', 'Gói có kết quả · Danh sách nhà thầu', 0.12)
    doc('tbmt', 'hsmt', 'Gói mời thầu · HSMT (yêu cầu kỹ thuật)', 0.35)
    doc('tbmt', 'mo', 'Gói đã mở thầu · Biên bản / nhà thầu', 0.12)
    mn = int(c.get('missN') or 0)
    add('cov:miss', 'Gói địa bàn MMH / vật tư chưa vào hàng tải', 'warn' if mn > 40 else 'ok', '%d gói (> 2 ngày)' % mn, 'Độ phủ')
    h = c.get('hsmt') or {}
    if h.get('files'):
        add('cov:read', 'HSMT đã đọc chữ', 'warn' if h.get('wait', 0) > 60 else 'ok', '%d / %d file · %d chờ · %d lỗi' % (h.get('read', 0), h['files'], h.get('wait', 0), h.get('err', 0)), 'Lọc · đọc hồ sơ')

# ④ dữ liệu app Tender Result
try:
    st = json.load(open('work/st/status.json', encoding='utf-8'))
    lv = {'fresh': 'ok', 'old': 'warn', 'fallback': 'err'}.get(st.get('st'), 'warn')
    add('kq:data', 'App Tender Result dựng lại từ nguồn', lv, {'fresh': 'lượt cuối dựng lại từ nguồn mới nhất', 'old': 'đang dùng bản dựng sẵn (chế độ old)'}.get(st.get('st'), 'dùng bản cũ: ' + st.get('msg', '')), 'Xuất dữ liệu')
except Exception:  # noqa: BLE001
    pass
# 21/12/2026: độ phủ hiển thị (tools/kqtt/build3.mjs ghi cover.json) — gói đã đọc hồ sơ có sản phẩm MMH phải lên app, gói đã đóng thầu phải có nhà thầu
try:
    cv = json.load(open('work/st/cover.json', encoding='utf-8'))
    d = cv.get('dongHSMTdaXacNhan') or {}; m = cv.get('moiThau') or {}
    if d.get('server'):
        add('kq:cover', 'Gói có sản phẩm MMH hiện trên app Tender Result', 'warn' if d['server'] >= 20 and d.get('notInApp', 0) / d['server'] > 0.15 else 'ok',
            '%d trên app · %d quá 4 tháng · %d chưa lên app / %d gói đã xác nhận' % (d.get('inApp', 0), d.get('old', 0), d.get('notInApp', 0), d['server']), 'Xuất dữ liệu')
    if m.get('daDongThau'):
        add('kq:bids', 'Gói đã đóng thầu có nhà thầu tham dự trên app', 'warn' if m['daDongThau'] >= 20 and m.get('daDongCoNhaThau', 0) / m['daDongThau'] < 0.5 else 'ok',
            '%d / %d gói' % (m.get('daDongCoNhaThau', 0), m['daDongThau']), 'Xuất dữ liệu')
    h = cv.get('giaKeHoach') or {}   # 30/12/2026: gói đang mời thầu có hàng MMH phải có giá kế hoạch (tools/kqtt/hang.mjs)
    if h.get('goiMoiThau'):
        ex = ', '.join(x for x in (h.get('thieuGia') or [])[:6] if x)
        add('kq:gia', 'Gói đang mời thầu có hàng MMH đã có giá kế hoạch', 'warn' if h['goiMoiThau'] >= 10 and h.get('goiMoiThauCoGia', 0) / h['goiMoiThau'] < 0.6 else 'ok',
            '%d / %d gói%s' % (h.get('goiMoiThauCoGia', 0), h['goiMoiThau'], ' · thiếu: ' + ex if ex else ''), 'Đọc hồ sơ')
except Exception:  # noqa: BLE001
    pass

# ── trạng thái trước + cảnh báo
prev = (wt({'action': 'botHealth', 'op': 'get'}, 120).get('health') or {}) if KEY else {}
sent = dict(prev.get('sent') or {})
bad = [x for x in CHECKS if x['lv'] != 'ok']
new = []
for x in bad:
    last = sent.get(x['id'])
    if not last or hours(ts(last)) > 20:
        new.append(x); sent[x['id']] = NOW.isoformat()
for k in list(sent):
    if k not in {x['id'] for x in bad}:
        sent.pop(k)   # đã ổn ⇒ lần hỏng sau báo lại
state = {'at': VN.strftime('%Y-%m-%d %H:%M'), 'err': sum(1 for x in CHECKS if x['lv'] == 'err'), 'warn': sum(1 for x in CHECKS if x['lv'] == 'warn'),
         'ok': sum(1 for x in CHECKS if x['lv'] == 'ok'), 'checks': CHECKS, 'sent': sent}
print(json.dumps(state, ensure_ascii=False, indent=1))
os.makedirs('work', exist_ok=True)
json.dump(state, open('work/health.json', 'w', encoding='utf-8'), ensure_ascii=False)

if MODE != 'dry' and KEY:
    r = wt({'action': 'botHealth', 'op': 'put', 'state': state}, 120)
    print('lưu trạng thái:', r)

if (new and MODE == 'run') or MODE == 'test':
    rows = new if MODE == 'run' else (bad or CHECKS[:5])
    to = (wt({'action': 'botHealth', 'op': 'to'}, 120).get('to') or []) if KEY else []
    to = [e.replace('@manimedicalhanoi.com', '@mani.inc') for e in to]
    if not to or not NM.ready():
        print('không gửi email (thiếu người nhận hoặc SMTP)'); sys.exit(0)
    LV = {'err': K.color('Lỗi', 'bad'), 'warn': K.color('Cần xem', 'warn'), 'ok': K.color('Ổn', 'ok')}
    body = [K.p('Dear Giang,'),
            K.p('Hệ thống Theo dõi thầu phát hiện %s ở các luồng tải, lọc, xuất dữ liệu thầu (kiểm lúc %s).' % (K.b('%d vấn đề mới' % len(rows)), VN.strftime('%H:%M %d/%m/%Y'))),
            K.h(1, 'VẤN ĐỀ MỚI'),
            K.table(['Luồng', 'Mức', 'Tình trạng'], [[x['name'], LV[x['lv']], K.esc(x['msg'])] for x in rows], widths=[220, 70, 410]),
            K.h(2, 'TOÀN BỘ'),
            K.stats([('Lỗi', str(state['err']), ''), ('Cần xem', str(state['warn']), ''), ('Ổn', str(state['ok']), '')]),
            K.sign()]
    subj = '[Thầu] Cảnh báo hệ thống: %d vấn đề mới — %s' % (len(rows), VN.strftime('%d/%m %H:%M'))
    if MODE == 'test':
        subj = '[Thử] ' + subj
    NM.send(to, [], subj, K.page(K.doc(body)), name='Hệ thống Theo dõi thầu MMH')
    print('đã gửi cảnh báo tới', to)
