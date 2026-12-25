"""Phân nhóm sản phẩm theo tên + công dụng ghi trên hồ sơ (chạy trước khi đọc tài liệu; Claude đọc tài liệu xong được sửa lại nhóm / loại).

Thiết bị = máy, hệ thống, bàn ghế, bộ đo khám. Dụng cụ = cầm tay, dùng lại sau tiệt khuẩn. Vật tư = dùng 1 lần, tiêu hao, cấy ghép.
R: bảng chính [(biểu thức trên tên đã bỏ dấu, nhóm, loại, chuyên khoa M mắt | R răng)], dòng khớp đầu tiên thắng. M, D: chia nhỏ loại nhãn khoa / nha khoa.
Bảng rút ra từ 2.043 hồ sơ đã rà tay ngày 23 và 24/12/2026: thêm quy tắc thì chạy test_vimda.py.
"""
import re,unicodedata as u
nz=lambda s:re.sub(r'\s+',' ',''.join(x for x in u.normalize('NFD',str(s)) if not u.combining(x)).lower().replace('đ','d')).strip()
TB,DC,VT='Thiết bị','Dụng cụ','Vật tư'
R=[ # (biểu thức trên tên, nhóm, loại sản phẩm, chuyên khoa hoặc None)
# nhãn khoa: vật tư cấy ghép, tiêu hao
(r'chat can quang(?!.*nhuom).*(mat|vong mac)',VT,'Chất cản quang chụp đáy mắt','M'),(r'(chat|thuoc|dung dich).{0,20}nhuom|nhuom bao',VT,'Thuốc nhuộm bao, màng','M'),
(r'hop dat (thuy tinh the|the thuy tinh)',VT,'Dụng cụ đặt thủy tinh thể','M'),(r'(vong|dung cu).{0,12}(mo rong|gian|banh) (mong mat|dong tu)',VT,'Móc mống mắt, dụng cụ mở đồng tử','M'),
(r'(dau|day dan|que) laser',VT,'Vật tư máy phaco, dịch kính','M'),(r'quang tri lieu.*(nhan|giac mac)|riboflavin',VT,'Riboflavin chiếu giác mạc','M'),
(r'dot (dien )?luong cuc.*(mat|nhan)',DC,'Kẹp, đầu đốt lưỡng cực','M'),(r'(ho )?thau kinh.*(phau thuat|nhan khoa|dich kinh|vong mac|laser)',None,'Thấu kính khám, phẫu thuật mắt','M'),
(r'quan sat ban phan sau.*dung mot lan',VT,'Thấu kính khám, phẫu thuật mắt','M'),(r'nhuoc thi|sac giac|lang kinh|soi bong dong tu|kinh lup (kham|hai) mat|thuoc (do )?(thau|lang) kinh|que kham mi',TB,'Máy đo, khám khúc xạ, nhãn áp','M'),
# nha khoa: tên không có chữ răng
(r'(do chieu dai|dinh vi).{0,12}(ong tuy|chop)|(cat|bom|len nhiet).{0,25}(tram bit|ong tuy|gutta)|cay len nhiet|may.*ong tuy',TB,'Máy nội nha','R'),
(r'mong mat nhan tao',VT,'Mống mắt nhân tạo','M'),
(r'(dung cu|sung|bom|ong|bo|cartridge|vo boc|day|dau).{0,30}(dat|bom|day|lap dat|cay|tiem|dan).{0,18}(thuy tinh the|the thuy tinh|iol)|unfolder|vo boc va buong thu',VT,'Dụng cụ đặt thủy tinh thể','M'),
(r'vong cang bao',VT,'Vòng căng bao','M'),(r'moc mong mat|banh mong mat|gian dong tu|mo rong dong tu',VT,'Móc mống mắt, dụng cụ mở đồng tử','M'),
(r'(tan|che|kim|dau|tip|tay cam|cat).{0,20}(nhan )?(thuy tinh the|the thuy tinh|phaco)',None,'Tay cầm, đầu tip phaco','M'),
(r'kinh ap trong|contact lens|orthok|kinh tiep xuc',VT,'Kính áp tròng','M'),(r'dung dich.{0,40}(kinh ap trong|kinh tiep xuc)',VT,'Dung dịch kính áp tròng','M'),
(r'(dung cu|bo).{0,12}(thong|nong) (tuyen le|le dao)',DC,'Dụng cụ phẫu thuật mắt cầm tay','M'),(r'^(?!.*(may|dung cu|kinh hien vi|dau cat|vat tu|bo |he thong)).*(thuy tinh the|the thuy tinh|thau kinh noi nhan)',VT,'Thủy tinh thể nhân tạo','M'),
(r'chat nhay|dich nhay|chat lam day.*nhan khoa|visco|hyaluronat.*(mat|nhan)',VT,'Chất nhầy phẫu thuật mắt','M'),
(r'nuoc mat nhan tao|dung dich nho mat|gel.*(nho mat|tra mat)|nho mat',VT,'Nước mắt nhân tạo, nhỏ mắt','M'),
(r'(nhuom|chat nhuom).{0,50}(bao|vong mac|day mat|mang)|nhuom mang',VT,'Thuốc nhuộm bao, màng','M'),
(r'(chat|dau|khi).{0,25}(chen ep|ap|an do).{0,15}(noi nhan|vong mac)|dau silicon|khi no|perfluoro|noi nhan tam thoi',VT,'Dầu, khí nội nhãn','M'),
(r'(van|ong|dung cu|shunt|stent).{0,30}(dan luu|vi thong|vung be).{0,40}(glaucoma|glocom|be|nhan ap)?.*(glaucom|glocom|vung be|tang nhan ap)|dan luu.*(glaucom|glocom)',VT,'Dẫn lưu glôcôm','M'),
(r'(day|ong).{0,20}(silicon\w*|thong|dat).{0,30}(le|sup mi)|nut diem le|le quan|le dao(?!.*dung cu)',VT,'Vật tư lệ đạo, sụp mi','M'),
(r'dung dich.{0,20}(rua|tuoi).{0,20}(noi nhan|mat)|bss|can bang muoi',VT,'Dung dịch rửa nội nhãn','M'),
(r'dao kim cuong',DC,'Dao kim cương','M'),
(r'dao.{0,40}(mat|nhan khoa|phaco|vi phau|vong mac)',VT,'Dao phẫu thuật mắt','M'),
(r'(cassette|day tuoi hut|bo day|tui chua|chua chat ban|dau cat dich kinh|bao chup|dau (dot|laser)|day dan laser|que sang|dau noi|chuyen doi).{0,60}(mat|dich kinh|phaco|phau thuat|laser|tuoi)?.*(mat|dich kinh|phaco|tuoi hut|laser)|dau cat dich kinh|vat tu tieu hao.*(phaco|dich kinh)|hut rua nguoc|bo dung cu tuoi hut|^bo day tuoi hut|trocar.*(mat|vong mac|dich kinh)',VT,'Vật tư máy phaco, dịch kính','M'),
(r'kim.{0,12}(hut rua|tuoi hut)|kim bom rua|cannula.*(mat|nhan)|ong thong.*nhan khoa',None,'Kim, cannula nhãn khoa','M'),
(r'que (bong )?tham (hut )?dich|que bong tham|spear|bong tham',VT,'Que thấm dịch',None),
(r'chi (khau|phau thuat).*(mat|nhan)',VT,'Chỉ khâu nhãn khoa','M'),
# nhãn khoa: thiết bị
(r'(he thong|may).{0,30}(phaco|dich kinh)|phaco.*he thong',TB,'Máy phaco, cắt dịch kính','M'),
(r'laser.*(nhan khoa|mat|vong mac|yag|quang dong|khuc xa)|(mat|vong mac|nhan khoa).*laser',TB,'Máy laser mắt','M'),
(r'(kinh hien vi|hien vi).{0,20}(phau thuat).{0,60}(mat|nhan|vong mac)',TB,'Kính hiển vi phẫu thuật mắt','M'),
(r'sinh hien vi|den khe|slit',TB,'Đèn khe, sinh hiển vi','M'),
(r'chup.*(day mat|vong mac|giac mac|nhan cau|ban phan|mat truoc|huynh quang|mach vong)|(cat lop|oct).*(mat|vong mac|giac mac|nhan)|ho tro chup.*(mat|nhan)|quan sat ban phan sau|noi soi nhan khoa',TB,'Máy chụp, soi đáy mắt, OCT','M'),
(r'sieu am.*(mat|nhan)|sinh trac',TB,'Siêu âm, sinh trắc mắt','M'),
(r'nhan ap|thi truong|khuc xa|do cong giac|thi luc|trong kinh|noi mo giac|giac mac.*(do|may)|(do|dem|may).*giac mac|kho mat|dien vong mac|so kinh|thu kinh|thau kinh.*(kham|dieu tri|quan sat)|soi.*(mat|day mat)|do.*(mat|tien phong)|phu hoi giac mac|can thi|do mat|kham mat|ap lanh.*nhan',TB,'Máy đo, khám khúc xạ, nhãn áp','M'),
(r'(ban|ghe|bo ban ghe)\b.{0,30}(mat\b|nhan khoa|kham)|ban ghe kham',TB,'Bàn, ghế khám và mổ mắt','M'),
# nhãn khoa: dụng cụ
(r'soi goc tien phong|goniosc',DC,'Kính soi góc','M'),
(r'(dung cu|banh mi|keo|kep|kim|thia|kim kep|forcep|vong co dinh|khoan giac).*(nhan khoa|mat|giac mac|cung mac|le|noi nhan|dich kinh|thuy tinh|kinh trong)|khoan giac mac|dung cu.*nhan the',DC,'Dụng cụ phẫu thuật mắt cầm tay','M'),
# nha khoa: vật tư
(r'composite|tram (rang|bit)|vat lieu (tram|han)|glass ionomer|gic\b|xi mang (gan|han|nha|tram|rang)|sealant|amalgam',VT,'Vật liệu trám, xi măng','R'),
(r'keo dan.*(nha|rang|men|nga|composite)|bonding|axit xoi mon|soi mon|primer',VT,'Keo dán, xói mòn','R'),
(r'tay trang|lam trang rang|whitening|bleach',VT,'Tẩy trắng răng','R'),
(r'gutta|con (giay|chinh|phu|nha)|ong tuy|noi nha\b|tuy rang|canxi hydroxit|mta\b|boi tron ong|calcium',VT,'Vật liệu nội nha','R'),
(r'(file|tram).{0,30}(nha|tuy|xoay|niti|may|tay|noi)|dua ong tuy|^tram\b',VT,'Trâm nội nha','R'),
(r'mui khoan.*(nha|rang|implant|kim cuong|carbide|xuong)?|mui mai|mui danh bong|dai danh bong|dia danh bong|danh bong',VT,'Mũi khoan, đánh bóng','R'),
(r'implant|tru (cay|phuc hinh|lien ket|chan rang)|cay ghep nha|abutment|chan rang|tru lanh thuong|nha khoa.*tru|cay ghep.*rang',VT,'Implant, trụ phục hình','R'),
(r'xuong (nhan tao|ghep|di chung|dong loai|tong hop)|bot xuong|mang (collagen|xuong|chan)|ghep xuong|collagen',VT,'Xương ghép, màng','R'),
(r'mac cai|day cung|chinh nha|khay (nieng|trong|chinh)|nieng rang|khau chinh|thun|minivis|vit chinh',VT,'Vật tư chỉnh nha','R'),
(r'lay dau|alginate|cao su lay|silicon.*(dau|rang)|thach cao|sap (nha|can|la)|khay lay dau',VT,'Vật liệu lấy dấu','R'),
(r'phoi (su|rang)|su (nha|rang|ep|thoi)|zirconia|rang (su|gia|nhua)|ham gia|nhua (nen|tu cung|nha|lam)|resin|phuc hinh|veneer|mao rang|khung (ham|kim loai)|hop kim.*(nha|rang)|lam (rang|sang)|bot su',VT,'Phục hình răng','R'),
(r'(kim|thuoc|gel|bom).{0,15}(te|tiem te).{0,30}|kim nha khoa|kim tiem nha|gay te',VT,'Kim, gây tê nha khoa','R'),
(r'phim.*(rang|nha)|cam bien.*(rang|nha|x)',VT,'Phim, cảm biến X-quang nha','R'),
(r'chong sau|fluor|veneers|vec ni|ve sinh rang mieng|kem danh rang|nuoc suc mieng|chi nha khoa|ban chai|chat pha.*mang|phat hien (sau|mang)',VT,'Chăm sóc, phòng ngừa răng miệng','R'),
(r'de cao su|dam cao su|chem|dai (tram|kim loai|nhua)|khuon tram|ong hut (nuoc bot|nha)|dau hut|tam bong|co (boi|quet)|giay can|mieng (can|trai)|cach ly|bao ve nuou|chi co nuou|cam mau.*(rang|nha)|xop cam mau',VT,'Tiêu hao nha khoa','R'),
# nha khoa: thiết bị
(r'ghe.*(nha|rang)|may.*(nha khoa|rang)|(nha khoa|rang).*(may|he thong)|don vi nha|scan.*(rang|mieng|trong|nha)|quet.*(rang|mieng|dau|nha)|trong mieng|den (quang trung hop|tram|tay trang)|quang trung hop|cone ?beam|cbct|panoram|toan canh|dinh vi chop|cao voi|lay cao|may (tron|khuay|noi nha\b|cam implant|nong chay)|camera.*mieng|lo (nung|thieu|su)|cad|cam\b|in 3d|noi hap|say tay khoan|tra dau',TB,'Máy, ghế, thiết bị nha khoa','R'),
(r'tay khoan|micro ?motor|mo to|dong co nha|dau (cao|lay cao)',TB,'Tay khoan nha khoa','R'),
# nha khoa: dụng cụ
(r'(kim|kep|keo|dung cu|bay|khay|cay|guong|tham tram|nao|dao|banh|bo dung cu|gia do|giu|tuoc no vit|ngam|kiem|hop dung|ong tiem|dung cu cam).*(nha|rang|implant|nho|chinh|nuou|mieng|noi nha\b|cao)|kim nho rang|bay rang',DC,'Dụng cụ nha khoa cầm tay','R'),
]
EYE=re.compile(r'\b(?:sinh hien vi|den khe|nhan ap|thi truong|tien phong|cung mac|mi mat|soi goc|kinh ap trong|so kinh|trong kinh|tuoi hut|tu cuong|yag|mong mat|le quan|diem le|vung be|nhuom bao|dich nhay|thu kinh|slitlamp|slit|thau kinh|soi day|kham mat)|'+r'\bmat\b|nhan khoa|nhan cau|vong mac|giac mac|thuy tinh the|the thuy tinh|dich kinh|mong mat|noi nhan|glaucom|phaco|le dao|khuc xa|thi luc|dong tu')
DEN=re.compile(r'nha khoa|\brang\b|nieu rang|noi nha\b|tuy rang|implant|chinh nha|khoang mieng|\brang ham mat|phuc hinh|\bnuou|\bnha\b|cay ghep xuong ham|\bham mat|mac cai|composite|trong mieng|mui khoan|lay dau|zirconia|chan rang')
nzm=lambda s:nz(re.sub(r'(?i)m(ặ|ậ|ấ)t',lambda m:{'ặ':'mawt','ậ':'maat','ấ':'maax'}[m[1].lower()],u.normalize('NFC',str(s))).replace('hàm mawt','hàm mặt').replace('Hàm mawt','Hàm mặt'))
KHONG=re.compile(r'bang cuon|bo khan|khan phau|dinh noi tuy|lam day da|tao nhip|sieu am ch(a|u)n doan|gel boi tron|khu khuan|ngam rua|\blau\b|mat na tho|wl.?clean|bang (dinh|ca nhan|gac|thun)|\bao (choang|phau)|gang (tay|kham)|khau trang')
CHAC=re.compile(r'nhan khoa|phau thuat mat|kham mat|nhan cau|vong mac|giac mac|thuy tinh the|dich kinh')
def ck(t):
    e,d=len(EYE.findall(t)),len(DEN.findall(t))
    return 'Nhãn khoa' if e>d else 'Nha khoa' if d else 'Khác'
