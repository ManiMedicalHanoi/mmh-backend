#!/usr/bin/env python3
"""ĐỌC CHỮ HỒ SƠ THẦU TRÊN GITHUB (30/11/2026, người dùng: "đảm bảo đọc đúng, đủ, không bị miss thông tin").

Drive OCR của Apps Script chỉ xuất ~1.000 ký tự đầu và hay lỗi ⇒ PDF / .doc / .rtf / .odt / .rar / .7z / .zip do máy GitHub đọc:
  tender-info botText op=xq ⇒ danh sách tài liệu (HSMT gói mời thầu trước) ⇒ botTT57 op=blob (≤ 40 MB) ⇒
  PDF: pdftotext đủ mọi trang; trang ít chữ (ảnh quét) ⇒ OCR Tesseract tiếng Việt (≤ OCR_PAGES trang / file) ·
  .doc / .rtf / .odt ⇒ LibreOffice ⇒ chữ · .docx ⇒ word/document.xml · .xlsx ⇒ openpyxl · .rar / .7z / .zip ⇒ giải nén, đọc từng file bên trong
  ⇒ botText op=xput {text} ⇒ máy chủ quét từ khoá + quy tắc nhóm SP MMH (MMH_WatchText.gs wteScan_) và ghi sheet THEO DÕI · TỪ KHOÁ TÀI LIỆU.
Biến môi trường: WT_BOT_KEY · DT_MIN (phút chạy, mặc định 30) · DT_N (số tài liệu / lần hỏi, 30) · DT_ONLY (1 file id để thử) · DT_DRY=1 (không ghi máy chủ)
"""
import os, sys, json, time, re, base64, shutil, subprocess, tempfile, threading, zipfile, urllib.request, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = json.load(open(ROOT / 'backends.json', encoding='utf-8'))['tender-info']['url']
KEY = os.environ.get('WT_BOT_KEY', '')
MINUTES = float(os.environ.get('DT_MIN') or 30)
N = int(os.environ.get('DT_N') or 30)
DRY = os.environ.get('DT_DRY') == '1'
OCR_PAGES = int(os.environ.get('DT_OCR_PAGES') or 80)
MAX_CHARS = 900000
T0 = time.time()
STAT = {'ok': 0, 'ocr': 0, 'err': 0, 'chars': 0}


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


def run(cmd, timeout=600):
    return subprocess.run(cmd, capture_output=True, timeout=timeout)


def pdf_text(p, how):
    r = run(['pdfinfo', p], 60); m = re.search(rb'Pages:\s+(\d+)', r.stdout or b''); pages = int(m.group(1)) if m else 0
    out = []
    for i in range(1, pages + 1):
        t = run(['pdftotext', '-layout', '-f', str(i), '-l', str(i), p, '-'], 120).stdout.decode('utf-8', 'replace')
        if len(re.sub(r'\s', '', t)) < 80 and i <= OCR_PAGES:          # trang ảnh quét ⇒ OCR
            d = tempfile.mkdtemp()
            run(['pdftoppm', '-r', '220', '-gray', '-f', str(i), '-l', str(i), '-png', p, os.path.join(d, 'pg')], 180)
            img = next((os.path.join(d, f) for f in sorted(os.listdir(d)) if f.endswith('.png')), None)
            if img:
                t = run(['tesseract', img, '-', '-l', 'vie+eng', '--psm', '6'], 300).stdout.decode('utf-8', 'replace'); how.add('ocr')
            shutil.rmtree(d, ignore_errors=True)
        out.append(t)
    if not pages:
        out.append(run(['pdftotext', '-layout', p, '-'], 300).stdout.decode('utf-8', 'replace'))
    how.add('pdftotext')
    return '\n'.join(out)


