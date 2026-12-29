/*************************************************************************************************
 * MMH — MKT_EventHubDangKy.gs   (Event Hub v3.1 · 29/12/2026) — ĐỌC ĐÚNG KHÁCH CỦA TỪNG SỰ KIỆN, TUYỂN SINH LÀ TUỲ CHỌN (nhóm Marketing góp ý)
 * ─────────────────────────────────────────────────────────────────────────────────────────────
 *  Lỗi trước v3.1: dán link file "Data đăng ký sự kiện" (mỗi tab một báo cáo viên, dùng cho nhiều đợt) thì app đếm cả tab, lại chỉ xét 8 tab đầu và bỏ qua tab ghi trong link
 *    ⇒ sự kiện mới nhận nhầm khách của đợt cũ. Danh sách khách khi bấm hàng ghế cũng nhầm theo.
 *  ① ehrDoc_(id): đọc mọi tab có cột Họ tên / Số điện thoại, nhận cột EVENT NAME (tiêu đề nằm ở 10 dòng đầu).
 *  ② ehrChon_(e, url, L, events): quyết định lấy dòng nào — MỘT nơi cho cả số đếm (ehrDem_) lẫn tên khách (ehGuests_):
 *       'ten' = file ghi nhiều sự kiện ⇒ chỉ dòng có EVENT NAME của sự kiện này, ở mọi tab;
 *       'tep' = file riêng của một sự kiện ⇒ tab ghi trong link, không có thì tab có đủ cột nhất;
 *       'tab' = người dùng chọn lấy cả tab (dùng khi cột EVENT NAME chưa điền), thường kèm "đăng ký từ ngày".
 *     Khớp tên: trùng tên sự kiện hoặc tên ở file MKT Offline ⇒ chứa nhau ⇒ gần giống (cùng ngày, không khác thành phố). Tên đã là của sự kiện khác thì không nhận.
 *  ③ EVENTS.regLoc = {"e": tên trong file | "*" = cả tab, "t": từ ngày, "d": đến ngày}; để trống = app tự khớp tên, lấy mọi ngày. Lọc ngày trước, bỏ trùng khách sau.
 *  ④ EVENTS.regOn: 'Có' | 'Không' | trống (triển lãm = không cần, loại khác = cần). ehrCan_ dùng ở cổng kiểm soát, nhắc hằng ngày, thông báo đối tác. App ▸ canTs() phải GIỐNG HỆT.
 *  ⑤ ehRegXem {eventId, url, loc}: đọc thử, không lưu, không giữ khoá. Trả số đếm, mô tả cách đọc, danh sách EVENT NAME trong file.
 *  Chỉ trả SỐ ĐẾM và tên sự kiện; không trả họ tên, SĐT. Kho CÔNG KHAI: không ghi tên khách, link file thật.
 *************************************************************************************************/
var EHR = { VER: '3.2', TAB: 40, TEN: 60, EV: /^(event name|ten su kien|ten chuong trinh)$/, STOP: { dr: 1, the: 1, va: 1, cho: 1, su: 1, kien: 1, hoi: 1, thao: 1, mmh: 1, mani: 1, seminar: 1, workshop: 1, webinar: 1, exhibition: 1 } }, EHR_NHO = {};

