# Dựng file Excel (⇒ Google Sheet) bảng giá nha khoa từ research/dental/out/rows.json + raw.json.  python3 tools/dental/sheet.py <out.xlsx> [nhóm,nhóm…]
import json, sys, collections, os
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
D = os.path.join(os.path.dirname(__file__), '../../research/dental/out')
R = json.load(open(os.path.join(D, 'rows.json'))); RAW = json.load(open(os.path.join(D, 'raw.json')))
ALL = ['Composite', 'Keo dán (Bond)', 'Tẩy trắng', 'Trâm tay', 'Trâm máy', 'Trám bít ống tủy', 'Mũi khoan']
GR = sys.argv[2].split(',') if len(sys.argv) > 2 else ALL
ORD = {g: i for i, g in enumerate(ALL)}
R = sorted([r for r in R if r['g1'] in GR], key=lambda r: (ORD.get(r['g1'], 9), r['g2'], r['brand'].lower(), r['name'], r['pack'])); RAW = [r for r in RAW if r['cls'] and r['cls'][0] in GR]
NAVY, STEEL, LINE, CREAM = '2C4A5E', '5A84A6', 'BCD4E6', 'FBE9B7'
F = 'Aptos'; th = Side(style='thin', color=LINE); B = Border(top=th, bottom=th, left=th, right=th)
HF = Font(name=F, bold=True, color='FFFFFF', size=10); HFill = PatternFill('solid', fgColor=NAVY)
def head(ws, cols, widths, row=1):
    for i, (c, w) in enumerate(zip(cols, widths), 1):
        x = ws.cell(row=row, column=i, value=c); x.font = HF; x.fill = HFill; x.alignment = Alignment(wrap_text=True, vertical='center'); x.border = B
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.row_dimensions[row].height = 32; ws.freeze_panes = ws.cell(row=row + 1, column=1); ws.auto_filter.ref = f"A{row}:{get_column_letter(len(cols))}{row}"
import re
CLEAN = re.compile(r'[\x00-\x08\x0b\x0c\x0e-\x1f]')
def body(ws, rows, money=(), link=(), start=2):
    for ri, vals in enumerate(rows, start):
        for ci, v in enumerate(vals, 1):
            if isinstance(v, str): v = CLEAN.sub('', v)[:4000]
            x = ws.cell(row=ri, column=ci, value=v); x.font = Font(name=F, size=10); x.border = B; x.alignment = Alignment(vertical='top', wrap_text=ci not in link)
            if ci in money and isinstance(v, (int, float)): x.number_format = '#,##0'
            if ci in link and v: x.hyperlink = v; x.font = Font(name=F, size=10, color='1F5FA8', underline='single')
wb = Workbook()
# 1. Bảng giá (đã gộp)
ws = wb.active; ws.title = 'Bảng giá'
cols = ['STT', 'Nhóm SP MMH', 'Nhóm con', 'Phân loại', 'Hãng', 'Xuất xứ', 'Tên sản phẩm', 'Mã SP / SKU', 'Quy cách đóng gói', 'Màu / size / biến thể', 'Số biến thể',
        'Giá bán (VNĐ) — cao nhất', 'Giá thấp nhất ghi nhận', 'Giá gốc trước giảm', 'Khuyến mãi / ưu đãi', 'Tình trạng hàng', 'Nguồn (sàn)', 'Số trang đăng bán',
        'Link (trang giá cao nhất)', 'Link trang khác', 'Danh mục trên sàn', 'Thông tin sơ bộ (mô tả)', 'Ngày cào']
head(ws, cols, [5, 13, 22, 22, 13, 11, 46, 16, 18, 30, 7, 14, 13, 13, 26, 11, 14, 8, 40, 30, 26, 60, 11])
rows = []
for i, r in enumerate(R, 1):
    other = '\n'.join(u for u in r['urls'].split('\n') if u != r['url'])
    rows.append([i, r['g1'], r['g2'], r['g3'], r['brand'], r['country'], r['name'], r['sku'], r['pack'], r['variants'], r['nVar'] or 1,
                 r['price'] if r['price'] else 'Liên hệ', r['priceMin'] if r['price'] and r['priceMin'] != r['price'] else '', r['old'] or '', r['promo'], r['stock'], r['src'], r['nList'],
                 r['url'], other, r['cat'], r['desc'][:600], r['at']])
body(ws, rows, money=(12, 13, 14), link=(19,))
for row in ws.iter_rows(min_row=2, min_col=12, max_col=12):
    for x in row: x.font = Font(name=F, size=10, bold=True, color=NAVY)
