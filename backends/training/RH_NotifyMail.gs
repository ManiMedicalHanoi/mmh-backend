/* ════════════════════════════════════════════════════════════════════
   RH_NotifyMail.gs — EMAIL SÁNG "CẬP NHẬT THẦU" (29/11/2026, HUB v3.56, người dùng: email thầu chỉ gửi từ mmh.notify)
   1 email / người / ngày làm việc = mọi thông báo thầu MỚI trong hộp RH_Notify kể từ lần gửi trước (cùng nội dung nút "Nhắc tôi"):
     · App "Theo dõi thầu"      — gói đang theo dõi: hệ thống tự cập nhật tiến độ (auto), có kết quả (result), nhắc mốc (remind), gói mới (news),
                                  tổng hợp tuần thứ Hai (week, thay email [Tender Map] cũ gửi từ mmh.product)
     · App "Thông tin thầu MANI" — trúng thầu MANI · NPP của MMH dự thầu / có kết quả · đang mời thầu có hàng MANI (địa bàn của người nhận)
     · App "Theo dõi gói thầu"   — tin mới của chủ đầu tư người nhận đăng ký theo dõi (thay email [Theo dõi gói thầu] cũ gửi từ mmh.product)
   Máy chủ KHÔNG gửi email: workflow GitHub "Theo dõi thầu — email sáng" (tender-digest.yml, tools/notify/tender_digest.py) đọc danh sách ở đây,
   gửi bằng hộp thư mmh.notify (SMTP), rồi gọi op=mark cho người đã gửi xong.
   API (key = 8 ký tự cuối Script ID, như fuKick): action rhNotifyMail
     op=list  [&force=1] [&pic=<PIC>] [&hours=n] [&testTo=<PIC>]  ⇒ { people:[{pic, email, items:[{at, app, kind, title, text, url}], more}], at }
              (đã gửi hôm nay ⇒ skip, trừ force / pic); mỗi người: mục mới hơn lần gửi trước (lần đầu: 24 giờ), tối đa RHNM.MAX mục
     op=mark  &pics=a,b &at=<at của op=list>  ⇒ ghi mốc đã gửi từng người (RHNM_LAST) + ngày đã gửi (RHNM_DAY)
     op=status ⇒ mốc từng người, lượt gửi cuối, lượt đánh thức cuối
   Đánh thức: rhnmTick_ trong trigger hwWarm — T2–T7, 07:20–10:30, sau khi nhắc việc sáng của Theo dõi thầu đã chạy (FK_DAY = hôm nay; quá 09:00 thì
   không chờ) ⇒ workflow_dispatch tender-digest.yml (token WT_GH_TOKEN, như RH_WtKick.gs), ≤ 3 lần / ngày, cách ≥ 30 phút; lịch cron của workflow là dự phòng.
   ════════════════════════════════════════════════════════════════════ */
