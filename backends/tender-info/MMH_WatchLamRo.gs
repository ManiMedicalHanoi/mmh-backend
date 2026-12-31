/* ════════════════════════════════════════════════════════════════════
   MMH_WatchLamRo.gs v1.0 (26/12/2026, người dùng yêu cầu) — YÊU CẦU LÀM RÕ HSMT VÀ TRẢ LỜI CỦA CHỦ ĐẦU TƯ
   Trước khi đóng thầu, nhà thầu gửi yêu cầu làm rõ HSMT, chủ đầu tư trả lời (tab "Làm rõ HSMT" trên trang gói muasamcong).
   Bot GitHub (tools/msc/lamro.mjs, workflow "Theo dõi gói thầu — yêu cầu làm rõ") đọc nội dung hỏi đáp + mã tệp của mọi gói còn mời thầu:
     botLr {op:list, n, only, shard, of}  ⇒ gói đến lượt xem (còn hạn đóng thầu: mỗi LR.EVERY_H giờ · đã đóng ≤ LR.BACK ngày: xem lần cuối 1 lần)
     botLr {op:put, items:[{no, L:[{id, v, t, q, a, m:[[mục, hỏi, trả lời]], qf:[tên, mã tệp], af:[tên, mã tệp], ex}]}]}
     botLr {op:map, nos}       ⇒ {map:{IB…:[số yêu cầu, đã trả lời, giờ mới nhất, link thư mục, link bản tổng hợp]}} (email thầu ghi chú nổi bật)
     botLr {op:stat}           ⇒ số đếm
   Drive: thư mục gói (Thông báo mời thầu) ▸ thư mục con "Yêu cầu làm rõ HSMT" = 1 Google Doc tổng hợp hỏi đáp (cập nhật tại chỗ, link không đổi)
   + tệp gốc "<mã CID> - 1 Yêu cầu - <tên tệp>", "<mã CID> - 2 Trả lời - <tên tệp>" (cặp hỏi đáp nằm cạnh nhau).
   Tệp gốc chỉ tải được qua VNeGP Agent ⇒ wtaList_ giao cho tiện ích Chrome (khoá gói "lr:<số TBMT>"), tiện ích gửi về botAgentPut ⇒ lrAgentPut_.
   Không phân tích nội dung (người dùng tự phân tích sau). Sheet ẩn THEO DÕI · LÀM RÕ HSMT: 1 dòng / số TBMT.
   Khoá ghi: getUserLock (web app chạy bằng 1 tài khoản) — không tranh khoá chung với bot tải hồ sơ.
   ════════════════════════════════════════════════════════════════════ */
const LR = { SH: 'THEO DÕI · LÀM RÕ HSMT', DIR: 'Yêu cầu làm rõ HSMT', TYPE: 'Yêu cầu làm rõ HSMT', EVERY_H: 5, BACK: 45, PV_BACK: 150, MAX_TRY: 4, SLOT: 12, SEC: 210,
  HEAD: ['Số TBMT', 'Chủ đầu tư', 'Tên gói', 'Đóng thầu', 'Số yêu cầu', 'Đã trả lời', 'Mới nhất', 'Kiểm lúc', 'Thư mục', 'Bản tổng hợp', 'Tệp (JSON)', 'Dấu', 'Ưu tiên'] };

