#!/usr/bin/env python3
"""FB Pulse — nghe ngóng Facebook theo chủ đề (nha khoa / nhãn khoa) cho MMH.

Lệnh (chạy ở gốc kho mmh-backend):
  init                         tạo research/fb/sources.csv mẫu (nếu chưa có)
  topics                       liệt kê mã chủ đề
  discover                     bệnh viện mắt / RHM trong tools/hosp/hospitals.json chưa có trang Facebook trong sources.csv
  apify [--spec nha|mat] [--days 30] [--max-per-page 60] [--only url1,url2] [--dry]
                               lấy bài qua Apify (actor apify/facebook-posts-scraper), lưu raw/ rồi ingest
  ingest <file> [...]          chuẩn hoá file thô (Apify / trình duyệt / người dùng gửi) vào posts.jsonl
  analyze --topic <mã> | --kw "a,b"  [--days 30] [--spec nha|mat] [--type loai_nguon] [--xlsx] [--top 40]
                               báo cáo research/fb/reports/<ngày>_<chủ đề>.md + .json (+ .xlsx)
Chỉ dùng thư viện chuẩn (openpyxl nếu có cho --xlsx).
"""
import argparse, csv, json, os, re, statistics, sys, time, unicodedata, urllib.request, urllib.error
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
SKILL = os.path.dirname(HERE)
ROOT = os.path.abspath(os.path.join(SKILL, '..', '..', '..'))
DATA = os.environ.get('FB_PULSE_DATA') or os.path.join(ROOT, 'research', 'fb')
SRC = os.path.join(DATA, 'sources.csv')
POSTS = os.path.join(DATA, 'posts.jsonl')
TOPICS = os.path.join(SKILL, 'references', 'topics.json')
VN = timezone(timedelta(hours=7))
COLS = ['ten_nguon', 'loai_nguon', 'chuyen_khoa', 'khu_vuc', 'muc_do_uu_tien', 'url', 'trang_thai', 'ghi_chu']
LOAI = {'chuoi': 'Chuỗi tư nhân', 'khoa': 'Khoa của BV', 'qt': 'Hội / hội nghị quốc tế', 'hoi': 'Hội chuyên ngành', 'bo_y_te': 'Bộ Y tế / cơ quan', 'bv_cong_lap': 'BV công lập', 'bv_tu_nhan': 'BV tư nhân',
        'rhm_nha_khoa': 'BV / khoa RHM', 'mat_nhan_khoa': 'BV / khoa Mắt', 'phong_kham': 'Phòng khám',
        'hoi_chuyen_nganh': 'Hội chuyên ngành', 'nhom_cong_khai': 'Nhóm công khai', 'npp_dai_ly': 'NPP / đại lý',
        'hang': 'Hãng đối thủ', 'san': 'Sàn / cửa hàng nha khoa online',
        '': 'Chưa phân loại'}


# ---------- tiện ích ----------
def fold(s):
    s = unicodedata.normalize('NFD', str(s or '').lower()).replace('đ', 'd')
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


def kw_re(words):
    ws = sorted({fold(w) for w in words if fold(w)}, key=len, reverse=True)
    if not ws:
        return None
    return re.compile(r'(?<![a-z0-9])(' + '|'.join(re.escape(w) for w in ws) + r')(?![a-z0-9])')


def norm_url(u):
    u = str(u or '').strip()
    if not u:
        return ''
    u = re.sub(r'^https?://', '', u, flags=re.I)
    u = re.sub(r'^(www\.|m\.|mbasic\.|web\.)', '', u, flags=re.I)
    u = u.split('#')[0]
    if 'profile.php' in u:
        m = re.search(r'id=(\d+)', u)
        return 'facebook.com/profile.php?id=' + (m.group(1) if m else '')
    return u.split('?')[0].rstrip('/').lower()


def page_key(u):
    """facebook.com/<tên trang> (bỏ phần /posts/...)."""
    n = norm_url(u)
    if 'profile.php' in n:
        return n
    parts = n.split('/')
    if len(parts) >= 3 and parts[1] in ('groups', 'pg', 'people'):
        return '/'.join(parts[:3])
    return '/'.join(parts[:2])


def num(v):
    if v is None or v == '':
        return 0
    if isinstance(v, (int, float)):
        return int(v)
    s = str(v).strip().lower().replace(',', '.').replace(' ', '')
    m = re.match(r'([\d.]+)\s*(k|n|nghin|nghìn|m|tr|trieu|triệu)?', s)
    if not m:
        return 0
    x = float(m.group(1)) if m.group(1).count('.') <= 1 else float(m.group(1).replace('.', ''))
    mul = {'k': 1e3, 'n': 1e3, 'nghin': 1e3, 'nghìn': 1e3, 'm': 1e6, 'tr': 1e6, 'trieu': 1e6, 'triệu': 1e6}.get(m.group(2) or '', 1)
    return int(round(x * mul))