/* sự kiện có cần tuyển sinh không */
function ehrCan_(e){ var v = ehS_(e.regOn); return v === 'Có' || (v !== 'Không' && !ehgExpo_(e)); }
function ehrTat_(e){ return ehS_(e.regOn) === 'Không'; }
/* tắt tuyển sinh ⇒ thư cập nhật số khách đang chờ gửi chuyển sang Bỏ qua (thư báo lịch vẫn giữ) */
function ehrBoCho_(ss, ev, me, now){ if (!ehrTat_(ev)) return; ehRead_(ss, 'PNOTICE').forEach(function(n){ if (ehS_(n.eventId) !== ehS_(ev.id) || ehS_(n.status) !== 'Chờ gửi' || ehS_(n.ruleId) === 'final') return; n.status = 'Bỏ qua'; n.note = 'Sự kiện không cần tuyển sinh'; n.sentAt = now; n.by = me.pic; ehPut_(ss, 'PNOTICE', EH.COLS.PNOTICE, n); }); }
function ehrNgay_(v){
  if (v && typeof v.getTime === 'function') return isNaN(v.getTime()) ? '' : ehIso_(v); var s = String(v == null ? '' : v).trim(), m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})\b/.exec(s); if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? m[0] : '';
}
function ehrLoc_(x){   /* chuỗi JSON hoặc đối tượng ⇒ { e, t, d } sạch */
  var o = x; if (typeof x === 'string'){ try { o = JSON.parse(x || '{}'); } catch(er){ o = {}; } } o = o || {}; var ng = function(v){ v = ehS_(v).slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; };
  return { e: ehS_(o.e).replace(/\s+/g, ' ').slice(0, 240), t: ng(o.t), d: ng(o.d) };
}
function ehrChu_(L){ return L.e || L.t || L.d ? JSON.stringify(L) : ''; }
function ehrId_(url){ var m = /\/d\/([a-zA-Z0-9_-]{20,})/.exec(String(url || '')); return m ? m[1] : ''; }
function ehrGid_(url){ var m = /[#?&]gid=(\d+)/g, s = String(url || ''), x, g = ''; while ((x = m.exec(s))) g = x[1]; return g; }

/* ① đọc file ⇒ { ten, tabs: [{ t, gid, an, sc, col, hr, ev, coTen, R: [[tên sự kiện chuẩn hoá, tên gốc, SĐT, họ tên, nguồn, tiến trình, chuyển khoản, ngày]] }] }. Nhớ trong một lượt chạy, không cất vào đệm (có SĐT). */
function ehrDoc_(id, force){
  if (EHR_NHO[id] && !force) return EHR_NHO[id]; var ss; try { ss = SpreadsheetApp.openById(id); } catch(e){ return { issue: 'Chưa mở được file — chia sẻ quyền xem file cho tài khoản hệ thống mmh.product.' }; }
  var D = { ten: ss.getName(), tabs: [] };
  ss.getSheets().slice(0, EHR.TAB).forEach(function(sh, stt){
    var lr = sh.getLastRow(), lc = Math.min(45, sh.getLastColumn()); if (lr < 2 || lc < 2) return;
    var top = sh.getRange(1, 1, Math.min(10, lr), lc).getValues(), hr = -1, hs = 0, col = {};
    top.forEach(function(r, i){
      var c = {}, sc = 0; r.forEach(function(h, j){ var k = ehNorm_(h); if (!k) return; if (!('ck' in c) && ehtLaCk_(k)) c.ck = j; if (k.length > 60) return; if (!('ev' in c) && EHR.EV.test(k)){ c.ev = j; return; } if (k === 'ma su kien'){ c.ma = j; return; } for (var t in EHG_COL) if (!(t in c) && EHG_COL[t].test(k)){ c[t] = j; sc++; } });
      if (sc > hs && ('phone' in c || 'name' in c)){ hs = sc; hr = i; col = c; }
    });
    if (hr < 0) return; var g = function(r, k){ return k in col ? r[col[k]] : ''; }, cT = 'tt' in col ? 'tt' : 'conf' in col ? 'conf' : '';
    var T = { t: sh.getName(), dk: ehxLaTab_(sh.getName()) ? 1 : 0, gid: sh.getSheetId ? String(sh.getSheetId()) : String(stt), an: sh.isSheetHidden && sh.isSheetHidden() ? 1 : 0, sc: hs, col: col, ev: 'ev' in col ? 1 : 0, coTen: 0, tt: cT ? 1 : 0, R: [] };
    (lr > hr + 1 ? sh.getRange(hr + 2, 1, lr - hr - 1, lc).getValues() : []).forEach(function(r){
      var ph = String(g(r, 'phone') == null ? '' : g(r, 'phone')).replace(/\D/g, ''), ten = ehS_(g(r, 'name')), en = T.ev ? ehS_(g(r, 'ev')).replace(/\s+/g, ' ') : ''; if (ph.length < 9 && !ten) return;
      if (en) T.coTen = 1; T.R.push([en ? ehNorm_(en) : '', en, ph, ten, g(r, 'src'), cT ? g(r, cT) : '', g(r, 'ck'), ehrNgay_(g(r, 'time')), T.dk ? ehS_(g(r, 'ma')) : '']);
    });
    D.tabs.push(T);
  });
  if (!D.tabs.length) D.issue = 'Không thấy cột Họ tên / Số điện thoại trong file.'; return (EHR_NHO[id] = D);
}
/* các EVENT NAME có trong file ⇒ { chuẩn hoá: { ten, n, d0, d1, tabs } } */
function ehrTenFile_(D){
  if (D._ten) return D._ten; var o = {}; D.tabs.forEach(function(T){ if (T.coTen) T.R.forEach(function(r){ if (!r[0]) return; var x = o[r[0]] = o[r[0]] || { ten: r[1], n: 0, d0: '', d1: '', tabs: [] }; x.n++; if (x.tabs.indexOf(T.t) < 0) x.tabs.push(T.t); if (r[7]){ if (!x.d0 || r[7] < x.d0) x.d0 = r[7]; if (r[7] > x.d1) x.d1 = r[7]; } }); });
  return (D._ten = o);
}
function ehrTp_(s){ var a = ehS_(s).split('_'); return ehaTp_(a[a.length - 1]); }
function ehrTu_(s){ var o = {}; ehNorm_(s).split(' ').forEach(function(w){ if (w.length > 2 && !/^\d+$/.test(w) && !EHR.STOP[w]) o[w] = 1; }); return Object.keys(o); }
function ehrCua_(e, events){ var o = {}, id = ehS_(e.id); (events || []).forEach(function(x){ if (ehS_(x.id) !== id && ehS_(x.mergedTo) !== id) [ehNorm_(x.name), ehNorm_(x.offlineName)].forEach(function(k){ if (k) o[k] = 1; }); }); return o; }   /* tên đã là của sự kiện khác */
/* sự kiện e ứng với EVENT NAME nào trong file ⇒ { k, cach: 'dung' | 'chua' | 'gan' } hoặc null */
function ehrKhop_(e, N, events){
  var id = ehS_(e.id), toi = [ehNorm_(e.name), ehNorm_(e.offlineName)], K = Object.keys(N), cua = ehrCua_(e, events), nhat = null; if (!K.length) return null;
  (events || []).forEach(function(x){ if (ehS_(x.id) !== id && ehS_(x.mergedTo) === id) toi = toi.concat([ehNorm_(x.name), ehNorm_(x.offlineName)]); });   /* bản trùng đã gộp vào sự kiện này: tên cũ vẫn tính */
  toi = toi.filter(function(x){ return x.length >= 8; }); var lon = function(L){ return L.sort(function(a, b){ return N[b].n - N[a].n; })[0]; };
  var dung = K.filter(function(k){ return toi.indexOf(k) >= 0; }); if (dung.length) return { k: lon(dung), cach: 'dung' };
  K = K.filter(function(k){ return !cua[k]; }); var tp = ehaTp_(e.city) || ehrTp_(e.offlineName), cung = function(k){ var q = ehrTp_(N[k].ten); return !(q && tp && q !== tp); };
  var chua = K.filter(function(k){ return cung(k) && toi.some(function(t){ return (k.length >= 12 && t.indexOf(k) >= 0) || (t.length >= 12 && k.indexOf(t) >= 0); }); }); if (chua.length) return { k: lon(chua), cach: 'chua' };
  var st = ehS_(e.start).slice(0, 10), cuaToi = ehrTu_(e.name + ' ' + ehS_(e.offlineName) + ' ' + ehS_(e.speakers) + ' ' + ehS_(e.products)), L = [];
  K.forEach(function(k){ var m = /^(\d{4})(\d{2})(\d{2})\b/.exec(k), W; if (!m || !st || st !== m[1] + '-' + m[2] + '-' + m[3] || !cung(k)) return; W = ehrTu_(k); var c = W.filter(function(w){ return cuaToi.indexOf(w) >= 0; }).length; if (c && c / W.length >= .3) L.push([c / W.length, k]); });
  L.sort(function(a, b){ return b[0] - a[0]; }); if (L.length && (L.length < 2 || L[0][0] - L[1][0] > .1)) nhat = { k: L[0][1], cach: 'gan' }; return nhat;   /* hai tên gần như nhau ⇒ để người dùng chọn */
}
/* ② lấy dòng nào của file ⇒ { D, kieu, key, ten, cach, tabs } | { issue } */
function ehrChon_(e, url, L, events, force){
  var id = ehrId_(url); if (!id) return { issue: 'Link chưa đúng — dán link Google Sheet câu trả lời của Form đăng ký.' }; if (/\/forms\//.test(url)) return { issue: 'Đây là link Form — mở Form ▸ Câu trả lời ▸ Liên kết với Trang tính, rồi dán link file Sheet đó.' };
  var D = ehrDoc_(id, force); if (D.issue) return { issue: D.issue }; var N = ehrTenFile_(D), gid = ehrGid_(url), t0 = D.tabs.filter(function(T){ return T.gid === gid; })[0] || null;
  var nhat = (D.tabs.some(function(T){ return !T.dk; }) ? D.tabs.filter(function(T){ return !T.dk; }) : D.tabs.slice()).sort(function(a, b){ return a.an - b.an || b.sc - a.sc || b.R.length - a.R.length; })[0], o = { D: D, N: N, kieu: 'tep', key: '', ten: '', cach: '', tabs: [t0 || nhat], t0: t0 };
  if (L.e === '*'){ o.kieu = 'tab'; return o; }
  if (!L.e && (!Object.keys(N).length || (t0 && !t0.ev))) return o;
  o.kieu = 'ten'; var m = L.e ? { k: ehNorm_(L.e), cach: 'chon' } : ehrKhop_(e, N, events); o.tabs = D.tabs.filter(function(T){ return T.ev; });
  if (!m && id !== EH_REG_MASTER && Object.keys(N).length === 1 && !ehrCua_(e, events)[Object.keys(N)[0]]) m = { k: Object.keys(N)[0], cach: 'mot' };   /* file riêng, cả file chỉ ghi một tên sự kiện */
  if (m){ o.key = m.k; o.cach = m.cach; o.ten = (N[m.k] || {}).ten || L.e; } return o;
}
/* v3.2: dòng khách tự đăng ký qua link chung (hai tab riêng ở file tổng) thuộc sự kiện e khi cùng mã sự kiện; dòng nhóm gõ tay thêm, để trống mã, thì theo EVENT NAME */
function ehrDk_(e, events, force){ if (!ehxCo_(e)) return []; var D = ehrDoc_(EH_REG_MASTER, force), id = {}, ten = {}; if (D.issue) return []; id[ehS_(e.id)] = 1; (events || []).forEach(function(x){ if (ehS_(x.mergedTo) === ehS_(e.id)) id[ehS_(x.id)] = 1; }); [e.name, e.offlineName].forEach(function(t){ t = ehNorm_(t); if (t) ten[t] = 1; }); return D.tabs.filter(function(T){ return T.dk; }).map(function(T){ return { T: T, la: function(ma, en){ return ma ? !!id[ma] : !!ten[en]; }, R: T.R.filter(function(r){ return r[8] ? id[r[8]] : ten[r[0]]; }) }; }).filter(function(q){ return q.R.length; }); }
/* ③ số đếm của sự kiện trong file */
function ehrDem_(e, url, P, events, force, L){
  L = L || ehrLoc_(e.regLoc); var C = ehrChon_(e, url, L, events, force), DK = ehrDk_(e, events, force && !ehrLaTong_(url)); if (C.issue){ if (!DK.length) return { issue: C.issue }; C = { D: ehrDoc_(EH_REG_MASTER), kieu: 'ten', key: '', ten: '', cach: '', tabs: [] }; }   /* file riêng chưa mở được nhưng đã có khách qua link chung ⇒ vẫn đếm phần đó */
  if (ehxCo_(e)) C.tabs = C.tabs.filter(function(T){ return !T.dk; });
  var K = ehtMo_(), cot = {}, x = { kieu: C.kieu, ten: C.ten, cach: C.cach, tu: L.t, den: L.d, dong: 0, ngoai: 0, kn: 0, trong: 0, khac: 0, d0: '', d1: '', tabs: [] };
  var gop = function(T){ x.tabs.push(T.t); Object.keys(T.col).forEach(function(k){ cot[k] = 1; }); if (T.tt) K.tt = 1; if ('ck' in T.col) K.ck = 1; if (C.kieu === 'ten') T.R.forEach(function(r){ if (!r[0]) x.trong++; else if (r[0] !== C.key) x.khac++; }); };
  C.tabs.forEach(function(T){
    var co = 0; T.R.forEach(function(r){
      if (C.kieu === 'ten' && (!C.key || r[0] !== C.key)) return; if ((L.t || L.d) && !r[7]){ x.kn++; return; } if ((L.t && r[7] < L.t) || (L.d && r[7] > L.d)){ x.ngoai++; return; }
      co = 1; x.dong++; if (r[7]){ if (!x.d0 || r[7] < x.d0) x.d0 = r[7]; if (r[7] > x.d1) x.d1 = r[7]; } ehtCong_(K, { ph: r[2], ten: r[3], src: r[4], tt: r[5], ck: r[6], day: r[7] }); });
    if (co || C.kieu !== 'ten') gop(T);
  });
  if (!x.tabs.length && C.t0) gop(C.t0);
  DK.forEach(function(q){ var T = q.T, co = +ehxCfg_(e).anh; x.dk = (x.dk || 0) + q.R.length; x.tabs.push(T.t); Object.keys(T.col).forEach(function(k){ cot[k] = 1; }); K.tt = 1; if (co) K.ck = 1; q.R.forEach(function(r){ x.dong++; if (r[7]){ if (!x.d0 || r[7] < x.d0) x.d0 = r[7]; if (r[7] > x.d1) x.d1 = r[7]; } ehtCong_(K, { ph: r[2], ten: r[3], src: r[4], tt: r[5], ck: r[6], day: r[7] }); }); });   /* v3.2 */
  var E = ehtKet_(K, P), O = E.kh.o, so = function(k){ return O[k][0] + O[k][1]; }, out = { reg: E.reg, conf: E.conf, days: E.days, src: E.src, kh: E.kh, cols: Object.keys(cot).filter(function(k){ return k !== 'ck' && k !== 'ev' && k !== 'ma'; }), file: C.D.ten, sheet: x.tabs.join(', ').slice(0, 200), cancel: E.cancel, pending: E.pending, other: E.other, mani: so('m'), npp: so('n'), khac: so('k'), loc: x };
  if (!K.tt) delete out.conf; if (C.kieu === 'ten' && !C.key && !x.dk) x.chua = 1;
  var keys = Object.keys(out.src); if (keys.length > 40){ var top = keys.sort(function(a, b){ return out.src[b] - out.src[a]; }), o2 = {}; top.slice(0, 39).forEach(function(k){ o2[k] = out.src[k]; }); o2['Khác'] = top.slice(39).reduce(function(a, k){ return a + out.src[k]; }, 0); out.src = o2; }
  return out;
}
/* tên sự kiện trong file để người dùng chọn: mới nhất trước */
function ehrDs_(url){ var D = EHR_NHO[ehrId_(url)]; if (!D || D.issue) return []; var N = ehrTenFile_(D); return Object.keys(N).map(function(k){ var x = N[k]; return { ten: x.ten, n: x.n, d0: x.d0, d1: x.d1, tab: x.tabs.join(', ').slice(0, 80) }; }).sort(function(a, b){ return a.d1 < b.d1 ? 1 : -1; }).slice(0, EHR.TEN); }
function ehrTra_(r, url){ return { issue: r.issue || '', reg: r.reg, conf: r.conf, cancel: r.cancel, cols: r.cols, file: r.file, sheet: r.sheet, loc: r.loc, ds: ehrDs_(url) }; }
/* ⑤ đọc thử, không lưu */
function ehRegXem_(p){
  EHR_NHO = {}; var ss = ehBook_(), me = ehMe_(p, ss); if (me.err) return { ok:false, code:'AUTH', error: me.err }; var E = ehRead_(ss, 'EVENTS'), ev = E.filter(function(e){ return ehS_(e.id) === ehS_(p.eventId); })[0]; if (!ev) return { ok:false, error:'Không thấy sự kiện.' };
  if (!ehCanEv_(me, ev)) return { ok:false, code:'PERM', error:'Chỉ phụ trách chính của sự kiện hoặc quản lý được làm việc này.' };
  var tong = !ehS_(p.url), url = ehS_(p.url) || ehrTongUrl_(), L = ehrLoc_(p.loc), r = ehrDem_(ev, url, ehRead_(ss, 'PARTNERS').filter(function(q){ return ehS_(q.eventId) === ehS_(ev.id) && ehS_(q.active) !== 'Không'; }), E, false, L), o = ehrTra_(r, url); o.tong = tong ? 1 : 0; return { ok:true, check: o };
}
/* dấu của tên mọi sự kiện: đổi tên, gộp bản trùng ⇒ khớp lại từ đầu */
function ehrDau_(events){ var h = 7; events.map(function(e){ return [e.id, e.name, e.offlineName, e.mergedTo, e.city, e.start].map(ehS_).join('|'); }).join('~').split('').forEach(function(c){ h = (h * 31 + c.charCodeAt(0)) % 2147483647; }); return h; }
function ehrLaTong_(url){ return ehrId_(url) === EH_REG_MASTER; }
function ehrTongUrl_(){ return 'https://docs.google.com/spreadsheets/d/' + EH_REG_MASTER + '/edit'; }
/* các dòng của tab `T` thuộc sự kiện, để đọc họ tên khách (ehGuests_): cùng cách chọn với số đếm */
function ehrKhach_(e, url, P, events){
  var L = ehrLoc_(e.regLoc), C = ehrChon_(e, url, L, events), DK = ehrDk_(e, events), out = { rows: [], tt: 0, issue: C.issue || '', ten: '' }, da = {}, tong = null;
  var them = function(){ DK.forEach(function(q){ tong = tong || SpreadsheetApp.openById(EH_REG_MASTER); var sh = tong.getSheetByName(q.T.t), x = sh && ehkDoc_(sh, 10), cE = q.T.col.ev, cM = q.T.col.ma; if (!x) return; if (!+ehxCfg_(e).anh) delete x.c.ck; out.tt = 1; ehkNguoi_(x.V, x.c, function(r){ return q.la(ehS_(r[cM]), ehNorm_(r[cE])); }, P, da).forEach(function(y){ out.rows.push(y); }); }); if (out.rows.length){ out.issue = ''; out.ten = out.ten || ehxTen_(e); } return out; };   /* v3.2: khách qua link đăng ký chung */
  if (C.issue) return them(); if (ehxCo_(e)) C.tabs = C.tabs.filter(function(T){ return !T.dk; }); if (C.kieu === 'ten' && !C.key){ if (DK.length) return them(); out.issue = 'File đăng ký ghi nhiều sự kiện nhưng chưa có dòng nào mang EVENT NAME của sự kiện này.'; return out; }
  var b = SpreadsheetApp.openById(ehrId_(url)); out.ten = C.ten;
  C.tabs.forEach(function(T){ if (C.kieu === 'ten' && !T.R.some(function(r){ return r[0] === C.key; })) return; var sh = b.getSheetByName(T.t), x = sh && ehkDoc_(sh, 10); if (!x) return; if ('st' in x.c) out.tt = 1; var cE = T.col.ev, cN = 'time' in T.col ? T.col.time : -1;
    ehkNguoi_(x.V, x.c, function(r){ if (C.kieu === 'ten' && ehNorm_(r[cE]) !== C.key) return false; if (!L.t && !L.d) return true; var n = cN >= 0 ? ehrNgay_(r[cN]) : ''; return !!n && (!L.t || n >= L.t) && (!L.d || n <= L.d); }, P, da).forEach(function(q){ out.rows.push(q); }); });
  return them();
}
