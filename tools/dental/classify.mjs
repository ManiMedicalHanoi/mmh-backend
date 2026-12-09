// Phân nhóm + gộp trùng giá nha khoa (09/12/2026): research/dental/{snk,p49}/products.jsonl ⇒ research/dental/out/rows.json (bảng giá đã gộp) + raw.json (từng biến thể theo nguồn).
// Luật gộp (người dùng chốt 09/12/2026): mỗi sản phẩm 1 dòng — cùng hãng + cùng tên dòng SP + cùng quy cách ⇒ gộp (2 sàn / nhiều trang đăng lại), giá khác nhau ⇒ lấy GIÁ CAO NHẤT.
import fs from 'fs'; import path from 'path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), D = path.join(ROOT, 'research/dental');
const rd = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(x => x && !x.gone) : [];
export const na = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const has = (s, re) => re.test(s);

// ---------- Nhóm sản phẩm MMH: [nhóm, nhóm con, phân loại] ----------
// Viết trên chữ KHÔNG DẤU, chữ thường. n = tên (+ tên biến thể), c = danh mục / loại / tag của sàn.
const EXCL = /may |^may|den (tram|quang|led)|den tay trang|chinh nha|mac cai|day cung|implant|labo|rang gia|rang composite|ham gia|khuon|banh |hop dung|cay tram|bo dung cu|dung cu tram|chen |bay tron|so mau|bang so|kem danh rang|ban chai|nuoc suc|chi nha khoa|giay cang/;
function endoMat(n) {
  if (has(n, /mta|bioceramic|bio.?c|biodentine|totalfill|iroot|bioroot|ceraseal|well-?root|endosequence|calcium silicate|pro ?root|rootfyx/)) return ['Trám bít ống tủy', 'MTA / Bioceramic', has(n, /sealer|tron san|tram bit/) ? 'Sealer bioceramic' : 'MTA / bioceramic'];
  if (has(n, /sealer|ah plus|ah 26|topseal|adseal|endomethasone|sealapex|apexit|guttaflow|tram bit ong tuy/)) return ['Trám bít ống tủy', 'Xi măng trám bít (Sealer)', 'Xi măng trám bít'];
  return null;
}
function classify(n, c, m, raw) {
  m = m || n; raw = String(raw || n).toLowerCase();
  const t = n + ' | ' + c;
  // --- TẨY TRẮNG --- (theo TÊN sản phẩm m; tên màu "Bleach" của composite không tính)
  const TT = /tay trang|bleach|whiten|opalescence|pola ?(office|day|night)|zoom|nitewhite|carbamide|hydrogen peroxide|whitesmile|beyond (max|solo|blast)|lapiss|endo-?white|icon vestibular|corewhite|the smile/;
  const TTX = /so danh bong|bot danh bong|choi |kinh (bao ve|bao ho)|xi mang|vien sui|hop ngam|co nuou|consepsis|nha chu|rang composite|picasso|compo[sz]i|bond|prophy|tuyp danh bong|dia danh bong|glaze|bot su|luxatemp|kem (danh|trang) rang|kem danh trang|ban chai|nuoc suc|parabond|vaseline|retraction/;
  if (has(m, TT) && !has(m, TTX)) {
    if (has(m, /^den |den tay trang|lamp|he thong den|may tay trang/)) return ['Tẩy trắng', 'Thiết bị & phụ kiện', 'Đèn tẩy trắng'];
    if (has(m, /che nuou|gingival|gingiva|opaldam|block ?out|\bdam\b/) && !has(m, /\d+ ?%/)) return ['Tẩy trắng', 'Che nướu', 'Che nướu (bảo vệ lợi)'];
    if (has(m, /chong e|e buot|desensiti|ultra ?ez|soothe|giam e|nhay cam/)) return ['Tẩy trắng', 'Chống ê buốt', 'Chống ê buốt sau tẩy trắng'];
    if (has(m, /mieng ep|may ep|mieng nhua|tam (nhua|ep)|soft ?tray|banh (moi|ma)|retractor/)) return ['Tẩy trắng', 'Thiết bị & phụ kiện', 'Máng / phụ kiện tẩy trắng'];
    if (has(m, /chet tuy|endo|noi tuy|ong tuy/)) return ['Tẩy trắng', 'Tẩy trắng tại phòng', 'Tẩy trắng răng chết tủy'];
    if (has(m, /icon|dom trang|opalustre|mai mon/)) return ['Tẩy trắng', 'Tẩy trắng khác', 'Xử lý đốm trắng / mài mòn men'];
    if (has(m, /tai nha|home|take-?home|pola ?(day|night)|nitewhite|opalescence (pf|go)|\bgo\b|carbamide|\bcp\b|khay ngam|\b(1[0-6]|2[0-2]) ?%|\b[1-9] ?% /) && !has(m, /tai phong|office|boost|quick|\b(2[5-9]|3[0-9]|40) ?%/)) return ['Tẩy trắng', 'Tẩy trắng tại nhà', 'Gel tẩy trắng tại nhà'];
    if (has(m, /tai phong|office|boost|quick|\b(2[5-9]|3[0-9]|40) ?%|in-?office|hp max|whitespeed|flash|blast|max 5|solo|strong|w-gel|bleach.?n/)) return ['Tẩy trắng', 'Tẩy trắng tại phòng', 'Gel tẩy trắng tại phòng'];
    return ['Tẩy trắng', 'Tẩy trắng khác', 'Tẩy trắng (chưa rõ tại phòng / tại nhà)'];
  }
  if (has(c, /tay trang/) && has(m, /chong e|e buot|desensiti|giam e|nhay cam/) && !has(m, TTX)) return ['Tẩy trắng', 'Chống ê buốt', 'Chống ê buốt'];
  if (has(c, /tay trang/) && has(m, /che nuou|gingival barrier|blockdam|soft dam|dentto dam|blueseal/)) return ['Tẩy trắng', 'Che nướu', 'Che nướu (bảo vệ lợi)'];
  // --- KEO DÁN (BOND) ---
  if (has(n, /\b(cay|kep|nap|bang huong dan|gon|cuon|chi nha khoa|dau rung|dau bom|co bond|thun|da gan|nut dan|cao su|tay sonicfill|ong hut)\b|optiglaze|mazic glaze|to mau nhua|reliner|khay lay dau|bite ramp|bite turbo/)) return null;
  if (has(n, /mta|bioceramic|sealer|tram bit ong tuy|rootfyx/)) { const e = endoMat(n); if (e) return e; }
  if (has(n, /etch|axit|acid|phosphoric/) && !has(n, /citric|ong tuy|edta|bond|keo|primer|self.?etch|tu xoi mon|seft|monobond|su |porcelain|hf\b|hydrofluoric|ceramic etch|zirclean|zirconia/)) return ['Keo dán (Bond)', 'Etching', 'Axit xoi mòn (etching) men ngà'];
  if (has(n, /\bbond|bonding|adhesive|keo dan|keo gan|single bond|prime ?& ?bond|optibond|clearfil se|g-?premio|tetric n-?bond|scotchbond|adper|futurabond|all-?bond|ambar|i-?bond|xeno|excite|g-?bond|ibond/) && !has(n, /mac cai|chinh nha|ortho|bracket|xi mang|cement|gan mao|gan chot|labo|keo dan ham|dentur|phau thuat|surgical|kem dan|implant|luxabond|lung trung hop/)) {
    if (has(t, /universal|da nang|8th|the he (8|thu 8)|scotchbond universal|single bond universal|prime ?& ?bond universal|g-?premio|all-?bond universal|futurabond u|ambar universal|clearfil universal|tetric n-?bond universal|optibond universal/)) return ['Keo dán (Bond)', 'Bond Universal (đa năng)', 'Bond Universal'];
    if (has(t, /tu xoi mon|self.?etch|\bse\b|se bond|the he (6|7|thu 6|thu 7)|7th|6th|g-?bond|i-?bond|xeno|all.?in.?one|1 buoc|mot buoc|one step|easy one|ae bond/)) return ['Keo dán (Bond)', 'Bond tự xoi mòn (thế hệ 6, 7)', 'Bond tự xoi mòn'];
    if (has(t, /xoi mon toan phan|total.?etch|etch.?and.?rinse|the he (4|5|thu 4|thu 5)|5th|4th|single bond 2|adper single|optibond (fl|solo|s\b)|prime ?& ?bond (nt|xp|active)|excite|spectrum|magic bond|gen 5|tetric n-?bond(?! universal)|ambar(?! universal)/)) return ['Keo dán (Bond)', 'Bond xoi mòn toàn phần (thế hệ 4, 5)', 'Bond xoi mòn toàn phần'];
    return ['Keo dán (Bond)', 'Bond khác / chưa rõ thế hệ', 'Bond'];
  }
  if (has(n, /activator|xuc tac/) && has(n, /bond|one coat/)) return ['Keo dán (Bond)', 'Bond khác / chưa rõ thế hệ', 'Chất hoạt hoá bond'];
  if (has(n, /primer|silane|silan|g-?multi primer|monobond|ceramic primer|zirconia primer|z-?prime/) && !has(t, /mac cai|chinh nha|ortho/)) return ['Keo dán (Bond)', 'Primer / Silane', 'Primer / Silane'];
  // --- COMPOSITE --- (kiểu lỏng / đặc / nhộng xét theo TÊN; danh mục của sàn chỉ dùng khi tên không nói)
  if (has(t, /compo[sz]i|flowable|bulk ?fill|giomer|ormocer|nanohybrid|nano ?hybrid|filtek|z350|z250|tetric|estelite|g-?aenial|clearfil majesty|charisma|herculite|harmonize|neofil|beautifil|admira|grandio|venus|essentia|ceram\.?x|spectra|luna|empress direct|everx|sdr|smart dentin|sonicfill|activa|palfique|omnichroma|permaflo|sealant|tram bit ho ranh|permaseal/) && !has(n, /danh bong|mui|cay tram|dung cu|khuon|mac cai|chinh nha|gan mac cai|rang composite|nhua rang|den |may |bang so|so mau|chen|hop dung|banh |chot|tai tao cui|core|labo|nhua lam rang|nhua tu cung|xi mang gan/)) {
    if (has(n, /sealant|ho ranh|ultraseal|fissure/)) return ['Composite', 'Trám bít hố rãnh (Sealant)', 'Vật liệu trám bít hố rãnh'];
    if (has(n, /bulk|sdr|smart dentin|sonicfill|x-?tra (fil|base)|filtek one|fill-?up/)) return ['Composite', 'Composite Bulk Fill', has(n, /flow|long|sdr|smart dentin|base/) ? 'Bulk fill lỏng' : 'Bulk fill đặc'];
    if (has(n, /everx|soi thuy tinh|fiber.?reinforc|gia (co|cuong) soi|composite soi/)) return ['Composite', 'Composite gia cường sợi', 'Composite gia cường sợi'];
    if (has(n, /nhong|capsule|compule|unidose|cavifil/)) return ['Composite', 'Composite nhộng (capsule)', has(n, /flow|long/) ? 'Composite lỏng dạng nhộng' : 'Composite đặc dạng nhộng'];
    if (has(n, /\bflow|\bflo\b|flo-?v|long|injectable|permaflo|heavy flow/)) return ['Composite', 'Composite lỏng (Flow)', has(n, /injectable|high|heavy|tiem/) ? 'Composite lỏng độ nhớt cao / tiêm' : 'Composite lỏng'];
    if (has(n, /stain|phoi mau|nhuom|tint|mau nuou|gingiva|nhua phu|coat|glaze|paint on|diem mau|che mau|opaquer|blocker/)) return ['Composite', 'Composite phối màu / che màu / phủ', 'Composite phối màu, che màu, phủ bề mặt'];
    if (has(n, /permaseal|wetting|lam uot/)) return ['Composite', 'Composite khác', 'Chất phủ / làm ướt composite'];
    if (has(n, /componeer|veneer composite|indirect|gian tiep/)) return ['Composite', 'Composite khác', 'Veneer composite / gián tiếp'];
    if (has(t, /composite long/) && !has(n, /\bdac\b|paste|empress/)) return ['Composite', 'Composite lỏng (Flow)', 'Composite lỏng'];
    return ['Composite', 'Composite đặc (Universal)', has(n, /nano(?! ?hybrid)|nanofil|supra|z350|estelite|omnichroma|precis/) ? 'Composite đặc nano' : 'Composite đặc'];
  }
  // --- TRÂM / NỘI NHA ---
  const endo = has(t, /noi nha|ong tuy|endo|file|tram|reamer|broach|niti|protaper|waveone|reciproc/);
  if (endo && /trâm|file|reamer|broach|giũa|dũa|protaper|niti/.test(raw) && !/trám|bơm rửa|dung dịch|khuôn|mắc cài|lồng ngâm|hộp|thám trâm|palete|xi măng|cement|kim bơm|ống tiêm|côn|gel|xương|bone|lò nung|giá cắm|kìm|giữ trâm|làm sạch|clean pot|bộ đồ khám|file gãy|profiler|bôi trơn|dầu|vệ sinh/.test(raw) && has(n, /tram|file|reamer|broach|rua|protaper|waveone|reciproc|hyflex|jizai|mtwo|race|rogin|neolix|s3|shaper|gates|peeso|glide|pathfile|proglider|mani /) && !has(n, /^may|may noi nha|dinh vi chop|hop dung|thuoc do|cong|con |gutta|giay|ke |gia do|thuoc|ruler|stopper|vong cao su|nong may dau|kep|cay tham/)) {
    const mach = has(t, /tram may|may|rotary|niti|protaper (next|gold|universal|ultimate)(?! tay)|waveone|reciproc|hyflex|jizai|mtwo|race|neolix|xp.?endo|shaper|one ?curve|2shape|edm|r-?motion|s-?one|coxo|tf adaptive|w1|pliancy|gates|peeso|glide ?path|proglider|pathfile|engine|orifice|mo mieng|sx|sup-?taper|rogin|endostar|v ?taper|f360|easy|blue|gold/) && !has(n, /tram tay|hand|k-?file|h-?file|k ?file|h ?file|reamer|trâm gai|broach|c\+|c-pilot|flexofile/);
    if (!mach) {
      if (has(n, /broach|tram gai|gai/)) return ['Trâm tay', 'Trâm gai (Barbed broach)', 'Trâm gai'];
      if (has(n, /h-?file|h ?file|hedstr[oe]+m|\bh\b/)) return ['Trâm tay', 'H-File', 'H-File'];
      if (has(n, /reamer|k-?reamer/)) return ['Trâm tay', 'Reamer', 'Reamer'];
      if (has(n, /c\+|c-?pilot|c pilot|d.?finder|glider? ?finder|tim ong|scout|pathfinder|micro.?open/)) return ['Trâm tay', 'Trâm tìm ống tủy (C+, D-Finder…)', 'Trâm tìm / thông ống tủy'];
      if (has(n, /k-?file|k ?file|flexofile|k-?flex|nitiflex|k file/)) return ['Trâm tay', 'K-File', has(n, /niti/) ? 'K-File NiTi' : 'K-File'];
      if (has(n, /protaper|tay|hand/)) return ['Trâm tay', 'Trâm tay tạo hình (ProTaper tay…)', 'Trâm tay tạo hình'];
      if (has(n, /lentulo|len|spreader|plugger|leng/)) return ['Trám bít ống tủy', 'Dụng cụ trám bít', 'Lentulo / cây lèn'];
      return ['Trâm tay', 'Trâm tay khác', 'Trâm tay khác'];
    }
    if (has(t, /retreat|dieu tri lai|noi nha lai|d-?race|r-?endo|xp.?endo finisher r/)) return ['Trâm máy', 'Trâm điều trị lại (Retreatment)', 'Trâm điều trị lại'];
    if (has(t, /glide|duong truot|proglider|pathfile|g-?file|path/)) return ['Trâm máy', 'Trâm tạo đường trượt (Glide path)', 'Trâm tạo đường trượt'];
    if (has(t, /orifice|mo mieng|opener|sx\b/) && !has(n, /bo |dai/)) return ['Trâm máy', 'Trâm mở miệng ống tủy', 'Trâm mở miệng ống tủy'];
    if (has(t, /gates|peeso|largo/)) return ['Trâm máy', 'Gates / Peeso', 'Gates / Peeso'];
    if (has(t, /reciproc|waveone|wave one|r-?motion|one ?reci|qua lai|reciprocat|w1\b/)) return ['Trâm máy', 'Trâm máy chuyển động qua lại', 'Trâm máy reciprocating'];
    return ['Trâm máy', 'Trâm máy NiTi quay liên tục', 'Trâm máy NiTi xoay'];
  }
  // --- TRÁM BÍT ỐNG TỦY ---
  if (has(t, /ong tuy|noi nha|endo|tram bit|gutta|sealer|mta|bioceramic|calci|canxi|ca\(oh\)|eugenol|lentulo|lentullo|con giay|paper point|edta|bom rua|boi tron/)) {
    if (has(n, /gutta|con gutta|con chinh|con phu|cone|con protaper|con may|con tram|\bgp\b/) && !has(n, /giay|paper|may cat|dung dich|cat con/)) return ['Trám bít ống tủy', 'Côn gutta percha', 'Côn gutta'];
    if (has(n, /con giay|paper|giay/) && has(t, /con|point|ong tuy/)) return ['Trám bít ống tủy', 'Côn giấy', 'Côn giấy'];
    if (has(n, /mta|bioceramic|bio.?c|biodentine|totalfill|iroot|bioroot|ceraseal|well-?root|endosequence|calcium silicate|ortho mta|neo mta|pro root|proroot/)) return ['Trám bít ống tủy', 'MTA / Bioceramic', has(t, /sealer|tron san|tram bit/) ? 'Sealer bioceramic' : 'MTA / bioceramic'];
    if (has(n, /calci|canxi|ca\(oh\)|hydroxide|metapex|vitapex|calasept|ultracal|apexcal|hydrocal/)) return ['Trám bít ống tủy', 'Canxi hydroxit', 'Canxi hydroxit'];
    if (has(n, /sealer|ah plus|ah 26|topseal|adseal|endomethasone|sealapex|tubli|ox?ide|zoe|apexit|guttaflow|n2|tram bit|endo ?fill|kem oxit|zinc oxide|eugenol|cortisomol|resilon|endosealer|mtaflow|diaroot/)) return ['Trám bít ống tủy', 'Xi măng trám bít (Sealer)', 'Xi măng trám bít'];
    if (has(n, /lentulo|lentullo|spreader|plugger|cay len|len ngang|len doc|leng/)) return ['Trám bít ống tủy', 'Dụng cụ trám bít', 'Lentulo / cây lèn'];
    if (has(n, /tay khoan|ve sinh dung cu|may rung/)) return null;
    if (has(n, /edta|boi tron|glyde|rc-?prep|file-?eze|bom rua|naocl|hypoclorit|chlorhexidin|chx|nuoc rua/)) return ['Trám bít ống tủy', 'Bơm rửa & bôi trơn ống tủy', 'Bơm rửa / bôi trơn'];
  }
  // --- MŨI KHOAN --- (loại mũi theo TÊN trước, danh mục sàn chỉ để nhận là mũi khoan)
  if (has(t, /mui khoan|mui mai|\bburs?\b|kim cuong|carbide|carbbur|tungsten|mui cat|mui mo tuy|endo.?z|dia-?burs|mui nao nga|zekrya|lindemann|linderman/) && !has(n, /implant|labo|tay khoan|hop dung|ve sinh|lam sach|dung dich|^may |dia cat|kem|plier|minivis|optrastick|skyce|dinh rang|cha lang|hop|gia cam|khoan chot|post drill|gbr|guide pin|huong dan|dinh vi|paste|bot danh bong|thu.?c|mai nhua|thach cao|giay nham|dia nhom|dao khac|mai ben|\\bpin\\b|chot|long ngam|chuck|bup sen|truc lap|roland|da (cat|hong|xanh)|mui mai da|post space|root canal drill|calibration|penetration|easypost|ham khung|hoan tat khay/)) {
    if (has(n, /gates?[ -]?(glidden|drill)|largo|peeso/)) return ['Mũi khoan', 'Mũi mở tủy / nội nha', 'Gates / Peeso / Largo'];
    if (has(n, /phau thuat|surgical|surgery|xuong|zekrya|lindemann|linderman|1557|1558|1559|cat rang|cat nuou|tissue/)) return ['Mũi khoan', 'Mũi khoan phẫu thuật', 'Mũi khoan phẫu thuật'];
    if (has(n, /stainless|thep khong gi|\bthep\b|steel|inox|\bss\b burs?/) && !has(n, /cat thep/)) return ['Mũi khoan', 'Mũi khoan thép không gỉ', 'Mũi thép không gỉ'];
    if (has(n, /danh bong|polish|cao su|silicone|dai danh|banh xe|\bda\b mai|arkansas/)) return ['Mũi khoan', 'Mũi đánh bóng', 'Mũi đánh bóng'];
    if (has(n, /carbide|carbbur|tungsten|\btc\b(?!.*kim cuong)|cat (cau|mao|kim loai|thep)|transmetal|cavity burs|h1sem|h32|debonding/) && !has(n, /kim cuong|diamond/)) return ['Mũi khoan', 'Mũi khoan Carbide', has(n, /cat (cau|mao|kim loai|thep)|transmetal|crown/) ? 'Carbide cắt mão / kim loại' : 'Mũi Carbide'];
    if (has(n, /kim cuong|diamond|dia-?burs|\bdc\b|diaswiss|zirco|mai cui|veneer|inlay|onlay|son ?mai|komet|horico|\btzf\b/)) return ['Mũi khoan', 'Mũi khoan kim cương', has(n, /endo|mo tuy|access/) ? 'Kim cương mở tủy' : 'Mũi kim cương'];
    if (has(n, /mo tuy|endo|access|gates?[ -]?(glidden|drill)|largo|peeso|ong tuy/)) return ['Mũi khoan', 'Mũi mở tủy / nội nha', 'Mũi mở tủy / nội nha'];
    if (has(n, /ipr|mai ke/)) return ['Mũi khoan', 'Mũi khoan kim cương', 'Mũi mài kẽ (IPR)'];
    if (has(c, /kim cuong/)) return ['Mũi khoan', 'Mũi khoan kim cương', 'Mũi kim cương'];
    if (has(c, /carbide|tungsten/)) return ['Mũi khoan', 'Mũi khoan Carbide', 'Mũi Carbide'];
    if (has(c, /danh bong/)) return ['Mũi khoan', 'Mũi đánh bóng', 'Mũi đánh bóng'];
    if (has(c, /phau thuat/)) return ['Mũi khoan', 'Mũi khoan phẫu thuật', 'Mũi khoan phẫu thuật'];
    return ['Mũi khoan', 'Mũi khoan khác', 'Mũi khoan khác'];
  }
  return null;
}