def parse_time(v):
    if v is None or v == '':
        return None
    if isinstance(v, (int, float)):
        t = v / 1000 if v > 1e12 else v
        return datetime.fromtimestamp(t, VN)
    s = str(v).strip()
    for f in ('%Y-%m-%dT%H:%M:%S.%f%z', '%Y-%m-%dT%H:%M:%S%z', '%Y-%m-%dT%H:%M%z', '%Y-%m-%d %H:%M:%S', '%Y-%m-%d %H:%M',
              '%Y-%m-%d', '%d/%m/%Y %H:%M', '%d/%m/%Y'):
        try:
            d = datetime.strptime(s.replace('Z', '+0000'), f)
            return d if d.tzinfo else d.replace(tzinfo=VN)
        except ValueError:
            pass
    try:
        d = datetime.fromisoformat(s.replace('Z', '+00:00'))
        return d if d.tzinfo else d.replace(tzinfo=VN)
    except ValueError:
        return None


def score(p):
    """Điểm tương tác: cảm xúc + 2 × bình luận + 3 × chia sẻ (+ lượt xem video / 100)."""
    return p.get('reactions', 0) + 2 * p.get('comments', 0) + 3 * p.get('shares', 0) + (p.get('views') or 0) // 100


def load_sources():
    if not os.path.exists(SRC):
        return []
    with open(SRC, encoding='utf-8-sig') as f:
        return [r for r in csv.DictReader(f)]


def load_posts():
    out = {}
    if os.path.exists(POSTS):
        with open(POSTS, encoding='utf-8') as f:
            for ln in f:
                ln = ln.strip()
                if ln:
                    p = json.loads(ln)
                    out[p['post_url']] = p
    return out


def save_posts(d):
    os.makedirs(DATA, exist_ok=True)
    rows = sorted(d.values(), key=lambda p: p.get('time') or '', reverse=True)
    with open(POSTS, 'w', encoding='utf-8') as f:
        for p in rows:
            f.write(json.dumps(p, ensure_ascii=False) + '\n')


# ---------- lệnh ----------
def cmd_init(a):
    os.makedirs(os.path.join(DATA, 'raw'), exist_ok=True)
    os.makedirs(os.path.join(DATA, 'reports'), exist_ok=True)
    if os.path.exists(SRC):
        print('Đã có', SRC, '—', len(load_sources()), 'nguồn')
        return
    with open(SRC, 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(COLS)
    print('Đã tạo', SRC, '(trống). Thêm nguồn theo SKILL.md mục 4.')


def cmd_topics(a):
    d = json.load(open(TOPICS, encoding='utf-8'))
    for k, t in d['topics'].items():
        print(f"{k:12} {t['spec']:4} {t['name']}  ({len(t['kw'])} từ khoá)")
    print('\nNhóm nội dung:', ', '.join(v['name'] for k, v in d['angles'].items() if not k.startswith('_')))


def cmd_discover(a):
    have = {fold(r['ten_nguon']) for r in load_sources()}
    hp = os.path.join(ROOT, 'tools', 'hosp', 'hospitals.json')
    L = json.load(open(hp, encoding='utf-8'))['list'] if os.path.exists(hp) else []
    miss = [h for h in L if h.get('sp') in ('mat', 'rhm', 'hoi') and fold(h['n']) not in have]
    print(f'{len(miss)} cơ sở / hội trong Bản đồ bệnh viện chưa có trang Facebook trong sources.csv:')
    for h in miss:
        loai = {'mat': 'mat_nhan_khoa', 'rhm': 'rhm_nha_khoa', 'hoi': 'hoi_chuyen_nganh'}[h['sp']]
        if h['sp'] in ('mat', 'rhm') and h.get('own') == 'tn':
            loai = 'bv_tu_nhan'
        print(f"  {h['n']} · {h.get('p', '')} · {loai} · web: {', '.join(h.get('web') or []) or '—'}")
    print('\nTìm trang: web "site:facebook.com <tên>" hoặc Facebook ▸ Tìm ▸ Trang; kiểm theo mục 3.4 tài liệu rồi thêm vào sources.csv.')


def http(method, url, body=None, timeout=60):
    h = {'Content-Type': 'application/json'}
    tok = os.environ.get('APIFY_TOKEN')
    if tok:
        h['Authorization'] = 'Bearer ' + tok
    else:
        h['Authorization'] = 'Bearer apify_api_placeholder'  # proxy phiên Claude thay bằng khoá thật
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, headers=h, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode())


