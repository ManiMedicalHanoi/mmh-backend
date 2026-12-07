/**
 * SỬA LINK BÀI ĐĂNG BỊ LỆCH DÒNG — file "3. Vietnam - Digital Marketing & Design FY68" · v1.0 · 07/12/2026
 * Sự cố (người dùng báo 07/12/2026): bộ lọc của tab EVENT REPORT chỉ phủ cột B → M ⇒ sắp xếp theo bộ lọc chỉ đổi chỗ B → M, còn Note · Link report ·
 * Ngày điền link đứng yên ⇒ link / ngày đăng gắn nhầm sang bài khác (bài tháng 12 chưa lên đã có link, On-air thực tế + Status tính theo link sai).
 * Cách sửa: lấy 1 PHIÊN BẢN CŨ của file (lịch sử phiên bản Drive) ⇒ mỗi bài (khớp theo nội dung các cột trước On-air thực tế) lấy lại đúng
 * Status · Note · Link report · Ngày điền link của chính nó. Link thêm SAU phiên bản đó (không có ở bản cũ) ⇒ giữ nguyên.
 * action ehPostFix (key = 8 ký tự cuối EH.ROOT):
 *   op=revs                          ⇒ các phiên bản gần nhất (id, giờ, người sửa)
 *   (Sheet chỉ trả phiên bản mới nhất qua API ⇒ dùng src=<link / ID bản sao của phiên bản cũ>: Tệp ▸ Lịch sử phiên bản ▸ ⋮ ▸ Tạo bản sao)
 *   op=cmp&rev=<id>|src=<file>[&tab=EVENT REPORT] ⇒ so bản cũ với hiện tại (chỉ đọc): số dòng lệch + danh sách đề xuất
 *   op=apply&rev=<id>[&tab=…]          ⇒ ghi lại (sao lưu cột M:P sang tab ẩn "_Backup link dd-MM HH.mm" trước)
 *   op=filter                          ⇒ nới bộ lọc ra hết bảng (mktaFilterFix_)
 */
var PF = { ID: '1JbuvmdfJAX2f8fl49tpcJhgepyGLm81GOS4xXiEKSfc', TAB: 'EVENT REPORT' };

function pfApi_(p){
  if (String(p.key || '') !== ehKey_()) return { ok:false, error:'Sai khoá' };
  var op = String(p.op || 'revs');
  try {
    if (op === 'revs') return pfRevs_();
    if (op === 'filter'){ var ss = SpreadsheetApp.openById(PF.ID), out = []; ['EVENT REPORT', 'PRODUCT REPORT'].forEach(function(t){ var sh = ss.getSheetByName(t); if (sh) out.push(t + ': ' + mktaFilterFix_(sh)); }); return { ok:true, filter: out }; }
    if (op === 'cmp' || op === 'apply') return pfRun_(String(p.rev || ''), String(p.tab || PF.TAB), op === 'apply', String(p.src || '').replace(/.*\/d\/([\w-]{20,}).*/, '$1'));
    return { ok:false, error:'op = revs | cmp | apply | filter' };
  } catch(e){ return { ok:false, error: String(e && e.message || e) }; }
}

function pfFetch_(url, opt){
  opt = opt || {}; opt.muteHttpExceptions = true; opt.headers = opt.headers || {}; opt.headers.Authorization = 'Bearer ' + ScriptApp.getOAuthToken();
  return UrlFetchApp.fetch(url, opt);
}

