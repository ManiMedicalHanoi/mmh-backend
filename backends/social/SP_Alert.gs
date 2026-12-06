/**
 * MMH SOCIAL PULSE — CẢNH BÁO · v0.9 · 06/12/2026 (người dùng duyệt rà soát: "Làm hết đi")
 *
 * Quét sau mỗi lượt lấy số liệu (15 phút / giờ / sáng), 3 loại:
 *   msg  khách nhu cầu cao (Claude: need = cao hoặc nên gọi lại) nhắn tin cuối mà chưa có nhân viên trả lời sau > 2 giờ (bỏ qua khi quá 3 ngày)
 *   post bài 4 ngày gần nhất, CHƯA chạy quảng cáo, có người xem ≥ 3 lần trung vị 90 ngày của chính trang (và ≥ 300) ⇒ gợi ý chạy quảng cáo
 *   ad   chiến dịch có tần suất / ngày > 3 (hôm qua hoặc hôm nay, đang tiêu tiền) ⇒ nên đổi nội dung / mở rộng tệp
 * Danh sách đang mở ⇒ Script Property SP_ALERTS (≤ 15) ⇒ spGen `al` (app hiện dải cảnh báo).
 * Cảnh báo MỚI ⇒ 1 dòng RH_Notify (App "social") cho nhóm Marketing + Admin (RH_Users; đổi bằng Script Property SP_ALERT_TO = tên PIC cách dấu phẩy),
 * mỗi cảnh báo 1 lần (SP_ALERT_SENT), ≤ 6 cảnh báo / lượt quét. Không email, không gửi gì cho khách (người dùng chốt: không tự trả lời tin nhắn).
 */
const SPA = { THANKS: /^(\s*(ok|oke|okie|okay|dạ|da|vâng|ừ|uh|ạ|cảm ơn|cám ơn|bạn|em|shop|nhiều|thanks?|thank you|tks|👍|\[nhãn dán\]|\[ảnh\])[\s!.,]*)+$/i, WAIT_H: 2, MAX_AGE_H: 72, POST_X: 3, POST_MIN: 300, POST_DAYS: 4, FREQ: 3, MAX: 15, NOTIFY_MAX: 6, KEEP_DAYS: 10,
  APP: 'https://manimedicalhanoi.github.io/MMH-Social-Pulse/' };

function spTs_(s) { const t = new Date(spS_(s).replace(' ', 'T') + (spS_(s).length <= 10 ? 'T00:00:00+07:00' : ':00+07:00')).getTime(); return isNaN(t) ? 0 : t; }
function spMondayOf_(day) { const d = new Date(day + 'T00:00:00Z'), w = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - w); return d.toISOString().slice(0, 10); }

