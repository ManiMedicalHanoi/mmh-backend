/**
 * MMH SOCIAL PULSE — BÁO CÁO TUẦN (sáng thứ Hai) + BÁO CÁO THÁNG (sáng ngày 01) · v1.8 · 28/12/2026
 * (v0.9 06/12/2026: bản tin tuần do Claude viết. v1.2 người dùng yêu cầu: email thư thường trang trọng, không màu mè; số liệu thành bảng
 *  đơn giản, dưới bảng ghi ngắn các ý chính + phần cần chú ý; có email tuần và email tháng, không cần email ngày.)
 *
 * Lượt giờ (spHourly, 07–22h) ⇒ spWeeklyTick_:
 *   · thứ Hai từ 08:00 ⇒ tuần trước (thứ Hai → Chủ nhật) so với tuần liền trước   (1 lần / tuần, Script Property SP_WEEK_SENT = ngày gửi)
 *   · ngày 01 từ 08:30 ⇒ tháng trước so với tháng liền trước                         (1 lần / tháng, SP_MONTH_SENT = yyyy-MM của tháng báo cáo)
 * Số liệu tính trên máy chủ (spRptData_): trang, hoạt động đăng bài, hiệu quả bài (đánh giá so với các bài của chính trang 12 tháng —
 * cùng chữ với app: Rất thu hút · Thu hút · Thu hút vừa · Ít thu hút), tin nhắn khách hàng (chỉ số đếm + chủ đề, không tên khách), quảng cáo.
 * Claude Haiku 5.5 chỉ viết các Ý CHÍNH ngắn + việc nên làm từ bảng số. Không có khoá Claude / Claude lỗi ⇒ vẫn gửi email chỉ có bảng số.
 * Email (MMH_MailStyle.gs) qua HÀNG CHỜ mmh.notify (MMH_MailRelay.gs) + 1 dòng RH_Notify / người. Người nhận = spAlertTo_ (Marketing + Admin; SP_WEEK_TO đổi).
 * v1.3 (07/12/2026, người dùng): cột "Lượt xem TB / bài đăng kỳ này · 12 tháng" (trung bình, thay bài điển hình / mức thường); quảng cáo thêm
 *   tiếp cận · MIR · tần suất · CPM + nhận xét tự tính (spAdNotes_); CC Nguyen Ha; PDF đính kèm + lưu Drive qua Training Hub spArchive.
 * v1.8 (28/12/2026, người dùng: "sửa lỗi và gắn HTML"):
 *   ① lượt xem + tương tác kỳ trước = số ĐÃ GỬI trong báo cáo kỳ trước (bản chụp ở tab DIGESTS, khoá SNAP|week|<ngày đầu kỳ>) ⇒ so cùng độ tuổi bài;
 *      trước lấy số hiện tại ⇒ bài kỳ trước có thêm 1 tuần tích luỹ, kỳ này luôn bị "giảm". Chưa có bản chụp ⇒ ghi "—", không so.
 *   ② tin nhắn đếm theo NGÀY CỦA TỪNG TIN (spRptMsg_): cuộc trò chuyện chỉ thuộc kỳ khi khách có nhắn trong kỳ; số tin, thời gian trả lời cũng chỉ tính trong kỳ.
 *   ③ cuộc chưa được Claude gắn nhãn ⇒ phân loại theo quy tắc (spMsgRule_, giống app) ⇒ không sót khách có ý định mua.
 *   ④ Meta chốt ngày lúc 15:00 hôm sau (giờ VN) ⇒ sáng thứ Hai chưa có Chủ nhật: chỉ số trang so cùng số ngày ở cả 2 kỳ.
 *   ⑤ bài dưới 14 ngày không xếp loại Rất thu hút … Ít thu hút (so với bài đã đăng cả năm là không công bằng) ⇒ email tuần không có cột Đánh giá.
 *   ⑥ tóm tắt + việc cần xử lý lên đầu email; file HTML trực quan đính kèm (SP_WeeklyViz.gs ▸ spRptViz_).
 * Thử: spDiag op=week | op=month (dựng, KHÔNG gửi; &html=1 trả cả HTML) · op=weeksend | op=monthsend &to=<PIC> (gửi riêng 1 người, không đánh dấu).
 */
const SPW = { HOUR: 8, MHOUR: 8, MMIN: 30, APP: 'https://manimedicalhanoi.github.io/MMH-Social-Pulse/',
  // v1.3: PDF báo cáo lưu vào Drive qua Training Hub (action spArchive, RH_SpArchive.gs) — social không có quyền Drive
  HUB: 'https://script.google.com/macros/s/AKfycbwsX4cQEoH4LNlmcNfe8qWIM9K6EiDEXy7PjhP9bHY2citL6xHn5L1unsAlQJHyL9EP/exec', HUB_KEY: 'XIk_fdQ-',
  FM: { photo: 'Ảnh', album: 'Album ảnh', video: 'Video', link: 'Link', text: 'Chỉ chữ' },
  G: { sp: 'Sản phẩm', ev: 'Sự kiện, đào tạo', kh: 'Khác' },
  RATE_DAYS: 14,           // v1.8: bài đăng ≥ 14 ngày mới xếp loại
  HIST: 4,                 // số kỳ trong biểu đồ của file HTML
  VS: ['Rất thu hút', 'Thu hút', 'Thu hút vừa', 'Ít thu hút'] };

/** Người nhận báo cáo tuần / tháng: To nhóm Marketing VN · CC HOD + Admin (Script Property SP_RPT_TO = {"to":[PIC…],"cc":[PIC…]} để đổi).
 *  (trước dùng spAlertTo_ = phòng ban có chữ "marketing" ⇒ lẫn nhóm Thái, thiếu Marketing VN). Trả { to:[{pic,email}], cc:[…], miss:[PIC] }. */
function spRptTo_() {
  const cfg = spJson_(spProps_().getProperty('SP_RPT_TO'), null) || { to: ['Thuong', 'Minh Trang', 'Trang', 'Duc Anh'], cc: ['Nguyen Ha', 'Tuyen', 'Giang'] };   // v1.3: CC Giám đốc (người dùng yêu cầu 07/12/2026)
  const by = {}, out = { to: [], cc: [], miss: [] };
  try {
    const us = SpreadsheetApp.openById(SP.MASTER_ID).getSheetByName('RH_Users');
    (us ? us.getRange(2, 1, Math.max(1, us.getLastRow() - 1), 5).getValues() : []).forEach(function (r) {
      const pic = spS_(r[1]); if (pic && (r[4] === '' || spTrue_(r[4])) && !by[pic]) by[pic] = spMailAddr_(r[0]); });
  } catch (e) {}
  ['to', 'cc'].forEach(function (k) { (cfg[k] || []).forEach(function (pic) { if (by[pic]) out[k].push({ pic: pic, email: by[pic] }); else out.miss.push(pic); }); });
  return out;
}

function spDow_(day) { return new Date(day + 'T00:00:00Z').getUTCDay(); }     // 1 = thứ Hai
function spDdmm_(d) { return d.slice(8, 10) + '/' + d.slice(5, 7); }
function spDmy_(d) { return d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4); }

