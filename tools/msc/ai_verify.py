#!/usr/bin/env python3
"""CỔNG CLAUDE CHO DÒNG DANH MỤC HÀNG HÓA (01/12/2026, người dùng: "chắc chắn gói gửi đi có đúng sản phẩm MMH đang phân phối").

tender-info botText op=aiq ⇒ tài liệu có dòng danh mục ứng viên (MMH_WatchText.gs v1.5 wteScan_: dòng, tiêu đề phần / lô, dòng trước / sau, nhóm gợi ý)
⇒ Claude Haiku đọc theo sổ tay tools/msc/ai/so-tay-san-pham-mmh.md (system prompt, có cache) ⇒ mỗi dòng: nhóm SP MMH | NONE + độ chắc high / medium / low
⇒ botText op=aiput. Máy chủ chỉ gửi email dòng high / medium.
Biến môi trường: WT_BOT_KEY · ANTHROPIC_API_KEY · AI_MIN (phút, mặc định 20) · AI_N (tài liệu / lần hỏi, 20) · AI_DRY=1 (không ghi máy chủ, in kết quả)
AI_SAMPLE=<số dòng> ⇒ chỉ in các dòng Claude đã xét (botText op=aisample), mỗi dòng "SAMPLE\t<json>" — để người dùng đánh dấu đúng / sai
"""
import os, sys, json, time, pathlib, urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = json.load(open(ROOT / 'backends.json', encoding='utf-8'))['tender-info']['url']
KEY = os.environ.get('WT_BOT_KEY', '')
MODEL = os.environ.get('AI_MODEL') or 'claude-haiku-5-5'
MINUTES = float(os.environ.get('AI_MIN') or 20)
N = int(os.environ.get('AI_N') or 20)
DRY = os.environ.get('AI_DRY') == '1'
HANDBOOK = (ROOT / 'tools/msc/ai/so-tay-san-pham-mmh.md').read_text(encoding='utf-8')
GROUPS = ['NK-TRAM-TAY', 'NK-TRAM-MAY', 'NK-TRAM-BIT', 'NK-MUI-KHOAN', 'NK-CHI', 'NK-COMPOSITE', 'NK-KEO-DAN', 'NK-TAY-TRANG',
          'MK-DAO', 'MK-CHI', 'MK-TROCAR', 'MK-KEP', 'MK-MOC-BE', 'NG-MANIPLER', 'NG-DAO', 'NG-KIM', 'NONE']
# USD / 1 triệu token (Claude Haiku 5.5, lời nhắc ≤ 100K): vào 0,10 · ra 0,50 · ghi cache 1,25× · đọc cache 0,1×
PRICE = {'in': 0.10, 'out': 0.50, 'cw': 0.125, 'cr': 0.01}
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
STAT = {'docs': 0, 'rows': 0, 'yes': 0, 'none': 0, 'low': 0, 'err': 0, 'usd': 0.0}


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


def ask(client, it):
    m = client.messages.create(
        model=MODEL, max_tokens=16000,
        system=[{'type': 'text', 'text': HANDBOOK, 'cache_control': {'type': 'ephemeral'}}],
        output_config={'format': {'type': 'json_schema', 'schema': SCHEMA}},
        messages=[{'role': 'user', 'content': prompt(it)}])
    u = m.usage
    tin = (u.input_tokens or 0); cw = getattr(u, 'cache_creation_input_tokens', 0) or 0; cr = getattr(u, 'cache_read_input_tokens', 0) or 0
    usd = (tin * PRICE['in'] + (m.usage.output_tokens or 0) * PRICE['out'] + cw * PRICE['cw'] + cr * PRICE['cr']) / 1e6
    base = {'usd': round(usd, 6), 'tin': tin + cw + cr, 'tout': m.usage.output_tokens or 0}
    if m.stop_reason == 'refusal': return dict(base, err='Claude từ chối trả lời')
    if m.stop_reason == 'max_tokens': return dict(base, err='trả lời bị cắt (max_tokens)')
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


