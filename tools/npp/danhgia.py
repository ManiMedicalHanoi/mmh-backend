#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CHẤM MỨC ĐÁP ỨNG CỦA MANI CHO TỪNG DÒNG HÀNG TRONG HỒ SƠ THẦU (30/12/2026, người dùng: "khi gói ra KHLCNT hoặc HSMT, hệ thống phân tích cấu hình và giá:
MANI đáp ứng đến đâu, mã nào đáp ứng, giá kế hoạch có thấp hơn giá trúng thầu trung bình của MANI không").
Gọi từ tools/kqtt/hang.mjs (bộ dựng app Tender Result + bộ dựng kho thị trường): đọc JSON ở stdin, ghi JSON ra stdout.
  vào: { ref: [[nhóm, tên hàng, loại, đơn giá / cái, số lượng]] = hàng MANI trúng thầu 24 tháng, lines: [[nhóm, tên hàng, thông số, tên phần]] }
  ra : { ref: { khoá: [giá trung bình, số lượt, nhãn] }, lines: [[đánh giá ok | gan (khớp loại, cỡ; lệch chi tiết nhỏ) | gen (hồ sơ chưa nêu đủ) | no, [mã], lý do, [khoá giá, từ chi tiết tới cả nhóm]]] }
Đối chiếu: dao, chỉ khâu nhãn khoa, kìm đính da = npp_report.mani_match (cùng luật với email mở thầu); nha khoa = mani_dental.dent_match; kìm vi phẫu, móc = quy tắc ở đây.
Không đoán: hồ sơ không nêu đủ thông số ⇒ gen. Xuất xứ không loại hàng MANI (người dùng chốt 28/11/2026)."""
import sys, os, re, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('NPP_WORK', '/tmp/npp-danhgia')
import npp_report as N   # noqa: E402
from mani_dental import dent_match, f as fold   # noqa: E402

LOAI = {'MST': 'dao thẳng MST', 'MSL': 'dao rạch MSL', 'MCU': 'dao lưỡi liềm MCU', 'MVR': 'dao MVR'}
FAM = {'thang': 'MST', 'rach': 'MSL', 'rachT': 'MSL', 'rachR': 'MSL', 'liem': 'MCU', 'cung': 'MCU', 'mvr': 'MVR'}

def dau(t):   # chữ mô tả yêu cầu lấy từ bộ so mã (không dấu) ⇒ có dấu
    for a, b in (('tam giac', 'tam giác'), ('kim tron', 'kim tròn'), ('kim chich', 'kim chích')): t = t.replace(a, b)
    return t

def dao_fam(name, spec='', typ=''):
    m = re.search(r'\bM(ST|SL|SS|RS|CU|CD|CS|CB|GL|VR|PK)\d{2}', (name + ' ' + spec).upper())
    if m: return {'ST': 'MST', 'SL': 'MSL', 'SS': 'MSL', 'RS': 'MSL', 'VR': 'MVR', 'PK': 'MVR'}.get(m.group(1), 'MCU')
    t = fold(typ)
    if re.search(r'15|stab', t): return 'MST'
    if re.search(r'slit|keratome|giac mac', t): return 'MSL'
    if re.search(r'crescent|golf|mong', t): return 'MCU'
    if re.search(r'mvr', t): return 'MVR'
    if re.search(r'\bmong\b|crescent|\bgolf\b|luoi liem|lang mong|vat cung mac', fold(name)): return 'MCU'
    fam = FAM.get(N.knife_req(name, spec)['fam'], '')
    return fam or ('MSL' if re.search(r'phaco|\brach\b|giac mac', fold(name)) else '')
def khoa(g, name, spec='', typ=''):
    """khoá giá, chi tiết trước, cả nhóm sau cùng"""
    k = []; name, spec = gon(g, name), gon(g, spec)
    if g == 'MK-DAO':
        a = dao_fam(name, spec, typ)
        if a: k.append((g + '|' + a, LOAI[a]))
    elif g == 'MK-CHI':
        R = N.sut_req(name, spec or name); sz, mt = R['size'], R['mat']
        if not sz:
            m = re.search(r'(\d{1,2}-0)', str(typ)); sz = m.group(1) if m else ''
        if not mt:
            m = str(typ).split(' · ')[0]; mt = '' if 'rõ' in m else m
        mt = {'polyglactin 910': 'pga', 'pdo': 'pdo'}.get(str(mt).lower(), str(mt).lower())
        if sz and mt: k.append((g + '|' + str(mt) + '|' + str(sz), 'chỉ %s %s' % ({'pga': 'PGA', 'pdo': 'PDO'}.get(mt, mt.capitalize()), sz)))
        if sz: k.append((g + '||' + str(sz), 'chỉ ' + str(sz)))
    elif g == 'NG-MANIPLER':
        k.append((g + '|thao', 'kìm tháo ghim') if re.search(r'thao|go ghim|remov', fold(name)) else (g + '|dinh', 'kìm đính da'))
        return k
    elif g.startswith('NK-'):
        c = dent_match(g, name, spec); a = (c['codes'] or [''])[0]
        if g == 'NK-MUI-KHOAN': a = 'DIA-BURS' if re.match(r'^[A-Z]{2,3}-S?\d', a) or a == 'DIA-BURS' else a.split(' Round')[0].split(' Inverted')[0].split(' Straight')[0].split(' Taper')[0].split(' Finish')[0] if a.startswith('Carbide') else 'Carbide Burs' if re.match(r'^\d', a) else a
        if g == 'NK-COMPOSITE': a = 'composite lỏng' if a.startswith('MANI Flo') else 'composite bulk' if 'Bulk' in a else 'composite đặc' if a else ''
        if g in ('NK-CHI', 'NK-KEO-DAN', 'NK-TAY-TRANG'): a = ''
        if a: k.append((g + '|' + a, a))
    k.append((g, 'cả nhóm'))
    return k
def gia(ref):
    """giá trúng thầu trung bình của MANI theo khoá: bình quân gia quyền theo số lượng, bỏ dòng lệch quá 3 lần mức giữa (thường sai đơn vị)"""
    B = {}
    for g, name, typ, p, q in ref:
        if not (p > 0 and q > 0): continue
        for key, lab in khoa(g, name, '', typ): B.setdefault(key, [lab, []])[1].append((p, q))
    out = {}
    for key, (lab, L) in B.items():
        s = sorted(p for p, _ in L); m = s[len(s) // 2]; L = [(p, q) for p, q in L if m / 3 <= p <= m * 3]; w = sorted(q for _, q in L)[len(L) // 2] * 20
        T = sum(min(q, w) for _, q in L)
        if T: out[key] = [round(sum(p * min(q, w) for p, q in L) / T), len(L), lab]
    return out
def kim_vp(t):
    G = {int(x) for x in re.findall(r'\b(2[0357]) ?g\b', t)}
    if re.search(r'\bkeo\b|scissor|cat dich kinh', t): return 'no', [], 'MANI không có kéo vi phẫu'
    if G and not G & {25, 27}: return 'no', [], 'Kìm vi phẫu MANI có cỡ 25G, 27G'
    dau = [k for k, r in (('MRD', r'\btron\b|round|asym|bat doi'), ('MSQ', r'vuong|square|serrat|rang cua'), ('MIL', r'ilm|bao gioi han|end ?-?grip')) if re.search(r, t)] or ['MRD', 'MSQ', 'MIL']
    c = ['Micro Forceps %s %dG' % (d, g) for g in sorted(G & {25, 27} or {25, 27}) for d in dau]
    return ('ok' if G else 'gen'), c[:6], '' if G else 'Hồ sơ chưa nêu cỡ G'
def ghim(t):
    if re.search(r'thao|go ghim|remov', t): return 'ok', ['SR-1S'], ''
    m = re.search(r'(\d)[.,](\d) ?(?:mm)? ?x ?(\d)[.,](\d)', t)
    if m and abs(int(m.group(1) + m.group(2)) - 69) > 5: return 'gan', ['AZ35WS', 'DS35WS'], 'Hồ sơ nêu cỡ ghim %s,%s x %s,%s mm, Manipler 6,9 x 4,0 mm' % m.groups()
    n = [int(x) for x in re.findall(r'(\d{1,3}) ?(?:ghim|kim bam|kim|mui ghim|staple)', t) if 5 <= int(x) <= 60]
    if n and max(n) > 35: return 'no', [], 'Kìm Manipler có 35 ghim, hồ sơ yêu cầu %d' % max(n)
    return 'ok', ['AZ35WS', 'DS35WS'], ''
def gon(g, s):
    s = str(s or '')
    if g in ('MK-CHI', 'NK-CHI'): s = re.sub(r'(?<![\d.,])(1?\d)[.]0(?![\d.,])', r'\1-0', s); s = re.sub(r'propylen\b', 'propylene', s, flags=re.I)
    if g == 'MK-DAO': s = re.sub(r'(?<![\d.,])([1-3][.,]\d{1,2})(?![\d.,]|\s*(?:mm|°|độ|cm|G\b))', r'\1mm', s)
    return s
def cham(g, name, spec, lot):
    name, spec, lot = gon(g, name), gon(g, spec), str(lot or ''); full = ' '.join([name, spec, lot if len(name) < 25 else ''])
    if g == 'MK-KEP': return kim_vp(fold(full))
    if g == 'MK-MOC-BE': return 'ok', ['Trabeculotomy Hook'], ''
    if g == 'NG-MANIPLER': return ghim(fold(full))
    if g.startswith('NK-'):
        m = dent_match(g, name, spec); return m['v'], m['codes'], m['why']
    t = {'MK-DAO': 'dao', 'MK-CHI': 'chi'}.get(g)
    if not t: return 'gen', [], ''
    sp = spec or name; m = N.mani_match(t, name, sp); c = list(m.get('codes') or [])
    if c: return 'ok', c[:8], ''
    return dao(name, sp) if t == 'dao' else chi(name, sp)
def dao(name, sp):
    R = N.knife_req(name, sp)
    if not R['fam'] and R['mm']:   # "dao mổ mắt 2.2 mm": cỡ mm ⇒ dao rạch giác mạc
        c = [k['code'] for k in N.KNIFE if N.knife_fit(k, dict(R, fam='rach'))[0]]
        if c: return 'ok', c[:8], ''
    fam = dao_fam(name, sp)
    if R['fam'] and (R['mm'] or R['deg'] or R['g']):
        L = [(k['code'], N.knife_fit(k, R)[1]) for k in N.KNIFE]; g = [c for c, w in L if w in ('nắp an toàn', 'lưỡi cong', 'đầu ngắn')]
        if g: return 'gan', g[:8], 'Khác ' + next(w for c, w in L if c == g[0])
        return 'no', [], 'Không có mã khớp: ' + dau(', '.join(N.knife_basis(R)))
    return 'gen', [k['code'] for k in N.KNIFE if fam and FAM.get(k['fam']) == fam][:6], 'Hồ sơ chưa nêu cỡ dao'
def chi(name, sp):
    R = N.sut_req(name, sp)
    if R['size'] and not R['mat']:
        t = fold(name + ' ' + sp); mats = ['pga'] if re.search(r'(tu tieu|\btan\b|\btieu\b)', t) and not re.search(r'khong (tu )?(tieu|tan)', t) else ['nylon', 'polypropylene', 'polyester', 'silk']
        c = [r['Mã đặt hàng'] for m in mats for r in N.SUT if N.sut_fit(r, dict(R, mat=m))[0]]
        return ('gen', c[:8], 'Hồ sơ chưa nêu chất liệu chỉ') if c else ('no', [], 'Không có mã khớp: ' + dau(', '.join(N.sut_basis(R))))
    if not R['size'] or not R['mat']: return 'gen', [], 'Hồ sơ chưa nêu đủ chất liệu và cỡ chỉ'
    L = [(r['Mã đặt hàng'], N.sut_fit(r, R)[1]) for r in N.SUT]; g = [c for c, w in L if w in ('chiều dài kim', 'đường kính kim', 'chiều dài chỉ')]
    if g: return 'gan', g[:8], 'Khác ' + ', '.join(dict.fromkeys(w for c, w in L if c in g[:8]))
    return 'no', [], 'Không có mã khớp: ' + dau(', '.join(N.sut_basis(R)))
def main():
    J = json.load(sys.stdin); out = []; C = {}
    for g, name, spec, lot in J.get('lines') or []:
        key = (g, name, spec, lot)
        if key not in C:
            try: v, c, w = cham(g, name, spec, lot); k = [x[0] for x in khoa(g, name, spec)]
            except Exception as e: v, c, w, k = '', [], '', [g]; print('lỗi chấm', g, type(e).__name__, e, file=sys.stderr)
            C[key] = [v, c, w[:120], k]
        out.append(C[key])
    json.dump({'ref': gia(J.get('ref') or []), 'lines': out}, sys.stdout, ensure_ascii=False)
if __name__ == '__main__': main()