function spWeeklyTick_() {
  const P = spProps_(), today = spToday_(), now = new Date(), h = Number(Utilities.formatDate(now, SP.TZ, 'H')), mi = Number(Utilities.formatDate(now, SP.TZ, 'm'));
  let r = null;
  // gửi 1 lần theo hẹn (spDiag op=rptonce): { at: 'yyyy-MM-dd HH:mm', kinds: ['week','month'], done: [] }
  const once = spJson_(P.getProperty('SP_RPT_ONCE'), null);
  if (once && once.at && Utilities.formatDate(now, SP.TZ, 'yyyy-MM-dd HH:mm') >= once.at) {
    (once.kinds || []).forEach(function (k) { if ((once.done || []).indexOf(k) >= 0) return;
      const x = spWeeklySend_({ kind: k }); once.done = (once.done || []).concat(x.ok ? [k] : []);
      if (x.ok && k === 'week') P.setProperty('SP_WEEK_SENT', today);
      if (x.ok && k === 'month') P.setProperty('SP_MONTH_SENT', spRptRange_('month').from.slice(0, 7));
      spLog_(k === 'month' ? 'monthly' : 'weekly', x.ok ? 'OK' : 'Lỗi', (x.ok ? 'Hẹn gửi ' + once.at + ' · ' + x.subject + ' · ' + x.sent + ' người' : x.error)); r = x; });
    if ((once.kinds || []).every(function (k) { return (once.done || []).indexOf(k) >= 0; })) P.deleteProperty('SP_RPT_ONCE'); else P.setProperty('SP_RPT_ONCE', JSON.stringify(once));
  }
  if (spDow_(today) === 1 && h >= SPW.HOUR && spS_(P.getProperty('SP_WEEK_SENT')) !== today) {
    r = spWeeklySend_({ kind: 'week' });
    if (r.ok) P.setProperty('SP_WEEK_SENT', today);
    spLog_('weekly', r.ok ? 'OK' : 'Lỗi', r.ok ? 'Báo cáo tuần · gửi ' + r.sent + ' người' : r.error);
  }
  const lastM = spRptRange_('month').from.slice(0, 7);
  if (today.slice(8, 10) === '01' && (h > SPW.MHOUR || (h === SPW.MHOUR && mi >= SPW.MMIN)) && spS_(P.getProperty('SP_MONTH_SENT')) !== lastM) {
    r = spWeeklySend_({ kind: 'month' });
    if (r.ok) P.setProperty('SP_MONTH_SENT', lastM);
    spLog_('monthly', r.ok ? 'OK' : 'Lỗi', r.ok ? 'Báo cáo tháng ' + lastM + ' · gửi ' + r.sent + ' người' : r.error);
  }
  return r;
}

/** kỳ báo cáo: week = tuần trước (T2 → CN) so với tuần liền trước · month = tháng trước so với tháng liền trước */
function spRptRange_(kind) {
  const today = spToday_();
  if (kind === 'month') {
    const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7));
    const ym = function (yy, mm) { while (mm < 1) { mm += 12; yy--; } return yy + '-' + ('0' + mm).slice(-2); };
    const last = function (s) { const d = new Date(Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)), 0)); return s + '-' + ('0' + d.getUTCDate()).slice(-2); };
    const a = ym(y, m - 1), b = ym(y, m - 2);
    return { kind: 'month', from: a + '-01', to: last(a), pf: b + '-01', pt: last(b), label: 'tháng ' + a.slice(5, 7) + '/' + a.slice(0, 4), prevLabel: 'Tháng trước', curLabel: 'Tháng này' };
  }
  const dow = spDow_(today), mon = spDayAdd_(today, -((dow + 6) % 7) - 7), sun = spDayAdd_(mon, 6);
  return { kind: 'week', from: mon, to: sun, pf: spDayAdd_(mon, -7), pt: spDayAdd_(mon, -1), label: 'tuần ' + spDdmm_(mon) + ' - ' + spDmy_(sun), prevLabel: 'Tuần trước', curLabel: 'Tuần này' };
}

function spPctl_(a, q) { if (!a.length) return 0; const b = a.slice().sort(function (x, y) { return x - y; }), i = (b.length - 1) * q, lo = Math.floor(i); return b[lo] + (b[Math.min(lo + 1, b.length - 1)] - b[lo]) * (i - lo); }
function spMed_(a) { return spPctl_(a, 0.5); }

/** v1.8: 1 cuộc trò chuyện (dòng MSGS) trong khoảng [from, to] ⇒ null nếu khách không nhắn tin nào trong khoảng.
 *  { n: số tin khách, moi: nhắn lần đầu, rt: phút chờ câu trả lời đầu tiên trong khoảng | null, tp, p:[], asp:[], buy, call, s } */
function spRptMsg_(r, from, to) {
  const a = spDT_(r[3]).slice(0, 10), b = spDT_(r[4]).slice(0, 10);
  if (!a || b < from || a > to || spS_(r[15]) === 'spam') return null;
  const all = spJson_(spS_(r[12]), []) || [], inR = function (m) { const d = spS_(m[1]).slice(0, 10); return d >= from && d <= to; };
  const ms = all.filter(inR), n = ms.filter(function (m) { return m[0] === 'k'; }).length;
  if (!n) return null;
  let wait = '', rt = null;
  const T = function (x) { return new Date(spS_(x).replace(' ', 'T') + ':00+07:00').getTime(); };
  for (let i = 0; i < all.length && rt === null; i++) {
    if (all[i][0] === 'k') { if (!wait) wait = all[i]; }
    else if (wait) { if (inR(wait)) { const x = (T(all[i][1]) - T(wait[1])) / 60000; if (x >= 0) rt = Math.round(x); } wait = ''; }
  }
  const o = { n: n, moi: a >= from, rt: rt, tp: spS_(r[15]), p: [], asp: [], buy: false, call: false, s: '' };
  if (o.tp) {
    o.p = spS_(r[16]).split(',').filter(String); o.asp = spS_(r[27]).split(',').filter(String); o.call = spS_(r[19]) === 'x'; o.s = spS_(r[18]);
    o.buy = spRptBuy_(o.tp, o.asp, /\[SĐT\]/.test(spS_(r[12])));
  } else {                                    // chưa có nhãn Claude ⇒ quy tắc như app, chỉ đọc tin trong khoảng
    const rl = spMsgRule_(ms, spS_(r[1]));
    o.tp = rl.t; o.p = rl.p; o.asp = rl.asp; o.call = rl.need === 'cao'; o.buy = spRptBuy_(rl.t, rl.asp, rl.ph);
  }
  return o;
}
function spRptBuy_(tp, asp, ph) { return tp === 'mua' || tp === 'npp' || asp.indexOf('muahang') >= 0 || ((tp === 'gia' || asp.indexOf('gia') >= 0) && ph); }

/** v1.8: bản chụp số đã gửi { '<ngày đầu kỳ>': { v, e, pg: { <trang>: [v, e] } } } */
function spRptSnaps_(kind) {
  const out = {}, k = 'SNAP|' + kind + '|';
  spRead_('DIGESTS').forEach(function (r) { const id = spS_(r[0]); if (id.indexOf(k) === 0) { const o = spJson_(spS_(r[3]), null); if (o) out[id.slice(k.length)] = o; } });
  return out;
}
function spRptSnapSave_(R, data) {
  if (spRptSnaps_(R.kind)[R.from]) return false;       // giữ số của lần gửi đầu tiên
  const B = data.bai, pg = {}; Object.keys(B.theo_trang).forEach(function (id) { pg[id] = [B.theo_trang[id].luot_xem[0], B.theo_trang[id].tuong_tac[0]]; });
  spUpsert_('DIGESTS', [['SNAP|' + R.kind + '|' + R.from, 'Số đã gửi (để so kỳ sau)', R.from + ' đến ' + R.to, JSON.stringify({ v: B.luot_xem[0], e: B.tuong_tac[0], pg: pg }), '', spNow_()]]);
  return true;
}

