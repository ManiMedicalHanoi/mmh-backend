#!/usr/bin/env python3
"""Kiểm quy tắc của bot hồ sơ Bộ Y tế (không cần mạng): python3 tools/vimda/test_vimda.py"""
import pathlib, sys, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import bot, che, hang, mo_ta, phan_nhom as pn, tai_lieu
import pymupdf as F

loi = []
def dung(ten, a, b):
    if a != b: loi.append(ten); print('SAI', ten, '|', a, '| cần', b)

def nhom(ten, cd='', mang='mat', h=''):
    g, l, k = pn.phan(ten, cd, '', macdinh='R' if mang == 'rang' else ''); return pn.sua(ten, cd, g, l, k, h)

for a in [('Thủy tinh thể nhân tạo mềm', '', 'mat', ('Vật tư', 'Thủy tinh thể nhân tạo', 'Nhãn khoa')), ('Máy đo nhãn áp không tiếp xúc', 'Đo nhãn áp của mắt', 'mat', ('Thiết bị', 'Máy đo nhãn áp', 'Nhãn khoa')),
          ('Dao phẫu thuật mắt dùng một lần', '', 'mat', ('Vật tư', 'Dao phẫu thuật mắt', 'Nhãn khoa')), ('Hệ thống phẫu thuật phaco', 'Phẫu thuật đục thủy tinh thể', 'mat', ('Thiết bị', 'Máy phaco, cắt dịch kính', 'Nhãn khoa')),
          ('Mũi khoan kim cương nha khoa', '', 'rang', ('Vật tư', 'Mũi khoan, đánh bóng', 'Nha khoa')), ('Máy cạo vôi răng siêu âm', '', 'rang', ('Thiết bị', 'Máy cạo vôi, thổi cát', 'Nha khoa')),
          ('Vật liệu composite trám răng', '', 'rang', ('Vật tư', 'Vật liệu trám, xi măng', 'Nha khoa'))]:
    dung(a[0], nhom(a[0], a[1], a[2]), a[3])
dung('khăn phẫu thuật là chuyên khoa khác', nhom('Bộ khăn phẫu thuật', '')[2], 'Khác')

B = hang.bang([['Alcon', 'Mỹ', 40], ['Oertli', 'Thụy Sĩ', 9]])
dung('hãng quen', hang.khop(dict(csh='ALCON LABORATORIES, INC. Địa chỉ chủ sở hữu: Fort Worth, Texas', dccsh='Fort Worth, Texas, USA', dcsx=''), B), ('Alcon', 'Mỹ'))
dung('hãng quen, thiếu nước', hang.khop(dict(csh='Oertli Instrumente AG', dccsh='', dcsx=''), B), ('Oertli', 'Thụy Sĩ'))

# che thông tin cá nhân (số bịa)
vb = 'VĂN BẢN CÔNG BỐ\nHọ và tên: NGUYEN VAN A\nSố CCCD: 012345678901 ngày cấp 01/01/2020 nơi cấp Cục CS\nĐiện thoại: 0900000000\n1. Tên trang thiết bị: Dao mổ ' + 'x ' * 120
dung('văn bản có CCCD ⇒ che dòng', che.trang_can('khac', 'van ban', [vb]), {1: False})
dung('hướng dẫn có mã định danh thiết bị ⇒ không che', che.trang_can('hd', 'HDSD', ['Mã định danh 1234567890 trên nhãn máy']), {})
dung('giấy đăng ký kinh doanh ⇒ bỏ trang', che.trang_can('khac', 'tai lieu', ['GIẤY CHỨNG NHẬN ĐĂNG KÝ DOANH NGHIỆP mã số doanh nghiệp 0100000000 đăng ký lần đầu vốn điều lệ người đại diện theo pháp luật']), {1: True})
with tempfile.TemporaryDirectory() as t:
    d = F.open(); p = d.new_page(); [p.insert_text((60, 80 + 22 * i), s, fontsize=11) for i, s in enumerate(['Van ban cong bo ' + 'noi dung ' * 9, 'Ho ten: NGUYEN VAN A', 'So CCCD: 012345678901', 'Email: a@b.vn ngay 01/01/2020', '1. Ten thiet bi: Dao mo mat ma ABC-15'] + ['dong noi dung thiet bi ' * 4] * 6)]
    d.save(t + '/a.pdf'); d.close(); K = che.che_file(t + '/a.pdf', {0: False}); s = F.open(t + '/a.pdf')[0].get_text()
    dung('số CCCD đã mất khỏi file', '012345678901' in s or 'a@b.vn' in s, False); dung('chữ sản phẩm còn nguyên', 'ABC-15' in s, True); dung('không phải bỏ cả trang', K[0], 0)

