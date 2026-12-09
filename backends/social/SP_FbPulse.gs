/**
 * FB Pulse v1.1 (09/12/2026: trang Facebook báo không xem được ⇒ gone, thôi đọc; bỏ tên trang đọc nhầm "Đoạn chat") · v1.0 (08/12/2026) — nghe ngóng Facebook ngành nhãn khoa / nha khoa (người dùng yêu cầu, tài liệu "Tổng hợp yêu cầu & quy trình thu thập dữ liệu với Claude Code").
 * 1 file Google Sheet RIÊNG "MMH FB Pulse — Facebook nhãn khoa & nha khoa" (Script Property FP_BOOK, tự tạo lần đầu):
 *   TRANG  = danh sách trang công khai cần đọc (bệnh viện công / tư, chuỗi, khoa, hội chuyên ngành, quốc tế) — skill fb-pulse ghi (fpPagesPut), người dùng sửa cột Theo dõi / Ghi chú.
 *   BÀI    = 1 dòng / bài (khoá = link bài): tiện ích Chrome "MMH FB Pulse" đọc trang bằng Facebook ĐÃ ĐĂNG NHẬP của người dùng ⇒ fpPut;
 *            cột "Chủ đề / Nhóm nội dung (từ khoá)" + "Claude · …" do skill fb-pulse điền dần (fpLabelPut) — Claude trong phiên, không tốn API.
 *   NHẬT KÝ.
 * Lệnh (tiền tố fp, đi thẳng ở spRoute_):
 *   fpPages   (phiên email công ty hoặc key) ⇒ trang đang theo dõi, xếp theo lần đọc cuối cũ nhất (tiện ích đọc lần lượt)
 *   fpPut     (phiên / key) {page, posts:[{u, t, x, ty, r, c, s, v}], scanned} ⇒ ghi / cập nhật bài, ghi lần đọc trang
 *   fpStat    (phiên / key) ⇒ số trang, số bài, lần đọc cuối, link file
 *   fpPagesPut (key / Admin) {rows:[[link, tên page, tên cơ sở, quốc gia, lĩnh vực, loại nguồn, khu vực, ưu tiên, nguồn tìm thấy, người theo dõi]]}
 *   fpPosts   (key / Admin) {since, n} ⇒ bài để skill phân tích · fpLabelPut (key / Admin) {rows:[{u, tp, an, at, as, am}]}
 * Chỉ trang / nhóm CÔNG KHAI. Không lưu tên / bình luận của người dùng Facebook khác — chỉ nội dung bài của trang + số đếm.
 */
const FP = {
  NAME: 'MMH FB Pulse — Facebook nhãn khoa & nha khoa',
  TABS: {
    'TRANG': ['Link page', 'Tên page', 'Cơ sở', 'Quốc gia', 'Lĩnh vực', 'Loại nguồn', 'Khu vực', 'Ưu tiên (1 cao)', 'Theo dõi', 'Nguồn tìm thấy', 'Người theo dõi',
      'Lần đọc cuối', 'Số bài 30 ngày', 'Người đọc', 'Ghi chú (bạn điền)', 'Cập nhật lúc'],
    'BÀI': ['Link bài', 'Ngày đăng', 'Tên page', 'Link page', 'Quốc gia', 'Lĩnh vực', 'Loại nguồn', 'Hình thức', 'Cảm xúc', 'Bình luận', 'Chia sẻ', 'Lượt xem',
      'Điểm tương tác', 'Nội dung', 'Chủ đề (từ khoá)', 'Nhóm nội dung (từ khoá)', 'Claude · chủ đề', 'Claude · tóm tắt', 'Claude · SP MMH liên quan', 'Claude · lúc',
      'Lấy lúc', 'Người lấy', 'Cập nhật lúc'],
    'NHẬT KÝ': ['Lúc', 'Việc', 'Người', 'Kết quả']
  },
  LOAI: { bv_cong_lap: 'BV công lập', bv_tu_nhan: 'BV tư nhân', chuoi: 'Chuỗi tư nhân', khoa: 'Khoa của BV', hoi: 'Hội chuyên ngành', qt: 'Hội / hội nghị quốc tế', nhom: 'Nhóm công khai', khac: 'Khác' },
  FIELD: { mat: 'Nhãn khoa', nha: 'Nha khoa', khac: 'Khác' },
  MAX_POSTS: 60, MAX_TEXT: 3000,
  // v1.1 (09/12/2026): chữ giao diện Facebook bị tiện ích v0.1 đọc nhầm thành tên trang (h1 đầu tiên = khung chat) ⇒ không ghi làm tên
  BADNAME: /^(\(\d+\)\s*)?(facebook|đoạn chat|chats?|messenger|thông báo|notifications?|bảng feed|feed|trang chủ|home|bạn bè|friends|watch|marketplace|nhóm|groups?|đăng nhập|log ?in|)$/i,
  GONE: 'Không xem được'
};
function fpName_(s) { s = spS_(s).replace(/^\(\d+\)\s*/, '').replace(/\s*[|·]\s*Facebook\s*$/i, '').trim(); return FP.BADNAME.test(s) ? '' : s; }