/** v1.8: ≤ 4 kỳ (cũ ⇒ mới, cuối = kỳ này) cho biểu đồ. Lượt xem / tương tác kỳ cũ = bản chụp (chưa có ⇒ null); chỉ số khác không đổi theo thời gian ⇒ tính lại. */
function spRptHist_(R, data) {
  const MO = R.kind === 'month', L = [{ f: R.from, t: R.to }], snap = spRptSnaps_(R.kind), drop = data.trang_thieu || 0;
  while (L.length < SPW.HIST) { const t = spDayAdd_(L[0].f, -1); L.unshift({ f: MO ? t.slice(0, 8) + '01' : spDayAdd_(t, -6), t: t }); }
  const O = L.map(function (x) { return { nhan: MO ? x.f.slice(5, 7) + '/' + x.f.slice(0, 4) : spDdmm_(x.f), so_bai: 0, luot_xem: null, tuong_tac: null, theo_doi_moi: 0, khach_moi: 0, tra_loi_15p: null, chi_phi: 0, ket_qua: 0, _r: [], _d: 0 }; });
  const at = function (d) { for (let i = 0; i < L.length; i++) if (d >= L[i].f && d <= L[i].t) return i; return -1; };
  spRead_('POSTS').forEach(function (r) { const i = at(spDT_(r[3]).slice(0, 10)); if (i >= 0) O[i].so_bai++; });
  spRead_('PAGE_DAILY').forEach(function (r) { const d = spDay_(r[1]), i = at(d); if (i < 0 || !data.trang[spS_(r[2])]) return; O[i]._d++; if (d <= spDayAdd_(L[i].t, -drop)) O[i].theo_doi_moi += Number(r[5]) || 0; });
  spRead_('MSGS').forEach(function (r) { L.forEach(function (x, i) { const m = spRptMsg_(r, x.f, x.t); if (!m) return; if (m.moi) O[i].khach_moi++; if (m.rt !== null) O[i]._r.push(m.rt); }); });
  spRead_('ADS').forEach(function (r) { const i = at(spDay_(r[1])); if (i >= 0) { O[i].chi_phi += Number(r[5]) || 0; O[i].ket_qua += Number(r[13]) || 0; } });
  O.forEach(function (o, i) { const n = O.length - 1 - i;
    if (o._r.length) o.tra_loi_15p = Math.round(o._r.filter(function (x) { return x <= 15; }).length * 100 / o._r.length);
    if (!o._d) o.theo_doi_moi = null;
    if (n <= 1) { o.chi_phi = data.quang_cao.chi_phi_d[n]; o.ket_qua = data.quang_cao.ket_qua[n]; o.luot_xem = data.bai.luot_xem[n]; o.tuong_tac = data.bai.tuong_tac[n]; }
    else {
      if (snap[L[i].f]) { o.luot_xem = snap[L[i].f].v; o.tuong_tac = snap[L[i].f].e; }
      try { const x = spAdSum_({ from: L[i].f, to: L[i].t }); if (x && x.ok && x.camps && x.camps.length) { o.chi_phi = 0; o.ket_qua = 0; x.camps.forEach(function (c) { o.chi_phi += Number(c.sp) || 0; o.ket_qua += Number(c.n) || 0; }); } } catch (e) {}
    }
    delete o._r; delete o._d; });
  return O;
}

