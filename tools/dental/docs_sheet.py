# Tab "Tài liệu sản phẩm" (luồng 2) từ research/dental/out/docs_rows[_<set>].json ⇒ xlsx 1 tab.  python3 tools/dental/docs_sheet.py <out.xlsx> [endo]
import json, sys, os, re
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
D = os.path.join(os.path.dirname(__file__), '../../research/dental/out')
SET = sys.argv[2] if len(sys.argv) > 2 else ''
R = json.load(open(os.path.join(D, f"docs_rows{'_' + SET if SET else ''}.json")))
ORD = {g: i for i, g in enumerate(['Composite', 'Keo dán (Bond)', 'Tẩy trắng', 'Trâm tay', 'Trâm máy', 'Trám bít ống tủy', 'Mũi khoan'])}
R.sort(key=lambda r: (not r['docs'], ORD.get(r['g1'], 9), r['g2'], r['brand'].lower(), r['name']))
KINDS = ['IFU', 'Brochure / catalogue', 'Tài liệu kỹ thuật', 'SDS']
NAVY, LINE = '2C4A5E', 'BCD4E6'; F = 'Aptos'; th = Side(style='thin', color=LINE); B = Border(top=th, bottom=th, left=th, right=th)
wb = Workbook(); ws = wb.active; ws.title = 'Tài liệu SP · Trâm & mũi khoan' if SET == 'endo' else 'Tài liệu sản phẩm'
cols = ['STT', 'Nhóm SP MMH', 'Nhóm con', 'Hãng', 'Dòng sản phẩm (tên trên sàn)', 'Số dòng trong Bảng giá', 'IFU (hướng dẫn sử dụng)', 'Brochure / catalogue',
        'Tài liệu kỹ thuật', 'SDS (an toàn hoá chất)', 'Trang sản phẩm của hãng', 'Nguồn', 'Link khác (cùng loại)', 'Tình trạng']
W = [5, 13, 22, 14, 44, 9, 34, 34, 34, 30, 34, 14, 50, 22]
for i, (c, w) in enumerate(zip(cols, W), 1):
    x = ws.cell(row=1, column=i, value=c); x.font = Font(name=F, bold=True, color='FFFFFF', size=10); x.fill = PatternFill('solid', fgColor=NAVY)
    x.alignment = Alignment(wrap_text=True, vertical='center'); x.border = B; ws.column_dimensions[get_column_letter(i)].width = w
ws.row_dimensions[1].height = 32; ws.freeze_panes = 'F2'; ws.auto_filter.ref = f"A1:{get_column_letter(len(cols))}1"
q = lambda s: str(s).replace('"', "'")[:90]
for ri, r in enumerate(R, 2):
    d = r['docs']; srcs = sorted({x['src'] for v in d.values() for x in v}); extra = []
    vals = [ri - 1, r['g1'], r['g2'], r['brand'], r['name'], r.get('n') or '']
    for k in KINDS:
        v = d.get(k) or []; vals.append(v[0] if v else ''); extra += [f"{k}: {x['u']}" for x in v[1:]]
    vals += [r.get('page') or '', ', '.join(srcs), '\n'.join(extra), 'Đã có tài liệu' if d else 'Chưa tìm thấy — đang tìm tiếp']
    for ci, v in enumerate(vals, 1):
        c = ws.cell(row=ri, column=ci); c.border = B; c.font = Font(name=F, size=10); c.alignment = Alignment(vertical='top', wrap_text=True)
        if isinstance(v, dict):
            c.value = f'=HYPERLINK("{v["u"]}","{q(v["t"] or v["u"])}")'; c.font = Font(name=F, size=10, color='1F5FA8', underline='single')
        elif ci == 11 and v:
            c.value = f'=HYPERLINK("{v}","Trang sản phẩm")'; c.font = Font(name=F, size=10, color='1F5FA8', underline='single')
        else: c.value = v
wb.save(sys.argv[1]); print('Dòng:', len(R), '· có tài liệu:', sum(1 for r in R if r['docs']))
