#!/usr/bin/env python3
"""GIÁM SÁT HỆ THỐNG MMH (13/12/2026, người dùng: "theo dõi 24/7 mọi automation — cái nào đang lỗi, cái nào chạy tốt;
gom các nhóm lỗi: GitHub Actions, email gửi sót / hết hạn mức, Claude API, ElevenLabs, cào dữ liệu… và báo ngay").

Chạy trong workflow "Giám sát hệ thống" (.github/workflows/monitor.yml, 20 phút / lần; Training Hub hwWarm ▸ monTick_ gọi bù khi lịch GitHub trễ).
Mỗi lượt:
  ① GitHub Actions mọi kho trong config.json: lượt chạy gần nhất của từng workflow (chỉ lượt trên nhánh chính / lịch / chạy tay — bỏ lượt PR),
     lỗi ⇒ đọc log bước hỏng ⇒ xếp NHÓM LỖI (CATS) + câu lỗi chính; lâu không chạy so với lịch cron; workflow bị GitHub tắt;
     workflow "deep": đọc log cả lượt thành công để tìm lỗi ẩn (hết credit ElevenLabs, Claude API lỗi, SMTP từ chối, hạn mức Google…).
  ② Training Hub monSnap: trigger 5 phút (hwWarm) còn chạy không + lỗi trong lượt, hàng chờ email mmh.notify (thư chờ lâu, thư lỗi,
     thư phải gửi dự phòng bằng mmh.product), hạn mức email còn lại trong ngày của mmh.product.
  ③ Máy chủ Apps Script (backends.json, 60 phút / lần): web app còn trả lời không, có trang lỗi / hết hạn mức không.
  ④ Luồng thầu: kết quả "Thầu — kiểm tra sức khoẻ" (tender-info botHealth) — chỉ hiện, không gửi email lại (workflow đó tự báo).
  ⑤ Hạn mức: Claude của tender-info (botText status), credit ElevenLabs (nếu có ELEVENLABS_API_KEY).
⇒ lưu trạng thái vào Training Hub (monPut, app "Giám sát hệ thống" đọc) + email cảnh báo (mmh.notify) khi có lỗi MỚI + chuông / đẩy
   (RH_Notify) + email tổng hợp mỗi sáng. Biến môi trường: GH_TOKEN · WT_BOT_KEY · ELEVENLABS_API_KEY · NOTIFY_SMTP_USER / PASS ·
   MON_MODE (run | dry | test | daily)."""
import base64, datetime as dt, gzip, io, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'npp'))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'notify'))
import notify_mail as NM   # noqa: E402
import mailkit as K        # noqa: E402

CFG = json.load(open(os.path.join(HERE, 'config.json'), encoding='utf-8'))
B = json.load(open(os.path.join(ROOT, 'backends.json'), encoding='utf-8'))
MODE = os.environ.get('MON_MODE', 'run')
TOK = os.environ.get('GH_TOKEN', '')
UTC = dt.timezone.utc
NOW = dt.datetime.now(UTC)
VN = NOW + dt.timedelta(hours=7)
TH_URL = B['training']['url']
TH_KEY = B['training']['scriptId'][-8:]
WT_URL = B['tender-info'].get('url')
APP_URL = 'https://manimedicalhanoi.github.io/MMH-Survey/so-viec/#gs'
T0 = time.time()

