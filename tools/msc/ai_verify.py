#!/usr/bin/env python3
"""CỔNG CLAUDE CHO DÒNG DANH MỤC HÀNG HÓA (01/12/2026, người dùng: "chắc chắn gói gửi đi có đúng sản phẩm MMH đang phân phối").

tender-info botText op=aiq ⇒ tài liệu có dòng danh mục ứng viên (MMH_WatchText.gs v1.5 wteScan_: dòng, tiêu đề phần / lô, dòng trước / sau, nhóm gợi ý)
⇒ Claude Haiku đọc theo sổ tay tools/msc/ai/so-tay-san-pham-mmh.md (system prompt, có cache) ⇒ mỗi dòng: nhóm SP MMH | NONE + độ chắc high / medium / low
⇒ botText op=aiput. Máy chủ chỉ gửi email dòng high / medium.
Biến môi trường: WT_BOT_KEY · ANTHROPIC_API_KEY · AI_MIN (phút, mặc định 20) · AI_N (tài liệu / lần hỏi, 40) · AI_DRY=1 (không ghi máy chủ, in kết quả)
23/12/2026 (người dùng duyệt phương án nâng chất lượng + tốc độ): xét 4 tài liệu CÙNG LÚC (AI_PAR); dòng model nhanh CHƯA CHẮC (low / medium, NONE không high)
được model mạnh hơn (AI_PRO, mặc định dòng opus bản mới nhất) xét lại, kết quả sau thay kết quả trước. Trần: AI_PRO_RUN USD / lượt, và ngừng xét lại khi hạn mức tháng còn < AI_PRO_KEEP USD
(bước lọc cơ bản luôn còn tiền chạy). AI_FOLLOW=1 ⇒ hết việc thì chờ rồi hỏi lại tới hết AI_MIN (chạy song song với bước đọc chữ: đọc xong tài liệu nào xét ngay tài liệu đó).
AI_SAMPLE=<số dòng> ⇒ chỉ in các dòng Claude đã xét (botText op=aisample), mỗi dòng "SAMPLE\t<json>" — để người dùng đánh dấu đúng / sai
"""
import os, sys, json, time, pathlib, threading, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools'))
import claude_api as CA   # noqa: E402
URL = json.load(open(ROOT / 'backends.json', encoding='utf-8'))['tender-info']['url']
KEY = os.environ.get('WT_BOT_KEY', '')
MODEL = os.environ.get('AI_MODEL') or 'claude-haiku-5-5'
MINUTES = float(os.environ.get('AI_MIN') or 20)
N = int(os.environ.get('AI_N') or 40)
DRY = os.environ.get('AI_DRY') == '1'
PAR = max(1, min(6, int(os.environ.get('AI_PAR') or 4)))
FOLLOW = os.environ.get('AI_FOLLOW') == '1'
PRO = os.environ.get('AI_PRO', 'opus')            # '' hoặc 0 = tắt bước xét lại
PRO_RUN = float(os.environ.get('AI_PRO_RUN') or 1.5)
PRO_KEEP = float(os.environ.get('AI_PRO_KEEP') or 6)
HANDBOOK = (ROOT / 'tools/msc/ai/so-tay-san-pham-mmh.md').read_text(encoding='utf-8')
GROUPS = ['NK-TRAM-TAY', 'NK-TRAM-MAY', 'NK-TRAM-BIT', 'NK-MUI-KHOAN', 'NK-CHI', 'NK-COMPOSITE', 'NK-KEO-DAN', 'NK-TAY-TRANG',
          'MK-DAO', 'MK-CHI', 'MK-TROCAR', 'MK-KEP', 'MK-MOC-BE', 'NG-MANIPLER', 'NG-DAO', 'NG-KIM', 'NONE']
