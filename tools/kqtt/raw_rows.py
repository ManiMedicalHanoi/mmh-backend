#!/usr/bin/env python3
"""KQTT Hub — lịch sử nhóm LIÊN QUAN từ file KQTT tải theo từ khoá (13/12/2026).
python3 -I tools/kqtt/raw_rows.py <thư mục raw/KQTT của kho Tender-Result> <rows.json>
Đọc mọi file .xlsx (xuất nguyên trạng từ muasamcong, dòng tiêu đề có "Mã TBMT"), bỏ dòng TRÙNG HẲN giữa các file
(1 mặt hàng nằm trong nhiều từ khoá) ⇒ danh sách đối tượng {tên cột: giá trị chữ} cho build2.mjs (tham số thứ 6).
Số: số nguyên ghi như cũ, số thập phân ghi dấu phẩy (build2 đọc kiểu Việt Nam: dấu chấm = nghìn, dấu phẩy = thập phân)."""
import glob, json, os, sys
import openpyxl

src, out = sys.argv[1], sys.argv[2]

def cell(v):
    if v is None:
        return ''
    if isinstance(v, bool):
        return str(v)
    if isinstance(v, int):
        return str(v)
    if isinstance(v, float):
        return str(int(v)) if v.is_integer() else repr(v).replace('.', ',')
    if hasattr(v, 'strftime'):
        return v.strftime('%d/%m/%Y')
    return str(v).strip()

files = sorted(glob.glob(os.path.join(src, '**', '*.xlsx'), recursive=True))
seen, rows, per = set(), [], {}
for f in files:
    wb = openpyxl.load_workbook(f, read_only=True, data_only=True)
    ws = wb.worksheets[0]
    head, n = None, 0
    for r in ws.iter_rows(values_only=True):
        if head is None:
            if r and 'Mã TBMT' in [cell(c) for c in r]:
                head = [cell(c) for c in r]
            continue
        vals = [cell(c) for c in r]
        if not any(vals):
            continue
        d = {h: (vals[i] if i < len(vals) else '') for i, h in enumerate(head) if h and h != 'STT'}
        if not d.get('Mã TBMT') or not d.get('Tên thiết bị, vật tư y tế'):
            continue
        k = json.dumps(d, ensure_ascii=False, sort_keys=True)
        if k in seen:
            continue
        seen.add(k)
        rows.append(d)
        n += 1
    wb.close()
    per[os.path.basename(f)] = n
json.dump(rows, open(out, 'w', encoding='utf-8'), ensure_ascii=False)
print('file KQTT theo từ khoá:', len(files), '· dòng (đã bỏ trùng):', len(rows))
