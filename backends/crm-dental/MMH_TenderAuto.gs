/* ════════════════════════════════════════════════════════════════════════════════════════
   MMH_TenderAuto.gs v1.0 (29/11/2026, người dùng yêu cầu) — THEO DÕI THẦU TỰ CẬP NHẬT TIẾN ĐỘ (Sales không phải sửa)
   FILE GIỐNG HỆT NHAU ở crm-surgical (gói Theo dõi thầu — sheet "Follow up by Account · Nhật ký") và crm-dental (cơ hội thầu — sheet "CƠ HỘI THẦU · MUA SẮM").
   Sửa 1 nơi ⇒ chép sang nơi kia.

   Nguồn (CHỈ ĐỌC): file "Thông tin thầu MANI" của tender-info (MMH_WatchBook.gs) — tab "NPP của MMH dự thầu" (mở thầu / kết quả từ muasamcong)
     + tab "Đang mời thầu · có hàng MANI" (TBMT, giờ đóng thầu); crm-surgical đọc thêm file thầu NPP Hùng Vĩ · I-Care (faReadNpp_).
   Mỗi gói đang theo dõi (giai đoạn 1–5, kênh thầu) ⇒ khớp gói thầu: đã có số TBMT ⇒ theo số; chưa có ⇒ cùng cơ sở (tên chuẩn hoá + tỉnh) và cùng loại sản phẩm,
     CHỈ khi khớp đúng 1 gói (nhiều gói ⇒ bỏ qua, ghi `ambiguous`).
   Tiến độ chỉ ĐI TỚI, không lùi, không đụng gói đã Trúng / Trượt / Tạm dừng / Không tham dự / mua sắm tư nhân:
     có TBMT ⇒ 5 Đang dự thầu (ngày dự kiến = giờ đóng thầu) · NPP của MMH dự thầu (biên bản / file NPP) ⇒ 5 + ghi chú giá ·
     KQLCNT: NPP trúng ⇒ 7 Đã trúng thầu · NPP không trúng ⇒ 8 Trượt thầu (nhà thầu trúng + lý do).
   Ghi = 1 DÒNG MỚI người cập nhật "Hệ thống" (sheet ghi nối tiếp — dòng của Sales giữ nguyên, Sales vẫn sửa được; dòng mới nhất được dùng).
   Gói NPP của MMH ĐANG dự thầu chưa có trong Theo dõi thầu ⇒ TỰ TẠO gói (Sales không phải nhập lại). Mỗi thay đổi ⇒ 1 thông báo RH_Notify / người (App "Theo dõi thầu", kind auto).
   v1.1 (29/11/2026): gắn theo cơ sở CHỈ với gói có ngày ≥ ngày tạo gói theo dõi − 45 ngày (chạy thử thật: 2 gói Sales đang xây cấu hình bị gắn nhầm vào gói 2024 / 2025 đã trúng).
   v1.2 (05/12/2026, người dùng: "trạng thái mọi gói thầu (cùng số TBMT) phải luôn đổi theo thông tin đã tải về thực tế, không chỉ gói NPP của MMH đang dự"):
     thêm nguồn = hồ sơ bot đã tải cho TỪNG số TBMT đang theo dõi (tender-info MMH_WatchTau.gs ▸ botTau, Training Hub gửi kèm `ext` khi gọi tauRun):
     đã đóng thầu (chờ biên bản) · mở thầu: NPP của MMH có tên ⇒ 5 + hạng giá; KHÔNG có tên ⇒ 10 Không tham dự (danh sách nhà thầu, giá thấp nhất) ·
     kết quả: NPP trúng ⇒ 7 · NPP không trúng ⇒ 8 · NPP không dự ⇒ 10 (+ nhà thầu trúng, giá trúng). Gói đã về 10 do hệ thống vẫn được ghi kết quả (không đổi bước).
     Cùng bước mà có thông tin mới (đóng thầu, mở thầu, kết quả) ⇒ vẫn ghi 1 dòng (chữ ký trạng thái khác lần trước).
     v1.3: hồ sơ đã tải chỉ dùng khi ngày gói (KQ / đóng thầu) ≥ ngày tạo mục theo dõi − 45 ngày (số TBMT trong ghi chú có thể là hợp đồng cũ).
     tauRun op=nos ⇒ danh sách số TBMT đang theo dõi (Training Hub hỏi tender-info rồi gọi lại tauRun với ext).
   v1.4 (10/12/2026, người dùng — Sở Y tế Quảng Ngãi IB2600565515: 3 dòng dao nằm trong phần Thủy tinh thể, nhà thầu duy nhất không đạt kỹ thuật, không ai trúng):
     phần (lô) không nhà thầu nào trúng (botTau ▸ x.nw) ⇒ ghi "không trúng: trượt cả lô, không nhà thầu nào trúng (lý do / chưa rõ lý do) ⇒ chờ thầu lại, tiếp tục theo dõi";
     NPP của MMH không dự mà gói có phần không ai trúng ⇒ k nowin: GIỮ bước (không chuyển 10 Không tham dự), chỉ ghi chú.
   Chạy: Training Hub (RH_FuKick.gs, trigger hwWarm) gọi mỗi giờ sau lượt đồng bộ ⇒ action tauRun {key = 8 ký tự cuối ID Sheet CRM, dry=1 xem trước}. Lượt cuối: Script Property TAU_LAST.
   ════════════════════════════════════════════════════════════════════════════════════════ */