function lrAction_(p) {
  const op = wtS_(p.op) || 'stat';
  if (op === 'list') return lrList_(p);
  if (op === 'put') return lrPut_(p);
  if (op === 'map') return { ok: true, map: lrMap_(p.nos) };
  const S = lrRows_().rows, today = wtaDaysAgo_(0), o = { ok: true, rows: S.length, open: 0, has: 0, req: 0, ans: 0, files: 0, filesDone: 0, filesErr: 0, last: '' };
  S.forEach(function (r) { if (r.close >= today) o.open++; if (r.n) o.has++; o.req += r.n; o.ans += r.a; if (r.at > o.last) o.last = r.at;
    r.files.forEach(function (f) { o.files++; if (f.done) o.filesDone++; else if (!lrLeft_(f)) o.filesErr++; }); });
  return o;
}
function lrSheet_() { const sh = wtSheet_(wtBook_(), LR.SH, LR.HEAD); try { if (!sh.isSheetHidden()) sh.hideSheet(); } catch (e) {} return sh; }
function lrOf_(r, row) {
  return { row: row, no: wtS_(r[0]), inv: wtS_(r[1]), name: wtS_(r[2]), close: wtDay_(r[3]), n: +r[4] || 0, a: +r[5] || 0, last: wtTs_(r[6]), at: wtTs_(r[7]), dir: wtS_(r[8]), doc: wtS_(r[9]), files: wtJson_(wtS_(r[10]), []) || [], sig: wtS_(r[11]), pri: +r[12] || 0 };
}
/** mọi cột ghi dạng CHỮ (dấu nháy) ⇒ Sheet không tự đổi ngày giờ */
function lrVals_(x) { const t = function (s) { return s ? "'" + s : ''; }; return [x.no, x.inv, wtS_(x.name).slice(0, 300), t(x.close), x.n, x.a, t(x.last), t(x.at), x.dir, x.doc, JSON.stringify(x.files || []), x.sig, x.pri]; }
function lrRows_() {
  const sh = lrSheet_(), rows = wtRows_(sh, LR.HEAD.length).map(function (r, i) { return lrOf_(r, i + 2); }).filter(function (x) { return x.no; }), by = {};
  rows.forEach(function (x) { by[x.no] = x; });
  return { sh: sh, rows: rows, by: by };
}
function lrHours_(s) { return wtaAge_(s) / 60; }
function lrLeft_(f) { return wtaLeft_(f); }   // cùng luật thử lại với tệp cần Agent khác (lỗi kết nối không tính lượt)

/** gói TBMT cần xem mục Làm rõ: còn hạn đóng thầu (mỗi EVERY_H giờ) · đã đóng ≤ BACK ngày mà chưa xem lại sau giờ đóng thầu */
function lrList_(p) {
  const of = Math.max(1, +p.of || 1), shard = (+p.shard || 0) % of, S = lrRows_(), today = wtaDaysAgo_(0), back = wtaDaysAgo_(LR.BACK), fresh = wtaDaysAgo_(25), P = {}, PV = wtiWf_(), pvB = wtaDaysAgo_(LR.PV_BACK), only = wtS_(p.only).toUpperCase().split(/[ ,;]+/).map(wtBare_).filter(String);
  wtHits_(wtBook_()).forEach(function (h) {
    const kq = h.type === 'kqdt'; if (!kq && h.type !== 'tbmt') return;   // 31/12/2026: gói đã có kết quả (đã tải hồ sơ) cũng cần giá kế hoạch, số lượng để so với giá trúng ⇒ chỉ đọc phạm vi cung cấp
    const b = wtBare_(h.no), I = h.info || {}; if (!/^IB\d{8,}$/.test(b)) return;
    if (only.length && only.indexOf(b) < 0) return;
    const c = wtpiDay_(I.close || I.open || (I.fields || {})['Thời điểm đóng thầu'] || ''), d = wtS_(h.date).slice(0, 10);
    const cu = c ? c < back : d < fresh;   // quá lượt xem làm rõ ⇒ chỉ còn cần đọc phạm vi cung cấp (30/12/2026)
    if (!only.length && (cu || kq) && (PV[b] || (c || d) < pvB)) return;
    if (kq && !only.length && wtS_(h.status) !== WT.ST.DONE) return;
    if (kq && !only.length && /input-result-other/.test(wtS_(I.url))) return;   // chỉ định thầu ngoài mạng: muasamcong chỉ đăng kết quả, không có hồ sơ mời thầu ⇒ không có phạm vi cung cấp để đọc
    const o = P[b] || (P[b] = { no: b, inv: '', name: '', close: '', pri: 9, u: '', cu: 1, kq: 0, tb: 0 }); if (kq) o.kq = 1; else { o.tb = 1; if (!cu) o.cu = 0; }
    if (/render=detail/.test(wtS_(I.url))) o.u = wtS_(I.url);
    if (c > o.close) o.close = c;   // gói gia hạn: lấy giờ đóng thầu muộn nhất
    if (!o.inv && h.investor && h.investor !== '(đang tra)') o.inv = h.investor;
    if (!o.name && h.name && h.name !== h.no) o.name = h.name;
    const r = typeof I.pri === 'number' ? I.pri : I.pri != null && I.pri !== '' && isFinite(+I.pri) ? +I.pri : 5; if (r < o.pri) o.pri = r;
  });
  const L = Object.keys(P).map(function (k) { return P[k]; });
  L.forEach(function (o) {
    const r = S.by[o.no]; o.at = r ? r.at : ''; const open = !(o.kq && !o.tb) && (!o.close || o.close >= today); o.open = open;
    let hs = 0; for (let i = 0; i < o.no.length; i++) hs = (hs * 31 + o.no.charCodeAt(i)) >>> 0;
    o.g = PV[o.no] ? 0 : 1; o.lr = o.cu && !only.length ? 0 : 1;
    const xem = !!(only.length || !o.at || (open ? lrHours_(o.at) >= LR.EVERY_H : o.at.slice(0, 10) <= o.close));   // đến lượt xem mục Làm rõ
    if (o.lr && o.g && !xem && !open) o.lr = 0;   // 31/12/2026: vừa đóng thầu, đã xem xong Làm rõ nhưng chưa đọc phạm vi cung cấp (gói đang chờ kết quả bị bỏ sót tới khi quá 45 ngày)
    o.due = hs % of !== shard ? false : o.lr === 0 ? !!o.g : xem || !!(o.g && open);
  });
  const due = L.filter(function (o) { return o.due; }).sort(function (a, b) { return (b.lr - a.lr) || (b.open ? 1 : 0) - (a.open ? 1 : 0) || (a.open ? wtS_(a.close || '9').localeCompare(b.close || '9') : wtS_(b.close).localeCompare(a.close)) || a.pri - b.pri; });
  return { ok: true, all: L.length, open: L.filter(function (o) { return o.open; }).length, due: due.length, pv: L.filter(function (o) { return o.g; }).length,
    items: due.slice(0, Math.min(+p.n || 300, 800)).map(function (o) { return { no: o.no, u: o.u, c: o.close, i: o.inv, nm: wtS_(o.name).slice(0, 300), p: o.pri, g: o.g, lr: o.lr }; }) };
}