# ── nhóm lỗi: thứ tự = ưu tiên khi xếp (khớp đầu tiên thắng) ──
CATS = [
    ('claude',  'Claude API',             r'specified API usage limits|giới hạn chi tiêu|Illegal header value'),   # hết tiền / chạm trần chi tiêu / khoá dán thừa ký tự
    ('quota',   'Hạn mức / quota',        r'\b429\b|quota|too many times|rate.?limit|RESOURCE_EXHAUSTED|hạn mức|sending limit|limit exceeded'),
    ('claude',  'Claude API',             r'anthropic|claude.{0,40}(error|lỗi|fail)|credit balance|overloaded_error|x-api-key|authentication_error'),
    ('eleven',  'ElevenLabs (giọng đọc)', r'elevenlabs|xi-api-key|quota_exceeded|character_limit'),
    ('gemini',  'Gemini',                 r'gemini|generativelanguage'),
    ('mail',    'Gửi email',              r'smtp|gmail|MailApp|5\.4\.5|mmh\.notify|email'),
    ('crawl',   'Cào web / trang nguồn',  r'muasamcong|facebook|playwright|page\.goto|selector|net::ERR|baodauthau|epricefe|crawl|cào'),
    ('timeout', 'Hết giờ chạy',           r'timed? ?out|timeout|maximum execution time|exceeded the maximum|has exceeded'),
    ('net',     'Mạng / kết nối',         r'ECONNRESET|ETIMEDOUT|fetch failed|Connection reset|connection broken|socket hang up|EAI_AGAIN|getaddrinfo|Connection refused|RemoteDisconnected|\b50[234]\b'),
    ('auth',    'Khoá / quyền truy cập',  r'\b401\b|\b403\b|unauthori|forbidden|permission|password|secret|token|Sai khoá|access denied'),
    ('gas',     'Máy chủ Apps Script',    r'script\.google|apps script|googleusercontent|BUSY|máy chủ (đang )?bận|Không gọi được|Lỗi máy chủ|chạy thử|Exception:'),
    ('code',    'Lỗi code',               r'TypeError|ReferenceError|SyntaxError|Cannot find module|Traceback|KeyError|IndexError|AttributeError|NameError|is not defined|is not a function'),
    ('data',    'Dữ liệu / định dạng',    r'JSON|parse|Unexpected token|không hợp lệ|invalid|thiếu dữ liệu'),
]
CAT_EXTRA = {'stale': 'Lâu không chạy', 'off': 'Bị GitHub tắt', 'other': 'Lỗi khác', 'down': 'Máy chủ không trả lời', 'ok': 'Hoạt động tốt'}
CAT_NAME = dict([(c, n) for c, n, _ in CATS], **CAT_EXTRA)
HINT = {
    'quota': 'Đợi hạn mức đặt lại (thường sau 0:00 giờ Mỹ / 1 phút) hoặc giảm số lần gọi; lặp lại nhiều ngày ⇒ cần tăng hạn mức / đổi tài khoản.',
    'claude': 'Kiểm số dư / hạn mức Claude API (console.anthropic.com) và khoá ANTHROPIC_API_KEY.',
    'eleven': 'Kiểm credit ElevenLabs; hết credit thì podcast tự về giọng miễn phí.',
    'gemini': 'Gói miễn phí Gemini hết hạn mức trong ngày — tự hồi phục hôm sau.',
    'mail': 'Kiểm hộp thư mmh.notify (mật khẩu ứng dụng NOTIFY_SMTP_PASS) và hạn mức gửi trong ngày.',
    'crawl': 'Trang nguồn đổi giao diện / chặn tạm thời; lỗi lặp nhiều lượt ⇒ cần sửa bộ cào.',
    'timeout': 'Lượt chạy quá giờ — thường do máy chủ chậm; lặp lại ⇒ chia nhỏ việc.',
    'net': 'Lỗi mạng tạm thời — thường tự khỏi ở lượt sau.',
    'auth': 'Khoá / mật khẩu / quyền hết hạn hoặc sai — cần cấp lại.',
    'gas': 'Máy chủ Apps Script bận / lỗi — xem lượt kế; lặp lại ⇒ cần sửa backend.',
    'code': 'Lỗi trong code — cần sửa (nhờ Claude: "sửa lỗi <tên workflow>").',
    'data': 'Dữ liệu đầu vào lạ / thiếu — xem file nguồn.',
    'stale': 'Lịch GitHub bỏ lượt hoặc workflow treo — kiểm lượt gần nhất.',
    'off': 'GitHub tự tắt lịch (kho lâu không có commit) — bật lại ở tab Actions.',
    'down': 'Web app không trả lời / trả trang lỗi — kiểm deploy gần nhất.',
}
WARN_PAT = [   # lỗi ẩn trong lượt THÀNH CÔNG
    ('claude', r'specified API usage limits|giới hạn chi tiêu|Illegal header value|credit balance is too low|rate_limit_error|overloaded_error|authentication_error|invalid x-api-key|Your credit balance'),
    ('eleven', r'(?i)elevenlabs[^\n]{0,80}(quota|credit|limit|40[12]|429|lỗi|hết|fail)|quota_exceeded|hết credit ElevenLabs'),
    ('mail', r'SMTPAuthenticationError|Daily user sending limit|5\.4\.5|SMTPDataError|SMTPRecipientsRefused|SMTPServerDisconnected'),
    ('quota', r'Service invoked too many times|Quota exceeded for quota|RESOURCE_EXHAUSTED'),
    ('gemini', r'(?i)gemini[^\n]{0,60}(429|quota|RESOURCE_EXHAUSTED)'),
]
ERRLINE = re.compile(r'(?i)(##\[error\]|error|lỗi|exception|traceback|fail|❌|quota|\b429\b|denied|refused|timed out|không gọi được|forbidden)')
NOISE = re.compile(r'(?i)\[command\]|git config|error-free|--fail|errors?=0|0 lỗi|no errors|warning: |fail-fast|continue-on-error|on_error|errorlevel|\bset -e')


def log(*a):
    print(*a, flush=True)


def cat_of(text):
    for c, _, pat in CATS:
        if re.search(pat, text, re.I):
            return c
    return 'other'


def scrub(s, n=240):
    s = re.sub(r'^\d{4}-\d\d-\d\dT[\d:.]+Z\s*', '', s.strip())
    s = re.sub(r'(?i)(key|token|pass(word)?|tk|secret)=[^&\s]+', r'\1=…', s)
    s = re.sub(r'[\w.+-]+@[\w-]+\.[\w.]+', '…@…', s)
    s = re.sub(r'AKfyc[\w-]{20,}', 'AKfyc…', s)
    return s[:n]