HEAD=re.compile(r'^(ho |bo )?(may|he thong|sinh hien vi|den (khe|soi|chieu|quang|led|mo|phau)|kinh hien vi|kinh lup|thiet bi|ban|ghe|ban ghe|bang (thu|kiem|bieu)|monitor|man hinh|camera|nguon sang|tu|lo|noi|mat na (kham|thu)|bo (ban|ghe|do|thu|xu li|xu ly|kinh thu)|gong thu|thuoc (thau|lang)|mo to|dong co|tay khoan)\b')
def phan(ten,mdsd='',tm='',txt='',macdinh=''):
    t=nz(ten); m=nz(mdsd); full=t+' . '+m
    if re.match(r'(chi tiet )?theo (phu|phụ)|^$',t): t=nz(tm)+' '+m[:160]; full=t+' '+m
    chi=ck(nzm(str(ten)+' . '+str(mdsd)))
    if KHONG.search(t): chi='Khác'
    may=bool(HEAD.search(t)); ds=sorted(R,key=lambda x:0 if (x[1]==TB)==may else 1) if may else R
    for rx,g,l,c in ds:
        if re.search(r'\b(?:'+rx+')',t):
            if may and g!=TB and not re.search(r'vat tu|dung mot lan|dung 1 lan',t): continue
            if c=='M' and chi=='Nha khoa' or c=='R' and chi=='Nhãn khoa': continue
            if c=='R' and chi=='Khác' and macdinh!='R' : continue
            if c=='M' and chi=='Khác' and not re.search(r'kham|sinh hien vi|den khe|thu kinh|nhuoc thi|sac giac|lang kinh|tuyen le',t): continue
            k={'M':'Nhãn khoa','R':'Nha khoa'}.get(c,chi)
            if g is None: g=VT if re.search(r'(dung|su dung) (mot|1) lan|dung 1 lan|vo (trung|khuan).*(mot|1) lan',full) else (DC if re.search(r'tay cam|tai su dung|dung lai|tiet khuan lai',full) else VT)
            if g==VT and l not in('Thủy tinh thể nhân tạo',) and re.search(r'tai su dung|su dung (lai )?nhieu lan|dung lai nhieu lan',full) and not re.search(r'mot lan|1 lan',full) and l in('Dao phẫu thuật mắt','Kim, cannula nhãn khoa','Dụng cụ đặt thủy tinh thể','Móc mống mắt, dụng cụ mở đồng tử'): g=DC
            if g==DC and re.search(r'(dung|su dung) (mot|1) lan|dung 1 lan',t): g=VT
            return g,l,k
    # ngoài danh mục: đoán nhóm
    g=TB if may else DC if re.search(r'^(ho |bo )?(dung cu|kim (kep|bam)|keo|kep|banh|panh|tay cam|khay|hop)',t) and not re.search('mot lan|1 lan',full) else VT
    if re.search(r'thuoc thu|xet nghiem|ivd|hieu chuan|kiem soat|moi truong',t): return VT,'Xét nghiệm, sinh phẩm','Khác'
    return g,{'Thiết bị':'Thiết bị khác','Dụng cụ':'Dụng cụ khác','Vật tư':'Vật tư khác'}[g],(chi if chi!='Nhãn khoa' or ck(nzm(ten))=='Nhãn khoa' or CHAC.search(nzm(mdsd)) else 'Khác')