/** Số liệu kỳ [from, to] so với [pf, pt] — gọn, không tên khách. */
function spRptData_(R) {
  const from = R.from, to = R.to, pf = R.pf, pt = R.pt, PAGES = spCfg_().pages, ids = Object.keys(PAGES);
  const inR = function (d, a, b) { return d >= a && d <= b; }, k01 = function (d) { return inR(d, from, to) ? 0 : inR(d, pf, pt) ? 1 : -1; };
  const out = { ky: [from, to], ky_truoc: [pf, pt], trang: {}, bai: {}, quang_cao: {}, tin_nhan: {} };
  // trang
  ids.forEach(function (id) { out.trang[id] = { ten: PAGES[id], nguoi_xem: [0, 0], so_ngay: [0, 0], tuong_tac: [0, 0], theo_doi_moi: [0, 0], bo_theo_doi: [0, 0], theo_doi: 0 }; });
  const PD = spRead_('PAGE_DAILY');
  // v1.8: số ngày cuối kỳ Meta chưa trả ⇒ bỏ cùng số ngày đó ở kỳ trước
  let last = ''; PD.forEach(function (r) { const d = spDay_(r[1]); if (out.trang[spS_(r[2])] && inR(d, from, to) && Number(r[8]) > 0 && d > last) last = d; });
  out.trang_thieu = last ? Math.round((new Date(to + 'T12:00:00Z') - new Date(last + 'T12:00:00Z')) / 86400000) : 0; out.trang_den = last || to;
  const cut = [spDayAdd_(to, -out.trang_thieu), spDayAdd_(pt, -out.trang_thieu)];
  PD.forEach(function (r) { const d = spDay_(r[1]), x = out.trang[spS_(r[2])]; if (!x) return; const k = k01(d);
    if (k >= 0 && d <= cut[k]) { x.so_ngay[k]++; x.nguoi_xem[k] += Number(r[8]) || 0; x.tuong_tac[k] += Number(r[9]) || 0; x.theo_doi_moi[k] += Number(r[5]) || 0; x.bo_theo_doi[k] += Number(r[6]) || 0; }
    if (d <= to && Number(r[4]) > 0 && (!x._d || d > x._d)) { x._d = d; x.theo_doi = Number(r[4]); } });
  // v1.4: người xem trang là số người KHÁC NHAU mỗi ngày ⇒ không cộng các ngày (tháng 11/2026 cộng ra 693.530) ⇒ trung bình / ngày
  ids.forEach(function (id) { const x = out.trang[id]; delete x._d; x.nguoi_xem_tb_ngay = [0, 1].map(function (k) { return x.so_ngay[k] ? Math.round(x.nguoi_xem[k] / x.so_ngay[k]) : 0; }); delete x.nguoi_xem; delete x.so_ngay; });
  // bài
  const lab = {}; spRead_('AI_LABELS').forEach(function (r) { if (spS_(r[1]) === 'POSTS') lab[spS_(r[0])] = r; });
  const b365 = spDayAdd_(to, -365), base = {}, cur = [], prev = [];
  spRead_('POSTS').forEach(function (r) {
    const d = spDT_(r[3]), d10 = d.slice(0, 10), pg = spS_(r[1]), v = spPostViews_(r), e = (Number(r[9]) || 0) + (Number(r[10]) || 0) + (Number(r[11]) || 0);
    if (d10 > b365 && d10 <= to && v > 0) { const B = base[pg] || (base[pg] = { v: [], er: [] }); B.v.push(v); if (v >= 50) B.er.push(e / v); }
    const k = k01(d10); if (k < 0) return;
    const md = spJson_(spS_(r[18]), {}) || {}, lb = lab[spS_(r[0])];
    const o = { id: spS_(r[0]), pg: pg, d: d, v: v, e: e, m: spS_(r[5]).replace(/\s+/g, ' ').slice(0, 220), fm: md.t || 'text', ad: Number(r[19]) || 0,
      g: lb ? spS_(lb[2]) : '', sp: lb ? spS_(lb[3]) : '', s: lb ? spS_(lb[7]) : '' };
    (k ? prev : cur).push(o);
  });
  const bandOf = function (a) { return a.length >= 6 ? [spPctl_(a, 0.25), spPctl_(a, 0.5), spPctl_(a, 0.75)] : null; };
  const BD = {}; Object.keys(base).forEach(function (pg) { BD[pg] = { v: bandOf(base[pg].v), er: bandOf(base[pg].er) }; });
  const rateTo = spDayAdd_(spToday_(), -SPW.RATE_DAYS);
  const vd = function (x) { if (x.d.slice(0, 10) > rateTo) return ''; const b = BD[x.pg] && BD[x.pg].v; if (!b || !x.v) return ''; return x.v >= b[2] ? SPW.VS[0] : x.v >= b[1] ? SPW.VS[1] : x.v >= b[0] ? SPW.VS[2] : SPW.VS[3]; };
  const S = function (a, f) { return a.reduce(function (s, x) { return s + f(x); }, 0); }, cnt = function (a, f) { const o = {}; a.forEach(function (x) { const k = f(x); if (k) o[k] = (o[k] || 0) + 1; }); return o; };
  out.bai = { so_bai: [cur.length, prev.length], luot_xem: [S(cur, function (x) { return x.v; }), S(prev, function (x) { return x.v; })], tuong_tac: [S(cur, function (x) { return x.e; }), S(prev, function (x) { return x.e; })],
    co_quang_cao: [cur.filter(function (x) { return x.ad > 0; }).length, prev.filter(function (x) { return x.ad > 0; }).length],
    theo_trang: {}, theo_hinh_thuc: cnt(cur, function (x) { return SPW.FM[x.fm] || 'Khác'; }), theo_chu_de: cnt(cur, function (x) { return SPW.G[x.g] || ''; }),
    danh_gia: cnt(cur, vd), luot_xem_tb_bai_12_thang: {} };
  ids.forEach(function (id) { const c = cur.filter(function (x) { return x.pg === id; }), p = prev.filter(function (x) { return x.pg === id; });
    out.bai.theo_trang[id] = { so_bai: [c.length, p.length], luot_xem: [S(c, function (x) { return x.v; }), S(p, function (x) { return x.v; })], tuong_tac: [S(c, function (x) { return x.e; }), S(p, function (x) { return x.e; })],
      luot_xem_tb_bai: c.length ? Math.round(S(c, function (x) { return x.v; }) / c.length) : 0 };
    if (base[id] && base[id].v.length) out.bai.luot_xem_tb_bai_12_thang[id] = Math.round(base[id].v.reduce(function (a, b) { return a + b; }, 0) / base[id].v.length); });
  // v1.8: lượt xem + tương tác kỳ trước = số đã gửi (cùng độ tuổi bài); chưa có bản chụp ⇒ null
  const sn = spRptSnaps_(R.kind)[pf] || null, cu0 = prev.length ? null : 0;
  out.bai.luot_xem[1] = sn ? sn.v : cu0; out.bai.tuong_tac[1] = sn ? sn.e : cu0;
  ids.forEach(function (id) { const t = out.bai.theo_trang[id], g = sn && sn.pg && sn.pg[id], z = t.so_bai[1] ? null : 0; t.luot_xem[1] = g ? g[0] : z; t.tuong_tac[1] = g ? g[1] : z; });
  out.bai.top = cur.slice().sort(function (a, b) { return b.v - a.v; }).slice(0, R.kind === 'month' ? 8 : 5).map(function (x) {
    return { ngay: spDdmm_(x.d), trang: (PAGES[x.pg] || '').replace('MANI ', ''), noi_dung: x.s || x.m, luot_xem: x.v, ty_le_tuong_tac: x.v ? Math.round(x.e / x.v * 1000) / 10 : 0,
      danh_gia: vd(x), quang_cao: x.ad > 0, chu_de: SPW.G[x.g] || '', san_pham: x.sp.split(',').filter(String).map(function (c) { return SPMS.PRODS[c] || c; }).join(', ') }; });
  out.bai.it_thu_hut = cur.filter(function (x) { return vd(x) === SPW.VS[3]; }).length;
  out.bai.ngay_khong_dang = (function () { if (R.kind !== 'week') return null; const dd = {}; cur.forEach(function (x) { dd[x.d.slice(0, 10)] = 1; }); let n = 0;
    for (let d = from; d <= to; d = spDayAdd_(d, 1)) if (!dd[d] && spDow_(d) !== 0) n++; return n; })();
  // quảng cáo
  const camp = {}, A = { sp: [0, 0], n: [0, 0], cl: [0, 0], im: [0, 0] };
  spRead_('ADS').forEach(function (r) { const k = k01(spDay_(r[1])); if (k < 0) return;
    A.sp[k] += Number(r[5]) || 0; A.n[k] += Number(r[13]) || 0; A.cl[k] += Number(r[10]) || 0; A.im[k] += Number(r[8]) || 0;
    if (!k) { const c = camp[spS_(r[3])] || (camp[spS_(r[3])] = { ten: spS_(r[4]), chi_phi: 0, ket_qua: 0, loai: spS_(r[14]) }); c.chi_phi += Number(r[5]) || 0; c.ket_qua += Number(r[13]) || 0; } });
  out.quang_cao = { chi_phi_d: A.sp, ket_qua: A.n, nhap: A.cl, hien_thi: A.im, tiep_can: [null, null], mir: [null, null], tan_suat: [null, null],
    chien_dich: Object.keys(camp).map(function (k) { return camp[k]; }).filter(function (c) { return c.chi_phi > 0; }).sort(function (a, b) { return b.chi_phi - a.chi_phi; }).slice(0, 6) };
  // v1.3: tiếp cận / tần suất / MIR (Kết quả ÷ Tiếp cận, định nghĩa KPI C17) phải lấy CẢ KHOẢNG từ Meta (cộng ngày sẽ đếm trùng người) ⇒ spAdSum_
  try {
    const QQ = out.quang_cao, sums = [spAdSum_({ from: from, to: to }), spAdSum_({ from: pf, to: pt })];
    sums.forEach(function (x, k) { if (!x || !x.ok || !x.acct || !x.acct.length) return;
      const t = x.acct.reduce(function (o, a) { o.sp += a.sp; o.re += a.re; o.im += a.im; o.cl += a.cl; o.n += a.n; return o; }, { sp: 0, re: 0, im: 0, cl: 0, n: 0 });
      // kết quả = cộng theo CHIẾN DỊCH (cấp tài khoản Meta không có "kết quả" chung ⇒ đếm sai loại hành động); tiếp cận = cấp tài khoản (không trùng người)
      if (x.camps && x.camps.length) t.n = x.camps.reduce(function (s0, c) { return s0 + (Number(c.n) || 0); }, 0);
      QQ.chi_phi_d[k] = t.sp; QQ.ket_qua[k] = t.n; QQ.nhap[k] = t.cl; QQ.hien_thi[k] = t.im; QQ.tiep_can[k] = t.re;
      QQ.mir[k] = t.re ? Math.round(t.n / t.re * 10000) / 100 : null; QQ.tan_suat[k] = t.re ? Math.round(t.im / t.re * 100) / 100 : null; });
    if (sums[0] && sums[0].ok && sums[0].camps) QQ.chien_dich = sums[0].camps.filter(function (c) { return c.sp > 0; }).sort(function (a, b) { return b.sp - a.sp; }).slice(0, 8).map(function (c) {
      return { ten: c.name, chi_phi: c.sp, ket_qua: c.n, tiep_can: c.re, mir: c.re ? Math.round(c.n / c.re * 10000) / 100 : null, tan_suat: c.fq ? Math.round(c.fq * 100) / 100 : null, loai: c.type || '', muc_tieu: c.obj || '' }; });
  } catch (e) { out.quang_cao.loi_meta = spMsg_(e); }
  out.quang_cao.nhan_xet = spAdNotes_(out.quang_cao);
  // tin nhắn
  const M = { cuoc: [0, 0], khach: [0, 0], khach_moi: [0, 0], tin_khach: [0, 0], quan_tam_mua: [0, 0], nen_goi_lai: [0, 0], phan_hoi_dau_phut: [null, null], tra_loi_15p: [null, null],
    dang_cho_tra_loi: 0, cho_quan_tam_mua: 0, chu_de: {}, san_pham: {}, khia_canh: {}, khieu_nai: 0, tom_tat_quan_tam: [] };
  const rt = [[], []], cu = [{}, {}], w7 = spDayAdd_(spToday_(), -7);
  spRead_('MSGS').forEach(function (r) {
    [[from, to, 0], [pf, pt, 1]].forEach(function (w) { const o = spRptMsg_(r, w[0], w[1]), k = w[2]; if (!o) return;
      M.cuoc[k]++; cu[k][spS_(r[11]) || spS_(r[0])] = 1; if (o.moi) M.khach_moi[k]++; M.tin_khach[k] += o.n;
      if (o.buy) M.quan_tam_mua[k]++; if (o.call) M.nen_goi_lai[k]++;
      if (o.rt !== null) rt[k].push(o.rt);
      if (!k) { const t = SPMS.TOPICS[o.tp]; if (t && o.tp !== 'khac') M.chu_de[t] = (M.chu_de[t] || 0) + 1; if (o.tp === 'kn') M.khieu_nai++;
        o.p.forEach(function (c) { const n = SPMS.PRODS[c] || c; M.san_pham[n] = (M.san_pham[n] || 0) + 1; });
        o.asp.forEach(function (c) { const n = SPMS.ASPECTS[c] || c; M.khia_canh[n] = (M.khia_canh[n] || 0) + 1; });
        if (o.buy && o.s && M.tom_tat_quan_tam.length < 6) M.tom_tat_quan_tam.push(o.s.slice(0, 160)); } });
    if (spS_(r[10]) === 'x' && spS_(r[15]) !== 'hop' && spDT_(r[4]).slice(0, 10) >= w7) {   // chỉ cuộc có tin trong 7 ngày gần nhất
      const o = spRptMsg_(r, w7, spToday_()); if (o) { M.dang_cho_tra_loi++; if (o.buy) M.cho_quan_tam_mua++; } }
  });
  [0, 1].forEach(function (k) { M.khach[k] = Object.keys(cu[k]).length;
    if (rt[k].length) { M.phan_hoi_dau_phut[k] = Math.round(spMed_(rt[k])); M.tra_loi_15p[k] = Math.round(rt[k].filter(function (x) { return x <= 15; }).length * 100 / rt[k].length); } });
  out.tin_nhan = M;
  // cảnh báo đang mở (SP_Alert.gs)
  const al = spJson_(spProps_().getProperty('SP_ALERTS'), null);
  out.canh_bao = al && al.list ? al.list.slice(0, 6).map(function (x) { return x.title + (x.text ? ': ' + x.text : ''); }) : [];
  return out;
}

