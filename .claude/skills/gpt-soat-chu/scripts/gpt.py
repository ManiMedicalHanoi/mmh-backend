#!/usr/bin/env python3
"""Nhờ ChatGPT viết câu chữ và đề xuất cách trình bày, chạy ngay trong phiên Claude (cloud hoặc máy tính), dùng gói ChatGPT của người dùng qua Codex CLI. Không cần khoá API.

  gpt.py kiem                       đã nối ChatGPT chưa; đang chờ mã thì báo mã nào, dùng được tới mấy giờ
  gpt.py noi [--moi]                cài Codex CLI nếu thiếu, xin mã, in đường dẫn + mã + giờ hết hạn, phần chờ chạy ngầm (mã cũ còn hạn thì in lại, --moi: bỏ mã cũ)
  gpt.py doi                        đứng chờ tới khi nối xong hoặc mã hết hạn (chạy nền để được báo ngay)
  gpt.py bo-cuc <đề-bài.md> [--loai app|slide|email|bai-dang|bao-cao] [--ra tệp] [--dan "góp ý"]
                                    TRƯỚC khi dựng: thông điệp chính, thứ tự các phần, chữ của từng phần, cách trình bày; ghi <ra>.json và <ra>.md
  gpt.py xem <ảnh.png> [ảnh2.png …] [--boi-canh tệp.md] [--dan "góp ý"] [--ra tệp]
                                    SAU khi dựng: ChatGPT nhìn ảnh chụp màn hình hoặc slide, chỉ ra chỗ khó đọc, câu chữ nên đổi
  gpt.py soat <vào> [--che-so] [--ra tệp] [--boi-canh tệp.md] [--dan "góp ý"] [--loc "Tổng quan"] [--lo 80]
                                    <vào>: .xlsx (cột Mã · Nằm ở · Chữ hiện tại), .json ([{id, o, chu}]) hoặc .txt (mỗi dòng một câu)
                                    --che-so: thay mọi con số bằng ký hiệu trước khi gửi, nhận về thì điền lại (chữ có doanh số, giá)
                                    soát theo lô, lô đầu chốt thuật ngữ rồi áp dụng cho các lô sau; máy kiểm từng câu; ghi <ra>.json và <ra>.xlsx
  gpt.py hoi <đề-bài.md> [--ra tệp]  một câu hỏi tự do (bố cục nội dung, bài đăng, email), in câu trả lời
  gpt.py de-bai <vào> …             chỉ in đề bài để dán tay vào ChatGPT;  gpt.py nhan <vào> <trả-lời.txt>: nhận câu trả lời đã dán về

Máy KHÔNG gửi gì ngoài câu chữ và tệp bối cảnh bạn chỉ định. Không gửi giá, doanh số, tên khách hàng, tài liệu mật."""
import sys, os, re, json, shutil, subprocess, tempfile, time, base64, datetime, urllib.request, urllib.error, urllib.parse

CHO = os.path.join(tempfile.gettempdir(), 'gpt_soat_chu_cho_ma.json')      # mã đang chờ; chỉ chủ máy đọc được
ISS = os.environ.get('GPT_ISS', 'https://auth.openai.com'); UNG_DUNG = 'app_EMoamEEZ73f0CkXaXp7hrann'      # mã ứng dụng công khai của Codex CLI
_pc = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'references', 'phong-cach.md')
PHONG_CACH = open(_pc, encoding='utf-8').read().strip() if os.path.exists(_pc) else ''      # quy tắc diễn đạt người dùng đã chốt, luôn gửi kèm
CAM = ['trọng điểm', 'tốt nhất', 'số một', 'hàng đầu', 'hoàn hảo', 'tuyệt đối', 'đột phá', 'vượt trội', 'không chỉ', 'giữ khách']
SCHEMA = {'type': 'object', 'additionalProperties': False, 'required': ['thuat_ngu', 'cau'], 'properties': {
    'thuat_ngu': {'type': 'array', 'items': {'type': 'object', 'additionalProperties': False, 'required': ['khai_niem', 'dung', 'khong_dung'], 'properties': {'khai_niem': {'type': 'string'}, 'dung': {'type': 'string'}, 'khong_dung': {'type': 'string'}}}},
    'cau': {'type': 'array', 'items': {'type': 'object', 'additionalProperties': False, 'required': ['id', 'moi', 'ly_do'], 'properties': {'id': {'type': 'string'}, 'moi': {'type': 'string'}, 'ly_do': {'type': 'string'}}}}}}