def cmd_apify(a):
    src = [r for r in load_sources() if (r.get('trang_thai') or 'theo_doi') == 'theo_doi']
    if a.spec:
        src = [r for r in src if r.get('chuyen_khoa') in (a.spec, 'chung')]
    if a.only:
        want = {page_key(u) for u in a.only.split(',')}
        src = [r for r in src if page_key(r['url']) in want] or [{'url': u} for u in a.only.split(',')]
    src.sort(key=lambda r: int(r.get('muc_do_uu_tien') or 3))
    urls = [r['url'] for r in src if 'facebook.com' in r.get('url', '')]
    if not urls:
        sys.exit('Không có nguồn nào (sources.csv trống hoặc sai bộ lọc).')
    inp = {'startUrls': [{'url': u} for u in urls], 'resultsLimit': a.max_per_page,
           'onlyPostsNewerThan': f'{a.days} days', 'captionText': False}
    print(f'{len(urls)} trang · {a.days} ngày · tối đa {a.max_per_page} bài / trang (≤ {len(urls) * a.max_per_page} bài)')
    if a.dry:
        print(json.dumps(inp, ensure_ascii=False)[:1500])
        return
    base = 'https://api.apify.com/v2'
    run = http('POST', f'{base}/acts/{a.actor}/runs', inp)['data']
    rid, ds = run['id'], run['defaultDatasetId']
    print('Đã chạy actor, mã lượt', rid)
    t0 = time.time()
    while True:
        st = http('GET', f'{base}/actor-runs/{rid}')['data']['status']
        if st in ('SUCCEEDED', 'FAILED', 'ABORTED', 'TIMED-OUT'):
            break
        if time.time() - t0 > a.wait * 60:
            print(f'Quá {a.wait} phút, actor vẫn chạy. Lấy kết quả sau: dataset {ds}')
            return
        time.sleep(15)
    print('Trạng thái:', st)
    items, off = [], 0
    while True:
        part = http('GET', f'{base}/datasets/{ds}/items?format=json&clean=1&offset={off}&limit=1000', timeout=120)
        if isinstance(part, dict):
            part = part.get('data', {}).get('items', [])
        items += part
        if len(part) < 1000:
            break
        off += 1000
    raw = os.path.join(DATA, 'raw', f"apify_{datetime.now(VN):%Y%m%d_%H%M}.jsonl")
    os.makedirs(os.path.dirname(raw), exist_ok=True)
    with open(raw, 'w', encoding='utf-8') as f:
        for it in items:
            f.write(json.dumps(it, ensure_ascii=False) + '\n')
    print(len(items), 'bản ghi ⇒', raw)
    ingest_files([raw], 'apify')


def read_any(path):
    if path.endswith('.csv'):
        with open(path, encoding='utf-8-sig') as f:
            return list(csv.DictReader(f))
    txt = open(path, encoding='utf-8').read().strip()
    if txt.startswith('['):
        return json.loads(txt)
    return [json.loads(l) for l in txt.splitlines() if l.strip()]


def pick(r, *ks):
    for k in ks:
        if k in r and r[k] not in (None, ''):
            return r[k]
    return None


def norm_post(r, via):
    url = pick(r, 'post_url', 'url', 'postUrl', 'link', 'topLevelUrl')
    if not url or 'facebook.com' not in str(url):
        return None
    t = parse_time(pick(r, 'time', 'timestamp', 'date', 'ngay', 'created_time'))
    page_url = pick(r, 'page_url', 'facebookUrl', 'pageUrl', 'inputUrl') or ''
    if not page_url:
        page_url = 'https://facebook.com/' + page_key(url).split('/', 1)[-1]
    reac = pick(r, 'reactions', 'likes', 'reactionsCount', 'topReactionsCount', 'cam_xuc')
    media = pick(r, 'media')
    typ = pick(r, 'type', 'loai') or ''
    if not typ:
        if pick(r, 'isVideo') or pick(r, 'viewsCount'):
            typ = 'video'
        elif isinstance(media, list) and len(media) > 1:
            typ = 'album'
        elif media:
            typ = 'photo'
        else:
            typ = 'text'
    return {
        'post_url': norm_url(url) and 'https://' + norm_url(url).replace('facebook.com', 'www.facebook.com', 1),
        'page': pick(r, 'page', 'pageName', 'user.name', 'ten_trang') or (r.get('user') or {}).get('name') or page_key(page_url),
        'page_url': 'https://www.' + page_key(page_url),
        'time': t.isoformat() if t else None,
        'text': str(pick(r, 'text', 'message', 'noi_dung', 'postText') or '')[:3000],
        'type': str(typ).lower(),
        'reactions': num(reac), 'comments': num(pick(r, 'comments', 'commentsCount', 'binh_luan')),
        'shares': num(pick(r, 'shares', 'sharesCount', 'chia_se')),
        'views': num(pick(r, 'views', 'viewsCount', 'videoViewCount', 'luot_xem')) or None,
        'media': len(media) if isinstance(media, list) else num(media),
        'country': r.get('country') or '', 'field': r.get('field') or '', 'loai': r.get('loai') or '',
        'via': r.get('via') or via,
        'collected_at': r.get('collected_at') or datetime.now(VN).isoformat(timespec='seconds'),
    }


