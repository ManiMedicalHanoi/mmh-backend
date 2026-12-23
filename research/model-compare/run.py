"""So sánh chất lượng / tốc độ / chi phí giữa các dòng Claude trên dữ liệu công khai (tên hàng trúng thầu, lời nhắc podcast).
Chỉ đọc và in ra log: không gửi email, không ghi máy chủ, không sửa dữ liệu. Tự chọn bản mới nhất của từng dòng model."""
import json, os, sys, time, pathlib
from concurrent.futures import ThreadPoolExecutor
import anthropic
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'tools/msc'))
import ai_verify as V
PRICE = {'haiku': (0.10, 0.50), 'sonnet': (2, 10), 'opus': (4, 20)}   # USD / 1 triệu token
client = anthropic.Anthropic(api_key=os.environ['ANTHROPIC_API_KEY'].strip(), max_retries=4)   # khoá dán có thể thừa khoảng trắng / xuống dòng
ALL = list(client.models.list(limit=100))
M = {}
for fam in PRICE:
    c = sorted((m for m in ALL if m.id.startswith('claude-' + fam)), key=lambda m: m.created_at, reverse=True)
    M[fam] = c[0].id
    print('MODEL', fam, c[0].display_name, flush=True)


def call(fam, effort, system, user, schema, cache=False):
    t = time.time()
    sysb = [{'type': 'text', 'text': system}]
    if cache: sysb[0]['cache_control'] = {'type': 'ephemeral'}
    for k in range(2):
        with client.messages.stream(model=M[fam], max_tokens=64000, system=sysb, messages=[{'role': 'user', 'content': user}],
                                    output_config={'effort': effort, 'format': {'type': 'json_schema', 'schema': schema}}) as st:
            m = st.get_final_message()
        if m.stop_reason == 'end_turn': break
    u = m.usage; p = PRICE[fam]
    usd = (u.input_tokens * p[0] + (u.cache_creation_input_tokens or 0) * p[0] * 1.25 + (u.cache_read_input_tokens or 0) * p[0] * 0.1 + u.output_tokens * p[1]) / 1e6
    out = json.loads(''.join(b.text for b in m.content if b.type == 'text')) if m.stop_reason == 'end_turn' else None
    return {'stop': m.stop_reason, 'usd': round(usd, 4), 'sec': round(time.time() - t), 'tin': u.input_tokens, 'tout': u.output_tokens, 'out': out}


def tender(job):
    fam, k, rows = job
    it = {'pkg': 'Mua sắm vật tư y tế', 'inv': 'Nhiều bệnh viện (mỗi dòng ghi riêng)', 'kind': 'Danh mục hàng hóa', 'name': 'Bộ thử',
          'rows': [{'i': r['i'], 'line': r['line'], 'head': 'Bệnh viện: ' + r['hosp'], 'hint': r['hint']} for r in rows]}
    return ('TENDER', fam, k, call(fam, 'medium' if fam == 'haiku' else 'low', V.HANDBOOK, V.prompt(it), V.SCHEMA, True))


def pod(job):
    fam, f = job
    a = json.loads(f.read_text(encoding='utf-8'))
    return ('POD', fam, f.stem, call(fam, 'medium', a['system'], a['user'], a['schema']))


def safe(fn, job):
    try: return fn(job)
    except Exception as e: return ('ERR', str(job[0]), str(job[1])[:60], {'err': type(e).__name__ + ': ' + str(e)[:300]})


R = json.loads((HERE / 'rows.json').read_text(encoding='utf-8'))
J = [(pod, (f, p)) for p in sorted(HERE.glob('pod-*.json')) for f in PRICE] + [(tender, (f, k, R[k:k + 25])) for f in PRICE for k in range(0, len(R), 25)]
with ThreadPoolExecutor(8) as ex:
    for r in ex.map(lambda j: safe(*j), J): print('RESULT\t' + json.dumps(r, ensure_ascii=False), flush=True)