let FP_BOOK_ = null;
function fpBook_() {
  if (FP_BOOK_) return FP_BOOK_;
  const P = spProps_();
  let ss = null, id = P.getProperty('FP_BOOK');
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) { ss = SpreadsheetApp.create(FP.NAME); P.setProperty('FP_BOOK', ss.getId()); try { ss.setSpreadsheetTimeZone(SP.TZ); } catch (e) {} }
  Object.keys(FP.TABS).forEach(function (n, i) {
    const head = FP.TABS[n];
    let sh = ss.getSheetByName(n);
    if (!sh) { sh = (i === 0 && ss.getSheets().length === 1 && ss.getSheets()[0].getLastRow() === 0) ? ss.getSheets()[0].setName(n) : ss.insertSheet(n); }
    const cur = sh.getRange(1, 1, 1, head.length).getValues()[0];
    if (cur.join('|') !== head.join('|')) {
      sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#2C4A5E').setFontColor('#FFFFFF').setFontFamily('Aptos');
      sh.setFrozenRows(1);
    }
  });
  FP_BOOK_ = ss;
  return ss;
}
function fpSh_(n) { return fpBook_().getSheetByName(n); }
function fpRead_(n) { const sh = fpSh_(n), w = FP.TABS[n].length, k = sh.getLastRow() - 1; return k > 0 ? sh.getRange(2, 1, k, w).getValues() : []; }
function fpLog_(job, who, res) { try { fpSh_('NHẬT KÝ').appendRow([spNow_(), job, who || '', spS_(res).slice(0, 500)]); } catch (e) {} }

/** Ghi / cập nhật theo cột 1. Ô undefined ⇒ giữ giá trị cũ. */
function fpUpsert_(n, rows) {
  if (!rows.length) return { add: 0, upd: 0 };
  const sh = fpSh_(n), w = FP.TABS[n].length, cur = fpRead_(n), at = {};
  cur.forEach(function (r, i) { const k = spS_(r[0]).toLowerCase(); if (k) at[k] = i; });
  const adds = []; let upd = 0, dirty = false;
  rows.forEach(function (r) {
    r = r.slice(0, w); while (r.length < w) r.push(undefined);
    const k = spS_(r[0]).toLowerCase(); if (!k) return;
    if (at[k] !== undefined && at[k] < cur.length) { const o = cur[at[k]]; cur[at[k]] = r.map(function (v, j) { return v === undefined ? o[j] : v; }); upd++; dirty = true; }
    else if (at[k] !== undefined) { const a = adds[at[k] - cur.length]; adds[at[k] - cur.length] = r.map(function (v, j) { return v === undefined ? a[j] : v; }); }
    else { at[k] = cur.length + adds.length; adds.push(r.map(function (v) { return v === undefined ? '' : v; })); }
  });
  if (dirty) sh.getRange(2, 1, cur.length, w).setValues(cur);
  if (adds.length) sh.getRange(cur.length + 2, 1, adds.length, w).setValues(adds);
  return { add: adds.length, upd: upd };
}