/** opt.dry = không ghi RH_Notify (chẩn đoán). Trả { list, fresh }. */
function spAlertScan_(opt) {
  opt = opt || {};
  const now = Date.now(), today = spToday_(), P = spProps_(), list = [];
  // ① tin nhắn khách nhu cầu cao chờ trả lời
  spRead_('MSGS').forEach(function (r) {
    if (spS_(r[10]) !== 'x' || !(spS_(r[17]) === 'cao' || spS_(r[19]) === 'x')) return;
    const lt = spDT_(r[4]), h = (now - spTs_(lt)) / 36e5;
    if (!lt || h < SPA.WAIT_H || h > SPA.MAX_AGE_H) return;
    const ms = spJson_(spS_(r[12]), []) || [], lm = ms[ms.length - 1];          // v0.9.1: tin cuối chỉ là lời cảm ơn / đồng ý ⇒ không phải chờ trả lời
    if (lm && SPA.THANKS.test(spS_(lm[2]))) return;
    list.push({ k: 'm|' + spS_(r[0]) + '|' + lt, kind: 'msg', pg: spS_(r[1]), at: lt, n: Math.floor(h), ref: spS_(r[0]),
      title: 'Khách quan tâm mua hàng chờ trả lời ' + Math.floor(h) + ' giờ', text: spS_(r[18]).slice(0, 160) || 'Khách hỏi mua / hỏi giá, chưa có nhân viên trả lời.' });
  });
  // ② bài lan toả mạnh chưa chạy quảng cáo
  const PO = spRead_('POSTS'), byPg = {};
  PO.forEach(function (r) { const d = spDT_(r[3]).slice(0, 10), v = Number(r[7]) || Number(r[8]) || 0; if (d >= spDayAdd_(today, -94) && d < spDayAdd_(today, -SPA.POST_DAYS) && v > 0) (byPg[spS_(r[1])] = byPg[spS_(r[1])] || []).push(v); });
  PO.forEach(function (r) {
    const d = spDT_(r[3]), v = Number(r[7]) || Number(r[8]) || 0, pg = spS_(r[1]);
    if (d.slice(0, 10) < spDayAdd_(today, -SPA.POST_DAYS + 1) || spS_(r[19]) !== '' || spS_(r[14]) === 'Có') return;
    const a = (byPg[pg] || []).slice().sort(function (x, y) { return x - y; }); if (a.length < 5) return;
    const med = a.length % 2 ? a[a.length >> 1] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2;
    if (!med || v < SPA.POST_MIN || v < SPA.POST_X * med) return;
    const x = Math.round(v / med * 10) / 10;
    list.push({ k: 'p|' + spS_(r[0]), kind: 'post', pg: pg, at: d, n: v, x: x, ref: spS_(r[0]),
      title: 'Bài lan toả gấp ' + String(x).replace('.', ',') + ' lần mức thường, chưa chạy quảng cáo', text: '"' + spS_(r[5]).replace(/\s+/g, ' ').slice(0, 90) + '" · ' + v + ' người xem. Nên cân nhắc chạy quảng cáo cho bài này.' });
  });
  // ③ chiến dịch tần suất cao
  const camp = {};
  spRead_('ADS').forEach(function (r) {
    const d = spDay_(r[1]), f = Number(r[9]) || 0;
    if (d < spDayAdd_(today, -1) || !(Number(r[5]) > 0) || f <= SPA.FREQ) return;
    const id = spS_(r[3]), o = camp[id] || (camp[id] = { f: 0, name: spS_(r[4]), d: d });
    if (f > o.f) { o.f = f; o.d = d; }
  });
  Object.keys(camp).forEach(function (id) { const o = camp[id];
    list.push({ k: 'a|' + id + '|' + spMondayOf_(today), kind: 'ad', pg: '', at: o.d, n: Math.round(o.f * 10) / 10, ref: id,
      title: 'Chiến dịch tần suất ' + String(Math.round(o.f * 10) / 10).replace('.', ',') + ' lần / ngày', text: o.name.slice(0, 90) + ': mỗi người thấy quảng cáo hơn ' + SPA.FREQ + ' lần, nên đổi nội dung hoặc mở rộng tệp.' }); });
  const order = { msg: 0, post: 1, ad: 2 };
  list.sort(function (a, b) { return order[a.kind] - order[b.kind] || (a.at < b.at ? 1 : -1); });
  const keep = list.slice(0, SPA.MAX);
  try { P.setProperty('SP_ALERTS', JSON.stringify({ at: spNow_(), list: keep })); } catch (e) {}
  // gửi thông báo cảnh báo mới
  const sent = spJson_(P.getProperty('SP_ALERT_SENT'), {}), cut = spDayAdd_(today, -SPA.KEEP_DAYS), fresh = [];
  Object.keys(sent).forEach(function (k) { if (sent[k] < cut) delete sent[k]; });
  keep.forEach(function (a) { if (!sent[a.k] && fresh.length < SPA.NOTIFY_MAX) fresh.push(a); });
  if (fresh.length && !opt.dry) {
    const to = spAlertTo_();
    if (to.length && spNotify_(to, fresh.map(function (a) { return { kind: 'alert', title: a.title, text: (a.pg ? (SP.PAGES[a.pg] || '') + ' · ' : '') + a.text, url: spAlertUrl_(a), ref: a.k }; }))) {
      fresh.forEach(function (a) { sent[a.k] = today; });
      try { P.setProperty('SP_ALERT_SENT', JSON.stringify(sent)); } catch (e) {}
    }
  }
  return { list: keep, fresh: fresh.length };
}
function spAlertUrl_(a) { return SPA.APP + (a.kind === 'msg' ? '#m=' + a.ref : a.kind === 'post' ? '#p=' + a.ref : '#v=ads'); }