function pfRevs_(){
  var r = pfFetch_('https://www.googleapis.com/drive/v2/files/' + PF.ID + '/revisions?maxResults=1000');
  var o = JSON.parse(r.getContentText() || '{}');
  if (!o.items) return { ok:false, error: 'Drive: ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 300) };
  var L = o.items.slice(-40).reverse().map(function(x){
    return [x.id, Utilities.formatDate(new Date(x.modifiedDate), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm'), x.lastModifyingUserName || ''];
  });
  return { ok:true, n: o.items.length, revs: L };
}

/* bản cũ (xlsx) ⇒ Google Sheet tạm (xoá ngay sau khi đọc) */
function pfOldBook_(rev){
  var r = pfFetch_('https://www.googleapis.com/drive/v2/files/' + PF.ID + '/revisions/' + encodeURIComponent(rev));
  var o = JSON.parse(r.getContentText() || '{}'), url = o.exportLinks && o.exportLinks['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
  if (!url) throw new Error('Phiên bản ' + rev + ' không xuất được (' + r.getResponseCode() + ')');
  var x = pfFetch_(url);
  if (x.getResponseCode() !== 200) throw new Error('Tải phiên bản lỗi ' + x.getResponseCode());
  var up = pfFetch_('https://www.googleapis.com/upload/drive/v2/files?uploadType=media&convert=true', { method:'post',
    contentType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', payload: x.getBlob().getBytes() });
  var u = JSON.parse(up.getContentText() || '{}');
  if (!u.id) throw new Error('Không đổi được bản cũ sang Google Sheet: ' + up.getContentText().slice(0, 200));
  try { pfFetch_('https://www.googleapis.com/drive/v2/files/' + u.id, { method:'patch', contentType:'application/json', payload: JSON.stringify({ title: '_tmp postFix ' + rev }) }); } catch(e){}
  return { id: u.id, rev: o };
}

function pfV_(v){
  if (mktaIsDate_(v)) return Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  return String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
}

/* đọc 1 tab: tiêu đề + mỗi dòng { r, sig[3], tail{status, note, link, stamp} } */
function pfRead_(sh){
  var H = mktaHead_(sh, 'On-air thực tế'); if (!H) throw new Error(sh.getName() + ': không thấy tiêu đề');
  var c = function(n){ return mktaCol_(H, n); };
  var C = { real: c(['On-air thực tế']), status: c(['Status']), note: c(['Note']), link: c(['Link report']), stamp: c(['Ngày điền link']),
    no: c(['No']), month: c(['Month']), ev: c(['Event', 'Type']), type: c(['Type of content', 'Topic']), main: c(['Main content']), page: c(['Page']), plan: c(['On-air dự kiến']), kol: c(['KOL']) };
  var lc = Math.max(C.real, C.status, C.note, C.link, C.stamp), first = H.row + 1, n = sh.getLastRow() - H.row;
  if (n <= 0) return { C:C, rows: [] };
  var V = sh.getRange(first, 1, n, lc).getValues(), out = [];
  V.forEach(function(v, i){
    var g = function(col){ return col ? pfV_(v[col - 1]) : ''; };
    var head = [];
    for (var k = 1; k < C.real; k++) if (k !== C.no && k !== C.month) head.push(pfV_(v[k - 1]));
    var s0 = head.join('|');
    if (!s0.replace(/\|/g, '')) return;
    out.push({ r: first + i, sig: [mktaNorm_(s0), mktaNorm_([g(C.ev), g(C.type), g(C.page), g(C.plan)].join('|')), mktaNorm_([g(C.main), g(C.plan)].join('|'))],
      tail: { status: g(C.status), note: g(C.note), link: g(C.link), stamp: C.stamp ? v[C.stamp - 1] : '' }, label: [g(C.plan), g(C.ev).slice(0, 40), g(C.type).slice(0, 30)].join(' · ') });
  });
  return { C:C, rows: out };
}

function pfRun_(rev, tab, apply, src){
  if (!rev && !src) return { ok:false, error:'Thiếu rev (op=revs) hoặc src = bản sao phiên bản cũ (Lịch sử phiên bản ▸ Tạo bản sao)' };
  var ss = SpreadsheetApp.openById(PF.ID), sh = ss.getSheetByName(tab);
  if (!sh) return { ok:false, error:'Không thấy tab ' + tab };
  var tmp = src ? { id: src, rev: { modifiedDate: '' }, keep: true } : pfOldBook_(rev), old;
  try { var osh = SpreadsheetApp.openById(tmp.id).getSheetByName(tab); if (!osh) throw new Error('Bản cũ không có tab ' + tab); old = pfRead_(osh); }
  finally { if (!tmp.keep) try { DriveApp.getFileById(tmp.id).setTrashed(true); } catch(e){} }
  var cur = pfRead_(sh), C = cur.C;
  // bản cũ: 3 tầng chữ ký ⇒ hàng đợi đuôi (trùng chữ ký ⇒ lấy lần lượt)
  var Q = [{}, {}, {}], used = {}, oldLinks = {};
  old.rows.forEach(function(o, i){ if (o.tail.link) oldLinks[o.tail.link] = 1; for (var t = 0; t < 3; t++) (Q[t][o.sig[t]] = Q[t][o.sig[t]] || []).push(i); });
  var take = function(x){ for (var t = 0; t < 3; t++){ var L = Q[t][x.sig[t]] || []; for (var j = 0; j < L.length; j++) if (!used[L[j]]){ used[L[j]] = 1; return old.rows[L[j]]; } } return null; };
  var fix = [], same = 0, kept = 0, clear = 0, newRows = 0;
  cur.rows.forEach(function(x){
    var o = take(x), t = x.tail, curLink = t.link;
    if (!o){ newRows++;
      if (curLink && oldLinks[curLink]) { fix.push({ r: x.r, label: x.label, from: t, to: { status: /^on ?air/i.test(t.status) ? '' : t.status, note: t.note, link: '', stamp: '' }, why: 'dòng mới, link thuộc bài khác' }); clear++; }
      return; }
    if (curLink && !oldLinks[curLink]) { kept++; return; }                       // link thêm sau phiên bản cũ ⇒ giữ
    if (curLink === o.tail.link && t.note === o.tail.note) { same++; return; }
    fix.push({ r: x.r, label: x.label, from: t, to: o.tail, why: 'theo bản cũ dòng ' + o.r });
  });
  var lost = old.rows.filter(function(o, i){ return !used[i] && o.tail.link; }).map(function(o){ return o.label + ' · ' + o.tail.link.slice(0, 60); });
  var res = { ok:true, tab: tab, rev: rev, revAt: tmp.rev.modifiedDate ? Utilities.formatDate(new Date(tmp.rev.modifiedDate), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm') : '',
    oldRows: old.rows.length, curRows: cur.rows.length, same: same, keptNewLink: kept, newRows: newRows, fix: fix.length, clear: clear, lostLinks: lost.slice(0, 40),
    list: fix.slice(0, 120).map(function(f){ return f.r + ': ' + f.label + ' | link ' + (f.from.link ? f.from.link.slice(-14) : '∅') + ' ⇒ ' + (f.to.link ? f.to.link.slice(-14) : '∅') + ' | ' + f.why; }) };
  if (!apply || !fix.length) return res;
  // sao lưu M:P (status → stamp) trước khi ghi
  var c0 = Math.min(C.status, C.note, C.link, C.stamp), c1 = Math.max(C.status, C.note, C.link, C.stamp), lr = sh.getLastRow();
  var bk = ss.insertSheet('_Backup link ' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd-MM HH.mm'));
  bk.getRange(1, 1, lr, c1 - c0 + 2).setValues(sh.getRange(1, c0, lr, c1 - c0 + 1).getDisplayValues().map(function(r, i){ return [i + 1].concat(r); }));
  bk.hideSheet();
  fix.forEach(function(f){
    var r = f.r, to = f.to;
    if (C.status) sh.getRange(r, C.status).setValue(to.status);
    if (C.note) sh.getRange(r, C.note).setValue(to.note);
    var lk = sh.getRange(r, C.link);
    if (to.link && /^https?:\/\//i.test(to.link)) lk.setRichTextValue(SpreadsheetApp.newRichTextValue().setText(to.link).setLinkUrl(to.link).build()); else lk.setValue(to.link);
    // ngày điền link: chữ yyyy-mm-dd (ghi đối tượng Date trên file vùng VN có thể bị đảo ngày ↔ tháng)
    if (C.stamp) sh.getRange(r, C.stamp).setValue(mktaIsDate_(to.stamp) ? Utilities.formatDate(to.stamp, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') : pfV_(to.stamp));
  });
  SpreadsheetApp.flush();
  res.applied = fix.length; res.backup = bk.getName();
  res.filter = mktaFilterFix_(sh);
  return res;
}
