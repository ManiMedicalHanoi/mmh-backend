/* ĐỔI TÊN 27 KHÁCH TRÊN CRM SURGICAL THEO FILE CHIA ĐỊA BÀN (28/12/2026, người dùng chốt: "Đổi 27 tên theo file")
   Trên file CRM mọi sheet nối với khách bằng TÊN ⇒ đổi tên ở 1. CUSTOMER CODE phải đổi cùng lúc tên đó ở các dòng đang trỏ tới khách, không thì khách mất lịch sử, mất người liên hệ:
     2. CBC ▸ Account name · 6. WEEKLY REPORT, 7. PRODUCT PRESENTATION, 8. ADP ▸ Check account name (chỉ phần tên trước dấu "/") · 3. SALE ORDER, 16. NEW ACCOUNT & SKU ▸ Account name.
   KHÔNG đổi: PIC, ngày, kết quả, mã khách (mã theo số dòng), loại, tỉnh, địa chỉ. Đọc lại từng ô trước khi ghi; chỉ ô có đúng tên cũ + đúng tỉnh mới đổi.
   · action fuTen&key=<8 ký tự cuối ID Sheet>&op=status | plan (ghi danh sách sẽ đổi vào sheet ẩn) | run | undo — chỉ trả SỐ ĐẾM (nhật ký GitHub công khai).
   · Sao lưu: sheet ẩn "_ĐỔI TÊN KHÁCH" (ô cũ · ô mới · trạng thái).
   · Máy còn mở bản cũ gửi lên tên cũ: nmfIn_ (đầu handle) đổi sang tên mới; nmfHeal_ (mỗi giờ, trong fuFcSync) sửa nốt dòng gõ tay — tới hết NMF.TO.
   Tên cũ vẫn dùng làm tên phụ để nhận đúng bệnh viện trên Tender Map, Working Map, đối chiếu chủ đầu tư (nmfAlt_). */
