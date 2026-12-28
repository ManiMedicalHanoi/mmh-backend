/* CHIA LẠI ĐỊA BÀN VIET HA / THANG TRÊN DANH SÁCH KHÁCH HÀNG (28/12/2026, người dùng gửi file chia địa bàn; Thang nhận từ 04/01/2027)
   Đổi cột "MMH sales PIC" ở 1. CUSTOMER CODE và 2. CBC theo luật MMH_Terr.gs. KHÔNG đụng: 6. WEEKLY REPORT (lịch sử đi địa bàn giữ tên người đi), 3. SALE ORDER,
   7. PRODUCT PRESENTATION, 8. ADP (kế hoạch FY cũ), 16. NEW ACCOUNT & SKU, tên / mã / tỉnh / khu vực của khách.
   2. CBC: người liên hệ Khang đang giữ ở Đà Nẵng (ghim da, NPP An Tâm) để nguyên.
   · terrAuto_(): tự chạy ĐÚNG 1 LẦN từ ngày MMH_TERR.FROM (gọi trong fuFcSync mỗi giờ 07–22h + fuRemind daily, do Training Hub đánh thức). Script Property TERR_DONE.
   · action fuTerr&key=<8 ký tự cuối ID Sheet>&op=status | plan (chỉ ghi danh sách sẽ đổi vào sheet ẩn) | run (đổi ngay; trước FROM cần &force=1) | undo (trả PIC cũ).
   Sao lưu + danh sách: sheet ẩn "_CHIA ĐỊA BÀN" (trạng thái Kế hoạch · Đã đổi · Đã trả lại). Lệnh chỉ trả SỐ ĐẾM (nhật ký GitHub công khai). */
