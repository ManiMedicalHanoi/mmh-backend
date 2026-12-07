/**
 * ON-AIR THỰC TẾ THEO BÀI ĐĂNG THẬT TRÊN FACEBOOK · v1.0 · 07/12/2026 (người dùng yêu cầu)
 * File "3. Vietnam - Digital Marketing & Design FY68" ▸ EVENT REPORT / PRODUCT REPORT: mỗi dòng kế hoạch được khớp với 1 bài đã đăng trên trang
 * MANI Dental / MANI Ophthalmic (tab POSTS của file "MMH Social Pulse" — backend social lấy từ Meta) theo: trang · chữ trùng giữa bài đăng và
 * tên sự kiện / KOL / loại nội dung / main content (từ hiếm nặng hơn) · ngày đăng gần On-air dự kiến. Mỗi bài chỉ gắn 1 dòng, mỗi dòng 1 bài.
 * Khớp được ⇒ "Ngày điền link" = NGÀY ĐĂNG THẬT (On-air thực tế = công thức theo ô này) + Link report = link bài (nếu ô trống hoặc link cũ lệch ngày > 2 ngày)
 *   ⇒ Status do MKT_SheetAuto tính (đăng ≤ dự kiến = On air đúng hạn, sau = On air muộn).
 * Không khớp: dòng có link mà On-air dự kiến còn ở tương lai và chưa có bài ⇒ link lệch (sự cố 07/12/2026) ⇒ xoá link + ngày; dòng không có link mà Status
 *   "On air …" ⇒ xoá Status. Story (Format = Story) không phải bài đăng ⇒ bỏ qua.
 * action ehPostMatch (key = 8 ký tự cuối EH.ROOT): op=dry (mặc định, chỉ đọc: danh sách khớp + điểm) · op=run (ghi, sao lưu tab ẩn trước) · op=on | off (tự chạy
 *   trong lượt mktaDigital_ ≤ 1 lần / 30 phút, Script Property PM_AUTO) · tab=EVENT REPORT | PRODUCT REPORT (mặc định cả 2) · from=yyyy-mm-dd (mặc định 2026-09-01).
 */
var PM = { BOOK: '1BrDbtJkX1vvahDQeKQW0-on4D_5BojRhK2vIsADvzY4', FROM: '2026-09-01', WIN: 21, MIN: 5,
  STOP: ('va voi cua cho cac nhung mot nay tai trong ngay thang nam den tu duoc khi hay nen cung bac nha khoa mani dental ophthalmic ' +
         'the and for with from your you our are this that tren duoi sau truoc moi nhieu ban chung toi minh co khong la de se da dang rat hon nua thi ma neu vi nhu').split(' ') };

function pmApi_(p){
  if (String(p.key || '') !== ehKey_()) return { ok:false, error:'Sai khoá' };
  var op = String(p.op || 'dry'), P = PropertiesService.getScriptProperties();
  if (op === 'on' || op === 'off'){ P.setProperty('PM_AUTO', op === 'on' ? '1' : '0'); return { ok:true, auto: op === 'on' }; }
  var ss = SpreadsheetApp.openById(PF.ID), tabs = p.tab ? [String(p.tab)] : ['EVENT REPORT', 'PRODUCT REPORT'], out = { ok:true, auto: P.getProperty('PM_AUTO') === '1', tabs: {} };
  var posts = pmPosts_(String(p.from || PM.FROM));
  out.posts = posts.length;
  tabs.forEach(function(t){ var sh = ss.getSheetByName(t); if (sh) { try { out.tabs[t] = pmMatch_(sh, posts, op === 'run', +p.n || 80); } catch(e){ out.tabs[t] = { error: String(e && e.message || e) }; } } });
  return out;
}

/* trong lượt tự động của file Digital (MKT_SheetAuto ▸ mktaDigital_) */
function pmAuto_(ss, rep){
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('PM_AUTO') !== '1') return;
  var last = +P.getProperty('PM_LAST') || 0; if (Date.now() - last < 30 * 60000) return;
  P.setProperty('PM_LAST', String(Date.now()));
  var posts = pmPosts_(PM.FROM);
  ['EVENT REPORT', 'PRODUCT REPORT'].forEach(function(t){
    try { var sh = ss.getSheetByName(t); if (!sh) return; var r = pmMatch_(sh, posts, true, 0);
      if (r.write) rep.parts.push(t + ': khớp bài Facebook ' + r.matched + ' · ghi ' + r.write); } catch(e){ rep.errors.push(t + ' (khớp bài): ' + (e.message || e)); }
  });
}