/** v1.3: nhận xét quảng cáo tự tính (không cần Claude): MIR so kỳ trước, chiến dịch hiệu quả nhất / kém nhất theo chi phí / kết quả, tần suất cao. */
function spAdNotes_(Q) {
  const nf = function (n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }, pc = function (x) { return String(x).replace('.', ',') + '%'; };
  const out = [], tot = Q.chi_phi_d[0] || 0, C = Q.chien_dich || [];
  if (!tot) return out;
  if (Q.mir[0] != null) out.push('MIR (kết quả ÷ người tiếp cận) cả kỳ: ' + pc(Q.mir[0]) + (Q.mir[1] != null ? ', kỳ trước ' + pc(Q.mir[1]) + (Q.mir[0] > Q.mir[1] ? ' (tốt hơn)' : Q.mir[0] < Q.mir[1] ? ' (giảm)' : '') : '') + '.');
  const ok = C.filter(function (c) { return c.ket_qua >= 10; }).sort(function (a, b) { return a.chi_phi / a.ket_qua - b.chi_phi / b.ket_qua; });
  if (ok.length) { const b = ok[0]; out.push('Chi phí / kết quả thấp nhất: "' + b.ten + '" ' + nf(b.chi_phi / b.ket_qua) + ' đ / kết quả' + (b.mir != null ? ', MIR ' + pc(b.mir) : '') + '.'); }
  const big = C.filter(function (c) { return c.chi_phi >= tot * 0.1; });
  const zero = big.filter(function (c) { return !c.ket_qua; });
  zero.forEach(function (c) { out.push('Chiến dịch "' + c.ten + '" chi ' + nf(c.chi_phi) + ' đ nhưng chưa ghi nhận kết quả, cần kiểm tra mục tiêu / nội dung.'); });
  const avg = Q.ket_qua[0] ? tot / Q.ket_qua[0] : 0;
  big.filter(function (c) { return c.ket_qua && avg && c.chi_phi / c.ket_qua > avg * 1.5 && (!ok.length || c !== ok[0]); }).slice(0, 2).forEach(function (c) {
    out.push('Chiến dịch "' + c.ten + '" có chi phí / kết quả ' + nf(c.chi_phi / c.ket_qua) + ' đ, cao gấp ' + String(Math.round(c.chi_phi / c.ket_qua / avg * 10) / 10).replace('.', ',') + ' lần mức chung (' + nf(avg) + ' đ).'); });
  C.filter(function (c) { return c.tan_suat != null && c.tan_suat > 3; }).slice(0, 2).forEach(function (c) {
    out.push('Chiến dịch "' + c.ten + '" có tần suất ' + String(c.tan_suat).replace('.', ',') + ' lần / người (trên 3), khán giả dễ nhàm, nên mở rộng tệp hoặc đổi nội dung.'); });
  return out;
}

const SPR_SYS = [
  'Bạn là chuyên viên phân tích marketing của MANI Medical Hanoi (MMH), nhà phân phối dụng cụ nha khoa, nhãn khoa, ngoại khoa hãng MANI (Nhật Bản) tại Việt Nam.',
  'Bạn nhận bảng số của 2 trang Facebook MANI Dental và MANI Ophthalmic trong một kỳ báo cáo (tuần hoặc tháng), mỗi số dạng [kỳ này, kỳ trước].',
  'Nhiệm vụ: viết phần Ý CHÍNH cho email báo cáo gửi nhóm Marketing, thật ngắn gọn, văn phong trang trọng, khách quan.',
  '- headline: 1 câu tóm tắt cả kỳ (≤ 30 từ), có số.',
  '- points: 3 đến 5 ý chính, mỗi ý 1 câu (≤ 35 từ), có số cụ thể từ bảng; kind = tot (điểm tốt) | xau (chưa tốt) | chu_y (cần chú ý); area = bai | quang_cao | tin_nhan | trang; title = 3 đến 6 từ.',
  '- actions: 1 đến 3 việc nên làm kỳ tới, mỗi việc 1 câu ngắn, cụ thể.',
  'Quy tắc: chỉ dùng số có trong dữ liệu, không bịa; không lặp lại toàn bộ bảng số; không dùng từ "trung vị", "bài điển hình", "mức thường" (dùng "lượt xem trung bình / bài");',
  'người trả lời tin nhắn gọi là "nhân viên"; không dùng emoji, không dùng dấu gạch ngang dài; số viết kiểu Việt Nam (1.234; 12,5%).',
  'luot_xem và tuong_tac kỳ trước là số tại thời điểm gửi báo cáo kỳ trước (cùng độ tuổi bài); null = chưa có số để so, không được suy ra tăng hay giảm. Chỉ số trang tính đến ngày trang_den.',
  'Cách hiểu số: phan_hoi_dau_phut = thời gian trả lời lần đầu trong kỳ của cuộc trò chuyện điển hình, 0 = dưới 1 phút (thường là tin trả lời tự động), KHÔNG phải "không trả lời"; tra_loi_15p = % cuộc trò chuyện được trả lời trong 15 phút.',
  'Quảng cáo: mir = Kết quả ÷ Tiếp cận (%, KPI MIR của MMH), tan_suat = số lần hiển thị / người; nếu có chi phí quảng cáo thì PHẢI có ít nhất 1 ý area = quang_cao nhận xét MIR, chi phí / kết quả hoặc chiến dịch nổi bật.',
  'luot_xem_tb_bai = lượt xem trung bình / bài của kỳ này theo trang; luot_xem_tb_bai_12_thang = lượt xem trung bình / bài 12 tháng (để so).',
  'quan_tam_mua = khách hỏi mua / nơi mua, hoặc hỏi giá và để lại số điện thoại (khách 4 đến 5 sao). Chỉ số tăng hoặc cải thiện ⇒ kind tot; giảm hoặc kém ⇒ xau; cần theo dõi ⇒ chu_y.'
].join('\n');