M=[ # nhãn khoa: chỉ áp cho hồ sơ đang ở nhóm máy đo / thiết bị khác / vật tư khác
(r'he thong phau thuat phaco',TB,'Máy phaco, cắt dịch kính'),(r'^(bo )?(ban|ghe|giuong)\b',TB,'Bàn, ghế khám và mổ mắt'),(r'excimer|femto',TB,'Máy laser khúc xạ, tạo vạt giác mạc'),(r'ban phan sau',TB,'Kính hiển vi phẫu thuật mắt'),(r'que thu kho',VT,'Que thử khô mắt'),
(r'(cat,? tao vat|tao vat giac mac|tat khuc xa bang laser|giac mac.*bang laser|laser.*(vat giac mac|khuc xa))',TB,'Máy laser khúc xạ, tạo vạt giác mạc'),
(r'lien ket cheo|cuc tim|phuc hoi giac mac',None,'Chiếu tia, liên kết chéo giác mạc'),
(r'bo tao ap luc hut',VT,'Vật tư máy laser khúc xạ'),
(r'bang (thu|kiem tra|do|bieu do)|chieu.{0,16}thi luc|man hinh.*thi luc|thu thi luc|kiem tra thi luc|sac giac|do tuong phan|do thi luc',TB,'Bảng, máy thử thị lực'),
(r'nhan ap',TB,'Máy đo nhãn áp'),(r'thi truong',TB,'Máy đo thị trường'),(r'kho mat|que kham mi',TB,'Máy khám, điều trị khô mắt'),
(r'mat na|thu so kinh|(bo|gong).{0,12}(thu kinh|kinh thu)|thu.{0,8}kinh|thuoc (thau|lang) kinh|lang kinh',TB,'Bộ thử kính, mặt nạ khúc xạ'),(r'trong kinh',TB,'Máy đo tròng kính'),
(r'(den|dau den).{0,6}(soi|kham)|soi bong dong tu',TB,'Đèn soi đáy mắt, soi bóng đồng tử'),
(r'^(?!.*(mat na|truc|laser|thu)).*(khuc xa|do do cong giac mac tu dong cam tay)',TB,'Máy đo khúc xạ'),(r'noi mo|ban do giac mac|be day giac mac|do loi giac mac|do (cong|day) giac mac(?!.*khuc xa)|^may do do cong',TB,'Máy đo giác mạc, tế bào nội mô'),
(r'chieu dai truc|cong suat thuy tinh the',TB,'Siêu âm, sinh trắc mắt'),(r'can thi|nhuoc thi',TB,'Máy tập nhược thị, kiểm soát cận thị'),
(r'khuc xa|quang sai|kiem tra mat da chuc nang|do mat da nang',TB,'Máy đo khúc xạ'),
(r'\b(ban|ghe)\b',TB,'Bàn, ghế khám và mổ mắt'),(r'kinh hien vi phau',TB,'Kính hiển vi phẫu thuật mắt'),(r'kinh (lup|loup)',TB,'Kính lúp'),
(r'dien (vong mac|sinh ly)',TB,'Máy đo điện võng mạc'),(r'ap lanh',TB,'Máy áp lạnh'),(r'thau kinh|kinh kham',VT,'Thấu kính khám, phẫu thuật mắt'),
(r'phan ung viem|thiet bi kham mat|khoang cach dong tu',TB,'Máy khám mắt khác'),(r'vo boc va buong',VT,'Tay cầm, đầu tip phaco'),(r'muoi can bang',VT,'Dung dịch rửa nội nhãn'),(r'dan luu thuy dich',VT,'Vật tư máy phaco, dịch kính'),
]
MX={'Máy đo, khám khúc xạ, nhãn áp','Thiết bị khác','Vật tư khác','Bàn, ghế khám và mổ mắt','Kính hiển vi phẫu thuật mắt','Máy laser mắt'}
D=[ # nha khoa
(r'boi tron tay khoan|dau tay khoan',VT,'Tiêu hao nha khoa'),(r'dao mo dien',TB,'Dao mổ điện'),(r'^phim x|bao bao ve phim',VT,'Phim X-quang nha khoa'),(r'tui hap',VT,'Tiêu hao nha khoa'),(r'(tru|dung cu).{0,20}scan|dung cu thao lap lay dau',DC,'Dụng cụ cắm implant'),(r'^tru |^(bo )?chan rang nhan tao$',VT,'Implant, trụ phục hình') ,(r'cao voi',TB,'Máy cạo vôi, thổi cát'),(r'may cat con',TB,'Máy nội nha'),(r'dan ham gia|bot su',VT,'Phục hình răng'),(r'may lay dau',TB,'Máy quét, lấy dấu số'),(r'(nghi?eng|nghien) bot xuong|bo dung cu ghep xuong',DC,'Dụng cụ cắm implant'),(r'noi nha$',None,'NOINHA'),(r'thach cao',VT,'Vật liệu lấy dấu, làm khuôn'),
# nha khoa (tiếp): áp cho mọi hồ sơ nha khoa, khớp đầu tiên thắng
(r'dinh, nep, vit|chan thuong chinh hinh|dong mach|van cam mau|noi soi co tu',None,'KHAC'),
(r'(kinh hien vi|kinh lup|kinh mat 3d|kinh bao ve|den ket hop voi kinh lup)',TB,'Kính lúp, kính hiển vi nha khoa'),
(r'den.{0,10}(tram|quang trung hop|tay trang)|may tram',TB,'Đèn trám, tẩy trắng'),
(r'phu kien ghe|tay khoan(?!.*(ong|cho))|motor dien|dong co|tay thoi cat|tay dieu tri',TB,'Tay khoan, động cơ nha khoa'),
(r'(xu ly duong ong nuoc)',VT,'Tiêu hao nha khoa'),(r'day (nuoc|truyen nuoc)',VT,'Phụ kiện máy nha khoa'),
(r'\bghe\b|ban phau|nha khoa di dong',TB,'Ghế, máy nha khoa di động'),
(r'camera ky thuat so.*lup',TB,'Kính lúp, kính hiển vi nha khoa'),
(r'giay (lay dau|kiem tra)|articulating',VT,'Tiêu hao nha khoa'),
(r'vat lieu nhua in 3d|nhua in 3d',VT,'Nhựa in 3D'),(r'(quet|scan).{0,30}(mieng|rang|khuon mat|vi tri|lay dau|nha khoa)|may lay dau|he thong lay dau|thiet bi lay dau|intraoral',TB,'Máy quét, lấy dấu số'),
(r'x.?quang|cone beam|toan canh|camera|cam bien|hinh anh|phim|sensor',TB,'X-quang, CT, hình ảnh nha khoa'),
(r'phat hien sau',TB,'X-quang, CT, hình ảnh nha khoa'),
(r'laser',TB,'Máy laser nha khoa'),(r'cao voi|thoi cat|mang bam|voi rang|danh bong.*sieu am|sieu am danh bong',TB,'Máy cạo vôi, thổi cát'),
(r'nen khi|may hut|hut (dich|trung tam)|hut chan khong',TB,'Máy hút, máy nén khí'),(r'\bhap\b|rua va khu|rung rua',TB,'Tiệt trùng, rửa dụng cụ'),
(r'cat con',VT,'Vật liệu nội nha'),
(r'(may|he thong|thiet bi|robot).{0,45}(implant|cay ghep|cam tru|dat tru|khoan xuong|cat xuong|phau thuat xuong|dieu huong|dinh vi phau|cam rang|cay ghep|cam vat lieu|tich hop xuong)',TB,'Máy cắm implant, cắt xương'),
(r'bom rua|(kim|dung dich).{0,30}(ong tuy|noi nha)|tram bit|gutta|len doc|do chieu dai ong tuy khac',None,'NOINHA'),
(r'(may|thiet bi|cay len|dinh vi).{0,30}(noi nha|tuy|len nhiet|chop)|may len',TB,'Máy nội nha'),
(r'tram (noi nha|dieu tri tuy)|dua ong tuy|cay lay tuy|mui (noi nha|lay tuy|ve sinh tuy)',VT,'Trâm, mũi nội nha'),
(r'may cat (rang|con)|may khac',TB,'Máy phay, labo'),
(r'tiem.*(te|gay te)',TB,'Kim, gây tê nha khoa'),
(r'chi (khau|khong tieu|phau)',VT,'Chỉ khâu'),(r'ban sao chan rang|oc lanh|nap lanh|phu kien thiet bi nha khoa',VT,'Implant, trụ phục hình'),
(r'(chot|soi) (soi|gia co)|gia co (rang|nha khoa)|chot cam gia co',VT,'Chốt sợi, sợi gia cố'),
(r'^(bo )?(dung cu|khay|bo dung cu|bo phau thuat).{0,60}(implant|chan rang|cay ghep|nang xoang|phuc hinh)|dung cu chinh rang|bo phau thuat tru',DC,'Dụng cụ cắm implant'),
(r'tai tao (xuong|mo)|cam mau dang non|ptfe|bang vet thuong|bang ep|ghep xuong|xuong (nhan|ghep)|mang (collagen|tai)',VT,'Xương ghép, màng'),
(r'(nep|vit) co dinh',VT,'Nẹp vít hàm mặt'),
(r'^(?!vat lieu|dung cu, khi cu).*(kem|dung cu|thuoc do).{0,40}(chinh nha|mac cai)',DC,'Dụng cụ chỉnh nha'),
(r'mac cai|khi cu|chinh hinh rang|gummetal|chinh nha|khay can chinh',VT,'Vật tư chỉnh nha'),
(r'khuon tram|dai tram|khuon va dai|de (tram|bao ve)|bo de|gac|goi do|giay lot|khan|gon cuon|tui hap|tam bao ve mieng|co nuou|che nuou|cam mau|hut nuoc bot|tiet trung|chat phu nha khoa khac',VT,'Tiêu hao nha khoa'),
(r'giam (e|nhay)|viem nuou|vecni (bao|nha|dung trong)|dieu tri rang mieng|mousse|sau rang|dieu tri rang$|brine|dan ham gia|cham soc|khang khuan',VT,'Chăm sóc, phòng ngừa răng miệng'),
(r'tay trang',VT,'Tẩy trắng răng'),
(r'xu ly be mat|sua soan (rang|xoang)|tao bam|lam uot|^keo dan(?!.*niem mac)',VT,'Keo dán, xói mòn'),(r'keo dan niem mac',VT,'Tiêu hao nha khoa'),
(r'(banh|nao|kep|kim|keo|dung cu).{0,40}(phau thuat|mieng|moi|xuong|o rang|tram|mai ke|kham|dan lien)|dao mo|ong hut phau|gia khop|dung cu bom|paste pak|mai ke',DC,'Dụng cụ nha khoa cầm tay'),
(r'mui (cat|dieu tri|laser)|dau tip|tip cua',DC,'Mũi, đầu tip siêu âm'),
(r'(noi dai).*mui khoan',DC,'Dụng cụ nha khoa cầm tay'),(r'mui khoan|mui.*(danh bong|mai)|danh bong|khoan mai|mai, danh',VT,'Mũi khoan, đánh bóng'),
(r'iveneer',VT,'Phục hình răng'),(r'khuon|lay dau|lay mau',VT,'Vật liệu lấy dấu, làm khuôn'),
(r'^mieng |bot cat',VT,'Tiêu hao nha khoa'),
(r'sap nha|graphene|rang kim loai|cau mao|lam (rang|nuou)',VT,'Phục hình răng'),(r'gan dan rang|\bhan rang',VT,'Vật liệu trám, xi măng'),
(r'^(vat lieu|dung cu,? vat (lieu|tu)|dung cu|thiet bi|vat tu).{0,12}(dung trong )?nha khoa( theo phu luc)?$',None,'Nhiều loại (xem phụ lục)'),
]
HNG=[('Rexxam','rexxam'),('Heidelberg Engineering','heidelberg'),('Crystalvue','crystalvue'),('Miray Medikal','miray'),('Rumex','rumex'),('Rodek','rodek'),('FiberTech','fibertech'),('OPTOTEK','optotek'),('Avedro (Glaukos)','avedro'),('Charmant','charmant'),('PlenOptika','plenoptika'),('DGH Technology','^dgh'),('Chongqing Kanghuaruiming','kanghuaruiming'),('Keeler','clewer hill|accutome d.b.a. keeler'),('Surgical Specialties','surgical specialties'),('Meridian Medical','^meridian'),('Natus Medical','natus'),('3DISC','3d imaging'),('Terrats Medical','terrats'),('NTI-Kahla','^nti'),('DynaFlex','dyna ?flex'),('Elos Medtech','elos medtech'),('Acteon (Satelec, Sopro)','acteon'),('Neodent','neodent|jjgc|supremo'),('Cerkamed','cerkamed'),('Straumann','straumann'),('SIC invent','sic invent'),('Biolase','biolase'),('Bredent','bredent'),('Medentika','medentika'),('Karl Kaps','karl kaps'),('MicroSurgical Technology (MST)','microsurgical tech'),('This AG','^this$'),('Icare Finland','icare finland'),('Unique Technologies','unique tech'),('Emtron','emtron'),('Mabel Makina','mabel'),('SIE Surgical Instrument Engineering','^sie'),('Schwind','schwind'),('Moria','^moria'),('Bego','^bego'),('Yamahachi','yamahachi'),('Union Dental','union dental'),('Devine Meditech','devine medi'),('Alsanza','alsanza'),('DIO','^dio$'),('CSO','^c\\.s\\.o'),('PMS Tuttlingen','^pms prec'),('Vigodent','vigodent'),('Coltene','coltene'),('Medicom','medicom'),('Zepf','zepf'),('Kordon Tip','kordon'),('Iveneer','iveneer'),('Inami','^i?nami$'),('Unicos','unicos'),('Nidek','nidek')]
def hang2(h):
    t=nz(h)
    for a,p in HNG:
        if re.search(p,t): return a
    return re.sub(r',\s*(Co|S\.?A|S\.L|Sl)$','',h)