with tempfile.TemporaryDirectory() as t:      # nén thật bằng Ghostscript: ảnh to phải nhỏ lại, đủ trang
    d = F.open(); px = F.Pixmap(F.csRGB, F.IRect(0, 0, 1800, 1800), False); px.set_rect(px.irect, (200, 120, 60)); [px.set_pixel(i * 7 % 1800, i % 1800, (i % 255, i * 3 % 255, i * 7 % 255)) for i in range(60000)]
    [d.new_page().insert_image(F.Rect(0, 0, 595, 595), pixmap=px) for _ in range(2)]; d.save(t + '/a.pdf'); d.close(); tai_lieu._nen(t + '/a.pdf', t + '/b.pdf', 110); import os
    dung('nén PDF', (F.open(t + '/b.pdf').page_count, os.path.getsize(t + '/b.pdf') < os.path.getsize(t + '/a.pdf')), (2, True))

L = {'Dao phẫu thuật mắt'}; k = dict(mt='Dao rạch giác mạc vô trùng, lưỡi thép, cỡ 2,2 mm, dùng một lần trong phẫu thuật mắt.', l='Dao phẫu thuật mắt')
dung('mô tả đạt', mo_ta.soat(k, 'dao 2.2 mm', L), []); dung('con số bịa', len(mo_ta.soat(k, 'dao', L)), 1); dung('chữ quảng cáo', len(mo_ta.soat(dict(k, mt=k['mt'] + ' Công nghệ tiên tiến.'), 'dao 2.2 mm', L)), 1)
may = {('Nha khoa', 'X-quang, CT, hình ảnh nha khoa')}
dung('cảm biến X-quang có vỏ bọc dùng một lần vẫn là Thiết bị', mo_ta.chot(dict(g='Vật tư', l='X-quang, CT, hình ảnh nha khoa'), 'Nha khoa', may)['g'], 'Thiết bị')
dung('dao dùng lại không chung loại với dao dùng một lần', mo_ta.chot(dict(g='Dụng cụ', l='Dao phẫu thuật mắt'), 'Nhãn khoa', may)['l'], 'Dụng cụ phẫu thuật mắt cầm tay')
dung('dao dùng một lần giữ nguyên', mo_ta.chot(dict(g='Vật tư', l='Dao phẫu thuật mắt'), 'Nhãn khoa', may), dict(g='Vật tư', l='Dao phẫu thuật mắt'))
dung('căn cứ viết thống nhất', mo_ta.chot(dict(g='Vật tư', l='x', cc='Hướng dẫn sử dụng, Phụ lục mã'), '', may)['cc'], 'Hướng dẫn sử dụng, phụ lục mã')
dung('giấy ủy quyền không tải', [bool(tai_lieu.BO.search(x)) for x in ('Nha Khoa - UQ - 20.05.2026', 'Uy quyen 2026', 'Brochure Aquq 200')], [True, True, False])
dung('phụ lục dài lấy rải đều', 'cuoi' in mo_ta.tom_phu_luc(' '.join(f'loai{i}x ten{i}y' for i in range(900)) + ' dong cuoi'), True)
import cong, time; cong.HAN = time.time() + 5
try: cong.tai('https://vimda.moh.gov.vn/khong-goi'); e = ''
except IOError as x: e = str(x)
cong.HAN = None; dung('hết giờ thì không tải nữa', e, 'hết giờ tải')
dung('cắt câu', bot.gon('a ' * 300, 50)[-1], '…'); dung('chọn file rải đều', tai_lieu._thu_tu(40)[:4], [0, 1, 20, 21])
print('LỖI' if loi else 'ĐẠT', '·', len(loi), 'sai'); sys.exit(bool(loi))