/** Chuẩn hoá link Facebook (giống tools/fb + tiện ích): https://www.facebook.com/<trang> · /groups/<id> · /profile.php?id= */
function fpNorm_(u) {
  u = spS_(u).replace(/^http:/, 'https:').replace(/^https:\/\/(m|web|mbasic|vi-vn)\./, 'https://www.').replace(/^https:\/\/facebook\.com/, 'https://www.facebook.com');
  if (!/^https:\/\/www\.facebook\.com\//.test(u)) return '';
  const q = u.match(/[?&](id|story_fbid|fbid|v)=(\d+)/);
  let base = u.split('#')[0].split('?')[0].replace(/\/+$/, '');
  if (/profile\.php$|permalink\.php$|photo\.php$|watch$/.test(base) && q) base += '?' + q[1] + '=' + q[2];
  return base;
}
function fpPageKey_(u) {
  const n = fpNorm_(u); if (!n) return '';
  const m = n.match(/^https:\/\/www\.facebook\.com\/(groups\/[^/]+|profile\.php\?id=\d+|p\/[^/]+|[^/?]+)/);
  return m ? 'https://www.facebook.com/' + m[1] : '';
}

function fpRoute_(action, p, byKey) {
  let me = null;
  if (!byKey) { me = spWho_(p); if (me.err) return { ok: false, code: 'AUTH', error: me.err }; }
  const who = me ? me.pic : 'key', admin = byKey || (me && me.admin);
  const lock = LockService.getScriptLock();
  if (action === 'fpStat') { const st = fpStat_(); if (admin && (p.share || !spProps_().getProperty('FP_SHARED'))) st.share = fpShare_(p); return st; }
  if (action === 'fpShare') return admin ? fpShare_(p) : { ok: false, code: 'ADMIN', error: 'Chỉ Admin.' };
  if (action === 'fpPages') return fpPages_(p);
  if (action === 'fpPosts') return admin ? fpPosts_(p) : { ok: false, code: 'ADMIN', error: 'Chỉ Admin.' };
  if (!lock.tryLock(30000)) return { ok: false, code: 'BUSY', error: 'Máy chủ đang bận, thử lại sau.' };
  try {
    if (action === 'fpPut') return fpPut_(p, who);
    if (action === 'fpPagesPut') return admin ? fpPagesPut_(p, who) : { ok: false, code: 'ADMIN', error: 'Chỉ Admin.' };
    if (action === 'fpLabelPut') return admin ? fpLabelPut_(p, who) : { ok: false, code: 'ADMIN', error: 'Chỉ Admin.' };
    return { ok: false, error: 'Không có lệnh ' + action };
  } finally { lock.releaseLock(); }
}

function fpStat_() {
  const ss = fpBook_(), pg = fpRead_('TRANG'), ps = fpSh_('BÀI').getLastRow() - 1;
  const on = pg.filter(function (r) { return /^(có|yes|x|1|)$/i.test(spS_(r[8])); });
  return { ok: true, url: ss.getUrl(), pages: pg.length, follow: on.length, read: on.filter(function (r) { return spS_(r[11]); }).length, posts: Math.max(0, ps) };
}

/** Chia sẻ quyền SỬA Sheet (tài khoản Google @manimedicalhanoi.com): nhóm nhận báo cáo Social Pulse (spRptTo_ — Marketing VN + Tuyen, Giang, Nguyen Ha)
 *  + p.to = tên PIC thêm (cách dấu phẩy). SpreadsheetApp.addEditors — không thêm quyền mới. Ghi Script Property FP_SHARED (danh sách đã chia sẻ). */
function fpShare_(p) {
  const r = spRptTo_(), ss = fpBook_(), out = [], miss = r.miss.slice();
  let list = r.to.concat(r.cc);
  const extra = spS_((p || {}).to).split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  if (extra.length) { try {
    const us = SpreadsheetApp.openById(SP.MASTER_ID).getSheetByName('RH_Users');
    const by = {}; us.getRange(2, 1, Math.max(1, us.getLastRow() - 1), 2).getValues().forEach(function (x) { if (spS_(x[1])) by[spS_(x[1])] = x[0]; });
    extra.forEach(function (pic) { if (by[pic]) list.push({ pic: pic, email: by[pic] }); else miss.push(pic); });
  } catch (e) {} }
  const done = {};
  list.forEach(function (u) {
    const l = spLocal_(u.email); if (!l || done[l]) return; done[l] = 1;
    try { ss.addEditor(l + '@manimedicalhanoi.com'); out.push(u.pic); } catch (e) { miss.push(u.pic + ' (' + String(e.message || e).slice(0, 60) + ')'); }
  });
  spProps_().setProperty('FP_SHARED', JSON.stringify({ at: new Date().toISOString(), who: out }));
  return { ok: true, shared: out, miss: miss };
}

/** Trang cho tiện ích: đang theo dõi, xếp ưu tiên + lần đọc cuối cũ nhất trước. */
function fpPages_(p) {
  const rows = fpRead_('TRANG').filter(function (r) { return spS_(r[0]) && /^(có|yes|x|1|)$/i.test(spS_(r[8])); })
    .map(function (r) { return { u: spS_(r[0]), n: spS_(r[1]) || spS_(r[2]), f: spS_(r[4]), c: spS_(r[3]), pri: Number(r[7]) || 3, last: spDT_(r[11]) }; });
  rows.sort(function (a, b) { return (a.last || '').localeCompare(b.last || '') || a.pri - b.pri; });
  return { ok: true, pages: rows, days: Number(p.days) || 30, url: fpBook_().getUrl() };
}

function fpPut_(p, who) {
  const page = fpPageKey_(p.page), posts = Array.isArray(p.posts) ? p.posts : spJson_(p.posts, []);
  if (!page) return { ok: false, error: 'Thiếu link page.' };
  fpHealNames_();
  const meta = {}; fpRead_('TRANG').forEach(function (r) { const k = fpPageKey_(r[0]); if (k) meta[k.toLowerCase()] = r; });
  const m = meta[page.toLowerCase()] || [];
  p.pn = fpName_(p.pn);
  // v1.1: Facebook báo "Bạn hiện không xem được nội dung này" (link sai / trang bị hạn chế / đã xoá) ⇒ thôi đọc, ghi chú để người dùng sửa link
  if (p.gone) {
    const note = 'Tiện ích ' + spNow_().slice(0, 10) + ': Facebook báo không xem được trang (link sai, trang đã xoá hoặc hạn chế) — sửa Link page rồi đặt Theo dõi = Có';
    fpUpsert_('TRANG', [[page, undefined, m.length ? undefined : page, m.length ? undefined : 'Việt Nam', undefined, undefined, undefined, m.length ? undefined : 3,
      FP.GONE, m.length ? undefined : 'Đọc tay bằng tiện ích (' + who + ')', undefined, "'" + spNow_(), 0, who, note, "'" + spNow_()]]);
    fpLog_('trang không xem được', who, page);
    return { ok: true, gone: true, add: 0, upd: 0, n: 0 };
  }
  const now = spNow_(), rows = [], since = Date.now() - 30 * 864e5; let n30 = 0;
  posts.slice(0, FP.MAX_POSTS).forEach(function (o) {
    const u = fpNorm_(o.u); if (!u) return;
    const t = spS_(o.t).slice(0, 16), r = Number(o.r) || 0, c = Number(o.c) || 0, s = Number(o.s) || 0, v = o.v === '' || o.v === undefined || o.v === null ? '' : Number(o.v) || 0;
    if (t && new Date(t.replace(' ', 'T') + ':00+07:00').getTime() >= since) n30++;
    rows.push([u, t ? "'" + t : '', spS_(o.pn) || spS_(m[1]) || spS_(m[2]), page, spS_(m[3]) || 'Việt Nam', spS_(m[4]), spS_(m[5]), spS_(o.ty).slice(0, 20), r, c, s, v,
      r + 2 * c + 3 * s + (v ? Math.floor(v / 100) : 0), spS_(o.x).slice(0, FP.MAX_TEXT),
      undefined, undefined, undefined, undefined, undefined, undefined, "'" + now, who, "'" + now]);
  });
  const res = fpUpsert_('BÀI', rows);
  const isNew = !m.length;
  fpUpsert_('TRANG', [[page, spS_(p.pn) || undefined, isNew ? spS_(p.pn) : undefined, isNew ? 'Việt Nam' : undefined, undefined, undefined, undefined, isNew ? 3 : undefined,
    isNew ? 'Có' : undefined, isNew ? 'Đọc tay bằng tiện ích (' + who + ')' : undefined, spS_(p.fol) || undefined, "'" + now, n30, who, undefined, "'" + now]]);
  fpLog_('đọc trang', who, page + ' · ' + rows.length + ' bài (mới ' + res.add + ')');
  return { ok: true, add: res.add, upd: res.upd, n: rows.length };
}

function fpPagesPut_(p, who) {
  const rows = (Array.isArray(p.rows) ? p.rows : spJson_(p.rows, [])).map(function (r) {
    const k = fpPageKey_(r[0]); if (!k) return null;
    const o = [k, spS_(r[1]) || undefined, spS_(r[2]), spS_(r[3]) || 'Việt Nam', FP.FIELD[r[4]] || spS_(r[4]), FP.LOAI[r[5]] || spS_(r[5]), spS_(r[6]), Number(r[7]) || 3,
      undefined, spS_(r[8]), spS_(r[9]) || undefined, undefined, undefined, undefined, undefined, "'" + spNow_()];
    o._f = spS_(r[10]) || 'Có'; o._n = spS_(r[11]);
    return o;
  }).filter(Boolean);
  // trang mới: Theo dõi = Có (dòng đã có giữ lựa chọn của người dùng)
  const have = {}; fpRead_('TRANG').forEach(function (r) { have[spS_(r[0]).toLowerCase()] = 1; });
  rows.forEach(function (r) { if (!have[r[0].toLowerCase()]) { r[8] = r._f; if (r._n) r[14] = r._n; } });
  const res = fpUpsert_('TRANG', rows);
  fpLog_('cập nhật danh sách trang', who, 'thêm ' + res.add + ' · sửa ' + res.upd);
  return { ok: true, add: res.add, upd: res.upd, url: fpBook_().getUrl() };
}

function fpPosts_(p) {
  const since = spS_(p.since), n = Math.min(3000, Number(p.n) || 1500);
  const out = fpRead_('BÀI').filter(function (r) { return !since || spDT_(r[1]) >= since; }).slice(-n)
    .map(function (r) { return [spS_(r[0]), spDT_(r[1]), spS_(r[2]), spS_(r[3]), spS_(r[4]), spS_(r[5]), spS_(r[6]), spS_(r[7]), r[8], r[9], r[10], r[11], r[12], spS_(r[13]), spS_(r[14]), spS_(r[15]), spS_(r[16]), spS_(r[17]), spS_(r[18])]; });
  return { ok: true, cols: ['u', 't', 'page', 'pu', 'country', 'field', 'type', 'form', 'r', 'c', 's', 'v', 'score', 'text', 'tp', 'an', 'at', 'as', 'am'], rows: out };
}

function fpLabelPut_(p, who) {
  const L = Array.isArray(p.rows) ? p.rows : spJson_(p.rows, []), now = "'" + spNow_();
  const rows = L.map(function (o) {
    const u = fpNorm_(o.u); if (!u) return null;
    const r = [u]; for (let i = 1; i < FP.TABS['BÀI'].length; i++) r.push(undefined);
    if (o.tp !== undefined) r[14] = spS_(o.tp);
    if (o.an !== undefined) r[15] = spS_(o.an);
    if (o.at !== undefined) { r[16] = spS_(o.at); r[17] = spS_(o.as); r[18] = spS_(o.am); r[19] = now; }
    return r;
  }).filter(Boolean);
  // chỉ cập nhật bài đã có
  const have = {}; fpRead_('BÀI').forEach(function (r) { have[spS_(r[0]).toLowerCase()] = 1; });
  const res = fpUpsert_('BÀI', rows.filter(function (r) { return have[r[0].toLowerCase()]; }));
  fpLog_('gắn nhãn', who, res.upd + ' bài');
  return { ok: true, upd: res.upd };
}

/** v1.1: tiện ích v0.1 ghi "Đoạn chat" (khung chat của Facebook) làm tên trang ⇒ trả lại tên theo cột Cơ sở (TRANG) và tên trang đúng cho BÀI. 1 lần (Script Property FP_HEAL1). */
function fpHealNames_() {
  const P = spProps_(); if (P.getProperty('FP_HEAL1')) return;
  const pg = fpRead_('TRANG'), nm = {}; let a = 0, b = 0;
  pg.forEach(function (r) {
    if (spS_(r[1]) && !fpName_(r[1])) { r[1] = spS_(r[2]); a++; }
    const k = fpPageKey_(r[0]); if (k) nm[k.toLowerCase()] = spS_(r[1]) || spS_(r[2]);
  });
  if (a) fpSh_('TRANG').getRange(2, 1, pg.length, FP.TABS['TRANG'].length).setValues(pg);
  const ps = fpRead_('BÀI');
  ps.forEach(function (r) { if (!fpName_(r[2])) { const n = nm[spS_(r[3]).toLowerCase()]; if (n) { r[2] = n; b++; } } });
  if (b) fpSh_('BÀI').getRange(2, 3, ps.length, 1).setValues(ps.map(function (r) { return [r[2]]; }));
  P.setProperty('FP_HEAL1', JSON.stringify({ at: spNow_(), pages: a, posts: b }));
  fpLog_('sửa tên trang đọc nhầm', 'hệ thống', 'trang ' + a + ' · bài ' + b);
}
