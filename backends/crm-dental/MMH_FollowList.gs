/* ════════════════════════════════════════════════════════════════════════════════════════
   MMH_FollowList.gs v1.2 (30/12/2026, người dùng yêu cầu) — BẢNG FOLLOW UP THẦU: 1 Google Sheet cho mọi gói thầu, hợp đồng cần follow.
   GIỐNG HỆT ở crm-surgical và crm-dental (sửa 1 nơi chép sang nơi kia).

   AI NẰM TRONG BẢNG: bệnh viện × nhóm sản phẩm có hợp đồng còn ≤ 6 tháng hoặc đã hết (kể cả hợp đồng MANI đang cung cấp), đang mời thầu, chờ kết quả, có kế hoạch mới.
     Danh sách do bộ dựng kho thị trường gửi (tools/market/build.mjs, 6 lượt / ngày) ⇒ fuFlwPut (khoá file CRM). Xếp: nhu cầu lớn trước, rồi thời gian còn lại.
   SALES CẬP NHẬT Ở 3 NƠI, CÙNG MỘT SỔ (Theo dõi thầu Surgical / Cơ hội thầu Dental — fuSave):
     Tender Map · CRM ⇒ fuFlwSave · gõ thẳng cột nền vàng trên Google Sheet ⇒ lượt đọc kế tiếp (fuFlwList / fuFlwPut) nhận ra ô đã đổi (so cột ẩn "Đã ghi") rồi ghi vào sổ.
     Google không cho biết ai gõ trên Sheet ⇒ người cập nhật = Sales phụ trách của dòng, nguồn "Google Sheet".
   ĐÃ CẬP NHẬT = có loại sản phẩm + số lượng một năm + tháng gói tới có hiệu lực (chưa qua), trong 6 tháng gần nhất; hoặc Không tham dự kèm lý do. Quá 6 tháng ⇒ phải cập nhật lại.
   MỨC ĐÁP ỨNG (gói đã có KHLCNT / HSMT): bộ dựng kho so thông số từng mặt hàng với toàn bộ mã MANI + đơn giá kế hoạch với giá trúng thầu trung bình của MANI
     (tools/kqtt/hang.mjs, cùng số với app Tender Result) ⇒ biểu tượng mặt cười / bình thường / buồn, mã đáp ứng, chênh lệch giá, NPP đã dự chưa.
   DOANH SỐ KỲ VỌNG = số lượng một năm × giá MMH bán (theo mã khi có trong bảng giá, không thì đơn giá của dòng do kho thị trường tính). Không trả bảng giá về app.

     GET  fuFlwList {tk}                    ⇒ { ok, url, at, cols, rows, me }          (mọi phiên email công ty, như fuList)
     POST fuFlwSave {tk, k, stage, join, why, code, qty, start, dur, note, src, rid}   ⇒ { ok, row, rec, cols }
     POST fuFlwPut  {key, rows, olds, sort} ⇒ ghi lại danh sách (bộ dựng kho)          key = 8 ký tự cuối ID Sheet CRM
     GET  fuFlwStat {key [, week=1]}        ⇒ số liệu cho email cuối tuần (chỉ đọc)
     GET  fuFlwDon  {key, op: dry | run}    ⇒ dọn dòng lịch sử, dòng sổ do hệ thống ghi lặp (v1.1)
   v1.1 (31/12/2026): kế hoạch bắt đầu bằng "-" hoặc "+" bị thêm dấu nháy khi ghi lên Sheet (cột dạng văn bản nên dấu nháy hiện thành chữ) ⇒ lượt sau tưởng Sales vừa sửa ⇒ ghi lặp mỗi lượt.
     Nay so chữ đã chuẩn hoá (flwVet_), một thay đổi chỉ ghi 1 lần (dấu g trong cột Đã ghi), ô mã / kế hoạch không đổi thì giữ nguyên bản đầy đủ trong sổ.
   v1.2 (31/12/2026): dòng Không tham dự chỉ hiện lý do ở cột Kế hoạch, lý do (flwLyDo_). Trước đó ô = lý do + ghi chú, ghi lại thì lý do mới = cả ô ⇒ chữ bị nối dài thêm mỗi lần.
     fuFlwDon nhận ra những lần ghi như vậy (so với đúng lần liền trước), bỏ khỏi sổ + lịch sử rồi trả chữ gốc về bảng.
   ════════════════════════════════════════════════════════════════════════════════════════ */
