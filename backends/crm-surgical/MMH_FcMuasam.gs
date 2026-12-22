/* ════════════════════════════════════════════════════════════════════
   MMH_FcMuasam.gs v1.0 (22/12/2026, rà soát số liệu: Tender Map ghi doanh số hợp đồng đang chạy thấp hơn trang "Hợp đồng đang cung cấp" của Tender Result)
   Follow up by Account chỉ lấy gói MANI trúng từ file thầu của NPP (Hùng Vĩ · I-Care) + KQTT nhập tay ⇒ gói NPP chưa ghi vào file, hoặc do đại lý khác đứng tên, bị sót
   (29 gói, vd. Bệnh viện Đa khoa Kiên Giang 09/2026, Trưng Vương 11/2026). Nay bộ dựng kho thị trường (tools/market/build.mjs, 6 lượt / ngày) gửi MỌI mặt hàng MANI
   trúng thầu trên muasamcong ⇒ sheet ẨN FAM.TAB ⇒ faSync_ dùng cho số TBMT mà file NPP chưa có kết quả trúng (gói NPP còn ghi "đang dự" ⇒ coi là đã trúng).
   action fuMkPut {key = 8 ký tự cuối ID Sheet CRM Surgical, rows:[[Số TBMT, bệnh viện, tỉnh, địa chỉ, ngày phê duyệt, thời hạn (tháng), nhà thầu trúng, mã, tên hàng, nhóm SP, SL, mã tính giá]]}
   — thay toàn bộ sheet; < 50 dòng ⇒ từ chối (nguồn thiếu bất thường, giữ bản cũ).
   ════════════════════════════════════════════════════════════════════ */
var FAM = { VER:'1.0', TAB:'TENDER MAP · HỢP ĐỒNG MANI', MIN:50,
  HDR:['Số TBMT', 'Bệnh viện', 'Tỉnh thành', 'Địa chỉ', 'Ngày phê duyệt', 'Thời hạn (tháng)', 'Nhà thầu trúng', 'Mã', 'Tên hàng', 'Nhóm SP', 'Số lượng', 'Mã tính giá (hồ sơ không ghi mã)', 'Ghi lúc'] };

function faMkPut_(p){
  if(!faKeyOk_(p)) return { ok:false, code:'AUTH', error:'Cần khoá file.' };
  var rows = p.rows; if(typeof rows === 'string'){ try{ rows = JSON.parse(rows); }catch(e){ rows = []; } }
  if(!Array.isArray(rows) || rows.length < FAM.MIN) return { ok:false, code:'FEW', error:'Chỉ nhận được ' + ((rows || []).length) + ' dòng — giữ bản cũ.' };
  var W = FAM.HDR.length, now = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm');
  var V = rows.filter(function(r){ return Array.isArray(r) && /^IB\d{6,}/.test(String(r[0])); }).map(function(r){
    var o = r.slice(0, W - 1).map(function(x, i){ return i === 5 || i === 10 ? (+x || 0) : "'" + faStr_(x).slice(0, 200); }); while(o.length < W - 1) o.push(''); o.push("'" + now); return o; });
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try{
    var book = ss(), sh = book.getSheetByName(FAM.TAB);
    if(!sh){ sh = book.insertSheet(FAM.TAB); sh.hideSheet(); }
    sh.clearContents(); sh.getRange(1, 1, 1, W).setValues([FAM.HDR]); if(V.length) sh.getRange(2, 1, V.length, W).setValues(V);
    return { ok:true, n:V.length };
  } finally { lock.releaseLock(); }
}
/* ⇒ gói cho fcBuild_ (src 'MS'); have = gói đã đọc từ file NPP / KQTT. Sửa have tại chỗ: gói NPP ghi "đang dự" mà muasamcong đã có hàng MANI trúng ⇒ bỏ (gói MS thay) */
function faReadMk_(have){
  var sh = ss().getSheetByName(FAM.TAB); if(!sh || sh.getLastRow() < 2) return [];
  var tb0 = function(s){ var t = String(s || '').replace(/\s+/g, '').toUpperCase().replace(/-\d{1,2}$/, ''); return /^IB\d{6,}/.test(t) ? t : ''; };
  var won = {}; have.forEach(function(p){ var t = tb0(p.tbmt); if(t && p.res === 'Win' && p.items.some(function(i){ return i.mani; })) won[t] = 1; });
  var P = {}, out = [];
  sh.getRange(2, 1, sh.getLastRow() - 1, FAM.HDR.length).getValues().forEach(function(r){
    var t = tb0(r[0]), g = faStr_(r[9]), q = faNumV_(r[10]); if(!t || won[t] || !(q > 0)) return;
    var ty = g === 'MK-CHI' ? 'CHI' : g === 'NG-MANIPLER' ? 'GHIM' : g === 'MK-MOC-BE' ? 'HOOK' : g === 'MK-KEP' ? 'FORCEP' : '', it = fcSplit_(faStr_(r[7]), 0)[0] || {}, code = it.code && fcType_(it.code) !== 'KHAC' && !faPriceOf_(it.code, '').est ? it.code : '';
    if(!code) code = faStr_(r[11]);   /* hồ sơ không ghi mã / mã không có trong bảng giá ⇒ mã đại diện do bộ dựng kho chọn */
    var type = code ? fcType_(code) : 'KHAC'; if(type === 'KHAC') type = ty || fcType_('', faStr_(r[8])); if(type === 'KHAC') type = 'MSL';
    var w = faNorm_(r[6]), npp = /hung vi/.test(w) ? 'Hùng Vĩ' : /i ?-? ?care\b/.test(w) ? 'I-Care' : faStr_(r[6]).slice(0, 80);   /* nhà thầu khác ⇒ ghi đúng tên, không gán cho NPP theo miền */
    var p = P[t]; if(!p){ p = P[t] = { src:'MS', npp:npp, region:'', tbmt:t, hosp:faStr_(r[1]), prov:faStr_(r[2]), addr:faStr_(r[3]), start:faDateMi_(faStr_(r[4])), dur:faNumV_(r[5]) || 12, res:'Win', items:[] }; out.push(p); }
    p.items.push({ code:code || FC.REP[type] || type, type:type, qty:q, mani:true, brand:'Mani' });
  });
  out = out.filter(function(p){ return p.start; });
  var ms = {}; out.forEach(function(p){ ms[p.tbmt] = 1; });
  for(var i = have.length - 1; i >= 0; i--) if(have[i].res === 'Pending' && ms[tb0(have[i].tbmt)]) have.splice(i, 1);
  return out;
}