var RHNM = {
  APPS: ['Theo dõi thầu', 'Thông tin thầu MANI', 'Theo dõi gói thầu'],
  FIRST_H: 24, CAP_H: 96, MAX: 40,
  WF: 'tender-digest.yml', FROM: '07:20', WAIT_TO: '09:00', TO: '10:30', TRIES: 3, GAP_MIN: 30
};
function rhnmKeyOk_(p) { var id = ''; try { id = ScriptApp.getScriptId(); } catch (e) {} return !!(p && id && String(p.key || '') === id.slice(-8)); }
function rhnmJ_(k, d) { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(k) || 'null') || d; } catch (e) { return d; } }
function rhnmNow_() { return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', "yyyy-MM-dd'T'HH:mm:ss"); }
function rhnmToday_() { return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function rhnmK_(pic) { return hubKeyV(pic); }

function apiRhNotifyMail(p) {
  if (!rhnmKeyOk_(p)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var op = hubNorm(p.op) || 'status', P = PropertiesService.getScriptProperties();
  if (op === 'mark') {
    var at = hubNorm(p.at) || rhnmNow_(), last = rhnmJ_('RHNM_LAST', {}), n = 0;
    hubNorm(p.pics).split(',').map(hubNorm).filter(String).forEach(function (pic) { last[rhnmK_(pic)] = at; n++; });
    P.setProperty('RHNM_LAST', JSON.stringify(last).slice(0, 9000));
    if (hubNorm(p.day) !== '0') P.setProperty('RHNM_DAY', rhnmToday_());
    P.setProperty('RHNM_SENT', JSON.stringify({ at: rhnmNow_(), cut: at, n: n, fail: hubNorm(p.fail).slice(0, 300) }));
    return { ok: true, marked: n };
  }
  if (op === 'list') return rhnmList_(p);
  return { ok: true, day: P.getProperty('RHNM_DAY') || '', last: rhnmJ_('RHNM_LAST', {}), sent: rhnmJ_('RHNM_SENT', null), kick: rhnmJ_('RHNM_KICK', null), wk: rhnmJ_('RHNM_WK', null) };
}

function rhnmList_(p) {
  var P = PropertiesService.getScriptProperties(), at = rhnmNow_(), only = hubNorm(p.pic), force = hubNorm(p.force) === '1' || !!only;
  if (!force && P.getProperty('RHNM_DAY') === rhnmToday_()) return { ok: true, skip: 'đã gửi hôm nay', at: at, people: [] };
  var last = rhnmJ_('RHNM_LAST', {}), now = Date.now(), hours = +p.hours || 0;
  var firstCut = new Date(now - (hours || RHNM.FIRST_H) * 3600e3), capCut = new Date(now - RHNM.CAP_H * 3600e3);
  var by = {};
  rhnRead_().forEach(function (n) {
    if (RHNM.APPS.indexOf(n.app) < 0 || !n.to || /^TEST/i.test(n.to)) return;
    if (only && !rhaSame(n.to, only)) return;
    var ref = hubNorm(p.ref);                                     // v1.1 — Gửi email ngay (Tender Map): chỉ các dòng của lần soát này; email sáng bỏ dòng snap
    if (ref ? String(n.url || '').indexOf('snap=' + ref) < 0 : n.kind === 'snap') return;
    var d = new Date(n.at); if (isNaN(d.getTime())) return;
    var k = rhnmK_(n.to), cut = hours ? firstCut : (last[k] ? new Date(last[k]) : firstCut);
    if (isNaN(cut.getTime()) || cut < capCut) cut = capCut;
    if (d <= cut && !ref) return;
    (by[k] = by[k] || { pic: n.to, items: [] }).items.push({ at: n.at, app: n.app, kind: n.kind, title: n.title, text: n.text, url: n.url });
  });
  var users = {}; rhUsers().forEach(function (u) { if (u.active) users[rhnmK_(u.pic)] = u; });
  var people = [], miss = [];
  Object.keys(by).forEach(function (k) {
    var g = by[k], u = users[k];
    if (!u) { miss.push(g.pic); return; }
    var L = g.items.sort(function (a, b) { return RHNM.APPS.indexOf(a.app) - RHNM.APPS.indexOf(b.app) || (a.at < b.at ? 1 : -1); });
    people.push({ pic: u.pic, email: mmhAddr_(u.lastEmail || (u.local + '@' + HUB.SEND_DOMAIN)), items: L.slice(0, RHNM.MAX), more: Math.max(0, L.length - RHNM.MAX) });
  });
  people.sort(function (a, b) { return a.pic < b.pic ? -1 : 1; });
  var out = { ok: true, at: at, people: people, miss: miss };
  var tt = hubNorm(p.testTo);   // gửi thử: email của người nhận thư thử (vd. Giang)
  if (tt) { var tu = users[rhnmK_(tt)]; out.test = tu ? { pic: tu.pic, email: mmhAddr_(tu.lastEmail || (tu.local + '@' + HUB.SEND_DOMAIN)) } : null; }
  return out;
}

/** hwWarm (5 phút / lần): đánh thức workflow email sáng đúng giờ */
function rhnmTick_() {
  var P = PropertiesService.getScriptProperties(), now = new Date(), today = rhnmToday_();
  var hm = Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'HH:mm'), dow = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'u');
  if (dow === 7 || hm < RHNM.FROM || hm > RHNM.TO) return null;
  if (P.getProperty('RHNM_DAY') === today) return null;
  if (P.getProperty('FK_DAY') !== today && hm < RHNM.WAIT_TO) return null;       // chờ nhắc việc sáng của Theo dõi thầu (RH_FuKick.gs) ghi xong
  var st = rhnmJ_('RHNM_KICK', {}); if (st.date !== today) st = { date: today, n: 0, t: 0 };
  if (st.n >= RHNM.TRIES || now.getTime() - (st.t || 0) < RHNM.GAP_MIN * 60e3) return null;
  var out = { at: Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm') };
  try {
    if (!wtkTok_()) out.skip = 'chưa có token GitHub (WT_GH_TOKEN)';
    else {
      var busy = 0;
      ['in_progress', 'queued'].forEach(function (s) { var g = wtkGh_('get', '/actions/workflows/' + RHNM.WF + '/runs?per_page=1&status=' + s); if (g.code === 200 && g.json) busy += +g.json.total_count || 0; });
      if (busy) out.skip = 'GitHub đang chạy một lượt';
      else { var d = wtkGh_('post', '/actions/workflows/' + RHNM.WF + '/dispatches', { ref: 'main', inputs: { mode: 'live' } }); out.kick = d.code; if (d.code !== 204) out.skip = 'không gọi được workflow (' + d.code + ')'; }
    }
  } catch (e) { out.skip = 'lỗi: ' + String(e.message || e).slice(0, 160); }
  st.n++; st.t = now.getTime(); st.last = out;
  P.setProperty('RHNM_KICK', JSON.stringify(st));
  return out;
}

/* ════════ v1.2 (11/12/2026) — ĐÁNH THỨC 2 EMAIL TUẦN đúng giờ (lịch cron GitHub trễ 8–15 giờ: tổng hợp NPP thứ Hai 07/12 chạy 15:46,
   tổng hợp gói có SP MANI thứ Sáu 04/12 chạy 01:55 sáng thứ Bảy). rhnmWkTick_ trong hwWarm: thứ Hai 07:31–11:00 ⇒ tender-npp-weekly.yml,
   thứ Sáu 17:07–20:30 ⇒ tender-weekly.yml (mode live); ≤ 2 lần / ngày / workflow, cách ≥ 75 phút — tuần đã gửi thì workflow tự bỏ qua.
   Lượt cron trễ ngoài khung giờ bị chính script chặn (tools/npp/notify_mail.py ▸ late_cron). Lượt cuối: Script Property RHNM_WK. ════════ */
var RHNM_WK = [
  { wf: 'tender-npp-weekly.yml', dow: 1, from: '07:31', to: '11:00', inputs: { mode: 'live', kind: 'weekly' } },
  { wf: 'tender-weekly.yml', dow: 5, from: '17:07', to: '20:30', inputs: { mode: 'live' } }
];
function rhnmWkTick_() {
  var now = new Date(), today = rhnmToday_();
  var hm = Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'HH:mm'), dow = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'u');
  var job = null; RHNM_WK.forEach(function (j) { if (j.dow === dow && hm >= j.from && hm <= j.to) job = j; });
  if (!job) return null;
  var P = PropertiesService.getScriptProperties(), st = rhnmJ_('RHNM_WK', {});
  if (st.date !== today || st.wf !== job.wf) st = { date: today, wf: job.wf, n: 0, t: 0 };
  if (st.n >= 2 || now.getTime() - (st.t || 0) < 75 * 60e3) return null;
  var out = { at: Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm'), wf: job.wf };
  try {
    if (!wtkTok_()) out.skip = 'chưa có token GitHub (WT_GH_TOKEN)';
    else {
      var busy = 0;
      ['in_progress', 'queued'].forEach(function (s) { var g = wtkGh_('get', '/actions/workflows/' + job.wf + '/runs?per_page=1&status=' + s); if (g.code === 200 && g.json) busy += +g.json.total_count || 0; });
      if (busy) out.skip = 'GitHub đang chạy một lượt';
      else { var d = wtkGh_('post', '/actions/workflows/' + job.wf + '/dispatches', { ref: 'main', inputs: job.inputs }); out.kick = d.code; if (d.code !== 204) out.skip = 'không gọi được workflow (' + d.code + ')'; }
    }
  } catch (e) { out.skip = 'lỗi: ' + String(e.message || e).slice(0, 160); }
  st.n++; st.t = now.getTime(); st.last = out;
  P.setProperty('RHNM_WK', JSON.stringify(st));
  return out;
}

/* ════════ v1.1 (30/11/2026) — GỬI EMAIL NGAY từ Tender Map (người dùng: theo dõi 1 bệnh viện / TTYT / tỉnh mới ⇒ email ngay tình hình thầu gần nhất)
   action rhNotifyNow {tk, ref}: tender-info wNotifyNow đã ghi các dòng RH_Notify (kind snap, url có snap=<ref>) cho người bấm ⇒ gọi workflow
   tender-digest.yml mode=now pic=<người bấm> ref=<ref> ⇒ 1 email từ mmh.notify (chỉ người bấm nhận). ≤ 1 lần / 60 giây / người, ≤ 30 lần / ngày / người. ════════ */
function apiRhNotifyNow(p) {
  var me = rhaActor(p);
  if (!me || !me.verified) return { ok: false, code: 'AUTH', error: 'Cần đăng nhập bằng email công ty.' };
  var ref = hubNorm(p.ref);
  if (!/^S[0-9a-f]{10}$/i.test(ref)) return { ok: false, error: 'Thiếu mã lần soát.' };
  var has = rhnRead_().some(function (n) { return rhaSame(n.to, me.pic) && String(n.url || '').indexOf('snap=' + ref) >= 0; });
  if (!has) return { ok: false, code: 'NOREF', error: 'Chưa thấy dữ liệu của lần soát này — thử lại sau ít giây.' };
  var P = PropertiesService.getScriptProperties(), st = rhnmJ_('RHNN_' + rhnmK_(me.pic), {}), today = rhnmToday_(), now = Date.now();
  if (st.d !== today) st = { d: today, n: 0, t: 0 };
  if (now - (st.t || 0) < 60e3) return { ok: false, code: 'WAIT', error: 'Vừa gửi xong — đợi 1 phút rồi bấm lại.' };
  if (st.n >= 30) return { ok: false, code: 'MAX', error: 'Hôm nay đã gửi 30 email — để mai gửi tiếp.' };
  if (!wtkTok_()) return { ok: false, error: 'Chưa có token GitHub để gửi email (WT_GH_TOKEN).' };
  var d = wtkGh_('post', '/actions/workflows/' + RHNM.WF + '/dispatches', { ref: 'main', inputs: { mode: 'now', pic: me.pic, ref: ref } });
  if (d.code !== 204) return { ok: false, error: 'Không gọi được dịch vụ gửi email (' + d.code + ').' };
  st.n++; st.t = now; P.setProperty('RHNN_' + rhnmK_(me.pic), JSON.stringify(st));
  return { ok: true, queued: true, pic: me.pic };
}