// ---------- Trích quy cách, xuất xứ, hãng, mã ----------
const BRAND = { 'gc vietnam': 'GC', 'gc': 'GC', 'fmg': 'FGM', 'fgm': 'FGM', '3m espe': '3M', '3m': '3M', 'solventum': '3M', 'dentsply': 'Dentsply Sirona', 'dentsply sirona': 'Dentsply Sirona', 'sdi': 'SDI', 'ivoclar vivadent': 'Ivoclar', 'ivoclar': 'Ivoclar', 'kerr': 'Kerr', 'tokuyama': 'Tokuyama', 'tokuyama dental': 'Tokuyama', 'kuraray': 'Kuraray Noritake', 'kuraray noritake': 'Kuraray Noritake', 'shofu': 'Shofu', 'ultradent': 'Ultradent', 'voco': 'VOCO', 'mani': 'MANI', 'mmg': 'MMG', 'vdw': 'VDW', 'fkg': 'FKG', 'coltene': 'Coltene', 'meta biomed': 'Meta Biomed', 'metabiomed': 'Meta Biomed', 'yamakin': 'Yamakin', 'kulzer': 'Kulzer', 'heraeus kulzer': 'Kulzer', 'micro mega': 'Micro-Mega', 'micro-mega': 'Micro-Mega', 'mdc': 'MDC', 'sybronendo': 'SybronEndo', 'bisco': 'Bisco', 'prevest': 'Prevest DenPro', 'prevest denpro': 'Prevest DenPro', 'dmg': 'DMG', 'spident': 'Spident', 'densply': 'Dentsply Sirona', 'diadent': 'Diadent', 'woodpecker': 'Woodpecker', 'komet': 'Komet', 'jota': 'Jota', 'horico': 'Horico', 'sswhite': 'SS White', 'ss white': 'SS White', 'mani inc': 'MANI', 'rogin': 'Rogin' };
export const brandOf = b => { const k = na(b).replace(/[^a-z0-9 -]/g, ' ').replace(/\s+/g, ' ').trim(); return BRAND[k] || (b ? String(b).trim().replace(/^#/, '') : ''); };
function line(desc, keys) { for (const k of keys) { const m = desc.match(new RegExp('(?:^|\\n|✅)\\s*' + k + '\\s*[:：]\\s*([^\\n✅]{1,120})', 'i')); if (m) return m[1].trim().replace(/\s+/g, ' '); } return ''; }
const shadeRe = /^(m[aà]u\s*)?([abcd]\d(\.5)?|o?a\d(\.5)?|bl?\d?|bleach\w*|inc\w*|trans\w*|enamel|dentin\w*|xl|xw|a35|uo|universal opaque|oa\d|wb|cv|\w{1,4}\d)$/i;

const snk = rd(path.join(D, 'snk/products.jsonl')), p49 = rd(path.join(D, 'p49/products.jsonl'));
const PRICE = v => (v && v > 1001 ? v : null);   // 1.001đ = sàn để "liên hệ"
const STORE = /^(49p( dental)?|unname|khac|kh[aá]c|#?khác|viet nam|việt nam|vat lieu lab|vật liệu lab|trung quoc|trung quốc|han quoc|hàn quốc)$/i;
function brandFix(b, name, desc) {
  if (b && !STORE.test(na(b).trim()) && !STORE.test(String(b).trim())) return brandOf(b);
  const m = String(name).match(/\s[-–]\s*([A-Za-z0-9&.' ]{2,30})\s*$/); if (m) return brandOf(m[1]);
  const d = line(desc || '', ['Nhà sản xuất', 'Hãng sản xuất', 'Thương hiệu']); if (d) return brandOf(d);
  return b ? brandOf(b) : '';
}
const raw = [];
for (const x of snk) {
  const c = na(x.path + ' ' + x.cat), country = (x.origin.split(' - ').slice(1).join(' - ') || '').trim();
  for (const v of (x.vars.length ? x.vars : [{ v: '', unit: (x.specs || {})['Quy cách'] || '', price: x.price, old: x.old }])) {
    const pr = PRICE(v.price), od = v.old && pr && v.old > pr ? v.old : null;
    raw.push({ src: 'sannhakhoa.vn', url: x.url, pid: x.id, name: x.name, brand: brandFix(x.brand, x.name, x.desc), country, cat: x.path, variant: v.v || '', unit: v.unit || '',
      pack: (x.specs || {})['Quy cách'] || '', sku: '', price: pr, old: od, promo: [od ? 'Giảm ' + Math.round(100 - pr / od * 100) + '%' : '', v.promo || '', v.bm || ''].filter(Boolean).join(' · '),
      stock: v.stock === 0 ? 'Hết hàng' : (x.stock === 'OutOfStock' ? 'Hết hàng' : 'Còn hàng'), vat: x.vat, faq: (x.faq || []).filter(f => /quy cách|đóng gói|size|loại|màu|hãng/i.test(f[0] + f[1])).map(f => f[1]).join(' | ').slice(0, 300),
      desc: x.desc, img: x.img, at: x.at, cls: classify(na(x.name + ' ' + (v.v || '')), c, na(x.name), x.name + ' ' + (v.v || '')) });
  }
}
for (const x of p49) {
  const c = na([x.type, ...(x.cols || [])].join(' ')), desc = x.desc || '';
  const country = line(desc, ['Xuất xứ', 'Xuât xứ', 'Xuất xứ hàng hóa']);
  const pack = line(desc, ['Đóng gói', 'Quy cách', 'Định dạng', 'Quy cách đóng gói', 'Dung tích', 'Khối lượng']);
  const promoCol = (x.cols || []).filter(t => /khuyến mãi|sale|ưu đãi/i.test(t)).join(', ');
  for (const v of x.vars) { const pr = PRICE(v.price), od = v.old && pr && v.old > pr ? v.old : null;
    raw.push({ src: '49p.vn', url: x.url, pid: x.id, name: x.name, brand: brandFix(x.brand, x.name, desc), country, cat: [x.type, ...(x.cols || [])].filter(Boolean).join(' > '), variant: v.v || '', unit: '',
    pack, sku: v.sku || '', price: pr, old: od, promo: [od ? 'Giảm ' + Math.round(100 - pr / od * 100) + '%' : '', promoCol].filter(Boolean).join(' · '),
    stock: v.ok ? 'Còn hàng' : 'Hết / đang nhập', vat: '', faq: '', desc, img: x.img, at: x.at, cls: classify(na(x.name + ' ' + ((v.v || '').length < 30 ? v.v : '')), c, na(x.name), x.name + ' ' + (v.v || '')) }); }
}
// Quy cách: bỏ phần màu / size khỏi chuỗi (vd. "Ống 3.5g / A1" ⇒ "Ống 3.5g"); khoá so sánh = các con số + đơn vị (4g, 2ml, 15 nhộng…)
const SHADE = /\b(m[aà]u\s*)?(o?[abcd]\d(\.5|5)?|bl\d?|xl|xw|uo|wb|inc|trans\w*|t\b|enamel|dentin\w*|universal|opaque|bleach\w*|clear|white|gray|brown|yellow|orange)\b/gi;
function packOf(r) {
  const PK = /\d+([.,]\d+)?\s*(g|gr|gram|ml|ul|cây|cái|chiếc|tuýp|ống|syringe|viên|nhộng|con|capsule|lọ|chai|vỉ|hộp|bộ|kit|gói|miếng)\b|^(tuýp|vỉ|hộp|bộ|lọ|chai|ống|gói|kit|cây|cái|syringe|set|hủ|túi|con)\b/i;
  let s = '';
  if (r.unit && PK.test(r.unit)) s = r.unit; else if (r.variant && PK.test(r.variant)) s = r.variant; else s = r.pack || r.unit || '';
  return s.split(/\s\/\s|\s\|\s/)[0].replace(SHADE, '').replace(/[,\s]+$/, '').replace(/\s+/g, ' ').replace(/&#\w+;?/g, '').trim().slice(0, 80);
}
const packKey = p => { const n = (na(p).replace(/,/g, '.').match(/\d+(\.\d+)?\s*(g|gr|ml|ul|cay|cai|tuyp|ong|nhong|con|vien|lo|chai|vi|hop|bo|goi|mieng|syringe)\b/g) || []).map(x => x.replace(/\s+/g, '').replace(/gr$/, 'g')); return n.sort().join('+'); };
for (const r of raw) r.packN = packOf(r);
// Khoá dòng sản phẩm: phần tên (tách theo " - ") đầu tiên còn chữ model; từ có dấu tiếng Việt, từ chung, tên hãng bị bỏ; nối liền (Z350 XT = Z350XT)
const STOP = new Set(('composite compozit compo dac long nha khoa keo dan bond tay trang rang tai phong nha gel tram may tay file files chinh hang cao cap moi the he va cho voi loai sieu cuc ben tham my mau hop vi bo kit set syringe tuyp ml dung cua tu xoi mon toan phan quang trung hop light cure ' +
  'kerr gc 3m espe solventum sdi ivoclar vivadent dentsply sirona voco tokuyama kuraray noritake shofu ultradent fgm fmg mani mmg nano hybrid nanohybrid plus new sau truoc cao con an cho tu la vat lieu restorative resin dental resine nha so dang chat buoc mot hai 1 2 nhom ref refill intro pack basic starter').split(' '));
export function modelKey(name, brand) {
  const b = new Set(na(brand).split(/[\s-]+/));
  const VN = /[\u0300-\u036f\u0111\u0110]/;
  const words = part => String(part).split(/[\s\u2013,()/|+:\u2122\u00ae]+/).filter(Boolean).map(w => VN.test(w.normalize('NFD')) ? '' : na(w).replace(/[^a-z0-9%]/g, '')).filter(w => w && !/^\d+([.,]\d+)?(g|gr|ml|mm|ul)?$/.test(w));
  const parts = String(name).split(/\s[-\u2013]\s/);
  for (const part of parts) { const t = words(part).filter(w => !STOP.has(w) && !b.has(w)); if (t.length) return t.join(''); }
  const SOFT = new Set('bond flow flo nano micro universal hybrid nanohybrid plus refill'.split(' '));   // tên chỉ gồm từ chung (vd. "Keo dán Mani Bond") ⇒ giữ các từ này
  for (const part of parts) { const t = words(part).filter(w => SOFT.has(w)); if (t.length) return t.join(''); }
  return '';
}
fs.mkdirSync(path.join(D, 'out'), { recursive: true });
const mm = raw.filter(r => r.cls);
// Bước 1: mỗi trang × quy cách ⇒ 1 nhóm (mọi màu / size chung giá cao nhất, ghi cả giá thấp nhất)
const byPage = new Map();
for (const r of mm) { const k = r.src + '|' + r.pid + '|' + na(r.packN) + '|' + r.cls[1];
  const g = byPage.get(k) || { ...r, variants: [], skus: [], olds: [], promos: [], prices: [], stocks: new Set() };
  if (r.variant) g.variants.push(r.variant); if (r.sku) g.skus.push(r.sku); if (r.old) g.olds.push(r.old); if (r.promo) g.promos.push(r.promo); if (r.price) g.prices.push(r.price); g.stocks.add(r.stock); byPage.set(k, g); }
// Bước 2: gộp trùng giữa các trang / 2 sàn: cùng hãng + cùng dòng SP + cùng quy cách (số + đơn vị). Quy cách không ghi số ⇒ ghép vào dòng có số nếu chỉ có 1.
const groups = new Map();
for (const g of byPage.values()) { g.mk = modelKey(g.name, g.brand) || na(g.name).replace(/[^a-z0-9]/g, '').slice(0, 40); g.pk = packKey(g.packN);
  const k = na(g.brand) + '|' + g.mk + '|' + g.cls[0]; (groups.get(k) || groups.set(k, []).get(k)).push(g); }
const rows = [];
for (const list of groups.values()) {
  const byPk = new Map(); for (const g of list) (byPk.get(g.pk) || byPk.set(g.pk, []).get(g.pk)).push(g);
  const withNum = [...byPk.keys()].filter(Boolean);
  if (byPk.has('') && withNum.length === 1) { byPk.get(withNum[0]).push(...byPk.get('')); byPk.delete(''); }
  for (const gs of byPk.values()) {
    const prices = gs.flatMap(g => g.prices.map(p => ({ p, g })));
    const hi = prices.length ? prices.reduce((a, b) => b.p > a.p ? b : a) : { p: null, g: gs[0] }, H = hi.g;
    const cnt = {}; gs.forEach(g => { const k = g.cls.join('|'); cnt[k] = (cnt[k] || 0) + 1; }); const cls = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0].split('|');
    const uniq = a => [...new Set(a.filter(Boolean))];
    rows.push({ g1: cls[0], g2: cls[1], g3: cls[2], brand: H.brand, country: uniq(gs.map(g => g.country))[0] || '', name: H.name, model: H.mk, sku: uniq(gs.flatMap(g => g.skus)).slice(0, 15).join(', '),
      pack: uniq(gs.map(g => g.packN)).sort((a, b) => b.length - a.length)[0] || '', variants: uniq(gs.flatMap(g => g.variants)).join(', ').slice(0, 700), nVar: uniq(gs.flatMap(g => g.variants)).length,
      price: hi.p, priceMin: prices.length ? Math.min(...prices.map(x => x.p)) : null, old: Math.max(0, ...gs.flatMap(g => g.olds)) || null,
      promo: uniq(gs.flatMap(g => g.promos.flatMap(p => p.split(' · ')))).join(' · ').slice(0, 300), src: uniq(gs.map(g => g.src)).join(' + '), srcHi: H.src,
      nList: uniq(gs.map(g => g.url)).length, url: H.url, urls: uniq(gs.map(g => g.url)).join('\n'), stock: uniq(gs.flatMap(g => [...g.stocks])).join(' / '),
      cat: uniq(gs.map(g => g.cat)).join(' | ').slice(0, 200), desc: (gs.map(g => g.desc || '').sort((a, b) => b.length - a.length)[0] || '').replace(/\s+/g, ' ').slice(0, 800),
      faq: uniq(gs.map(g => g.faq)).join(' | ').slice(0, 300), img: H.img, at: gs.map(g => g.at).sort().pop() });
  }
}
rows.sort((a, b) => (a.g1 + a.g2 + a.brand + a.name + a.pack).localeCompare(b.g1 + b.g2 + b.brand + b.name + b.pack, 'vi'));
fs.writeFileSync(path.join(D, 'out/rows.json'), JSON.stringify(rows));
fs.writeFileSync(path.join(D, 'out/raw.json'), JSON.stringify(mm.map(r => ({ ...r, desc: (r.desc || '').slice(0, 300) }))));
const cnt = {}; for (const r of rows) { const k = r.g1 + ' > ' + r.g2; cnt[k] = (cnt[k] || 0) + 1; }
console.log('Nguồn:', snk.length, 'SP sannhakhoa,', p49.length, 'SP 49p ·', raw.length, 'biến thể ·', mm.length, 'thuộc nhóm MMH ⇒', rows.length, 'dòng sau gộp'); console.log(cnt);