# 2. Tổng hợp theo nhóm
w2 = wb.create_sheet('Tổng hợp theo nhóm')
head(w2, ['Nhóm SP MMH', 'Nhóm con', 'Số sản phẩm (sau gộp)', 'Số hãng', 'Giá thấp nhất', 'Giá trung vị', 'Giá cao nhất', 'Có khuyến mãi', 'Các hãng (nhiều SP nhất trước)'], [16, 30, 12, 9, 13, 13, 13, 11, 70])
g = collections.defaultdict(list)
for r in R: g[(r['g1'], r['g2'])].append(r)
out = []
for (a, b), L in sorted(g.items()):
    ps = sorted(x['price'] for x in L if x['price']); bc = collections.Counter(x['brand'] for x in L)
    out.append([a, b, len(L), len(bc), ps[0] if ps else '', ps[len(ps) // 2] if ps else '', ps[-1] if ps else '', sum(1 for x in L if x['promo'] or x['old']), ', '.join(f"{k} ({v})" for k, v in bc.most_common(25))])
body(w2, out, money=(5, 6, 7))
# 3. Chi tiết theo nguồn (mỗi biến thể trên mỗi trang)
w3 = wb.create_sheet('Chi tiết theo nguồn')
head(w3, ['Nguồn', 'Nhóm SP MMH', 'Nhóm con', 'Hãng', 'Tên sản phẩm (trên sàn)', 'Biến thể (màu / size)', 'Đơn vị / quy cách', 'SKU', 'Giá bán', 'Giá gốc', 'Khuyến mãi', 'Tình trạng', 'Link', 'Ngày cào'], [12, 13, 22, 13, 46, 26, 18, 16, 12, 12, 26, 11, 40, 11])
body(w3, [[x['src'], x['cls'][0], x['cls'][1], x['brand'], x['name'], x['variant'], x['packN'], x['sku'], x['price'] or 'Liên hệ', x['old'] or '', x['promo'], x['stock'], x['url'], x['at']]
          for x in sorted(RAW, key=lambda x: (ORD.get(x['cls'][0], 9), x['cls'][1], x['brand'], x['name'], x['variant']))], money=(9, 10), link=(13,))
# 4. Cách đọc
w4 = wb.create_sheet('Cách đọc')
txt = [['BẢNG GIÁ BÁN LẺ SẢN PHẨM NHA KHOA — SÀN NHA KHOA (sannhakhoa.vn) · 49P (49p.vn)'], [''],
 ['Phạm vi', ' · '.join(GR) + '. Đã cào toàn bộ sản phẩm của 2 sàn, chỉ giữ các dòng liên quan sản phẩm MMH.'],
 ['Nguồn', 'sannhakhoa.vn: mọi trang sản phẩm trong sitemap (giá từng màu / size đọc từ trang). 49p.vn: toàn bộ danh mục sản phẩm của cửa hàng (giá từng biến thể, mã SKU, giá gạch).'],
 ['Bảng giá', 'Mỗi dòng = 1 sản phẩm × 1 quy cách đóng gói. Cùng hãng + cùng dòng sản phẩm + cùng quy cách xuất hiện ở nhiều trang / 2 sàn ⇒ gộp 1 dòng; giá khác nhau ⇒ lấy GIÁ CAO NHẤT, cột bên cạnh ghi giá thấp nhất ghi nhận. Các màu (A1, A2…) cùng quy cách gom vào cột "Màu / size / biến thể".'],
 ['Liên hệ', 'Sàn để giá 1.001đ = chưa công bố giá (liên hệ) ⇒ ghi "Liên hệ".'],
 ['Khuyến mãi', 'Giảm x% = so với giá gạch của sàn; "Mua 2 giá còn…" / "Từ n: giá" = ưu đãi mua nhiều của sannhakhoa; tên chương trình (11.11, Big Sale…) = bộ sưu tập khuyến mãi của 49p.'],
 ['Giá', 'Giá niêm yết công khai trên web tại ngày cào, VNĐ (sannhakhoa ghi thêm VAT 5% riêng ở trang). Chưa gồm ưu đãi thành viên / mã giảm giá.'],
 ['Chi tiết theo nguồn', 'Từng biến thể trên từng trang, chưa gộp — dùng để đối chiếu.'],
 ['Nhóm sản phẩm', 'Composite: đặc (Universal / nano), lỏng (Flow), Bulk Fill, nhộng, gia cường sợi, phối màu / che màu, trám bít hố rãnh. Keo dán: Universal, tự xoi mòn (thế hệ 6, 7), xoi mòn toàn phần (thế hệ 4, 5), Etching, Primer / Silane. Tẩy trắng: tại phòng, tại nhà, chống ê buốt, che nướu, thiết bị & phụ kiện. Trâm tay: K-File, H-File, Reamer, trâm gai, trâm tìm ống tủy, trâm tay tạo hình. Trâm máy: NiTi quay liên tục, chuyển động qua lại, tạo đường trượt, mở miệng ống tủy, điều trị lại. Trám bít ống tủy: côn gutta, côn giấy, xi măng trám bít, MTA / bioceramic, canxi hydroxit, dụng cụ trám bít (lentulo, lèn), bơm rửa & bôi trơn. Mũi khoan: kim cương, Carbide, thép không gỉ, phẫu thuật, mở tủy / nội nha, đánh bóng.']]
for i, r in enumerate(txt, 1):
    for j, v in enumerate(r, 1):
        x = w4.cell(row=i, column=j, value=v); x.font = Font(name=F, size=11 if i > 1 else 14, bold=(j == 1), color=NAVY if j == 1 else '000000'); x.alignment = Alignment(wrap_text=True, vertical='top')
w4.column_dimensions['A'].width = 20; w4.column_dimensions['B'].width = 120
wb.move_sheet('Cách đọc', offset=-3)
wb.save(sys.argv[1]); print('OK', len(rows), 'dòng bảng giá ·', len(RAW), 'dòng chi tiết')