def ingest_files(files, via='import'):
    d = load_posts()
    n0, add, upd, bad = len(d), 0, 0, 0
    for fp in files:
        v = 'apify' if 'apify' in os.path.basename(fp) else ('browser' if 'browser' in os.path.basename(fp) else via)
        for r in read_any(fp):
            p = norm_post(r, v)
            if not p or not p['time']:
                bad += 1
                continue
            old = d.get(p['post_url'])
            if old and (old.get('collected_at') or '') > p['collected_at']:
                continue
            upd += 1 if old else 0
            add += 0 if old else 1
            d[p['post_url']] = p
    save_posts(d)
    print(f'posts.jsonl: {n0} ⇒ {len(d)} bài (thêm {add}, cập nhật {upd}, bỏ {bad} dòng thiếu link / ngày)')


def cmd_ingest(a):
    ingest_files(a.files)


def cmd_analyze(a):
    cfg = json.load(open(TOPICS, encoding='utf-8'))
    if a.topic:
        if a.topic not in cfg['topics']:
            sys.exit('Không có chủ đề ' + a.topic + '. Xem: topics')
        T = cfg['topics'][a.topic]
        words, tname, spec = T['kw'] + (a.kw.split(',') if a.kw else []), T['name'], a.spec or T['spec']
        mmh = T.get('mmh', [])
    else:
        if not a.kw:
            sys.exit('Cần --topic hoặc --kw')
        words, tname, spec, mmh = a.kw.split(','), a.kw, a.spec, []
    rx = kw_re(words)
    angles = [(k, v['name'], kw_re(v['kw'])) for k, v in cfg['angles'].items() if not k.startswith('_')]
    srcmap = {page_key(r['url']): r for r in load_sources() if r.get('url')}
    now = datetime.now(VN)
    t_from, t_prev = now - timedelta(days=a.days), now - timedelta(days=2 * a.days)
    allp = list(load_posts().values())
    for p in allp:
        s = srcmap.get(page_key(p['page_url']), {})
        p['_loai'] = s.get('loai_nguon') or p.get('loai', '')
        p['_spec'] = s.get('chuyen_khoa') or {'Nhãn khoa': 'mat', 'Nha khoa': 'nha'}.get(p.get('field', ''), '')
        p['_kv'] = s.get('khu_vuc') or p.get('country', '')
        p['_name'] = s.get('ten_nguon') or p['page']
        p['_t'] = parse_time(p['time'])
        p['_f'] = fold(p['text'])
    scope = [p for p in allp if p['_t'] and (not spec or p['_spec'] in (spec, 'chung', ''))
             and (not a.type or p['_loai'] == a.type)]
    cur = [p for p in scope if p['_t'] >= t_from]
    prev = [p for p in scope if t_prev <= p['_t'] < t_from]
    hit = [p for p in cur if rx.search(p['_f'])]
    hit_prev = [p for p in prev if rx.search(p['_f'])]

    # mức thường của từng trang (mọi bài trong kỳ, để biết bài nào vượt trội so với chính trang đó)
    base = defaultdict(list)
    for p in cur:
        base[p['page_url']].append(score(p))
    med = {k: max(1, statistics.median(v)) for k, v in base.items()}
    for p in hit:
        p['_s'] = score(p)
        p['_x'] = round(p['_s'] / med.get(p['page_url'], 1), 1)
        p['_kw'] = sorted({m.group(1) for m in rx.finditer(p['_f'])})
        p['_ang'] = [k for k, _, r in angles if r and r.search(p['_f'])] or ['khac']

    aname = {k: n for k, n, _ in angles}
    aname['khac'] = 'Khác'
    ang = defaultdict(lambda: {'n': 0, 'eng': 0, 'posts': []})
    for p in hit:
        for k in p['_ang']:
            g = ang[k]
            g['n'] += 1
            g['eng'] += p['_s']
            g['posts'].append(p)
    ang_rows = sorted(({'key': k, 'name': aname[k], 'posts': g['n'], 'eng': g['eng'],
                        'eng_per_post': round(g['eng'] / g['n']),
                        'top': [p['post_url'] for p in sorted(g['posts'], key=lambda q: -q['_s'])[:3]]}
                       for k, g in ang.items()), key=lambda r: -r['eng'])

    pg = defaultdict(lambda: {'n': 0, 'eng': 0, 'all': 0})
    for p in cur:
        pg[p['page_url']]['all'] += 1
    for p in hit:
        g = pg[p['page_url']]
        g['n'] += 1
        g['eng'] += p['_s']
        g['name'], g['loai'], g['kv'] = p['_name'], LOAI.get(p['_loai'], p['_loai']), p['_kv']
    pages = [dict(url=k, **v, share=round(100 * v['n'] / v['all'])) for k, v in pg.items() if v['n']]
    by_n = sorted(pages, key=lambda r: (-r['n'], -r['eng']))
    by_e = sorted(pages, key=lambda r: -r['eng'])

    lo = defaultdict(lambda: {'n': 0, 'eng': 0, 'pages': set()})
    for p in hit:
        g = lo[LOAI.get(p['_loai'], p['_loai'])]
        g['n'] += 1
        g['eng'] += p['_s']
        g['pages'].add(p['page_url'])
    loai_rows = sorted(({'loai': k, 'posts': v['n'], 'eng': v['eng'], 'pages': len(v['pages'])} for k, v in lo.items()), key=lambda r: -r['eng'])

    wk = Counter()
    for p in hit:
        wk[(p['_t'] - timedelta(days=p['_t'].weekday())).strftime('%Y-%m-%d')] += 1
    weeks = [(f'{k[8:10]}/{k[5:7]}', v) for k, v in sorted(wk.items())]

    kwc = Counter(k for p in hit for k in p['_kw'])
    typ = Counter(p['type'] for p in hit)
    STOP = set('va cua cho cac nhung voi la duoc trong khi tai mot nay de khong co tu da se nhu ban rang nha khoa benh vien cung con hay'.split())
    bi = Counter()
    for p in hit:
        w = [x for x in p['_f'].split() if len(x) > 1 and not x.isdigit()]
        for i in range(len(w) - 1):
            if w[i] not in STOP and w[i + 1] not in STOP:
                bi[w[i] + ' ' + w[i + 1]] += 1
    top = sorted(hit, key=lambda p: -p['_s'])[:a.top]
    viral = sorted([p for p in hit if p['_s'] >= 20], key=lambda p: -p['_x'])[:10]

    def pjson(p):
        return {'url': p['post_url'], 'page': p['_name'], 'loai': LOAI.get(p['_loai'], p['_loai']), 'time': p['time'][:16],
                'type': p['type'], 'reactions': p['reactions'], 'comments': p['comments'], 'shares': p['shares'],
                'views': p['views'], 'score': p['_s'], 'x_page': p['_x'], 'angles': [aname[k] for k in p['_ang']],
                'kw': p['_kw'], 'text': p['text'][:900]}

    stamp = f'{now:%Y%m%d}'
    slug = a.topic or re.sub(r'\s+', '-', fold(a.kw))[:30]
    out = os.path.join(DATA, 'reports', f'{stamp}_{slug}')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    srcs_scanned = len({p['page_url'] for p in cur})
    last = {}
    for p in allp:
        k = p['page_url']
        last[k] = max(last.get(k, ''), p.get('collected_at') or '')
    res = {'topic': tname, 'spec': spec, 'days': a.days, 'from': t_from.isoformat()[:10], 'to': now.isoformat()[:10],
           'pages_scanned': srcs_scanned, 'posts_scanned': len(cur), 'posts_hit': len(hit), 'posts_hit_prev': len(hit_prev),
           'eng_hit': sum(p['_s'] for p in hit), 'eng_hit_prev': sum(score(p) for p in hit_prev),
           'oldest_collect': min(last.values()) if last else None, 'newest_collect': max(last.values()) if last else None,
           'angles': ang_rows, 'pages_by_posts': by_n[:15], 'pages_by_eng': by_e[:15], 'by_loai': loai_rows,
           'weeks': weeks, 'kw': kwc.most_common(15), 'bigrams': bi.most_common(20), 'types': typ.most_common(),
           'top_posts': [pjson(p) for p in top], 'viral': [pjson(p) for p in viral], 'mmh': mmh}
    json.dump(res, open(out + '.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

    def chg(a_, b_):
        return '—' if not b_ else f'{(a_ - b_) / b_ * 100:+.0f}%'
    L = [f'# FB Pulse — {tname}', '',
         f'Khoảng {res["from"]} → {res["to"]} ({a.days} ngày) · chuyên khoa: {spec or "mọi"} · đã quét {srcs_scanned} trang, {len(cur)} bài · '
         f'dữ liệu lấy {(res["oldest_collect"] or "")[:10]} → {(res["newest_collect"] or "")[:10]}', '',
         f'**{len(hit)} bài khớp chủ đề** ({chg(len(hit), len(hit_prev))} so với {a.days} ngày trước) · '
         f'tổng điểm tương tác {res["eng_hit"]:,} ({chg(res["eng_hit"], res["eng_hit_prev"])})', '',
         'Điểm tương tác = cảm xúc + 2 × bình luận + 3 × chia sẻ (+ lượt xem video / 100). "× trang" = gấp bao nhiêu lần bài thường của chính trang đó.', '',
         '## Nhóm nội dung (xếp theo tổng tương tác)', '', '| Nhóm | Bài | Tổng tương tác | TB / bài |', '|---|---:|---:|---:|']
    L += [f"| {r['name']} | {r['posts']} | {r['eng']:,} | {r['eng_per_post']:,} |" for r in ang_rows]
    L += ['', '## Bài hot nhất', '', '| # | Trang | Ngày | Loại | Cảm xúc · BL · Chia sẻ | Điểm | × trang | Nhóm | Nội dung |', '|---:|---|---|---|---|---:|---:|---|---|']
    for i, p in enumerate(top[:15], 1):
        L.append(f"| {i} | {p['_name']} | {p['time'][:10]} | {p['type']} | {p['reactions']} · {p['comments']} · {p['shares']} | "
                 f"{p['_s']:,} | {p['_x']} | {', '.join(aname[k] for k in p['_ang'])} | [{p['text'][:90].replace('|', ' ').replace(chr(10), ' ')}…]({p['post_url']}) |")
    if viral:
        L += ['', '## Bài vượt trội so với chính trang (≥ 20 điểm)', '']
        L += [f"- {p['_name']}: ×{p['_x']} ({p['_s']} điểm) — [{p['text'][:80].replace(chr(10), ' ')}…]({p['post_url']})" for p in viral]
    L += ['', '## Trang đăng nhiều nhất về chủ đề', '', '| Trang | Loại | Khu vực | Bài chủ đề | % bài của trang | Tổng tương tác |', '|---|---|---|---:|---:|---:|']
    L += [f"| [{r['name']}]({r['url']}) | {r['loai']} | {r['kv']} | {r['n']} | {r['share']}% | {r['eng']:,} |" for r in by_n[:10]]
    L += ['', '## Trang có tương tác cao nhất', '']
    L += [f"- [{r['name']}]({r['url']}): {r['eng']:,} điểm / {r['n']} bài" for r in by_e[:10]]
    L += ['', '## Theo loại nguồn', '', '| Loại | Trang | Bài | Tổng tương tác |', '|---|---:|---:|---:|']
    L += [f"| {r['loai']} | {r['pages']} | {r['posts']} | {r['eng']:,} |" for r in loai_rows]
    L += ['', '## Theo tuần (bài khớp chủ đề)', '', ' · '.join(f'tuần {k}: {v}' for k, v in weeks) or '—',
          '', '## Từ khoá chủ đề hay gặp', '', ', '.join(f'{k} ({v})' for k, v in kwc.most_common(15)) or '—',
          '', '## Cụm từ hay gặp', '', ', '.join(f'{k} ({v})' for k, v in bi.most_common(20)) or '—',
          '', '## Hình thức bài', '', ', '.join(f'{k}: {v}' for k, v in typ.most_common()) or '—']
    if mmh:
        L += ['', '## Nhóm sản phẩm MMH liên quan', '', ', '.join(mmh)]
    open(out + '.md', 'w', encoding='utf-8').write('\n'.join(L) + '\n')

    if a.xlsx:
        try:
            from openpyxl import Workbook
            from openpyxl.styles import Font, PatternFill
        except ImportError:
            print('Không có openpyxl — bỏ qua Excel')
        else:
            wb = Workbook()
            hdr = Font(bold=True, color='FFFFFF', name='Aptos')
            fill = PatternFill('solid', fgColor='2C4A5E')

            def sheet(name, head, rows, first=False):
                ws = wb.active if first else wb.create_sheet()
                ws.title = name
                ws.append(head)
                for c in ws[1]:
                    c.font, c.fill = hdr, fill
                for r in rows:
                    ws.append(r)
                for i, h in enumerate(head, 1):
                    ws.column_dimensions[ws.cell(1, i).column_letter].width = 14 if len(h) < 14 else len(h) + 2
                ws.freeze_panes = 'A2'
            sheet('Nhóm nội dung', ['Nhóm', 'Bài', 'Tổng tương tác', 'TB / bài'],
                  [[r['name'], r['posts'], r['eng'], r['eng_per_post']] for r in ang_rows], True)
            sheet('Bài', ['Trang', 'Loại nguồn', 'Ngày', 'Hình thức', 'Cảm xúc', 'Bình luận', 'Chia sẻ', 'Lượt xem', 'Điểm', '× trang', 'Nhóm', 'Từ khoá', 'Nội dung', 'Link'],
                  [[p['_name'], LOAI.get(p['_loai'], p['_loai']), p['time'][:10], p['type'], p['reactions'], p['comments'], p['shares'], p['views'],
                    p['_s'], p['_x'], ', '.join(aname[k] for k in p['_ang']), ', '.join(p['_kw']), p['text'][:1000], p['post_url']]
                   for p in sorted(hit, key=lambda q: -q['_s'])])
            sheet('Trang', ['Trang', 'Loại', 'Khu vực', 'Bài chủ đề', '% bài của trang', 'Tổng tương tác', 'Link'],
                  [[r['name'], r['loai'], r['kv'], r['n'], r['share'], r['eng'], r['url']] for r in by_n])
            sheet('Loại nguồn', ['Loại', 'Trang', 'Bài', 'Tổng tương tác'], [[r['loai'], r['pages'], r['posts'], r['eng']] for r in loai_rows])
            wb.save(out + '.xlsx')
    print('\n'.join(L[:6]))
    print('\nBáo cáo:', out + '.md', '·', out + '.json' + (' · ' + out + '.xlsx' if a.xlsx else ''))
    if not hit:
        print('Không có bài khớp. Kiểm: sources.csv có nguồn đúng chuyên khoa? Dữ liệu đã lấy trong khoảng ngày chưa?')


def cmd_rules(a):
    cfg = json.load(open(TOPICS, encoding='utf-8'))
    T = [(t['name'], kw_re(t['kw'])) for t in cfg['topics'].values()]
    A = [(v['name'], kw_re(v['kw'])) for k, v in cfg['angles'].items() if not k.startswith('_')]
    out = []
    for p in load_posts().values():
        f = fold(p.get('text'))
        out.append({'u': p['post_url'], 'tp': ', '.join(n for n, r in T if r and r.search(f)), 'an': ', '.join(n for n, r in A if r and r.search(f))})
    fp = os.path.join(DATA, 'labels_rules.json')
    json.dump(out, open(fp, 'w', encoding='utf-8'), ensure_ascii=False)
    print(len(out), 'bài ⇒', fp, '·', sum(1 for x in out if x['tp']), 'bài có chủ đề')


JUNK = re.compile(r'&quot;|\\$|facebook\.com/(policy\.php|public$|messages|v\d+(\.\d+)?|\d+_\d+|CongThongTin|Chidoan|ivf\.|vthealthcare|AcademyEyeSmart|sharer|watch)', re.I)


def cmd_pages_build(a):
    """research/fb/pages_found.json (+ pages_extra.json) ⇒ pages_rows.json (gửi Sheet) + pages_list.md (xem)."""
    import html as H
    F = json.load(open(os.path.join(DATA, 'pages_found.json'), encoding='utf-8'))
    try:
        X = json.load(open(os.path.join(DATA, 'pages_extra.json'), encoding='utf-8'))
    except FileNotFoundError:
        X = []
    FL = {'mat': 'Nhãn khoa', 'nha': 'Nha khoa'}
    BPICK = {}   # tools/fb/brands.json ▸ pick: trang chọn tay cho hãng / sàn
    try:
        for x in json.load(open(os.path.join(ROOT, 'tools', 'fb', 'brands.json'), encoding='utf-8'))['list']:
            BPICK.update(x.get('pick') or {})
    except (FileNotFoundError, OSError):
        pass
    by = {}
    def pri(h):
        c = h['cat']
        if c == 'hoi': return 1
        if c == 'bv_cong_lap' and re.search(r'Trung ương|TP\. Hồ Chí Minh|Mắt Hà Nội$', h['n']): return 1
        return {'chuoi': 2, 'khoa': 2, 'bv_tu_nhan': 2, 'qt': 3, 'hang': 2, 'san': 2}.get(c, 3)
    for h in F['list']:
        fbs = [f for f in h['fb'] if not JUNK.search(f['url']) and not ('/groups/' in f['url'] and h['cat'] != 'hoi')
               and not ((f.get('og') or {}).get('st', 200) >= 400)]
        for f in fbs: f['url'] = f['url'].rstrip('.')
        pk = (BPICK.get(h['id']) if h['id'] in BPICK else None)
        if pk is not None:   # trang chọn tay giữ nguyên dù lượt dò sau không ra (tìm web hay bị giới hạn)
            fbs = [f for f in fbs if f['url'] in pk] + [{'url': u, 'via': 'chọn tay', 'og': {}} for u in pk if u not in {f['url'] for f in fbs}]
        web = [f for f in fbs if f['via'].startswith('website')]
        if any(not re.search(r'/\d+$', f['url']) for f in web): web = [f for f in web if not re.search(r'/\d+$', f['url'])]
        use = (web or fbs)[:2 if web else (2 if pk else 1)]
        for f in use:
            k = f['url'].lower()
            ok = f['via'].startswith('website')
            whole = h['cat'] == 'khoa'
            note = ('Trang chung của bệnh viện (khoa chưa có trang riêng)' if whole else '') if ok else 'Tìm qua web — mở trang kiểm tra rồi đổi Theo dõi = Có'
            if h.get('why'): note = ' · '.join(x for x in [h['why'], note] if x)
            r = by.get(k)
            if r:
                if h['n'] not in r[2]: r[2] += ' · ' + h['n']
                if FL[h['field']] not in r[4]: r[4] += ', ' + FL[h['field']]
                r[7] = min(r[7], pri(h))
                continue
            by[k] = [f['url'], H.unescape((f.get('og') or {}).get('title', '')), h['n'], h.get('country') or 'Việt Nam', FL[h['field']],
                     'bv_cong_lap' if whole else h['cat'], h.get('p', ''), pri(h), f['via'], (f.get('og') or {}).get('fol', ''), 'Có' if ok else 'Chờ xác nhận', note]
    for r in X:
        r = list(r); r[4] = FL.get(r[4], r[4])
        by.setdefault(r[0].lower(), r)
    rows = sorted(by.values(), key=lambda r: (r[10] != 'Có', r[4], r[7], r[2]))
    json.dump(rows, open(os.path.join(DATA, 'pages_rows.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    miss = [h['n'] for h in F['list'] if not any(r[2].find(h['n']) >= 0 for r in rows)]
    L = ['# FB Pulse — danh sách trang', '', f'{sum(1 for r in rows if r[10] == "Có")} trang đọc ngay · {sum(1 for r in rows if r[10] != "Có")} chờ xác nhận · {len(miss)} cơ sở chưa tìm được trang', '',
         '| Theo dõi | Lĩnh vực | Loại | Cơ sở | Link page | Nguồn | Ghi chú |', '|---|---|---|---|---|---|---|']
    L += [f'| {r[10]} | {r[4]} | {LOAI.get(r[5], r[5])} | {r[2]} | {r[0]} | {r[8]} | {r[11]} |' for r in rows]
    L += ['', '## Chưa tìm được trang', ''] + ['- ' + n for n in miss]
    open(os.path.join(DATA, 'pages_list.md'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')
    print(len(rows), 'trang ⇒ pages_rows.json ·', len(miss), 'cơ sở chưa có trang')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest='cmd', required=True)
    sp.add_parser('init').set_defaults(fn=cmd_init)
    sp.add_parser('topics').set_defaults(fn=cmd_topics)
    sp.add_parser('discover').set_defaults(fn=cmd_discover)
    sp.add_parser('rules').set_defaults(fn=cmd_rules)
    sp.add_parser('pages-build').set_defaults(fn=cmd_pages_build)
    p = sp.add_parser('apify')
    p.add_argument('--spec', choices=['nha', 'mat'])
    p.add_argument('--days', type=int, default=30)
    p.add_argument('--max-per-page', type=int, default=60)
    p.add_argument('--only')
    p.add_argument('--actor', default='apify~facebook-posts-scraper')
    p.add_argument('--wait', type=int, default=20, help='phút chờ tối đa')
    p.add_argument('--dry', action='store_true')
    p.set_defaults(fn=cmd_apify)
    p = sp.add_parser('ingest')
    p.add_argument('files', nargs='+')
    p.set_defaults(fn=cmd_ingest)
    p = sp.add_parser('analyze')
    p.add_argument('--topic')
    p.add_argument('--kw')
    p.add_argument('--days', type=int, default=30)
    p.add_argument('--spec', choices=['nha', 'mat'])
    p.add_argument('--type', help='lọc loai_nguon')
    p.add_argument('--top', type=int, default=40)
    p.add_argument('--xlsx', action='store_true')
    p.set_defaults(fn=cmd_analyze)
    a = ap.parse_args()
    a.fn(a)


if __name__ == '__main__':
    main()