var FLW_ME_ = null;   /* danh tính khi hệ thống ghi thay (ô gõ trên Google Sheet) — chỉ đặt trong flwCommit_, không nhận từ bên ngoài */
var FLW = {
  VER: '1.2', TITLE: 'Follow up thầu MMH', PROP: 'FLW_BOOK', OLDS: 'FLW_OLDS', DAYS: 183, HEAD: 3,
  TAB: { surg: 'Nhãn khoa, ngoại khoa', dent: 'Nha khoa' }, LOG: 'Lịch sử cập nhật', SUM: 'Tổng hợp',
  /* cột: [khoá, tiêu đề, rộng, nhóm] — nhóm s = Sales điền */
  COL: [['n', 'STT', 46], ['up', 'Sales cập nhật', 128], ['pic', 'Sales', 82], ['gn', 'Nhóm sản phẩm', 132], ['name', 'Bệnh viện', 270], ['prov', 'Tỉnh', 104],
    ['tt', 'Tình trạng', 158], ['date', 'Ngày', 88], ['left', 'Còn lại (tháng)', 76], ['need', 'Nhu cầu/năm', 84], ['u', 'Đơn vị', 58], ['usd', 'Dung lượng/năm (USD)', 100],
    ['br', 'Hãng đang cung cấp', 170], ['no', 'Số gói thầu', 112], ['npp', 'NPP dự thầu', 118],
    ['f', 'Biểu tượng', 62], ['mv', 'Mức đáp ứng', 110], ['mc', 'Mã MANI đáp ứng', 180], ['gk', 'Giá kế hoạch (VND)', 96], ['gt', 'Giá trúng TB MANI (VND)', 104], ['gp', 'Chênh lệch giá (%)', 76], ['mw', 'Kết luận', 220],
    ['n6', 'Số lần gặp (6 tháng)', 78], ['ld', 'Lần gặp gần nhất', 90], ['lt', 'Nội dung gần nhất', 260],
    ['stage', 'Bước tiếp cận', 176, 's'], ['join', 'Tham dự gói tới', 116, 's'], ['code', 'Mã sản phẩm', 120, 's'], ['qty', 'Số lượng/năm', 86, 's'], ['start', 'Hiệu lực từ (tháng/năm)', 96, 's'], ['note', 'Kế hoạch, lý do', 260, 's'],
    ['exp', 'Kỳ vọng/năm (USD)', 100], ['by', 'Người cập nhật', 96], ['at', 'Cập nhật lúc', 112], ['val', 'Doanh số tính (USD)', 100], ['k', 'Khoá', 60], ['snap', 'Đã ghi', 60]],
  STATUS: { ok: 'Đã cập nhật', no: 'Không tham dự', old: 'Cần cập nhật lại', part: 'Thiếu SL, tháng hiệu lực', '': 'Chưa cập nhật' },
  TT: { mt: 'Đang mời thầu', cho: 'Đã đóng thầu, chờ kết quả', kh: 'Có kế hoạch mới', ma: 'MANI đang cung cấp', hk: 'Hãng khác đang cung cấp', ht: 'Hợp đồng đã hết hạn' },
  JOIN: { yes: 'Có', no: 'Không' },
  MUC: { '2': 'Dự được', '1': 'Cần xem lại', '-1': 'Khó dự' }, IMG: 'https://manimedicalhanoi.github.io/Tender-Result/kqtt/moi/mat/',
  KIND: { 'MK-DAO': ['dao'], 'MK-CHI': ['chi'], 'NG-MANIPLER': ['ghim'], 'MK-MOC-BE': ['hook'], 'MK-KEP': ['forcep'],
    'NK-MUI-KHOAN': ['diaburs', 'carbide'], 'NK-TRAM-TAY': ['handfile'], 'NK-TRAM-MAY': ['jizai', 'rotary'], 'NK-TRAM-BIT': ['obt'], 'NK-CHI': ['suture'], 'NK-COMPOSITE': ['composite'], 'NK-KEO-DAN': ['bond'], 'NK-TAY-TRANG': ['bleach'] },
  PT: { dao: 'Dao', chi: 'Chỉ khâu', ghim: 'Ghim da', hook: 'Hook', forcep: 'Micro Forceps' },
  OUT: ['k', 'id', 'g', 'name', 'prov', 'pic', 'tt', 'date', 'need', 'usd', 'mani', 'no', 'npp', 'f', 'mc', 'gk', 'gt', 'mw', 'n6', 'last', 'up', 'case', 'stage', 'join', 'why', 'code', 'qty', 'start', 'dur', 'note', 'exp', 'by', 'at', 'src', 'br']
};
function flwTeam_(){ return typeof fuCases_ === 'function' && typeof FU !== 'undefined' ? 'surg' : 'dent'; }
function flwSt_(){ return flwTeam_() === 'surg' ? FU.STAGES : OPP.STG_VI; }
function flwKey_(p){ var real = (typeof ssReal_ === 'function') ? ssReal_() : ss(); return !!tfS_(p.key) && tfS_(p.key) === String(real.getId()).slice(-8); }
function flwIx_(k){ for(var i = 0; i < FLW.COL.length; i++) if(FLW.COL[i][0] === k) return i; return -1; }
function flwNow_(){ return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm'); }
function flwLetter_(i){ var s = ''; i++; while(i > 0){ var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = (i - m - 1) / 26; } return s; }
function flwSb_(){ return typeof TM_SB !== 'undefined' && !!TM_SB; }

/* ───────── file ───────── */
/* 1 file chung 2 chuyên khoa: crm-surgical tạo, crm-dental nhận mã file do bộ dựng kho chuyển sang (p.book) */
function flwBook_(make, id){
  var P = PropertiesService.getScriptProperties(), b = tfS_(id) || tfS_(P.getProperty(FLW.PROP));
  if(b){ if(tfS_(id) && tfS_(P.getProperty(FLW.PROP)) !== tfS_(id)) P.setProperty(FLW.PROP, tfS_(id)); return SpreadsheetApp.openById(b); }
  if(!make) return null;
  var book = SpreadsheetApp.create(FLW.TITLE); book.setSpreadsheetLocale('en_GB'); book.setSpreadsheetTimeZone('Asia/Ho_Chi_Minh');
  P.setProperty(FLW.PROP, book.getId());
  try{ DriveApp.getFileById(book.getId()).setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.EDIT); }catch(e){ P.setProperty('FLW_SHARE_ERR', String(e && e.message || e).slice(0, 200)); }
  return book;
}
function flwSheet_(book, make){
  var nm = FLW.TAB[flwTeam_()], sh = book.getSheetByName(nm); if(sh || !make) return sh;
  sh = book.insertSheet(nm, flwTeam_() === 'surg' ? 0 : book.getNumSheets());
  var n = FLW.COL.length, H = FLW.HEAD, max = 1400; if(sh.getMaxColumns() < n) sh.insertColumnsAfter(sh.getMaxColumns(), n - sh.getMaxColumns()); else if(sh.getMaxColumns() > n) sh.deleteColumns(n + 1, sh.getMaxColumns() - n);
  if(sh.getMaxRows() < max) sh.insertRowsAfter(sh.getMaxRows(), max - sh.getMaxRows());
  var a = flwIx_('stage') + 1, z = flwIx_('note') + 1;
  sh.getRange(1, 1, max, n).setFontFamily('Arial').setFontSize(10).setVerticalAlignment('middle');
  sh.getRange(1, 1).setValue('Follow up thầu · ' + nm).setFontSize(14).setFontWeight('bold').setFontColor('#08224A');
  sh.getRange(2, a, 1, z - a + 1).merge().setValue('SALES ĐIỀN').setHorizontalAlignment('center').setFontWeight('bold').setBackground('#FFD966').setFontColor('#3D2E00');
  sh.getRange(H, 1, 1, n).setValues([FLW.COL.map(function(c){ return c[1]; })]).setFontWeight('bold').setWrap(true).setBackground('#DCE6F0').setFontColor('#08224A').setHorizontalAlignment('center');
  sh.getRange(H, a, 1, z - a + 1).setBackground('#FFE9A8');
  FLW.COL.forEach(function(c, i){ sh.setColumnWidth(i + 1, c[2]); });
  sh.setRowHeight(H, 38); sh.setFrozenRows(H); sh.setFrozenColumns(flwIx_('name') + 1);
  var body = function(k){ return sh.getRange(H + 1, flwIx_(k) + 1, max - H, 1); };
  sh.getRange(H + 1, a, max - H, z - a + 1).setBackground('#FFF8E1').setNumberFormat('@');
  ['need', 'usd', 'exp', 'val', 'n6', 'gk', 'gt'].forEach(function(k){ body(k).setNumberFormat('#,##0'); }); ['date', 'ld'].forEach(function(k){ body(k).setNumberFormat('dd/MM/yyyy').setHorizontalAlignment('center'); });
  body('gp').setNumberFormat('+0%;-0%;0%'); body('mc').setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP); body('mw').setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP); body('f').setHorizontalAlignment('center'); body('left').setNumberFormat('0.0'); body('at').setNumberFormat('dd/MM/yyyy HH:mm'); body('lt').setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP); body('note').setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP); body('n').setHorizontalAlignment('center');
  var S = flwSt_(), dv = function(L){ return SpreadsheetApp.newDataValidation().requireValueInList(L, true).setAllowInvalid(false).build(); };
  body('stage').setDataValidation(dv([1, 2, 3, 4, 6].map(function(i){ return S[i]; }).filter(String))); body('join').setDataValidation(dv([FLW.JOIN.yes, FLW.JOIN.no]));
  /* màu trạng thái: đã cập nhật xanh nhạt, cần cập nhật lại cam nhạt, chưa cập nhật xám */
  var rg = [sh.getRange(H + 1, flwIx_('up') + 1, max - H, 1), sh.getRange(H + 1, flwIx_('exp') + 1, max - H, 1)], U = flwLetter_(flwIx_('up')), R0 = H + 1;
  var rule = function(t, bg, fg){ return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$' + U + R0 + '="' + t + '"').setBackground(bg).setFontColor(fg).setRanges(rg).build(); };
  var L = flwLetter_(flwIx_('left'));
  var M = flwLetter_(flwIx_('mv')), rgM = [sh.getRange(H + 1, flwIx_('mv') + 1, max - H, 1)], ruleM = function(t, bg, fg){ return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$' + M + R0 + '="' + t + '"').setBackground(bg).setFontColor(fg).setRanges(rgM).build(); };
  sh.setConditionalFormatRules([ruleM(FLW.MUC['2'], '#D9F0E1', '#1E6B3A'), ruleM(FLW.MUC['1'], '#FCE9C8', '#8A4B08'), ruleM(FLW.MUC['-1'], '#F6D5D5', '#9B1C1C'), rule(FLW.STATUS.ok, '#D9F0E1', '#1E6B3A'), rule(FLW.STATUS.old, '#FCE4CC', '#8A4B08'), rule(FLW.STATUS.part, '#FCE4CC', '#8A4B08'), rule(FLW.STATUS.no, '#E8EAED', '#5F6368'), rule(FLW.STATUS[''], '#F6D5D5', '#9B1C1C'),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND(ISNUMBER($' + L + R0 + '),$' + L + R0 + '<=1)').setFontColor('#B42318').setBold(true).setRanges([sh.getRange(H + 1, flwIx_('left') + 1, max - H, 1)]).build()]);
  sh.hideColumns(flwIx_('val') + 1, 3);
  sh.getRange(H, 1, max - H + 1, n).createFilter();
  /* chỉ cột Sales sửa được; tài khoản hệ thống ghi mọi ô */
  try{ var pr = sh.protect().setDescription('Sales điền cột nền vàng'); pr.setUnprotectedRanges([sh.getRange(H + 1, a, max - H, z - a + 1)]); var me = Session.getEffectiveUser(); pr.addEditor(me); pr.removeEditors(pr.getEditors().filter(function(u){ return u.getEmail() !== me.getEmail(); })); if(pr.canDomainEdit()) pr.setDomainEdit(false); }catch(e){}
  var d0 = book.getSheetByName('Sheet1') || book.getSheetByName('Trang tính1') || book.getSheetByName('Trang tính 1'); if(d0 && book.getNumSheets() > 1 && d0.getLastRow() < 1) try{ book.deleteSheet(d0); }catch(e){}
  return sh;
}
function flwLogSh_(book){
  var sh = book.getSheetByName(FLW.LOG); if(sh) return sh;
  sh = book.insertSheet(FLW.LOG, book.getNumSheets());
  sh.getRange(1, 1, 1, 13).setValues([['Cập nhật lúc', 'Người cập nhật', 'Chuyên khoa', 'Bệnh viện', 'Tỉnh', 'Nhóm sản phẩm', 'Bước tiếp cận', 'Tham dự gói tới', 'Mã sản phẩm', 'Số lượng/năm', 'Hiệu lực từ', 'Kỳ vọng/năm (USD)', 'Kế hoạch, lý do']]).setFontWeight('bold').setBackground('#DCE6F0').setFontColor('#08224A');
  sh.setFrozenRows(1); sh.getRange('A2:A').setNumberFormat('dd/MM/yyyy HH:mm'); sh.getRange('L2:L').setNumberFormat('#,##0'); [122, 104, 120, 260, 104, 132, 176, 110, 120, 90, 90, 110, 320].forEach(function(w, i){ sh.setColumnWidth(i + 1, w); });
  try{ sh.protect().setWarningOnly(true); }catch(e){}
  return sh;
}

/* ───────── sổ Sales cập nhật (chung 2 backend) ───────── */
function flwCases_(){
  if(flwTeam_() === 'surg') return fuCases_().map(function(c){ var it = []; try{ it = JSON.parse(c.itemsJson || '[]') || []; }catch(e){} return { id:c.id, at:c.at, pic:c.pic, hosp:c.hosp, prov:c.prov, fid:c.fid, addr:c.addr, ll:c.ll, own:c.own, pkg:c.pkg, tbmt:c.tbmt, stage:c.stage, stageName:c.stageName, due:c.due, note:c.note, items:it, start:c.start, dur:c.dur, join:c.join, why:c.why, jk:c.jk, ptype:'', src:c.src || '' }; });
  var cur = {}, dead = {}; dmRows_().forEach(function(o){ if(o.del) dead[o.id] = 1; if(!cur[o.id] || o.rev >= cur[o.id].rev) cur[o.id] = o; });
  return Object.keys(cur).filter(function(id){ return !dead[id]; }).map(function(id){ var L = dmOut_(cur[id]), it = []; try{ it = JSON.parse(L[19] || '[]') || []; }catch(e){}
    return { id:id, at:L[0], pic:L[3], hosp:L[6], prov:L[7], fid:L[5], addr:L[8], ll:L[22], own:L[23], pkg:L[9], tbmt:L[10], ptype:L[11], stage:+L[15] || 0, stageName:L[16], due:L[17], note:L[18], items:it, src:L[21], start:L[24], dur:+L[25] || 0, join:L[26], why:L[27], jk:L[29] }; });
}
function flwOlds_(){ try{ return JSON.parse(PropertiesService.getScriptProperties().getProperty(FLW.OLDS) || '{}') || {}; }catch(e){ return {}; } }
/* tỉnh mới của 1 tên tỉnh (cũ hoặc mới) */
function flwProv_(){ var O = flwOlds_(), m = {}; Object.keys(O).forEach(function(n){ m[fuPk_(n)] = fuPk_(n); (O[n] || []).forEach(function(o){ m[fuPk_(o)] = fuPk_(n); }); }); return function(p){ var k = fuPk_(p); return m[k] || k; }; }
/* chỉ mục theo tên cơ sở: khớp nguyên tên trước, rồi tên chứa nhau cùng tỉnh */
function flwIndex_(L, names, prov){
  var by = {}, pv = flwProv_(), P = {};
  L.forEach(function(x){ var p = pv(prov(x)); names(x).forEach(function(nm){ var k = fuNk_(nm); if(!k) return; (by[k + '|' + p] = by[k + '|' + p] || []).push(x); (P[p] = P[p] || []).push([k, x]); }); });
  return function(name, pr){ var k = fuNk_(name), p = pv(pr), h = by[k + '|' + p]; if(h) return h;
    if(k.length < 14) return []; var out = []; (P[p] || []).forEach(function(z){ var a = z[0], s = a.length < k.length ? a : k, l = a.length < k.length ? k : a; if(s.length >= 14 && s.length / l.length >= 0.75 && l.indexOf(s) >= 0 && out.indexOf(z[1]) < 0) out.push(z[1]); }); return out; };
}
function flwKinds_(g){ return FLW.KIND[g] || []; }
function flwAge_(at){ var d = Date.parse(String(at || '').slice(0, 10) + 'T00:00:00+07:00'); return isNaN(d) ? 9999 : Math.floor((Date.now() - d) / 864e5); }
function flwYear_(q, dur){ return Math.round((+q || 0) * 12 / Math.max(12, +dur || 12)); }
/* đơn giá MMH bán (USD) của 1 dòng: theo mã khi mã có trong bảng giá (Surgical), không thì đơn giá của dòng */
function flwPu_(row, code){
  if(tfS_(code) && typeof faPriceOf_ === 'function'){ var z = null; try{ z = faPriceOf_(code, ''); }catch(e){} if(z && z.per > 0 && !z.est) return z.per / 26000; }
  return +row.pu || (row.need > 0 ? row.usd / row.need : 0);
}
/* tình trạng Sales cập nhật của 1 dòng */
function flwState_(row, find){
  var ks = flwKinds_(row.g), mon = flwNow_().slice(0, 7), best = null;
  find(row.name, row.prov).forEach(function(c){
    if([7, 8, 9, 16, 17, 18, 19].indexOf(c.stage) >= 0 || /^TEST/i.test(c.pic)) return;
    var has = c.items.some(function(i){ return ks.indexOf(i.kind) >= 0; }) || String(c.jk || '').split(',').some(function(k){ return ks.indexOf(k) >= 0; });
    if(has && (!best || c.at > best.at)) best = c;
  });
  if(!best) return { up:'' };
  var it = best.items.filter(function(i){ return ks.indexOf(i.kind) >= 0; }), q = it.reduce(function(a, i){ return a + (+i.qty || 0); }, 0), KN = typeof DM !== 'undefined' && DM.KN ? DM.KN : FLW.PT;
  var codes = it.map(function(i){ return tfS_(i.code); }).filter(function(c, i, a){ return c && c !== KN[it[i] && it[i].kind] && a.indexOf(c) === i; });
  var o = { up:'', 'case':best.id, stage:best.stage, join:best.stage === 10 ? 'no' : best.join ? 'yes' : '', why:best.why, code:codes.join(', '), qty:flwYear_(q, best.dur), start:/^\d{4}-\d{2}/.test(best.start) ? best.start.slice(0, 7) : '', dur:best.dur || 12, note:best.note, by:best.pic, at:String(best.at).slice(0, 16), src:best.src, kd:it[0] && it[0].kind };
  o.exp = o.join === 'no' ? 0 : Math.round(it.reduce(function(a, i){ return a + flwYear_(i.qty, best.dur) * flwPu_(row, i.code); }, 0));
  var old = flwAge_(best.at) > FLW.DAYS;
  o.up = o.join === 'no' ? (old ? 'old' : 'no') : !o.qty || !o.start ? (old ? 'old' : 'part') : old || o.start < mon ? 'old' : 'ok';
  return o;
}
/* lịch sử chăm sóc từ CRM (tab Báo cáo tuần): số lần gặp 6 tháng + lần gần nhất có nội dung */
function flwCare_(){
  var core = vmCore_(typeof VM !== 'undefined' && VM.FROM ? VM.FROM : '2025-09-01'), today = fuToday_(), from = fuAddDays_(today, -FLW.DAYS), n = {};
  core.rows.forEach(function(r){ if(r[0] < from || r[0] > today || /^(cancel|stop)/i.test(core.sts[r[4]] || '')) return; n[r[2]] = (n[r[2]] || 0) + 1; });
  var STD = (typeof VM_STD !== 'undefined') ? VM_STD : {}, A = core.acc.map(function(a, i){ return { a:a, i:i }; }).filter(function(x){ return x.a[11] || n[x.i]; });
  var find = flwIndex_(A, function(x){ var c = x.a[0], sd = c && STD[c], L = [x.a[1]]; if(sd) L.push(typeof sd === 'string' ? sd : sd[0]); if(c && typeof nmfAlt_ === 'function') try{ L = L.concat(nmfAlt_(c, x.a[1])); }catch(e){} return L.filter(function(v, i, z){ return v && z.indexOf(v) === i; }); }, function(x){ return x.a[3]; });
  return function(row){ var L = find(row.name, row.prov), k = 0, b = null; L.forEach(function(x){ k += n[x.i] || 0; (x.a[11] || []).forEach(function(v){ if(/^(cancel|stop)/i.test(v[3])) return; if(!b || v[0] > b[0] || (v[0] === b[0] && !b[4] && v[4])) b = v; }); });
    return { n6:k, last:b ? [b[0], b[1], b[2], b[4] || b[6] || '', b[5] || ''] : null }; };
}

/* ───────── đọc / ghi bảng ───────── */
function flwNum_(v){ if(typeof v === 'number') return isFinite(v) ? Math.round(v) : 0; var s = tfS_(v).replace(/[^\d]/g, ''); return s ? +s : 0; }
function flwMon_(v){ if(v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'yyyy-MM'); var s = tfS_(v), m = /^(20\d\d)[-\/.](\d{1,2})/.exec(s) || null; if(m) return m[1] + '-' + ('0' + m[2]).slice(-2); m = /(?:^|\D)(\d{1,2})[-\/.](20\d\d)$/.exec(s); return m && +m[1] >= 1 && +m[1] <= 12 ? m[2] + '-' + ('0' + m[1]).slice(-2) : ''; }
function flwIso_(v){ return v instanceof Date && !isNaN(v) ? Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') : tfS_(v).slice(0, 10); }
/* chữ ở cột Sales điền: bỏ dấu nháy đầu ô, một kiểu xuống dòng, cắt đúng độ dài ghi lên Sheet */
function flwChu_(v, n){ return tfS_(tfS_(v).replace(/\r\n?/g, '\n').replace(/^'+/, '').slice(0, n)); }
function flwO_(v, n){ var s = flwChu_(v, n); return s.charAt(0) === '=' ? "'" + s : s; }   /* cột dạng văn bản: chỉ "=" mới cần dấu nháy */
function flwVet_(a){ return JSON.stringify((a || []).map(function(x, i){ return i === 2 ? flwChu_(x, 200) : i === 5 ? flwChu_(x, 1000) : String(x == null ? '' : x); })); }
function flwSig_(a, b){ return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, a + '|' + b)).slice(0, 14); }
/* Sales đã sửa ô ở dòng này mà chưa ghi vào sổ? (đúng thay đổi này đã ghi rồi ⇒ thôi) */
function flwKhac_(x){ if(!x.was) return false; var a = flwVet_(x.was), b = flwVet_(x.cells); return a !== b && x.g !== flwSig_(a, b); }
/* chữ ở cột Kế hoạch, lý do. Không tham dự ⇒ chỉ lý do (như app, email): kế hoạch cũ vẫn nằm trong sổ, không nối vào ô, nếu không lần sửa sau sẽ chép chữ cũ thêm một lần nữa. Lý do dài hơn 200 chữ ⇒ bản đầy đủ là đoạn đầu ghi chú */
function flwLyDo_(st){ var w = flwChu_(st.why, 200), t = flwChu_(st.note, 3000), d = t.split(' | ')[0]; if(st.join !== 'no' || !w) return t; return w.length >= 190 && d.length > w.length && d.indexOf(w) === 0 ? d : w; }
/* phần Sales điền của 1 dòng, dạng chuẩn để so */
function flwCells_(r){ var g = function(k){ return r[flwIx_(k)]; }; return [tfS_(g('stage')), tfS_(g('join')), flwChu_(g('code'), 200), flwNum_(g('qty')) || '', flwMon_(g('start')), flwChu_(g('note'), 1000)]; }
function flwRead_(sh){
  var H = FLW.HEAD, n = sh.getLastRow() - H; if(n < 1) return [];
  return sh.getRange(H + 1, 1, n, FLW.COL.length).getValues().map(function(r, i){
    var x = {}; try{ x = JSON.parse(tfS_(r[flwIx_('snap')]) || '{}') || {}; }catch(e){}
    return { ri:H + 1 + i, r:r, k:tfS_(r[flwIx_('k')]), cells:flwCells_(r), was:x.c || null, d:x.d || null, g:x.g || '' };
  }).filter(function(o){ return o.k && o.d; });
}
/* dữ liệu gốc của dòng (bộ dựng kho gửi) ⇒ đối tượng */
function flwRowOf_(d){ return { id:d[0], g:d[1], gn:d[2], u:d[3], name:d[4], prov:d[5], pic:d[6], tt:d[7], date:d[8], need:+d[9] || 0, usd:+d[10] || 0, pu:+d[11] || 0, br:d[12] || [], mani:d[13] ? 1 : 0, no:d[14] || '', npp:d[15] || '', f:+d[16] || 0, mc:d[17] || '', gk:+d[18] || 0, gt:+d[19] || 0, mw:d[20] || '' }; }
function flwDump_(o){ return [o.id, o.g, o.gn, o.u, o.name, o.prov, o.pic, o.tt, o.date, o.need, o.usd, o.pu, o.br, o.mani, o.no, o.npp, o.f, o.mc, o.gk, o.gt, o.mw]; }
function flwK_(o){ return (o.id || fuNk_(o.name) + '~' + fuPk_(o.prov)) + '|' + o.g; }
function flwLeft_(d){ var t = Date.parse(d + 'T00:00:00+07:00'); return isNaN(t) ? '' : Math.round((t - Date.now()) / 864e5 / 30.4 * 10) / 10; }
function flwLine_(o, st, ca, n, g){
  var S = flwSt_(), sg = st.stage >= 1 && st.stage !== 10 ? tfS_(S[st.stage]) : '', okStage = [1, 2, 3, 4, 6].indexOf(st.stage) >= 0 ? sg : '', note = flwLyDo_(st);
  var v = { n:n || '', up:FLW.STATUS[st.up || ''], pic:o.pic, gn:o.gn, name:o.name, prov:o.prov, tt:FLW.TT[o.tt] || '', date:o.date || '', left:o.date ? flwLeft_(o.date) : '', need:o.need || '', u:o.u, usd:Math.round(o.usd) || '', br:(o.br || []).slice(0, 4).join(', '), no:o.no, npp:o.npp, f:o.f ? '=IMAGE("' + FLW.IMG + (o.f === 2 ? 'cuoi' : o.f === 1 ? 'thuong' : 'buon') + '.png")' : '', mv:FLW.MUC[o.f] || '', mc:o.mc, gk:o.gk || '', gt:o.gt || '', gp:o.gk && o.gt ? o.gk / o.gt - 1 : '', mw:o.mw,
    n6:ca.n6 || 0, ld:ca.last ? ca.last[0] : '', lt:ca.last ? fuTxt_([ca.last[1], ca.last[3]].filter(String).join(': '), 300) : '',
    stage:okStage, join:st.join ? FLW.JOIN[st.join] : '', code:flwO_(st.code, 200), qty:st.qty ? String(st.qty) : '', start:st.start ? st.start.slice(5) + '/' + st.start.slice(0, 4) : '', note:flwO_(note, 1000),
    exp:st.up === 'ok' || st.up === 'old' || st.up === 'no' ? st.exp || 0 : '', by:st.by || '', at:st.at || '', val:st.up === 'ok' || st.up === 'no' ? st.exp || 0 : Math.round(o.usd) || 0, k:flwK_(o), snap:'' };
  var r = FLW.COL.map(function(c){ return v[c[0]] == null ? '' : v[c[0]]; }), cells = [v.stage, v.join, flwChu_(st.code, 200), st.qty || '', st.start || '', flwChu_(note, 1000)], sn = { c:cells, d:flwDump_(o) }; if(g) sn.g = g;
  r[flwIx_('snap')] = JSON.stringify(sn); return r;
}
/* ghi 1 dòng (sau khi Sales lưu) */
function flwPutRow_(sh, x, st, ca, g){ var line = flwLine_(flwRowOf_(x.d), st, ca, x.r[0], g); sh.getRange(x.ri, 1, 1, line.length).setValues([line]); }

/* ───────── ghi vào sổ ───────── */
/* v = {stage (số), join yes|no|'', why, code, qty (một năm), start yyyy-MM, dur, note} ⇒ gộp vào gói đang theo dõi của bệnh viện (nhóm sản phẩm khác giữ nguyên) */
function flwApply_(row, v, p, src, rid){
  var cases = flwCases_(), find = flwIndex_(cases, function(c){ return [c.hosp]; }, function(c){ return c.prov; }), st = flwState_(row, find), ks = flwKinds_(row.g), cu = null;
  if(!ks.length) return { ok:false, error:'Nhóm sản phẩm này chưa có trong sổ theo dõi.' };
  if(st['case']) cu = cases.filter(function(c){ return c.id === st['case']; })[0];
  /* bệnh viện đang có gói theo dõi nhóm sản phẩm khác ⇒ ghi chung gói đó (như Tender Map, trang Trọng điểm) */
  if(!cu) find(row.name, row.prov).forEach(function(c){ if([1, 2, 3, 4, 5, 6].indexOf(c.stage) >= 0 && (!cu || c.at > cu.at)) cu = c; });
  var kd = ks.indexOf(tfS_(v.kind)) >= 0 ? tfS_(v.kind) : st.kd || ks[0], base = { tk:p && p.tk, 'case':cu ? cu.id : '', hosp:cu ? cu.hosp : row.name, prov:cu ? cu.prov : row.prov, fid:cu ? cu.fid : '', addr:cu ? cu.addr : '', ll:cu ? cu.ll : '', own:cu ? cu.own : '', src:src, rid:rid };
  var save = function(q){ return flwTeam_() === 'surg' ? (function(){ var r = fuSave_(q); if(r && r.ok && !r.dup && r.rec && typeof faCaseUpsert_ === 'function') try{ faCaseUpsert_(r.rec[1]); }catch(e){ r.faErr = String(e && e.message || e); } return r; })() : dmSave_(q); };
  var add = function(a, b){ for(var k in b) a[k] = b[k]; return a; }, note = tfS_(v.note), no = /^(IB|PL|DC)\d{8,}/i.exec(tfS_(row.no));
  if(v.join === 'no') return save(add(base, { join:'no', why:tfS_(v.why) || note, note:tfS_(v.why) ? note : '', jk:ks.join(','), jno:no ? no[0] : '' }));
  var qy = flwNum_(v.qty), dur = Math.max(0, Math.min(60, parseInt(v.dur, 10) || (cu && cu.dur) || 12)), code = v.giuMa ? tfS_(st.code) : tfS_(v.code), mine = cu ? cu.items.filter(function(i){ return ks.indexOf(i.kind) >= 0; }) : [], rest = cu ? cu.items.filter(function(i){ return ks.indexOf(i.kind) < 0; }) : [];
  var tot = Math.round(qy * Math.max(12, dur) / 12), items = mine;
  if(code !== tfS_(st.code) || qy !== (st.qty || 0) || (cu && dur !== cu.dur)){
    if(mine.length > 1 && code === tfS_(st.code) && st.qty > 0) items = mine.map(function(i){ var o = {}; for(var k in i) o[k] = i[k]; o.qty = Math.round((+i.qty || 0) * qy / st.qty); return o; });   /* nhiều mã, chỉ đổi tổng số ⇒ chia theo tỉ lệ cũ */
    else items = tot || code ? [{ code:(code || (typeof DM !== 'undefined' && DM.KN ? DM.KN[kd] : FLW.PT[kd])).slice(0, 40), qty:tot, kind:kd, name:'' }] : [];
  }
  var sg = parseInt(v.stage, 10) || (cu && cu.stage >= 1 && cu.stage <= 6 ? cu.stage : row.mani && !cu ? 6 : 1); if(cu && cu.stage === 10 && !(parseInt(v.stage, 10) > 0)) sg = 1;
  if(sg === 6 && cu && cu.stage >= 1 && cu.stage <= 5) sg = cu.stage;                                             /* bước Duy trì chỉ mở khi gói không còn ở bước thầu 1–5 */
  if(cu && cu.stage === 5 && sg < 5) sg = 5;                                                                     /* hệ thống đã ghi Đang dự thầu ⇒ giữ */
  var pt = [cu ? cu.ptype : '', FLW.PT[kd] || ''].filter(function(x, i, a){ return x && a.indexOf(x) === i; }).join(', ');
  return save(add(base, { items:rest.concat(items), stage:sg, start:flwMon_(v.start) || (cu && cu.start) || '', dur:dur, note:note || (cu && cu.note) || '', due:(cu && cu.due) || '', ptype:pt, pkg:(cu && cu.pkg) || ('Gói ' + (row.gn || '').toLowerCase()), tbmt:(cu && cu.tbmt) || (no && /^IB/i.test(no[0]) ? no[0] : ''), force:cu ? '' : '1' }));
}
function flwLog_(book, row, st){ try{ var sh = flwLogSh_(book); sh.getRange(sh.getLastRow() + 1, 1, 1, 13).setValues([[st.at || flwNow_(), st.by || '', FLW.TAB[flwTeam_()], row.name, row.prov, row.gn, tfS_(flwSt_()[st.stage]), st.join ? FLW.JOIN[st.join] : '', fuTxt_(st.code || '', 200), st.qty || '', st.start ? st.start.slice(5) + '/' + st.start.slice(0, 4) : '', st.exp || 0, fuTxt_(st.join === 'no' ? flwLyDo_(st) : [st.why, st.note].filter(String).join('. '), 1000)]]); }catch(e){} }
/* ô Sales gõ thẳng trên Google Sheet ⇒ ghi vào sổ. Trả số dòng đã ghi; dòng lỗi ghi lý do vào ghi chú của ô "Sales cập nhật" */
function flwCommit_(book, sh, L){
  var S = flwSt_(), n = 0, ed = L.filter(flwKhac_).slice(0, 25); if(!ed.length) return 0;
  var U = LockService.getUserLock(); if(!U.tryLock(4000)) return 0;
  try{
    ed.forEach(function(x){
      var row = flwRowOf_(x.d), c = x.cells, w = JSON.parse(flwVet_(x.was)), stg = S.indexOf(c[0]), cell = sh.getRange(x.ri, flwIx_('up') + 1);
      var v = { stage:stg > 0 ? stg : 0, join:c[1] === FLW.JOIN.no ? 'no' : '', why:c[1] === FLW.JOIN.no ? c[5] : '', code:c[2], giuMa:c[2] === w[2], qty:c[3], start:c[4], note:c[1] === FLW.JOIN.no ? (c[5].length > 200 && c[5] !== w[5] ? c[5] : '') : c[5] === w[5] ? '' : c[5] };   /* ô không đổi ⇒ giữ bản đầy đủ trong sổ (ô trên Sheet có thể đã cắt bớt) */
      if(v.join === 'no' && !v.why){ cell.setNote('Cần ghi lý do không tham dự ở cột Kế hoạch, lý do.'); return; }
      var raw = tfS_(x.r[flwIx_('start')]); if(raw && !v.start){ cell.setNote('Cột Hiệu lực từ cần ghi dạng tháng/năm, ví dụ 03/2027.'); return; }
      var r = null; FLW_ME_ = { pic:row.pic || 'Google Sheet', local:'', level:'', admin:false, tk:true, mail:'' };
      try{ r = flwApply_(row, v, {}, 'Google Sheet', 'gs|' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, x.k + JSON.stringify(w) + JSON.stringify(c) + String(x.r[flwIx_('at')]))).slice(0, 20) + '|' + fuToday_()); }catch(e){ r = { ok:false, error:String(e && e.message || e) }; } finally { FLW_ME_ = null; }
      if(r && r.ok){ n++; x.moi = 1; x.lap = r.dup ? 1 : 0; cell.clearNote(); } else cell.setNote('Chưa ghi được: ' + ((r && r.error) || 'lỗi').slice(0, 300));
    });
  } finally { U.releaseLock(); }
  if(n){ SpreadsheetApp.flush(); var find = flwIndex_(flwCases_(), function(c){ return [c.hosp]; }, function(c){ return c.prov; }), care = flwCare_(); ed.forEach(function(x){ if(!x.moi) return; var row = flwRowOf_(x.d), st = flwState_(row, find); flwPutRow_(sh, x, st, care(row), flwSig_(flwVet_(x.was), flwVet_(x.cells))); if(!x.lap) flwLog_(book, row, st); }); }
  return n;
}
/* sau MỌI lần lưu ở sổ (Tender Map cũ, trang Trọng điểm, email Cập nhật tham dự…) ⇒ cập nhật đúng dòng của bệnh viện đó trên Google Sheet */
function flwTouch_(rec){
  if(!rec || flwSb_()) return 0; var book = flwBook_(); if(!book) return 0; var sh = flwSheet_(book); if(!sh) return 0;
  var find = flwIndex_(flwRead_(sh), function(x){ return [x.d[4]]; }, function(x){ return x.d[5]; }), L = find(rec[6], rec[7]); if(!L.length) return 0;
  var cf = flwIndex_(flwCases_(), function(c){ return [c.hosp]; }, function(c){ return c.prov; }), care = flwCare_(), n = 0;
  L.forEach(function(x){ var row = flwRowOf_(x.d), st = flwState_(row, cf); if(st['case'] !== rec[1]) return; flwPutRow_(sh, x, st, care(row)); flwLog_(book, row, st); n++; });
  return n;
}

/* ───────── lệnh ───────── */
function flwOut_(row, st, ca, k){ var v = { k:k, id:row.id, g:row.g, name:row.name, prov:row.prov, pic:row.pic, tt:row.tt, date:row.date, need:row.need, usd:Math.round(row.usd), mani:row.mani, no:row.no, npp:row.npp, f:row.f, mc:row.mc, gk:row.gk, gt:row.gt, mw:row.mw, n6:ca.n6, last:ca.last, up:st.up || '', 'case':st['case'] || '', stage:st.stage || 0, join:st.join || '', why:st.why || '', code:st.code || '', qty:st.qty || 0, start:st.start || '', dur:st.dur || 12, note:st.note || '', exp:st.exp || 0, by:st.by || '', at:st.at || '', src:st.src || '', br:(row.br || []).slice(0, 4) };
  return FLW.OUT.map(function(c){ return v[c]; }); }
function flwList_(p){
  var me = fuMe_(p); if(me.err) return { ok:false, code:'AUTH', error:me.err };
  var book = flwBook_(), sh = book && flwSheet_(book); if(!sh) return { ok:true, v:FLW.VER, url:'', cols:FLW.OUT, rows:[], me:{ pic:me.pic } };
  var L = flwRead_(sh), n = 0; try{ n = flwCommit_(book, sh, L); }catch(e){} if(n) L = flwRead_(sh);
  var find = flwIndex_(flwCases_(), function(c){ return [c.hosp]; }, function(c){ return c.prov; }), care = flwCare_();
  return { ok:true, v:FLW.VER, url:book.getUrl() + '#gid=' + sh.getSheetId(), at:tfS_(PropertiesService.getScriptProperties().getProperty('FLW_AT')), stages:[1, 2, 3, 4, 6].map(function(i){ return [i, flwSt_()[i]]; }), cols:FLW.OUT, me:{ pic:me.pic, level:me.level || '', admin:!!me.admin }, days:FLW.DAYS,
    rows:L.map(function(x){ var row = flwRowOf_(x.d); return flwOut_(row, flwState_(row, find), care(row), x.k); }) };
}
function flwSave_(p){
  var me = fuMe_(p); if(me.err) return { ok:false, code:'AUTH', error:me.err };
  var book = flwBook_(), sh = book && flwSheet_(book), x = null, row = null, pv = flwProv_(); if(sh) x = flwRead_(sh).filter(function(o){ return tfS_(p.k) ? o.k === tfS_(p.k) : o.d[1] === tfS_(p.g) && fuNk_(o.d[4]) === fuNk_(p.name) && pv(o.d[5]) === pv(p.prov); })[0] || null;   /* app chưa tải xong bảng ⇒ tìm theo tên, tỉnh, nhóm hàng */
  if(x) row = flwRowOf_(x.d); else row = { id:'', g:tfS_(p.g), gn:tfS_(p.gn).slice(0, 60), u:'', name:tfS_(p.name).slice(0, 200), prov:tfS_(p.prov).slice(0, 60), pic:tfS_(p.pic).slice(0, 40), tt:'', date:'', need:flwNum_(p.need), usd:+p.usd || 0, pu:0, br:[], mani:tfS_(p.mani) === '1' ? 1 : 0, no:tfS_(p.no).slice(0, 40), npp:'' };   /* bệnh viện ngoài bảng (hợp đồng còn dài) vẫn cập nhật được */
  if(!row.name || !flwKinds_(row.g).length) return { ok:false, error:'Chưa rõ bệnh viện hoặc nhóm sản phẩm.' };
  var v = { stage:p.stage, join:tfS_(p.join), why:p.why, code:p.code, qty:p.qty, start:p.start, dur:p.dur, note:p.note, kind:p.kind };
  if(v.join !== 'no'){ if(!(flwNum_(v.qty) > 0)) return { ok:false, code:'QTY', error:'Nhập số lượng một năm.' }; if(!flwMon_(v.start)) return { ok:false, code:'START', error:'Chọn tháng gói thầu tới có hiệu lực.' }; }
  var r = flwApply_(row, v, p, tfS_(p.src).slice(0, 40) || 'Tender Map', tfS_(p.rid).slice(0, 80)); if(!r || !r.ok) return r || { ok:false, error:'Chưa ghi được.' };
  var st = flwState_(row, flwIndex_(flwCases_(), function(c){ return [c.hosp]; }, function(c){ return c.prov; })), ca = { n6:0, last:null }; try{ ca = flwCare_()(row); }catch(e){}
  if(x){ try{ flwPutRow_(sh, x, st, ca); }catch(e){ r.shErr = String(e && e.message || e); } } if(book && !r.dup) flwLog_(book, row, st);
  return { ok:true, rec:r.rec, reccols:r.cols, cols:FLW.OUT, row:flwOut_(row, st, ca, x ? x.k : flwK_(row)), dup:r.dup ? 1 : 0 };
}
/* bộ dựng kho gửi danh sách. sort=1 (lượt đêm, lượt đầu) ⇒ xếp lại cả bảng; lượt ban ngày cập nhật tại chỗ, dòng mới nối cuối ⇒ dòng Sales đang gõ không bị dời */
function flwPut_(p){
  if(!flwKey_(p)) return { ok:false, code:'KEY', error:'Sai khoá.' };
  var R = typeof p.rows === 'string' ? JSON.parse(p.rows) : p.rows || [], P = PropertiesService.getScriptProperties(); if(!Array.isArray(R) || (!R.length && tfS_(p.empty) !== '1')) return { ok:false, error:'Danh sách trống, giữ bảng cũ.' };
  if(p.olds) P.setProperty(FLW.OLDS, typeof p.olds === 'string' ? p.olds : JSON.stringify(p.olds));
  var book = flwBook_(flwTeam_() === 'surg', p.book); if(!book) return { ok:false, code:'BOOK', error:'Chưa có file.' };
  var sh = flwSheet_(book, true), L0 = flwRead_(sh), n = flwCommit_(book, sh, L0), U = LockService.getUserLock(); if(!U.tryLock(20000)) return { ok:false, code:'BUSY', error:'Máy chủ đang bận.' };
  try{
    var L = n ? flwRead_(sh) : L0, find = flwIndex_(flwCases_(), function(c){ return [c.hosp]; }, function(c){ return c.prov; }), care = flwCare_(), sort = tfS_(p.sort) === '1' || !L.length, H = FLW.HEAD, W = FLW.COL.length, T = {}, out = [], st0 = { ok:0, no:0, old:0, part:0, none:0 };
    var rows = R.map(flwRowOf_), by = {}; rows.forEach(function(o){ by[flwK_(o)] = o; });
    var gCu = {}; L.forEach(function(x){ if(x.g) gCu[x.k] = x; });
    var mk = function(o, i){ var st = flwState_(o, find), ca = care(o), z = gCu[flwK_(o)]; st0[st.up || 'none']++; var line = flwLine_(o, st, ca, i + 1); if(z && flwVet_(JSON.parse(line[flwIx_('snap')]).c) === flwVet_(z.was)) line = flwLine_(o, st, ca, i + 1, z.g); return line; };
    var seq = rows; if(!sort){ var used = {}; seq = L.map(function(x){ used[x.k] = 1; return by[x.k] || null; }).concat(rows.filter(function(o){ return !used[flwK_(o)]; })); }
    /* ban ngày: ô Sales vừa sửa mà chưa ghi được (thiếu lý do, sai tháng) ⇒ giữ nguyên chữ đang gõ */
    var keep = {}; L.forEach(function(x){ if(flwKhac_(x)) keep[x.k] = x; });
    seq.forEach(function(o, i){ if(!o){ out.push(FLW.COL.map(function(){ return ''; })); return; } var line = mk(o, i), z = keep[flwK_(o)]; if(z) for(var c = flwIx_('stage'); c <= flwIx_('note'); c++) line[c] = z.r[c]; out.push(line); });
    if(!sort) for(var i = out.length - 1; i >= 0 && !out[i][flwIx_('k')]; i--) out.pop();
    if(sh.getMaxRows() < H + out.length) sh.insertRowsAfter(sh.getMaxRows(), H + out.length - sh.getMaxRows());
    if(out.length) sh.getRange(H + 1, 1, out.length, W).setValues(out);
    var last = H + (L.length ? L[L.length - 1].ri - H : 0); if(last > H + out.length) sh.getRange(H + out.length + 1, 1, last - H - out.length, W).clearContent();
    sh.getRange(1, 5).setValue('Cập nhật ' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm') + ', ' + rows.length + ' dòng').setFontColor('#5F6B7A').setFontWeight('normal').setFontSize(10);
    P.setProperty('FLW_AT', flwNow_()); try{ flwSum_(book); }catch(e){ T.sumErr = String(e && e.message || e).slice(0, 160); }
    return { ok:true, v:FLW.VER, book:book.getId(), url:book.getUrl(), n:rows.length, commit:n, state:st0, share:tfS_(P.getProperty('FLW_SHARE_ERR')), sumErr:T.sumErr };
  } finally { U.releaseLock(); }
}
/* tab Tổng hợp: theo Sales, công thức đọc thẳng 2 tab */
function flwSum_(book){
  var sh = book.getSheetByName(FLW.SUM), moi = !sh; if(!sh) sh = book.insertSheet(FLW.SUM, 0);
  var team = flwTeam_(), top = team === 'surg' ? 3 : 18, src = book.getSheetByName(FLW.TAB[team]); if(!src) return;
  var c = function(k){ var x = flwLetter_(flwIx_(k)); return "'" + FLW.TAB[team] + "'!$" + x + '$' + (FLW.HEAD + 1) + ':$' + x; }, pics = [], S = FLW.STATUS;
  flwRead_(src).forEach(function(x){ var p = tfS_(x.d[6]) || 'Chưa phân công'; if(pics.indexOf(p) < 0) pics.push(p); }); pics.sort(); pics = pics.slice(0, 10);
  if(moi){ sh.getRange('A1').setValue('Follow up thầu · Tổng hợp').setFontSize(14).setFontWeight('bold').setFontColor('#08224A'); sh.setColumnWidth(1, 190); for(var i = 2; i <= 9; i++) sh.setColumnWidth(i, 118); try{ sh.protect().setWarningOnly(true); }catch(e){} }
  sh.getRange(top, 1, 14, 9).clearContent().clearFormat();
  sh.getRange(top, 1, 1, 9).setValues([[FLW.TAB[team], 'Cần follow', 'Đã cập nhật', 'Cần cập nhật lại', 'Chưa cập nhật', '% đã cập nhật', 'Sales kỳ vọng (USD)', 'Hệ thống ước tính (USD)', 'Tổng/năm (USD)']]).setFontWeight('bold').setBackground('#DCE6F0').setFontColor('#08224A').setWrap(true);
  var F = pics.map(function(p, i){ var r = top + 1 + i, w = c('pic') + ',$A' + r; return [p, '=COUNTIFS(' + w + ')', '=COUNTIFS(' + w + ',' + c('up') + ',"' + S.ok + '")+COUNTIFS(' + w + ',' + c('up') + ',"' + S.no + '")', '=COUNTIFS(' + w + ',' + c('up') + ',"' + S.old + '")+COUNTIFS(' + w + ',' + c('up') + ',"' + S.part + '")', '=COUNTIFS(' + w + ',' + c('up') + ',"' + S[''] + '")', '=IFERROR(C' + r + '/B' + r + ',0)', '=SUMIFS(' + c('val') + ',' + w + ',' + c('up') + ',"' + S.ok + '")', '=SUMIFS(' + c('val') + ',' + w + ')-G' + r, '=G' + r + '+H' + r]; });
  var e = top + F.length, t = e + 1; F.push(['Tổng'].concat(['B', 'C', 'D', 'E'].map(function(x){ return '=SUM(' + x + (top + 1) + ':' + x + e + ')'; }), ['=IFERROR(C' + t + '/B' + t + ',0)'], ['G', 'H', 'I'].map(function(x){ return '=SUM(' + x + (top + 1) + ':' + x + e + ')'; })));
  sh.getRange(top + 1, 1, F.length, 9).setValues(F).setNumberFormat('#,##0'); sh.getRange(top + 1, 6, F.length, 1).setNumberFormat('0%'); sh.getRange(top + 1, 7, F.length, 1).setBackground('#D9F0E1'); sh.getRange(t, 1, 1, 9).setFontWeight('bold').setBorder(true, null, null, null, null, null, '#08224A', SpreadsheetApp.BorderStyle.SOLID);
}
/* số liệu cho email cuối tuần: mọi dòng + ai cập nhật trong 7 ngày qua (chỉ đọc) */
function flwStat_(p){
  if(!flwKey_(p)) return { ok:false, code:'KEY', error:'Sai khoá.' };
  var book = flwBook_(), sh = book && flwSheet_(book); if(!sh) return { ok:true, url:'', cols:FLW.OUT, rows:[] };
  var L = flwRead_(sh); if(tfS_(p.commit) === '1') try{ if(flwCommit_(book, sh, L)) L = flwRead_(sh); }catch(e){}
  var find = flwIndex_(flwCases_(), function(c){ return [c.hosp]; }, function(c){ return c.prov; }), care = flwCare_(), S = flwSt_();
  if(tfS_(p.brief) === '1'){ var n = {}, m = { n:0, gap:0, coKhachCrm:0 }, lech = []; L.forEach(function(x){ if(!x.was) return; var a = JSON.parse(flwVet_(x.was)), b = JSON.parse(flwVet_(x.cells)), k = a.map(function(z, i){ return z === b[i] ? '' : ['stage', 'join', 'code', 'qty', 'start', 'note'][i]; }).filter(String); if(k.length) lech.push(k.join('+') + (flwKhac_(x) ? '' : ' (đã ghi)')); }); L.forEach(function(x){ var row = flwRowOf_(x.d), u = flwState_(row, find).up || 'none', ca = care(row); n[u] = (n[u] || 0) + 1; m.n++; if(ca.n6) m.gap++; if(ca.last) m.coKhachCrm++; }); return { ok:true, v:FLW.VER, team:flwTeam_(), at:tfS_(PropertiesService.getScriptProperties().getProperty('FLW_AT')), state:n, care:m, lech:lech }; }   /* chỉ số đếm (nhật ký công khai) */
  return { ok:true, v:FLW.VER, team:flwTeam_(), url:book.getUrl() + '#gid=' + sh.getSheetId(), stages:S, status:FLW.STATUS, tt:FLW.TT, cols:FLW.OUT, rows:L.map(function(x){ var row = flwRowOf_(x.d); return flwOut_(row, flwState_(row, find), care(row), x.k); }) };
}
/* 31/12/2026: dọn dòng do lỗi v1.0 ghi lặp. ① Lịch sử cập nhật: dòng giống hệt dòng đã có ⇒ bỏ. ② Sổ Cơ hội thầu (Dental): lần cập nhật nguồn Google Sheet mà nội dung y như lần trước ⇒ bỏ
   (nếu không, email cuối tuần kể đây là Sales mới cập nhật). Dòng bỏ chép sang tab ẩn _FLW_DON trước khi xoá. op=dry chỉ đếm. */
function flwDon_(p){
  if(!flwKey_(p)) return { ok:false, code:'KEY', error:'Sai khoá.' };
  var run = tfS_(p.op) === 'run', book = flwBook_(), lg = book && book.getSheetByName(FLW.LOG), out = { ok:true, v:FLW.VER, op:run ? 'run' : 'dry', team:flwTeam_(), lichSu:0, so:0, xem:[] }, luu = [];
  var txt = function(v){ return v instanceof Date ? String(v.getTime()) : tfS_(v); };
  var U = LockService.getUserLock(); if(!U.tryLock(20000)) return { ok:false, code:'BUSY', error:'Máy chủ đang bận.' };
  try{
    var bo2 = [], sd = null, luc = {}, goi = {}, phut = function(v){ return v instanceof Date && !isNaN(v) ? Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm') : tfS_(v).slice(0, 16); };   /* luc = giờ + người của lần ghi lặp ⇒ bỏ cả dòng lịch sử đi kèm · goi = gói có lần ghi lặp */
    if(flwTeam_() === 'dent'){
      sd = dmSheet_(); var m = sd.getLastRow() - 1, V = m > 0 ? sd.getRange(2, 1, m, DM.XCOL).getValues() : [], truoc = {};
      /* v1.0 tự ghi lại ô không ai sửa: chữ mới = chữ đang hiện ở ô (lý do + ghi chú của lần liền trước) chép thêm một lần. So với đúng lần liền trước; có ý nào chưa từng có ⇒ người dùng sửa thật, giữ */
      var sach = function(t){ return tfS_(t).replace(/(^|\. |\| |\n)'+/g, '$1').replace(/\s+/g, ' ').trim(); }, o0 = function(x){ return sach([x.why, x.note].filter(function(z, i, q){ return z && q.indexOf(z) === i; }).join('. ')).slice(0, 1000); };
      var tuGhi = function(o, t){
        if(['stage', 'lines', 'start', 'dur'].some(function(k){ return o[k] !== t[k]; })) return false; if(o.stage !== '10') return o.join === t.join && o.note === t.note && o.why === t.why;
        var a = o0(t), h = Math.min(a.length, o.why.length, 180), het = a + ' | ' + t.note + ' | ' + t.why; if(o.why.slice(0, h) !== a.slice(0, h) || (a.length < 190 ? Math.abs(a.length - o.why.length) > 3 : o.why.length < 180)) return false;
        return o.note.split(/ \| |\. /).every(function(z){ return het.indexOf(z.trim()) >= 0; });
      };
      V.forEach(function(r, i){
        var id = tfS_(r[1]); if(!id) return; var x = {}; try{ x = JSON.parse(tfS_(r[18]) || '{}') || {}; }catch(e){}
        var o = { stage:String(r[9]), lines:tfS_(r[15]), start:tfS_(x.start), dur:String(x.dur || ''), join:tfS_(x.join), note:sach(r[14]), why:sach(x.why) }, t = truoc[id]; truoc[id] = o;
        if(!/^gs\|/.test(tfS_(r[16])) || !t) return;
        if(tuGhi(o, t)){ out.xem.push('lặp · bước ' + o.stage); bo2.push(i + 2); var lk = phut(r[0]) + '|' + tfS_(r[3]); (luc[lk] = luc[lk] || []).push(fuNk_(r[6])); luu.push(['so', i + 2, JSON.stringify(r.map(txt))]); goi[id] = goi[id] || { lan:0, goc:o0(t).length }; goi[id].lan++; goi[id].cuoi = o0(o).length; }
        else out.xem.push('khác: ' + ['stage', 'lines', 'start', 'dur', 'join', 'note', 'why'].filter(function(k){ return o[k] !== t[k]; }).join('+') + ' · bước ' + o.stage);
      });
      out.so = bo2.length; out.goi = Object.keys(goi).map(function(k){ return [goi[k].lan, goi[k].goc, goi[k].cuoi]; });   /* số lần lặp · độ dài chữ gốc · độ dài chữ hiện nay (chỉ số đếm: nhật ký công khai) */
    }
    var bo = [], seen = {}, n = lg ? lg.getLastRow() - 1 : 0;
    if(n > 0) lg.getRange(2, 1, n, 13).getValues().forEach(function(r, i){ if(tfS_(r[2]) !== FLW.TAB[flwTeam_()]) return; var k = r.map(txt).join('¦'), h = luc[phut(r[0]) + '|' + tfS_(r[1])], ten = fuNk_(r[3]); if(seen[k] || (h && h.some(function(z){ return z.indexOf(ten) >= 0 || ten.indexOf(z) >= 0; }))){ bo.push(i + 2); luu.push([FLW.LOG, i + 2, JSON.stringify(r.map(txt))]); } else seen[k] = 1; });
    out.lichSu = bo.length;
    if(run && luu.length){
      var b = book.getSheetByName('_FLW_DON') || book.insertSheet('_FLW_DON', book.getNumSheets()); b.getRange(b.getLastRow() + 1, 1, luu.length, 4).setValues(luu.map(function(z){ return [flwNow_(), z[0], z[1], z[2]]; })); try{ b.hideSheet(); }catch(e){}
      SpreadsheetApp.flush();
      var xoa = function(s, L){ if(!L.length) return; if(typeof delRowsSafe_ === 'function') delRowsSafe_(s, L); else L.slice().sort(function(a, c){ return c - a; }).forEach(function(q){ s.deleteRow(q); }); };
      xoa(lg, bo); if(sd) xoa(sd, bo2);
      SpreadsheetApp.flush(); out.traLai = 0;
      /* trả chữ gốc về bảng ngay, không chờ lượt dựng kho; ô người dùng đang sửa dở thì để nguyên */
      var tab = book.getSheetByName(FLW.TAB[flwTeam_()]); if(tab && Object.keys(goi).length){ var tim = flwIndex_(flwCases_(), function(c){ return [c.hosp]; }, function(c){ return c.prov; }), care = flwCare_(); flwRead_(tab).forEach(function(x){ if(flwKhac_(x)) return; var row = flwRowOf_(x.d), st = flwState_(row, tim); if(goi[st['case']]){ flwPutRow_(tab, x, st, care(row)); out.traLai++; } }); SpreadsheetApp.flush(); }
      out.conLai = { lichSu:lg ? lg.getLastRow() - 1 : 0, so:sd ? sd.getLastRow() - 1 : 0 };
    }
    return out;
  } finally { U.releaseLock(); }
}
function flwRoute_(a, p){
  if(a === 'fuFlwDon') return flwDon_(p);
  if(a === 'fuFlwList') return flwList_(p);
  if(a === 'fuFlwSave') return flwSave_(p);
  if(a === 'fuFlwPut') return flwPut_(p);
  if(a === 'fuFlwStat') return flwStat_(p);
  return null;
}