def moji(s):
    if 'phaco' in s and 'á»' in s or 'Ã¡Â»' in s and 'phaco' in s: return 'Hệ thống phẫu thuật phaco'
    for _ in range(3):
        if 'Ã' not in s: break
        try: s=s.encode('cp1252','ignore').decode('utf8','ignore')
        except Exception: break
    return s
def sua(ten,mdsd,g,l,k,hang=''):
    t=nz(ten); m=nz(mdsd)
    if k=='Khác':
        if hang in('Oasis Medical',) or re.search(r'\bmat\b',m) and re.search(r'sieu am mat|kham va dieu tri mat|benh ve mat',m): k='Nhãn khoa'; l='Que thấm dịch' if 'tham' in t else 'Siêu âm, sinh trắc mắt' if 'sieu am' in t else 'Bàn, ghế khám và mổ mắt' if 'ban' in t else l
        elif 'ban phan sau' in t: k='Nhãn khoa'; g=TB; l='Kính hiển vi phẫu thuật mắt'
        elif re.search(r'dung cu',t) and hang in('Asico','Geuder','Charmant'): k='Nhãn khoa'; g=DC; l='Dụng cụ phẫu thuật mắt cầm tay'
    if k=='Nha khoa' and re.search(r'^(ban|ghe|den) phau thuat|laser co2|hien vi phau thuat',t) and not re.search(r'nha khoa|rang',t):
        k='Nhãn khoa' if re.search(r'nhan khoa|\bmat\b(?!.*tham my)',m) and 'hien vi' in t else 'Khác'; l='Thiết bị khác'
    if k=='Nhãn khoa' and l in MX:
        for p,a,b in M:
            if re.search(p,t): g=a or (TB if re.search(r'^(may|he thong|thiet bi)',t) else VT); l=b; break
    if hang.startswith('MicroSurgical') and 'phau thuat' in t: return DC,'Tay cầm, đầu tip phaco','Nhãn khoa'
    if k=='Nha khoa' and t=='dung cu': return DC,('Dụng cụ cắm implant' if 'MIS' in hang else 'Dụng cụ nha khoa cầm tay'),k
    if k=='Nha khoa' and t.startswith('mang ngan'): return VT,'Xương ghép, màng',k
    if k=='Nha khoa':
        for p,a,b in D:
            if re.search(p,t):
                if b=='KHAC': return g,'Vật tư khác' if g==VT else l,'Khác'
                if b=='NOINHA': return (DC,'Dụng cụ nha khoa cầm tay',k) if 'len doc' in t else (TB,'Máy nội nha',k) if re.search('^may|^thiet',t) else (VT,'Vật liệu nội nha',k)
                g=a or g; l=b; break
    return g,l,k