function pmTok_(s){
  var w = String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').split(/[^a-z0-9]+/);
  var o = {}; w.forEach(function(x){ if (x.length >= 3 && !/^\d+$/.test(x) && PM.STOP.indexOf(x) < 0) o[x] = 1; }); return o;
}
function pmDay_(v){
  if (mktaIsDate_(v)) return mktaDay_(v);
  var s = String(v == null ? '' : v).trim(), m;
  if ((m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s))) return new Date(+m[1], +m[2] - 1, +m[3]);
  return mktaDate_(s);
}
function pmIso_(d){ return d ? Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') : ''; }

/* bài đã đăng (Social Pulse ▸ POSTS): id, trang (d | o), ngày, chữ, link */
function pmPosts_(from){
  var sh = SpreadsheetApp.openById(PM.BOOK).getSheetByName('POSTS'); if (!sh || sh.getLastRow() < 2) return [];
  var V = sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues(), out = [];
  V.forEach(function(r){
    var d = pmDay_(r[3]); if (!d || pmIso_(d) < from) return;
    var pg = /ophthal/i.test(String(r[2])) ? 'o' : 'd', msg = String(r[5] || '');
    out.push({ id: String(r[0]), pg: pg, d: d, iso: pmIso_(d), tok: pmTok_(msg), link: String(r[6] || ''), m: msg.replace(/\s+/g, ' ').slice(0, 70) });
  });
  return out;
}

function pmMatch_(sh, posts, apply, n){
  var H = mktaHead_(sh, 'On-air thực tế'); if (!H) throw new Error('không thấy tiêu đề');
  var c = function(x){ return mktaCol_(H, x); }, ev = sh.getName() === 'EVENT REPORT';
  var C = { a: c(ev ? ['Event'] : ['Type']), kol: c(['KOL']), fmt: c(['Format']), type: c(ev ? ['Type of content'] : ['Topic']), main: c(['Main content']),
    page: c(['Page']), pillar: c(['Pillar']), plan: c(['On-air dự kiến']), status: c(['Status']), link: c(['Link report']), stamp: c(['Ngày điền link']) };
  if (!C.plan || !C.link || !C.stamp || !C.status) throw new Error('thiếu cột On-air dự kiến / Status / Link report / Ngày điền link');
  var first = H.row + 1, nr = sh.getLastRow() - H.row; if (nr <= 0) return { rows: 0 };
  var lc = Math.max(C.a, C.kol, C.pillar, C.fmt, C.type, C.main, C.page, C.plan, C.status, C.link, C.stamp);
  var V = sh.getRange(first, 1, nr, lc).getValues(), today = mktaToday_(), from = pmDay_(PM.FROM);
  var g = function(v, col){ return col ? v[col - 1] : ''; };
  // độ hiếm của từ (theo các bài đăng)
  var df = {}; posts.forEach(function(p){ for (var t in p.tok) df[t] = (df[t] || 0) + 1; });
  var idf = function(t){ return Math.log(1 + posts.length / (df[t] || 0.5)); };
  var rows = [];
  V.forEach(function(v, i){
    var plan = pmDay_(g(v, C.plan)), a = String(g(v, C.a) || '').replace(/^\s*\d{8}(-\d{2,4})?\s*/, ''), fmt = String(g(v, C.fmt) || '');
    if (!plan && !String(g(v, C.a) || '').trim()) return;
    if (plan && plan < from) return;
    // ngày sự kiện trong tên (20261113-15 · 20261201-03 · 20261231-0102) ⇒ bài Before event đăng ≤ ngày kết thúc, After event ≥ ngày bắt đầu
    var em = /^\s*(\d{4})(\d{2})(\d{2})(?:-(\d{2})(\d{2})?)?/.exec(String(g(v, C.a) || '')), evS = null, evE = null;
    if (em){ evS = new Date(+em[1], +em[2] - 1, +em[3]); evE = !em[4] ? evS : em[5] ? new Date(+em[1] + (+em[4] < +em[2] ? 1 : 0), +em[4] - 1, +em[5]) : new Date(+em[1], +em[2] - 1, +em[4]); if (evE < evS) evE = evS; }
    var pil = String(g(v, C.pillar) || '').toLowerCase(), bef = /before/.test(pil), aft = /after/.test(pil);
    var anchor = plan || (evS ? (bef ? new Date(evS.getTime() - 7 * 86400000) : aft ? new Date(evE.getTime() + 2 * 86400000) : evS) : null);
    var pgs = String(g(v, C.page) || ''), pg = /ophthal/i.test(pgs) && !/dental/i.test(pgs) ? 'o' : /dental/i.test(pgs) && !/ophthal/i.test(pgs) ? 'd' : '';
    rows.push({ r: first + i, plan: plan, anchor: anchor, win: plan ? PM.WIN : 30, evS: evS, evE: evE, bef: bef, aft: aft, pg: pg, story: /story/i.test(fmt), t1: pmTok_(a + ' ' + g(v, C.kol)), t2: pmTok_(g(v, C.type) + ' ' + g(v, C.main)),
      link: String(g(v, C.link) || '').trim(), stamp: pmDay_(g(v, C.stamp)), status: String(g(v, C.status) || '').trim(),
      label: [pmIso_(plan), String(g(v, C.a) || '').slice(0, 45), String(g(v, C.type) || '').slice(0, 25)].join(' · ') });
  });
  // điểm từng cặp dòng × bài
  var pairs = [];
  rows.forEach(function(x, xi){
    if (x.story) return;
    posts.forEach(function(p, pi){
      if (x.pg && x.pg !== p.pg) return;
      var dd = x.anchor ? Math.round((p.d - x.anchor) / 86400000) : 0;
      if (x.anchor && Math.abs(dd) > x.win) return;
      if (x.evS && x.bef && p.d > x.evE) return;                 // bài trước sự kiện không thể đăng sau sự kiện
      if (x.evS && x.aft && p.d < x.evS) return;                 // recap không thể đăng trước sự kiện
      var s1 = 0, s2 = 0, t;
      for (t in x.t1) if (p.tok[t]) s1 += idf(t);
      for (t in x.t2) if (p.tok[t]) s2 += idf(t) * 0.7;
      var sc = s1 + s2 - Math.abs(dd) * 0.25;
      if (s1 >= 2 && sc >= PM.MIN) pairs.push({ xi: xi, pi: pi, sc: sc, dd: dd });
    });
  });
  pairs.sort(function(a, b){ return b.sc - a.sc; });
  var ux = {}, up = {}, M = {};
  pairs.forEach(function(q){ if (ux[q.xi] || up[q.pi]) return; ux[q.xi] = up[q.pi] = 1; M[q.xi] = q; });
  // quyết định ghi
  var W = mktaW_(sh), L = [], nw = 0, matched = 0, cleared = 0, stClear = 0;
  rows.forEach(function(x, xi){
    var q = M[xi];
    if (q){
      matched++;
      var p = posts[q.pi], put = [];
      var linkBad = !x.link || (x.stamp && Math.abs(x.stamp - p.d) > 2 * 86400000) || (!x.stamp);
      if (!x.stamp || x.stamp.getTime() !== p.d.getTime()) { mktaPut_(W, x.r, C.stamp, p.iso); put.push('ngày ' + p.iso); }
      if (linkBad && p.link && x.link !== p.link) { mktaPut_(W, x.r, C.link, p.link); put.push('link'); }
      if (put.length) nw++;
      L.push(x.r + ': ' + x.label + ' ⇐ bài ' + p.iso + ' (' + (q.dd >= 0 ? '+' : '') + q.dd + 'd, điểm ' + Math.round(q.sc) + ') "' + p.m + '"' + (put.length ? ' ⇒ ' + put.join(', ') : ' · đã đúng'));
      return;
    }
    if (x.story) return;
    if (x.link && x.plan && x.plan > today){   // còn chưa tới ngày đăng mà đã có link ⇒ link lệch dòng
      mktaPut_(W, x.r, C.link, ''); mktaPut_(W, x.r, C.stamp, ''); if (/^on ?air/i.test(x.status)) mktaPut_(W, x.r, C.status, '');
      cleared++; L.push(x.r + ': ' + x.label + ' · chưa đăng mà có link ⇒ xoá link / ngày'); return;
    }
    if (!x.link && /^on ?air/i.test(x.status)){ mktaPut_(W, x.r, C.status, ''); stClear++; L.push(x.r + ': ' + x.label + ' · chưa có link ⇒ bỏ Status "' + x.status + '"'); return; }
    if (x.plan && x.plan <= today && !x.link) L.push(x.r + ': ' + x.label + ' · CHƯA THẤY bài trên Facebook');
  });
  var res = { rows: rows.length, matched: matched, write: nw, clearLink: cleared, clearStatus: stClear, list: L.slice(0, n || 0) };
  if (apply && (nw || cleared || stClear)){
    if (n) {   // chạy tay ⇒ sao lưu trước (lượt tự động thì không)
      var bk = sh.getParent().insertSheet('_Backup khớp bài ' + (ev ? 'EVENT ' : 'PRODUCT ') + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd-MM HH.mm'));
      var c0 = Math.min(C.status, C.link, C.stamp), c1 = Math.max(C.status, C.link, C.stamp), lr = sh.getLastRow();
      bk.getRange(1, 1, lr, c1 - c0 + 2).setValues(sh.getRange(1, c0, lr, c1 - c0 + 1).getDisplayValues().map(function(r, i){ return [i + 1].concat(r); }));
      bk.hideSheet(); res.backup = bk.getName();
    }
    // link: chữ + đường dẫn
    Object.keys(W.m).forEach(function(k){ var x = W.m[k]; if (x.c === C.link && x.v && /^https?:/i.test(x.v)){ delete W.m[k];
      sh.getRange(x.r, x.c).setRichTextValue(SpreadsheetApp.newRichTextValue().setText(x.v).setLinkUrl(x.v).build()); } });
    mktaFlush_(W); res.errs = W.errs;
    try { mktaPosts_(sh, ev ? 'event' : 'product', { errors: [], parts: [] }); } catch(e){}   // tính lại On-air thực tế / Status
    res.applied = true;
  }
  return res;
}
