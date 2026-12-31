/* ════════════════════════════════════════════════════════════════════
   RH_MailRelay.gs — PHÁT EMAIL TỰ ĐỘNG BẰNG mmh.notify (03/12/2026, HUB v3.61, người dùng yêu cầu: mmh.product hạn chế gửi email)
   Hàng chờ = sheet ẩn _MAIL_RELAY của Training Master (MMH_MailRelay.gs ▸ mmhRelayPut_, các backend ghi vào).
   · action mailRelay (key = 8 ký tự cuối Script ID) — cho workflow mail-relay.yml (tools/notify/relay.py, SMTP mmh.notify):
       op=take [&n=10]  ⇒ { items:[{id, m}] } (đánh dấu "take", Số lần lấy + 1)
       op=done &res=[{id, ok, msg}] ⇒ ok ⇒ "sent"; lỗi ⇒ "wait" (thử lại) hoặc "fail" sau 3 lần
       op=status ⇒ đếm theo trạng thái + lượt cuối · op=kick ⇒ gọi workflow ngay · op=fb ⇒ chạy bước gửi thay ngay
   · mrTick_ (trigger hwWarm 5 phút): còn thư "wait" ⇒ gọi workflow (GitHub không có lượt đang chạy / chờ, cách ≥ 4 phút);
       thư tạo > 30 phút chưa "sent" ⇒ gửi THAY bằng mmh.product (mmhSendObj_) ⇒ "fb" (không mất email);
       không gọi được GitHub (thiếu / sai WT_GH_TOKEN) ⇒ gửi thay NGAY (email không bị trễ, như trước khi có hàng chờ);
       dọn dòng đã xong > 7 ngày. Lượt cuối: Script Property MR_LAST.
   · mrKick_ (gọi ngay khi Training Hub tự xếp thư, ≤ 1 lần / phút).
   · ⭐ 31/12/2026 — mrProd_: thư nguồn 'P:…' (người bấm gửi ở CRM / Back Office khi MailApp của mmh.product hết hạn mức ngày) ⇒ gửi NGAY bằng
       Gmail API của mmh.product ⇒ "fb"; Gmail API lỗi ⇒ bỏ dấu 'P:' để mmh.notify gửi (không mất email). op=take không trả các thư này. Chạy ngay: op=prod.
   Token GitHub: wtkTok_ / wtkGh_ (RH_WtKick.gs — WT_GH_TOKEN, kho mmh-backend · Actions R/W).
   ════════════════════════════════════════════════════════════════════ */
var MRT = { WF: 'mail-relay.yml', FB_MIN: 30, TAKE_STALE_MIN: 20, MAX_TRIES: 3, KEEP_DAYS: 7, GAP_S: 240 };

function mrRows_(sh) {
  var n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, 10).getValues().map(function (r, i) {
    return { row: i + 2, id: String(r[0]), at: +r[1] || 0, src: String(r[2]), st: String(r[3]), tries: +r[4] || 0, took: +r[5] || 0, done: +r[6] || 0 };
  });
}
function mrBody_(sh, row) {
  var lc = sh.getLastColumn();
  if (lc < MR.COL0) return null;
  var v = sh.getRange(row, MR.COL0, 1, lc - MR.COL0 + 1).getValues()[0], s = '';
  for (var i = 0; i < v.length; i++) { var x = String(v[i] || ''); if (!x) break; s += x.charAt(0) === '~' ? x.slice(1) : x; }
  try { return JSON.parse(s); } catch (e) { return null; }
}
function mrObj_(m) {   /* JSON hàng chờ ⇒ đối tượng MailApp */
  var o = { to: m.to, subject: m.subject };
  ['cc', 'bcc', 'replyTo', 'name', 'htmlBody'].forEach(function (k) { if (m[k]) o[k] = m[k]; });
  o.body = m.body || 'Vui lòng xem email ở chế độ HTML.';
  if (m.att && m.att.length) o.attachments = m.att.map(function (a) { return Utilities.newBlob(Utilities.base64Decode(a.b64), a.type, a.name); });
  var inl = {}, k2 = 0;
  for (var k in (m.inl || {})) { inl[k] = Utilities.newBlob(Utilities.base64Decode(m.inl[k].b64), m.inl[k].type, k); k2++; }
  if (k2) o.inlineImages = inl;
  return o;
}
function mrIsProd_(x) { return /^P:/.test(x.src); }
function mrStale_(x, now) { return x.st === 'take' && now - x.took > MRT.TAKE_STALE_MIN * 60000; }