def docx_text(p):
    with zipfile.ZipFile(p) as z:
        x = z.read('word/document.xml').decode('utf-8', 'replace')
    # 01/12/2026: mỗi hàng bảng (<w:tr>) thành 1 dòng, ô cách " | " — máy chủ chỉ quét DÒNG DANH MỤC HÀNG HÓA (MMH_WatchText.gs v1.4 wteRowLike_)
    x = re.sub(r'<w:tr[ >].*?</w:tr>', lambda m: re.sub(r'<[^>]+>', '', re.sub(r'</w:tc>', ' | ', re.sub(r'</w:p>|<w:tab/>|<w:br/>', ' ', m.group(0)))) + '\n', x, flags=re.S)
    x = re.sub(r'</w:p>', '\n', x); x = re.sub(r'<w:tab/>|</w:tc>', ' \t ', x)
    return re.sub(r'<[^>]+>', '', x).replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>')


OFFICE_LOCK = threading.Lock()   # LibreOffice dùng chung 1 hồ sơ người dùng ⇒ mỗi lúc 1 lượt chuyển đổi (doc_items.py chạy nhiều luồng)


def office_text(p):
    d = tempfile.mkdtemp()
    with OFFICE_LOCK:
        run(['soffice', '--headless', '--convert-to', 'txt:Text (encoded):UTF8', '--outdir', d, p], 300)
    f = next((os.path.join(d, x) for x in os.listdir(d) if x.endswith('.txt')), None)
    t = open(f, encoding='utf-8', errors='replace').read() if f else ''
    shutil.rmtree(d, ignore_errors=True); return t


def xlsx_text(p):
    from openpyxl import load_workbook
    wb = load_workbook(p, read_only=True, data_only=True); out = []
    for ws in wb.worksheets:
        for row in ws.iter_rows(values_only=True):
            out.append(' \t '.join('' if v is None else str(v) for v in row))
    return '\n'.join(out)


KNOWN_EXT = ('.pdf', '.docx', '.doc', '.rtf', '.odt', '.xlsx', '.xlsm', '.rar', '.7z', '.zip')


def sniff(p):
    """20/12/2026: đoán loại file theo NỘI DUNG (tên không có đuôi / đuôi lạ như .signe) ⇒ đuôi chuẩn, '' = không nhận ra.
    Đo 13–20/12: các file này bị đọc lại ở mọi lượt với lỗi "loại file chưa hỗ trợ"."""
    try:
        with open(p, 'rb') as f: h = f.read(2048)
    except OSError: return ''
    if b'%PDF-' in h[:1024]: return '.pdf'
    if h[:4] == b'PK\x03\x04':
        try:
            with zipfile.ZipFile(p) as z: names = set(z.namelist())
        except Exception: return '.zip'
        if 'word/document.xml' in names: return '.docx'
        if 'xl/workbook.xml' in names: return '.xlsx'
        return '.zip'
    if h[:4] == b'Rar!': return '.rar'
    if h[:6] == b'7z\xbc\xaf\x27\x1c': return '.7z'
    if h[:8] == b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1': return '.doc'   # Word / Excel đời cũ — LibreOffice tự nhận
    if h[:5] == b'{\\rtf': return '.rtf'
    return ''


def any_text(p, how, depth=0):
    n = p.lower()
    if not n.endswith(KNOWN_EXT):
        ext = sniff(p)
        if ext:
            q = p + ext
            try: os.replace(p, q)
            except OSError: shutil.copyfile(p, q)
            how.add('nhận loại ' + ext[1:]); return any_text(q, how, depth)
    if n.endswith('.pdf'): return pdf_text(p, how)
    if n.endswith('.docx'): how.add('docx'); return docx_text(p)
    if n.endswith(('.doc', '.rtf', '.odt')): how.add('libreoffice'); return office_text(p)
    if n.endswith(('.xlsx', '.xlsm')): how.add('xlsx'); return xlsx_text(p)
    if n.endswith(('.rar', '.7z', '.zip')) and depth < 2:
        d = tempfile.mkdtemp(); how.add('giải nén')
        r = run(['7z', 'x', '-y', '-o' + d, p], 300)
        if r.returncode != 0 and n.endswith('.rar'): run(['unar', '-f', '-o', d, p], 300)
        parts = []
        for dp, _, fs in os.walk(d):
            for f in sorted(fs):
                fp = os.path.join(dp, f)
                try:
                    t = any_text(fp, how, depth + 1)
                    if t.strip(): parts.append('### ' + f + '\n' + t)
                except Exception as e:
                    parts.append('### ' + f + ' (lỗi đọc: %s)' % str(e)[:80])
        shutil.rmtree(d, ignore_errors=True)
        return '\n'.join(parts)
    return ''