/** opt.kind = week | month · opt.to = [{pic,email}] gửi riêng (thử) · opt.dry = chỉ dựng. Trả { ok, sent, subject, html?, dg }. */
function spWeeklySend_(opt) {
  opt = opt || {};
  const R = spRptRange_(opt.kind === 'month' ? 'month' : 'week'), data = spRptData_(R), hist = spRptHist_(R, data), MO = R.kind === 'month';
  let dg = { headline: '', points: [], actions: [] }, aiErr = '';
  if (spS_(spProps_().getProperty('SP_CLAUDE_KEY')) && spAiOn_()) {     // v1.4: công tắc tắt ⇒ báo cáo chỉ có bảng số
    const res = spClaudeCall_(SPR_SYS, spDgSchema_(), (MO ? 'BÁO CÁO THÁNG' : 'BÁO CÁO TUẦN') + ' · ' + R.label + ' (' + R.from + ' đến ' + R.to + '), so với kỳ trước ' + R.pf + ' đến ' + R.pt +
      '. Trang theo mã: ' + JSON.stringify(spCfg_().pages) + '.\nDữ liệu (JSON):\n' + JSON.stringify(data).slice(0, 40000), 4000, 'medium');
    if (res.error) aiErr = res.error;
    else { const o = res.o || {}, cl = function (s) { return spClean_(s, 400); };
      dg = { headline: cl(o.headline), points: (o.points || []).slice(0, 5).map(function (x) { return { kind: x.kind, title: cl(x.title), text: cl(x.text) }; }), actions: (o.actions || []).slice(0, 3).map(cl) }; }
  }
  let html = spRptHtml_(R, data, dg, null, hist);
  // gửi thử (opt.to) ⇒ tiêu đề + tên file riêng: spArchive thay file cùng tên, không được đè bản lưu của báo cáo đã gửi
  const subject = (opt.to ? '[Gửi thử] ' : '') + 'MMH Social Pulse · Báo cáo ' + (MO ? 'tháng ' + R.from.slice(5, 7) + '/' + R.from.slice(0, 4) : 'tuần ' + spDdmm_(R.from) + ' - ' + spDmy_(R.to));
  // v1.3: bản PDF (từ chính nội dung email) đính kèm + lưu Drive làm record (Training Hub spArchive)
  const fname = R.to.replace(/-/g, '') + '_MMH_Social_Pulse_Bao_cao_' + (MO ? 'thang_' + R.from.slice(5, 7) + '-' + R.from.slice(0, 4) : 'tuan_' + spDdmm_(R.from).replace('/', '.') + '-' + spDmy_(R.to).replace(/\//g, '.')) + (opt.to ? '_GUI_THU' : '') + '.pdf';
  let pdf = null, arch = null, viz = null, vizHtml = '';
  // v1.8: file HTML trực quan; lỗi ⇒ vẫn gửi email như cũ
  try { vizHtml = spRptViz_(R, data, hist, dg); if (!opt.dry) viz = Utilities.newBlob(vizHtml, 'text/html', fname.replace(/\.pdf$/, '.html')); } catch (e) { viz = null; aiErr = (aiErr ? aiErr + ' · ' : '') + 'HTML: ' + spMsg_(e); }
  if (!opt.dry || opt.pdf) {
    try { pdf = Utilities.newBlob(spRptPdfHtml_(html), 'text/html', fname.replace(/\.pdf$/, '.html')).getAs('application/pdf').setName(fname); } catch (e) { pdf = null; aiErr = (aiErr ? aiErr + ' · ' : '') + 'PDF: ' + spMsg_(e); }
  }
  if (opt.dry) return { ok: true, sent: 0, subject: subject, html: html, viz: vizHtml, dg: dg, aiErr: aiErr, data: data, hist: hist, pdfKb: pdf ? Math.round(pdf.getBytes().length / 1024) : 0 };
  if (pdf) arch = spRptArchive_(R.kind, pdf);
  if (arch && arch.url) html = spRptHtml_(R, data, dg, arch, hist);
  const RT = opt.to ? { to: opt.to, cc: [] } : spRptTo_(), to = RT.to.concat(RT.cc);
  if (!RT.to.length) return { ok: false, error: 'Không có người nhận' };
  const ad = function (L) { return L.map(function (u) { return u.email; }).filter(String).join(','); }, emails = to.map(function (u) { return u.email; }).filter(String);
  const put = emails.length && mmhRelayPut_({ to: ad(RT.to), cc: ad(RT.cc), subject: subject, htmlBody: html, name: 'MMH Social Pulse', attachments: [viz, pdf].filter(Boolean) }, MO ? 'social-month' : 'social-week');
  if (!put) return { ok: false, error: 'Chưa xếp được email vào hàng chờ mmh.notify' };
  if (!opt.to) { try { spRptSnapSave_(R, data); } catch (e) {} }     // gửi thử không ghi bản chụp
  spNotify_(to, [{ kind: MO ? 'month' : 'week', title: 'Báo cáo ' + R.label, text: dg.headline || 'Số liệu ' + R.label + ' của 2 trang MANI Dental và MANI Ophthalmic.', url: SPW.APP + '#v=sum', ref: R.kind + '|' + R.from }]);
  try { spUpsert_('DIGESTS', [[spHash_(R.kind + R.from + spNow_()), MO ? 'Báo cáo tháng' : 'Báo cáo tuần', R.from + ' đến ' + R.to, JSON.stringify(dg).slice(0, 45000), emails.length + ' người', spNow_()]]); } catch (e) {}
  return { ok: true, sent: emails.length, subject: subject, dg: dg, aiErr: aiErr, pdf: pdf ? fname : '', viz: viz ? Math.round(vizHtml.length / 1024) : 0, archive: arch };
}

/** v1.3: gửi PDF sang Training Hub (có quyền Drive) ⇒ thư mục "MMH Social Pulse · Báo cáo" ▸ Báo cáo tuần | tháng. Trả { url, folder } hoặc { error }. */
function spRptArchive_(kind, pdf) {
  try {
    const r = UrlFetchApp.fetch(SPW.HUB, { method: 'post', muteHttpExceptions: true, followRedirects: true,
      payload: { action: 'spArchive', key: SPW.HUB_KEY, kind: kind, name: pdf.getName(), b64: Utilities.base64Encode(pdf.getBytes()) } });
    const o = spJson_(r.getContentText(), null);
    if (o && o.ok) return { url: o.url, folder: o.folder, sub: o.sub };
    return { error: (o && (o.error || o.code)) || ('HTTP ' + r.getResponseCode()) };
  } catch (e) { return { error: spMsg_(e) }; }
}

/** Email thư thường (Style MMH_MailStyle): bảng số đơn giản, không tô màu; dưới bảng = ý chính + cần chú ý. */
function spRptHtml_(R, data, dg, arch, hist) {
  const MO = R.kind === 'month', PAGES = spCfg_().pages, ids = Object.keys(PAGES), sn = function (id) { return (PAGES[id] || id).replace('MANI ', ''); };
  const nf = function (n) { return n == null ? '—' : String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  const pc = function (x, d) { return x == null ? '—' : String(Math.round(x * Math.pow(10, d || 0)) / Math.pow(10, d || 0)).replace('.', ',') + '%'; };
  const ch = function (a) { const c = spzCh_(a[0], a[1]); return !c.t ? '—' : !c.s ? '0%' : (c.s > 0 ? '▲ ' : '▼ ') + c.t.replace(/^(tăng|giảm) /, ''); };
  const pp = function (a) { if (a[0] == null || a[1] == null) return '—'; const x = a[0] - a[1]; return x === 0 ? '0 điểm %' : (x > 0 ? '▲ ' : '▼ ') + Math.abs(x) + ' điểm %'; };
  const row = function (lb, a, f, cmp) { f = f || nf; return [lb, f(a[0]), f(a[1]), (cmp || ch)(a)]; };
  const er = function (e, v) { return v ? e / v * 100 : null; };
  const B = data.bai, Q = data.quang_cao, M = data.tin_nhan, T = data.trang;
  const H = ['Chỉ số', R.curLabel, R.prevLabel, 'Thay đổi'], W = { w: [280, 130, 130, 160], bold: true, center: [1, 2, 3] };
  const sumPg = function (k) { return [0, 1].map(function (i) { return ids.reduce(function (s, id) { return s + T[id][k][i]; }, 0); }); };
  const top = function (o, n) { return Object.keys(o).map(function (k) { return [k, o[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, n || 5); };
  const lst = function (o, n) { const t = top(o, n); return t.length ? t.map(function (x) { return mstE_(x[0]) + ' (' + x[1] + ')'; }).join(', ') : ''; };
  let n = 0; const sec = function (t) { n++; return mstH_(n + '. ' + t); };
  const blocks = [mstP_('Dear team Marketing,'),
    mstP_('Hệ thống MMH Social Pulse xin gửi báo cáo ' + mstE_(R.label) + (MO ? ' (' + spDmy_(R.from) + ' - ' + spDmy_(R.to) + ')' : '') + ' của 2 trang Facebook MANI Dental và MANI Ophthalmic, so với ' + (MO ? 'tháng' : 'tuần') + ' trước, như sau:')];
  // 1. tóm tắt + việc cần xử lý (v1.8: lên đầu)
  const todo = spRptTodo_(data, dg), td = data.trang_thieu ? ' (đến ' + spDdmm_(data.trang_den) + ')' : '';
  blocks.push(sec('TÓM TẮT'), mstP_(mstE_(spRptLead_(R, data, hist))), mstSub_('Cần xử lý', 'warn'), todo.length ? mstUl_(todo) : mstP_('Không có việc tồn đọng trong kỳ này.'));
  // 2. tổng quan
  blocks.push(sec('TỔNG QUAN'), mstTable_(H, [
    row('Bài đăng', B.so_bai), row('Tổng lượt xem các bài', B.luot_xem), row('Tương tác với bài (cảm xúc, bình luận, chia sẻ)', B.tuong_tac),
    row('Tỷ lệ tương tác', [er(B.tuong_tac[0], B.luot_xem[0]), er(B.tuong_tac[1], B.luot_xem[1])], function (x) { return pc(x, 1); }, function (a) { return a[0] == null || a[1] == null ? '—' : (function () { const r1 = function (v) { return Math.round(v * 10); }, x = (r1(a[0]) - r1(a[1])) / 10; return x === 0 ? '0 điểm %' : (x > 0 ? '▲ ' : '▼ ') + String(Math.abs(x)).replace('.', ',') + ' điểm %'; })(); }),
    row('Người xem trang trung bình / ngày' + td, sumPg('nguoi_xem_tb_ngay')), row('Người theo dõi mới' + td, sumPg('theo_doi_moi')),
    row('Cuộc trò chuyện với khách', M.cuoc), row('Khách có ý định mua (4 đến 5 sao)', M.quan_tam_mua), row('Chi phí quảng cáo (đ)', Q.chi_phi_d)], W));
  // 3. hoạt động đăng bài
  const tp = B.theo_trang;
  blocks.push(sec('HOẠT ĐỘNG ĐĂNG BÀI'), mstTable_(['Trang', 'Số bài', R.prevLabel, 'Người theo dõi (mới trong kỳ)'], ids.map(function (id) {
    return [sn(id), nf(tp[id].so_bai[0]), nf(tp[id].so_bai[1]), nf(T[id].theo_doi) + (T[id].theo_doi_moi[0] ? ' (+' + nf(T[id].theo_doi_moi[0]) + ')' : '')]; }), { w: [220, 140, 140, 200], bold: true, center: [1, 2, 3] }));
  const act = [];
  if (Object.keys(B.theo_chu_de).length) act.push('Theo chủ đề: ' + lst(B.theo_chu_de, 3) + '.');
  if (Object.keys(B.theo_hinh_thuc).length) act.push('Theo hình thức: ' + lst(B.theo_hinh_thuc, 5) + '.');
  act.push('Bài có chạy quảng cáo: ' + B.co_quang_cao[0] + ' / ' + B.so_bai[0] + ' bài.');
  if (B.ngay_khong_dang != null) act.push('Số ngày làm việc không có bài mới (T2 - T7): ' + B.ngay_khong_dang + '.');
  blocks.push(mstUl_(act.map(function (x) { return x.replace(/^([^:]+):/, '<b>$1:</b>'); })));
  // 4. hiệu quả bài đăng
  const kyN = MO ? 'tháng này' : 'tuần này';
  blocks.push(sec('HIỆU QUẢ BÀI ĐĂNG'), mstTable_(['Trang', 'Tổng lượt xem các bài', 'Thay đổi', 'Tỷ lệ tương tác', 'Lượt xem TB / bài đăng ' + kyN, 'Lượt xem TB / bài đăng 12 tháng'], ids.map(function (id) {
    const x = tp[id], m12 = B.luot_xem_tb_bai_12_thang[id]; return [sn(id), nf(x.luot_xem[0]), ch(x.luot_xem), pc(er(x.tuong_tac[0], x.luot_xem[0]), 1), x.so_bai[0] ? nf(x.luot_xem_tb_bai) : '—', m12 ? nf(m12) : '—']; }),
    { w: [120, 120, 100, 110, 120, 130], bold: true, center: [1, 2, 3, 4, 5] }));
  const dgc = B.danh_gia, dgl = SPW.VS.filter(function (k) { return dgc[k]; }).map(function (k) { return k + ' ' + dgc[k]; });
  const rated = B.top.some(function (x) { return x.danh_gia; });
  if (dgl.length) blocks.push(mstP_('<b>Đánh giá các bài đã đăng từ 14 ngày</b> (so với các bài của chính trang trong 12 tháng): ' + mstE_(dgl.join(' · ')) + '.'));
  if (B.top.length) blocks.push(mstSub_('Bài nhiều lượt xem nhất'), mstTable_(['Ngày', 'Trang', 'Nội dung', 'Lượt xem', 'Tương tác'].concat(rated ? ['Đánh giá'] : []), B.top.map(function (x) {
    return [x.ngay, x.trang, mstE_(spzT_(x.noi_dung, 110)) + (x.quang_cao ? ' <i>(có quảng cáo)</i>' : ''), nf(x.luot_xem), pc(x.ty_le_tuong_tac, 1)].concat(rated ? [mstE_(x.danh_gia || 'chưa đủ 14 ngày')] : []); }),
    { w: rated ? [50, 80, 290, 80, 80, 120] : [50, 90, 380, 90, 90], center: [0, 3, 4] }));
  // 5. tin nhắn khách hàng
  blocks.push(sec('TƯƠNG TÁC VỚI KHÁCH HÀNG QUA TIN NHẮN'), mstTable_(H, [
    row('Cuộc trò chuyện', M.cuoc), row('Khách nhắn tin', M.khach), row('Khách mới nhắn lần đầu', M.khach_moi), row('Tin khách gửi', M.tin_khach),
    row('Khách có ý định mua (4 đến 5 sao)', M.quan_tam_mua), row('Khách nên gọi lại', M.nen_goi_lai),
    row('Thời gian trả lời lần đầu trong kỳ (phút, cuộc trò chuyện điển hình)', M.phan_hoi_dau_phut, function (x) { return x == null ? '—' : x === 0 ? 'dưới 1' : nf(x); }, function (a) { return a[0] == null || a[1] == null ? '—' : a[0] === a[1] ? '0 phút' : (a[0] < a[1] ? 'nhanh hơn ' : 'chậm hơn ') + nf(Math.abs(a[0] - a[1])) + ' phút'; }),
    row('Trả lời trong 15 phút', M.tra_loi_15p, function (x) { return pc(x); }, pp)], W));
  const mi = [];
  if (Object.keys(M.chu_de).length) mi.push('Khách hỏi về: ' + lst(M.chu_de, 4) + '.');
  if (Object.keys(M.san_pham).length) mi.push('Sản phẩm được hỏi nhiều: ' + lst(M.san_pham, 4) + '.');
  if (Object.keys(M.khia_canh).length) mi.push('Khách quan tâm: ' + lst(M.khia_canh, 4) + '.');
  if (mi.length) blocks.push(mstUl_(mi.map(function (x) { return x.replace(/^([^:]+):/, '<b>$1:</b>'); })));
  // 6. quảng cáo
  if (Q.chi_phi_d[0] || Q.chi_phi_d[1]) {
    const p2 = function (x) { return x == null ? '—' : String(x).replace('.', ',') + '%'; }, f2 = function (x) { return x == null ? '—' : String(x).replace('.', ','); };
    const qr = [row('Chi phí (đ)', Q.chi_phi_d), row('Kết quả (tin nhắn, khách để lại thông tin…)', Q.ket_qua),
      row('Chi phí / kết quả (đ)', [Q.ket_qua[0] ? Q.chi_phi_d[0] / Q.ket_qua[0] : null, Q.ket_qua[1] ? Q.chi_phi_d[1] / Q.ket_qua[1] : null], nf, function (a) { return a[0] == null || a[1] == null || !a[1] ? '—' : (a[0] <= a[1] ? 'rẻ hơn ' : 'đắt hơn ') + Math.abs(Math.round((a[0] - a[1]) * 100 / a[1])) + '%'; })];
    if (Q.tiep_can[0] != null) qr.push(row('Người tiếp cận', Q.tiep_can), row('MIR (kết quả ÷ người tiếp cận)', Q.mir, p2, function (a) { return a[0] == null || a[1] == null ? '—' : (function () { const x = Math.round((a[0] - a[1]) * 100) / 100; return x === 0 ? '0 điểm %' : (x > 0 ? '▲ ' : '▼ ') + String(Math.abs(x)).replace('.', ',') + ' điểm %'; })(); }),
      row('Tần suất (lần hiển thị / người)', Q.tan_suat, f2, function () { return ''; }));
    qr.push(row('Lượt nhấp', Q.nhap), row('CPM (đ / 1.000 lần hiển thị)', [Q.hien_thi[0] ? Q.chi_phi_d[0] / Q.hien_thi[0] * 1000 : null, Q.hien_thi[1] ? Q.chi_phi_d[1] / Q.hien_thi[1] * 1000 : null], nf, function (a) { return a[0] == null || a[1] == null || !a[1] ? '—' : (a[0] <= a[1] ? 'rẻ hơn ' : 'đắt hơn ') + Math.abs(Math.round((a[0] - a[1]) * 100 / a[1])) + '%'; }));
    blocks.push(sec('QUẢNG CÁO'), mstTable_(H, qr, W));
    if (Q.chien_dich.length) blocks.push(mstSub_('Chiến dịch chi nhiều nhất'), mstTable_(['Chiến dịch', 'Chi phí (đ)', 'Kết quả', 'Chi phí / kết quả (đ)', 'Tiếp cận', 'MIR'], Q.chien_dich.slice(0, 6).map(function (c) {
      return [mstE_(c.ten), nf(c.chi_phi), nf(c.ket_qua), c.ket_qua ? nf(c.chi_phi / c.ket_qua) : '—', c.tiep_can != null ? nf(c.tiep_can) : '—', p2(c.mir)]; }), { w: [250, 100, 70, 110, 90, 80], center: [1, 2, 3, 4, 5] }));
    if (Q.nhan_xet && Q.nhan_xet.length) blocks.push(mstSub_('Nhận xét quảng cáo'), mstUl_(Q.nhan_xet.map(mstE_)));
  }
  // 7. ý chính (Claude)
  // ý chính: cùng kiểu mẫu WG Summary — tiêu đề phụ màu (Điểm tốt / Cần cải thiện) + bảng MỤC | NHẬN XÉT
  if (dg.headline || dg.points.length) {
    blocks.push(sec('Ý CHÍNH'));
    if (dg.headline) blocks.push(mstP_(mstE_(dg.headline)));
    const good = dg.points.filter(function (x) { return x.kind === 'tot'; }), bad = dg.points.filter(function (x) { return x.kind !== 'tot'; });
    const tb = function (L) { return mstTable_(['Mục', 'Nhận xét'], L.map(function (x) { return [mstE_(x.title), mstE_(x.text)]; }), { w: [196, 504], bold: true }); };
    if (good.length) blocks.push(mstSub_('Điểm tốt', 'good'), tb(good));
    if (bad.length) blocks.push(mstSub_('Cần cải thiện', 'warn'), tb(bad));
  }
  blocks.push(mstP_('File HTML đính kèm trình bày các số liệu này bằng biểu đồ; tải về và mở bằng trình duyệt trên máy tính hoặc điện thoại.'));
  if (arch && arch.url) blocks.push(mstP_('Bản PDF của báo cáo đính kèm email này và được lưu tại ' + mstA_('thư mục báo cáo MMH Social Pulse', arch.folder || arch.url) + '.'));
  blocks.push(mstP_('Xem chi tiết từng bài, tin nhắn và hỏi thêm về số liệu trên ứng dụng ' + mstA_('MMH Social Pulse', SPW.APP + '#v=sum') + '.'),
    mstSign_('Hệ thống MMH Social Pulse', 'Email tự động gửi ' + (MO ? 'sáng ngày 01 hằng tháng' : 'sáng thứ Hai hằng tuần') + '. Số liệu lấy từ Meta. Lượt xem và tương tác với bài của kỳ trước là số tại thời điểm gửi báo cáo kỳ trước.' + (dg.headline || dg.points.length ? ' Phần ý chính do Claude tổng hợp từ bảng số.' : '') + ' Vui lòng không trả lời trực tiếp email này.'));
  return mstDoc_(blocks, 'MMH Social Pulse · Báo cáo ' + R.label);
}

/** v1.8: bảng trong bản PDF hẹp hơn khung 6 px — bằng nhau thì nét viền phải rơi đúng mép vùng in và bị cắt. Email giữ nguyên. */
function spRptPdfHtml_(html) { return html.split(' width="' + MST.W + '" style="border-collapse:collapse;"').join(' width="' + (MST.W - 6) + '" style="border-collapse:collapse;"'); }

/** v1.8: câu tóm tắt ghép từ số (không cần Claude) — dùng chung email + file HTML. */
function spRptLead_(R, data, hist) {
  const ky = R.kind === 'month' ? 'tháng' : 'tuần', cur = hist[hist.length - 1], pre = hist[hist.length - 2] || {}, out = [];
  const cpr = hist.map(function (h) { return h.ket_qua ? h.chi_phi / h.ket_qua : 0; }), c0 = cpr[cpr.length - 1];
  if (cur.chi_phi && cur.ket_qua) out.push('Quảng cáo chi ' + spzN_(cur.chi_phi) + ' đ, mang về ' + spzN_(cur.ket_qua) + ' kết quả. Chi phí mỗi kết quả là ' + spzN_(c0) + ' đ' +
    (cpr.every(Boolean) && c0 >= Math.max.apply(null, cpr) ? ', mức cao nhất trong ' + hist.length + ' ' + ky + ' gần đây' : '') + '.');
  else if (cur.chi_phi) out.push('Quảng cáo chi ' + spzN_(cur.chi_phi) + ' đ, chưa ghi nhận kết quả.');
  out.push('Có ' + spzN_(cur.khach_moi) + ' khách nhắn tin lần đầu, ' + ky + ' trước ' + spzN_(pre.khach_moi) + '.');
  if (cur.so_bai) { const v = spzCh_(cur.luot_xem, pre.luot_xem); out.push(spzN_(cur.so_bai) + ' bài đăng đạt ' + spzN_(cur.luot_xem) + ' lượt xem' + (v.t && pre.luot_xem ? ', ' + (v.s ? v.t + ' so với ' : 'bằng ') + ky + ' trước' : '') + '.'); }
  else out.push('Không có bài đăng mới.');
  return out.join(' ');
}
/** v1.8: việc cần xử lý (html an toàn) — dùng chung email + file HTML. */
function spRptTodo_(data, dg) {
  const M = data.tin_nhan, B = data.bai, L = [];
  if (M.dang_cho_tra_loi) L.push('<b>' + M.dang_cho_tra_loi + ' cuộc trò chuyện</b> chưa được trả lời trong 7 ngày gần nhất' + (M.cho_quan_tam_mua ? ', trong đó ' + M.cho_quan_tam_mua + ' khách có ý định mua' : '') + '.');
  if (M.khieu_nai) L.push('<b>' + M.khieu_nai + ' cuộc trò chuyện</b> phản ánh lỗi sản phẩm hoặc đổi trả.');
  (data.canh_bao || []).slice(0, 4).forEach(function (t) { L.push(spzE_(t)); });
  if (B.ngay_khong_dang) L.push('<b>' + B.ngay_khong_dang + ' ngày làm việc</b> (T2 - T7) không có bài mới.');
  if (B.it_thu_hut) L.push('<b>' + B.it_thu_hut + ' bài</b> đã đăng từ 14 ngày thuộc nhóm 1/4 bài ít lượt xem nhất của trang.');
  ((dg && dg.actions) || []).forEach(function (t) { L.push('<b>Nên làm:</b> ' + spzE_(t)); });
  return L;
}
