"""Biểu đồ tròn cho email (25/12/2026, người dùng: "lập thành hai cái biểu đồ dạng tròn, trực quan hơn") — ảnh PNG nhúng trong thư (cid:).
Ảnh chỉ có vòng tròn + tổng số ở giữa; tên, giá trị, % của từng phần ghi bằng chữ cạnh ảnh (người nhận chặn ảnh vẫn đọc đủ số).
Cần Pillow; không có ⇒ trả '' (email vẫn gửi, chỉ có chữ)."""
import os

PX = 170          # cỡ hiển thị trong email (px)
FONTS = ('/usr/share/fonts/truetype/crosextra/Carlito-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf')


def draw(path, parts, center='', note=''):
    """parts = [(giá trị, màu #hex)] theo thứ tự cố định ⇒ đường dẫn ảnh, hoặc '' khi không vẽ được"""
    try:
        from PIL import Image, ImageDraw, ImageFont
    except Exception:
        return ''
    parts = [(float(v or 0), c) for v, c in parts if v and v > 0]
    tot = sum(v for v, _ in parts)
    if not tot: return ''
    S = PX * 8                                      # vẽ gấp 8 rồi thu còn gấp 2 ⇒ mép mịn
    im = Image.new('RGB', (S, S), '#FFFFFF'); d = ImageDraw.Draw(im)
    m, a0 = S // 85, -90.0
    for v, c in parts:
        a1 = a0 + v / tot * 360
        d.pieslice([m, m, S - m, S - m], a0, a1, fill=c, outline='#FFFFFF', width=S // 85)   # khe trắng giữa các phần
        a0 = a1
    r = int(S * 0.315); k = S // 2
    d.ellipse([k - r, k - r, k + r, k + r], fill='#FFFFFF')
    im = im.resize((PX * 2, PX * 2), Image.LANCZOS); d = ImageDraw.Draw(im)

    def font(n):
        for f in FONTS:
            if os.path.exists(f): return ImageFont.truetype(f, n)
        return ImageFont.load_default(n)
    y = PX
    if center: d.text((PX, y - (10 if note else 0)), center, font=font(44 if len(center) <= 8 else 38), fill='#000000', anchor='mm')
    if note: d.text((PX, y + 26), note, font=font(24), fill='#595959', anchor='mm')
    im.save(path, optimize=True)
    return path
