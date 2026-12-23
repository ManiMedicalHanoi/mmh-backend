"""Dùng chung cho các bot Python gọi Claude (23/12/2026): khoá API, chọn model mạnh, chi phí ước tính, nhận ra lỗi hết hạn mức.

· key()/client(): bỏ khoảng trắng / xuống dòng thừa khi dán secret ANTHROPIC_API_KEY (ký tự thừa ⇒ thư viện báo "Illegal header value", bot không gọi được).
· pick(client, 'opus'): bản MỚI NHẤT của dòng model đó mà tài khoản dùng được (hỏi Models API) — không phải sửa code mỗi lần có bản mới.
· usd(model, usage): USD ước tính theo bảng giá công bố của từng dòng.
· limit(e): câu lỗi nếu tài khoản hết credit / chạm giới hạn chi tiêu ⇒ bot dừng cả lượt, không ghi lỗi lên từng tài liệu.
"""
import os, re

PRICE = {'haiku': (0.10, 0.50, 0.01), 'sonnet': (2.0, 10.0, 0.10), 'opus': (4.0, 20.0, 0.20)}   # USD / 1 triệu token: vào · ra · đọc đệm (ghi đệm = 1,25 × vào)
_PICK = {}


def key(): return (os.environ.get('ANTHROPIC_API_KEY') or '').strip()


def client(**kw):
    import anthropic
    kw.setdefault('max_retries', 4)
    return anthropic.Anthropic(api_key=key(), **kw)


def family(model): return next((f for f in PRICE if f in str(model or '')), 'opus')


def pick(cl, fam):
    """'opus' | 'sonnet' | 'haiku' ⇒ mã bản mới nhất; chuỗi khác (đã là mã model) ⇒ giữ nguyên; không hỏi được ⇒ ''"""
    if fam not in PRICE: return fam
    if fam not in _PICK:
        try:
            L = [m for m in cl.models.list(limit=100) if re.fullmatch(r'claude-' + fam + r'-\d+(-\d+)?', m.id)]
            _PICK[fam] = max(L, key=lambda m: m.created_at).id if L else ''
        except Exception as e:
            print('Không hỏi được danh sách model:', type(e).__name__, flush=True); return ''
    return _PICK[fam]


def usd(model, u):
    pi, po, pc = PRICE[family(model)]
    g = lambda k: getattr(u, k, 0) or 0
    return (g('input_tokens') * pi + g('cache_creation_input_tokens') * pi * 1.25 + g('cache_read_input_tokens') * pc + g('output_tokens') * po) / 1e6


def limit(e):
    s = str(getattr(e, 'message', '') or e)
    return s[:200] if re.search(r'usage limits?|credit balance', s, re.I) else ''