SCHEMA = {
    'type': 'object', 'additionalProperties': False, 'required': ['rows'],
    'properties': {'rows': {'type': 'array', 'items': {
        'type': 'object', 'additionalProperties': False, 'required': ['i', 'g', 'c', 'it', 'w'],
        'properties': {
            'i': {'type': 'integer'},
            'g': {'type': 'string', 'enum': GROUPS},
            'c': {'type': 'string', 'enum': ['high', 'medium', 'low']},
            'it': {'type': 'string'},
            'w': {'type': 'string'}}}}}}
T0 = time.time()
STAT = {'docs': 0, 'rows': 0, 'yes': 0, 'none': 0, 'low': 0, 'err': 0, 'usd': 0.0, 'pro_rows': 0, 'pro_chg': 0, 'pro_usd': 0.0}
LK = threading.Lock()
PROST = {'model': '', 'on': False}
SEEN = set()
IDLE_MAX = int(os.environ.get('AI_IDLE') or 6)   # 28/12/2026: AI_FOLLOW hỏi 6 lần liền (≈ 12 phút) không có tài liệu ⇒ dừng (trước: hỏi đủ 35 phút dù không có gì đọc); bước "Claude xác minh" cuối job read vẫn vét phần đọc sau đó


def post(body, tries=3, timeout=330):
    data = json.dumps(dict({'key': KEY}, **body)).encode()
    err = None
    for i in range(tries):
        try:
            req = urllib.request.Request(URL, data=data, headers={'Content-Type': 'application/json'})
            return json.loads(urllib.request.urlopen(req, timeout=timeout).read().decode('utf-8', 'replace'))
        except Exception as e:
            err = e; time.sleep(8 * (i + 1))
    return {'ok': False, 'error': str(err)}


def prompt(it):
    L = ['Gói thầu: ' + (it.get('pkg') or '(không rõ)'), 'Chủ đầu tư: ' + (it.get('inv') or '(không rõ)'),
         'Tài liệu: ' + (it.get('kind') or '') + ' — ' + (it.get('name') or ''), '',
         'Các dòng cần phân loại (trả đúng 1 kết quả cho mỗi số i):']
    for r in it['rows']:
        L.append('')
        L.append(f"[i={r['i']}]")
        if r.get('head'): L.append('  Tiêu đề phần / lô: ' + r['head'])
        if r.get('prev'): L.append('  Dòng trước: ' + r['prev'])
        L.append('  DÒNG: ' + r['line'])
        if r.get('next'): L.append('  Dòng sau: ' + r['next'])
        if r.get('hint'): L.append('  Gợi ý từ khoá: ' + ', '.join(r['hint']))
    return '\n'.join(L)


def ask(client, it, model=None, effort='medium'):
    model = model or MODEL
    m = client.messages.create(
        model=model, max_tokens=16000,
        system=[{'type': 'text', 'text': HANDBOOK, 'cache_control': {'type': 'ephemeral'}}],
        output_config={'effort': effort, 'format': {'type': 'json_schema', 'schema': SCHEMA}},
        messages=[{'role': 'user', 'content': prompt(it)}])
    u = m.usage
    tin = (u.input_tokens or 0); cw = getattr(u, 'cache_creation_input_tokens', 0) or 0; cr = getattr(u, 'cache_read_input_tokens', 0) or 0
    base = {'usd': round(CA.usd(model, u), 6), 'tin': tin + cw + cr, 'tout': m.usage.output_tokens or 0}
    if m.stop_reason == 'refusal': return dict(base, err='Claude từ chối trả lời')
    if m.stop_reason == 'max_tokens': return dict(base, err='trả lời bị cắt (max_tokens)')
    if m.stop_reason != 'end_turn': return dict(base, err='trả lời dở: ' + str(m.stop_reason)[:40])
    txt = next((b.text for b in m.content if b.type == 'text'), '')
    try: rows = json.loads(txt).get('rows') or []
    except Exception as e: return dict(base, err='JSON lỗi: ' + str(e)[:80])
    return dict(base, rows=rows)


