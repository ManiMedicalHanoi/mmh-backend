"""Thử phần nối ChatGPT với máy chủ giả: 504, rớt kết nối, trang chặn HTML, 429 rồi mới có người nhập mã. Không đụng phiên thật. Chạy: python3 thu/thu_noi.py"""
import http.server, json, os, subprocess, sys, tempfile, threading, time, base64
G = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'scripts', 'gpt.py'); LOI = []
j = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
han = int(time.time()) + 3600; ID = '.'.join([j({'alg': 'none'}), j({'email': 'thu@example.com', 'exp': han, 'https://api.openai.com/auth': {'chatgpt_account_id': 'acc-1', 'chatgpt_user_id': 'u1', 'chatgpt_plan_type': 'plus'}}), 'x'])
class H(http.server.BaseHTTPRequestHandler):
    kich, dem, bieu = [], 0, None
    def log_message(s, *a): pass
    def tra(s, m, d, loai='application/json'):
        b = d.encode() if isinstance(d, str) else json.dumps(d).encode(); s.send_response(m); s.send_header('Content-Type', loai); s.send_header('Content-Length', str(len(b))); s.end_headers(); s.wfile.write(b)
    def do_POST(s):
        t = s.rfile.read(int(s.headers['Content-Length'])).decode()
        if s.path.endswith('/usercode'): return s.tra(200, {'device_auth_id': 'd1', 'user_code': 'ABCD-EFGHI', 'interval': '3'})
        if s.path == '/oauth/token': H.bieu = t; return s.tra(200, {'id_token': ID, 'access_token': ID, 'refresh_token': 'r1'})
        k = H.kich[min(H.dem, len(H.kich) - 1)]; H.dem += 1
        if k == 'rot': s.connection.close(); return
        if k == 'html': return s.tra(403, '<html>Just a moment</html>', 'text/html')
        if k == 'ok': return s.tra(200, {'authorization_code': 'c1', 'code_challenge': 'cc', 'code_verifier': 'vv'})
        s.tra(k, {'error': {'code': 'x'}} if k != 504 else '<html>504 Gateway Timeout</html>')
S = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=S.serve_forever, daemon=True).start()
def chay(ten, kich, mong, co_phien):
    with tempfile.TemporaryDirectory() as t:
        H.kich, H.dem, H.bieu = kich, 0, None; E = {**os.environ, 'GPT_ISS': f'http://127.0.0.1:{S.server_port}', 'TMPDIR': t, 'CODEX_HOME': os.path.join(t, 'codex')}; os.makedirs(E['CODEX_HOME']); r = lambda *a: subprocess.run([sys.executable, G, *a], env=E, capture_output=True, text=True, timeout=90)
        a = r('noi').stdout; b = r('noi').stdout; k = r('doi').stdout.strip(); f = os.path.join(E['CODEX_HOME'], 'auth.json'); co = os.path.exists(f); dung = 'ABCD-EFGHI' in a and a == b and mong in k and co == co_phien and (not co or (oct(os.stat(f).st_mode)[-3:] == '600' and json.load(open(f))['tokens']['account_id'] == 'acc-1' and 'code_verifier=vv' in H.bieu))
        print('ĐẠT ' if dung else 'HỎNG', ten, '⇒', k); LOI.extend([] if dung else [ten])
chay('504, rớt mạng, trang chặn rồi mới có người nhập', [404, 504, 'rot', 'html', 403, 'ok'], 'Đã nối ChatGPT', True)
chay('mã bị từ chối', [404, 400], 'từ chối mã (400)', False)
sys.exit(1 if LOI else 0)