BO_CUC = {'type': 'object', 'additionalProperties': False, 'required': ['thong_dip', 'khoi', 'nen_bo', 'can_hoi'], 'properties': {
    'thong_dip': {'type': 'string'},
    'khoi': {'type': 'array', 'items': {'type': 'object', 'additionalProperties': False, 'required': ['tieu_de', 'chu', 'trinh_bay', 'ly_do'], 'properties': {'tieu_de': {'type': 'string'}, 'chu': {'type': 'array', 'items': {'type': 'string'}}, 'trinh_bay': {'type': 'string'}, 'ly_do': {'type': 'string'}}}},
    'nen_bo': {'type': 'array', 'items': {'type': 'string'}}, 'can_hoi': {'type': 'array', 'items': {'type': 'string'}}}}
XEM = {'type': 'object', 'additionalProperties': False, 'required': ['tom_tat', 'trinh_bay', 'cau_chu'], 'properties': {
    'tom_tat': {'type': 'string'},
    'trinh_bay': {'type': 'array', 'items': {'type': 'object', 'additionalProperties': False, 'required': ['o_dau', 'van_de', 'sua', 'muc'], 'properties': {'o_dau': {'type': 'string'}, 'van_de': {'type': 'string'}, 'sua': {'type': 'string'}, 'muc': {'type': 'string', 'enum': ['nặng', 'vừa', 'nhẹ']}}}},
    'cau_chu': {'type': 'array', 'items': {'type': 'object', 'additionalProperties': False, 'required': ['cu', 'moi', 'ly_do'], 'properties': {'cu': {'type': 'string'}, 'moi': {'type': 'string'}, 'ly_do': {'type': 'string'}}}}}}
LOAI = {
    'app': 'Màn hình ứng dụng nội bộ, đa số xem trên điện thoại. Mỗi "khoi" là một vùng trên màn hình, theo thứ tự từ trên xuống. Con số quan trọng nhất ở trên cùng, chi tiết chỉ hiện khi bấm. Nút tối đa 4 từ, tiêu đề tối đa 5 từ.',
    'slide': 'Bài trình bày. Mỗi "khoi" là một slide. Mỗi slide một ý; tiêu đề là câu kết luận đọc lên hiểu ngay, tối đa 14 từ; tối đa 4 dòng chữ, mỗi dòng tối đa 14 từ. "trinh_bay" nói rõ dùng hình gì: con số lớn, biểu đồ loại nào, bảng, ảnh sản phẩm, sơ đồ.',
    'email': 'Email công việc. Mỗi "khoi" là một đoạn hoặc một bảng. Câu đầu nói ngay việc chính và việc cần người nhận làm. Trang trọng, ngắn, không khách sáo dài.',
    'bai-dang': 'Bài đăng mạng xã hội cho bác sĩ. Văn phong học thuật, không quảng cáo, không thúc giục, không hứa hẹn kết quả điều trị. Mỗi "khoi" là một đoạn; đoạn đầu phải khiến bác sĩ muốn đọc tiếp.',
    'bao-cao': 'Báo cáo cho quản lý đọc nhanh. Kết luận trước, số liệu sau, việc cần làm cuối cùng. Mỗi "khoi" là một mục.'}


def sach(s): return re.sub(r'\x1b\[[0-9;]*m', '', s)