/** Cảnh báo đang mở cho app (mọi nhân sự đăng nhập; tóm tắt tin nhắn không có tên khách). */
function spAlertsFor_(me) {
  const a = spJson_(spProps_().getProperty('SP_ALERTS'), null);
  return a && a.list ? a.list.map(function (x) { return { k: x.k, kind: x.kind, pg: x.pg, at: x.at, title: x.title, text: x.text, ref: x.ref }; }) : [];
}

/** Người nhận cảnh báo / bản tin: Script Property SP_ALERT_TO (tên PIC) hoặc RH_Users đang hoạt động thuộc Marketing + Admin ⇒ [{pic, email}]. */
function spAlertTo_() {
  const c = CacheService.getScriptCache();
  try { const hit = c.get('spa_to'); if (hit) return JSON.parse(hit); } catch (e) {}
  const want = spS_(spProps_().getProperty('SP_ALERT_TO')).split(',').map(spS_).filter(String), out = [];
  try {
    const us = SpreadsheetApp.openById(SP.MASTER_ID).getSheetByName('RH_Users');
    const V = us ? us.getRange(2, 1, Math.max(1, us.getLastRow() - 1), 12).getValues() : [];
    V.forEach(function (r) {
      const pic = spS_(r[1]); if (!pic || !(r[4] === '' || spTrue_(r[4]))) return;
      const ok = want.length ? want.indexOf(pic) >= 0 : (spTrue_(r[3]) || /marketing/i.test(spS_(r[10])));
      if (ok) out.push({ pic: pic, email: spMailAddr_(r[0]) });
    });
  } catch (e) {}
  try { c.put('spa_to', JSON.stringify(out), 3600); } catch (e) {}
  return out;
}
/** Email nhân sự MMH gửi tới đuôi @mani.inc (quy tắc chung 20/11/2026). */
function spMailAddr_(e) { const l = spLocal_(e); return l ? l + '@mani.inc' : ''; }

/** Ghi RH_Notify (Training Master) cho từng người nhận × từng mục. items = [{kind, title, text, url, ref}]. */
function spNotify_(to, items) {
  try {
    const book = SpreadsheetApp.openById(SP.MASTER_ID);
    let sh = book.getSheetByName('RH_Notify');
    const H = ['Id', 'At', 'To', 'App', 'Kind', 'Title', 'Text', 'Url', 'By', 'EventId', 'TaskId', 'SeenAt'];
    if (!sh) { sh = book.insertSheet('RH_Notify'); sh.getRange(1, 1, 1, H.length).setValues([H]).setFontWeight('bold'); sh.setFrozenRows(1); }
    const rows = [];
    to.forEach(function (u) { items.forEach(function (it) {
      rows.push(['N' + Utilities.getUuid().replace(/-/g, '').slice(0, 12), new Date(), u.pic, 'social', it.kind, spS_(it.title).slice(0, 300), spS_(it.text).slice(0, 900), it.url, 'MMH Social Pulse', '', spS_(it.ref).slice(0, 120), '']); }); });
    if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, H.length).setValues(rows);
    return true;
  } catch (e) { spLog_('notify', 'Lỗi', spMsg_(e)); return false; }
}