def ask_split(client, it, depth=0):
    """tài liệu nhiều dòng bị cắt (max_tokens) ⇒ chia đôi các dòng, hỏi lại, gộp kết quả"""
    res = ask(client, it)
    if res.get('err', '').startswith('trả lời bị cắt') and len(it['rows']) > 1 and depth < 3:
        h = len(it['rows']) // 2
        a = ask_split(client, dict(it, rows=it['rows'][:h]), depth + 1)
        b = ask_split(client, dict(it, rows=it['rows'][h:]), depth + 1)
        out = {k: round(res.get(k, 0) + a.get(k, 0) + b.get(k, 0), 6) for k in ('usd', 'tin', 'tout')}
        out['rows'] = (a.get('rows') or []) + (b.get('rows') or [])
        if a.get('err') or b.get('err'): out['err'] = a.get('err') or b.get('err')
        return out
    return res


def unsure(r): return r.get('c') != 'high'


def recheck(client, it, res):
    """model mạnh hơn xét lại các dòng chưa chắc; lỗi / từ chối ⇒ giữ kết quả đầu. Trả số dòng đã xét lại."""
    ids = {r['i'] for r in res.get('rows') or [] if unsure(r)}
    todo = [r for r in it['rows'] if r['i'] in ids]
    with LK:
        if not (PROST['on'] and todo) or STAT['pro_usd'] >= PRO_RUN: return 0
    try: r2 = ask(client, dict(it, rows=todo), PROST['model'], 'low')
    except Exception as e:
        if CA.limit(e): raise
        print('  (bỏ qua xét lại: ' + type(e).__name__ + ')', flush=True); return 0
    for k in ('usd', 'tin', 'tout'): res[k] = round(res.get(k, 0) + r2.get(k, 0), 6)
    new = {r['i']: r for r in r2.get('rows') or [] if r.get('i') in ids}
    sent = lambda r: r.get('g') if r.get('g') != 'NONE' and r.get('c') != 'low' else ''
    chg = sum(1 for r in res['rows'] if r['i'] in new and sent(r) != sent(new[r['i']]))
    res['rows'] = [new.get(r['i'], r) for r in res['rows']]
    with LK: STAT['pro_usd'] += r2.get('usd', 0); STAT['pro_rows'] += len(new); STAT['pro_chg'] += chg
    return len(new)