def kiem():
    if not shutil.which('codex'): return 'Chưa cài Codex CLI. Chạy: gpt.py noi'
    r = subprocess.run(['codex', 'login', 'status'], capture_output=True, text=True)
    if re.search(r'^\s*logged in\b', sach(r.stdout + '\n' + r.stderr), re.I | re.M): return None      # có thể có dòng cảnh báo đứng trước
    d = doc_cho(); t = d.get('tt')
    if t == 'cho' and con_cho(d): return f"Đang chờ người dùng nhập mã {d['ma']} (dùng được tới {gio(d['het'])} giờ Việt Nam)."
    if t: return {'cho': 'Mã đã hết hạn, chưa ai nhập' if d.get('het', 0) <= time.time() else 'Phần chờ mã đã tắt giữa chừng', 'het_han': 'Mã đã hết hạn, chưa ai nhập'}.get(t, 'Đăng nhập không xong: ' + str(d.get('loi', ''))) + '. Chạy: gpt.py noi'
    return 'Chưa đăng nhập ChatGPT. Chạy: gpt.py noi'


# ---- Nối ChatGPT bằng mã thiết bị. Tự chờ mã thay cho `codex login --device-auth`: lệnh đó gặp một nhịp mạng chập chờn (504, rớt kết nối) là thoát,
# người dùng nhập mã xong không còn ai nhận (30/12/2026). Ở đây lỗi tạm thời thì thử tiếp tới hết hạn. Lưu phiên đúng chỗ, đúng dạng Codex CLI đọc.
gio = lambda t: (datetime.datetime.fromtimestamp(t, datetime.timezone.utc) + datetime.timedelta(hours=7)).strftime('%H:%M')


def doc_cho():
    try: return json.load(open(CHO, encoding='utf-8'))
    except (OSError, ValueError): return {}


def ghi_kin(p, d):      # ghi trọn rồi mới thay, quyền 600
    os.makedirs(os.path.dirname(p), exist_ok=True); fd, t = tempfile.mkstemp(dir=os.path.dirname(p))      # mkstemp: 600
    with os.fdopen(fd, 'w', encoding='utf-8') as f: json.dump(d, f, ensure_ascii=False, indent=2)
    os.replace(t, p)


def con_cho(d):
    try: os.kill(int(d.get('pid', 0)) or -1, 0); return d['het'] > time.time()
    except (OSError, ValueError, KeyError): return False


def gui(duong, du_lieu, bieu_mau=False):      # => (mã trả lời, nội dung json hoặc None, chữ lỗi). Mã 0: không tới được máy chủ
    b = urllib.parse.urlencode(du_lieu).encode() if bieu_mau else json.dumps(du_lieu).encode()
    q = urllib.request.Request(ISS + duong, b, {'Content-Type': 'application/x-www-form-urlencoded' if bieu_mau else 'application/json', 'Accept': 'application/json', 'User-Agent': 'gpt-soat-chu/2.2'})
    try:
        with urllib.request.urlopen(q, timeout=25) as r: m, x = r.status, r.read().decode('utf-8', 'ignore')
    except urllib.error.HTTPError as e: m, x = e.code, e.read().decode('utf-8', 'ignore')
    except Exception as e: return 0, None, f'{type(e).__name__}: {e}'[:200]
    try: return m, json.loads(x), ''
    except ValueError: return m, None, f'HTTP {m}: ' + re.sub(r'<[^>]+>|\s+', ' ', x)[:120]


def noi(moi=False):
    k = kiem()
    if k is None: print('Đã nối ChatGPT.'); return
    if not shutil.which('codex'):
        r = subprocess.run(['npm', 'install', '-g', '@openai/codex'], capture_output=True, text=True)
        if r.returncode: sys.exit('Không cài được Codex CLI: ' + (r.stderr or r.stdout)[-600:])
    d = doc_cho()
    if moi or not con_cho(d) or d.get('tt') != 'cho' or d['het'] - time.time() < 240:
        if con_cho(d): os.kill(int(d['pid']), 15)
        for i in range(6):
            m, x, loi = gui('/api/accounts/deviceauth/usercode', {'client_id': UNG_DUNG})
            if m == 200 and x: break
            time.sleep(2 + i)
        else: sys.exit(f'Chưa lấy được mã ({loi or m}). Mạng của phiên có thể chặn auth.openai.com, chatgpt.com, api.openai.com.')
        d = {'tt': 'cho', 'ma': x.get('user_code') or x.get('usercode'), 'id': x['device_auth_id'], 'nhip': max(3, int(x.get('interval') or 5)), 'het': int(time.time()) + 895, 'pid': 0}; ghi_kin(CHO, d)
        d['pid'] = subprocess.Popen([sys.executable, os.path.abspath(__file__), 'cho-ma', d['ma']], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, stdin=subprocess.DEVNULL, start_new_session=True).pid
        if doc_cho().get('tt') == 'cho': ghi_kin(CHO, d)
    print(f"Mở {ISS}/codex/device\nĐăng nhập ChatGPT rồi nhập mã: {d['ma']}\nMã dùng được tới {gio(d['het'])} (giờ Việt Nam). Nhập xong: gpt.py kiem, hoặc chạy nền gpt.py doi để được báo ngay.")


