"""Ghi chú "Có yêu cầu làm rõ" trong email thầu (26/12/2026, người dùng yêu cầu: chỉ cần ghi chú, tô nổi ở dưới gói thầu; nội dung người dùng tự phân tích sau).
Máy chủ tender-info ▸ botLr op=map (MMH_WatchLamRo.gs): {IB…: [số yêu cầu, đã trả lời, giờ mới nhất, thư mục Drive, bản tổng hợp]}.
load(post, nos) 1 lần đầu lượt dựng thư ⇒ note(no) = nhãn nền kem, bấm mở thư mục (bản tổng hợp hỏi đáp + tệp gốc). Lỗi ⇒ không có nhãn, thư vẫn gửi."""
import html, re

MAP, SEEN = {}, set()


def bare(no): return re.sub(r'-\d+$', '', str(no or '').strip().upper())


def load(post, nos):
    L = sorted({b for b in (bare(n) for n in nos) if re.match(r'^IB\d{8,}$', b) and b not in SEEN})
    if not L: return 0
    try:
        r = post({'action': 'botLr', 'op': 'map', 'nos': ','.join(L)})
        SEEN.update(L); MAP.update({k: v for k, v in (r.get('map') or {}).items() if v and v[0]})
        print('Gói có yêu cầu làm rõ HSMT:', sum(1 for b in L if b in MAP), '/', len(L))
    except Exception as e: print('Không đọc được yêu cầu làm rõ:', str(e)[:120])
    return len(MAP)


def text(no):
    v = MAP.get(bare(no))
    if not v: return ''
    n, a = int(v[0]), int(v[1])
    return f"Có {n} yêu cầu làm rõ HSMT, " + ('chưa có trả lời' if not a else ('đã trả lời' if n == 1 else 'đã trả lời hết') if a >= n else f'{a} đã trả lời')


def note(no, br=True):
    """nhãn nổi bật đặt dưới tên gói (br = xuống dòng trước nhãn)"""
    t = text(no)
    if not t: return ''
    u = html.escape(str(MAP[bare(no)][3] or MAP[bare(no)][4] or ''), quote=True); st = 'background:#FBE9B7;color:#7A4B00;font-size:9.5pt;padding:1px 5px;border-radius:3px'
    return ('<br>' if br else '') + (f'<a href="{u}" style="{st}">{t}</a>' if u else f'<span style="{st}">{t}</span>')