def main():
    if not KEY: print('::error::Thiếu WT_BOT_KEY'); return 1
    if os.environ.get('AI_SAMPLE'):
        q = post({'action': 'botText', 'op': 'aisample', 'n': int(os.environ['AI_SAMPLE'])})
        if not q.get('ok'): print('::error::aisample', q.get('error')); return 1
        print('Đã xét:', q.get('total'), '· tháng', json.dumps(q.get('use'), ensure_ascii=False))
        for x in q.get('items') or []: print('SAMPLE\t' + json.dumps(x, ensure_ascii=False))
        return 0
    if not CA.key(): print('Chưa có ANTHROPIC_API_KEY — bỏ qua bước Claude'); return 0
    import anthropic
    client = CA.client()
    if PRO not in ('', '0'): PROST['model'] = CA.pick(client, PRO)
    idle = 0
    while time.time() - T0 < MINUTES * 60:
        q = post({'action': 'botText', 'op': 'aiq', 'n': N})
        if not q.get('ok'): print('::error::aiq', q.get('error')); return 1
        use = q.get('use') or {}
        print(f"Chờ Claude: {q.get('total')} tài liệu · tháng {use.get('m')}: {use.get('usd', 0):.3f} / {use.get('cap')} USD", flush=True)
        if q.get('over'): print('::warning::Đã chạm hạn mức tháng (WTE_AI_CAP) — dừng'); break
        L = q.get('items') or []
        if not L and q.get('busy'): time.sleep(20); continue   # luồng khác đang giữ khoá
        L = [x for x in L if x['id'] not in SEEN]; SEEN.update(x['id'] for x in L)   # bộ nhớ đệm máy chủ chỉ giữ ~1.000 chỗ ⇒ có thể trả lại tài liệu vừa hỏi: mỗi lượt chỉ xét 1 lần
        if not L:
            idle += 1
            if FOLLOW and idle < IDLE_MAX and MINUTES * 60 - (time.time() - T0) > 120: time.sleep(100); continue   # bước đọc chữ đang chạy ⇒ chờ tài liệu mới
            break
        idle = 0
        PROST['on'] = bool(PROST['model']) and use.get('usd', 0) < (use.get('cap') or 0) - PRO_KEEP
        stop = []

        def work(it):
            if stop or time.time() - T0 > MINUTES * 60: return None   # hết giờ ⇒ để lượt sau (máy chủ nhả chỗ sau 1 giờ)
            t1 = time.time(); n2 = 0
            try:
                res = ask_split(client, it)
                if res.get('rows') and not res.get('err'): n2 = recheck(client, it, res)
            except anthropic.APIStatusError as e:
                if CA.limit(e): stop.append('Claude API lỗi, tài khoản đã chạm giới hạn chi tiêu: ' + CA.limit(e)); return None
                if e.status_code in (401, 403): stop.append(f'Claude API lỗi {e.status_code}: khoá không dùng được'); return None
                res = {'err': f'API {e.status_code}'}
            except Exception as e: res = {'err': 'lỗi gọi Claude: ' + type(e).__name__ + ' ' + str(e)[:80]}
            rows = res.get('rows') or []
            if res.get('err') and 'rows' not in res and not res.get('usd'): return it, res, rows, None, n2, time.time() - t1   # lỗi mạng / máy chủ API ⇒ không ghi, lượt sau thử lại
            body = {'action': 'botText', 'op': 'aiput', 'id': it['id'], 'model': MODEL + (' + ' + CA.family(PROST['model']) if n2 else ''), 'rows': rows,
                    'usd': res.get('usd', 0), 'tin': res.get('tin', 0), 'tout': res.get('tout', 0)}
            if res.get('err'): body['err'] = res['err']
            return it, res, rows, ({'ok': True, 'yes': '(thử, không ghi)'} if DRY else post(body)), n2, time.time() - t1

        with ThreadPoolExecutor(max_workers=PAR) as ex:
            for r in ex.map(work, L):
                if not r: continue
                it, res, rows, w, n2, sec = r
                STAT['docs'] += 1; STAT['usd'] += res.get('usd', 0)
                if res.get('err') and 'rows' not in res: STAT['err'] += 1
                if w is None: print(f"  {it.get('bare')} · {it.get('name','')[:60]} · {res['err']}", flush=True); continue
                for x in rows:
                    STAT['rows'] += 1
                    if x.get('g') == 'NONE': STAT['none'] += 1
                    elif x.get('c') == 'low': STAT['low'] += 1
                    else: STAT['yes'] += 1
                yes = [x for x in rows if x.get('g') != 'NONE' and x.get('c') in ('high', 'medium')]
                print(f"  {it.get('bare')} · {it.get('name','')[:60]} · {len(rows)} dòng (xét lại {n2}) · đúng SP MMH {len(yes)} · {res.get('usd',0):.4f} USD · {w.get('yes') if w.get('ok') else w.get('error')} · {sec:.0f}s", flush=True)
                if DRY:
                    for x in rows: print('     ', x.get('i'), x.get('g'), x.get('c'), '|', x.get('it'), '|', x.get('w'))
        if stop: print('::error::' + stop[0]); return 1
    STAT['usd'] = round(STAT['usd'], 4); STAT['pro_usd'] = round(STAT['pro_usd'], 4)
    print('Kết quả Claude:', json.dumps(STAT, ensure_ascii=False))
    return 0


if __name__ == '__main__':
    sys.exit(main())