var TAU = {
  VER: '1.5',
  BOOK_ID: '1_g48VJyZRDvOoXVSNH5zt2pwZyok1RRcLEhb5lQY6m0',      // tender-info ▸ "Thông tin thầu MANI" (Script Property WTBK_ID của tender-info)
  TAB_NPP: 'NPP của MMH dự thầu', TAB_OPEN: 'Đang mời thầu · có hàng MANI',
  NPP: { surg: ['Hùng Vĩ', 'I-Care'], dent: ['Meci', 'S.P.I', 'Nam Dũng', 'Việt Thái'] },
  SPEC: { surg: /nhãn khoa|ngoại khoa/i, dent: /nha khoa/i },
  PIC: 'Hệ thống', SRC: 'Hệ thống · tự cập nhật', APP: 'Theo dõi thầu',
  MASTER: '1byCL6NjhqBuEcd-K5pxYRrQj2XXs6GMIvR79x45mHRQ',        // Training Master (RH_Notify)
  CRM_URL: 'https://manimedicalhanoi.github.io/MMH-CRM/', MAP_URL: 'https://manimedicalhanoi.github.io/Tender-Result/map/',
  NOTE_MAX: 12
};
function tauS_(v){ if(v == null) return ''; if(Object.prototype.toString.call(v) === '[object Date]') return isNaN(v) ? '' : Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy'); return String(v).replace(/\s+/g, ' ').trim(); }
function tauBare_(s){ var m = /(IB\d{8,12}|PL\d{8,12})/i.exec(String(s || '').replace(/\s+/g, '')); return m ? m[1].toUpperCase() : ''; }
function tauNk_(s){
  var k = ' ' + String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ') + ' ';
  for(var i = 0; i < 2; i++) k = k.replace(/ bvdk /g, ' benh vien da khoa ').replace(/ bv /g, ' benh vien ').replace(/ ttyt /g, ' trung tam y te ').replace(/ dk /g, ' da khoa ')
    .replace(/ tw /g, ' trung uong ').replace(/ tp /g, ' thanh pho ').replace(/ hcm /g, ' ho chi minh ').replace(/ (tinh|thanh pho|cong ty|tnhh) /g, ' ');
  return k.replace(/\s+/g, '');
}
function tauPk_(s){ return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '').replace(/^(thanhpho|tp|tinh)/, '').replace(/^(hcm|tphcm|saigon)$/, 'hochiminh'); }
/** cùng cơ sở: tên chuẩn hoá trùng (tỉnh khác vẫn nhận — tên tỉnh cũ / mới), hoặc tên này chứa tên kia (≥ 14 ký tự) + cùng tỉnh */
function tauSameFac_(a, pa, b, pb){
  var x = tauNk_(a), y = tauNk_(b); if(!x || !y) return false;
  if(x === y) return true;
  var short = x.length < y.length ? x : y, long = x.length < y.length ? y : x;
  return short.length >= 14 && long.indexOf(short) >= 0 && !!tauPk_(pa) && tauPk_(pa) === tauPk_(pb);
}
function tauAddDays_(iso, n){ var d = new Date(iso + 'T00:00:00+07:00'); if(isNaN(d)) return ''; d.setDate(d.getDate() + n); return Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function tauToday_(){ return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy'); }
function tauIso_(s){ var m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(s || '')); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : ''; }
function tauMoney_(v){ var n = typeof v === 'number' ? v : Number(String(v || '').replace(/[^\d]/g, '')); return n ? String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' đ' : ''; }
function tauTeam_(){ return typeof fuCases_ === 'function' && typeof FU !== 'undefined' ? 'surg' : 'dent'; }
/** loại sản phẩm theo tên nhóm SP MMH (tab Thông tin thầu) ⇒ dao · chi · ghim · hook · forcep */
function tauKindOf_(grp){
  var g = String(grp || '').toLowerCase();
  return /dao/.test(g) ? 'dao' : /chỉ|chi khau/.test(g) ? 'chi' : /đính da|ghim|manipler/.test(g) ? 'ghim' : /móc/.test(g) ? 'hook' : /kìm|kẹp|forcep/.test(g) ? 'forcep' : '';
}

/* ══════════ ĐỌC NGUỒN ══════════ */
function tauBook_(){
  var out = { npp: [], open: [] }, b = SpreadsheetApp.openById(TAU.BOOK_ID);
  [['npp', TAU.TAB_NPP], ['open', TAU.TAB_OPEN]].forEach(function(t){
    var sh = b.getSheetByName(t[1]); if(!sh || sh.getLastRow() < 2) return;
    var V = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues(), H = V[0].map(tauS_);
    V.slice(1).forEach(function(r){ var o = {}; H.forEach(function(h, i){ o[h] = r[i]; }); out[t[0]].push(o); });
  });
  return out;
}
/** gói thầu theo số TBMT: thông tin gói + NPP của MMH dự từng phần (+ file thầu NPP với crm-surgical) */
function tauPkgs_(team, B, filePk, X){
  var P = {};
  var get = function(b){ return P[b] = P[b] || { b:b, inv:'', prov:'', addr:'', spec:'', grp:'', name:'', url:'', close:'', dt:'', bids:[], file:{}, items:[], kinds:{}, pic:'', src:{} }; };
  var bump = function(g, d){ if(d && d > g.dt) g.dt = d; };   // ngày mới nhất biết được của gói (đăng TBMT · phê duyệt KQ · tháng trong file NPP)
  var fill = function(g, o){
    g.inv = g.inv || tauS_(o['Chủ đầu tư']); g.prov = g.prov || tauS_(o['Tỉnh thành']); g.spec = g.spec || tauS_(o['Chuyên khoa']);
    g.grp = g.grp || tauS_(o['Nhóm sản phẩm MMH']); g.name = g.name || tauS_(o['Tên gói thầu']); g.url = g.url || tauS_(o['Trang gói']); g.pic = g.pic || tauS_(o['PIC phụ trách']);
    var k = tauKindOf_(o['Nhóm sản phẩm MMH']); if(k) g.kinds[k] = 1;
  };
  B.open.forEach(function(o){
    var b = tauBare_(o['Số TBMT']); if(!b || !TAU.SPEC[team].test(tauS_(o['Chuyên khoa']))) return;
    var g = get(b); fill(g, o); g.close = tauS_(o['Đóng thầu']); g.src.open = 1; bump(g, tauIso_(tauS_(o['Ngày đăng TBMT'])));
  });
  B.npp.forEach(function(o){
    var npp = tauS_(o['NPP của MMH']), b = tauBare_(o['Số TBMT']); if(!b || TAU.NPP[team].indexOf(npp) < 0) return;
    var g = get(b); fill(g, o); g.src.book = 1; bump(g, tauIso_(tauS_(o['Ngày phê duyệt kết quả'])));
    g.bids.push({ npp:npp, lot:tauS_(o['Mã phần/lô']), bid:o['Giá dự thầu (VND)'], res:tauS_(o['Kết quả']) || 'Pending', win:o['Giá trúng (VND)'],
      winner:tauS_(o['Nhà thầu trúng phần này']), why:tauS_(o['Lý do không đáp ứng']), appr:tauS_(o['Ngày phê duyệt kết quả']) });
  });
  (filePk || []).forEach(function(p){
    var b = tauBare_(p.tbmt); if(!b) return;
    var g = get(b); g.inv = g.inv || p.hosp; g.prov = g.prov || p.prov; g.addr = g.addr || p.addr || ''; g.src.file = 1;
    g.file[p.res || 'Pending'] = p.npp;
    if(p.start && typeof fcMs_ === 'function'){ var ms = fcMs_(p.start).split('/'); if(ms.length === 2) bump(g, ms[1] + '-' + ms[0] + '-01'); }
    (p.items || []).forEach(function(it){ g.items.push(it); var k = typeof fcKind_ === 'function' ? fcKind_(it.type) : ''; if(k) g.kinds[k] = 1; });
  });
  /* v1.2 — hồ sơ đã tải (tender-info botTau) cho từng số TBMT đang theo dõi */
  Object.keys(X || {}).forEach(function(b0){
    var x = X[b0], b = tauBare_(b0); if(!b || !x || typeof x !== 'object' || x.st === 'none') return;
    var g = get(b); g.x = x; g.src.dl = 1;
    g.inv = g.inv || tauS_(x.inv); g.prov = g.prov || tauS_(x.prov); g.name = g.name || tauS_(x.name); g.url = g.url || tauS_(x.url);
    if(x.close && !g.close) g.close = tauS_(x.close);
    bump(g, tauIso_(tauS_(x.kqd)) || tauIso_(tauS_(x.close)));
  });
  return P;
}
/** trạng thái gói: open (có TBMT) · bid (NPP đang dự) · win · fail ⇒ giai đoạn đích */
function tauStat_(g){
  var by = function(r){ return g.bids.filter(function(x){ return x.res === r; }); };
  var W = by('Win'), F = by('Fail'), Pd = by('Pending');
  var team = tauTeam_(), mine = function(L){ return (L || []).filter(function(n){ return TAU.NPP[team].indexOf(n.npp) >= 0; }); };
  var x = g.x || null, XN = x ? mine(x.npp) : [], XW = XN.filter(function(n){ return n.res === 'Win'; }), XF = XN.filter(function(n){ return n.res === 'Fail'; });
  var nwOf = function(lot){ var k = String(lot || '').toUpperCase(); return ((x && x.nw) || []).filter(function(n){ return !n.lot || !k || n.lot === k || String(n.name || '').toLowerCase() === k.toLowerCase(); })[0] || null; };
  var xl = function(L, res){ return L.map(function(n){ var w = res === 'Fail' ? nwOf(n.lot) : null; return { npp:n.npp, lot:n.lot, bid:n.bid, res:res || n.res || 'Pending', win:n.res === 'Win' ? (x.win || '') : '', winner:w ? '' : (x.winner || ''), why:n.why || '', appr:x.kqd || '', rank:n.rank || 0, of:n.of || 0, nw:w ? 1 : 0, lotN:w ? w.name : '' }; }); };
  if(W.length) return { k:'win', stage:7, L:W };
  if(x && x.st === 'kq' && XW.length) return { k:'win', stage:7, L:xl(XW, 'Win'), dl:1 };
  if(g.file.Win) return { k:'win', stage:7, L:[{ npp:g.file.Win, res:'Win' }], file:1 };
  if(F.length && !Pd.length && !g.file.Pending) return { k:'fail', stage:8, L:F };
  if(x && x.st === 'kq' && XF.length) return { k:'fail', stage:8, L:xl(XF, 'Fail'), dl:1 };
  if(g.file.Fail && !g.file.Pending && !g.bids.length) return { k:'fail', stage:8, L:[{ npp:g.file.Fail, res:'Fail' }], file:1 };
  /* v1.2 — kết quả đã có, danh sách nhà thầu biết rồi mà không có NPP của MMH (và file thầu NPP / Thông tin thầu MANI cũng không ghi NPP dự) ⇒ Không tham dự */
  var noMine = x && !XN.length && !g.bids.length && !g.file.Pending && !g.file.Win && !g.file.Fail;
  /* v1.4 (10/12/2026): có phần (lô) không nhà thầu nào trúng ⇒ không ghi "Không tham dự", ghi chú chờ thầu lại · tiếp tục theo dõi (giữ bước) */
  if(noMine && x.st === 'kq' && (x.nw || []).length) return { k:'nowin', stage:0, L:(x.nw || []).map(function(n){ return { npp:'', lot:n.lot, res:'NoWin', name:n.name, n:n.n, why:n.why }; }), dl:1 };
  if(noMine && x.st === 'kq' && (x.n || x.lose || x.winner)) return { k:'nokq', stage:10, L:[], dl:1 };
  if(Pd.length || g.file.Pending){
    var Lp = Pd.length ? Pd : [{ npp:g.file.Pending, res:'Pending' }];
    if(x && XN.length) Lp = Lp.map(function(p){ var r = XN.filter(function(n){ return n.npp === p.npp; })[0]; return r ? Object.assign({}, p, { rank:r.rank, of:r.of, bid:p.bid || r.bid }) : p; });
    return { k:'bid', stage:5, L:Lp, file:!Pd.length && !(x && XN.length), mo:x && (x.st === 'mo' || x.st === 'kq') ? 1 : 0 };
  }
  if(x && (x.st === 'mo' || x.st === 'kq') && XN.length) return { k:'bid', stage:5, L:xl(XN, 'Pending'), dl:1, mo:1 };
  if(noMine && x.st === 'mo' && x.nl && !x.part) return { k:'nobid', stage:10, L:[], dl:1 };
  if(x && x.st === 'closed') return { k:'closed', stage:5, L:[], dl:1 };
  if(g.src.open || (x && x.st === 'tb')) return { k:'open', stage:5, L:[] };
  return null;
}
function tauSig_(b, st){ return b + '|' + st.k + (st.mo ? 'm' : '') + '|' + st.L.map(function(x){ return x.npp + ':' + x.res + ':' + (x.lot || '') + (x.rank ? '#' + x.rank : '') + (x.nw ? '~nw' : ''); }).join(','); }
function tauNote_(g, st){
  var h = 'Tự động ' + tauToday_() + ': ', lots = function(L, f){ return L.map(f).filter(String).slice(0, 4).join('; '); };
  var x = g.x || {}, bidTop = function(){ return (x.bids || []).slice(0, 3).map(function(r){ return String(r[0] || '').replace(/^(công ty|cty)\s+(tnhh|cổ phần|cp)\s*/i, '').slice(0, 50) + (r[1] ? ' ' + tauMoney_(r[1]) : ''); }).join('; '); };
  var rk = function(z){ return z.rank ? ' · hạng giá ' + z.rank + (z.of ? '/' + z.of : '') : ''; };
  if(st.k === 'open') return h + 'có TBMT ' + g.b + (g.close ? ' · đóng thầu ' + g.close : '');
  if(st.k === 'closed') return h + 'đã đóng thầu ' + g.b + (g.close ? ' (' + g.close + ')' : '') + ' — chờ biên bản mở thầu (hệ thống đang tải)';
  if(st.k === 'nobid') return h + 'mở thầu ' + g.b + ' — ' + x.n + ' nhà thầu, không có tên NPP của MMH' + (bidTop() ? ' · giá thấp nhất: ' + bidTop() : '') + ' (NPP dự trong liên danh ⇒ Sales sửa lại bước)';
  if(st.k === 'nowin') return h + 'KQLCNT ' + g.b + (x.kqd ? ' (' + x.kqd + ')' : '') + ' — không trúng: trượt cả lô, không nhà thầu nào trúng ' + lots(st.L, function(z){ return 'phần ' + (z.lot ? z.lot + ' ' : '') + (z.name || '') + ' (' + z.n + ' nhà thầu dự' + (z.why ? ', lý do: ' + z.why.slice(0, 80) : ', chưa rõ lý do') + ')'; }) + ' · NPP của MMH không tham dự ⇒ chờ thầu lại, tiếp tục theo dõi';
  if(st.k === 'nokq') return h + 'KQLCNT ' + g.b + (x.kqd ? ' (' + x.kqd + ')' : '') + ' — NPP của MMH không tham dự' + (x.winner ? ' · trúng: ' + String(x.winner).slice(0, 80) : '') + (x.win ? ' · ' + tauMoney_(x.win) : '');
  if(st.k === 'bid') return h + (st.file ? st.L[0].npp + ' đang dự thầu ' + g.b + ' (file thầu NPP)'
    : 'mở thầu ' + g.b + ' — ' + lots(st.L, function(z){ return z.npp + (z.lot ? ' phần ' + z.lot : '') + (z.bid ? ' giá ' + tauMoney_(z.bid) : '') + rk(z); }) + (st.mo && x.n ? ' · ' + x.n + ' nhà thầu' : ''));
  var appr = (st.L.filter(function(x){ return x.appr; })[0] || {}).appr || '';
  if(st.k === 'win') return h + 'KQLCNT ' + g.b + (appr ? ' (' + appr + ')' : '') + ' — ' + lots(st.L, function(x){ return x.npp + ' TRÚNG' + (x.lot ? ' phần ' + x.lot : '') + (x.win ? ' · ' + tauMoney_(x.win) : ''); });
  var nwAll = st.L.length && st.L.every(function(x){ return x.nw; });
  return h + 'KQLCNT ' + g.b + (appr ? ' (' + appr + ')' : '') + ' — ' + lots(st.L, function(x){ return x.npp + ' không trúng' + (x.lot ? ' phần ' + x.lot + (x.lotN ? ' ' + x.lotN : '') : '') + (x.nw ? ' · trượt cả lô, không nhà thầu nào trúng' : '') + (x.winner ? ' · trúng: ' + x.winner.slice(0, 60) : '') + (x.why ? ' · lý do: ' + x.why.slice(0, 120) : x.nw ? ' · chưa rõ lý do' : ''); })
    + (nwAll ? ' ⇒ chờ thầu lại, tiếp tục theo dõi' : '');
}
/** ghi chú mới = dòng tự động + ghi chú cũ của Sales (bỏ các dòng tự động cũ) */
function tauMergeNote_(auto, prev){ var keep = String(prev || '').split(' | ').filter(function(s){ return s && !/^Tự động \d/.test(s); }); return [auto].concat(keep).join(' | ').slice(0, 3000); }

/* ══════════ GÓI ĐANG THEO DÕI (theo backend) ══════════ */
function tauItems_(team){
  if(team === 'surg'){
    return fuCases_().filter(function(c){ return !/^TEST/i.test(c.pic); }).map(function(c){
      return { id:c.id, name:c.hosp, prov:c.prov, addr:c.addr, stage:c.stage, tbmt:tauBare_(c.tbmt), kinds:fuKindsOf_(c), note:c.note, due:c.due, owner:fuOwner_(c), first:String(c.first || '').slice(0, 10),
        open:c.stage >= 1 && c.stage <= 5, link:FU.MAP_URL + '?v=fu#' + encodeURIComponent(c.prov) + '/' + encodeURIComponent(c.hosp) };
    });
  }
  var rows = oppRows_(), first = {};
  rows.forEach(function(r){ if(!first[r.id] || r.at < first[r.id]) first[r.id] = r.at; });
  return oppLatest_(rows).filter(function(r){ return !r.del; }).map(function(r){
    return { id:r.id, name:r.acc, prov:r.prov, stage:r.stage, tbmt:tauBare_(r.note), kinds:[], note:r.note, due:r.due, owner:r.pic, r:r, first:String(first[r.id] || '').slice(0, 10),
      open:r.kind === 'pub' && r.stage >= 1 && r.stage <= 5, link:TAU.CRM_URL };
  });
}

/* ══════════ CHẠY ══════════ */
function tauRun_(p){
  var real = typeof ssReal_ === 'function' ? ssReal_() : ss();
  if(!p || !tauS_(p.key) || tauS_(p.key) !== String(real.getId()).slice(-8)) return { ok:false, code:'KEY', error:'Sai khoá.' };
  var dry = tauS_(p.dry) === '1' || tauS_(p.op) === 'dry', team = tauTeam_(), t0 = Date.now(), P0 = PropertiesService.getScriptProperties();
  /* v1.2 — op=nos: số TBMT của mọi gói đang theo dõi (bước 1–5 + bước 10 do hệ thống ghi) ⇒ Training Hub hỏi tender-info (botTau) rồi gọi lại với ext */
  if(tauS_(p.op) === 'nos'){
    var NI = tauItems_(team).filter(function(it){ return it.tbmt && /^IB/.test(it.tbmt) && (it.open || it.stage === 10); }).map(function(it){ return it.tbmt; });
    return { ok:true, v:TAU.VER, team:team, nos:NI.filter(function(b, i, a){ return a.indexOf(b) === i; }) };
  }
  var X = p.ext || null; if(typeof X === 'string'){ try{ X = JSON.parse(X); }catch(e){ X = null; } }
  var B; try{ B = tauBook_(); }catch(e){ return { ok:false, error:'Không đọc được file Thông tin thầu MANI: ' + e.message }; }
  var filePk = [];
  if(team === 'surg' && typeof faReadNpp_ === 'function') ['HV', 'IC'].forEach(function(k){ try{ filePk = filePk.concat(faReadNpp_(k)); }catch(e){} });
  var P = tauPkgs_(team, B, filePk, X), items = tauItems_(team), log = {}, linked = {}, ev = [], amb = [], made = [];
  try{ log = JSON.parse(P0.getProperty('TAU_LOG') || '{}') || {}; }catch(e){}
  items.forEach(function(it){ if(it.tbmt) linked[it.tbmt] = it.id; });
  items.filter(function(it){ return it.open || (it.stage === 10 && it.tbmt && X); }).forEach(function(it){
    var b = it.tbmt, newLink = false, was10 = !it.open;
    if(was10){   // v1.2 — gói đã ở 10 Không tham dự DO HỆ THỐNG ghi (mở thầu không thấy tên NPP): có kết quả ⇒ ghi thêm (NPP thật ra dự trong liên danh và có tên trong kết quả ⇒ sửa sang 7 / 8); đã ghi 10 (log có chữ ký nobid)
      /* v1.5 (28/12/2026): điều kiện này trước đây nằm trong chú thích nên không chạy ⇒ gói Sales chọn "Không tham dự" mà còn đang mời thầu bị đổi lại thành "Đang dự thầu".
         Nay gói ở bước 10 chỉ đổi khi có KẾT QUẢ, hoặc biên bản mở thầu có tên NPP của MMH (thực tế NPP đã dự). (gói ở 10 ⇒ cùng gói, không cần lọc ngày) */
      var g10 = P[b], s10 = g10 && tauStat_(g10);
      if(!s10 || !(/^(nokq|nowin|win|fail)$/.test(s10.k) || (s10.k === 'bid' && s10.mo))) return;
    }
    if(!b){
      var cand = Object.keys(P).filter(function(k){
        var g = P[k]; if(linked[k] || !tauSameFac_(it.name, it.prov, g.inv, g.prov)) return false;
        /* v1.1 (29/11/2026, chạy thử trên dữ liệu thật): gói CŨ hơn ngày Sales tạo gói theo dõi (vd. TBMT 2024 / 2025 đã trúng) không phải gói đang theo dõi ⇒ chỉ gắn gói có ngày ≥ ngày tạo − 45 ngày; không rõ ngày ⇒ không gắn */
        var cut = /^\d{4}-\d{2}-\d{2}$/.test(it.first) ? tauAddDays_(it.first, -45) : '';
        if(!g.dt || !cut || g.dt < cut) return false;
        var gk = Object.keys(g.kinds); return !it.kinds.length || !gk.length || gk.some(function(x){ return it.kinds.indexOf(x) >= 0; });
      });
      if(cand.length > 1) amb.push({ id:it.id, name:it.name, tbmt:cand.slice(0, 5) });
      if(cand.length !== 1) return;
      b = cand[0]; newLink = true; linked[b] = it.id;
    }
    var g = P[b]; if(!g) return;
    /* v1.3 — số TBMT trong ghi chú có thể là gói CŨ (vd. "Hợp đồng MANI (KQTT, TBMT IB…) hết hạn — chuẩn bị thầu lại"): hồ sơ đã tải của gói có ngày (KQ / đóng thầu)
       trước ngày tạo mục theo dõi − 45 ngày ⇒ không dùng cho mục này (xem trước 05/12/2026: Chợ Rẫy bị đẩy lên "Đã trúng" theo hợp đồng cũ) */
    if(g.x && /^\d{4}-\d{2}-\d{2}$/.test(it.first)){
      var xd = tauIso_(tauS_(g.x.kqd)) || tauIso_(tauS_(g.x.close));
      if(xd && xd < tauAddDays_(it.first, -45)){ g = Object.assign({}, g, { x:null }); if(!g.src.open && !g.src.book && !g.src.file) return; }
    }
    var st = tauStat_(g); if(!st) return;
    var sig = tauSig_(b, st);
    if(log[it.id] === sig) return;
    /* v1.2: cùng bước nhưng có thông tin mới từ hồ sơ đã tải (đóng thầu, mở thầu, kết quả) ⇒ vẫn ghi; gói đã ở 10 ⇒ chỉ ghi chú kết quả */
    var fresh = st.dl && (st.stage >= it.stage || st.k === 'nowin') && st.k !== 'open';
    if(!(newLink || st.stage > it.stage || (st.k === 'bid' && it.stage === 5 && !st.file) || fresh || was10)) { log[it.id] = sig; return; }
    var due = (st.k === 'open' || st.k === 'bid') && tauIso_(g.close) ? tauIso_(g.close) : it.due;
    ev.push({ it:it, b:b, g:g, st:st, sig:sig, stage:was10 ? (st.k === 'nokq' || st.k === 'nowin' ? 10 : st.stage) : Math.max(st.stage, it.stage), due:due, note:tauMergeNote_(tauNote_(g, st), it.note), link:newLink });
  });
  /* gói NPP của MMH đang dự thầu chưa có trong Theo dõi thầu ⇒ tự tạo */
  Object.keys(P).forEach(function(b){
    var g = P[b]; if(linked[b] || !g.inv) return;
    var st = tauStat_(g); if(!st || st.k !== 'bid') return;
    if(items.some(function(it){ return !it.tbmt && tauSameFac_(it.name, it.prov, g.inv, g.prov) && it.open; })) return;   // cơ sở đã có gói đang mở nhưng không chắc gói nào ⇒ không tạo trùng
    made.push({ b:b, g:g, st:st, sig:tauSig_(b, st), note:tauNote_(g, st), due:tauIso_(g.close) });
    linked[b] = 'new';
  });
  var res = { ok:true, v:TAU.VER, team:team, dry:dry, ext:X ? Object.keys(X).length : 0, items:items.length, open:items.filter(function(i){ return i.open; }).length, pkgs:Object.keys(P).length,
    events:ev.map(function(e){ return { id:e.it.id, name:e.it.name, from:e.it.stage, to:e.stage, tbmt:e.b, k:e.st.k, link:e.link, note:e.note.slice(0, 200) }; }),
    create:made.map(function(m){ return { tbmt:m.b, name:m.g.inv, prov:m.g.prov, k:m.st.k, note:m.note.slice(0, 160) }; }), ambiguous:amb };
  if(dry){ res.ms = Date.now() - t0; return res; }
  var notes = [];
  if(ev.length || made.length){
    var lock = LockService.getScriptLock(); if(!lock.tryLock(30000)) return { ok:false, code:'BUSY', error:'Máy chủ đang bận.' };
    try{
      if(team === 'surg') tauWriteFu_(ev, made, notes); else tauWriteOpp_(ev, made, notes);
    } finally { lock.releaseLock(); }
    if(team === 'surg' && typeof faCaseUpsert_ === 'function') notes.forEach(function(n){ if(n.id) try{ faCaseUpsert_(n.id); }catch(e){} });
    ev.forEach(function(e){ log[e.it.id] = e.sig; }); made.forEach(function(m){ log['new|' + m.b] = m.sig; if(m.id) log[m.id] = m.sig; });   // gói vừa tạo: lượt sau không ghi lại
    try{ res.notified = tauNotify_(notes); }catch(e){ res.notifyErr = String(e.message || e).slice(0, 200); }
  }
  try{ var keep = {}; items.forEach(function(it){ if(log[it.id]) keep[it.id] = log[it.id]; }); made.forEach(function(m){ if(m.id) keep[m.id] = log[m.id]; }); Object.keys(log).forEach(function(k){ if(/^new\|/.test(k)) keep[k] = log[k]; });
    P0.setProperty('TAU_LOG', JSON.stringify(keep).slice(0, 9000)); }catch(e){}
  res.written = notes.length; res.ms = Date.now() - t0;
  try{ P0.setProperty('TAU_LAST', JSON.stringify({ at:Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm'), team:team, events:ev.length, created:made.length, ambiguous:amb.length, ms:res.ms })); }catch(e){}
  return res;
}
/* crm-surgical: dòng mới ở sheet Theo dõi thầu (chép dòng mới nhất của gói, đổi tiến độ / số TBMT / ghi chú) */
function tauWriteFu_(ev, made, notes){
  var sh = fuSheet_(), last = sh.getLastRow(), V = last >= 2 ? sh.getRange(2, 1, last - 1, FU.HDR.length).getValues() : [], lastOf = {};
  V.forEach(function(r){ var id = tauS_(r[1]); if(id && (!lastOf[id] || (+r[2] || 1) >= (+lastOf[id][2] || 1))) lastOf[id] = r; });
  var add = [], now = new Date();
  ev.forEach(function(e){
    var r0 = lastOf[e.it.id]; if(!r0) return;
    var r = r0.slice(); r[0] = now; r[2] = (+r0[2] || 1) + 1; r[3] = TAU.PIC; r[4] = ''; r[10] = e.b; r[15] = e.stage; r[16] = FU.STAGES[e.stage];
    r[17] = e.due || r0[17]; r[18] = e.note; r[20] = ('tau|' + e.sig).slice(0, 80); r[21] = TAU.SRC;
    /* 03/12/2026 (người dùng: "tên gói thầu, số TBMT là tự động từ muasamcong; khi ra thầu cập nhật luôn số theo loại dao / chỉ tương ứng"):
       tên gói = tên trên muasamcong; NPP đã chào (file thầu NPP) ⇒ mã + SL theo hồ sơ thay SL kỳ vọng Sales nhập */
    if(e.g.name) r[9] = tauS_(e.g.name).slice(0, 300);
    var its = (e.g.items || []).slice(0, FU.MAX_ITEMS).map(function(it){ return { code:tauS_(it.code).slice(0, 40), qty:+it.qty || 0, kind:typeof fcKind_ === 'function' ? fcKind_(it.type) : 'dao', name:'' }; }).filter(function(it){ return it.code && it.qty; });
    if(its.length){
      var ptn = { dao:'Dao phẫu thuật nhãn khoa', chi:'Chỉ khâu', ghim:'Ghim da (Manipler)', hook:'Móc mở vùng bè', forcep:'Kìm vi phẫu' };
      r[11] = its.map(function(it){ return it.kind; }).filter(function(k, i, a){ return a.indexOf(k) === i; }).map(function(k){ return ptn[k] || k; }).join(', ').slice(0, 120);
      r[12] = its.map(function(it){ return it.code + ' × ' + it.qty; }).join('; ').slice(0, 2000);
      r[13] = its.reduce(function(a, it){ return a + it.qty; }, 0); r[19] = JSON.stringify(its);
    }
    add.push(r); notes.push({ id:e.it.id, to:e.it.owner, name:e.it.name, prov:e.it.prov, line:e.it.name + ' — ' + FU.STAGES[e.stage] + ' · ' + e.note.split(' | ')[0].replace(/^Tự động [\d\/]+: /, ''), url:e.it.link });
  });
  made.forEach(function(m){
    var items = m.g.items.slice(0, FU.MAX_ITEMS).map(function(it){ return { code:tauS_(it.code).slice(0, 40), qty:+it.qty || 0, kind:typeof fcKind_ === 'function' ? fcKind_(it.type) : 'dao', name:'' }; });
    var kinds = items.map(function(it){ return it.kind; }); if(!kinds.length) kinds = Object.keys(m.g.kinds);
    var own = fuXtra_(m.g.prov, m.g.addr, '', kinds, m.g.inv) || fuTerrOf_(m.g.prov, m.g.addr, '', m.g.inv) || '';
    var id = 'FU' + Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyMMdd') + '-A' + Math.random().toString(36).slice(2, 5).toUpperCase();
    m.id = id;
    var ptype = { dao:'Dao phẫu thuật nhãn khoa', chi:'Chỉ khâu', ghim:'Ghim da (Manipler)', hook:'Móc mở vùng bè', forcep:'Kìm vi phẫu' };
    add.push([now, id, 1, TAU.PIC, '', '', m.g.inv.slice(0, 200), m.g.prov.slice(0, 60), (m.g.addr || '').slice(0, 300), m.g.name.slice(0, 300), m.b,
      kinds.filter(function(k, i, a){ return a.indexOf(k) === i; }).map(function(k){ return ptype[k] || k; }).join(', ').slice(0, 120),
      items.map(function(it){ return it.code + ' × ' + (it.qty || '?'); }).join('; ').slice(0, 2000), items.reduce(function(a, it){ return a + it.qty; }, 0), 0,
      5, FU.STAGES[5], m.due || '', m.note + ' | Tự động tạo từ dữ liệu thầu NPP — Sales bổ sung nếu cần', JSON.stringify(items), ('tau|new|' + m.b).slice(0, 80), TAU.SRC, '', own, '', 0]);
    notes.push({ id:id, to:own, name:m.g.inv, prov:m.g.prov, line:m.g.inv + ' — gói mới ' + m.b + ' (đang dự thầu) đã tự thêm vào Theo dõi thầu',
      url:FU.MAP_URL + '?v=fu#' + encodeURIComponent(m.g.prov) + '/' + encodeURIComponent(m.g.inv) });
  });
  add.forEach(function(r){ while(r.length < FU.HDR.length) r.push(''); });      // v1.16 của Theo dõi thầu thêm 4 cột tham dự ở cuối
  if(add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, FU.HDR.length).setValues(add);
}
/* crm-dental: dòng mới ở sheet CƠ HỘI THẦU · MUA SẮM (MMH_Opp.gs) */
function tauWriteOpp_(ev, made, notes){
  var s = oppSheet_(), add = [], now = new Date(), STG = OPP.STG_VI;
  var txtOf = function(lines){ return (lines || []).map(function(l){ return (l.code || l.g) + ' ' + l.qty + (l.price ? ' × ' + l.price + ' ' + l.cur : ''); }).join('; ').slice(0, 2000); };
  ev.forEach(function(e){
    var r = e.it.r; if(!r) return;
    add.push([now, r.id, r.rev + 1, r.pic, '', r.code, r.acc, r.prov, 'Thầu', e.stage, STG[e.stage] || '', txtOf(r.lines), r.usd, (e.due || r.due || '').slice(0, 10),
      e.note.slice(0, 2000), JSON.stringify(r.lines || []), ('tau|' + e.sig).slice(0, 80), '']);
    notes.push({ to:r.pic, name:r.acc, line:r.acc + ' — ' + (STG[e.stage] || '') + ' · ' + e.note.split(' | ')[0].replace(/^Tự động [\d\/]+: /, ''), url:TAU.CRM_URL });
  });
  made.forEach(function(m){
    var id = 'OP' + Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyMMdd') + '-A' + Utilities.getUuid().slice(0, 5).toUpperCase(), pic = m.g.pic || '';
    m.id = id;
    add.push([now, id, 1, pic, '', '', m.g.inv.slice(0, 200), m.g.prov.slice(0, 80), 'Thầu', 5, STG[5], '', 0, (m.due || '').slice(0, 10),
      (m.note + ' | Tự động tạo từ dữ liệu thầu NPP — Sales bổ sung sản phẩm / số lượng').slice(0, 2000), '[]', ('tau|new|' + m.b).slice(0, 80), '']);
    notes.push({ to:pic, name:m.g.inv, line:m.g.inv + ' — gói mới ' + m.b + ' (NPP đang dự thầu) đã tự thêm vào cơ hội thầu', url:TAU.CRM_URL });
  });
  if(add.length) s.getRange(s.getLastRow() + 1, 1, add.length, 18).setValues(add);
}
/** 1 thông báo / người (nút "Nhắc tôi" của Report Hub / CRM) */
function tauNotify_(notes){
  if(typeof fuMateX_ === 'function') notes = fuMateX_(notes);   /* crm-surgical: trước 04/01/2027 Viet Ha + Thang nhận cùng tin (MMH_Terr.gs) */
  var by = {}; notes.forEach(function(n){ if(n.to) (by[n.to] = by[n.to] || []).push(n); });
  var rows = Object.keys(by).map(function(to){
    var L = by[to];
    return ['N' + Utilities.getUuid().replace(/-/g, '').slice(0, 12), new Date(), to, TAU.APP, 'auto', ('Theo dõi thầu tự cập nhật ' + L.length + ' gói').slice(0, 300),
      L.slice(0, TAU.NOTE_MAX).map(function(n){ return '• ' + n.line; }).join('\n').slice(0, 900) + (L.length > TAU.NOTE_MAX ? '\n… và ' + (L.length - TAU.NOTE_MAX) + ' gói khác' : ''),
      L[0].url || '', 'Hệ thống', '', L[0].id || '', ''];
  });
  if(!rows.length) return 0;
  var sh = SpreadsheetApp.openById(TAU.MASTER).getSheetByName('RH_Notify'); if(!sh) return 0;
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, 12).setValues(rows);
  return rows.length;
}