function lrEsc_(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>'); }
function lrDm_(s) { const m = /^(\d{4})-(\d\d)-(\d\d)(?: (\d\d:\d\d))?/.exec(wtS_(s)); return m ? m[3] + '/' + m[2] + '/' + m[1] + (m[4] ? ' ' + m[4] : '') : ''; }
/** nội dung Google Doc tổng hợp (cũ trước, mới sau) */
function lrHtml_(x, L) {
  const td = 'style="border:1px solid #BFBFBF;padding:5px 7px;vertical-align:top"', th = 'style="border:1px solid #BFBFBF;padding:5px 7px;background:#E7E6E6;text-align:left"';
  const out = ['<html><head><meta charset="utf-8"></head><body style="font-family:Arial;font-size:11pt"><h1 style="font-size:16pt">Yêu cầu làm rõ HSMT · ' + lrEsc_(x.no) + '</h1>',
    '<p>' + lrEsc_(x.inv) + '<br>' + lrEsc_(x.name) + (x.close ? '<br>Đóng thầu: ' + lrDm_(x.close) : '') + '</p><p><b>' + L.length + ' yêu cầu, ' + x.a + ' đã trả lời.</b> Đọc từ muasamcong lúc ' + lrDm_(x.at) + '.</p>'];
  L.forEach(function (r, i) {
    out.push('<h2 style="font-size:13pt">' + (i + 1) + '. ' + lrEsc_(r.t || r.id) + '</h2><p>' + lrEsc_(r.id) + (r.v ? ' · thông báo mời thầu lần ' + lrEsc_(r.v) : '') + '<br>Hỏi: ' + (lrDm_(r.q) || 'không rõ') + '<br>Trả lời: ' + (lrDm_(r.a) || 'chưa có trả lời') + '</p>');
    out.push('<table style="border-collapse:collapse;width:100%"><tr><th ' + th + '>Mục cần làm rõ</th><th ' + th + '>Nội dung cần làm rõ</th><th ' + th + '>Nội dung trả lời</th></tr>' +
      (r.m || []).map(function (m) { return '<tr><td ' + td + '>' + lrEsc_(m[0]) + '</td><td ' + td + '>' + lrEsc_(m[1]) + '</td><td ' + td + '>' + (m[2] ? lrEsc_(m[2]) : 'Chưa có trả lời') + '</td></tr>'; }).join('') + '</table>');
    if (r.ex) out.push('<p>Trả lời bổ sung: ' + lrEsc_(r.ex) + '</p>');
    if (r.qf || r.af) out.push('<p>' + [r.qf ? 'Tệp yêu cầu: ' + lrEsc_(lrFile_(r, 'q')) : '', r.af ? 'Tệp trả lời: ' + lrEsc_(lrFile_(r, 'a')) : ''].filter(String).join('<br>') + '</p>');
  });
  return out.join('\n') + '</body></html>';
}
/** tên tệp trên Drive: "CID… - 1 Yêu cầu - tên gốc.pdf" / "CID… - 2 Trả lời - …" */
function lrFile_(r, k) {
  const f = k === 'q' ? r.qf : r.af; if (!f) return '';
  const nm = wtS_(f[0]).replace(/[\\/:*?"<>|\r\n\t]+/g, ' ').trim() || 'tệp.pdf', ext = (nm.match(/\.[a-z0-9]{2,5}$/i) || [''])[0];
  return wtS_(r.id) + ' - ' + (k === 'q' ? '1 Yêu cầu' : '2 Trả lời') + ' - ' + nm.slice(0, nm.length - ext.length).slice(0, 90).trim() + ext.toLowerCase();
}
function lrDoc_(folder, x, L) {
  const title = x.no + ' - Tổng hợp yêu cầu làm rõ HSMT', blob = Utilities.newBlob(lrHtml_(x, L), 'text/html', title + '.html');
  const old = wtdLive_(folder, title).filter(function (f) { return f.getMimeType() === MimeType.GOOGLE_DOCS; })[0];
  const f = old ? (Drive.Files.update({ title: title }, old.getId(), blob, { convert: true, supportsAllDrives: true }), { id: old.getId() })
    : Drive.Files.insert({ title: title, mimeType: MimeType.GOOGLE_DOCS, parents: [{ id: folder.getId() }] }, blob, { convert: true, supportsAllDrives: true });
  return 'https://docs.google.com/document/d/' + f.id + '/edit';
}

/** ghi kết quả đọc được: việc với Drive làm NGOÀI khoá (3 máy chia gói theo số ⇒ không 2 máy cùng 1 gói), chỉ giữ khoá lúc ghi sheet.
    Quá LR.SEC giây ⇒ trả rest (bot gửi lại phần còn lại) */
function lrPut_(p) {
  const T0 = Date.now(), items = (typeof p.items === 'string' ? wtJson_(p.items, []) : p.items) || [], out = { ok: true, n: 0, changed: 0, docs: 0, errs: [], rest: [] };
  const by = lrRows_().by, W = [], sum = [], now = wtNow_();
  items.forEach(function (it) {
    const no = wtBare_(it.no); if (!/^IB\d{8,}$/.test(no)) return;
    if ((Date.now() - T0) / 1000 > LR.SEC) { out.rest.push(no); return; }
    const L = (it.L || []).slice().sort(function (a, b) { return wtS_(a.q).localeCompare(wtS_(b.q)) || wtS_(a.id).localeCompare(wtS_(b.id)); });
    const x = by[no] || (by[no] = { row: 0, no: no, inv: '', name: '', close: '', n: 0, a: 0, last: '', at: '', dir: '', doc: '', files: [], sig: '', pri: 5 });
    if (it.i) x.inv = wtS_(it.i); if (it.nm) x.name = wtS_(it.nm); if (it.c) x.close = wtS_(it.c).slice(0, 10); if (it.p != null && isFinite(+it.p)) x.pri = +it.p;
    x.at = now;
    const sig = L.length ? wtdMd5_(Utilities.newBlob(JSON.stringify(L)).getBytes()) : '';
    if (L.length && (sig !== x.sig || !x.doc)) {   // trang trả về trống mà trước đã có ⇒ giữ dữ liệu cũ
      try {
        x.n = L.length; x.a = L.filter(function (r) { return r.a || r.af || (r.m || []).some(function (m) { return m[2]; }); }).length;
        x.last = L.reduce(function (s, r) { return [s, wtS_(r.q), wtS_(r.a)].sort().pop(); }, '');
        const folder = wtSub_(wtdPkgFolder_('tbmt', no, x.inv), LR.DIR); if (!x.dir) sum.push(x);
        x.dir = folder.getUrl(); x.doc = lrDoc_(folder, x, L); out.docs++;
        const old = {}; (x.files || []).forEach(function (f) { old[f.fileId] = f; });
        const F = []; L.forEach(function (r) { ['q', 'a'].forEach(function (k) { const f = k === 'q' ? r.qf : r.af; if (f && f[1]) F.push(old[f[1]] || { name: lrFile_(r, k), fileId: wtS_(f[1]) }); }); });
        x.files = F; x.sig = sig; out.changed++;
      } catch (e) { out.errs.push(no + ': ' + e.message); x.sig = ''; }
    }
    if (W.indexOf(x) < 0) W.push(x); out.n++;
  });
  const lock = LockService.getUserLock(); if (!lock.tryLock(60000)) return { ok: false, code: 'BUSY', error: 'Máy chủ đang bận.' };
  try {
    const S = lrRows_(), add = [];
    W.forEach(function (x) {
      const c = S.by[x.no]; if (!c) { add.push(x); return; }
      const cf = {}; c.files.forEach(function (f) { cf[f.fileId] = f; }); x.files = (x.files || []).map(function (f) { return cf[f.fileId] || f; });   // tiện ích vừa tải xong tệp trong lúc làm ⇒ giữ dấu xong
      S.sh.getRange(c.row, 1, 1, LR.HEAD.length).setValues([lrVals_(x)]);
    });
    if (add.length) S.sh.getRange(S.sh.getLastRow() + 1, 1, add.length, LR.HEAD.length).setValues(add.map(lrVals_));
    SpreadsheetApp.flush();   // ghi xong thật rồi mới nhả khoá (26/12/2026: thiếu bước này ⇒ máy khác đọc số dòng cũ, ghi đè mất 1 đợt 25 gói)
  } finally { lock.releaseLock(); }
  if (out.changed) { try { CacheService.getScriptCache().removeAll(['lr_map', 'wtx_q', 'wtx_ag']); } catch (e) {} }
  // dòng "Yêu cầu làm rõ HSMT" ở sheet Tổng hợp tài liệu thầu đã tải (~10 giây / gói, chỉ lần đầu, còn giờ mới ghi)
  sum.forEach(function (x) {
    if ((Date.now() - T0) / 1000 > LR.SEC + 60) return;
    try { const h = wtHitsNo_(wtBook_(), x.no)[0]; if (h) wtdSumWrite_(h, h.info || {}, [{ sec: 'tbmt', docType: LR.TYPE, name: LR.TYPE, url: x.dir }]); } catch (e) { out.errs.push(x.no + ' · sheet tổng hợp: ' + e.message); }
  });
  out.errs = out.errs.slice(0, 10); return out;
}

/** {IB…: [số yêu cầu, đã trả lời, mới nhất, thư mục, bản tổng hợp]} — nos trống ⇒ mọi gói có yêu cầu làm rõ. Lỗi ⇒ {} (email không vì phần này mà dừng) */
function lrMap_(nos) {
  try {
    const C = CacheService.getScriptCache(); let m = null; try { m = JSON.parse(wtBigGet_(C, 'lr_map') || 'null'); } catch (e) {}
    if (!m) { m = {}; lrRows_().rows.forEach(function (r) { if (r.n) m[r.no] = [r.n, r.a, r.last, r.dir, r.doc]; }); wtBigPut_(C, 'lr_map', JSON.stringify(m), 1800); }
    const L = (Array.isArray(nos) ? nos : wtS_(nos).split(/[ ,;]+/)).map(wtBare_).filter(String); if (!L.length) return m;
    const o = {}; L.forEach(function (k) { if (m[k]) o[k] = m[k]; }); return o;
  } catch (e) { Logger.log('lrMap_: ' + e.message); return {}; }
}

/* ── tệp gốc: giao cho tiện ích có VNeGP Agent (gọi trong wtaList_ / wtaPut_ / wtxHello_) ── */
/** số tệp còn phải tải */
function lrAgentN_() { try { return lrRows_().rows.reduce(function (s, r) { return s + r.files.filter(lrLeft_).length; }, 0); } catch (e) { return 0; } }
/** ≤ LR.SLOT tệp: gói còn hạn đóng thầu trước (đóng sớm trước), rồi theo ưu tiên gói; giữ chỗ 15 phút như tệp khác */
function lrAgentItems_(C, who) {
  try {
    const today = wtaDaysAgo_(0), L = lrRows_().rows.filter(function (r) { return r.files.some(lrLeft_); });
    L.sort(function (a, b) { const x = a.close >= today ? 0 : 1, y = b.close >= today ? 0 : 1; return x - y || a.pri - b.pri || (x ? b.close.localeCompare(a.close) : a.close.localeCompare(b.close)); });
    const out = [], put = {}; let n = 0;
    for (let i = 0; i < L.length && n < LR.SLOT; i++) {
      const r = L[i], fs = r.files.filter(lrLeft_), ck = function (f) { return 'wtaL:lr:' + f.fileId; }, held = C.getAll(fs.map(ck)) || {};
      const take = fs.filter(function (f) { return !held[ck(f)] || held[ck(f)] === who; }).slice(0, LR.SLOT - n); if (!take.length) continue;
      take.forEach(function (f) { put[ck(f)] = who; }); n += take.length;
      out.push({ hit: 'lr:' + r.no, no: r.no, inv: r.inv, url: '', files: take.map(function (f) { return { name: f.name, fileId: f.fileId, tab: 'tbmt', type: LR.TYPE, tries: +f.tries || 0 }; }) });
    }
    if (n) C.putAll(put, 900);
    return { items: out, n: n };
  } catch (e) { Logger.log('lrAgentItems_: ' + e.message); return { items: [], n: 0 }; }
}
function lrAgentPut_(p) {
  const no = wtBare_(wtS_(p.hit).slice(3)), orig = wtS_(p.orig), R = lrRows_().by[no], f0 = R && R.files.filter(function (f) { return f.name === orig; })[0];
  if (!f0) return { ok: false, error: 'Gói không có tài liệu "' + orig + '"' };
  if (f0.done) return { ok: true, already: true };
  let sv = null;
  if (!wtS_(p.err) && wtS_(p.b64)) {
    const bytes = Utilities.base64Decode(p.b64); if (bytes.length > WT.MAX_FILE) return { ok: false, error: 'File quá lớn (> 35 MB).' };
    sv = wtdSave_(wtSub_(wtdPkgFolder_('tbmt', no, R.inv), LR.DIR), f0.name, bytes, wtS_(p.mime));
  }
  const lock = LockService.getUserLock(); if (!lock.tryLock(45000)) return { ok: false, code: 'BUSY', error: 'Máy chủ đang bận.' };
  try {
    const S = lrRows_(), x = S.by[no]; if (!x) return { ok: false, error: 'Không tìm thấy gói ' + no };
    x.files.forEach(function (f) {
      if (f.fileId !== f0.fileId) return;
      if (sv) { f.done = wtNow_(); f.url = sv.url; delete f.lastErr; return; }
      const net = WTA_NET_RE.test(wtS_(p.err)); f.tries = (+f.tries || 0) + 1; if (net) { f.netTries = (+f.netTries || 0) + 1; f.net = (+f.net || 0) + 1; } else f.net = 0;
      f.lastErr = wtS_(p.err).slice(0, 160) || 'không có dữ liệu'; f.at = wtNow_();
    });
    S.sh.getRange(x.row, 11).setValue(JSON.stringify(x.files)); SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  try { PropertiesService.getScriptProperties().setProperty('WT_AGW_LAST', JSON.stringify({ at: wtNow_(), no: no, name: orig, ok: !!sv, err: sv ? undefined : wtS_(p.err).slice(0, 160) })); } catch (e) {}
  return sv ? { ok: true, name: sv.name, url: sv.url, gsheet: sv.gsheet } : { ok: true, recorded: true };
}