def cho_ma(ma):      # chạy ngầm
    d = doc_cho(); ket = lambda **k: ghi_kin(CHO, {**d, 'pid': os.getpid(), **k}); loi = ''; hong = 0
    if d.get('ma') != ma: return
    while time.time() < d['het']:
        if doc_cho().get('ma') != ma: return      # đã xin mã khác
        m, x, e = gui('/api/accounts/deviceauth/token', {'device_auth_id': d['id'], 'user_code': ma})
        if m == 200 and x and x.get('authorization_code'): break
        if x is not None and m in (403, 404): hong = 0; time.sleep(d['nhip']); continue      # chưa ai nhập
        if x is not None and m in (400, 401, 410): return ket(tt='loi', loi=f'máy chủ ChatGPT từ chối mã ({m})')
        hong += 1; loi = e or f'HTTP {m}'; time.sleep(min(20, d['nhip'] + hong * 2))      # 5xx, 429, rớt mạng, trang chặn: thử lại
    else: return ket(tt='het_han', loi=loi)
    for i in range(4):
        m, t, e = gui('/oauth/token', {'grant_type': 'authorization_code', 'code': x['authorization_code'], 'redirect_uri': ISS + '/deviceauth/callback', 'client_id': UNG_DUNG, 'code_verifier': x['code_verifier']}, True)
        if m == 200 and t and t.get('access_token'): break
        if m in (400, 401, 403) and t is not None: return ket(tt='loi', loi=f'đổi mã lấy phiên bị từ chối ({m})')
        time.sleep(2 + i * 2)
    else: return ket(tt='loi', loi=f'đổi mã lấy phiên không xong ({e or m})')
    try: p = t['id_token'].split('.')[1]; tk = json.loads(base64.urlsafe_b64decode(p + '=' * (-len(p) % 4))).get('https://api.openai.com/auth', {}).get('chatgpt_account_id')
    except (ValueError, KeyError, IndexError): tk = None
    ghi_kin(os.path.join(os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex'), 'auth.json'), {'auth_mode': 'chatgpt', 'OPENAI_API_KEY': None, 'tokens': {'id_token': t['id_token'], 'access_token': t['access_token'], 'refresh_token': t['refresh_token'], 'account_id': tk},
        'last_refresh': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.%fZ')})
    ghi_kin(CHO, {'tt': 'xong', 'ma': ma, 'pid': 0, 'het': 0})


def doi():
    while True:
        k = kiem()
        if k is None: print('Đã nối ChatGPT.'); return
        if not k.startswith('Đang chờ'): print(k); return
        time.sleep(4)


def goi(de, schema=None, anh=()):
    """một lượt gọi ChatGPT trong thư mục rỗng: chỉ đọc, không vào mạng, không lưu phiên"""
    loi = kiem()
    if loi: sys.exit(loi)
    with tempfile.TemporaryDirectory() as t:
        L = ['codex', 'exec', '--ephemeral', '--skip-git-repo-check', '-s', 'read-only', '--web-search', 'disabled', '--color', 'never', '-o', 'tra-loi.txt']
        if schema:
            json.dump(schema, open(os.path.join(t, 'dang.json'), 'w')); L += ['--output-schema', 'dang.json']
        for a in anh: L += ['-i', os.path.abspath(a)]
        r = subprocess.run(L + ['-'], input=de, text=True, capture_output=True, cwd=t, timeout=900); f = os.path.join(t, 'tra-loi.txt')
        x = open(f, encoding='utf-8').read().strip() if os.path.exists(f) else ''
    if not x: sys.exit('ChatGPT không trả lời: ' + sach(r.stderr or r.stdout)[-1200:])
    return x


def doc(p):
    """⇒ [{id, o, chu}]"""
    e = os.path.splitext(p)[1].lower()
    if e == '.xlsx':
        import openpyxl
        V = list(openpyxl.load_workbook(p, read_only=True).worksheets[0].iter_rows(values_only=True)); H = [str(h or '').lower() for h in V[0]]
        c = lambda *k: next((i for i, h in enumerate(H) if any(x in h for x in k)), None); a, b, d = c('mã'), c('nằm ở', 'vị trí'), c('hiện tại')
        if d is None: sys.exit('File Excel cần cột "Chữ hiện tại".')
        return [{'id': str(r[a] if a is not None else n), 'o': str(r[b] or '') if b is not None else '', 'chu': str(r[d])} for n, r in enumerate(V[1:], 1) if r[d]]
    if e == '.json': return [x if isinstance(x, dict) and 'chu' in x else {'id': str(n), 'o': '', 'chu': x} for n, x in enumerate(json.load(open(p, encoding='utf-8')), 1)]
    return [{'id': str(n), 'o': '', 'chu': l.strip()} for n, l in enumerate(open(p, encoding='utf-8'), 1) if l.strip()]


def de_bai(L, boi='', dan='', tn=None):
    return f"""Bạn là biên tập viên giao diện tiếng Việt cho ứng dụng nội bộ của một công ty phân phối thiết bị y tế. Chỉ trả lời bằng văn bản theo đúng dạng yêu cầu, không chạy lệnh, không tạo tệp.

BỐI CẢNH
{boi.strip() or 'Người dùng là nhân viên kinh doanh phụ trách bệnh viện, đa số dùng điện thoại, không rành kỹ thuật.'}
{('GÓP Ý CỦA NGƯỜI ĐẶT HÀNG: ' + dan) if dan else ''}

{PHONG_CACH}

QUY TẮC
- Một khái niệm chỉ dùng một từ ở mọi câu.{' Thuật ngữ đã chốt ở dưới, phải dùng đúng.' if tn else ' Chốt bảng thuật ngữ trước rồi áp dụng.'}
- Ngắn, rõ, trang trọng. Nút tối đa 4 từ, tiêu đề tối đa 5 từ. Câu mới không dài hơn câu cũ quá 30 phần trăm.
- Giữ nguyên số lượng ký hiệu {{1}}, {{2}}, {{3}} trong từng câu: ứng dụng điền số hoặc tên vào đó. Được đổi vị trí.
- Giữ nguyên tên riêng: MANI, MMH, MMG, Sales, Tender Map, PDF, Excel, USD, VNĐ và chữ viết hoa hay viết thường ở đầu câu.
- Không đổi ý nghĩa, không thêm con số hay cam kết. Không quảng cáo, không biểu tượng cảm xúc, không dấu gạch dài. Không dùng: {', '.join(CAM)}.
- Câu đã ổn: trả lại đúng câu cũ, "ly_do" để rỗng. Câu có đổi: "ly_do" tối đa 12 từ.
{('THUẬT NGỮ ĐÃ CHỐT' + chr(10) + chr(10).join('- ' + x['khai_niem'] + ': dùng "' + x['dung'] + '"' + (', không dùng "' + x['khong_dung'] + '"' if x['khong_dung'] else '') for x in tn)) if tn else ''}

CÁC CÂU (id | nằm ở | câu hiện tại)
""" + '\n'.join(f"{x['id']} | {x['o']} | {x['chu']}" for x in L) + f"""

TRẢ VỀ một khối JSON: {{"thuat_ngu": [{{"khai_niem", "dung", "khong_dung"}}], "cau": [{{"id", "moi", "ly_do"}}]}}. Đủ {len(L)} câu, đúng id."""


def de_bo_cuc(de, loai='app', dan=''):
    return f"""Bạn là biên tập viên và người thiết kế nội dung tiếng Việt cho một công ty phân phối thiết bị y tế. Chỉ trả lời theo đúng dạng yêu cầu, không chạy lệnh, không tạo tệp.

LOẠI SẢN PHẨM
{LOAI.get(loai, 'Nội dung có chữ. Mỗi "khoi" là một phần, theo thứ tự người đọc gặp.')}

ĐỀ BÀI
{de.strip()}
{('GÓP Ý CỦA NGƯỜI ĐẶT HÀNG: ' + dan) if dan else ''}

{PHONG_CACH}

CÁCH LÀM
- Xác định người đọc cần biết gì đầu tiên và phải làm gì sau khi đọc. "thong_dip" là một câu nói đúng điều đó.
- Sắp xếp lại cho hợp lý, không bê nguyên thứ tự của đề bài. Gộp phần trùng ý, bỏ phần không giúp người đọc quyết định (ghi vào "nen_bo").
- "chu" là câu chữ hoàn chỉnh để đưa thẳng vào sản phẩm, không phải ghi chú. "trinh_bay" nói cách thể hiện cụ thể. "ly_do" tối đa 20 từ.
- Câu tự nhiên như người Việt viết trong công việc: chủ ngữ rõ, động từ cụ thể, không dịch từng chữ từ tiếng Anh, không câu cụt khó hiểu, không từ kêu.
- Một khái niệm chỉ dùng một từ. Không thêm số liệu, tên, cam kết ngoài đề bài; chỗ thiếu ghi {{{{cần bổ sung: ...}}}} và hỏi ở "can_hoi".
- Không biểu tượng cảm xúc, không dấu gạch dài. Không dùng: {', '.join(CAM)}."""


def de_xem(boi='', dan=''):
    return f"""Bạn là biên tập viên và người thiết kế giao diện tiếng Việt. Hãy xem các ảnh đính kèm (màn hình ứng dụng hoặc slide đã dựng) bằng con mắt của người dùng lần đầu mở ra. Chỉ trả lời theo đúng dạng yêu cầu, không chạy lệnh.

BỐI CẢNH
{boi.strip() or 'Người dùng là nhân sự một công ty phân phối thiết bị y tế, không rành kỹ thuật.'}
{('GÓP Ý CỦA NGƯỜI ĐẶT HÀNG: ' + dan) if dan else ''}

{PHONG_CACH}

CẦN TRẢ LỜI
- "tom_tat": trong 5 giây đầu người xem hiểu được gì, chưa hiểu gì. Tối đa 40 từ.
- "trinh_bay": tối đa 8 chỗ, chỗ nặng trước: thứ tự ưu tiên sai, chữ quá nhiều hoặc quá nhỏ, số quan trọng bị chìm, hình không rõ nghĩa, chỗ thừa. "sua" phải làm được ngay, nói cụ thể đổi gì thành gì.
- "cau_chu": câu trong ảnh nên đổi. "cu" chép đúng nguyên văn trong ảnh, "moi" không dài hơn quá 30 phần trăm, không đổi nghĩa, không đổi con số.
- Chỉ nói điều nhìn thấy trong ảnh. Không khen xã giao. Không dùng: {', '.join(CAM)}."""


def che(L):
    """thay con số bằng {n} trước khi gửi ⇒ (danh sách mới, bảng trả lại)"""
    B = {}; O = []
    for x in L:
        k = max([int(i) for i in re.findall(r'\{(\d+)\}', x['chu'])] or [0]); m = {}
        def f(t):
            nonlocal k
            if t.group(1): return t.group(0)
            k += 1; m['{%d}' % k] = t.group(0); return '{%d}' % k
        O.append({**x, 'chu': re.sub(r'(\{\d+\})|\d[\d.,/]*\d|\d', f, x['chu'])}); B[x['id']] = m
    return O, B


def soi(cu, moi):
    """lý do không dùng được câu mới; rỗng = đạt"""
    O = []; ph = lambda s: sorted(re.findall(r'\{\d+\}', s))
    if not moi.strip(): O.append('trống')
    if ph(cu) != ph(moi): O.append('mất hoặc thừa ký hiệu {n}')
    if len(moi) > len(cu) * 1.3 + 8: O.append('dài hơn câu cũ quá nhiều')
    for t in ('MANI', 'MMH', 'USD', 'PDF', 'Excel'):
        if t in cu and t not in moi: O.append('mất chữ ' + t)
    O += [f'có từ không dùng "{w}"' for w in CAM if w in moi.lower() and w not in cu.lower()]
    if cu.isascii() and cu.islower() and ' ' in cu and not moi.isascii(): O.append('câu gốc viết không dấu, có thể là chữ dùng để so khớp trong mã, đừng đổi')
    if re.search(r'[—–]|[\U0001F300-\U0001FAFF]', moi): O.append('có gạch dài hoặc biểu tượng')
    if re.findall(r'\d+', re.sub(r'\{\d+\}', '', moi)) != re.findall(r'\d+', re.sub(r'\{\d+\}', '', cu)): O.append('con số khác câu cũ')
    return O


def json_cua(x):
    m = re.search(r'\{.*\}', x, re.S)
    if not m: sys.exit('Không thấy khối JSON trong câu trả lời')
    return json.loads(m.group(0))


def gop(L, B, ra, bang={}, goc={}):
    """B = [câu trả lời từng lô]; ghi kết quả, chỉ nhận câu qua được bước kiểm"""
    X = {str(c['id']): c for b in B for c in b['cau']}; tn = [t for b in B for t in b.get('thuat_ngu', [])]; tn = list({t['khai_niem'].lower(): t for t in reversed(tn)}.values())[::-1]; R = []
    for x in L:
        c = X.get(x['id']); moi = (c or {}).get('moi', '').strip(); loi = ['ChatGPT bỏ sót câu này'] if not c else soi(x['chu'], moi) if moi != x['chu'] else []
        doi, m = bool(moi and moi != x['chu']), bang.get(x['id'], {})
        for k, so in m.items(): moi = moi.replace(k, so)      # điền lại con số đã che
        R.append({**x, 'chu': goc.get(x['id'], x['chu']), 'moi': moi if doi else '', 'ly_do': (c or {}).get('ly_do', ''), 'xem_lai': '; '.join(loi)})
    json.dump({'thuat_ngu': tn, 'cau': R}, open(ra + '.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill, Alignment
        w = Workbook()
        for ws, ten, cot, rows in ((w.active, 'Câu chữ', [('Mã', 7), ('Nằm ở', 24), ('Chữ hiện tại', 52), ('Chữ mới', 52), ('Lý do đổi', 34), ('Cần xem lại', 30)], [[r['id'], r['o'], r['chu'], r['moi'], r['ly_do'], r['xem_lai']] for r in R]), (w.create_sheet(), 'Thuật ngữ', [('Khái niệm', 34), ('Dùng', 34), ('Không dùng', 34)], [[t['khai_niem'], t['dung'], t['khong_dung']] for t in tn])):
            ws.title = ten; ws.append([c[0] for c in cot]); [ws.append(r) for r in rows]; ws.freeze_panes = 'A2'; ws.auto_filter.ref = ws.dimensions
            for i, c in enumerate(cot): ws.column_dimensions['ABCDEF'[i]].width = c[1]; ws.cell(1, i + 1).font = Font(name='Aptos', bold=True, color='FFFFFF'); ws.cell(1, i + 1).fill = PatternFill('solid', fgColor='1F3442')
            for row in ws.iter_rows(min_row=2):
                for x in row: x.font = Font(name='Aptos', size=11); x.alignment = Alignment(wrap_text=True, vertical='top')
        w.save(ra + '.xlsx')
    except ImportError: print('(chưa có openpyxl nên chỉ ghi JSON)')
    doi = [r for r in R if r['moi']]; bi = [r for r in R if r['xem_lai']]
    for t in tn: print(f"  {t['khai_niem']}: {t['dung']}" + (f"  (không dùng: {t['khong_dung']})" if t['khong_dung'] else ''))
    print(f'{len(R)} câu, đổi {len(doi)}, cần xem lại {len(bi)}. Kết quả: {ra}.json, {ra}.xlsx')
    for r in bi[:20]: print(f"  ! {r['id']} {r['chu']} => {r['moi']}  ({r['xem_lai']})")
    return R


def ghi_md(d, ra):
    O = ['# ' + d['thong_dip'], '']
    for i, k in enumerate(d['khoi'], 1): O += [f"## {i}. {k['tieu_de']}", *['- ' + c for c in k['chu']], '', f"Trình bày: {k['trinh_bay']}", f"Vì sao: {k['ly_do']}", '']
    for t, h in (('nen_bo', 'Nên bỏ'), ('can_hoi', 'Cần hỏi lại')):
        if d[t]: O += ['## ' + h, *['- ' + c for c in d[t]], '']
    x = '\n'.join(O); json.dump(d, open(ra + '.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1); open(ra + '.md', 'w', encoding='utf-8').write(x); return x


def main():
    A = sys.argv[1:]; v = lambda n, m='': A[A.index(n) + 1] if n in A else m; c = A[0] if A else 'kiem'
    if c == 'kiem': print(kiem() or 'Đã nối ChatGPT.'); return
    if c == 'noi': noi('--moi' in A); return
    if c == 'cho-ma': cho_ma(A[1]); return
    if c == 'doi': doi(); return
    if c == 'hoi':
        x = goi(open(A[1], encoding='utf-8').read())
        if v('--ra'): open(v('--ra'), 'w', encoding='utf-8').write(x)
        print(x); return
    if c == 'bo-cuc' and len(A) > 1:
        print(ghi_md(json_cua(goi(de_bo_cuc(open(A[1], encoding='utf-8').read(), v('--loai', 'app'), v('--dan')), BO_CUC)), v('--ra') or os.path.splitext(A[1])[0] + '_bo_cuc')); return
    if c == 'xem' and len(A) > 1:
        anh = []
        for a in A[1:]:
            if a.startswith('--'): break
            anh.append(a)
        thieu = [a for a in anh if not os.path.exists(a)]
        if thieu or not anh: sys.exit('Không thấy ảnh: ' + ', '.join(thieu))
        d = json_cua(goi(de_xem(open(v('--boi-canh'), encoding='utf-8').read() if v('--boi-canh') else '', v('--dan')), XEM, anh))
        if v('--ra'): json.dump(d, open(v('--ra') + '.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        print(d['tom_tat'] + '\n\nTRÌNH BÀY'); [print(f"  [{x['muc']}] {x['o_dau']}: {x['van_de']}\n      Sửa: {x['sua']}") for x in d['trinh_bay']]
        print('\nCÂU CHỮ'); [print(f"  {x['cu']} => {x['moi']}  ({x['ly_do']})") for x in d['cau_chu']]; return
    if c not in ('soat', 'de-bai', 'nhan') or len(A) < 2: sys.exit(__doc__)
    L = doc(A[1]); L = [x for x in L if v('--loc').lower() in x['o'].lower()] if v('--loc') else L; boi = open(v('--boi-canh'), encoding='utf-8').read() if v('--boi-canh') else ''; ra = v('--ra') or os.path.splitext(A[1])[0] + '_gpt'
    goc = {x['id']: x['chu'] for x in L}; bang = {}
    if '--che-so' in A: L, bang = che(L)
    if c == 'de-bai': print(de_bai(L, boi, v('--dan'))); return
    if c == 'nhan': gop(L, [json_cua(open(A[2], encoding='utf-8').read())], ra, bang, goc); return
    from concurrent.futures import ThreadPoolExecutor
    n = int(v('--lo', '80')); TN = [x for x in L if 'thuật ngữ' in x['o'].lower()]; kh = [x for x in L if x not in TN]; lo = ([TN] if TN else []) + [kh[i:i + n] for i in range(0, len(kh), n)]
    mot = lambda i, tn=None: (lambda b: (print(f'  lô {i + 1}/{len(lo)}: {len(b["cau"])} câu', flush=True), b)[1])(json_cua(goi(de_bai(lo[i], boi, v('--dan'), tn), SCHEMA)))
    B = [mot(0)]; tn = B[0]['thuat_ngu']      # lô đầu chốt thuật ngữ, các lô sau chạy cùng lúc và dùng đúng bảng đó
    with ThreadPoolExecutor(3) as ex: B += list(ex.map(lambda i: mot(i, tn), range(1, len(lo))))
    gop(L, B, ra, bang, goc)


if __name__ == '__main__': main()