def one(it):
    r = post({'action': 'botTT57', 'op': 'blob', 'id': it['id'], 'maxMb': 40})
    if not r.get('ok'): return {'err': 'không tải được file: ' + str(r.get('error'))[:150]}
    if r.get('skip'): return {'err': 'bỏ qua: ' + r['skip']}
    d = tempfile.mkdtemp()
    name = re.sub(r'[\\/:*?"<>|]', ' ', r.get('name') or it.get('name') or 'file')
    if 'google-apps.document' in str(r.get('mime')): name += '.pdf'
    p = os.path.join(d, name); open(p, 'wb').write(base64.b64decode(r['b64']))
    how = set()
    try:
        t = any_text(p, how)
    finally:
        shutil.rmtree(d, ignore_errors=True)
    if not t.strip(): return {'err': 'không đọc được chữ (' + (','.join(sorted(how)) or 'loại file chưa hỗ trợ') + ')'}
    return {'text': t[:MAX_CHARS], 'how': '+'.join(sorted(how))}


def main():
    if not KEY: print('::error::Thiếu WT_BOT_KEY'); return 1
    if os.environ.get('DT_CHECK') == '1':      # bước kiểm tra nhanh của workflow: hàng chờ trống ⇒ không cài công cụ
        q = post({'action': 'botText', 'op': 'xq', 'peek': 1})
        n = int(q.get('total') or 0) if q.get('ok') else 0
        print('Tài liệu chờ đọc:', n, '' if q.get('ok') else q.get('error'))
        go = os.environ.get('GITHUB_OUTPUT')
        if go: open(go, 'a').write(f'n={n}\n')
        return 0
    only = os.environ.get('DT_ONLY')
    while time.time() - T0 < MINUTES * 60:
        if only: q = {'ok': True, 'items': [{'id': only, 'name': '', 'bare': '', 'sec': '', 'kind': '', 'url': ''}], 'total': 1}
        else: q = post({'action': 'botText', 'op': 'xq', 'n': N})
        if not q.get('ok'): print('::error::xq', q.get('error')); return 1
        L = q.get('items') or []
        print(f"Hàng chờ: {q.get('total')} (mới {q.get('fresh')}, đọc lại {q.get('again')}) · lượt này {len(L)}", flush=True)
        if not L: break
        for it in L:
            if time.time() - T0 > MINUTES * 60: break
            t1 = time.time()
            try: res = one(it)
            except Exception as e: res = {'err': 'lỗi đọc: ' + str(e)[:150]}
            if res.get('err'): STAT['err'] += 1
            else:
                STAT['ok'] += 1; STAT['chars'] += len(res['text'])
                if 'ocr' in res['how']: STAT['ocr'] += 1
            body = dict(action='botText', op='xput', **{k: it.get(k, '') for k in ('id', 'bare', 'sec', 'kind', 'name', 'url')}, **res)
            w = {'ok': True, 'status': '(thử, không ghi)'} if DRY else post(body)
            print(f"  {it.get('bare')} · {it.get('name','')[:70]} · {res.get('how') or res.get('err')} · {len(res.get('text') or '')} ký tự · {w.get('status') or w.get('error')} · {time.time()-t1:.0f}s", flush=True)
        if only: break
    print('Kết quả:', json.dumps(STAT, ensure_ascii=False))
    return 0


if __name__ == '__main__':
    sys.exit(main())
