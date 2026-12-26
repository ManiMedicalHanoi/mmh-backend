"""Gắn ô tích và ô ghi ý kiến vào phiếu góp ý PDF. Ô chữ dùng Helvetica chuẩn: mọi trình đọc PDF tự lấy phông của máy cho chữ có dấu."""
import json, os, sys
from pypdf import PdfReader, PdfWriter
from pypdf.generic import (ArrayObject, BooleanObject, DecodedStreamObject, DictionaryObject, FloatObject, NameObject,
                           NumberObject, TextStringObject)

G = os.environ['PDF_OUT'] + '/'   # nơi pdf.cjs đã ghi nen.pdf + o.json
N, F = NameObject, FloatObject


def D(**k):
    return DictionaryObject({N('/' + a): b for a, b in k.items()})


def dong(data, **k):
    s = DecodedStreamObject()
    s.set_data(data)
    for a, b in k.items():
        s[N('/' + a)] = b
    return s.flate_encode()


w = PdfWriter(clone_from=PdfReader(G + 'nen.pdf'))
them, H = w._add_object, 594.0
helv = them(D(Type=N('/Font'), Subtype=N('/Type1'), BaseFont=N('/Helvetica'), Encoding=N('/WinAnsiEncoding')))
zadb = them(D(Type=N('/Font'), Subtype=N('/Type1'), BaseFont=N('/ZapfDingbats')))
DA = '/Helv 11 Tf 0.137 0.173 0.212 rg'
truong = ArrayObject()
for o in json.load(open(G + 'o.json')):
    k, le = .75, 0 if o['kieu'] == 'tich' else 3.5
    x0, x1 = o['x'] * k + le, (o['x'] + o['w']) * k - le
    y1, y0 = H - o['y'] * k - le, H - (o['y'] + o['h']) * k + le
    trang = w.pages[o['trang']]
    a = D(Type=N('/Annot'), Subtype=N('/Widget'), Rect=ArrayObject([F(round(v, 2)) for v in (x0, y0, x1, y1)]), T=TextStringObject(o['ten']), TU=TextStringObject(o['goi']), F=NumberObject(4), P=trang.indirect_reference)
    b, c = x1 - x0, y1 - y0
    if o['kieu'] == 'tich':
        dau = f'q 0.173 0.290 0.369 rg {b*.06:.2f} {c*.06:.2f} {b*.88:.2f} {c*.88:.2f} re f 1 1 1 RG 2 w 1 J 1 j {b*.25:.2f} {c*.5:.2f} m {b*.43:.2f} {c*.31:.2f} l {b*.75:.2f} {c*.7:.2f} l S Q'
        bb = ArrayObject([F(0), F(0), F(round(b, 2)), F(round(c, 2))])
        co = them(dong(dau.encode(), Type=N('/XObject'), Subtype=N('/Form'), BBox=bb, Resources=DictionaryObject()))
        khong = them(dong(b'q Q', Type=N('/XObject'), Subtype=N('/Form'), BBox=bb, Resources=DictionaryObject()))
        a.update(D(FT=N('/Btn'), V=N('/Off'), AS=N('/Off'), AP=D(N=D(Co=co, Off=khong)), MK=D(CA=TextStringObject('4')), DA=TextStringObject('/ZaDb 0 Tf 0.173 0.290 0.369 rg')))
    else:
        a.update(D(FT=N('/Tx'), DA=TextStringObject(DA), V=TextStringObject('')))
        if not o['mot']:
            a[N('/Ff')] = NumberObject(4096)
    ref = them(a)
    truong.append(ref)
    if '/Annots' not in trang:
        trang[N('/Annots')] = ArrayObject()
    trang['/Annots'].append(ref)
w._root_object[N('/AcroForm')] = them(D(Fields=truong, NeedAppearances=BooleanObject(True), DA=TextStringObject(DA), DR=D(Font=D(Helv=helv, ZaDb=zadb))))
w._root_object[N('/Lang')] = TextStringObject('vi-VN')
w.add_metadata({'/Title': 'Màn hình Hôm nay của Report Hub: giải thích và phiếu góp ý', '/Author': 'MANI Medical Hanoi', '/Producer': '', '/Creator': ''})
w.write(sys.argv[1])
print('ô:', len(truong))