var NMF = { TAB:'_ĐỔI TÊN KHÁCH', TO:'2027-01-31', HDR:['Lúc', 'Tab', 'Dòng', 'Cột', 'Mã KH', 'Ô cũ', 'Ô mới', 'Trạng thái'], L:[
  ["NHN-HO0004", "Ha Noi", "BỆNH VIỆN MẮT HÀ ĐÔNG", "Bệnh viện Mắt Hà Nội (cơ sở Hà Đông)"],
  ["NHN-HO0140", "Ha Noi", "BỆNH VIỆN VIỆT ĐỨC", "Bệnh viện Hữu nghị Việt Đức"],
  ["NHN-HO0016", "Ha Noi", "BỆNH VIỆN BƯU ĐIỆN CƠ SỞ 1", "Bệnh viện Bưu điện"],
  ["NHN-HO0017", "Ha Noi", "BỆNH VIỆN ĐA KHOA NÔNG NGHIỆP", "Bệnh viện Hữu nghị Việt Đức, cơ sở Ngọc Hồi (ĐK Nông nghiệp cũ)"],
  ["NHN-HO0137", "Ha Noi", "BỆNH VIỆN ĐẠI HỌC Y DƯỢC", "Bệnh viện Đại học Y Dược, Đại học Quốc gia Hà Nội"],
  ["NHN-HO0003", "Ha Noi", "BỆNH VIỆN MẮT SÀI GÒN - HÀ NỘI ( CHI NHÁNH SỐ 1)", "Bệnh viện Mắt Sài Gòn Hà Nội (532 Đường Láng)"],
  ["NHN-OT0193", "Ha Noi", "BỆNH VIỆN MẮT SÀI GÒN - HÀ NỘI ( NGUYỄN DU)", "Bệnh viện Mắt Sài Gòn Hà Nội (77 Nguyễn Du)"],
  ["NHNM-OT0260", "Ha Nam", "BỆNH VIỆN MẮT TỈNH HÀ NAM", "Bệnh viện Mắt Hà Nam"],
  ["NND-HO0086", "Nam Dinh", "BỆNH VIỆN ĐA KHOA TỈNH NAM ĐỊNH", "Bệnh viện Đa khoa Nam Định"],
  ["NND-HO0088", "Nam Dinh", "BỆNH VIỆN MẮT NAM ĐỊNH HÀ NỘI", "Bệnh viện Mắt Hà Nội - Nam Định"],
  ["NHT-HO0021", "Ha Tinh", "BỆNH VIỆN ĐA KHOA THÀNH PHỐ HÀ TĨNH", "Trung tâm Y tế Thành Sen (ĐK thành phố Hà Tĩnh cũ)"],
  ["?HT-OT0222", "Ha Tinh", "TRUNG TÂM Y TẾ HỒNG LĨNH", "Trung tâm Y tế thị xã Hồng Lĩnh"],
  ["NHN-HO0120", "Ha Noi", "BỆNH VIỆN ĐA KHOA TÂM ANH", "Bệnh viện Đa khoa Tâm Anh Hà Nội"],
  ["NHN-HO0156", "Ha Noi", "BỆNH VIỆN MẮT QUỐC TẾ VIỆT - NGA", "Bệnh viện Mắt Quốc tế Việt - Nga Hà Nội"],
  ["NHN-HO0141", "Ha Noi", "BỆNH VIỆN ĐA KHOA HUYỆN PHÚC THỌ", "Bệnh viện Đa khoa Phúc Thọ"],
  ["NBG-OT0239", "Bac Giang", "BỆNH VIỆN ĐA KHOA TỈNH BẮC GIANG", "Bệnh viện Đa khoa Bắc Ninh số 1 (ĐK tỉnh Bắc Giang cũ)"],
  ["NBN-OT0248", "Bac Ninh", "BỆNH VIỆN ĐA KHOA TỈNH BẮC NINH", "Bệnh viện Đa khoa Bắc Ninh số 2 (ĐK tỉnh Bắc Ninh cũ)"],
  ["NHP-OT0200", "Hai Phong", "BỆNH VIỆN MẮT VIỆT - NGA CHI NHÁNH HẢI PHÒNG", "Bệnh viện Mắt Quốc tế Việt - Nga Hải Phòng"],
  ["NHY-HO0134", "Hung Yen", "BỆNH VIỆN MẮT TỈNH HƯNG YÊN", "Bệnh viện Mắt Hưng Yên"],
  ["NTB-HO0091", "Thai Binh", "BỆNH VIỆN ĐA KHOA TỈNH THÁI BÌNH", "Bệnh viện Đa khoa Thái Bình"],
  ["NHN-OT0175", "Ha Noi", "BỆNH VIỆN CHUYÊN KHOA MẮT ALINA", "Bệnh viện Chuyên khoa Mắt Alina (Ecopark)"],
  ["NQN-OT0209", "Quang Ninh", "BỆNH VIỆN ĐA KHOA VINMEC HẠ LONG", "Bệnh viện Đa khoa Quốc tế Vinmec Hạ Long"],
  ["NPT-HO0115", "Phu Tho", "BỆNH VIỆN MẮT TỈNH PHÚ THỌ", "Bệnh viện Mắt Phú Thọ"],
  ["NVP-OT0180", "Vinh Phuc", "BỆNH VIỆN ĐA KHOA KHU VỰC PHÚC YÊN", "Bệnh viện Đa khoa Phúc Yên"],
  ["NVP-HO0147", "Vinh Phuc", "BỆNH VIỆN ĐA KHOA TỈNH VĨNH PHÚC", "Bệnh viện Đa khoa Vĩnh Phúc"],
  ["NPT-HO0116", "Phu Tho", "BỆNH VIỆN ĐA KHOA VIỆT ĐỨC", "Bệnh viện Đa khoa Việt Đức Phú Thọ"],
  ["NTQ-OT0264", "Tuyen Quang", "BỆNH VIỆN ĐA KHOA HOÀNG VIỆT", "Phòng khám Đa khoa Hoàng Việt"]
] };
function nmfKey_(s){ return String(s == null ? '' : s).toLowerCase().normalize('NFC').replace(/\s+/g, ' ').trim(); }
var NMF_IX = null;
function nmfIx_(){ if(!NMF_IX){ NMF_IX = {}; NMF.L.forEach(function(x){ NMF_IX[nmfKey_(x[2])] = x; }); } return NMF_IX; }
/* ô chứa tên khách: "Tên" hoặc "Tên/Loại/Tỉnh/Khu vực" ⇒ ô mới; không thuộc danh sách / khác tỉnh ⇒ giữ nguyên */
function nmfStr_(v, prov){
  if(typeof v !== 'string' || v.length < 8) return v;
  var i = v.indexOf('/'), nm = i < 0 ? v : v.slice(0, i), x = nmfIx_()[nmfKey_(nm)]; if(!x) return v;
  var pv = i < 0 ? prov : v.split('/')[2]; if(pv && normName_(pv) && normName_(pv) !== normName_(x[1])) return v;
  return x[3] + (i < 0 ? '' : v.slice(i));
}
/* tên phụ của 1 mã khách: tên trước khi đổi + tên cũ trong ngoặc "(ĐK tỉnh Bắc Giang cũ)" */
function nmfAlt_(code, name){
  var out = [], add = function(s){ s = String(s || '').trim(); if(s && out.indexOf(s) < 0 && nmfKey_(s) !== nmfKey_(name)) out.push(s); };
  if(code) NMF.L.forEach(function(x){ if(x[0] === code) add(x[2]); });
  var m = String(name || '').match(/^(.*?)\s*\((.*?)\)\s*$/);
  if(m && / cũ$/.test(m[2])){ if(!/cơ sở/i.test(m[1])) add(m[1]); if(/^ĐK /.test(m[2])) add(m[2].replace(/^ĐK /, 'Bệnh viện Đa khoa ').replace(/ cũ$/, '')); }
  return out;
}
/* các cột chứa tên khách: c = cột tên, p = cột tỉnh (0 = tỉnh nằm ngay trong ô) */
function nmfTabs_(){
  var T = [['customer', COL.customer.name, COL.customer.province], ['cbc', COL.cbc.name, COL.cbc.province], ['weekly', COL.weekly.account, 0], ['present', COL.present.account, 0], ['adp', COL.adp.account, 0], ['order', COL.order.name, 0]];
  return T.map(function(t){ return { k:t[0], sh:ss().getSheetByName(TABS[t[0]]), nm:TABS[t[0]], c:t[1], p:t[2], r0:DATA_ROW }; }).concat([nmfNa_()]).filter(function(t){ return t && t.sh; });
}
function nmfNa_(){   /* 16. NEW ACCOUNT & SKU: cột dò theo tiêu đề dòng 3 */
  var nm = '16. NEW ACCOUNT & SKU', sh = ss().getSheetByName(nm); if(!sh || sh.getLastRow() < 4) return null;
  var H = sh.getRange(3, 1, 1, sh.getLastColumn()).getValues()[0].map(function(x){ return tfS_(x); }), c = H.indexOf('Account name') + 1, p = H.indexOf('Province') + 1;
  return c ? { k:'na', sh:sh, nm:nm, c:c, p:p, r0:4 } : null;
}
function nmfDiff_(){
  var out = [];
  nmfTabs_().forEach(function(t){
    var last = t.sh.getLastRow(); if(last < t.r0) return;
    var n = last - t.r0 + 1, V = t.sh.getRange(t.r0, t.c, n, 1).getValues(), P = t.p ? t.sh.getRange(t.r0, t.p, n, 1).getValues() : null;
    V.forEach(function(r, i){
      var v = r[0]; if(typeof v !== 'string' || !v) return;
      var nw = nmfStr_(v, P ? tfS_(P[i][0]) : ''); if(nw !== v) out.push({ t:t, row:t.r0 + i, old:v, nw:nw, code:nmfIx_()[nmfKey_(v.split('/')[0])][0] });
    });
  });
  return out;
}
function nmfCount_(L){ var o = {}; L.forEach(function(x){ o[x.t.nm] = (o[x.t.nm] || 0) + 1; }); return o; }
/* bỏ dòng "Kế hoạch" cũ, ghi thêm danh sách mới */
function nmfLog_(L, state){
  if(!L.length) return;
  var b = ss(), sh = b.getSheetByName(NMF.TAB), W = NMF.HDR.length;
  if(!sh){ sh = b.insertSheet(NMF.TAB); sh.getRange(1, 1, 1, W).setValues([NMF.HDR]).setFontWeight('bold'); sh.setFrozenRows(1); }
  try{ if(!sh.isSheetHidden()) sh.hideSheet(); }catch(e){}
  var last = sh.getLastRow(), keep = last < 2 ? [] : sh.getRange(2, 1, last - 1, W).getValues().filter(function(r){ return r[7] && r[7] !== 'Kế hoạch'; }).map(function(r){ r[0] = "'" + tfS_(r[0]).replace(/^'/, ''); return r; });
  var rows = keep.concat(L.map(function(x){ return ["'" + fuNowTxt_(), x.t.nm, x.row, x.t.c, x.code, x.old, x.nw, state]; }));
  if(last >= 2) sh.getRange(2, 1, last - 1, W).clearContent();
  sh.getRange(2, 1, rows.length, W).setValues(rows); SpreadsheetApp.flush();
}
/* ghi từng đoạn dòng liền nhau, 1. CUSTOMER CODE trước (danh sách chọn ở sheet khác tính theo sheet này); ô chọn từ chối tên ⇒ chuyển đoạn đó sang "cảnh báo" rồi ghi lại */
function nmfPut_(L, key){
  nmfTabs_().forEach(function(t){
    var A = L.filter(function(x){ return x.t.k === t.k; }).sort(function(a, b){ return a.row - b.row; }), i = 0;
    while(i < A.length){
      var j = i; while(j + 1 < A.length && A[j + 1].row === A[j].row + 1) j++;
      var rg = t.sh.getRange(A[i].row, t.c, j - i + 1, 1), v = A.slice(i, j + 1).map(function(x){ return [x[key]]; });
      try{ rg.setValues(v); SpreadsheetApp.flush(); }
      catch(e){
        rg.setDataValidations(rg.getDataValidations().map(function(r){ return [r[0] ? r[0].copy().setAllowInvalid(true).build() : null]; }));
        rg.setValues(v); SpreadsheetApp.flush();
      }
      i = j + 1;
    }
  });
}
var NMF_BUMP = ['customer', 'cbc', 'weekly', 'present', 'adp', 'order'];
function nmfRun_(){
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try{
    var L = nmfDiff_(); if(!L.length) return { ok:true, n:0, left:0, by:{} };
    nmfLog_(L, 'Đã đổi'); PropertiesService.getScriptProperties().setProperty('NMF_DONE', fuNowTxt_());
    nmfPut_(L, 'nw'); var left = nmfDiff_().length;
    try{ bumpVersion(NMF_BUMP); }catch(e){}
    return { ok:true, n:L.length, left:left, by:nmfCount_(L) };
  } finally { lock.releaseLock(); }
}
function nmfUndo_(){
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try{
    var sh = ss().getSheetByName(NMF.TAB), last = sh ? sh.getLastRow() : 0; if(last < 2) return { ok:true, n:0 };
    PropertiesService.getScriptProperties().deleteProperty('NMF_DONE');
    var T = {}, L = [], skip = 0; nmfTabs_().forEach(function(t){ T[t.nm] = t; });
    sh.getRange(2, 1, last - 1, NMF.HDR.length).getValues().forEach(function(r, i){
      if(r[7] !== 'Đã đổi') return; var t = T[r[1]];
      if(!t || String(t.sh.getRange(+r[2], t.c).getValue()) !== String(r[6])){ skip++; return; }      /* dòng đã dời / đã sửa tay ⇒ không đụng */
      L.push({ t:t, row:+r[2], old:r[5], nw:r[6] }); sh.getRange(i + 2, 8).setValue('Đã trả lại');
    });
    nmfPut_(L, 'old'); try{ bumpVersion(NMF_BUMP); }catch(e){}
    return { ok:true, n:L.length, skip:skip, by:nmfCount_(L) };
  } finally { lock.releaseLock(); }
}
function nmfLive_(){ return terrDay_() <= NMF.TO && !!PropertiesService.getScriptProperties().getProperty('NMF_DONE') && !(typeof sbOn_ === 'function' && sbOn_()); }
function nmfHeal_(){ try{ if(!nmfLive_()) return null; var r = nmfRun_(); return r.n ? r : null; }catch(e){ return { ok:false, error:String(e && e.message || e).slice(0, 200) }; } }
/* tên cũ trong lệnh app gửi lên (máy chưa tải lại danh sách) ⇒ tên mới */
function nmfIn_(p){
  try{
    var ch = 0, live = null, F = { account:1, _acc:1, name:1, _nm:1, accName:1, oldAccount:1 };
    var walk = function(o, d){
      if(!o || typeof o !== 'object' || d > 4) return;
      Object.keys(o).forEach(function(k){
        var v = o[k];
        if(typeof v !== 'string'){ walk(v, d + 1); return; }
        if(F[k]){ var nw = nmfStr_(v, tfS_(o.province)); if(nw !== v){ if(live === null) live = nmfLive_(); if(live){ o[k] = nw; ch++; } } }
        else if(/^(data|rows|cbc|customer|items|orders)$/.test(k) && /^\s*[\[{]/.test(v)){
          var j = null; try{ j = JSON.parse(v); }catch(e){}
          if(j){ var c0 = ch; walk(j, d + 1); if(ch > c0) o[k] = JSON.stringify(j); }
        }
      });
    };
    walk(p, 0); return ch;
  }catch(e){ return 0; }
}
function nmfApi_(p){
  if(!faKeyOk_(p)) return { ok:false, code:'AUTH', error:'Cần khoá file.' };
  var op = tfS_(p.op) || 'status';
  if(op === 'run') return nmfRun_();
  if(op === 'undo') return nmfUndo_();
  var L = nmfDiff_(), miss = NMF.L.filter(function(x){ return !L.some(function(y){ return y.t.k === 'customer' && y.code === x[0]; }); }).length;
  if(op === 'plan') nmfLog_(L, 'Kế hoạch');
  return { ok:true, n:L.length, by:nmfCount_(L), miss:miss, done:PropertiesService.getScriptProperties().getProperty('NMF_DONE') || '' };
}