# ── HTTP ──
class NoRedir(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def gh(path, raw=False, tries=2):
    url = path if path.startswith('http') else 'https://api.github.com/' + path
    last = None
    for i in range(tries):
        req = urllib.request.Request(url, headers={'Authorization': 'Bearer ' + TOK, 'Accept': 'application/vnd.github+json', 'User-Agent': 'mmh-monitor'})
        try:
            with urllib.request.urlopen(req, timeout=60) as f:
                b = f.read()
            return b if raw else json.loads(b)
        except urllib.error.HTTPError as e:
            if e.code in (403, 404, 410, 451):
                raise
            last = e
        except Exception as e:  # noqa: BLE001
            last = e
        time.sleep(3)
    raise last


def gh_log(repo, job_id, limit=3_000_000):
    """log 1 job: API trả 302 ⇒ tải link ký sẵn KHÔNG kèm khoá"""
    op = urllib.request.build_opener(NoRedir)
    req = urllib.request.Request('https://api.github.com/repos/%s/actions/jobs/%s/logs' % (repo, job_id), headers={'Authorization': 'Bearer ' + TOK, 'Accept': 'application/vnd.github+json', 'User-Agent': 'mmh-monitor'})
    try:
        with op.open(req, timeout=120) as f:   # có proxy tự đi theo chuyển hướng ⇒ trả thẳng nội dung
            b = f.read(limit)
    except urllib.error.HTTPError as e:
        if e.code not in (301, 302, 303, 307):
            return None
        loc = e.headers.get('Location')
        with urllib.request.urlopen(loc, timeout=120) as f:
            b = f.read(limit)
    if b[:2] == b'PK':
        z = zipfile.ZipFile(io.BytesIO(b))
        b = b'\n'.join(z.read(n) for n in z.namelist())
    return b.decode('utf-8', 'replace')


def gas(url, q, post=None, timeout=180, tries=2):
    last = ''
    for i in range(tries):
        try:
            if post is not None:
                data = urllib.parse.urlencode({'action': q, 'payload': json.dumps(post)}).encode()
                req = urllib.request.Request(url, data=data)
            else:
                req = urllib.request.Request(url + ('&' if '?' in url else '?') + urllib.parse.urlencode(q))
            with urllib.request.urlopen(req, timeout=timeout) as f:
                t = f.read().decode('utf-8', 'replace')
            j = json.loads(t)
            if j.get('ok') or j.get('code') not in ('BUSY',):
                return j
            last = j.get('error') or 'BUSY'
        except Exception as e:  # noqa: BLE001
            last = str(e)[:200]
        time.sleep(8 * (i + 1))
    return {'ok': False, 'error': last}


def wt(body, timeout=180):
    """tender-info nhận JSON trong thân POST (như tools/health/check.py)"""
    last = ''
    for i in range(2):
        try:
            req = urllib.request.Request(WT_URL, data=json.dumps(body).encode(), headers={'Content-Type': 'application/json'})
            with urllib.request.urlopen(req, timeout=timeout) as f:
                return json.loads(f.read().decode('utf-8', 'replace'))
        except Exception as e:  # noqa: BLE001
            last = str(e)[:200]
        time.sleep(8)
    return {'ok': False, 'error': last}


def ts(s):
    if not s:
        return None
    try:
        return dt.datetime.fromisoformat(str(s).replace('Z', '+00:00'))
    except Exception:  # noqa: BLE001
        return None


def hours(t):
    return (NOW - t).total_seconds() / 3600 if t else 1e9


def ago(h):
    if h >= 1e8:
        return 'chưa từng'
    return ('%d phút' % max(1, round(h * 60))) if h < 2 else ('%.0f giờ' % h if h < 48 else '%.0f ngày' % (h / 24))


# ── lịch cron ⇒ khoảng cách lớn nhất giữa 2 lượt (giờ) ──
def cron_field(f, lo, hi):
    out = set()
    for part in f.split(','):
        step = 1
        if '/' in part:
            part, st = part.split('/'); step = int(st)
        if part == '*':
            a, b = lo, hi
        elif '-' in part:
            a, b = map(int, part.split('-'))
        else:
            a = b = int(part)
            if step > 1:
                b = hi
        out.update(range(a, b + 1, step))
    return sorted(out)


def cron_gap(crons):
    pts = []
    for c in crons:
        try:
            m, h, dom, mon, dow = c.split()[:5]
            mins, hrs = cron_field(m, 0, 59), cron_field(h, 0, 23)
            days = list(range(7)) if dow == '*' else [d % 7 for d in cron_field(dow.replace('7', '0'), 0, 6)]
        except Exception:  # noqa: BLE001
            continue
        for d in days:
            for hh in hrs:
                for mm in mins:
                    pts.append(d * 1440 + hh * 60 + mm)
    if not pts:
        return None
    pts = sorted(set(pts))
    gaps = [b - a for a, b in zip(pts, pts[1:])] + [pts[0] + 7 * 1440 - pts[-1]]
    return max(gaps) / 60


def wf_crons(repo, path):
    loc = os.path.join(ROOT, path) if repo.endswith('/mmh-backend') else None
    try:
        if loc and os.path.exists(loc):
            t = open(loc, encoding='utf-8').read()
        else:
            j = gh('repos/%s/contents/%s' % (repo, path))
            t = base64.b64decode(j.get('content', '')).decode('utf-8', 'replace')
    except Exception:  # noqa: BLE001
        return []
    return re.findall(r"cron:\s*['\"]([^'\"]+)['\"]", t)


# ── trạng thái lượt trước ──
def load_prev():
    j = gas(TH_URL, {'action': 'monState', 'key': TH_KEY}, timeout=120)
    if not j.get('ok'):
        log('Không đọc được trạng thái lượt trước:', j.get('error'))
        return {}, {'mute': {}, 'note': {}}, [], False
    st = {}
    if j.get('gz'):
        try:
            st = json.loads(gzip.decompress(base64.b64decode(j['gz'])).decode('utf-8'))
        except Exception as e:  # noqa: BLE001
            log('trạng thái cũ hỏng:', e)
    return st, j.get('user') or {}, j.get('to') or [], True


PREV, USER, MAIL_TO, TH_OK = load_prev()
CLS = dict(PREV.get('cls') or {})        # run id ⇒ {cat, msg}
DEEP = dict(PREV.get('deep') or {})      # repo:wf ⇒ run id đã đọc
ITEMS = {}


def item(iid, **k):
    k.setdefault('lv', 'ok')
    k['id'] = iid
    p = (PREV.get('items') or {}).get(iid) or {}
    if k['lv'] != 'ok':
        k['since'] = p.get('since') if p.get('lv') not in (None, 'ok') and p.get('since') else VN.strftime('%Y-%m-%d %H:%M')
    ITEMS[iid] = k
    return k


# ══ ① GitHub Actions ══
ADHOC, DEEPSET = set(CFG['adhoc']), set(CFG['deep'])
gh_runs = {'ok': 0, 'fail': 0, 'cancel': 0}
for repo in CFG['repos']:
    rshort = repo.split('/')[-1]
    try:
        info = gh('repos/' + repo)
        wfs = gh('repos/%s/actions/workflows?per_page=100' % repo).get('workflows', [])
    except Exception as e:  # noqa: BLE001
        log('bỏ qua kho', repo, str(e)[:80])
        continue
    default = info.get('default_branch', 'main')
    for w in wfs:
        path = w.get('path', '')
        fname = path.split('/')[-1] if path.endswith(('.yml', '.yaml')) else (w.get('name') or path)
        if path.startswith('dynamic/'):
            fname = path.split('/')[-1]
        iid = 'gh:%s/%s' % (rshort, fname)
        name = CFG['names'].get(fname) or w.get('name') or fname
        adhoc = fname in ADHOC
        base = dict(kind='wf', src='GitHub · ' + rshort, name=name, repo=rshort, wf=fname, url=w.get('html_url', ''), adhoc=adhoc)
        if w.get('state') not in ('active',):
            if w.get('state') == 'disabled_inactivity':
                item(iid, lv='err', cat='off', msg='GitHub đã tắt lịch chạy (kho lâu không có commit)', **base)
            continue
        try:
            runs = gh('repos/%s/actions/workflows/%s/runs?per_page=30' % (repo, w['id'])).get('workflow_runs', [])
        except Exception as e:  # noqa: BLE001
            item(iid, lv='warn', cat='auth', msg='không đọc được lịch sử chạy (%s)' % str(e)[:80], **base)
            continue
        runs = [r for r in runs if r.get('event') != 'pull_request' and (r.get('head_branch') == default or r.get('event') in ('schedule', 'workflow_dispatch', 'repository_dispatch', 'dynamic'))]
        if not runs:
            continue
        done = [r for r in runs if r['status'] == 'completed']
        c24 = {'ok': 0, 'fail': 0, 'cancel': 0}
        for r in done:
            if hours(ts(r['created_at'])) <= 24:
                k = 'ok' if r['conclusion'] == 'success' else ('cancel' if r['conclusion'] in ('cancelled', 'skipped') else 'fail')
                c24[k] += 1; gh_runs[k] += 1
        real = [r for r in done if r['conclusion'] in ('success', 'failure', 'timed_out', 'startup_failure')]
        last_ok = next((r for r in real if r['conclusion'] == 'success'), None)
        fails = []
        for r in real:
            if r['conclusion'] == 'success':
                break
            fails.append(r)
        last_any = runs[0]
        base.update(last=(ts(last_any['created_at']) + dt.timedelta(hours=7)).strftime('%Y-%m-%d %H:%M'),
                    lastOk=(ts(last_ok['updated_at']) + dt.timedelta(hours=7)).strftime('%Y-%m-%d %H:%M') if last_ok else '',
                    n24=c24, running=last_any['status'] != 'completed')
        # khoảng cách lịch
        crons = wf_crons(repo, path) if not path.startswith('dynamic/') else []
        gap = CFG['gap'].get(fname) or cron_gap(crons)
        if gap:
            base['gap'] = round(gap, 2)
        if fails:
            r = fails[0]
            rid = str(r['id'])
            if rid not in CLS and time.time() - T0 < 480:
                cat, msg = 'other', ''
                try:
                    jobs = gh('repos/%s/actions/runs/%s/jobs?per_page=50' % (repo, rid)).get('jobs', [])
                    bad = [j for j in jobs if j.get('conclusion') in ('failure', 'timed_out')] or jobs[:1]
                    steps = [s['name'] for j in bad for s in (j.get('steps') or []) if s.get('conclusion') in ('failure', 'timed_out')]
                    txt = ''
                    if bad:
                        lg = gh_log(repo, bad[0]['id'])
                        if lg:
                            L = [x for x in lg.splitlines() if ERRLINE.search(x) and not NOISE.search(x)]
                            L2 = [x for x in L if 'Process completed with exit code' not in x] or L
                            txt = '\n'.join(L2[-8:])
                            S = [x for x in L2 if re.search(r'❌|\w*Error\b|Exception|Traceback|\b429\b|refused|denied|Không gọi được', x)] or L2
                            msg = scrub(S[-1]) if S else ''
                            if len(L2) >= 2 and len(msg) < 50:
                                msg = scrub(L2[-2] + ' · ' + L2[-1])
                        if bad[0].get('conclusion') == 'timed_out':
                            txt += ' timed out'
                    cat = cat_of(txt + ' ' + ' '.join(steps)) if (txt or steps) else 'other'
                    if steps:
                        msg = ('Bước "%s": ' % steps[0]) + (msg or 'lỗi')
                except Exception as e:  # noqa: BLE001
                    msg = 'không đọc được log (%s)' % str(e)[:60]
                if r['conclusion'] == 'timed_out':
                    cat = 'timeout'
                CLS[rid] = {'cat': cat, 'msg': msg[:300], 'at': VN.strftime('%Y-%m-%d %H:%M')}
            c = CLS.get(rid) or {'cat': 'other', 'msg': ''}
            lv = 'warn' if adhoc else 'err'
            pre = '%d lượt lỗi liên tiếp' % len(fails) if len(fails) > 1 else 'Lượt gần nhất lỗi'
            item(iid, lv=lv, cat=c['cat'], msg='%s · %s' % (pre, c['msg'] or CAT_NAME.get(c['cat'])), runUrl=r.get('html_url', ''), nfail=len(fails), **base)
        elif gap and not adhoc and hours(ts(last_any['created_at'])) > gap * 1.5 + 2 and not base['running']:
            h = hours(ts(last_any['created_at']))
            item(iid, lv='err' if h > gap * 3 + 6 else 'warn', cat='stale', msg='Lâu không chạy: lượt cuối %s trước (lịch ~%s / lượt)' % (ago(h), ago(gap)), **base)
        else:
            item(iid, lv='ok', cat='ok', msg=('Đang chạy · ' if base['running'] else '') + ('thành công %s trước' % ago(hours(ts(last_ok['updated_at']))) if last_ok else 'chưa có lượt thành công'), **base)
        # lỗi ẩn trong lượt thành công
        dk = '%s:%s' % (rshort, fname)
        if dk in DEEPSET and last_ok and time.time() - T0 < 540:
            rid = str(last_ok['id'])
            wid = 'warn:%s/%s' % (rshort, fname)
            if DEEP.get(dk, {}).get('run') != rid:
                found = []
                try:
                    for j in gh('repos/%s/actions/runs/%s/jobs?per_page=20' % (repo, rid)).get('jobs', [])[:4]:
                        lg = gh_log(repo, j['id']) or ''
                        for c, pat in WARN_PAT:
                            for ln in lg.splitlines():
                                if re.search(pat, ln) and not NOISE.search(ln):
                                    found.append((c, scrub(ln)))
                                    break
                    DEEP[dk] = {'run': rid, 'f': found[:4]}
                except Exception as e:  # noqa: BLE001
                    DEEP[dk] = {'run': rid, 'f': [], 'err': str(e)[:80]}
            f = DEEP.get(dk, {}).get('f') or []
            if f:
                item(wid, lv='warn', cat=f[0][0], kind='hidden', src=base['src'], name=name + ' · lỗi ẩn', repo=rshort, wf=fname, url=last_ok.get('html_url', ''),
                     msg='Lượt "thành công" %s trước có lỗi: %s' % (ago(hours(ts(last_ok['updated_at']))), ' | '.join(x[1] for x in f[:2])))
log('GitHub xong', round(time.time() - T0), 'giây ·', len(ITEMS), 'mục')

# ══ ② Training Hub ══
snap = gas(TH_URL, {'action': 'monSnap', 'key': TH_KEY}, timeout=120) if TH_OK else {'ok': False, 'error': 'Training Hub không trả lời'}
SNAP = {}
if not snap.get('ok'):
    item('th:hub', lv='err', cat='down', kind='server', src='Training Hub', name='Training Hub (máy chủ trung tâm)', msg='Không trả lời: %s' % scrub(str(snap.get('error', '')), 120))
else:
    last = snap.get('last') or {}
    try:
        hw = json.loads(last.get('HW_LAST', '{}'))
    except Exception:  # noqa: BLE001
        hw = {}
    h = hours(ts(hw.get('at')))
    errs = (hw.get('r') or {}).get('errors') or []
    if h > 0.5:
        item('th:hw', lv='err', cat='stale', kind='server', src='Training Hub', name='Trigger 5 phút của Training Hub (đánh thức bot, email, nhắc việc)', msg='Lượt cuối %s trước — các việc tự động phụ thuộc trigger này đều dừng' % ago(h))
    elif errs:
        item('th:hw', lv='warn', cat=cat_of(' '.join(errs)), kind='server', src='Training Hub', name='Trigger 5 phút của Training Hub', msg='Lượt %s trước có lỗi: %s' % (ago(h), scrub(' | '.join(errs[:3]), 300)))
    else:
        item('th:hw', lv='ok', cat='ok', kind='server', src='Training Hub', name='Trigger 5 phút của Training Hub', msg='chạy %s trước' % ago(h))
    mr = snap.get('mr') or {}
    cnt = mr.get('count') or {}
    ow = mr.get('oldestWaitMin')
    fb_prev = ((PREV.get('snap') or {}).get('mr') or {}).get('count', {}).get('fb', 0)
    if cnt.get('fail'):
        item('th:mail', lv='err', cat='mail', kind='mail', src='Email tự động', name='Hàng chờ email mmh.notify', msg='%d thư gửi lỗi hẳn (đã thử nhiều lần)' % cnt['fail'])
    elif ow and ow > 45:
        item('th:mail', lv='err', cat='mail', kind='mail', src='Email tự động', name='Hàng chờ email mmh.notify', msg='Thư chờ lâu nhất %d phút chưa gửi (%d thư chờ)' % (ow, cnt.get('wait', 0)))
    elif cnt.get('fb', 0) > fb_prev:
        item('th:mail', lv='warn', cat='mail', kind='mail', src='Email tự động', name='Hàng chờ email mmh.notify', msg='%d thư mới phải gửi dự phòng bằng mmh.product (mmh.notify không gửi kịp 30 phút)' % (cnt['fb'] - fb_prev))
    else:
        item('th:mail', lv='ok', cat='ok', kind='mail', src='Email tự động', name='Hàng chờ email mmh.notify', msg='%d thư đã gửi · %d chờ' % (cnt.get('sent', 0), cnt.get('wait', 0)))
    q = snap.get('mailQuota', -1)
    if q is not None and q >= 0:
        lv = 'err' if q < 20 else ('warn' if q < 60 else 'ok')
        item('th:quota', lv=lv, cat='quota' if lv != 'ok' else 'ok', kind='mail', src='Email tự động', name='Hạn mức email trong ngày của mmh.product',
             msg='Còn %d người nhận hôm nay' % q + (' — email hệ thống sắp bị Google chặn tới hết ngày' if lv != 'ok' else ''), quota=q)
    SNAP = {'mr': {'count': cnt, 'ow': ow}, 'q': q, 'last': {k: v[:200] for k, v in last.items()}}

# ══ ③ Máy chủ Apps Script (60 phút / lần) ══
gas_prev = PREV.get('gasAt', '')
do_gas = MODE in ('test',) or not gas_prev or hours(ts(gas_prev)) * 60 >= CFG.get('gas_every_min', 60) - 5
for k, b in B.items():
    if not isinstance(b, dict) or not b.get('url') or b.get('smoke') is False or '/a/macros/' in b['url']:
        continue
    iid = 'gas:' + k
    if not do_gas:
        p = (PREV.get('items') or {}).get(iid)
        if p:
            ITEMS[iid] = p
        continue
    u = b['url'] + (b.get('smokeQuery') or '?action=ping')
    lv, msg, cat = 'ok', '', 'ok'
    try:
        req = urllib.request.Request(u, headers={'User-Agent': 'mmh-monitor'})
        with urllib.request.urlopen(req, timeout=60) as f:
            t = f.read(200_000).decode('utf-8', 'replace'); ct = f.headers.get('content-type', ''); code = f.status
        if re.search(r'too many times|Quota|Service invoked', t) and 'html' in ct:
            lv, cat, msg = 'err', 'quota', 'Hết hạn mức Google: ' + scrub(re.sub(r'<[^>]+>', ' ', t), 160)
        elif 'html' in ct and re.search(r'<title>\s*Error\s*</title>|Script function not found|\(line \d+, file', t):
            lv, cat, msg = 'err', 'down', 'Trả trang lỗi: ' + scrub(re.sub(r'<[^>]+>', ' ', re.sub(r'<(script|style)[\s\S]*?</\1>', ' ', t)), 160)
        else:
            msg = 'trả lời bình thường'
    except urllib.error.HTTPError as e:
        if e.code >= 500:
            lv, cat, msg = 'err', 'down', 'HTTP %d' % e.code
        else:
            msg = 'HTTP %d (lệnh thử không có ⇒ coi như còn chạy)' % e.code
    except Exception as e:  # noqa: BLE001
        lv, cat, msg = 'warn', 'net', 'Không kết nối được: ' + scrub(str(e), 100)
    item(iid, lv=lv, cat=cat, kind='server', src='Máy chủ Apps Script', name=b.get('name') or k, msg=msg)
if do_gas:
    gas_prev = NOW.isoformat()
log('Máy chủ xong', round(time.time() - T0), 'giây')

# ══ ④ Luồng thầu (kết quả tender-health) + ⑤ hạn mức AI ══
KEY = os.environ.get('WT_BOT_KEY', '')
TENDER = None
if KEY and WT_URL:
    j = wt({'action': 'botHealth', 'op': 'get', 'key': KEY}, 120)
    h = j.get('health') if j.get('ok') else None
    if h:
        TENDER = {'at': h.get('at'), 'err': h.get('err'), 'warn': h.get('warn'), 'ok': h.get('ok'),
                  'checks': [{'id': c['id'], 'name': c['name'], 'lv': c['lv'], 'msg': c['msg'], 'area': c.get('area', '')} for c in h.get('checks', [])]}
        for c in TENDER['checks']:
            if c['lv'] != 'ok':
                item('tender:' + c['id'], lv=c['lv'], cat=cat_of(c['msg']) if 'chưa' not in c['msg'] else 'stale', kind='tender', src='Luồng thầu', name=c['name'],
                     msg=c['msg'], quietMail=True, area=c.get('area', ''))
        th = ts((h.get('at') or '').replace(' ', 'T') + ':00+07:00')
        if hours(th) > 3:
            item('tender:health', lv='warn', cat='stale', kind='tender', src='Luồng thầu', name='Kiểm tra sức khoẻ luồng thầu', msg='Lượt kiểm cuối %s trước' % ago(hours(th)))
    t = wt({'action': 'botText', 'op': 'status', 'key': KEY}, 150)
    ai = (t.get('ai') or {}) if t.get('ok') else {}
    use, cap = ai.get('use') or ai.get('usd'), ai.get('cap')
    try:
        use, cap = float(use), float(cap)
        r = use / cap if cap else 0
        item('ai:tender', lv='err' if r >= 0.98 else ('warn' if r >= 0.8 else 'ok'), cat='claude' if r >= 0.8 else 'ok', kind='quota', src='Claude API', name='Claude xác minh hồ sơ thầu (hạn mức tháng)',
             msg='Đã dùng %.2f / %.0f USD tháng này (%d%%)' % (use, cap, round(r * 100)) + (' — hết hạn mức ⇒ dòng HSMT chưa xác minh sẽ không được gửi' if r >= 0.98 else ''))
    except Exception:  # noqa: BLE001
        pass

EK = os.environ.get('ELEVENLABS_API_KEY', '')
if EK:
    try:
        req = urllib.request.Request('https://api.elevenlabs.io/v1/user/subscription', headers={'xi-api-key': EK})
        with urllib.request.urlopen(req, timeout=40) as f:
            s = json.load(f)
        used, lim = int(s.get('character_count') or 0), int(s.get('character_limit') or 0)
        r = used / lim if lim else 0
        reset = dt.datetime.fromtimestamp(int(s.get('next_character_count_reset_unix') or 0), UTC) + dt.timedelta(hours=7) if s.get('next_character_count_reset_unix') else None
        item('ai:eleven', lv='err' if r >= 0.97 else ('warn' if r >= 0.85 else 'ok'), cat='eleven' if r >= 0.85 else 'ok', kind='quota', src='ElevenLabs', name='Credit giọng đọc ElevenLabs (podcast)',
             msg='Đã dùng %s / %s ký tự (%d%%)' % (f'{used:,}', f'{lim:,}', round(r * 100)) + (' · đặt lại %s' % reset.strftime('%d/%m') if reset else ''))
    except urllib.error.HTTPError as e:
        item('ai:eleven', lv='warn', cat='eleven', kind='quota', src='ElevenLabs', name='Credit giọng đọc ElevenLabs (podcast)', msg='Không đọc được credit (HTTP %d)' % e.code)
    except Exception as e:  # noqa: BLE001
        log('ElevenLabs:', e)

# ══ 4 ô đơn giản: App · Chức năng · Lỗi ở đâu · Tình trạng ══
WHERE = {'quota': 'Hết hạn mức (quota)', 'claude': 'Claude API', 'eleven': 'ElevenLabs (giọng đọc)', 'gemini': 'Gemini',
         'mail': 'Gửi email', 'crawl': 'Trang web nguồn (cào dữ liệu)', 'timeout': 'Chạy quá giờ', 'net': 'Mất kết nối mạng',
         'auth': 'Khoá / quyền truy cập', 'gas': 'Máy chủ Apps Script', 'code': 'Lỗi trong code', 'data': 'Dữ liệu sai định dạng',
         'stale': 'Không chạy theo lịch', 'off': 'GitHub tắt lịch chạy', 'down': 'Máy chủ không trả lời', 'other': 'Chưa rõ (xem chi tiết)'}
APPS, RAPP = CFG.get('apps', {}), CFG.get('repo_app', {})

def short_name(n):
    return re.split(r' \(| — | – ', n or '')[0].strip()

def label(x):
    k = x.get('kind')
    if k in ('wf', 'hidden'):
        a = APPS.get(x.get('wf', ''))
        if a:
            app, fn = a
        else:
            app, fn = RAPP.get(x.get('repo', ''), x.get('repo', '')), x.get('name', '')

    elif k == 'server' and x['id'].startswith('gas:'):
        app, fn = short_name(x.get('name')), 'Máy chủ web app (trả lời lệnh của app)'
    elif k == 'tender':
        app, fn = 'Luồng thầu', x.get('name', '')
    else:
        app, fn = x.get('src', ''), x.get('name', '')
    w = ''
    if x['lv'] != 'ok':
        w = WHERE.get(x.get('cat'), CAT_NAME.get(x.get('cat'), ''))
        msg = x.get('msg', '')
        if x.get('cat') == 'eleven' and re.search(r'quota|credit', msg, re.I):
            w = 'ElevenLabs · hết credit'
        m = re.search(r'Bước "([^"]+)"', msg)
        if m and not re.match(r'(Run|Chạy) ', m.group(1)):
            st = m.group(1)
            w += ' · bước "%s"' % (st if len(st) <= 40 else st[:38].rstrip() + '…')
        if x.get('kind') == 'hidden':
            w += ' (lượt báo thành công nhưng có lỗi)'
    x.update(app=app, fn=fn, where=w)

for x in ITEMS.values():
    label(x)

# ══ so với lượt trước ⇒ cảnh báo ══
mute = USER.get('mute') or {}
def muted(iid):
    m = mute.get(iid)
    return bool(m and ts(m.get('until')) and ts(m['until']) > NOW)

pi = PREV.get('items') or {}
RANK = {'ok': 0, 'warn': 1, 'err': 2}
new, fixed, up = [], [], []
for iid, x in ITEMS.items():
    p = pi.get(iid) or {}
    pl, cl = p.get('lv', 'ok'), x['lv']
    if RANK[cl] > RANK.get(pl, 0):
        (up if pl != 'ok' and p else new).append(x)
    elif cl == 'ok' and pl != 'ok' and p:
        fixed.append(x)
for iid, p in pi.items():   # mục biến mất (vd. lỗi ẩn đã hết) ⇒ coi như khắc phục
    if iid not in ITEMS and p.get('lv') != 'ok' and not iid.startswith('gas:'):
        fixed.append(dict(p, lv='ok', msg='Không còn lỗi'))

hist = list(PREV.get('hist') or [])
for ev, L in (('new', new), ('up', up), ('ok', fixed)):
    for x in L:
        hist.append({'at': VN.strftime('%Y-%m-%d %H:%M'), 'ev': ev, 'id': x['id'], 'lv': x['lv'], 'name': x.get('name', ''), 'src': x.get('src', ''), 'cat': x.get('cat', ''), 'msg': x.get('msg', '')[:240], 'app': x.get('app', ''), 'fn': x.get('fn', ''), 'where': x.get('where', '') or (ps.get('where') if (ps := pi.get(x['id']) or {}) else '')})
hist = hist[-400:]

def alertable(x):
    return not x.get('adhoc') and not x.get('quietMail') and not muted(x['id'])

hm = VN.strftime('%H:%M')
q0, q1 = CFG['quiet_hours']
night = hm >= q0 or hm < q1
pend = [i for i in (PREV.get('pend') or []) if i in ITEMS and ITEMS[i]['lv'] != 'ok']   # cảnh báo nhẹ để dành tới sáng
send_now = []
for x in new + up:
    if not alertable(x):
        continue
    if night and x['lv'] != 'err':
        pend.append(x['id'])
    else:
        send_now.append(x)
if not night and pend:
    send_now += [ITEMS[i] for i in dict.fromkeys(pend) if i in ITEMS and ITEMS[i] not in send_now]
    pend = []

open_items = [x for x in ITEMS.values() if x['lv'] != 'ok']
groups = {}
for x in open_items:
    g = groups.setdefault(x.get('cat', 'other'), {'cat': x.get('cat', 'other'), 'name': CAT_NAME.get(x.get('cat', 'other'), 'Lỗi khác'), 'err': 0, 'warn': 0, 'ids': []})
    g[x['lv']] += 1; g['ids'].append(x['id'])
sumy = {'at': VN.strftime('%Y-%m-%d %H:%M'), 'err': sum(1 for x in open_items if x['lv'] == 'err'), 'warn': sum(1 for x in open_items if x['lv'] == 'warn'),
        'ok': sum(1 for x in ITEMS.values() if x['lv'] == 'ok'), 'runs24': gh_runs}

# ══ email ══
def esc(s):
    return K.esc(s or '')

LVN = {'err': K.color('Lỗi', 'bad'), 'warn': K.color('Cần xem', 'warn'), 'ok': K.color('Đã ổn', 'ok')}

def rows_of(L):
    out = []
    for x in L:
        u = x.get('runUrl') or x.get('url') or ''
        nm = K.link(u, x.get('name', '')) if u else esc(x.get('name', ''))
        out.append([esc(x.get('app', '')), nm if x.get('fn') == x.get('name') else (K.link(u, x.get('fn', '')) if u else esc(x.get('fn', ''))),
                    K.b(esc(x.get('where', ''))) + '<br>' + K.mute(x.get('msg', '')), LVN.get(x['lv'], '') + ('<br>' + K.mute('từ ' + x['since'][5:].replace('-', '/')) if x.get('since') else '')])
    return out

def mail(subject, body):
    to = [e.replace('@manimedicalhanoi.com', '@mani.inc') for e in MAIL_TO]
    if MODE == 'dry':
        open('/tmp/mon_mail.html', 'w', encoding='utf-8').write(K.page(K.doc(body)))
        log('(dry) email:', subject); return True
    if not to or not NM.ready():
        log('không gửi email (thiếu người nhận / SMTP)'); return False
    NM.send(to, [], subject, K.page(K.doc(body)), name='Giám sát hệ thống MMH')
    log('đã gửi:', subject, '→', len(to), 'người')
    return True

def hints(L, n):
    cs = list(dict.fromkeys(x.get('cat') for x in L if HINT.get(x.get('cat'))))
    return [K.h(n, 'CÁCH XỬ LÝ GỢI Ý'), K.ul(['%s: %s' % (K.b(CAT_NAME[c]), esc(HINT[c])) for c in cs])] if cs else []

alert = None
if send_now or MODE == 'test':
    L = send_now or open_items[:6]
    ne = sum(1 for x in L if x['lv'] == 'err')
    body = [K.p('Dear Giang,'),
            K.p('Hệ thống giám sát phát hiện %s (kiểm lúc %s).' % (K.b('%d vấn đề mới' % len(L)), VN.strftime('%H:%M %d/%m/%Y'))),
            K.h(1, 'VẤN ĐỀ MỚI'), K.table(['App', 'Chức năng', 'Lỗi ở đâu', 'Tình trạng'], rows_of(L), widths=[130, 190, 290, 90])]
    hl = hints(L, 2)
    body += hl
    if fixed:
        body += [K.h(3 if hl else 2, 'ĐÃ HOẠT ĐỘNG LẠI'), K.table(['App', 'Chức năng', 'Lỗi ở đâu', 'Tình trạng'], rows_of(fixed[:15]), widths=[130, 190, 290, 90])]
    body += [K.stats([('Đang lỗi', str(sumy['err']), ''), ('Cần xem', str(sumy['warn']), ''), ('Hoạt động tốt', str(sumy['ok']), '')]),
             K.p('Xem toàn bộ: ' + K.link(APP_URL, 'Giám sát hệ thống')), K.sign()]
    subj = '[Giám sát] %s%d vấn đề mới — %s' % ('LỖI · ' if ne else '', len(L), ', '.join(dict.fromkeys(x.get('app', '') for x in L))[:80])
    if MODE == 'test':
        subj = '[Thử] ' + subj
    mail(subj, body)
    alert = {'lv': 'err' if ne else 'warn', 'title': '%d vấn đề mới: %s · %s' % (len(L), L[0].get('app', ''), L[0].get('fn', '')[:70]),
             'text': ' | '.join('%s · %s — %s' % (x.get('app', ''), x.get('fn', ''), x.get('where', '')) for x in L[:4])[:850], 'id': L[0]['id'] if len(L) == 1 else ''}

# tổng hợp mỗi sáng
daily = PREV.get('daily', '')
d0, d1 = CFG['daily_at']
if (MODE == 'daily') or (daily != VN.strftime('%Y-%m-%d') and d0 <= hm <= d1 and VN.weekday() < 7):
    fx24 = [h for h in hist if h['ev'] == 'ok' and hours(ts(h['at'].replace(' ', 'T') + ':00+07:00')) <= 24]
    body = [K.p('Dear Giang,'),
            K.p('Tình hình các hệ thống tự động lúc %s: %s, %s, %s hoạt động tốt.' % (VN.strftime('%H:%M %d/%m'), K.b('%d đang lỗi' % sumy['err']), '%d cần xem' % sumy['warn'], sumy['ok'])),
            K.stats([('Đang lỗi', str(sumy['err']), ''), ('Cần xem', str(sumy['warn']), ''), ('Lượt GitHub 24 giờ', '%d · %d lỗi' % (gh_runs['ok'] + gh_runs['fail'], gh_runs['fail']), ''), ('Khắc phục 24 giờ', str(len(fx24)), '')])]
    if open_items:
        body.append(K.h(1, 'ĐANG LỖI THEO NHÓM'))
        body.append(K.table(['Nhóm lỗi', 'Lỗi', 'Cần xem'], [[esc(g['name']), str(g['err']), str(g['warn'])] for g in sorted(groups.values(), key=lambda g: (-g['err'], -g['warn']))], widths=[400, 150, 150]))
        body.append(K.h(2, 'CHI TIẾT'))
        body.append(K.table(['App', 'Chức năng', 'Lỗi ở đâu', 'Tình trạng'], rows_of(sorted(open_items, key=lambda x: (-RANK[x['lv']], x.get('since', '')))[:40]), widths=[130, 190, 290, 90]))
        hl = hints(open_items, 3)
        body += hl
    else:
        hl = []
        body.append(K.p(K.color('Mọi hệ thống đang chạy tốt.', 'ok')))
    if fx24:
        body += [K.h((4 if hl else 3) if open_items else 1, 'ĐÃ KHẮC PHỤC TRONG 24 GIỜ'), K.ul(['%s — %s' % (esc(h['name']), esc(h['at'][11:])) for h in fx24[-15:]])]
    body += [K.p('Xem toàn bộ: ' + K.link(APP_URL, 'Giám sát hệ thống')), K.sign()]
    if mail('[Giám sát] Tổng hợp sáng %s: %d lỗi · %d cần xem' % (VN.strftime('%d/%m'), sumy['err'], sumy['warn']), body) and MODE != 'dry':
        daily = VN.strftime('%Y-%m-%d')

# ══ lưu ══
cls_keep = dict(sorted(CLS.items(), key=lambda kv: kv[1].get('at', ''))[-300:])
state = {'v': 1, 'at': VN.strftime('%Y-%m-%d %H:%M'), 'sum': sumy, 'items': ITEMS, 'groups': list(groups.values()), 'hist': hist, 'cls': cls_keep, 'deep': DEEP,
         'gasAt': gas_prev, 'daily': daily, 'pend': pend, 'snap': SNAP, 'tender': TENDER, 'cats': CAT_NAME, 'hints': HINT, 'ms': round((time.time() - T0) * 1000)}
os.makedirs('work', exist_ok=True)
json.dump(state, open('work/monitor.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
log(json.dumps(sumy, ensure_ascii=False))
for x in sorted(open_items, key=lambda x: -RANK[x['lv']]):
    log('  [%s] %s | %s | %s | %s' % (x['lv'], x.get('app'), x.get('fn'), x.get('where'), x.get('msg', '')[:120]))
if MODE != 'dry' and TH_OK:
    gz = base64.b64encode(gzip.compress(json.dumps(state, ensure_ascii=False).encode('utf-8'))).decode()
    r = gas(TH_URL, 'monPut', post={'key': TH_KEY, 'gen': VN.strftime('%Y%m%d%H%M%S'), 'gz': gz, 'sum': sumy, 'alert': alert}, timeout=180)
    log('lưu trạng thái:', {k: r.get(k) for k in ('ok', 'size', 'notified', 'error')})
