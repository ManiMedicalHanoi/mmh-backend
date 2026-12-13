/* ════════════════════════════════════════════════════════════════════
   MMH_WatchVerify.gs v0.1 (13/12/2026, người dùng: "bộ lọc phải kỹ hơn — không sót, không nhầm; có từ khoá mà giá vài tỷ thì không thể là sản phẩm đó")
   KIỂM TRA NHIỀU YẾU TỐ cho 1 dòng hàng hóa đã được quy tắc tên (wtqClassify_ / kqtt_rules) xếp vào nhóm SP MMH — và CỨU dòng quy tắc tên bỏ sót.
   Hàm THUẦN (không gọi dịch vụ Google) ⇒ máy chủ + bộ dựng Node (tools/market, tools/kqtt) nạp chung bằng vm. CHƯA nối vào luồng nào: chạy thử trên lịch sử,
   người dùng duyệt bảng dòng đổi kết quả rồi mới áp dụng (quyết định 11/12/2026).

   Yếu tố xét (theo thứ tự):
   ① Từ phủ định trong TÊN HÀNG riêng từng nhóm (kẹp mang kim, stent, vít, bồn, catheter, tay khoan, súng bơm, que hàn…) ⇒ loại.
   ② Hãng chắc chắn KHÔNG làm nhóm này (Integra CUSA, Boston Scientific, Olympus, Hoya, Sutter, Erbe…) ⇒ loại.
   ③ ĐƠN VỊ TÍNH ⇒ quy về đơn vị cơ sở của nhóm (cái · sợi · tuýp · lọ):
        cái/chiếc/cây/mũi/sợi/tép/liếp = 1 · vỉ/hộp/bộ/gói = số cái ghi trong hồ sơ ("vỉ 6 cây", "hộp/5 mũi") hoặc quy cách mặc định của nhóm
        · composite: gam ⇒ tuýp (số gam / tuýp ghi trong hồ sơ, mặc định 4 g đặc · 2 g lỏng), nhộng 0,25 g ⇒ 1/16 tuýp · keo dán: ml ⇒ lọ 5 ml.
      Đơn vị "hộp" mà giá đúng bằng giá 1 cái (giá ÷ quy cách lọt dưới khoảng, giá nguyên lọt khoảng) ⇒ hồ sơ ghi đơn vị nhầm, tính 1 hộp = 1 cái.
   ④ GIÁ / ĐƠN VỊ CƠ SỞ phải nằm trong KHOẢNG GIÁ của nhóm (WTV.G[g].band, dựng từ giá trúng thầu của các hãng thật sự làm nhóm đó 2023 → 10/2026).
        trong khoảng ⇒ đạt · lệch ≤ WTV.SOFT lần ⇒ "Cần xem" · lệch hơn ⇒ loại (vd. "đầu dao 36 kHz" 23.000.000 đ / cái ≠ dao nhãn khoa).
   ⑤ Giá QUÁ CAO so với trâm tay mà cấu hình ghi NiTi / xoay / máy ⇒ chuyển sang trâm máy (đổi nhóm).
   ⑥ Hãng / mã sản phẩm của nhóm (MANI MST15…, MMG 4350xx, Filtek, Tetric, ProTaper…) ⇒ tăng độ tin cậy, CỨU dòng tên lạ ("Xi măng hàn răng" Harmonize = composite,
      "Dao mổ số 15" mã MST15 = dao 15° MANI) khi đơn vị + giá cũng hợp lý.
   ⑦ SỐ LƯỢNG quy đổi vượt WTV.G[g].qmax / dòng ⇒ "Cần xem" (thường là đơn vị gam / mg ghi thành cái).
   Kết quả wtvCheck_(row, g) ⇒ { v: 'giu'|'loai'|'xem'|'doi', g, why:[…], unit, pack, q, qBase, pBase, how }
                     wtvRescue_(row)  ⇒ cùng dạng, v = 'them' khi dòng chưa có nhóm mà đủ bằng chứng.
   ════════════════════════════════════════════════════════════════════ */