function apiMailRelay(p) {
  if (hubNorm(p.key) !== ScriptApp.getScriptId().slice(-8)) return { ok: false, code: 'KEY' };
  var op = String(p.op || 'status'), sh = mrSheet_(), now = Date.now();
  if (op === 'status') {
    var c = {}, oldest = 0;
    mrRows_(sh).forEach(function (x) { c[x.st] = (c[x.st] || 0) + 1; if (x.st === 'wait' && (!oldest || x.at < oldest)) oldest = x.at; });
    return { ok: true, ver: MR.VER, count: c, oldestWaitMin: oldest ? Math.round((now - oldest) / 60000) : null,
      last: PropertiesService.getScriptProperties().getProperty('MR_LAST') || '' };
  }
  if (op === 'kick') return { ok: true, kick: mrKick_(true) };
  if (op === 'fb') return { ok: true, fb: mrFallback_(sh, true) };
  if (op === 'prod') return { ok: true, prod: mrProd_(sh) };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, code: 'BUSY' };
  try {
    var rows = mrRows_(sh);
    if (op === 'take') {
      var n = Math.min(+p.n || 10, 25), out = [];
      for (var i = 0; i < rows.length && out.length < n; i++) {
        var x = rows[i];
        if (mrIsProd_(x)) continue;                                    /* 31/12/2026 — phần của mrProd_ */
        if (!(x.st === 'wait' || (mrStale_(x, now) && x.tries < MRT.MAX_TRIES))) continue;
        var m = mrBody_(sh, x.row);
        if (!m) { sh.getRange(x.row, 4, 1, 5).setValues([['fail', x.tries, '', now, 'Không đọc được nội dung thư']]); continue; }
        sh.getRange(x.row, 4, 1, 3).setValues([['take', x.tries + 1, now]]);
        out.push({ id: x.id, m: m });
      }
      return { ok: true, items: out };
    }
    if (op === 'done') {
      var res = []; try { res = JSON.parse(p.res || '[]'); } catch (e) {}
      var by = {}; rows.forEach(function (x) { by[x.id] = x; });
      var n2 = 0;
      res.forEach(function (r) {
        var x = by[r.id]; if (!x) return;
        if (r.ok) sh.getRange(x.row, 4, 1, 5).setValues([['sent', x.tries, x.took, now, String(r.msg || '').slice(0, 200)]]);
        else sh.getRange(x.row, 4, 1, 5).setValues([[x.tries >= MRT.MAX_TRIES ? 'fail' : 'wait', x.tries, x.took, '', ('Lỗi: ' + String(r.msg || '')).slice(0, 300)]]);
        n2++;
      });
      return { ok: true, n: n2 };
    }
    return { ok: false, code: 'OP' };
  } finally { lock.releaseLock(); }
}