var TFX = { TAB:'_CHIA ĐỊA BÀN', HDR:['Lúc', 'Tab', 'Dòng', 'Mã KH', 'Khách hàng', 'Tỉnh', 'PIC cũ', 'PIC mới', 'Trạng thái'], TABS:['customer', 'cbc'] };
function terrSheetOf_(tab){ return ss().getSheetByName(TABS[tab]); }
/* danh sách ô cần đổi: [{tab, row, code, name, prov, old, nw}] tính cho ngày day */
function terrDiff_(day){
  var out = [], byCode = {};
  TFX.TABS.forEach(function(tab){
    var sh = terrSheetOf_(tab), c = COL[tab], last = sh ? sh.getLastRow() : 0; if(last < DATA_ROW) return;
    sh.getRange(DATA_ROW, 1, last - DATA_ROW + 1, c.pic).getValues().forEach(function(r, i){
      var name = tfS_(r[c.name - 1]), code = tfS_(r[c.code - 1]), prov = tfS_(r[c.province - 1]), cur = tfS_(r[c.pic - 1]), type = tfS_(r[c.type - 1]), M = MMH_TERR, nw;
      if(!name || /distributor|dealer/i.test(type) || ['', M.VH, M.T, M.K].indexOf(cur) < 0) return;
      if(tab === 'cbc' && (cur === '' || (cur === M.K && terrKey_(prov) === 'danang'))) return;
      nw = terrFix_(cur, { prov:prov, name:name, addr:tfS_(r[c.address - 1]), day:day });
      if(tab === 'customer'){ if(code) byCode[code] = nw; }
      else if((byCode[code] === M.VH || byCode[code] === M.T) && cur !== M.K) nw = byCode[code];                      /* người liên hệ theo đúng khách trên CUSTOMER CODE */
      if(nw && nw !== cur) out.push({ tab:tab, row:DATA_ROW + i, code:code, name:name, prov:prov, old:cur, nw:nw });
    });
  });
  return out;
}
function terrLogSheet_(){
  var book = ss(), sh = book.getSheetByName(TFX.TAB);
  if(!sh){ sh = book.insertSheet(TFX.TAB); sh.getRange(1, 1, 1, TFX.HDR.length).setValues([TFX.HDR]).setFontWeight('bold'); sh.setFrozenRows(1); }
  try{ if(!sh.isSheetHidden()) sh.hideSheet(); }catch(e){}
  return sh;
}
/* bỏ dòng "Kế hoạch" cũ, ghi danh sách mới */
function terrLogPut_(L, state){
  var sh = terrLogSheet_(), W = TFX.HDR.length, last = sh.getLastRow(), now = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm');
  var keep = last < 2 ? [] : sh.getRange(2, 1, last - 1, W).getValues().filter(function(r){ return r[8] && r[8] !== 'Kế hoạch'; }).map(function(r){ r[0] = "'" + tfS_(r[0]).replace(/^'/, ''); return r; });
  var rows = keep.concat(L.map(function(x){ return ["'" + now, TABS[x.tab], x.row, x.code, x.name, x.prov, x.old, x.nw, state]; }));
  if(last >= 2) sh.getRange(2, 1, last - 1, W).clearContent();
  if(rows.length) sh.getRange(2, 1, rows.length, W).setValues(rows);
  SpreadsheetApp.flush();
}
/* ghi cột PIC theo từng đoạn dòng liền nhau; danh sách chọn từ chối tên ⇒ chuyển đoạn đó sang "cảnh báo" rồi ghi lại */
function terrPut_(L, key){
  TFX.TABS.forEach(function(tab){
    var sh = terrSheetOf_(tab), c = COL[tab], A = L.filter(function(x){ return x.tab === tab; }).sort(function(a, b){ return a.row - b.row; }), i = 0;
    while(i < A.length){
      var j = i; while(j + 1 < A.length && A[j + 1].row === A[j].row + 1) j++;
      var rg = sh.getRange(A[i].row, c.pic, j - i + 1, 1), v = A.slice(i, j + 1).map(function(x){ return [x[key]]; });
      try{ rg.setValues(v); SpreadsheetApp.flush(); }
      catch(e){
        var dv = rg.getDataValidations().map(function(r){ return [r[0] ? r[0].copy().setAllowInvalid(true).build() : null]; });
        rg.setDataValidations(dv); rg.setValues(v); SpreadsheetApp.flush();
      }
      i = j + 1;
    }
  });
}
function terrCount_(L){
  var o = {}; L.forEach(function(x){ var k = TABS[x.tab] + ' · ' + (x.old || '(trống)') + ' → ' + x.nw; o[k] = (o[k] || 0) + 1; }); return o;
}
function terrRun_(force){
  if(!terrOn_() && !force) return { ok:false, error:'Chưa tới ngày ' + MMH_TERR.FROM };
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try{
    var L = terrDiff_(MMH_TERR.FROM);
    if(L.length){ terrLogPut_(L, 'Đã đổi'); terrPut_(L, 'nw'); }
    var left = terrDiff_(MMH_TERR.FROM).length;
    PropertiesService.getScriptProperties().setProperty('TERR_DONE', JSON.stringify({ at:fuNowTxt_(), n:L.length, left:left }));
    try{ bumpVersion(TFX.TABS); }catch(e){}
    return { ok:true, n:L.length, left:left, by:terrCount_(L) };
  } finally { lock.releaseLock(); }
}
function fuNowTxt_(){ return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm'); }
function terrUndo_(){
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try{
    var sh = terrLogSheet_(), last = sh.getLastRow(); if(last < 2) return { ok:true, n:0 };
    var V = sh.getRange(2, 1, last - 1, TFX.HDR.length).getValues(), L = [], skip = 0;
    V.forEach(function(r, i){
      if(r[8] !== 'Đã đổi') return;
      var tab = r[1] === TABS['customer'] ? 'customer' : 'cbc', c = COL[tab], s = terrSheetOf_(tab), row = +r[2];
      if(tfS_(s.getRange(row, c.name).getValue()) !== tfS_(r[4]) || tfS_(s.getRange(row, c.pic).getValue()) !== r[7]){ skip++; return; }   /* dòng đã dời / người dùng đã sửa ⇒ không đụng */
      L.push({ tab:tab, row:row, old:r[6], nw:r[7] }); sh.getRange(i + 2, 9).setValue('Đã trả lại');
    });
    terrPut_(L, 'old');
    PropertiesService.getScriptProperties().setProperty('TERR_DONE', JSON.stringify({ at:fuNowTxt_(), undo:L.length }));
    try{ bumpVersion(TFX.TABS); }catch(e){}
    return { ok:true, n:L.length, skip:skip };
  } finally { lock.releaseLock(); }
}
/* tự chạy 1 lần khi tới ngày; lỗi thì lượt sau thử lại, không làm hỏng việc đang gọi */
function terrAuto_(){
  try{
    if(!terrOn_() || (typeof sbOn_ === 'function' && sbOn_())) return null;
    if(PropertiesService.getScriptProperties().getProperty('TERR_DONE')) return null;
    return terrRun_(false);
  }catch(e){ Logger.log('terrAuto_: ' + (e && e.message || e)); return { ok:false, error:String(e && e.message || e).slice(0, 200) }; }
}
function terrApi_(p){
  if(!faKeyOk_(p)) return { ok:false, code:'AUTH', error:'Cần khoá file.' };
  var op = tfS_(p.op) || 'status', P = PropertiesService.getScriptProperties();
  if(op === 'run') return terrRun_(tfS_(p.force) === '1');
  if(op === 'undo') return terrUndo_();
  var L = terrDiff_(MMH_TERR.FROM);
  if(op === 'plan') terrLogPut_(L, 'Kế hoạch');
  return { ok:true, ver:MMH_TERR.VER, from:MMH_TERR.FROM, today:terrDay_(), on:terrOn_(), n:L.length, by:terrCount_(L), done:P.getProperty('TERR_DONE') || '' };
}