const WTV = {
  VER: '0.1',
  SOFT: 2,          // lệch khoảng giá ≤ 2 lần ⇒ "Cần xem" thay vì loại
  /* đơn vị */
  ONE: /^(cai|chiec|cay|mui|soi|tep|liep|que|la|mieng|con|rang|ea|pcs|pc|piece|chiec cai)$/,
  PACK: /^(vi|hop|bo|goi|set|kit|box|tui|vy|hu|loc)$/,
  TUBE: /^(tuyp|tube|tupe|typ|ong|xi lanh|xylanh|syringe|cay|lo|chai)$/,
  CAPS: /^(nhong|vien|capsule|compule|con)$/,
  MASS: /^(g|gr|gam|gram|mg|kg)$/,
  VOL: /^(ml|lit|l)$/,
  /* hãng không bao giờ làm hàng nhóm SP MMH (thiết bị, tim mạch, nội soi, thần kinh) */
  ANTI_BRAND: /integra|intetgra|boston scientific|olympus|hoya|pentax|sutter|erbe|karl storz|stryker|arthrex|zimmer|smith ?& ?nephew|depuy|synthes|cook medical|terumo(?!.*zepf)|abbott|biotronik|microport|lepu|shanghai bojin|aju pharm|marflow/,
  G: {
    'MK-DAO': { base: 'cái', band: [40000, 300000], pack: 6, qmax: 3000,
      not: /kep mang kim|stent|cat mang xo vua|cusa|\bkhz\b|sieu am|esd|noi soi|cat dot|dien|luong cuc|bipolar|tay dao|can dao|lang da|cat amidan|bao mang/,
      brand: /\bmani\b|alcon|surgistar|sharpoint|diamatrix|aurolab|appasamy|mstech|ureal|accutome|clearcut|madhu|\bkai\b|feather|beaver|oasis|bausch/,
      code: /\b(mst|msl|mss|msp|mvr|mpk|mcu|mcd|mcs|mcb|mrs|mgl|mlr|mdp)\s?-?\d/ },
    'MK-CHI': { base: 'sợi', band: [15000, 400000], pack: 12, qmax: 5000,
      not: /kep (mang|rut|kim)|mang kim|stent|gia do|van tim|day chang|eptfe|kim nhom|can kep/,
      brand: /\bmani\b|alcon|aurolab|ethicon|johnson|b\.? ?braun|\bcpt\b|chi phau thuat|orion|surgicryl|\bsmi\b|healthium|dogsan|assut|unik|peters|corneal|katsura|serag/ },
    'MK-KEP': { base: 'cái', band: [1500000, 6500000], pack: 1, qmax: 300,
      not: /nho rang|kim nho|kem nho|sinh thiet|noi soi|gap soi|cam mau/,
      brand: /alcon|rumex|dorc|geuder|\bmani\b|synergetics|bausch|\bfci\b|vortex|oertli|med-?logic|asico/ },
    'MK-MOC-BE': { base: 'cái', band: [800000, 6000000], pack: 1, qmax: 100, not: /laser|ong dan luu|van\b/ },
    'NG-MANIPLER': { base: 'cái', band: [60000, 450000], pack: 1, qmax: 5000,
      not: /noi soi|cat noi|tieu hoa|\btri\b|mach mau|van phong|ghim giay|clip/,
      brand: /\bmani\b|ningbo|sunmedix|covidien|\b3m\b|weck|ethicon|advan|reach|appose|precise/, code: /\b(az|ds)\s?\d{2}w?\b|\b35w\b|manipler|sr-?1/ },
    'NK-TRAM-TAY': { base: 'cây', band: [6000, 60000], pack: 6, qmax: 20000,
      not: /cat day file|giu file|in mang|scan|noi soi|than song|kyphoplasty|thong tieu|nieu|tay cat|\bfr\b|kim nong dan duong/,
      brand: /\bmani\b|dentsply|maillefer|\bvdw\b|micro-?mega|\bfkg\b|coltene|kerr|sendoline|sybron|mk ?life|perfect|\bsani\b|ydm/,
      toMay: /niti|ni-ti|xoay|rotary|may\b|reciproc|wave ?one|protaper|race|hyflex|mtwo|jizai|xu ly nhiet|360/ },
    'NK-TRAM-MAY': { base: 'cây', band: [15000, 700000], pack: 6, qmax: 5000,
      not: /dong co|motor|^may|tay khoan|dinh vi|chot|than song/,
      brand: /\bmani\b|dentsply|maillefer|\bvdw\b|micro-?mega|\bfkg\b|coltene|kerr|perfect|eighteeth|denco|hu-?friedy|\bmeta\b|mk ?life/,
      code: /protaper|wave ?one|reciproc|race|hyflex|mtwo|jizai|neolix|v-?taper|trunatomy|xp-?endo|edge ?file|\bgates\b|peeso/ },
    'NK-TRAM-BIT': { base: 'cây', band: [12000, 150000], pack: 4, qmax: 10000,
      not: /dot song|cot song|than dot|xuong|vit\b|may len|gutta|con giay/,
      brand: /\bmani\b|dentsply|maillefer|\bvdw\b|micro-?mega|kerr/, code: /lentulo|paste ?carrier|paste-?filler|spreader|plugger/ },
    'NK-MUI-KHOAN': { base: 'mũi', band: [12000, 450000], pack: 5, qmax: 20000,
      not: /ong thong|catheter|bao mang xo|dung cu gan|tay khoan|dong co|cot song|chan thuong|chinh hinh|xuong (dui|chay|chau)|implant|kirschner/,
      brand: /\bmani\b|ss ?white|komet|jota|meisinger|dentsply|kerr|horico|frank|edenta|\bnti\b|diatech|coltene|tri hawk|prima|mdt|dia-?burs/ },
    'NK-CHI': { base: 'sợi', band: [5000, 600000], pack: 12, qmax: 5000,
      not: /eptfe|van tim|day chang|stent|kep|kim nhom/,
      brand: /\bmani\b|ethicon|johnson|b\.? ?braun|\bcpt\b|chi phau thuat|orion|dogsan|\bsmi\b|assut|healthium/ },
    'NK-COMPOSITE': { base: 'tuýp', band: [70000, 1600000], capBand: [20000, 120000], gPerTube: 4, gFlow: 2, capG: 0.25, qmax: 3000,
      not: /bon tam|vit chi neo|chi neo|biocomposite|sung bom|que han|cay han|rang nhua|rang gia|rang tam|rang composite|co trams?|co tram|tam bong|lay dau|cao su|xi mang (goc nhua|tram bit)|epoxy|mac cai|lam mon men/,
      brand: /\bmani\b|\bmmg\b|mani medical ger|\b3m\b|solventum|ivoclar|vivadent|\bgc\b|prevest|vericom|spident|coltene|tokuyama|kerr|shofu|dentsply|\bsdi\b|vigodent|voco|ultradent|imicryl|schutz|zhermack|dmg|mega ?dental|nexcomp|meta ?biomed/,
      code: /filtek|z250|z350|tetric|te-?econom|solare|gradia|g-?aenial|beautifil|estelite|herculite|harmonize|charisma|venus|spectrum|ceram\.?x|denfil|nexcomp|polofil|grandio|empress direct|premise|majesty|zenit|ever ?x|manifill|mani ?flo|flow ?v|hybrid ease|micro ?hybrid|bulk ?fill|\b4350\d\d\b/ },
    'NK-KEO-DAN': { base: 'lọ', band: [200000, 3500000], mlPerBottle: 5, qmax: 2000,
      not: /lam kinh|xet nghiem|mac cai|chinh nha|\bda\b|vet thuong|histoacryl|dermabond|tao vi chat|lam mon/,
      brand: /\bmani\b|\bmmg\b|mani medical ger|\b3m\b|solventum|ivoclar|vivadent|\bgc\b|prevest|vericom|spident|coltene|tokuyama|kerr|shofu|dentsply|\bsdi\b|voco|ultradent|bisco|meta ?biomed/,
      code: /single ?bond|adper|n-?bond|\bad bond|g-?bond|clearfil se|optibond|prime ?& ?bond|all-?bond|scotchbond|manibond|futurabond|universal bond|\b4338\d\d\b/ },
    'NK-TAY-TRANG': { base: 'tuýp', band: [80000, 1500000], kitBand: [300000, 5000000], qmax: 2000,
      not: /do vai|quan ao|giat|tay rua|may\b|den\b|mang\b/,
      brand: /\bmmg\b|\bmani\b|ultradent|\bsdi\b|philips|\bfgm\b|dentsply|taekwang|jier shin|opalescence|pola|whiteness/ }
  }
};