def main():
    if not KEY: print('::error::Thiếu WT_BOT_KEY'); return 1
    if os.environ.get('AI_SAMPLE'):
        q = post({'action': 'botText', 'op': 'aisample', 'n': int(os.environ['AI_SAMPLE'])})
        if not q.get('ok'): print('::error::aisample', q.get('error')); return 1
        print('Đã xét:', q.get('total'), '· tháng', json.dumps(q.get('use'), ensure_ascii=False))
        for x in q.get('items') or []: print('SAMPLE\t' + json.dumps(x, ensure_ascii=False))
        return 0
    if not os.environ.get('ANTHROPIC_API_KEY'): print('Chưa có ANTHROPIC_API_KEY — bỏ qua bước Claude'); return 0
    import anthropic
    client = anthropic.Anthropic(max_retries=4)
    while time.time() - T0 < MINUTES * 60:
        q = post({'action': 'botText', 'op': 'aiq', 'n': N})
        if not q.get('ok'): print('::error::aiq', q.get('error')); return 1
        use = q.get('use') or {}
        print(f"Chờ Claude: {q.get('total')} tài liệu · tháng {use.get('m')}: {use.get('usd', 0):.3f} / {use.get('cap')} USD", flush=True)
        if q.get('over'): print('::warning::Đã chạm hạn mức tháng (WTE_AI_CAP) — dừng'); break
        L = q.get('items') or []
        if not L and q.get('busy'): time.sleep(20); continue   # luồng khác đang giữ khoá
        if not L: break
        for it in L:
            if time.time() - T0 > MINUTES * 60: break
            t1 = time.time()
            try: res = ask_split(client, it)
            except anthropic.APIStatusError as e:
                if e.status_code in (401, 403): print('::error::Khoá API không dùng được:', e.status_code); return 1
                res = {'err': f'API {e.status_code}'}
            except Exception as e: res = {'err': 'lỗi gọi Claude: ' + str(e)[:120]}
            STAT['docs'] += 1; STAT['usd'] += res.get('usd', 0)
            if res.get('err') and 'rows' not in res:
                STAT['err'] += 1
                if not res.get('usd'):   # lỗi mạng / máy chủ API ⇒ để lượt sau thử lại (máy chủ tự nhả chỗ sau 1 giờ)
                    print(f"  {it.get('bare')} · {it.get('name','')[:60]} · {res['err']}", flush=True); continue
            rows = res.get('rows') or []
            for r in rows:
                STAT['rows'] += 1
                if r.get('g') == 'NONE': STAT['none'] += 1
                elif r.get('c') == 'low': STAT['low'] += 1
                else: STAT['yes'] += 1
            body = {'action': 'botText', 'op': 'aiput', 'id': it['id'], 'model': MODEL, 'rows': rows,
                    'usd': res.get('usd', 0), 'tin': res.get('tin', 0), 'tout': res.get('tout', 0)}
            if res.get('err'): body['err'] = res['err']
            w = {'ok': True, 'yes': '(thử, không ghi)'} if DRY else post(body)
            yes = [r for r in rows if r.get('g') != 'NONE' and r.get('c') in ('high', 'medium')]
            print(f"  {it.get('bare')} · {it.get('name','')[:60]} · {len(rows)} dòng · đúng SP MMH {len(yes)} · {res.get('usd',0):.4f} USD · {w.get('yes') if w.get('ok') else w.get('error')} · {time.time()-t1:.0f}s", flush=True)
            if DRY:
                for r in rows: print('     ', r.get('i'), r.get('g'), r.get('c'), '|', r.get('it'), '|', r.get('w'))
    STAT['usd'] = round(STAT['usd'], 4)
    print('Kết quả Claude:', json.dumps(STAT, ensure_ascii=False))
    return 0


if __name__ == '__main__':
    sys.exit(main())