/** Thư nguồn 'P:…' ⇒ gửi ngay bằng mmh.product (mmhSendObj_: MailApp còn hạn mức thì dùng, hết thì Gmail API). Đánh dấu "take" trong khoá trước khi gửi ⇒ 2 lượt chạy chồng không gửi trùng. */
function mrProd_(sh) {
  var lock = LockService.getScriptLock(), jobs = [], n = 0, err = 0;
  if (!lock.tryLock(5000)) return { busy: 1 };
  try {
    var now = Date.now();
    mrRows_(sh).forEach(function (x) {
      if (jobs.length >= 25 || !mrIsProd_(x) || !(x.st === 'wait' || mrStale_(x, now))) return;
      sh.getRange(x.row, 4, 1, 3).setValues([['take', x.tries + 1, now]]);
      jobs.push(x);
    });
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  jobs.forEach(function (x) {
    var m = mrBody_(sh, x.row);
    if (!m) { sh.getRange(x.row, 4, 1, 5).setValues([['fail', x.tries + 1, '', Date.now(), 'Không đọc được nội dung thư']]); err++; return; }
    try { mmhSendObj_(mrObj_(m)); }
    catch (e) {   /* mmh.product không gửi được ⇒ trả về hàng chờ thường, mmh.notify gửi */
      sh.getRange(x.row, 3, 1, 6).setValues([[x.src.replace(/^P:/, ''), 'wait', x.tries + 1, '', '', ('mmh.product lỗi: ' + (e && e.message || e)).slice(0, 300)]]);
      err++; return;
    }
    sh.getRange(x.row, 4, 1, 5).setValues([['fb', x.tries + 1, now, Date.now(), 'mmh.product gửi (Gmail API)']]);
    n++;
  });
  return { sent: n, err: err };
}

/** Gửi thay bằng mmh.product thư quá FB_MIN phút chưa gửi (hoặc đã lỗi hết lượt). */
function mrFallback_(sh, force) {
  var now = Date.now(), rows = mrRows_(sh), n = 0, err = 0;
  for (var i = 0; i < rows.length && n < (force ? 40 : 15); i++) {
    var x = rows[i];
    var late = (x.st === 'wait' || x.st === 'take') && now - x.at > MRT.FB_MIN * 60000 && (x.st === 'wait' || mrStale_(x, now));
    if (!(late || x.st === 'fail' || (force && x.st === 'wait'))) continue;
    var m = mrBody_(sh, x.row);
    if (!m) { sh.getRange(x.row, 4).setValue('fail'); continue; }
    try {
      mmhSendObj_(mrObj_(m));
      sh.getRange(x.row, 4, 1, 5).setValues([['fb', x.tries, x.took, now, 'mmh.product gửi thay']]);
      n++;
    } catch (e) {
      err++;
      sh.getRange(x.row, 8).setValue(('Gửi thay lỗi: ' + (e && e.message || e)).slice(0, 300));
      if (mmhQuotaErr_(e)) break;
    }
  }
  return { sent: n, err: err };
}

/** Gọi workflow mail-relay.yml (không có lượt đang chạy / chờ, cách lượt trước ≥ GAP_S giây). */
function mrKick_(force) {
  var c = CacheService.getScriptCache();
  if (!force && c.get('mr_k')) return 'gần đây';
  c.put('mr_k', '1', force ? 30 : 60);
  if (!wtkTok_()) return 'chưa có token';
  var P = PropertiesService.getScriptProperties(), last = +P.getProperty('MR_KICK') || 0;
  if (!force && Date.now() - last < MRT.GAP_S * 1000) return 'chờ lượt trước';
  var busy = 0;
  ['in_progress', 'queued'].forEach(function (st) {
    var g = wtkGh_('get', '/actions/workflows/' + MRT.WF + '/runs?per_page=3&status=' + st);
    if (g.code === 200 && g.json) busy += +g.json.total_count || 0;
  });
  if (busy) return 'đang chạy';
  var d = wtkGh_('post', '/actions/workflows/' + MRT.WF + '/dispatches', { ref: 'main' });
  if (d.code === 204) P.setProperty('MR_KICK', String(Date.now()));
  return d.code;
}

/** Trigger hwWarm: gọi workflow khi còn thư chờ · gửi thay thư quá hạn · dọn dòng cũ. */
function mrTick_() {
  var sh; try { sh = SpreadsheetApp.openById(MR.MASTER).getSheetByName(MR.SHEET); } catch (e) { return 'không mở được'; }
  if (!sh) return 'chưa có hàng chờ';
  var now = Date.now(), out = {};
  if (mrRows_(sh).some(function (x) { return mrIsProd_(x) && (x.st === 'wait' || mrStale_(x, now)); })) { try { out.prod = mrProd_(sh); } catch (e) { out.prod = String(e && e.message || e).slice(0, 120); } }
  var rows = mrRows_(sh), wait = 0;
  rows.forEach(function (x) { if (!mrIsProd_(x) && (x.st === 'wait' || mrStale_(x, now))) wait++; });
  if (wait) out.kick = mrKick_();
  out.wait = wait;
  /* chưa gọi được GitHub (thiếu / sai WT_GH_TOKEN) ⇒ không để thư chờ 30 phút: mmh.product gửi thay ngay như trước đây */
  var kickBad = wait && (out.kick === 'chưa có token' || (typeof out.kick === 'number' && out.kick !== 204));
  out.fb = mrFallback_(sh, kickBad);
  /* dọn: các dòng đầu (cũ nhất) đã xong > KEEP_DAYS ngày */
  var k = 0;
  for (var i = 0; i < rows.length; i++) {
    var x = rows[i];
    if ((x.st === 'sent' || x.st === 'fb' || x.st === 'fail') && now - (x.done || x.at) > MRT.KEEP_DAYS * 86400000) k++; else break;
  }
  if (k) { sh.deleteRows(2, k); out.cleaned = k; }
  try { PropertiesService.getScriptProperties().setProperty('MR_LAST', new Date().toISOString() + ' ' + JSON.stringify(out)); } catch (e) {}
  return out;
}