/* chữ thường, bỏ dấu, gộp khoảng trắng (so hãng / mã / đơn vị) */
function wtvBare_(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim(); }
function wtvNum_(v) {
  if (typeof v === 'number') return v;
  let s = String(v == null ? '' : v).replace(/[^\d.,]/g, ''); if (!s) return 0;
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, ''); else if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
  const x = parseFloat(s); return isFinite(x) ? x : 0;
}
/** đơn vị tính ⇒ { u: từ đầu tiên đã chuẩn hoá, raw } ("tép/ sợi" ⇒ tep, "1 tube / gói" ⇒ tube, "vỉ/ 5 mũi" ⇒ vi) */
function wtvUnit_(unit) {
  const t = wtvBare_(unit).replace(/^\d+\s*/, '');
  const u = (t.split(/[\/,;(]/)[0] || '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  const fix = { 'v i': 'vi', 'vy': 'vi', 'tuyp ong': 'tuyp', 'hu': 'hu' };
  return fix[u] || u.split(' ')[0] || '';
}
/** số cái trong 1 vỉ / hộp / bộ đọc từ hồ sơ (đơn vị + tên + cấu hình) */
function wtvPackOf_(text) {
  const t = wtvBare_(text);
  const m = t.match(/(\d{1,3})\s*(cai|cay|chiec|mui|soi|tep|ong|tuyp|lo)\s*\/\s*(vi|hop|goi|tui|bo|set|kit)\b/) ||
            t.match(/\b(?:vi|hop|goi|tui|bo|set|kit)\s*[:/(x]?\s*(\d{1,3})\s*(?:cai|cay|chiec|mui|soi|tep|ong|tuyp|lo)\b/) ||
            t.match(/\b(?:vi|hop|goi)\s*\/?\s*(\d{1,3})\b(?!\s*(?:mm|ml|g|%|cm))/);
  const k = m ? +m[1] : 0;
  return k > 0 && k <= 200 ? k : 0;
}
/** số gam ghi trong hồ sơ ("4g", "tube/3g", "ống 3,5 g", "0,25g") — trả số gam nhỏ nhất hợp lý */
function wtvGram_(text) {
  const t = wtvBare_(text), out = []; let m; const re = /(\d+(?:[.,]\d+)?)\s*(g|gr|gam|gram)\b/g;
  while ((m = re.exec(t))) { const v = parseFloat(m[1].replace(',', '.')); if (v > 0 && v <= 20) out.push(v); }
  return out;
}
/**
 * Kiểm 1 dòng đã có nhóm g.
 * row = { name, unit, qty, price, cfg, brand (hãng + nhãn hiệu), code (ký mã hiệu + model), buyer }
 */
function wtvCheck_(row, g) {
  const P = WTV.G[g]; if (!P) return { v: 'giu', g: g, why: ['nhóm chưa có hồ sơ kiểm tra'] };
  const name = wtvBare_(row.name), all = wtvBare_([row.name, row.cfg, row.brand, row.code].join(' ')), br = wtvBare_(row.brand), cd = wtvBare_([row.code, row.brand, row.name].join(' '));
  const price = wtvNum_(row.price), qty = wtvNum_(row.qty), u = wtvUnit_(row.unit), why = [];
  const out = { v: 'giu', g: g, why: why, unit: u, pack: 1, q: qty, qBase: qty, pBase: price, how: '', ev: 0 };
  /* ⑥ bằng chứng hãng / mã (dùng để giữ dòng đứng ở vùng biên) */
  const hasBrand = P.brand ? P.brand.test(br) : false, hasCode = P.code ? P.code.test(cd) : false;
  out.ev = (hasBrand ? 1 : 0) + (hasCode ? 2 : 0);
  /* ① từ phủ định */
  if (P.not && P.not.test(name)) { out.v = 'loai'; why.push('tên hàng là loại khác: «' + (name.match(P.not) || [''])[0] + '»'); return out; }
  /* ② hãng không làm nhóm này */
  if (WTV.ANTI_BRAND.test(br) && !hasCode) { out.v = 'loai'; why.push('hãng ' + (br.match(WTV.ANTI_BRAND) || [''])[0] + ' không sản xuất nhóm này'); return out; }
  /* ③ quy về đơn vị cơ sở */
  let band = P.band, pack = 1, how = '';
  if (g === 'NK-COMPOSITE') {
    const grams = wtvGram_([row.unit, row.name, row.cfg].join(' ')), flow = /long|flow/.test(name);
    if (WTV.MASS.test(u)) {
      const per = (grams.filter(function (x) { return x >= 1; })[0]) || (flow ? P.gFlow : P.gPerTube);
      const gq = u === 'mg' ? qty / 1000 : u === 'kg' ? qty * 1000 : qty, gp = u === 'mg' ? price * 1000 : u === 'kg' ? price / 1000 : price;
      out.qBase = gq / per; out.pBase = gp * per; how = 'gam ⇒ tuýp ' + per + ' g';
    } else if (WTV.CAPS.test(u) || (u === 'hop' || u === 'vi') && /nhong|capsule|compule|cavifil/.test(all) && price < 2 * P.capBand[1]) {
      const cg = (grams.filter(function (x) { return x < 1; })[0]) || P.capG;
      if (WTV.CAPS.test(u)) { out.qBase = qty * cg / P.gPerTube; band = P.capBand; out.pBase = price; how = 'nhộng ' + cg + ' g ⇒ ' + Math.round(P.gPerTube / cg) + ' nhộng / tuýp'; }
    } else if (WTV.PACK.test(u)) {
      const k = wtvPackOf_([row.unit, row.name, row.cfg].join(' '));
      if (k) { pack = k; how = 'hộp ' + k + ' tuýp (hồ sơ)'; } else how = 'hộp — chưa rõ số tuýp, tính 1';
    } else if (!(WTV.TUBE.test(u) || WTV.ONE.test(u) || !u)) { out.v = 'xem'; why.push('đơn vị «' + row.unit + '» lạ với composite'); }
  } else if (g === 'NK-KEO-DAN') {
    if (WTV.VOL.test(u)) { const per = P.mlPerBottle; out.qBase = qty / per; out.pBase = price * per; how = 'ml ⇒ lọ ' + per + ' ml'; }
    else if (WTV.MASS.test(u)) { out.qBase = qty / 5; out.pBase = price * 5; how = 'gam ⇒ lọ ~5 g'; }
    else if (WTV.PACK.test(u)) { const k = wtvPackOf_([row.unit, row.name, row.cfg].join(' ')); if (k) { pack = k; how = 'hộp ' + k + ' lọ'; } }
  } else if (g === 'NK-TAY-TRANG') {
    if (WTV.PACK.test(u) || /bo|kit/.test(name)) { band = P.kitBand; how = 'bộ / hộp tẩy trắng'; }
  } else if (WTV.PACK.test(u)) {
    const k = wtvPackOf_([row.unit, row.name, row.cfg].join(' '));
    pack = k || P.pack || 1; how = (k ? 'quy cách hồ sơ ' : 'quy cách mặc định ') + pack + ' ' + P.base + ' / ' + u;
    /* đơn vị hộp / vỉ mà giá ÷ quy cách lọt dưới khoảng nhưng giá nguyên trong khoảng ⇒ hồ sơ ghi đơn vị nhầm, giá là giá 1 cái */
    if (pack > 1 && price / pack < band[0] && price >= band[0] && price <= band[1]) { pack = 1; how = 'ghi «' + u + '» nhưng giá là giá 1 ' + P.base; }
  } else if (WTV.MASS.test(u) || WTV.VOL.test(u)) { out.v = 'loai'; why.push('đơn vị «' + row.unit + '» không dùng cho ' + P.base); return out; }
  if (pack > 1) { out.qBase = qty * pack; out.pBase = price / pack; }
  out.pack = pack; out.how = how;
  /* ④ khoảng giá */
  if (price > 0) {
    const p = out.pBase, lo = band[0], hi = band[1];
    if (p > hi) {
      /* ⑤ trâm tay giá trâm máy ⇒ đổi nhóm */
      if (P.toMay && P.toMay.test(all) && p <= WTV.G['NK-TRAM-MAY'].band[1] * WTV.SOFT) { out.v = 'doi'; out.g = 'NK-TRAM-MAY'; why.push('giá ' + wtvVnd_(p) + ' / cây + cấu hình NiTi / máy ⇒ trâm máy'); }
      else if (p <= hi * WTV.SOFT || out.ev >= 2) { out.v = 'xem'; why.push('giá ' + wtvVnd_(p) + ' / ' + P.base + ' cao hơn khoảng ' + wtvVnd_(lo) + '–' + wtvVnd_(hi)); }
      else { out.v = 'loai'; why.push('giá ' + wtvVnd_(p) + ' / ' + P.base + ' gấp ' + Math.round(p / hi) + ' lần mức cao nhất ' + wtvVnd_(hi)); }
    } else if (p < lo) {
      if (p >= lo / WTV.SOFT || out.ev >= 2) { out.v = 'xem'; why.push('giá ' + wtvVnd_(p) + ' / ' + P.base + ' thấp hơn khoảng ' + wtvVnd_(lo) + '–' + wtvVnd_(hi)); }
      else { out.v = 'loai'; why.push('giá ' + wtvVnd_(p) + ' / ' + P.base + ' quá thấp (khoảng ' + wtvVnd_(lo) + '–' + wtvVnd_(hi) + ')'); }
    }
  } else { if (out.v === 'giu') out.v = 'xem'; why.push('không có đơn giá'); }
  /* ⑦ số lượng */
  if (out.v !== 'loai' && out.qBase > P.qmax) { if (out.v === 'giu') out.v = 'xem'; why.push('số lượng ' + Math.round(out.qBase).toLocaleString('vi-VN') + ' ' + P.base + ' / dòng — có thể là gam / mg'); }
  if (out.v === 'giu' && out.ev) why.push(hasCode ? 'có mã / dòng sản phẩm của nhóm' : 'hãng có làm nhóm này');
  return out;
}
/** Dòng CHƯA có nhóm: hãng / mã của nhóm + tên nha / mắt + đơn vị + giá hợp lý ⇒ đề xuất thêm (v = 'them') */
function wtvRescue_(row) {
  const all = wtvBare_([row.name, row.cfg, row.brand, row.code].join(' ')), cd = wtvBare_([row.code, row.brand, row.name].join(' ')), name = wtvBare_(row.name);
  const order = ['MK-DAO', 'NG-MANIPLER', 'NK-COMPOSITE', 'NK-KEO-DAN', 'NK-TRAM-MAY', 'NK-TRAM-BIT'];
  for (let i = 0; i < order.length; i++) {
    const g = order[i], P = WTV.G[g]; if (!P.code || !P.code.test(cd)) continue;
    if (g === 'NK-KEO-DAN' && !/keo|bond|dan|adhesive/.test(name)) continue;
    if (g === 'NK-COMPOSITE' && /keo|bond|lo\b/.test(name + ' ' + wtvUnit_(row.unit)) && !/compo/.test(name)) continue;
    const r = wtvCheck_(row, g);
    if (r.v === 'giu' || r.v === 'xem') { r.v = r.v === 'giu' ? 'them' : 'xem'; r.why.unshift('quy tắc tên bỏ sót — mã / dòng sản phẩm «' + (cd.match(P.code) || [''])[0] + '»'); return r; }
  }
  return null;
}
function wtvVnd_(n) { return Math.round(n).toLocaleString('vi-VN') + ' đ'; }
