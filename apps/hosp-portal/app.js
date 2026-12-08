/* MMH Hospital Intel — Bản đồ bệnh viện (v1.0, 08/12/2026)
   Dữ liệu: Training Hub hsData (phiên email công ty) ⇒ gói gzip do GitHub Actions cào website bệnh viện + Claude Haiku tóm tắt (mmh-backend ▸ tools/hosp).
   Màn: Bản đồ · Giới thiệu (hồ sơ, sơ đồ tổ chức, khoa phòng, dịch vụ) · Tin mới · Đấu thầu & mua sắm · Xu hướng · Key stakeholder · Theo dõi. Hồ sơ bệnh viện mở bên phải (máy tính) / toàn màn (điện thoại). */
(function () {
"use strict";
var VER = "1.6";
var TH = window.HS_API || "https://script.google.com/macros/s/AKfycbwsX4cQEoH4LNlmcNfe8qWIM9K6EiDEXy7PjhP9bHY2citL6xHn5L1unsAlQJHyL9EP/exec";
var LS_TK = "mmh_tk", LS_MAIL = "mmh_last_email", LS_DATA = "hs_data_v1", LS_UI = "hs_ui_v1";
var $ = function (id) { return document.getElementById(id); };
var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
var fold = function (s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase(); };
function ls(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null"); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }

/* ── danh mục (khớp tools/hosp/taxonomy.mjs) ── */
var SPN = { mat: "Nhãn khoa", rhm: "Nha khoa", nk: "Ngoại khoa", da: "Đa khoa", cq: "Cơ quan quản lý" };
var SPC = { mat: "#0E8C7E", rhm: "#2F6DA8", nk: "#8A5A2B", da: "#3F5B74", cq: "#B8651A" };
var STN = { ky_thuat: "Kỹ thuật & xu hướng", cong_nghe: "Công nghệ & dịch vụ mới", mua_sam: "Đấu thầu & mua sắm", nghien_cuu: "Nghiên cứu khoa học", nhan_su: "Bổ nhiệm & tổ chức", dao_tao: "Đào tạo & hội nghị", chinh_sach: "Chính sách & văn bản", hoat_dong: "Hoạt động & sự kiện" };
var STC = { ky_thuat: "#0E8C7E", cong_nghe: "#1F6F8B", mua_sam: "#B8651A", nghien_cuu: "#2F6DA8", nhan_su: "#A8433F", dao_tao: "#5A84A6", chinh_sach: "#4A5568", hoat_dong: "#7A869A" };
var PROC = { dtt: ["mat", "Đục thủy tinh thể"], glc: ["mat", "Glôcôm"], dkvm: ["mat", "Dịch kính – võng mạc"], gm: ["mat", "Giác mạc – bề mặt nhãn cầu"], kx: ["mat", "Khúc xạ"], thm: ["mat", "Tạo hình mi – lệ – hốc mắt"], mn: ["mat", "Mắt nhi – lác"],
  nn: ["rhm", "Nội nha"], ph: ["rhm", "Phục hình – thẩm mỹ răng"], imp: ["rhm", "Implant – ghép xương"], cn: ["rhm", "Chỉnh nha"], nc: ["rhm", "Nha chu"], ptm: ["rhm", "Phẫu thuật miệng – hàm mặt"], rte: ["rhm", "Răng trẻ em"], sh: ["rhm", "Nha khoa số – AI"],
  khau: ["nk", "Khâu – đóng vết thương – tạo hình"], ns: ["nk", "Phẫu thuật nội soi – ít xâm lấn"], vp: ["nk", "Vi phẫu"] };
var PMMH = { dtt: ["dao_nk"], glc: ["moc_be", "dao_nk", "chi_nk"], dkvm: ["kim_vp", "trocar"], gm: ["chi_nk", "dao_nk"], kx: ["dao_nk"], thm: ["chi_nk"], mn: ["chi_nk"], nn: ["tram_tay", "jizai"], ph: ["diaburs", "composite", "bond", "bleach"],
  imp: ["surg_burs", "chi_nha"], cn: ["ipr"], nc: ["chi_nha"], ptm: ["surg_burs", "chi_nha"], rte: ["tram_tay"], sh: [], khau: ["chi_nk", "eyeless", "manipler"], ns: ["manipler"], vp: ["eyeless"] };
var MMHN = { dao_nk: "Dao phẫu thuật nhãn khoa", chi_nk: "Chỉ khâu nhãn khoa", moc_be: "Móc mở vùng bè", kim_vp: "Kìm vi phẫu", trocar: "Trocar Kit", tram_tay: "Trâm tay", jizai: "JIZAI", diaburs: "DIA-BURS", surg_burs: "Mũi khoan phẫu thuật",
  composite: "Composite MMG", bond: "Mani Bond", bleach: "Tẩy trắng MMG", ipr: "IPR-01EF", chi_nha: "Chỉ khâu nha khoa", eyeless: "Kim Eyeless", manipler: "Kìm đính da Manipler" };
var I = {
  map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg>',
  news: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h13v14H6a2 2 0 0 1-2-2V5z"/><path d="M17 8h3v9a2 2 0 0 1-2 2"/><path d="M7 9h7M7 12h7M7 15h4"/></svg>',
  trend: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 7-8"/><path d="M15 7h5v5"/></svg>',
  ppl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c.6-3.2 3-5 6-5s5.4 1.8 6 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14c2.4 0 4.3 1.5 5 4"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
  starF: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14"/></svg>',
  home: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4M17 12h4M12 3v4M12 17v4"/><circle cx="12" cy="12" r="5"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/></svg>',
  tel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
  web: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
  dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m-4-4 4 4 4-4M5 20h14"/></svg>',
  org: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-4h12v4"/></svg>',
  bid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h5"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/></svg>',
  file: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  fire: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.4-5.4 3.7-8.3.4 1.8 1.4 3 2.7 3.6-.2-2.6.7-5 2.6-7.1.4 3.4 4 5.6 4 10.4 0 4.1-2.6 7.6-6.5 7.6z"/><path d="M12 21c-1.6 0-2.8-1.2-2.8-2.9 0-1.8 1.5-2.6 2.1-4.2.9 1 2.1 1.6 2.9 2.5.6.6.7 1.2.7 1.8 0 1.6-1.3 2.8-2.9 2.8z"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M12 8v6m-2.5-2.5L12 14l2.5-2.5M10.5 18.5h3"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1"/></svg>',
  ref: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/></svg>'
};

/* ── trạng thái ── */
var S = { view: "map", hid: "", gid: "", gtab: "gt", htab: "tong", spec: "all", own: "all", onlyFol: false, stream: "all", range: 90, opp: false, q: "", tspec: "mat", B: null, H: {}, posts: [], staff: [], people: [], follow: {}, me: "", at: "", vb: null, loaded: false };
var ui = ls(LS_UI) || {}; ["spec", "range", "tspec"].forEach(function (k) { if (ui[k]) S[k] = ui[k]; });
function saveUi() { ls(LS_UI, { spec: S.spec, range: S.range, tspec: S.tspec }); }

/* ── mạng ── */
function hubGet(action, p) {
  var q = new URLSearchParams(Object.assign({ action: action }, p || {})).toString();
  return fetch(TH + "?" + q, { redirect: "follow", credentials: "omit" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).catch(function () { return jsonp(TH + "?" + q); });
}
function hubPost(action, p) {
  return fetch(TH, { method: "POST", body: new URLSearchParams(Object.assign({ action: action }, p || {})), redirect: "follow", credentials: "omit" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
}
function jsonp(url) { return new Promise(function (ok, no) { var cb = "hsj" + Date.now() + Math.floor(Math.random() * 1e4), s = document.createElement("script"), t = setTimeout(function () { clean(); no(new Error("Hết giờ")); }, 90000);
  function clean() { clearTimeout(t); try { delete window[cb]; } catch (e) { window[cb] = undefined; } s.remove(); }
  window[cb] = function (d) { clean(); ok(d); }; s.onerror = function () { clean(); no(new Error("Lỗi mạng")); }; s.src = url + "&callback=" + cb; document.head.appendChild(s); }); }

/* ── đăng nhập (dùng chung phiên mmh_tk với Report Hub / CRM / Tender Map / Social Pulse) ── */
function auth() { var o = ls(LS_TK); if (!o || !o.tk || !o.user) return null; if (o.exp && Date.now() > o.exp) return null; return o; }
function tk() { var a = auth(); return a ? a.tk : ""; }
function cleanEmail(v) { var e = String(v || "").trim().toLowerCase().replace(/\s+/g, ""); if (e && e.indexOf("@") < 0) e += "@manimedicalhanoi.com"; return e; }
function okEmail(e) { return /^[a-z0-9._%+\-]+@(mani\.inc|manimedicalhanoi\.com)$/.test(e); }
function pwKey(e) { return "tm_haspw:" + String(e || "").split("@")[0]; }
function hasPw(e) { try { return localStorage.getItem(pwKey(e)) === "1"; } catch (_) { return false; } }
function setHasPw(e) { try { localStorage.setItem(pwKey(e), "1"); } catch (_) {} }
var lg = { step: "email", email: "", err: "", busy: false };
function gate() {
  var em = lg.email || (localStorage.getItem(LS_MAIL) || ""), h = '<div class="gate"><form class="gcard" id="gform" autocomplete="on"><img src="icons/icon-192.png" alt=""><h1>Bản đồ bệnh viện</h1><p>MMH Hospital Intel · tin tức, key stakeholder, mua sắm của bệnh viện khách hàng</p>';
  if (lg.step === "email") h += '<label for="lg-email">Email công ty</label><input id="lg-email" type="email" autocomplete="username" value="' + esc(em) + '" placeholder="ten@manimedicalhanoi.com" required><button class="btn pri" type="submit">Tiếp tục</button>';
  else if (lg.step === "pw") h += '<input type="hidden" autocomplete="username" value="' + esc(lg.email) + '"><label for="lg-pw">Mật khẩu của ' + esc(lg.email) + '</label><input id="lg-pw" type="password" autocomplete="current-password" required><button class="btn pri" type="submit">Đăng nhập</button><button class="lnk" type="button" id="lg-code">Quên mật khẩu? Nhận mã qua email</button>';
  else if (lg.step === "code") h += '<label for="lg-c">Mã 6 số đã gửi tới ' + esc(lg.email) + '</label><input id="lg-c" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required><button class="btn pri" type="submit">Xác nhận</button>';
  else if (lg.step === "set") h += '<input type="hidden" autocomplete="username" value="' + esc(lg.email) + '"><label for="lg-n1">Tạo mật khẩu (ít nhất 8 ký tự) để lần sau đăng nhập nhanh</label><input id="lg-n1" type="password" autocomplete="new-password" minlength="8"><label for="lg-n2">Nhập lại</label><input id="lg-n2" type="password" autocomplete="new-password"><button class="btn pri" type="submit">Lưu mật khẩu</button><button class="lnk" type="button" id="lg-skip">Để sau</button>';
  h += (lg.err ? '<div class="err">' + esc(lg.err) + '</div>' : "") + (standalone() ? '' : '<button class="btn ginst" type="button" id="lg-inst">' + I.phone + 'Cài app lên máy</button>') + '</form></div>';
  document.body.innerHTML = h;
  if ($("lg-inst")) $("lg-inst").onclick = installApp;
  var f = $("gform"); f.onsubmit = function (e) { e.preventDefault(); lgGo(); };
  if ($("lg-code")) $("lg-code").onclick = function () { lgSend(); };
  if ($("lg-skip")) $("lg-skip").onclick = function () { location.reload(); };
  var first = f.querySelector("input:not([type=hidden])"); if (first) first.focus();
}
function lgGo() {
  if (lg.busy) return; lg.err = "";
  if (lg.step === "email") { lg.email = cleanEmail($("lg-email").value); if (!okEmail(lg.email)) { lg.err = "Vui lòng nhập email công ty (…@manimedicalhanoi.com hoặc …@mani.inc)."; return gate(); } if (hasPw(lg.email)) { lg.step = "pw"; return gate(); } return lgSend(); }
  if (lg.step === "pw") { lg.busy = true; hubPost("rhAuthPw", { email: lg.email, pw: $("lg-pw").value }).then(function (d) { lg.busy = false;
    if (d && d.ok && d.token) { save(d); setHasPw(lg.email); location.reload(); return; } if (d && d.code === "NOPW") return lgSend(); lg.err = (d && d.error) || "Sai mật khẩu."; gate(); }, function () { lg.busy = false; lg.err = "Không kết nối được máy chủ."; gate(); }); return; }
  if (lg.step === "code") { lg.busy = true; hubGet("rhAuthVerify", { email: lg.email, code: $("lg-c").value.trim() }).then(function (d) { lg.busy = false;
    if (d && d.ok && d.token) { save(d); if (d.hasPw) { setHasPw(lg.email); location.reload(); return; } lg.step = "set"; return gate(); } lg.err = (d && d.error) || "Mã không đúng."; gate(); }, function () { lg.busy = false; lg.err = "Không kết nối được máy chủ."; gate(); }); return; }
  if (lg.step === "set") { var a = $("lg-n1").value, b = $("lg-n2").value; if (a.length < 8 || a !== b) { lg.err = "Mật khẩu ít nhất 8 ký tự và 2 lần nhập phải giống nhau."; return gate(); }
    lg.busy = true; hubPost("rhAuthPwSet", { tk: tk(), pw: a }).then(function (d) { lg.busy = false; if (d && d.ok) setHasPw(lg.email); location.reload(); }, function () { location.reload(); }); }
}
function lgSend() { lg.busy = true; hubGet("rhAuthStart", { email: lg.email }).then(function (d) { lg.busy = false; if (d && (d.ok || d.code === "WAIT")) { lg.step = "code"; lg.err = d.ok ? "" : (d.error || ""); } else lg.err = (d && d.error) || "Chưa gửi được mã."; gate(); }, function () { lg.busy = false; lg.err = "Không kết nối được máy chủ."; gate(); }); }
function save(d) { ls(LS_TK, { tk: d.token, exp: d.exp, user: d.user, at: Date.now() }); try { localStorage.setItem(LS_MAIL, lg.email); } catch (_) {} }

/* ── dữ liệu ── */
function gunzipB64(b64) {
  var bin = atob(b64), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"))).text().then(JSON.parse);
}
function csytAll() { var c = window.WM_DATA && WM_DATA.vnCsyt; return c ? c.rows : []; }
/* v1.4 (người dùng): app chỉ có cơ sở MẮT · RĂNG HÀM MẶT · NHA KHOA (chấm trên bản đồ, tìm kiếm, cơ sở lân cận, thêm theo dõi) */
function edRow(r) { return r[3] === "mat" || r[3] === "rhm" || /mắt|răng|nha khoa/i.test(r[1]); }
function csytRows() { if (!csytRows.c) { var a = csytAll(); if (!a.length) return a; csytRows.c = a.filter(edRow); } return csytRows.c; }
function ingest(B, follow) {
  S.B = B; S.at = B.at; S.follow = follow || S.follow || {}; S.H = {};
  var cs = {}; csytAll().forEach(function (r) { cs[r[0]] = r; });
  S.O = {}; S.op = []; S.EV = [];
  B.hosp.forEach(function (h) { var c = cs[h.id]; if (c && !h.lat && c[8]) { h.lat = c[8]; h.lng = c[9]; } if (!h.p && c) h.p = c[5]; if (c) { h.lv = c[4]; h.cst = c[2]; h.csp = c[3]; if (!h.own) h.own = c[10]; } h.posts = []; h.staff = []; h.people = [];
    if (h.org) { S.O[h.id] = h; return; } S.H[h.id] = h; });
  S.posts = B.posts.map(function (r, i) { var p = { i: i, h: r[0], d: r[1], t: r[2], u: r[3], img: r[4], s: r[5], sp: r[6] || [], proc: r[7] || [], mmh: r[8] || [], sum: r[9], sig: r[10], why: r[11], ai: r[12], lead: r[13] || "", att: r[14] || [], han: r[15] || "", hang: r[16] || "", tech: r[17] || [] };
    p.ev = r[18] ? { n: r[18][0], a: r[18][1], b: r[18][2], c: r[18][3], q: r[18][4], f: r[18][5] } : null;
    if (S.O[p.h]) { S.O[p.h].posts.push(p); S.op.push(p); return null; } if (S.H[p.h]) S.H[p.h].posts.push(p); return p; }).filter(Boolean).sort(function (a, b) { return (b.d || "").localeCompare(a.d || ""); });
  S.staff = B.staff.map(function (r) { var s = { h: r[0], hv: r[1], ten: r[2], role: r[3], dept: r[4], img: r[5] }; if (S.H[s.h]) S.H[s.h].staff.push(s); return s; });
  S.people = B.people.map(function (r) { var x = { h: r[0], d: r[1], ten: r[2], cv: r[3], ev: r[4], u: r[5] }; if (S.H[x.h]) S.H[x.h].people.push(x); return x; }).sort(function (a, b) { return (b.d || "").localeCompare(a.d || ""); });
  Object.keys(S.H).forEach(function (k) { var h = S.H[k]; h.posts.sort(function (a, b) { return (b.d || "").localeCompare(a.d || ""); });
    h.n30 = h.posts.filter(function (p) { return age(p.d) <= 30; }).length; h.n90 = h.posts.filter(function (p) { return age(p.d) <= 90; }).length;
    h.lastD = (h.posts[0] || {}).d || ""; });
  Object.keys(S.O).forEach(function (k) { S.O[k].posts.sort(function (a, b) { return (b.d || "").localeCompare(a.d || ""); }); });
  S.EV = evList(); S.loaded = true;
}
/* v1.4: gói dữ liệu lưu IndexedDB riêng của app (localStorage dùng chung nhiều app MMH, hay đầy ⇒ trước đây không lưu được, lần nào mở cũng phải tải lại từ máy chủ) */
var IDB = { db: null,
  open: function () { if (IDB.db) return IDB.db; IDB.db = new Promise(function (ok, no) { try { var r = indexedDB.open("mmh_hosp", 1); r.onupgradeneeded = function () { r.result.createObjectStore("kv"); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; } catch (e) { no(e); } }); return IDB.db; },
  get: function (k) { return IDB.open().then(function (db) { return new Promise(function (ok) { var q = db.transaction("kv").objectStore("kv").get(k); q.onsuccess = function () { ok(q.result || null); }; q.onerror = function () { ok(null); }; }); }).catch(function () { return null; }); },
  set: function (k, v) { return IDB.open().then(function (db) { return new Promise(function (ok) { var t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = function () { ok(true); }; t.onerror = function () { ok(false); }; }); }).catch(function () { return false; }); } };
function cacheGet() { var old = ls(LS_DATA); if (old) { ls(LS_DATA, null); IDB.set("data", old); return Promise.resolve(old); } return IDB.get("data"); }
function cacheSet(v) { return IDB.set("data", v).then(function (ok) { if (!ok) try { ls(LS_DATA, v); } catch (e) {} }); }
function load(force) {
  return cacheGet().then(function (c) { return load2(force, c); });
}
function load2(force, c) {
  /* v1.3: chưa có bản lưu trên máy ⇒ vẽ ngay bản đồ + danh mục cơ sở, dữ liệu máy chủ về thì điền vào (không đứng ở màn "Đang tải") */
  if (!c && !S.loaded) { ingest({ at: "", hosp: [], posts: [], staff: [], people: [] }, {}); S.pending = true; render(); pend(true); }
  var p = c && c.gz ? gunzipB64(c.gz).then(function (B) { ingest(B, c.follow); render(); }) : Promise.resolve();
  return p.catch(function () {}).then(function () {
    return hubGet("hsData", { tk: tk(), since: (!force && c && c.gen) || "" }).then(function (d) {
      if (!d || !d.ok) { if (d && d.code === "AUTH") { ls(LS_TK, null); gate(); return; } toast((d && d.error) || "Chưa tải được dữ liệu."); return; }
      S.me = d.me || S.me;
      if (d.same) { S.follow = d.follow || S.follow; if (c) { c.follow = S.follow; cacheSet(c); } render(); return; }
      if (d.empty) { S.run = d.run || "";  if (!S.loaded) ingest({ at: "", hosp: [], posts: [], staff: [], people: [] }, d.follow || {}); S.empty = true; render(); clearTimeout(S.emptyT); S.emptyT = setTimeout(function () { if (!document.hidden) load(true); }, 5 * 60e3); return; }
      S.empty = false;
      return gunzipB64(d.gz).then(function (B) { ingest(B, d.follow); cacheSet({ gen: d.gen, gz: d.gz, follow: d.follow }); render(); if (c && c.gen !== d.gen) toast("Vừa có dữ liệu mới."); });
    }, function () { if (!c) toast("Không kết nối được máy chủ. Thử lại sau ít phút."); else toast("Không kết nối được máy chủ. Đang xem dữ liệu lưu trên máy."); }).then(function () { S.pending = false; pend(false); });
  });
}
var TODAY = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
function age(d) { if (!d) return 9999; return Math.round((Date.parse(TODAY) - Date.parse(d)) / 864e5); }
function fmtD(d) { if (!d) return "không rõ ngày"; var a = age(d); if (a <= 0) return "hôm nay"; if (a === 1) return "hôm qua"; if (a < 7) return a + " ngày trước"; var p = d.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }
function hSp(h) { return h.sp === "cq" ? "cq" : h.sp; }
function monoT(h) { var w = String(h.n || "").replace(/^(Bệnh viện|Hệ thống|Trung tâm|Phòng khám|Sở|Cục|Bộ|Hội)\s+/i, "").replace(/^(Chuyên khoa|Đa khoa|Nha khoa|Quốc tế)\s+/i, "").split(/\s+/).filter(function (x) { return /^[\p{L}\d]/u.test(x); }); return (((w[0] || "")[0] || "") + ((w[1] || "")[0] || "")).toUpperCase(); }
function mono(h, cls) { return '<div class="mono ' + (cls || "") + '" style="background:' + (SPC[hSp(h)] || "#3F5B74") + '">' + esc(monoT(h)) + '</div>'; }
function logo(h, cls) { var u = h.logo || h.icon; if (!u) return mono(h, cls); return '<img class="' + (cls || "logo") + '" src="' + esc(u) + '" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.outerHTML=window.__mono(\'' + esc(h.id) + '\',\'' + (cls || "") + '\')" onload="if(this.naturalWidth<16)this.outerHTML=window.__mono(\'' + esc(h.id) + '\',\'' + (cls || "") + '\')">'; }
window.__mono = function (id, cls) { var h = S.H[id]; return h ? mono(h, cls === "logo" ? "" : cls) : ""; };
function postOk(p) {
  if (S.spec !== "all" && !(p.sp.indexOf(S.spec) >= 0 || (S.H[p.h] && S.H[p.h].sp === S.spec))) return false;
  if (S.stream !== "all" && p.s !== S.stream) return false;
  if (S.range && age(p.d) > S.range) return false;
  return true;
}
function isFol(id) { var f = S.follow[id]; var a = auth(); return !!(f && a && f.by && f.by.indexOf(a.user.pic || a.user.local || "") >= 0); }

/* ── khung ── */
function shell() {
  var a = auth(), nm = (a.user.pic || a.user.name || "?");
  document.body.innerHTML =
    '<header class="top"><div class="brand" id="go-home"><img src="icons/icon-192.png" alt=""><div><b>Bản đồ bệnh viện</b><span>MMH Hospital Intel</span></div></div>' +
    '<div class="search">' + I.search + '<input id="q" type="search" placeholder="Tìm bệnh viện, bác sĩ, tin, thủ thuật…" autocomplete="off"><div class="sres hide" id="sres"></div></div>' +
    '<nav class="tabs" id="tabs">' + tabBtns() + '</nav>' +
    '<div class="acts"><button class="btn inst-d hide" id="inst" title="Cài app lên máy">' + I.dl + '<span>Cài app</span></button><button class="ava" id="me" title="' + esc(nm) + '">' + esc(nm.slice(0, 2).toUpperCase()) + '</button></div></header>' +
    '<main><section class="view" id="v-map"></section><section class="view" id="v-hot"></section><section class="view" id="v-gt"></section><section class="view" id="v-news"></section><section class="view" id="v-ms"></section><section class="view" id="v-org"></section><section class="view" id="v-trend"></section><section class="view" id="v-ppl"></section><section class="view" id="v-fol"></section></main>' +
    '<nav class="bnav" id="bnav">' + tabBtns(1) + '</nav>';
  $("go-home").onclick = function () { go("map"); };
  [].forEach.call(document.querySelectorAll("[data-v]"), function (b) { b.onclick = function () { if (b.dataset.v === "more") moreMenu(); else go(b.dataset.v); }; });
  $("me").onclick = meMenu; wireSearch(); wireInstall();
}
function tabBtns(mob) {
  /* v1.3: 2 khối rõ ràng — BỆNH VIỆN VIỆT NAM (Bản đồ · Hồ sơ · Tin mới · Đấu thầu) là phần chính; Hội & hội nghị là phần bổ sung; còn lại trong Thêm */
  /* v1.4: thêm Chủ đề hot (thống kê chủ đề được nhắc nhiều nhất) ngay sau Bản đồ */
  var T = mob ? [["map", "Bản đồ", I.map], ["hot", "Chủ đề hot", I.fire], ["news", "Tin mới", I.news], ["gt", "Hồ sơ", I.org], ["more", "Thêm", I.more]]
    : [["map", "Bản đồ", I.map], ["hot", "Chủ đề hot", I.fire], ["news", "Tin mới", I.news], ["gt", "Hồ sơ", I.org], ["ms", "Đấu thầu", I.bid], ["org", "Hội nghị", I.cal], ["more", "Thêm", I.more]];
  return T.map(function (t) { return '<button data-v="' + t[0] + '">' + t[2] + '<span>' + t[1] + '</span></button>'; }).join("");
}
/* điện thoại: nút Thêm ⇒ bảng chọn Xu hướng · Key stakeholder · Theo dõi */
function moreMenu() {
  var ov = document.createElement("div"); ov.className = "ov";
  var desk = window.innerWidth > 760; ov.className = "ov" + (desk ? " ovdd" : "");
  ov.innerHTML = '<div class="modal msheet"><div class="bd"><div class="grab2"></div>' + (desk ? [] : [["ms", "Đấu thầu & mua sắm", "Gói thầu, mua sắm thiết bị · vật tư của bệnh viện", I.bid], ["org", "Hội & hội nghị", "Hội nhãn khoa · nha khoa trong nước, hội nghị quốc tế", I.cal]]).concat([["trend", "Xu hướng thủ thuật", "Nhãn khoa · nha khoa theo tháng", I.trend], ["ppl", "Key stakeholder & KOL", "Ban lãnh đạo, trưởng khoa, bổ nhiệm mới", I.ppl], ["fol", "Bệnh viện tôi theo dõi", "Thêm bệnh viện, cập nhật ngay", I.star]])
    .concat(standalone() ? [] : [["install", "Cài app lên máy", "Mở nhanh từ màn hình chính, như ứng dụng", I.phone]])
    .map(function (x) { return '<button class="mitem" data-g="' + x[0] + '">' + x[3] + '<span><b>' + x[1] + '</b><small>' + x[2] + '</small></span></button>'; }).join("") + '</div></div>';
  document.body.appendChild(ov); ov.onclick = function (e) { var b = e.target.closest("[data-g]"); if (b) { ov.remove(); if (b.dataset.g === "install") installApp(); else go(b.dataset.g); } else if (e.target === ov) ov.remove(); };
}
function go(v, hid) { S.view = v; if (hid !== undefined) { if (v === "gt") S.gid = hid; else S.hid = hid; } var h = "#/" + v + (S.hid && v === "map" ? "/" + S.hid : "") + (S.gid && v === "gt" ? "/" + S.gid : ""); if (location.hash !== h) history.pushState(null, "", h); render(); window.scrollTo(0, 0); }
window.addEventListener("popstate", function () { route(); render(); });
function route() { var m = location.hash.match(/^#\/(map|hot|gt|news|ms|org|trend|ppl|fol)(?:\/([\w-]+))?/); if (m) { S.view = m[1]; if (m[1] === "map") S.hid = m[2] || ""; if (m[1] === "gt") S.gid = m[2] || ""; } }
function render() {
  if (!$("tabs")) return;
  [].forEach.call(document.querySelectorAll("[data-v]"), function (b) { var cur = b.dataset.v === S.view || (b.dataset.v === "more" && (/^(trend|ppl|fol)$/.test(S.view) || (/^(org|ms)$/.test(S.view) && window.innerWidth <= 760))); if (cur) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  ["map", "hot", "gt", "news", "ms", "org", "trend", "ppl", "fol"].forEach(function (v) { $("v-" + v).classList.toggle("on", v === S.view); });
  if (!S.loaded) { $("v-" + S.view).innerHTML = '<div class="loading"><div style="width:320px"><div class="skl"></div><div class="skl" style="width:70%"></div><div class="skl"></div><p style="text-align:center">Đang tải dữ liệu bệnh viện…</p></div></div>'; return; }
  ({ map: vMap, hot: vHot, gt: vGt, news: vNews, ms: vMs, org: vOrg, trend: vTrend, ppl: vPpl, fol: vFol })[S.view]();
  waitNote();
}
/* v1.3: chưa có dữ liệu ⇒ thẻ báo rõ đang nạp lần đầu (thay chữ "không khớp bộ lọc" dễ hiểu nhầm), tự hỏi lại 5 phút / lần */
function pend(on) { var e = document.querySelector(".pendc"); if (!on) { if (e) e.remove(); return; } if (e) return; e = document.createElement("div"); e.className = "pendc"; e.innerHTML = '<i></i>Đang tải dữ liệu bệnh viện…'; document.body.appendChild(e); }
function waitNote() {
  var old = document.querySelector(".waitn"); if (old) old.remove(); if (!S.empty) return;
  var box = S.view === "map" ? $("hlist") : $("v-" + S.view); if (!box) return;
  [].forEach.call(box.querySelectorAll(".empty"), function (e) { e.remove(); });
  var d = document.createElement("div"); d.className = "waitn";
  d.innerHTML = '<b>Đang đọc website bệnh viện lần đầu</b><p>Hệ thống đang mở từng website, đọc tin, khoa phòng, đội ngũ bác sĩ rồi tóm tắt. Lượt đầu mất khoảng 1 đến 2 giờ' + (S.run ? ' (bắt đầu lúc ' + esc(S.run) + ')' : '') + '. Xong sẽ tự hiện ở đây, sau đó cập nhật mỗi đêm.</p><button class="btn" type="button">' + I.ref + 'Kiểm tra lại</button>';
  d.querySelector("button").onclick = function () { this.disabled = true; load(true); };
  var hd = box.querySelector(".pagehd");
  if (S.view === "map") box.prepend(d); else if (hd) hd.parentNode.insertBefore(d, hd.nextSibling); else box.prepend(d);
}

/* ═════════ BẢN ĐỒ ═════════ */
var MAP = { W: 1000, H: 1400, built: false };
function proj(lng, lat) { var k = 78; return [(lng - 101.8) * k * 0.96, (23.6 - lat) * k]; }
function vMap() {
  var el = $("v-map"), hs = hospList();
  if (!el.querySelector(".mapv")) {
    el.innerHTML = '<div class="mapv" id="mapv"><aside class="side" id="side" data-snap="peek"><div class="hd" id="sidehd"><span class="grab" id="grab"></span><h2 id="sidet">Bệnh viện đã theo dõi</h2><div class="frow"><div class="chips" id="spchips"></div><div class="chips" id="ochips"></div></div></div><div class="hlist" id="hlist"></div></aside>' +
      '<div class="mapbox" id="mapbox"><svg id="msvg" xmlns="http://www.w3.org/2000/svg"></svg><div class="mstat" id="mstat"></div><div class="mtools"><button id="zin" title="Phóng to">' + I.plus + '</button><button id="zout" title="Thu nhỏ">' + I.minus + '</button><button id="zall" title="Cả nước">' + I.home + '</button></div>' +
      '<div class="legend"><b>Chú thích</b>' + ["mat", "rhm"].map(function (k) { return '<span><i class="dot" style="background:' + SPC[k] + '"></i>' + SPN[k] + '</span>'; }).join("") + '<span><i class="dot dia"></i>Hội nghị tại Việt Nam</span><span><i class="dot" style="background:#8C9BAD;opacity:.6"></i>Cơ sở mắt · RHM chưa theo dõi (' + csytRows().filter(function (r) { return !S.H[r[0]]; }).length + ')</span></div><div class="tip hide" id="tip"></div></div>' +
      '<div class="det-pane hide" id="det"></div></div>';
    buildMap(); wireMap();
    wireSheet();
  }
  $("spchips").innerHTML = [["all", "Tất cả"], ["mat", "Nhãn khoa"], ["rhm", "Nha khoa"]].map(function (c) { return '<button class="chip" data-sp="' + c[0] + '" aria-pressed="' + (S.spec === c[0]) + '">' + (c[0] !== "all" ? '<i style="background:' + SPC[c[0]] + '"></i>' : "") + c[1] + '</button>'; }).join("");
  $("ochips").innerHTML = [["all", "Công + tư"], ["cl", "Công lập"], ["tn", "Tư nhân"]].map(function (c) { return '<button class="chip" data-own="' + c[0] + '" aria-pressed="' + (S.own === c[0]) + '">' + c[1] + '</button>'; }).join("") + '<button class="chip" id="onlyf" aria-pressed="' + S.onlyFol + '">' + I.star.replace("<svg", '<svg width="13" height="13"') + 'Tôi theo dõi</button>';
  [].forEach.call($("spchips").children, function (b) { b.onclick = function () { S.spec = b.dataset.sp; saveUi(); vMap(); }; });
  [].forEach.call(document.querySelectorAll("[data-own]"), function (b) { b.onclick = function () { S.own = b.dataset.own; vMap(); }; });
  $("onlyf").onclick = function () { S.onlyFol = !S.onlyFol; vMap(); };
  $("sidet").textContent = "Bệnh viện đã theo dõi · " + hs.length;
  $("hlist").innerHTML = hs.length ? hs.map(hRow).join("") : '<div class="empty">Chưa có bệnh viện nào khớp bộ lọc.</div>';
  [].forEach.call($("hlist").children, function (r) { if (r.dataset.id) r.onclick = function () { openH(r.dataset.id); }; });
  var all = Object.keys(S.H).map(function (k) { return S.H[k]; });
  $("mstat").innerHTML = '<div><b>' + all.filter(function (h) { return h.ok; }).length + '</b><span>bệnh viện<i class="lg-only"> đã theo dõi</i></span></div><div><b>' + S.posts.filter(function (p) { return age(p.d) <= 30; }).length + '</b><span>tin<i class="lg-only"> mới</i> 30 ngày</span></div><div><b>' + (S.EV || []).filter(function (e) { return e.a && age(e.a) <= 0 && age(e.a) >= -120; }).length + '</b><span>hội nghị<i class="lg-only"> sắp tới</i></span></div>';
  drawMarkers(hs);
  if (S.hid && S.H[S.hid]) showDet(S.hid, true); else { $("det").classList.add("hide"); $("mapv").classList.remove("det"); }
}
/* điện thoại: ngăn kéo danh sách 3 nấc (thấp · nửa · cao), kéo ở tay nắm / tiêu đề */
function wireSheet() {
  var side = $("side"), hd = $("sidehd"), st = null, H = function () { return $("mapv").getBoundingClientRect().height; };
  var snaps = function () { return { peek: 132, half: Math.round(H() * 0.5), full: Math.round(H() * 0.92) }; };
  function set(k) { side.dataset.snap = k; side.style.height = ""; }
  hd.addEventListener("pointerdown", function (e) { if (window.innerWidth > 760 || e.target.closest(".chip")) return; st = { y: e.clientY, h: side.getBoundingClientRect().height, moved: 0 }; side.style.transition = "none"; hd.setPointerCapture(e.pointerId); });
  hd.addEventListener("pointermove", function (e) { if (!st) return; var dy = st.y - e.clientY; st.moved = Math.abs(dy); if (st.moved > 3) side.style.height = Math.max(110, Math.min(H() * 0.95, st.h + dy)) + "px"; });
  hd.addEventListener("pointerup", function (e) { if (!st) return; side.style.transition = ""; var sn = snaps(), h = side.getBoundingClientRect().height, k = "peek";
    if (st.moved <= 3) { var order = ["peek", "half", "full"], cur = order.indexOf(side.dataset.snap); if (e.target.closest("#grab,#sidet")) k = order[(cur + 1) % 3]; else { st = null; return; } }
    else { var best = 1e9; Object.keys(sn).forEach(function (x) { var d = Math.abs(sn[x] - h); if (d < best) { best = d; k = x; } }); }
    st = null; set(k); });
}
function hospList() {
  return Object.keys(S.H).map(function (k) { return S.H[k]; }).filter(function (h) {
    if (S.spec !== "all" && h.sp !== S.spec) return false; if (S.own !== "all" && h.own !== S.own) return false; if (S.onlyFol && !isFol(h.id)) return false; return true;
  }).sort(function (a, b) { return (b.n30 - a.n30) || (b.n90 - a.n90) || (a.pri - b.pri) || (b.lastD || "").localeCompare(a.lastD || ""); });
}
function hRow(h) {
  return '<div class="hrow' + (h.id === S.hid ? " on" : "") + '" data-id="' + esc(h.id) + '">' + logo(h) + '<div style="min-width:0"><b>' + esc(h.n) + '</b><small><i class="dot" style="background:' + SPC[hSp(h)] + '"></i>' + esc(SPN[h.sp] || "") + ' · ' + esc(h.p || "") + (isFol(h.id) ? ' · theo dõi' : '') + '</small>' +
    (h.ok ? '' : '<small style="color:var(--warn)">Chưa vào được website</small>') + '</div><div class="n"><b>' + h.n30 + '</b><br>tin 30 ngày</div></div>';
}
function buildMap() {
  var svg = $("msvg"), g = window.WM_DATA && WM_DATA.vnGeo, out = [], minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
  function ring(r) { var o = [], lx = 1e9, ly = 1e9, n = r.length;
    r.forEach(function (c, i) { var p = proj(c[0], c[1]); minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]);
      if (i && i < n - 1 && Math.abs(p[0] - lx) + Math.abs(p[1] - ly) < 0.7) return; lx = p[0]; ly = p[1]; o.push((o.length ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)); });
    return o.length > 2 ? o.join("") + "Z" : ""; }
  (g ? g.features : []).forEach(function (f) { var gm = f.geometry, polys = gm.type === "Polygon" ? [gm.coordinates] : gm.coordinates;
    out.push('<path class="prov" data-p="' + esc(f.properties.n) + '" d="' + polys.map(function (pl) { return pl.map(ring).join(""); }).join("") + '"><title>' + esc(f.properties.n) + '</title></path>'); });
  var hs = proj(111.9, 16.4), ts = proj(114.3, 9.9);
  out.push('<g class="isl"><circle cx="' + hs[0] + '" cy="' + hs[1] + '" r="2" fill="#8C9BAD"/><text x="' + (hs[0] - 40) + '" y="' + (hs[1] + 16) + '">Quần đảo Hoàng Sa</text><circle cx="' + ts[0] + '" cy="' + ts[1] + '" r="2" fill="#8C9BAD"/><text x="' + (ts[0] - 40) + '" y="' + (ts[1] + 16) + '">Quần đảo Trường Sa</text></g>');
  out.push('<g id="gcs">' + csytRows().filter(function (r) { return r[8]; }).map(function (r) { var p = proj(r[9], r[8]); return '<circle class="cs" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="1.5"/>'; }).join("") + '</g><g id="grings"></g><g id="gmk"></g><g id="glab"></g>');
  svg.innerHTML = out.join("");
  maxx = Math.max(maxx, ts[0] + 70, hs[0] + 70);
  MAP.full = [minx - 16, miny - 16, (maxx - minx) + 32, (maxy - miny) + 32];
  svg.setAttribute("viewBox", MAP.full.join(" "));
  requestAnimationFrame(function () { zoomTo((S.vb || MAP.full).slice(), 0); });
}
function vbGet() { return $("msvg").getAttribute("viewBox").split(/[\s,]+/).map(Number); }
function zoomTo(box, dur) {
  var svg = $("msvg"), r = svg.getBoundingClientRect(), ar = r.width / Math.max(1, r.height);
  var w = box[2], h = box[3]; if (w / h > ar) { var nh = w / ar; box = [box[0], box[1] - (nh - h) / 2, w, nh]; } else { var nw = h * ar; box = [box[0] - (nw - w) / 2, box[1], nw, h]; }
  S.vb = box; svg.classList.add("mm-moving");
  var done = function () { svg.classList.remove("mm-moving"); labels(); };
  if (dur !== 0 && window.MM && MM.tween) MM.tween(vbGet(), box, dur || 420, function (v) { svg.setAttribute("viewBox", v.map(function (n) { return n.toFixed(2); }).join(" ")); sizeMarks(v); }, "io").then(done);
  else { svg.setAttribute("viewBox", box.map(function (n) { return n.toFixed(2); }).join(" ")); done(); }
}
function zoomBy(f, cx, cy) { var v = S.vb && S._live ? S.vb : vbGet(); cx = cx == null ? v[0] + v[2] / 2 : cx; cy = cy == null ? v[1] + v[3] / 2 : cy; var w = Math.max(40, Math.min(MAP.full[2] * 1.4, v[2] * f)), h = v[3] * (w / v[2]);
  S.vb = [cx - (cx - v[0]) * (w / v[2]), cy - (cy - v[1]) * (h / v[3]), w, h]; setVb(S.vb, true); }
/* v1.4: đặt khung nhìn 1 lần / khung hình; đang phóng ⇒ ẩn tên + chấm phụ, dừng 140 ms mới vẽ lại tên (bớt giật) */
function setVb(v, live) { S._live = v; if (!S._raf) S._raf = requestAnimationFrame(function () { S._raf = 0; var svg = $("msvg"); if (!svg || !S._live) return; svg.setAttribute("viewBox", S._live.map(function (n) { return n.toFixed(2); }).join(" ")); sizeMarks(); }); if (live) { var svg = $("msvg"); if (svg) svg.classList.add("mm-moving"); clearTimeout(S._lt); S._lt = setTimeout(function () { S._live = null; var s2 = $("msvg"); if (s2) s2.classList.remove("mm-moving"); labels(); }, 140); } }
function wireMap() {
  var svg = $("msvg"), tip = $("tip"), drag = null, pts = {};
  $("zin").onclick = function () { zoomBy(0.6); }; $("zout").onclick = function () { zoomBy(1.6); }; $("zall").onclick = function () { S.vb = null; zoomTo(MAP.full.slice()); };
  svg.addEventListener("wheel", function (e) { e.preventDefault(); var p = svgPt(e); zoomBy(e.deltaY > 0 ? 1.18 : 0.85, p[0], p[1]); }, { passive: false });
  svg.addEventListener("pointerdown", function (e) { pts[e.pointerId] = [e.clientX, e.clientY]; if (Object.keys(pts).length === 1) drag = { x: e.clientX, y: e.clientY, v: vbGet(), moved: 0 }; else drag = { pinch: dist(), v: vbGet() }; });
  window.addEventListener("pointermove", function (e) {
    if (!drag || !pts[e.pointerId]) return; pts[e.pointerId] = [e.clientX, e.clientY]; var r = svg.getBoundingClientRect();
    if (drag.pinch) { var d = dist(), f = drag.pinch / Math.max(1, d), v = drag.v, w = v[2] * f, h = v[3] * f; S.vb = [v[0] + (v[2] - w) / 2, v[1] + (v[3] - h) / 2, w, h]; setVb(S.vb, true); return; }
    var dx = (e.clientX - drag.x) * drag.v[2] / r.width, dy = (e.clientY - drag.y) * drag.v[3] / r.height; drag.moved = Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
    if (drag.moved > 4) { svg.classList.add("drag"); S.vb = [drag.v[0] - dx, drag.v[1] - dy, drag.v[2], drag.v[3]]; setVb(S.vb); }
  });
  window.addEventListener("pointerup", function (e) { delete pts[e.pointerId]; if (drag && !Object.keys(pts).length) { svg.classList.remove("drag"); if (drag.moved > 4 || drag.pinch) setTimeout(labels, 30); setTimeout(function () { drag = null; }, 0); } });
  function dist() { var k = Object.keys(pts); if (k.length < 2) return 1; var a = pts[k[0]], b = pts[k[1]]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  svg.addEventListener("click", function (e) {
    if (drag && drag.moved > 4) return; var t = e.target;
    if (t.classList.contains("mk")) { openH(t.dataset.id); return; }
    if (t.classList.contains("evm")) { openEv(+t.dataset.ev); return; }
    if (t.classList.contains("prov")) { [].forEach.call(svg.querySelectorAll(".prov.on"), function (x) { x.classList.remove("on"); }); t.classList.add("on"); var b = t.getBBox(); zoomTo([b.x - 20, b.y - 20, b.width + 40, b.height + 40]); }
  });
  svg.addEventListener("mousemove", function (e) { var t = e.target; if (t.classList.contains("mk")) { var h = S.H[t.dataset.id], r = $("mapbox").getBoundingClientRect(); tip.innerHTML = esc(h.n) + ' · ' + h.n30 + ' tin 30 ngày'; tip.style.left = (e.clientX - r.left) + "px"; tip.style.top = (e.clientY - r.top) + "px"; tip.classList.remove("hide"); } else tip.classList.add("hide"); });
  svg.addEventListener("mouseleave", function () { tip.classList.add("hide"); });
}
function svgPt(e) { var svg = $("msvg"), r = svg.getBoundingClientRect(), v = vbGet(); return [v[0] + (e.clientX - r.left) / r.width * v[2], v[1] + (e.clientY - r.top) / r.height * v[3]]; }
function drawMarkers(hs) {
  var g = $("gmk"); if (!g) return; var set = {}; hs.forEach(function (h) { set[h.id] = 1; });
  var all = Object.keys(S.H).map(function (k) { return S.H[k]; }).filter(function (h) { return h.lat; });
  S._dim = {}; S._mk = null;
  g.innerHTML = all.map(function (h) { var p = proj(h.lng, h.lat), r = 4 + Math.min(5, Math.sqrt(h.n90 || 0)); h._xy = p; if (!set[h.id]) S._dim[h.id] = 1;
    return '<circle class="mk' + (h.id === S.hid ? " on" : "") + (set[h.id] ? "" : " dim") + '" data-id="' + esc(h.id) + '" data-r="' + ((set[h.id] ? 7 : 5) + Math.min(5, Math.sqrt(h.n90 || 0))).toFixed(2) + '" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + SPC[hSp(h)] + '"/>'; }).join("");
  /* v1.3: hội nghị tổ chức tại Việt Nam (sắp diễn ra / trong 12 tháng) — ô vuông tím */
  g.innerHTML += (S.EV || []).filter(function (e) { return e.ll && (!e.a || age(e.a) <= 365); }).map(function (e) { var p = proj(e.ll[1], e.ll[0]);
    return '<rect class="evm" data-ev="' + e.i + '" data-x="' + p[0].toFixed(1) + '" data-y="' + p[1].toFixed(1) + '" x="' + p[0].toFixed(1) + '" y="' + p[1].toFixed(1) + '" width="1" height="1" rx="2" transform="rotate(45 ' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')"><title>' + esc(e.n + " · " + evDate(e)) + '</title></rect>'; }).join("");
  var hot = all.filter(function (h) { return h.posts.some(function (p) { return age(p.d) <= 3; }); }).slice(0, 4);
  $("grings").innerHTML = hot.map(function (h) { return '<circle class="ring" cx="' + h._xy[0] + '" cy="' + h._xy[1] + '" r="6" stroke="' + SPC[hSp(h)] + '"/>'; }).join("");
  labels();
}
function labels() {
  /* v1.3: chấm và tên bệnh viện giữ cỡ cố định trên màn hình (không bé lại khi xem cả nước), tên bệnh viện đang lọc luôn hiện */
  var g = $("glab"), svg = $("msvg"); if (!g || !svg) return; var v = vbGet(), W = svg.getBoundingClientRect().width || 1, u = v[2] / W, zoom = MAP.full[2] / v[2];
  sizeMarks(v);
  var fs = (window.innerWidth <= 760 ? 12.5 : 13.5) * u, list = Object.keys(S.H).map(function (k) { return S.H[k]; })
    .filter(function (h) { return h._xy && h._xy[0] > v[0] && h._xy[0] < v[0] + v[2] && h._xy[1] > v[1] && h._xy[1] < v[1] + v[3]; })
    .filter(function (h) { return zoom >= 2.2 || !(S._dim || {})[h.id]; })
    .sort(function (a, b) { return (b.n90 || 0) - (a.n90 || 0); }).slice(0, zoom >= 2.2 ? 40 : 14), used = [];
  g.innerHTML = list.filter(function (h) { var x = h._xy[0] / u, y = h._xy[1] / u, w = short(h.n).length * 7.2 + 14;
      if (used.some(function (r) { return x < r[0] + r[2] && x + w > r[0] && Math.abs(y - r[1]) < 17; })) return false; used.push([x, y, w]); return true; })
    .map(function (h) { return '<text class="mlab" x="' + (h._xy[0] + 11 * u) + '" y="' + (h._xy[1] + 4.5 * u) + '" style="font-size:' + fs.toFixed(3) + 'px;stroke-width:' + (3.5 * u).toFixed(3) + 'px">' + esc(short(h.n)) + '</text>'; }).join("");
}
function sizeMarks(v) {
  var svg = $("msvg"); if (!svg) return; v = v || vbGet(); var W = svg.getBoundingClientRect().width || 1, u = v[2] / W, zoom = MAP.full[2] / v[2];
  if (!S._mk || S._mkG !== $("gmk")) { S._mkG = $("gmk"); S._mk = { mk: [].slice.call(document.querySelectorAll("#gmk .mk")), ev: [].slice.call(document.querySelectorAll("#gmk .evm")), cs: [].slice.call(document.querySelectorAll("#gcs .cs")) }; }
  S._mk.mk.forEach(function (c) { c.setAttribute("r", (+c.dataset.r) * u); });
  [].forEach.call(document.querySelectorAll("#grings .ring"), function (c) { c.setAttribute("r", 13 * u); });
  [].forEach.call(document.querySelectorAll("#grings .tpin"), function (c) { c.setAttribute("r", 7 * u); });
  var csr = (zoom < 2 ? 2.2 : 3.2) * u; S._mk.cs.forEach(function (c) { c.setAttribute("r", csr); });
  S._mk.ev.forEach(function (c) { var k = 7 * u; c.setAttribute("width", 2 * k); c.setAttribute("height", 2 * k); c.setAttribute("x", +c.dataset.x - k); c.setAttribute("y", +c.dataset.y - k); });
}
function short(n) { return String(n).replace(/^Bệnh viện\s+/i, "BV ").replace(/Răng Hàm Mặt/g, "RHM").replace(/Trung ương/g, "TW").replace(/Thành phố Hồ Chí Minh|TP\. Hồ Chí Minh/g, "TP.HCM"); }
function openH(id) {
  S.hid = id; S.htab = "tong"; history.pushState(null, "", "#/map/" + id);
  if (S.view !== "map") { S.view = "map"; render(); } else { vMap(); }
  var h = S.H[id]; if (h && h.lat) { if (!h._xy) h._xy = proj(h.lng, h.lat); flyTo(h._xy, 0, 480); }
}

/* ═════════ HỒ SƠ BỆNH VIỆN ═════════ */
function showDet(id) {
  var h = S.H[id], el = $("det"); if (!h) return; $("mapv").classList.add("det"); el.classList.remove("hide");
  var cover = coverOf(h);
  var sp = '<span class="tag sp" style="background:' + SPC[hSp(h)] + '">' + esc(SPN[h.sp] || "") + '</span>';
  el.innerHTML = '<div class="dbar" id="dbar"><button id="dback" aria-label="Quay lại"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><b>' + esc(h.n) + '</b></div><div class="cover" style="--c:' + SPC[hSp(h)] + '">' + coverImg(h) + '<button class="x" id="dx" aria-label="Đóng">' + I.x + '</button></div>' +
    '<div class="phead">' + logo(h, "lg") + '<h1>' + esc(h.n) + '</h1><div class="meta">' + tagsOf(h, sp) + '</div>' +
    '<div class="contact">' + (h.addr ? '<div>' + I.pin + esc(h.addr) + '</div>' : '') + (h.phone ? '<div>' + I.tel + esc(h.phone) + '</div>' : '') + (h.site ? '<div>' + I.web + '<a href="' + esc(h.site) + '" target="_blank" rel="noopener">' + esc(h.site.replace(/^https?:\/\//, "")) + '</a></div>' : '') + '</div>' +
    '<div class="prow"><button class="btn' + (isFol(h.id) ? " on" : "") + '" id="dfol">' + (isFol(h.id) ? I.starF : I.star) + (isFol(h.id) ? "Đang theo dõi" : "Theo dõi") + '</button><button class="btn" id="dcrawl">' + I.ref + 'Cập nhật ngay</button><button class="btn" id="dfull">' + I.org + 'Hồ sơ đầy đủ</button></div></div>' +
    '<div class="kpis"><div><b>' + h.n30 + '</b><span>Tin 30 ngày</span></div><div><b>' + h.n90 + '</b><span>Tin 90 ngày</span></div><div><b>' + h.staff.length + '</b><span>Bác sĩ · KOL</span></div><div><b>' + unitCount(h) + '</b><span>Khoa · phòng</span></div></div>' +
    '<div class="ptabs" role="tablist">' + [["tong", "Tổng quan"], ["gt", "Giới thiệu & tổ chức"], ["dv", "Chuyên khoa & dịch vụ"], ["ns", "Key stakeholder"], ["tin", "Tin mới"], ["ms", "Đấu thầu & mua sắm"], ["nc", "Nghiên cứu · đào tạo"]].map(function (t) { return '<button role="tab" data-t="' + t[0] + '" aria-selected="' + (S.htab === t[0]) + '">' + t[1] + '</button>'; }).join("") + '</div><div class="pbody" id="pbody"></div>';
  el.onscroll = function () { $("dbar").classList.toggle("on", el.scrollTop > 150); };
  $("dback").onclick = function () { $("dx").click(); };
  $("dx").onclick = function () { S.hid = ""; history.pushState(null, "", "#/map"); el.classList.add("hide"); $("mapv").classList.remove("det"); vMap(); };
  $("dfol").onclick = function () { follow(h.id, !isFol(h.id)); };
  $("dcrawl").onclick = function () { crawlNow([h.id]); };
  $("dfull").onclick = function () { S.gtab = "gt"; go("gt", h.id); };
  [].forEach.call(el.querySelectorAll("[data-t]"), function (b) { b.onclick = function () { S.htab = b.dataset.t; [].forEach.call(el.querySelectorAll("[data-t]"), function (x) { x.setAttribute("aria-selected", x === b); }); pbody(h); }; });
  pbody(h);
}
function pbody(h) {
  var b = $("pbody"), t = S.htab, out = "";
  if (t === "tong") {
    if (!h.ok) out += '<div class="why">Chưa vào được website của bệnh viện này' + (h.err && h.err[0] ? " (" + esc(h.err[0]) + ")" : "") + '. Bấm Theo dõi rồi nhập đúng địa chỉ website ở mục Theo dõi.</div>';
    var pc = {}; h.posts.forEach(function (p) { p.proc.forEach(function (k) { pc[k] = (pc[k] || 0) + 1; }); });
    var pk = Object.keys(pc).sort(function (a, b) { return pc[b] - pc[a]; });
    if (pk.length) out += '<div class="sec"><h3>Thủ thuật được nhắc tới</h3><div class="dlist">' + pk.map(function (k) { return '<a href="#/trend" data-proc="' + k + '">' + esc((PROC[k] || [, k])[1]) + ' · ' + pc[k] + '</a>'; }).join("") + '</div></div>';
    var P = h.prof;
    if (P && cleanTq(P.tq)) out += '<div class="sec"><h3>Giới thiệu</h3><p class="tq">' + esc(cleanTq(P.tq)) + '</p>' + factsHtml(h) + '<button class="more" data-gt="gt">Xem giới thiệu, sơ đồ tổ chức và từng khoa</button></div>';
    else { var ab = h.about || h.desc; if (ab) out += '<div class="sec"><h3>Giới thiệu</h3><div class="about clip" id="ab">' + esc(ab) + '</div><button class="more" id="abm">Xem thêm</button></div>'; }
    out += galHtml(h, 6);
    if (P && P.ld && P.ld.length) out += '<div class="sec"><h3>Ban lãnh đạo</h3><div class="ppl">' + P.ld.slice(0, 6).map(function (x) { return pp({ ten: x.ten, hv: x.hv, role: x.chuc_vu, img: x.img }); }).join("") + '</div></div>';
    var tc = techList(h).slice(0, 6); if (tc.length) out += '<div class="sec"><h3>Công nghệ · dịch vụ nổi bật</h3><div class="tchips">' + tc.map(techChip).join("") + '</div><button class="more" data-gt="dv">Xem chuyên khoa & dịch vụ</button></div>';
    if (h.posts.length) out += '<div class="sec"><h3>Tin mới nhất</h3>' + h.posts.slice(0, 5).map(card).join("") + '</div>';
    if (!out) out = '<div class="empty">Chưa có dữ liệu. Bấm "Cập nhật ngay" để lấy thông tin.</div>';
  } else if (t === "tin") out = h.posts.length ? h.posts.slice(0, 60).map(card).join("") : '<div class="empty">Chưa có bài.</div>';
  else if (t === "ns") out = staffHtml(h);
  else if (t === "gt") out = gtHtml(h, false);
  else if (t === "dv") out = dvHtml(h);
  else if (t === "ms") out = msHosp(h);
  else if (t === "nc") { var nc = h.posts.filter(function (p) { return p.s === "nghien_cuu" || p.s === "dao_tao"; }); out = nc.length ? nc.map(card).join("") : '<div class="empty">Chưa có bài nghiên cứu / đào tạo.</div>'; }
  b.innerHTML = out; wireCards(b);
  if ($("abm")) $("abm").onclick = function () { $("ab").classList.toggle("clip"); this.textContent = $("ab").classList.contains("clip") ? "Xem thêm" : "Thu gọn"; };
  wireProf(b, h, function (k) { S.htab = k; [].forEach.call(document.querySelectorAll("#det [data-t]"), function (x) { x.setAttribute("aria-selected", x.dataset.t === k); }); pbody(h); });
  [].forEach.call(b.querySelectorAll("[data-proc]"), function (a) { a.onclick = function (e) { e.preventDefault(); S.tspec = PROC[a.dataset.proc][0]; S.tproc = a.dataset.proc; go("trend"); }; });
}
var ROLE_ORDER = /giám đốc|viện trưởng|chủ tịch/i, ROLE_HEAD = /trưởng|phụ trách/i;
function staffHtml(h) {
  if (h.prof && (h.prof.ld || []).length) return leadHtml(h) + '<div class="sec"><h3>Danh bạ bác sĩ · KOL từ website</h3>' + staffHtml0(h) + '</div>';
  return staffHtml0(h);
}
function initials(n) { var w = String(n).split(/\s+/); return ((w[w.length - 2] || "")[0] || "") + ((w[w.length - 1] || "")[0] || ""); }
function pp(s, extra) { return '<div class="pp">' + (s.img ? '<img src="' + esc(s.img) + '" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.outerHTML=\'<div class=av>' + esc(initials(s.ten)) + '</div>\'">' : '<div class="av">' + esc(initials(s.ten)) + '</div>') +
  '<b>' + esc(s.ten) + '</b><small>' + esc(s.hv) + '</small>' + (s.role ? '<small class="rl">' + esc(s.role) + '</small>' : '') + (extra || '') + '</div>'; }

/* ── thẻ tin + cửa sổ đọc ── */
function stTag(s) { return s ? '<span class="st" style="background:' + (STC[s] || "#7A869A") + '">' + esc(STN[s] || s) + '</span>' : ''; }
/* v1.4: ảnh bài không có / không tải được (web bệnh viện chặn, ảnh giữ chỗ 1 điểm ảnh) ⇒ ô LOGO bệnh viện, không để ô chữ nhật trống */
function htile(h, cls, big) { var c = SPC[hSp(h)] || "#3F5B74", u = h.logo || h.icon;
  return '<div class="' + (cls || "th") + ' htile' + (big ? " big" : "") + '" style="--c:' + c + '">' + (u ? '<img class="hl" src="' + esc(u) + '" alt="" referrerpolicy="no-referrer" loading="lazy" data-c="' + c + '" data-t="' + esc(monoT(h)) + '" onerror="window.__lgx(this)" onload="window.__lgok(this)">' : '<div class="hlm" style="background:' + c + '">' + esc(monoT(h)) + '</div>') + (big ? '<span>' + esc(short(h.n || "")) + '</span>' : '') + '</div>'; }
window.__lgx = function (im) { var d = document.createElement("div"); d.className = "hlm"; d.style.background = im.dataset.c; d.textContent = im.dataset.t; im.replaceWith(d); };
window.__lgok = function (im) { if (im.naturalWidth < 16 || im.naturalHeight < 16) window.__lgx(im); };
window.__pimx = function (im, i) { var p = S.posts.find(function (x) { return x.i === i; }) || {}; var w = document.createElement("div"); w.innerHTML = htile(S.H[p.h] || {}, im.dataset.cls, im.dataset.big === "1"); im.replaceWith(w.firstChild); };
window.__pimok = function (im, i) { if (im.naturalWidth < 60 || im.naturalHeight < 40) window.__pimx(im, i); };
function pimg(p, cls, big) { var h = S.H[p.h] || {}; if (!p.img) return htile(h, cls, big);
  return '<img class="' + cls + '" src="' + esc(p.img) + '" alt="" referrerpolicy="no-referrer" loading="lazy" data-cls="' + cls + '" data-big="' + (big ? 1 : 0) + '" onerror="window.__pimx(this,' + p.i + ')" onload="window.__pimok(this,' + p.i + ')">'; }
function thumb(p, cls) { return pimg(p, cls || "th"); }
function card(p) {
  var h = S.H[p.h] || {};
  return '<div class="card" data-p="' + p.i + '">' + thumb(p) + '<div style="min-width:0"><b>' + esc(p.t) + '</b>' + (p.sum ? '<p>' + esc(p.sum) + '</p>' : (p.lead ? '<p>' + esc(p.lead) + '</p>' : '')) +
    '<div class="ln">' + stTag(p.s) + hanTag(p) + p.proc.slice(0, 2).map(function (k) { return '<span class="pc">' + esc((PROC[k] || [, k])[1]) + '</span>'; }).join("") + '<span>' + esc(short(h.n || "")) + ' · ' + fmtD(p.d) + '</span></div></div></div>';
}
function wireCards(root) { [].forEach.call(root.querySelectorAll("[data-p]"), function (c) { c.onclick = function () { readPost(+c.dataset.p); }; }); }
function readPost(i) {
  var p = S.posts.find(function (x) { return x.i === i; }); if (!p) return; var h = S.H[p.h] || {};
  var ov = document.createElement("div"); ov.className = "ov";
  ov.innerHTML = '<article class="modal" role="dialog" aria-modal="true"><div class="mim">' + media(p, true) + '<button class="x" aria-label="Đóng">' + I.x + '</button></div><div class="bd">' +
    '<div class="ln" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' + stTag(p.s) + p.proc.map(function (k) { return '<span class="pc">' + esc((PROC[k] || [, k])[1]) + '</span>'; }).join("") + '</div>' +
    '<h2>' + esc(p.t) + '</h2><div class="src" style="display:flex;align-items:center;gap:8px;color:var(--t3);font-size:14.5px;cursor:pointer" id="mh">' + logo(h, "logo") + '<span><b style="color:var(--t1)">' + esc(h.n || "") + '</b><br>' + fmtD(p.d) + '</span></div>' +
    (p.sum ? '<div class="sum">' + esc(p.sum) + '</div>' : '') +
    (p.hang || p.han ? '<div class="kv">' + (p.hang ? '<div><span>Hàng hoá · dịch vụ cần mua</span><b>' + esc(p.hang) + '</b></div>' : '') + (p.han ? '<div><span>Hạn nộp</span><b>' + fmtDay(p.han) + ' ' + hanTag(p) + '</b></div>' : '') + '</div>' : '') +
    (p.tech.length ? '<div class="tchips" style="margin:10px 0">' + p.tech.map(function (x) { return techChip({ ten: x[0], loai: x[1] }); }).join("") + '</div>' : '') +
    (p.lead ? '<p class="lead2">' + esc(p.lead) + '…</p>' : '') + attHtml(p) + '<p><a class="btn pri" href="' + esc(p.u) + '" target="_blank" rel="noopener">Đọc bài gốc trên website bệnh viện</a></p></div></article>';
  document.body.appendChild(ov);
  var close = function () { ov.remove(); document.removeEventListener("keydown", kd); }; var kd = function (e) { if (e.key === "Escape") close(); };
  ov.onclick = function (e) { if (e.target === ov) close(); }; ov.querySelector(".x").onclick = close; document.addEventListener("keydown", kd);
  ov.querySelector("#mh").onclick = function () { close(); openH(p.h); };
}

/* ═════════ TIN MỚI (kiểu đọc báo) ═════════ */
function fbar(extra) {
  return '<div class="fbar"><div class="seg" id="fsp">' + [["all", "Tất cả"], ["mat", "Nhãn khoa"], ["rhm", "Nha khoa"]].map(function (c) { return '<button data-sp="' + c[0] + '" aria-pressed="' + (S.spec === c[0]) + '">' + c[1] + '</button>'; }).join("") + '</div>' +
    '<span class="sep"></span><div class="seg" id="frg">' + [[7, "7 ngày"], [30, "30 ngày"], [90, "90 ngày"], [365, "1 năm"]].map(function (c) { return '<button data-r="' + c[0] + '" aria-pressed="' + (S.range === c[0]) + '">' + c[1] + '</button>'; }).join("") + '</div>' + (extra || "") + '</div>';
}
function wireFbar(fn) {
  [].forEach.call(document.querySelectorAll("#fsp button"), function (b) { b.onclick = function () { S.spec = b.dataset.sp; saveUi(); fn(); }; });
  [].forEach.call(document.querySelectorAll("#frg button"), function (b) { b.onclick = function () { S.range = +b.dataset.r; saveUi(); fn(); }; });
}
function lcIm(p, big) { return '<div class="im">' + pimg(p, "imx", big !== false) + '</div>'; }
function src(p) { var h = S.H[p.h] || {}; return '<div class="src">' + logo(h, "slg") + '<span>' + esc(h.n || "") + ' · ' + fmtD(p.d) + '</span></div>'; }
function fmtAt(a) { if (!a) return "—"; var d = new Date(a); return d.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" }); }

/* ═════════ v1.4: CHỦ ĐỀ HOT (thống kê chủ đề được nhắc nhiều nhất, kiểu Social Pulse) ═════════ */
var TECH_SKIP = /^(phẫu thuật|điều trị|khám|dịch vụ|kỹ thuật|máy|thiết bị|hệ thống|công nghệ)$/i;
function hotTopics(P, Q) {
  /* P = tin trong kỳ, Q = tin kỳ trước. Chủ đề = thủ thuật (PROC) + công nghệ / thiết bị Claude đọc được (tech) */
  var T = {};
  function add(list, cur) { list.forEach(function (p) { var ks = {};
    p.proc.forEach(function (k) { if (PROC[k]) ks["p:" + k] = [PROC[k][1], "Thủ thuật", PROC[k][0]]; });
    (p.tech || []).forEach(function (x) { var n = String(x[0] || "").trim(); if (n.length < 3 || n.length > 60 || TECH_SKIP.test(n)) return; ks["t:" + fold(n).replace(/[^a-z0-9]+/g, " ").trim()] = [n, x[1] === "dich_vu" ? "Dịch vụ" : "Công nghệ · thiết bị", (S.H[p.h] || {}).sp]; });
    Object.keys(ks).forEach(function (k) { var t = T[k] || (T[k] = { k: k, n: ks[k][0], ty: ks[k][1], sp: ks[k][2], cur: 0, prev: 0, H: {}, posts: [] }); if (cur) { t.cur++; t.H[p.h] = 1; t.posts.push(p); } else t.prev++; }); }); }
  add(P, true); add(Q, false);
  return Object.keys(T).map(function (k) { var t = T[k]; t.nh = Object.keys(t.H).length; return t; }).filter(function (t) { return t.cur > 0; })
    .sort(function (a, b) { return (b.cur - a.cur) || (b.nh - a.nh) || ((b.cur - b.prev) - (a.cur - a.prev)); });
}
function chgTag(cur, prev) {
  if (!prev) return cur >= 2 ? '<em class="hnew">Mới nổi</em>' : '<em class="hmut">Mới</em>';
  var x = Math.round((cur - prev) * 100 / prev); if (Math.abs(x) < 5) return '<em class="hmut">Như kỳ trước</em>';
  return '<em class="' + (x > 0 ? "hup" : "hdn") + '">' + (x > 0 ? "Tăng " : "Giảm ") + Math.abs(x) + '%</em>';
}
function weeks(list, n) { var w = []; for (var i = 0; i < n; i++) w.push(0); list.forEach(function (p) { var a = age(p.d); if (a >= 0 && a < n * 7) w[n - 1 - Math.floor(a / 7)]++; }); return w; }
function vHot() {
  var el = $("v-hot"), rg = S.hr || 30, sp = S.spec;
  var base = S.posts.filter(function (p) { return sp === "all" || p.sp.indexOf(sp) >= 0 || (S.H[p.h] || {}).sp === sp; });
  var P = base.filter(function (p) { return p.d && age(p.d) <= rg; }), Q = base.filter(function (p) { return p.d && age(p.d) > rg && age(p.d) <= rg * 2; });
  var tp = hotTopics(P, Q), top = tp.slice(0, 15); if (S.hsel && !top.some(function (t) { return t.k === S.hsel; })) top = top.concat(tp.filter(function (t) { return t.k === S.hsel; })); var mx = Math.max(1, (top[0] || {}).cur || 1);
  var procs = tp.filter(function (t) { return t.ty === "Thủ thuật"; }), techs = tp.filter(function (t) { return t.ty !== "Thủ thuật"; });
  var hs = {}; P.forEach(function (p) { hs[p.h] = (hs[p.h] || 0) + 1; }); var hl = Object.keys(hs).map(function (k) { return [S.H[k], hs[k]]; }).filter(function (x) { return x[0]; }).sort(function (a, b) { return b[1] - a[1]; });
  var st = {}; P.forEach(function (p) { if (p.s) st[p.s] = (st[p.s] || 0) + 1; }); var stl = Object.keys(st).sort(function (a, b) { return st[b] - st[a]; }), smx = Math.max(1, st[stl[0]] || 1);
  var up = (S.EV || []).filter(function (e) { return e.a && age(e.a) <= 0 && age(e.a) >= -120 && (sp === "all" || !e.ck || e.ck === sp); });
  var newT = tp.filter(function (t) { return !t.prev && t.cur >= 2; });
  var rgN = { 7: "7 ngày", 30: "30 ngày", 90: "90 ngày", 365: "12 tháng" }[rg];
  var o = '<div class="wrap"><div class="pagehd"><div><h1>Chủ đề hot</h1><p>Thủ thuật, công nghệ, dịch vụ được bệnh viện mắt · răng hàm mặt · nha khoa nhắc nhiều nhất trong ' + rgN + ' qua, so với ' + rgN + ' trước đó.</p></div></div>' +
    '<div class="fbar"><div class="seg" id="hsp">' + [["all", "Tất cả"], ["mat", "Nhãn khoa"], ["rhm", "Nha khoa"]].map(function (c) { return '<button data-sp="' + c[0] + '" aria-pressed="' + (sp === c[0]) + '">' + c[1] + '</button>'; }).join("") + '</div><span class="sep"></span>' +
    '<div class="seg" id="hrg">' + [[7, "7 ngày"], [30, "30 ngày"], [90, "90 ngày"], [365, "12 tháng"]].map(function (c) { return '<button data-r="' + c[0] + '" aria-pressed="' + (rg === c[0]) + '">' + c[1] + '</button>'; }).join("") + '</div></div>';
  o += '<div class="hkpis">' +
    hk("Tin trong kỳ", P.length, Q.length ? chgTag(P.length, Q.length) : "", Q.length + " tin " + rgN + " trước") +
    hk("Bệnh viện có tin mới", hl.length, "", "trên " + Object.keys(S.H).length + " cơ sở đang theo dõi") +
    hk("Chủ đề nóng nhất", top[0] ? esc(top[0].n) : "—", top[0] ? chgTag(top[0].cur, top[0].prev) : "", top[0] ? top[0].cur + " tin · " + top[0].nh + " bệnh viện" : "", "big") +
    hk("Chủ đề mới nổi", newT.length, "", newT.length ? newT.slice(0, 2).map(function (t) { return t.n; }).join(" · ") : "Chưa có chủ đề mới") +
    hk("Hội nghị sắp tới", up.length, "", up[0] ? up[0].n + " · " + evDate(up[0]) : "120 ngày tới") + '</div>';
  if (!P.length) o += '<div class="empty">Chưa có tin trong ' + rgN + ' qua. Chọn khoảng dài hơn.</div>';
  else {
    o += '<div class="hgrid"><section class="hsec"><div class="hhd"><h3>Bảng xếp hạng chủ đề</h3><span>Bấm 1 chủ đề để xem các tin</span></div><div class="hrank">' +
      top.map(function (t, i) { var col = SPC[t.sp] || "var(--steel)";
        return '<div class="hr' + (S.hsel === t.k ? " open" : "") + '" data-k="' + esc(t.k) + '"><button class="hrb"><span class="hn">' + (i + 1) + '</span><span class="hm"><b>' + esc(t.n) + '</b><small>' + esc(t.ty) + (t.sp ? ' · ' + esc(SPN[t.sp] || "") : '') + '</small></span>' +
          '<span class="hbar"><i style="width:' + Math.max(6, t.cur / mx * 100).toFixed(0) + '%;background:' + col + '"></i></span><span class="hc"><b>' + t.cur + '</b> tin · ' + t.nh + ' BV</span>' + chgTag(t.cur, t.prev) + spark(weeks(t.posts, 12), col) + '</button>' +
          (S.hsel === t.k ? '<div class="hposts">' + t.posts.slice(0, 6).map(card).join("") + (t.posts.length > 6 ? '<p class="muted">… và ' + (t.posts.length - 6) + ' tin khác</p>' : '') + '</div>' : '') + '</div>'; }).join("") + '</div></section>' +
      '<aside class="hrail">' +
      '<section class="hsec"><div class="hhd"><h3>Thủ thuật được nhắc tới</h3></div>' + (procs.length ? barList(procs.slice(0, 8).map(function (t) { return [t.n, t.cur, SPC[t.sp], t.k]; })) : '<p class="muted">Chưa có.</p>') + '</section>' +
      '<section class="hsec"><div class="hhd"><h3>Công nghệ · thiết bị · dịch vụ</h3></div>' + (techs.length ? '<div class="htags">' + techs.slice(0, 16).map(function (t) { return '<button class="htag" data-k="' + esc(t.k) + '">' + esc(t.n) + '<b>' + t.cur + '</b></button>'; }).join("") + '</div>' : '<p class="muted">Chưa có.</p>') + '</section>' +
      '<section class="hsec"><div class="hhd"><h3>Loại tin</h3></div>' + barList(stl.map(function (k) { return [STN[k] || k, st[k], STC[k]]; })) + '</section>' +
      '<section class="hsec"><div class="hhd"><h3>Bệnh viện sôi động nhất</h3></div>' + hl.slice(0, 6).map(function (x) { return '<button class="hhos" data-h="' + esc(x[0].id) + '">' + logo(x[0], "slg") + '<span>' + esc(short(x[0].n)) + '</span><b>' + x[1] + '</b></button>'; }).join("") + '</section>' +
      (up.length ? '<section class="hsec"><div class="hhd"><h3>Hội nghị sắp tới</h3></div>' + up.slice(0, 4).map(function (e) { return '<button class="hev" data-ev="' + e.i + '"><b>' + esc(e.n) + '</b><small>' + esc([evDate(e), e.c, e.q].filter(Boolean).join(" · ")) + '</small></button>'; }).join("") + '</section>' : '') +
      '</aside></div>';
  }
  el.innerHTML = o + '</div>';
  [].forEach.call(el.querySelectorAll("#hsp button"), function (b) { b.onclick = function () { S.spec = b.dataset.sp; saveUi(); vHot(); }; });
  [].forEach.call(el.querySelectorAll("#hrg button"), function (b) { b.onclick = function () { S.hr = +b.dataset.r; vHot(); }; });
  [].forEach.call(el.querySelectorAll(".hr .hrb, .htag, .hbl[data-k]"), function (b) { b.onclick = function () { var k = b.closest("[data-k]").dataset.k; S.hsel = S.hsel === k ? "" : k; vHot(); var r = el.querySelector('.hr[data-k="' + CSS.escape(k) + '"]'); if (r && S.hsel) r.scrollIntoView({ block: "nearest", behavior: "smooth" }); }; });
  [].forEach.call(el.querySelectorAll(".hhos"), function (b) { b.onclick = function () { openH(b.dataset.h); }; });
  [].forEach.call(el.querySelectorAll(".hev"), function (b) { b.onclick = function () { openEv(+b.dataset.ev); }; });
  wireCards(el);
}
function hk(lb, val, cmp, note, cls) { return '<div class="hk' + (cls ? " " + cls : "") + '"><span>' + esc(lb) + '</span><b>' + val + '</b>' + (cmp || "") + (note ? '<small>' + esc(note) + '</small>' : '') + '</div>'; }
function barList(L) { var mx = Math.max(1, Math.max.apply(null, L.map(function (x) { return x[1]; }))); return '<div class="hbars">' + L.map(function (x) { return '<div class="hbl"' + (x[3] ? ' data-k="' + esc(x[3]) + '" role="button" tabindex="0"' : '') + '><span>' + esc(x[0]) + '</span><span class="hbar"><i style="width:' + Math.max(4, x[1] / mx * 100).toFixed(0) + '%;background:' + (x[2] || "var(--steel)") + '"></i></span><b>' + x[1] + '</b></div>'; }).join("") + '</div>'; }

/* ═════════ XU HƯỚNG THỦ THUẬT ═════════ */
function vTrend() {
  var el = $("v-trend"), months = []; for (var i = 11; i >= 0; i--) { var d = new Date(Date.parse(TODAY)); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i); months.push(d.toISOString().slice(0, 7)); }
  var specs = [["mat", "Nhãn khoa"], ["rhm", "Nha khoa"]];
  var h = '<div class="wrap"><div class="pagehd"><div><h1>Xu hướng thủ thuật</h1><p>Số bài các bệnh viện nhắc tới từng nhóm thủ thuật · 12 tháng gần nhất · sản phẩm MMH liên quan</p></div></div>';
  if (S.tproc) { var P = S.posts.filter(function (p) { return p.proc.indexOf(S.tproc) >= 0; });
    h += '<div class="fbar"><button class="btn" id="tback">← Mọi thủ thuật</button><b style="font-size:17px;color:var(--navy)">' + esc(PROC[S.tproc][1]) + '</b><span style="color:var(--t3)">' + P.length + ' bài</span></div><div class="col">' + (P.length ? P.map(card).join("") : '<div class="empty">Chưa có bài.</div>') + '</div></div>';
    el.innerHTML = h; wireCards(el); $("tback").onclick = function () { S.tproc = ""; vTrend(); }; return; }
  h += '<div class="tgrid">' + specs.map(function (sp) {
    var ks = Object.keys(PROC).filter(function (k) { return PROC[k][0] === sp[0]; }).map(function (k) {
      var P = S.posts.filter(function (p) { return p.proc.indexOf(k) >= 0; }), by = months.map(function (m) { return P.filter(function (p) { return (p.d || "").slice(0, 7) === m; }).length; });
      var hs = {}; P.forEach(function (p) { hs[p.h] = (hs[p.h] || 0) + 1; }); var top = Object.keys(hs).sort(function (a, b) { return hs[b] - hs[a]; }).slice(0, 3);
      var mm = {}; (PMMH[k] || []).forEach(function (x) { mm[x] = 1; });
      var last3 = by.slice(-3).reduce(function (a, b) { return a + b; }, 0), prev3 = by.slice(-6, -3).reduce(function (a, b) { return a + b; }, 0);
      return { k: k, n: P.length, by: by, top: top, mm: Object.keys(mm), tr: last3 - prev3 };
    }).sort(function (a, b) { return b.n - a.n; });
    return '<div class="tcol"><h2><i class="dot" style="background:' + SPC[sp[0]] + '"></i>' + sp[1] + '</h2>' + ks.map(function (x) {
      return '<div class="tcard" data-tp="' + x.k + '"><div class="top2"><b>' + esc(PROC[x.k][1]) + '</b><span class="big">' + x.n + '</span></div>' + spark(x.by, SPC[sp[0]]) +
        '<small>' + (x.tr > 0 ? '▲ ' + x.tr + ' bài so với 3 tháng trước' : x.tr < 0 ? '▼ ' + (-x.tr) + ' bài so với 3 tháng trước' : 'Không đổi so với 3 tháng trước') + '</small>' +
        (x.top.length ? '<div class="hos">Nhiều nhất: ' + x.top.map(function (id) { return esc(short((S.H[id] || {}).n || id)); }).join(" · ") + '</div>' : '') +
        (x.mm.length ? '<div class="mmh">' + x.mm.map(function (m) { return '<span>' + esc(MMHN[m] || m) + '</span>'; }).join("") + '</div>' : '') + '</div>'; }).join("") + '</div>';
  }).join("") + '</div></div>';
  el.innerHTML = h;
  [].forEach.call(el.querySelectorAll("[data-tp]"), function (c) { c.onclick = function () { S.tproc = c.dataset.tp; vTrend(); window.scrollTo(0, 0); }; });
}
function spark(v, col) { var mx = Math.max(1, Math.max.apply(null, v)), w = 240, h = 38, bw = w / v.length;
  return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' + v.map(function (n, i) { var bh = n ? Math.max(2, n / mx * (h - 4)) : 1; return '<rect x="' + (i * bw + 1.5).toFixed(1) + '" y="' + (h - bh).toFixed(1) + '" width="' + (bw - 3).toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="1.5" fill="' + col + '" opacity="' + (n ? (i >= v.length - 3 ? 1 : .55) : .18) + '"/>'; }).join("") + '</svg>'; }

/* ═════════ NHÂN SỰ ═════════ */

/* ═════════ THEO DÕI ═════════ */
function vFol() {
  var el = $("v-fol"), a = auth(), me = a.user.pic || a.user.local || "";
  var mine = Object.keys(S.follow).filter(function (id) { return (S.follow[id].by || []).indexOf(me) >= 0; });
  var h = '<div class="wrap"><div class="pagehd"><div><h1>Bệnh viện tôi theo dõi</h1><p>Bệnh viện đã theo dõi được cập nhật mỗi đêm; bấm "Cập nhật ngay" để có tin mới sau 10–30 phút.</p></div><button class="btn pri" id="fcr"' + (mine.length ? "" : " disabled") + '>' + I.ref + 'Cập nhật ngay</button></div>' +
    '<div class="col" style="margin-bottom:18px">' + (mine.length ? mine.map(function (id) { var hh = S.H[id] || (S.addMap || {})[id] || { id: id, n: id, sp: "da" }; return hRow(Object.assign({ n30: 0, ok: 1 }, hh)); }).join("") : '<div class="empty">Chưa theo dõi bệnh viện nào. Tìm và thêm ở dưới.</div>') + '</div>' +
    '<div class="col"><h2 style="color:var(--navy)"><i style="background:var(--navy)"></i>Thêm bệnh viện / phòng khám</h2><p style="color:var(--t2);margin:4px 0 10px">Tìm trong danh mục ' + csytRows().length + ' bệnh viện mắt · răng hàm mặt · nha khoa. Không có ⇒ nhập tên + website (chỉ nhận cơ sở mắt, răng hàm mặt, nha khoa).</p>' +
    '<input id="fq2" class="btn" style="width:100%;font-weight:400" placeholder="Gõ tên bệnh viện, tỉnh…"><div id="fres" style="margin-top:8px"></div>' +
    '<div style="display:grid;grid-template-columns:2fr 1fr 2fr auto;gap:8px;margin-top:14px"><input id="an" class="btn" style="font-weight:400" placeholder="Tên cơ sở (không có trong danh mục)"><input id="ap" class="btn" style="font-weight:400" placeholder="Tỉnh / TP"><input id="aw" class="btn" style="font-weight:400" placeholder="Website, vd. nhakhoaabc.vn"><button class="btn pri" id="aadd">Thêm</button></div></div></div>';
  el.innerHTML = h;
  [].forEach.call(el.querySelectorAll(".hrow"), function (r) { r.onclick = function () { openH(r.dataset.id); }; });
  $("fcr").onclick = function () { crawlNow(mine); };
  $("fq2").oninput = function () { var q = fold(this.value); if (q.length < 2) { $("fres").innerHTML = ""; return; }
    var R = csytRows().filter(function (r) { return fold(r[1] + " " + r[5]).indexOf(q) >= 0; }).slice(0, 12);
    $("fres").innerHTML = R.map(function (r) { var f = S.follow[r[0]] && (S.follow[r[0]].by || []).indexOf(me) >= 0; return '<div class="hrow" data-cs="' + esc(r[0]) + '"><div class="mono" style="background:' + (SPC[r[3] === "mat" ? "mat" : r[3] === "rhm" ? "rhm" : "da"]) + ';width:34px;height:34px;font-size:13.5px">' + esc((r[1].replace(/^Bệnh viện\s+/i, "")[0] || "").toUpperCase()) + '</div><div><b>' + esc(r[1]) + '</b><small>' + esc(r[5]) + (r[10] === "tn" ? " · tư nhân" : "") + '</small></div><div class="n"><button class="btn' + (f ? " on" : "") + '">' + (f ? "Đang theo dõi" : "Theo dõi") + '</button></div></div>'; }).join("");
    [].forEach.call($("fres").querySelectorAll("[data-cs]"), function (r) { r.querySelector("button").onclick = function (e) { e.stopPropagation(); var w = prompt("Website của bệnh viện (để trống nếu không biết):", ""); follow(r.dataset.cs, true, w || ""); }; }); };
  $("aadd").onclick = function () { var n = $("an").value.trim(); if (!n) { toast("Nhập tên cơ sở."); return; } if (!/mắt|răng|nha khoa|nha sĩ|dental|eye/i.test(n)) { toast("Chỉ theo dõi bệnh viện mắt, răng hàm mặt, phòng khám nha khoa. Tên cần có chữ Mắt / Răng / Nha khoa."); return; }
    hubPost("hsFollow", { tk: tk(), op: "add", n: n, p: $("ap").value.trim(), sp: /mắt|eye/i.test(n) ? "mat" : "rhm", web: $("aw").value.trim() }).then(function (d) { if (d && d.ok) { S.follow = d.follow; toast("Đã thêm. Bấm Cập nhật ngay để có tin."); vFol(); } else toast((d && d.error) || "Chưa thêm được."); }); };
}
function follow(id, on, web) {
  hubPost("hsFollow", { tk: tk(), id: id, op: on ? "on" : "off", web: web || "" }).then(function (d) {
    if (d && d.ok) { S.follow = d.follow; cacheGet().then(function (c) { if (c) { c.follow = d.follow; cacheSet(c); } }); toast(on ? "Đã theo dõi. Tin của bệnh viện sẽ có trong lượt cập nhật kế tiếp." : "Đã bỏ theo dõi."); render(); }
    else toast((d && d.error) || "Chưa lưu được.");
  }, function () { toast("Không kết nối được máy chủ."); });
}
function crawlNow(ids) {
  if (!ids.length) return; hubPost("hsCrawl", { tk: tk(), ids: ids.join(",") }).then(function (d) { toast(d && d.ok ? d.note : ((d && d.error) || "Chưa cập nhật được.")); }, function () { toast("Không kết nối được máy chủ."); });
}

/* ═════════ HỒ SƠ: GIỚI THIỆU · SƠ ĐỒ TỔ CHỨC · KHOA PHÒNG · CHUYÊN KHOA & DỊCH VỤ (v1.1) ═════════
   h.prof do Claude dựng từ trang giới thiệu / cơ cấu / từng khoa / dịch vụ của website (tools/hosp/profile.mjs):
   { tq, nam, hang, qm[], ck[], ld[{ten,hv,chuc_vu,phu_trach,img}], khoi[{ten, dv[{ten,loai,url,ld[],cn[],kt[],tb[],proc[]}]}], dv[{ten,mo_ta,url}], cng[{ten,loai,mo_ta,url}] } */
var ULN = { lam_sang: "Lâm sàng", can_lam_sang: "Cận lâm sàng", chuc_nang: "Phòng chức năng", trung_tam: "Trung tâm · đơn vị", khac: "Khác" };
var TLN = { may: "Máy · thiết bị", ky_thuat: "Kỹ thuật", dich_vu: "Dịch vụ", he_thong: "Hệ thống" };
function coverOf(h) { return h.hero || ((h.gal || [])[0] || [])[0] || (h.posts.find(function (p) { return p.img; }) || {}).img || ""; }
function units(h) { var o = []; ((h.prof || {}).khoi || []).forEach(function (k, ki) { k.dv.forEach(function (u, ui) { o.push(Object.assign({ khoi: k.ten, key: ki + "-" + ui }, u)); }); }); return o; }
function unitCount(h) { var n = units(h).length; return n || (h.depts || []).length; }
function headOf(u) { var L = (u.ld || []).slice().sort(function (a, b) { return rk(a.chuc_vu) - rk(b.chuc_vu); }); return L[0]; }
function rk(r) { r = fold(r); return /^(giam doc|vien truong|truong khoa|truong phong|truong trung tam|chu tich|truong don vi|phu trach)/.test(r) ? 0 : /^pho/.test(r) ? 1 : /dieu duong|ky thuat vien/.test(r) ? 2 : 3; }
function fmtDay(d) { var p = String(d || "").split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : esc(d); }
function hanTag(p) { if (!p.han) return ""; var a = -age(p.han); return a >= 0 ? '<span class="han ok">Còn ' + (a === 0 ? "hôm nay" : a + " ngày") + '</span>' : '<span class="han">Hết hạn</span>'; }
function attHtml(p) { if (!(p.att || []).length) return ""; return '<div class="att">' + p.att.map(function (a) { var ext = (String(a[1]).match(/\.(pdf|docx?|xlsx?|rar|zip|7z)(\?|$)/i) || [, "tệp"])[1].toUpperCase();
  return '<a href="' + esc(a[1]) + '" target="_blank" rel="noopener">' + I.file + '<span>' + esc(a[0] || "Tài liệu đính kèm") + '</span><i>' + ext + '</i></a>'; }).join("") + '</div>'; }
function techList(h) {
  var o = [], seen = {};
  h.posts.forEach(function (p) { (p.tech || []).forEach(function (x) { var k = fold(x[0]); if (seen[k]) return; seen[k] = 1; o.push({ ten: x[0], loai: x[1], d: p.d, p: p.i }); }); });
  ((h.prof || {}).cng || []).forEach(function (x) { var k = fold(x.ten); if (!seen[k]) { seen[k] = 1; o.push({ ten: x.ten, loai: x.loai, mo_ta: x.mo_ta, url: x.url }); } });
  return o;
}
function techChip(x) { return '<span class="tchip t-' + esc(x.loai || "") + '"' + (x.p != null ? ' data-p="' + x.p + '"' : '') + '><i>' + esc(TLN[x.loai] || "") + '</i>' + esc(x.ten) + (x.d ? '<small>' + fmtD(x.d) + '</small>' : '') + '</span>'; }
function factsHtml(h) {
  var P = h.prof || {}, F = [];
  if (P.nam) F.push(["Thành lập", P.nam]); if (P.hang) F.push(["Hạng · tuyến", P.hang]);
  (P.qm || []).slice(0, 4).forEach(function (q) { F.push(["Quy mô", q]); });
  var n = units(h).length; if (n) F.push(["Đơn vị", n + " khoa · phòng · trung tâm"]);
  return F.length ? '<div class="facts">' + F.map(function (f) { return '<div><span>' + esc(f[0]) + '</span><b>' + esc(f[1]) + '</b></div>'; }).join("") + '</div>' : "";
}
function personCard(x, big) {
  return '<div class="oper' + (big ? " big" : "") + '">' + (x.img ? '<img src="' + esc(x.img) + '" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.outerHTML=\'<div class=av>' + esc(initials(x.ten)) + '</div>\'">' : '<div class="av">' + esc(initials(x.ten)) + '</div>') +
    '<div><b>' + esc((x.hv ? x.hv + " " : "") + x.ten) + '</b><small>' + esc(x.chuc_vu || "") + '</small>' + (x.phu_trach ? '<small class="pt">' + esc(x.phu_trach) + '</small>' : '') + '</div></div>';
}
function leadHtml(h) {
  var L = ((h.prof || {}).ld || []).slice().sort(function (a, b) { return rk(a.chuc_vu) - rk(b.chuc_vu); });
  if (!L.length) return "";
  return '<div class="sec"><h3>Ban lãnh đạo bệnh viện</h3><div class="olead">' + L.map(function (x, i) { return personCard(x, i === 0); }).join("") + '</div></div>';
}
/* sơ đồ tổ chức dạng cây: bệnh viện ⇒ ban lãnh đạo ⇒ các khối ⇒ đơn vị (trưởng đơn vị) */
function orgTree(h) {
  var P = h.prof || {}, K = (P.khoi || []).filter(function (k) { return k.dv.length; });
  if (!K.length && !(P.ld || []).length) return "";
  var L = (P.ld || []).slice().sort(function (a, b) { return rk(a.chuc_vu) - rk(b.chuc_vu); }), top = L[0], subs = L.slice(1);
  var o = '<div class="otree"><div class="oroot">' + logo(h, "logo") + '<b>' + esc(h.n) + '</b></div>';
  if (L.length) o += '<div class="olink"></div><div class="olv"><div class="otop">' + personCard(top, true) + '</div>' + (subs.length ? '<div class="osubs">' + subs.map(function (x) { return personCard(x); }).join("") + '</div>' : '') + '</div>';
  if (K.length) o += '<div class="olink"></div><div class="oblocks" style="--n:' + Math.min(K.length, 5) + '">' + K.map(function (k, ki) {
    return '<div class="oblock"><h5>' + esc(k.ten) + '<small>' + k.dv.length + '</small></h5>' + k.dv.map(function (u, ui) { var hd = headOf(u);
      return '<button class="ounit' + ((u.kt || []).length || (u.cn || []).length ? " has" : "") + '" data-u="' + ki + "-" + ui + '"><b>' + esc(u.ten) + '</b>' + (hd ? '<small>' + esc(hd.chuc_vu + ": " + (hd.hv ? hd.hv + " " : "") + hd.ten) + '</small>' : '') + ((u.proc || []).some(function (c) { return (PMMH[c] || []).length; }) ? '<i class="mmhdot" title="Liên quan sản phẩm MMH"></i>' : '') + '</button>'; }).join("") + '</div>'; }).join("") + '</div>';
  return o + '</div>';
}
function unitHtml(u) {
  var mm = []; (u.proc || []).forEach(function (c) { (PMMH[c] || []).forEach(function (m) { if (mm.indexOf(m) < 0) mm.push(m); }); });
  var hd = headOf(u), empty = !(u.cn || []).length && !(u.kt || []).length && !(u.tb || []).length && !(u.ld || []).length;
  return '<details class="udet" id="u-' + u.key + '" data-l="' + esc(u.loai) + '" data-m="' + (mm.length ? 1 : 0) + '"><summary><span class="ut"><b>' + esc(u.ten) + '</b><small>' + esc(ULN[u.loai] || "") + (hd ? ' · ' + esc(hd.chuc_vu + ": " + (hd.hv ? hd.hv + " " : "") + hd.ten) : '') + '</small></span>' +
    ((u.kt || []).length ? '<span class="ucnt">' + u.kt.length + ' kỹ thuật</span>' : '') + (mm.length ? '<span class="ucnt m">MMH</span>' : '') + '</summary><div class="ubd">' +
    (u.img ? '<img class="uimg" src="' + esc(u.img) + '" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.remove()">' : '') + (empty ? '<p class="muted">Website chưa có trang mô tả đơn vị này, hoặc hệ thống chưa đọc tới (đọc dần mỗi đêm).</p>' : '') +
    ((u.ld || []).length ? '<h6>Lãnh đạo đơn vị</h6><div class="olead sm">' + u.ld.slice().sort(function (a, b) { return rk(a.chuc_vu) - rk(b.chuc_vu); }).map(function (x) { return personCard(x); }).join("") + '</div>' : '') +
    ((u.cn || []).length ? '<h6>Chức năng · nhiệm vụ · chuyên môn</h6><ul class="bul">' + u.cn.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join("") + '</ul>' : '') +
    ((u.kt || []).length ? '<h6>Thủ thuật · phẫu thuật · kỹ thuật thực hiện</h6><div class="ktl">' + u.kt.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join("") + '</div>' : '') +
    ((u.tb || []).length ? '<h6>Trang thiết bị</h6><div class="ktl tb">' + u.tb.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join("") + '</div>' : '') +
    (mm.length ? '<div class="mmh" style="margin-top:10px"><b>Liên quan sản phẩm MMH:</b> ' + mm.map(function (k) { return '<span>' + esc(MMHN[k] || k) + '</span>'; }).join("") + '</div>' : '') +
    (u.url ? '<p><a class="lnk2" href="' + esc(u.url) + '" target="_blank" rel="noopener">Trang của đơn vị trên website ↗</a></p>' : '') + '</div></details>';
}
function unitsHtml(h) {
  var U = units(h);
  if (!U.length) {
    if (!(h.depts || []).length) return '<div class="empty">Chưa có danh sách khoa · phòng.</div>';
    return '<div class="sec"><h3>Khoa · phòng · trung tâm (' + h.depts.length + ')</h3><p class="muted">Hồ sơ chi tiết từng đơn vị (chức năng, kỹ thuật, lãnh đạo) đang được hệ thống đọc dần từ website.</p><div class="dlist">' + h.depts.map(function (d) { return '<a href="' + esc(d[1]) + '" target="_blank" rel="noopener">' + esc(d[0]) + '</a>'; }).join("") + '</div></div>';
  }
  var cnt = {}; U.forEach(function (u) { cnt[u.loai] = (cnt[u.loai] || 0) + 1; });
  var chips = [["all", "Tất cả · " + U.length]].concat(Object.keys(ULN).filter(function (k) { return cnt[k]; }).map(function (k) { return [k, ULN[k] + " · " + cnt[k]]; })).concat([["mmh", "Liên quan sản phẩm MMH"]]);
  return '<div class="sec"><h3>Khoa · phòng · trung tâm</h3><div class="chips ufc">' + chips.map(function (c, i) { return '<button class="chip" data-uf="' + c[0] + '" aria-pressed="' + (i === 0) + '">' + esc(c[1]) + '</button>'; }).join("") + '</div>' +
    '<input class="btn uq" placeholder="Tìm khoa, kỹ thuật, thiết bị, tên bác sĩ…"><div class="ulist">' + U.map(unitHtml).join("") + '</div></div>';
}
function gtHtml(h, mode) {
  var P = h.prof, out = "";
  if (!h.ok && !P) return '<div class="why">Chưa vào được website của bệnh viện này' + (h.err && h.err[0] ? " (" + esc(h.err[0]) + ")" : "") + '.</div>';
  if (mode !== "units") {
    if (P && cleanTq(P.tq)) out += '<div class="sec"><h3>Giới thiệu</h3><p class="tq">' + esc(cleanTq(P.tq)) + '</p>' + factsHtml(h) + ((P.ck || []).length ? '<div class="ckl"><span>Chuyên khoa · thế mạnh</span>' + P.ck.map(function (x) { return '<b>' + esc(x) + '</b>'; }).join("") + '</div>' : '') + '</div>';
    else if (h.about || h.desc) out += '<div class="sec"><h3>Giới thiệu</h3><div class="about clip" id="ab">' + esc(h.about || h.desc) + '</div><button class="more" id="abm">Xem thêm</button><p class="muted">Bản tóm tắt có cấu trúc đang được dựng từ website.</p></div>';
    out += galHtml(h, mode === "intro" ? 12 : 8);
    var tr = orgTree(h);
    if (tr) out += '<div class="sec"><h3>Sơ đồ tổ chức</h3><p class="muted">Bấm một đơn vị để xem chức năng, kỹ thuật và lãnh đạo. Chấm vàng: có kỹ thuật liên quan sản phẩm MMH.</p>' + tr + '</div>';
    else out += leadHtml(h);
    if (h.orgChart) out += '<div class="sec org"><h3>Sơ đồ tổ chức (ảnh trên website)</h3><a href="' + esc(h.orgChart) + '" target="_blank" rel="noopener"><img src="' + esc(h.orgChart) + '" alt="Sơ đồ tổ chức" referrerpolicy="no-referrer" loading="lazy" onerror="this.closest(\'.sec\').remove()"></a></div>';
  }
  if (mode !== "intro") out += unitsHtml(h);
  return out || '<div class="empty">Chưa có thông tin giới thiệu.</div>';
}
function dvHtml(h) {
  var P = h.prof || {}, out = "", U = units(h);
  if ((P.ck || []).length) out += '<div class="sec"><h3>Chuyên khoa · thế mạnh</h3><div class="ckl">' + P.ck.map(function (x) { return '<b>' + esc(x) + '</b>'; }).join("") + '</div></div>';
  // kỹ thuật theo nhóm thủ thuật (gom từ các khoa)
  var G = {}; U.forEach(function (u) { (u.proc || []).forEach(function (c) { (G[c] = G[c] || []).push(u); }); });
  var gk = Object.keys(G).filter(function (c) { return PROC[c]; }).sort(function (a, b) { return G[b].length - G[a].length; });
  if (gk.length) out += '<div class="sec"><h3>Kỹ thuật theo nhóm thủ thuật</h3>' + gk.map(function (c) { var mm = PMMH[c] || [];
    return '<div class="pgrp"><div class="pgh"><b style="color:' + SPC[PROC[c][0]] + '">' + esc(PROC[c][1]) + '</b>' + (mm.length ? '<span class="mmh">' + mm.map(function (k) { return '<span>' + esc(MMHN[k]) + '</span>'; }).join("") + '</span>' : '') + '</div>' +
      G[c].map(function (u) { return '<div class="pgu"><a data-u="' + u.key + '">' + esc(u.ten) + '</a>' + ((u.kt || []).length ? '<div class="ktl">' + u.kt.slice(0, 12).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join("") + '</div>' : '') + '</div>'; }).join("") + '</div>'; }).join("") + '</div>';
  if ((P.dv || []).length) out += '<div class="sec"><h3>Dịch vụ</h3><div class="dvg">' + P.dv.map(function (x) { return '<div class="dvc"><b>' + esc(x.ten) + '</b>' + (x.mo_ta ? '<p>' + esc(x.mo_ta) + '</p>' : '') + (x.url ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">Xem trên website ↗</a>' : '') + '</div>'; }).join("") + '</div></div>';
  var tc = techList(h);
  if (tc.length) out += '<div class="sec"><h3>Công nghệ · máy móc · kỹ thuật mới</h3><div class="tlist">' + tc.map(function (x) {
    return '<div class="trow"' + (x.p != null ? ' data-p="' + x.p + '"' : '') + '><span class="tk t-' + esc(x.loai || "") + '">' + esc(TLN[x.loai] || "") + '</span><div><b>' + esc(x.ten) + '</b>' + (x.mo_ta ? '<small>' + esc(x.mo_ta) + '</small>' : '') + '<small>' + (x.d ? 'Nhắc tới trong tin ' + fmtD(x.d) : 'Theo trang giới thiệu của website') + '</small></div>' + (x.url ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">↗</a>' : '') + '</div>'; }).join("") + '</div></div>';
  var news = h.posts.filter(function (p) { return p.s === "cong_nghe"; });
  if (news.length) out += '<div class="sec"><h3>Tin công nghệ & dịch vụ mới</h3>' + news.slice(0, 12).map(card).join("") + '</div>';
  return out || '<div class="empty">Chưa có thông tin chuyên khoa, dịch vụ, công nghệ. Hệ thống đọc dần trang dịch vụ và từng khoa của website.</div>';
}
function msHosp(h) {
  var ms = h.posts.filter(function (p) { return p.s === "mua_sam"; }).sort(function (a, b) { return (b.han ? 1 : 0) - (a.han ? 1 : 0) || (b.d || "").localeCompare(a.d || ""); });
  return '<div class="sec"><h3>Thông tin đấu thầu & mua sắm</h3><p class="muted">Thư mời chào giá, mời báo giá, kế hoạch lựa chọn nhà thầu trên website bệnh viện, và gói thầu trên hệ thống mạng đấu thầu quốc gia.</p>' +
    '<a class="tmlink" target="_blank" rel="noopener" href="https://manimedicalhanoi.github.io/Tender-Result/map/?q=' + encodeURIComponent(h.n) + '">' + I.bid + '<span><b>Gói thầu trên muasamcong</b><small>Kế hoạch, mời thầu, mở thầu, kết quả · Tender Map</small></span><i>↗</i></a>' +
    (ms.length ? ms.map(msRow).join("") : '<div class="empty">Chưa thấy thư mời báo giá / thông tin mua sắm trên website của bệnh viện này.</div>') + '</div>';
}
function msRow(p) {
  var h = S.H[p.h] || {};
  return '<div class="msr" data-p="' + p.i + '"><div class="msd">' + (p.han ? '<span>Hạn nộp</span><b>' + fmtDay(p.han).slice(0, 5) + '</b>' + hanTag(p) : '<span>Đăng</span><b>' + (p.d ? fmtDay(p.d).slice(0, 5) : "—") + '</b>') + '</div>' +
    '<div class="msb"><b>' + esc(p.t) + '</b>' + (p.hang ? '<p><em>Hàng hoá:</em> ' + esc(p.hang) + '</p>' : (p.sum ? '<p>' + esc(p.sum) + '</p>' : '')) +
    '<div class="ln">' + ((p.att || []).length ? '<span class="pc">' + p.att.length + ' tệp đính kèm</span>' : '') + '<span>' + esc(short(h.n || "")) + ' · đăng ' + fmtD(p.d) + '</span></div></div></div>';
}
function wireProf(root, h, setTab) {
  [].forEach.call(root.querySelectorAll("[data-gt]"), function (b) { b.onclick = function () { setTab(b.dataset.gt); }; });
  [].forEach.call(root.querySelectorAll("[data-u]"), function (b) { b.onclick = function (e) { e.preventDefault(); var d = document.getElementById("u-" + b.dataset.u);
    if (!d) { setTab("gt"); setTimeout(function () { var x = document.getElementById("u-" + b.dataset.u); if (x) { x.open = true; x.scrollIntoView({ behavior: "smooth", block: "center" }); } }, 60); return; }
    d.open = true; d.scrollIntoView({ behavior: "smooth", block: "center" }); d.classList.remove("flash"); void d.offsetWidth; d.classList.add("flash"); }; });
  var fc = root.querySelectorAll("[data-uf]"), uq = root.querySelector(".uq"), cur = "all";
  function apply() { var q = fold(uq ? uq.value : ""); [].forEach.call(root.querySelectorAll(".udet"), function (d) {
    var ok = (cur === "all" || (cur === "mmh" ? d.dataset.m === "1" : d.dataset.l === cur)) && (!q || fold(d.textContent).indexOf(q) >= 0); d.style.display = ok ? "" : "none"; if (q && ok) d.open = true; }); }
  [].forEach.call(fc, function (b) { b.onclick = function () { cur = b.dataset.uf; [].forEach.call(fc, function (x) { x.setAttribute("aria-pressed", x === b); }); apply(); }; });
  if (uq) uq.oninput = apply;
  [].forEach.call(root.querySelectorAll("[data-gi]"), function (b) { b.onclick = function () { lightbox(h, +b.dataset.gi); }; });
  [].forEach.call(root.querySelectorAll(".trow[data-p],.tchip[data-p]"), function (r) { r.onclick = function (e) { e.stopPropagation(); readPost(+r.dataset.p); }; });
  if (root.querySelector("#abm")) root.querySelector("#abm").onclick = function () { var a = root.querySelector("#ab"); a.classList.toggle("clip"); this.textContent = a.classList.contains("clip") ? "Xem thêm" : "Thu gọn"; };
}

/* ═════════ GIỚI THIỆU (danh bạ hồ sơ bệnh viện ⇒ trang hồ sơ đầy đủ) ═════════ */
/* v1.6 (người dùng): Hồ sơ bệnh viện trên máy tính = danh sách dọc chia nhóm (Nhãn khoa / Nha khoa × Công lập / Tư nhân) + khung thông tin tham chiếu bên phải.
   Điện thoại: chỉ danh sách, chạm ⇒ mở trang bệnh viện. */
var GGRP = [["mat", "cl", "Nhãn khoa · Công lập", "Bệnh viện mắt, trung tâm mắt công lập"], ["mat", "tn", "Nhãn khoa · Tư nhân", "Bệnh viện, phòng khám mắt tư nhân và hệ thống"],
  ["rhm", "cl", "Nha khoa · Công lập", "Bệnh viện răng hàm mặt công lập"], ["rhm", "tn", "Nha khoa · Tư nhân", "Bệnh viện, chuỗi nha khoa tư nhân"]];
function gGrp(x) { return (x.sp === "rhm" ? "rhm" : "mat") + "|" + (x.own === "tn" ? "tn" : "cl"); }
window.addEventListener("resize", function () { clearTimeout(gtWide._t); gtWide._t = setTimeout(function () { if (S.view === "gt" && !S.gid && S.loaded && gtWide() && $("gpn") && !$("gpn").innerHTML) gSel(S.gsel); }, 200); });
function gtWide() { return window.matchMedia("(min-width: 980px)").matches; }
function vGt() {
  var el = $("v-gt"), h = S.gid && S.H[S.gid];
  if (h) return gtPage(el, h);
  var q = fold(S.gq || ""), own = S.gown || "all", all = Object.keys(S.H).map(function (k) { return S.H[k]; });
  var L = all.filter(function (x) { return (S.spec === "all" || x.sp === S.spec) && (own === "all" || (x.own === "tn" ? "tn" : "cl") === own) && (!q || fold(x.n + " " + (x.p || "") + " " + (x.addr || "")).indexOf(q) >= 0); })
    .sort(function (a, b) { return (b.n30 || 0) - (a.n30 || 0) || (b.prof ? 1 : 0) - (a.prof ? 1 : 0) || (b.ok || 0) - (a.ok || 0) || a.pri - b.pri; });
  var G = {}; L.forEach(function (x) { (G[gGrp(x)] = G[gGrp(x)] || []).push(x); });
  var CNT = {}; all.forEach(function (x) { CNT[gGrp(x)] = (CNT[gGrp(x)] || 0) + 1; });
  if (!S.gsel || !L.some(function (x) { return x.id === S.gsel; })) { var f = GGRP.map(function (g) { return (G[g[0] + "|" + g[1]] || [])[0]; }).filter(Boolean)[0]; S.gsel = f ? f.id : ""; }
  var seg = function (id, arr, cur, key) { return '<div class="seg" id="' + id + '">' + arr.map(function (c) { return '<button data-' + key + '="' + c[0] + '" aria-pressed="' + (cur === c[0]) + '">' + c[1] + '</button>'; }).join("") + '</div>'; };
  var o = '<div class="wrap gtw"><div class="pagehd"><div><h1>Hồ sơ bệnh viện</h1><p>' + (gtWide() ? 'Chọn một bệnh viện ở danh sách bên trái để xem nhanh thông tin; bấm "Mở hồ sơ đầy đủ" để xem giới thiệu, ban lãnh đạo, sơ đồ tổ chức, từng khoa.' : 'Chạm vào bệnh viện để xem hồ sơ: giới thiệu, ban lãnh đạo, sơ đồ tổ chức, từng khoa.') + '</p></div></div>' +
    '<div class="gsum">' + GGRP.map(function (g) { var k = g[0] + "|" + g[1], on = (S.spec === "all" || S.spec === g[0]) && (own === "all" || own === g[1]);
      return '<button class="gsc' + (on ? "" : " off") + '" data-gg="' + k + '" title="Bấm để chỉ xem nhóm này, bấm lần nữa để xem tất cả" style="--c:' + SPC[g[0]] + '"><i></i><span><b>' + (CNT[k] || 0) + '</b>' + g[2] + '</span></button>'; }).join("") + '</div>' +
    '<div class="fbar">' + seg("gsp", [["all", "Tất cả"], ["mat", "Nhãn khoa"], ["rhm", "Nha khoa"]], S.spec, "sp") + seg("gown", [["all", "Công + tư"], ["cl", "Công lập"], ["tn", "Tư nhân"]], own, "own") +
    '<input id="gq" class="btn" style="flex:1;min-width:200px;font-weight:400" placeholder="Tìm bệnh viện, tỉnh…" value="' + esc(S.gq || "") + '"></div>' +
    '<div class="gtl"><div class="gll" id="gll">' + (L.length ? GGRP.map(function (g) { var k = g[0] + "|" + g[1], A = G[k] || []; if (!A.length) return "";
      return '<section class="ggr" id="gg-' + g[0] + '-' + g[1] + '" style="--c:' + SPC[g[0]] + '"><header><i></i><b>' + g[2] + '</b><span>' + A.length + '</span><small>' + g[3] + '</small></header>' + A.map(gRow).join("") + '</section>'; }).join("")
      : '<div class="empty">Không có bệnh viện khớp bộ lọc.</div>') + '</div><aside class="gpn" id="gpn"></aside></div></div>';
  el.innerHTML = o;
  [].forEach.call(el.querySelectorAll("#gsp button"), function (b) { b.onclick = function () { S.spec = b.dataset.sp; saveUi(); vGt(); }; });
  [].forEach.call(el.querySelectorAll("#gown button"), function (b) { b.onclick = function () { S.gown = b.dataset.own; vGt(); }; });
  [].forEach.call(el.querySelectorAll("[data-gg]"), function (b) { b.onclick = function () { var p = b.dataset.gg.split("|"), only = S.spec === p[0] && (S.gown || "all") === p[1]; S.spec = only ? "all" : p[0]; S.gown = only ? "all" : p[1]; saveUi(); vGt(); }; });
  [].forEach.call(el.querySelectorAll(".grw"), function (r) { r.onclick = function () { if (!gtWide()) { S.gtab = "gt"; go("gt", r.dataset.gid); return; } gSel(r.dataset.gid, false); }; });
  var inp = $("gq"); inp.oninput = function () { S.gq = inp.value; clearTimeout(vGt._t); vGt._t = setTimeout(function () { vGt(); var x = $("gq"); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }, 250); };
  $("gll").onkeydown = function (e) { if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return; var R = [].slice.call(el.querySelectorAll(".grw")), i = R.findIndex(function (r) { return r.dataset.gid === S.gsel; }), n = R[i + (e.key === "ArrowDown" ? 1 : -1)];
    if (n) { e.preventDefault(); gSel(n.dataset.gid, true); n.focus(); } };
  if (gtWide() && S.gsel) gSel(S.gsel, false, true);
}
function gRow(x) {
  var P = x.prof || {}, sub = [esc(x.p || "")]; if (x.hang) sub.push("Hạng " + esc(x.hang)); if (x.chain) sub.push("Hệ thống / chuỗi"); if (!x.ok) sub.push('<em>Chưa vào được website</em>');
  var U = unitCount(x);
  return '<button class="grw' + (x.id === S.gsel ? " on" : "") + '" data-gid="' + esc(x.id) + '">' + logo(x, "glg") + '<span class="gnm"><b>' + esc(x.n) + '</b><small>' + sub.filter(Boolean).join(" · ") + '</small></span>' +
    '<span class="gmt">' + (x.n30 ? '<b>' + x.n30 + '</b><small>tin 30 ngày</small>' : U ? '<b>' + U + '</b><small>khoa · phòng</small>' : (P.ld || []).length ? '<b>' + P.ld.length + '</b><small>lãnh đạo</small>' : '') + '</span>' +
    (isFol(x.id) ? '<i class="gfv" title="Đang theo dõi">' + I.starF + '</i>' : '') + '</button>';
}
function gSel(id, scroll, first) {
  var h = S.H[id], pn = $("gpn"); if (!h || !pn) return; S.gsel = id;
  [].forEach.call(document.querySelectorAll(".grw"), function (r) { r.classList.toggle("on", r.dataset.gid === id); if (r.dataset.gid === id && scroll) r.scrollIntoView({ block: "nearest" }); });
  var P = h.prof || {}, tq = cleanTq(P.tq), Ld = (P.ld || []).slice().sort(function (a, b) { return rk(a.chuc_vu) - rk(b.chuc_vu); }), U = unitCount(h), tech = techList(h);
  var sp = '<span class="tag sp" style="background:' + SPC[hSp(h)] + '">' + esc(SPN[h.sp] || "") + '</span>';
  var st = [[h.n30, "Tin 30 ngày"], [h.n90, "Tin 90 ngày"], [U, "Khoa · phòng"], [Ld.length, "Lãnh đạo"], [h.staff.length, "Bác sĩ · KOL"], [tech.length, "Công nghệ"]];
  tech = tech.slice(0, 8);
  pn.innerHTML = '<div class="gph" style="--c:' + SPC[hSp(h)] + '"><div class="gpc">' + coverImg(h) + '</div>' + logo(h, "lg") + '</div><div class="gpb">' +
    '<h2>' + esc(h.n) + '</h2><div class="meta">' + tagsOf(h, sp) + '</div>' +
    '<div class="gpa"><button class="btn pri" id="gpo">' + I.org + 'Mở hồ sơ đầy đủ</button><button class="btn' + (isFol(h.id) ? " on" : "") + '" id="gpf">' + (isFol(h.id) ? I.starF : I.star) + (isFol(h.id) ? "Đang theo dõi" : "Theo dõi") + '</button><button class="btn" id="gpm">' + I.map + 'Bản đồ</button>' + (h.site ? '<a class="btn" href="' + esc(h.site) + '" target="_blank" rel="noopener">' + I.web + 'Website</a>' : '') + '</div>' +
    '<div class="gps">' + st.map(function (s) { return '<div' + (s[0] ? '' : ' class="z"') + '><b>' + (s[0] || 0) + '</b><span>' + s[1] + '</span></div>'; }).join("") + '</div>' +
    '<dl class="gpi">' + (h.addr ? '<dt>Địa chỉ</dt><dd>' + esc(h.addr) + '</dd>' : (h.p ? '<dt>Tỉnh · thành</dt><dd>' + esc(h.p) + '</dd>' : '')) + (h.phone ? '<dt>Điện thoại</dt><dd><a href="tel:' + esc(String(h.phone).replace(/[^\d+]/g, "")) + '">' + esc(h.phone) + '</a></dd>' : '') +
      (h.site ? '<dt>Website</dt><dd><a href="' + esc(h.site) + '" target="_blank" rel="noopener">' + esc(h.site.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")) + '</a></dd>' : '') +
      (P.nam ? '<dt>Thành lập</dt><dd>' + esc(P.nam) + '</dd>' : '') + (P.hang ? '<dt>Hạng · tuyến</dt><dd>' + esc(P.hang) + '</dd>' : '') + ((P.qm || []).length ? '<dt>Quy mô</dt><dd>' + P.qm.slice(0, 3).map(esc).join("<br>") + '</dd>' : '') + '</dl>' +
    (tq ? '<h4>Giới thiệu</h4><p class="gpt">' + esc(tq) + '</p>' : '<p class="muted">' + (h.ok ? "Hồ sơ giới thiệu đang được dựng từ website (đọc dần mỗi đêm)." : "Chưa vào được website của bệnh viện.") + '</p>') +
    (Ld.length ? '<h4>Ban lãnh đạo</h4><div class="gpl">' + Ld.slice(0, 4).map(function (x) { return personCard(x); }).join("") + '</div>' + (Ld.length > 4 ? '<button class="lnk" data-more="ns">Xem đủ ' + Ld.length + ' người ›</button>' : '') : '') +
    (tech.length ? '<h4>Dịch vụ · công nghệ nổi bật</h4><div class="gpk">' + tech.map(function (x) { return '<span>' + esc(x.ten) + '</span>'; }).join("") + '</div>' : '') +
    (h.posts.length ? '<h4>Tin mới nhất</h4><div class="gpn2">' + h.posts.slice(0, 4).map(function (p) { return '<button data-p="' + p.i + '"><small>' + fmtD(p.d) + '</small><b>' + esc(p.t) + '</b></button>'; }).join("") + '</div>' : '') + '</div>';
  pn.scrollTop = 0;
  $("gpo").onclick = function () { S.gtab = "gt"; go("gt", id); };
  $("gpm").onclick = function () { openH(id); };
  $("gpf").onclick = function () { follow(id, !isFol(id)); setTimeout(function () { if (S.view === "gt" && !S.gid) gSel(id); }, 1500); };
  [].forEach.call(pn.querySelectorAll("[data-more]"), function (b) { b.onclick = function () { S.gtab = b.dataset.more; go("gt", id); }; });
  [].forEach.call(pn.querySelectorAll(".gpn2 [data-p]"), function (b) { b.onclick = function () { readPost(+b.dataset.p); }; });
}

/* ═════════ THÔNG TIN ĐẤU THẦU & MUA SẮM (mọi bệnh viện) ═════════ */
function vMs() {
  var el = $("v-ms"), L = S.posts.filter(function (p) { if (p.s !== "mua_sam") return false; var h = S.H[p.h] || {}; if (S.spec !== "all" && !(p.sp.indexOf(S.spec) >= 0 || h.sp === S.spec)) return false; return age(p.d) <= S.range || (p.han && -age(p.han) >= 0); });
  if (S.msOpen) L = L.filter(function (p) { return p.han && -age(p.han) >= 0; });
  L.sort(function (a, b) { var ao = a.han && -age(a.han) >= 0, bo = b.han && -age(b.han) >= 0; return (bo - ao) || (ao && bo ? a.han.localeCompare(b.han) : 0) || (b.d || "").localeCompare(a.d || ""); });
  var open = L.filter(function (p) { return p.han && -age(p.han) >= 0; }).length;
  el.innerHTML = '<div class="wrap"><div class="pagehd"><div><h1>Thông tin đấu thầu & mua sắm</h1><p>Thư mời chào giá, mời báo giá, kế hoạch lựa chọn nhà thầu đăng trên website bệnh viện · ' + L.length + ' tin, ' + open + ' còn hạn nộp</p></div>' +
    '<a class="btn" target="_blank" rel="noopener" href="https://manimedicalhanoi.github.io/Tender-Result/map/">' + I.bid + 'Gói thầu muasamcong (Tender Map)</a></div>' +
    fbar('<span class="sep"></span><button class="btn' + (S.msOpen ? " on" : "") + '" id="mso">Chỉ tin còn hạn nộp</button>') +
    (L.length ? '<div class="mslist">' + L.map(msRow).join("") + '</div>' : '<div class="empty">Chưa có thông tin đấu thầu & mua sắm khớp bộ lọc.</div>') + '</div>';
  wireFbar(vMs); wireCards(el); $("mso").onclick = function () { S.msOpen = !S.msOpen; vMs(); };
}

/* ═════════ TÌM KIẾM ═════════ */
function wireSearch() {
  var q = $("q"), box = $("sres"), sel = -1;
  q.addEventListener("input", function () { var v = q.value.trim(); if (fold(v).length < 2) { box.classList.add("hide"); return; } box.innerHTML = searchHtml(v); box.classList.remove("hide"); sel = -1;
    [].forEach.call(box.querySelectorAll(".it"), function (it) { it.onmousedown = function (e) { e.preventDefault(); pick(it); }; }); });
  q.addEventListener("keydown", function (e) { var its = box.querySelectorAll(".it"); if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, Math.min(its.length - 1, sel + (e.key === "ArrowDown" ? 1 : -1))); [].forEach.call(its, function (x, i) { x.classList.toggle("on", i === sel); }); }
    if (e.key === "Enter") { e.preventDefault(); if (sel >= 0 && its[sel]) pick(its[sel]); else { S.q = q.value.trim(); box.classList.add("hide"); go("news"); } } if (e.key === "Escape") box.classList.add("hide"); });
  q.addEventListener("blur", function () { setTimeout(function () { box.classList.add("hide"); }, 150); });
  function pick(it) { box.classList.add("hide"); var t = it.dataset; if (t.h) openH(t.h); else if (t.p) readPost(+t.p); else if (t.proc) { S.tproc = t.proc; go("trend"); } else if (t.s) { S.pq = t.s; go("ppl"); } else if (t.csid) openCs(t.csid); else if (t.ev) openEv(+t.ev); else if (t.cs) { go("fol"); setTimeout(function () { $("fq2").value = t.cs; $("fq2").dispatchEvent(new Event("input")); }, 50); } q.blur(); }
}
/* v1.3: tìm theo ĐẦU TỪ; gõ có dấu thì so có dấu ("bệ" không ra "bề mặt"), gõ không dấu thì bỏ dấu. Bệnh viện trước, thủ thuật cuối (≥ 3 ký tự). */
function qMatch(q) {
  q = String(q).normalize("NFC"); var acc = fold(q) !== q.toLowerCase().replace(/đ/g, "d"), norm = function (t) { t = String(t || "").normalize("NFC").toLowerCase(); return acc ? t : fold(t); };
  var toks = norm(q).split(/[\s,.;]+/).filter(Boolean);
  return function (t) { var w = norm(t).split(/[^0-9a-z\u00c0-\u024f\u1e00-\u1eff]+/).filter(Boolean); return toks.every(function (k) { return w.some(function (x) { return x.indexOf(k) === 0; }); }); };
}
function searchHtml(v) {
  var m = qMatch(v), long = fold(v).length >= 3;
  var H = Object.keys(S.H).map(function (k) { return S.H[k]; }).filter(function (h) { return m(h.n + " " + (h.p || "")); }).slice(0, 6);
  var CS = csytRows().filter(function (r) { return !S.H[r[0]] && m(r[1] + " " + r[5]); }).slice(0, 5);
  var P = long ? S.posts.filter(function (p) { return m(p.t + " " + (p.sum || "")); }).slice(0, 6) : [];
  var ST = S.staff.filter(function (s) { return m(s.ten); }).slice(0, 5);
  var EV = long ? (S.EV || []).filter(function (e) { return m(e.n + " " + e.src.join(" ") + " " + (e.c || "")); }).slice(0, 4) : [];
  var PR = long ? Object.keys(PROC).filter(function (k) { return m(PROC[k][1]); }) : [];
  var o = "";
  if (H.length) o += '<h6>Bệnh viện</h6>' + H.map(function (h) { return '<div class="it" data-h="' + esc(h.id) + '">' + logo(h, "logo") + '<div><b>' + esc(h.n) + '</b><small>' + esc(SPN[h.sp] || "") + ' · ' + esc(h.p || "") + ' · ' + h.n30 + ' tin 30 ngày</small></div></div>'; }).join("");
  if (EV.length) o += '<h6>Hội nghị · sự kiện</h6>' + EV.map(function (e) { return '<div class="it" data-ev="' + e.i + '"><div class="ph" style="background:#6B4FA0"></div><div><b>' + esc(e.n) + '</b><small>' + esc([evDate(e), e.c].filter(Boolean).join(" · ")) + '</small></div></div>'; }).join("");
  if (CS.length) o += '<h6>Cơ sở chưa theo dõi</h6>' + CS.map(function (r) { return '<div class="it" data-csid="' + esc(r[0]) + '"><div class="ph"></div><div><b>' + esc(r[1]) + '</b><small>' + esc([CST[r[2]] || "", r[5]].filter(Boolean).join(" · ")) + ' · xem trên bản đồ</small></div></div>'; }).join("");
  if (ST.length) o += '<h6>Bác sĩ · KOL</h6>' + ST.map(function (s) { return '<div class="it" data-s="' + esc(s.ten) + '">' + (s.img ? '<img src="' + esc(s.img) + '" referrerpolicy="no-referrer" alt="">' : '<div class="ph"></div>') + '<div><b>' + esc(s.hv + " " + s.ten) + '</b><small>' + esc(s.role || s.dept || "") + ' · ' + esc(short((S.H[s.h] || {}).n || "")) + '</small></div></div>'; }).join("");
  if (P.length) o += '<h6>Bài viết</h6>' + P.map(function (p) { return '<div class="it" data-p="' + p.i + '">' + pimg(p, "sth") + '<div><b>' + esc(p.t.slice(0, 90)) + '</b><small>' + esc(short((S.H[p.h] || {}).n || "")) + ' · ' + fmtD(p.d) + '</small></div></div>'; }).join("");
  if (PR.length) o += '<h6>Thủ thuật</h6>' + PR.map(function (k) { return '<div class="it" data-proc="' + k + '"><div class="ph" style="background:' + SPC[PROC[k][0]] + '"></div><div><b>' + esc(PROC[k][1]) + '</b><small>' + SPN[PROC[k][0]] + '</small></div></div>'; }).join("");
  return o || '<div style="padding:12px 16px;color:var(--t3)">Không thấy kết quả. Nhấn Enter để tìm trong toàn bộ tin.</div>';
}


/* ═════════ v1.3: THẺ PHÂN LOẠI · BAY TỚI VỊ TRÍ · CƠ SỞ LÂN CẬN ═════════ */
var CST = { bv: "Bệnh viện", ttyt: "Trung tâm Y tế", pkkv: "Phòng khám khu vực", dv: "Đơn vị mua sắm", khac: "Cơ sở khác" };
var LVN = { "Trung ương": "Tuyến trung ương", "Tỉnh": "Tuyến tỉnh", "Khu vực": "Tuyến khu vực", "Ngành": "Bệnh viện ngành" };
var CSPN = { mat: "Mắt", rhm: "Răng Hàm Mặt", nhi: "Nhi", sannhi: "Sản – Nhi", ub: "Ung bướu", tmh: "Tai Mũi Họng", tim: "Tim mạch", ctch: "Chấn thương chỉnh hình", dl: "Da liễu", nt: "Nội tiết" };
/* tag theo tiêu chí Bộ Y tế: hạng (chỉ khi website bệnh viện tự ghi), tuyến, đa khoa / chuyên khoa, công lập / tư nhân, chuỗi */
function tagsOf(h, spTag) {
  var t = [spTag || '<span class="tag sp" style="background:' + (SPC[hSp(h)] || "#3F5B74") + '">' + esc(SPN[h.sp] || "") + '</span>'];
  if (h.hang) t.push('<span class="tag tg-h" title="Theo thông tin bệnh viện công bố trên website">Hạng ' + esc(h.hang) + '</span>');
  if (h.lv && LVN[h.lv]) t.push('<span class="tag">' + LVN[h.lv] + '</span>');
  var spc = h.csp || (h.sp === "mat" ? "mat" : h.sp === "rhm" ? "rhm" : "");
  if (h.sp !== "cq") t.push('<span class="tag">' + (spc && CSPN[spc] ? "Chuyên khoa " + CSPN[spc] : h.sp === "da" ? "Đa khoa" : "Chuyên khoa") + '</span>');
  if (h.own) t.push('<span class="tag">' + (h.own === "tn" ? "Tư nhân" : "Công lập") + '</span>');
  if (h.chain) t.push('<span class="tag tg-c">Hệ thống / chuỗi</span>');
  if (h.p) t.push('<span class="tag tg-p">' + esc(h.p) + '</span>');
  return t.join("");
}
function flyTo(xy, w, dur) {
  if (!$("msvg")) return; w = w || MAP.full[2] / 7.5; var svg = $("msvg"), r = svg.getBoundingClientRect(), hgt = w * r.height / Math.max(1, r.width);
  var off = window.innerWidth <= 760 ? hgt * 0.22 : 0;   /* điện thoại: bảng chi tiết che nửa dưới ⇒ đặt điểm lệch lên trên */
  zoomTo([xy[0] - w / 2, xy[1] - hgt / 2 + off, w, hgt], dur == null ? 480 : dur);
}
function kmBetween(a, b, c, d) { var R = 6371, x = (c - a) * Math.PI / 180, y = (d - b) * Math.PI / 180, q = Math.sin(x / 2) * Math.sin(x / 2) + Math.cos(a * Math.PI / 180) * Math.cos(c * Math.PI / 180) * Math.sin(y / 2) * Math.sin(y / 2); return 2 * R * Math.asin(Math.sqrt(q)); }
function nearOf(lat, lng, self, n) {
  return csytRows().filter(function (r) { return r[8] && r[0] !== self && (r[2] === "bv" || r[2] === "ttyt"); }).map(function (r) { return [r, kmBetween(lat, lng, r[8], r[9])]; })
    .filter(function (x) { return x[1] <= 30; }).sort(function (a, b) { var fa = S.H[a[0][0]] ? 0 : 1, fb = S.H[b[0][0]] ? 0 : 1; return (a[0][3] === "mat" || a[0][3] === "rhm" ? -6 : 0) + a[1] + fa * 3 - ((b[0][3] === "mat" || b[0][3] === "rhm" ? -6 : 0) + b[1] + fb * 3); }).slice(0, n || 6);
}
function nearHtml(lat, lng, self) {
  var L = nearOf(lat, lng, self, 6); if (!L.length) return "";
  return '<div class="sec near"><h3>Cơ sở lân cận</h3><div class="nlist">' + L.map(function (x) { var r = x[0], h = S.H[r[0]];
    return '<button class="nrow" data-' + (h ? 'h' : 'csid') + '="' + esc(r[0]) + '"><span class="dot" style="background:' + (SPC[r[3] === "mat" ? "mat" : r[3] === "rhm" ? "rhm" : "da"]) + '"></span><span class="nm"><b>' + esc(r[1]) + '</b><small>' + esc([CST[r[2]], LVN[r[4]], r[10] === "tn" ? "Tư nhân" : "Công lập"].filter(Boolean).join(" · ")) + (h ? ' · đang theo dõi' : '') + '</small></span><span class="km">' + (x[1] < 1 ? "< 1" : x[1].toFixed(x[1] < 10 ? 1 : 0)) + ' km</span></button>'; }).join("") + '</div></div>';
}
function wireNear(root) { [].forEach.call(root.querySelectorAll(".nrow"), function (b) { b.onclick = function () { if (b.dataset.h) openH(b.dataset.h); else openCs(b.dataset.csid); }; }); }
var _pbody = pbody;
pbody = function (h) { _pbody(h); var b = $("pbody"); if (b && S.htab === "tong" && h.lat) { var d = document.createElement("div"); d.innerHTML = nearHtml(h.lat, h.lng, h.id); if (d.firstChild) { b.appendChild(d.firstChild); wireNear(b); } } };
/* cơ sở trong danh mục chưa theo dõi: bay tới vị trí + thẻ thông tin + gợi ý cơ sở lân cận */
function openCs(id) {
  if (S.H[id]) return openH(id);
  var r = csytRows().find(function (x) { return x[0] === id; }); if (!r) return;
  if (S.view !== "map") { S.view = "map"; S.hid = ""; history.pushState(null, "", "#/map"); render(); }
  var el = $("det"); if (!el) return; el.onscroll = null; $("mapv").classList.add("det"); el.classList.remove("hide"); el.scrollTop = 0;
  var h = { id: r[0], n: r[1], sp: r[3] === "mat" ? "mat" : r[3] === "rhm" ? "rhm" : "da", own: r[10], p: r[5], lv: r[4], csp: r[3] };
  el.innerHTML = '<div class="cover"><button class="x" id="dx" aria-label="Đóng">' + I.x + '</button></div><div class="phead">' + mono(h, "lg") + '<h1>' + esc(r[1]) + '</h1><div class="meta">' + tagsOf(h) + '</div>' +
    '<div class="contact">' + (r[7] ? '<div>' + I.pin + esc(r[7]) + '</div>' : '') + '<div class="muted">Chưa có trong danh sách theo dõi nên chưa có tin, hồ sơ, key stakeholder. Bấm Theo dõi để hệ thống đọc website cơ sở này ở lượt tới.</div></div>' +
    '<div class="prow"><button class="btn pri" id="csfol">' + I.star + 'Theo dõi cơ sở này</button></div></div><div class="pbody">' + (r[8] ? nearHtml(r[8], r[9], r[0]) : '') + '</div>';
  $("dx").onclick = function () { el.classList.add("hide"); $("mapv").classList.remove("det"); vMap(); };
  $("csfol").onclick = function () { this.disabled = true; follow(r[0], true); };
  wireNear(el);
  if (r[8]) { var xy = proj(r[9], r[8]); flyTo(xy, 0, 480); tempPin(xy, SPC[h.sp]); }
}
function tempPin(xy, col) { var g = $("grings"); if (!g) return; g.innerHTML = '<circle class="ring" cx="' + xy[0] + '" cy="' + xy[1] + '" r="6" stroke="' + col + '"/><circle class="tpin" cx="' + xy[0] + '" cy="' + xy[1] + '" r="5" fill="' + col + '"/>'; setTimeout(labels, 520); }

/* ═════════ v1.3: HỘI Y KHOA & HỘI NGHỊ (phần bổ sung) ═════════ */
var VNC = { "ha noi": [21.028, 105.852], "ho chi minh": [10.776, 106.700], "tp. ho chi minh": [10.776, 106.700], "sai gon": [10.776, 106.700], "da nang": [16.054, 108.202], "hai phong": [20.845, 106.688], "hue": [16.463, 107.590],
  "can tho": [10.034, 105.788], "nha trang": [12.238, 109.196], "quy nhon": [13.776, 109.224], "vinh": [18.679, 105.681], "ha long": [20.951, 107.080], "da lat": [11.940, 108.458], "buon ma thuot": [12.667, 108.038], "thai nguyen": [21.594, 105.848],
  "thanh hoa": [19.807, 105.776], "vung tau": [10.346, 107.084], "phu quoc": [10.227, 103.964], "ninh binh": [20.251, 105.975], "nam dinh": [20.434, 106.177], "bac ninh": [21.186, 106.076], "hoi an": [15.880, 108.335], "quang ninh": [20.951, 107.080] };
function cityLL(c, q) {
  var f = fold(c || "").replace(/^(thanh pho|tp\.?|tinh)\s+/, "").trim(); if (!f) return null;
  var vn = !q || /viet ?nam|vietnam/.test(fold(q)); if (!vn) return null;
  if (VNC[f]) return VNC[f];
  var R = csytAll().filter(function (r) { return r[8] && fold(r[5]) === f; }); if (!R.length) return null;
  return [R.reduce(function (s, r) { return s + r[8]; }, 0) / R.length, R.reduce(function (s, r) { return s + r[9]; }, 0) / R.length];
}
function evList() {
  var M = {}, all = (S.op || []).concat(S.posts || []);
  all.forEach(function (p) { if (!p.ev || !p.ev.n) return; var y = (p.ev.a || p.d || "").slice(0, 4), k = fold(p.ev.n).replace(/\b20\d\d\b/g, "").replace(/[^a-z0-9]+/g, " ").trim() + "|" + y;
    var e = M[k] || (M[k] = { n: p.ev.n, a: "", b: "", c: "", q: "", f: "", posts: [], src: [] });
    ["a", "b", "c", "q", "f"].forEach(function (x) { if (!e[x] && p.ev[x]) e[x] = p.ev[x]; }); e.posts.push(p); var o = S.O[p.h] || S.H[p.h]; if (o && e.src.indexOf(o.n) < 0) e.src.push(o.n); e.org = e.org || (S.O[p.h] || {}).id; e.ck = e.ck || (S.O[p.h] || {}).ck || (p.sp || [])[0] || ""; });
  return Object.keys(M).map(function (k) { var e = M[k]; e.ll = cityLL(e.c, e.q); e.vn = !e.q || /viet ?nam/.test(fold(e.q)); return e; })
    .sort(function (a, b) { return (a.a || "9").localeCompare(b.a || "9"); }).map(function (e, i) { e.i = i; return e; });
}
function evDate(e) { if (!e.a) return "Chưa rõ ngày"; var a = e.a.split("-"), b = (e.b || "").split("-"), m = ["", "01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"];
  if (b.length === 3 && e.b !== e.a) return (a[1] === b[1] ? a[2] : a[2] + "/" + a[1]) + "–" + b[2] + "/" + b[1] + "/" + b[0]; return a[2] + "/" + a[1] + "/" + a[0]; }
function evWhen(e) { if (!e.a) return ""; var d = -age(e.a), dEnd = e.b ? -age(e.b) : d; if (d > 0) return d <= 60 ? "còn " + d + " ngày" : ""; if (dEnd >= 0) return "đang diễn ra"; return "đã diễn ra"; }
function openEv(i) {
  var e = S.EV[i]; if (!e) return;
  if (e.ll) { if (S.view !== "map") { S.view = "map"; S.hid = ""; history.pushState(null, "", "#/map"); render(); } var el = $("det"); el.onscroll = null; $("mapv").classList.add("det"); el.classList.remove("hide"); el.scrollTop = 0;
    el.innerHTML = '<div class="cover evc"><button class="x" id="dx" aria-label="Đóng">' + I.x + '</button></div><div class="phead">' + evBody(e) + '</div><div class="pbody">' + nearHtml(e.ll[0], e.ll[1], "") + '</div>';
    $("dx").onclick = function () { el.classList.add("hide"); $("mapv").classList.remove("det"); vMap(); }; wireNear(el); var xy = proj(e.ll[1], e.ll[0]); flyTo(xy, MAP.full[2] / 5, 560); tempPin(xy, "#6B4FA0"); return; }
  var ov = document.createElement("div"); ov.className = "ov"; ov.innerHTML = '<div class="modal"><div class="bd">' + evBody(e) + '<p><button class="btn" id="evx">Đóng</button></p></div></div>';
  document.body.appendChild(ov); ov.onclick = function (x) { if (x.target === ov || x.target.id === "evx") ov.remove(); };
}
function evBody(e) {
  var w = evWhen(e);
  return '<div class="evh"><span class="evk">' + I.cal + '</span><div><h1>' + esc(e.n) + '</h1><div class="meta"><span class="tag tg-ev">' + esc(evDate(e)) + '</span>' + (w ? '<span class="tag">' + esc(w) + '</span>' : '') + (e.c ? '<span class="tag">' + esc(e.c + (e.q && !e.vn ? ", " + e.q : "")) + '</span>' : '') + (e.f === "truc_tuyen" ? '<span class="tag">Trực tuyến</span>' : '') + '</div></div></div>' +
    '<div class="evsrc">Nguồn: ' + esc(e.src.join(" · ")) + '</div>' + e.posts.slice(0, 4).map(function (p) { return '<div class="evp"><a href="' + esc(p.u) + '" target="_blank" rel="noopener"><b>' + esc(p.t) + '</b></a>' + (p.sum ? '<p>' + esc(p.sum) + '</p>' : '') + '<small>' + fmtD(p.d) + '</small></div>'; }).join("");
}
function vOrg() {
  var el = $("v-org"), tab = S.otab || "ev", ck = S.ock || "all", O = Object.keys(S.O || {}).map(function (k) { return S.O[k]; });
  var okCk = function (x) { return ck === "all" || x === ck; };
  var h = '<div class="wrap"><div class="pagehd"><div><h1>Hội y khoa & hội nghị</h1><p>Phần bổ sung: tin của hội chuyên ngành trong nước, hội nghị và triển lãm quốc tế. Bấm một hội nghị tổ chức tại Việt Nam để xem vị trí trên bản đồ.</p></div></div>' +
    '<div class="fbar"><div class="seg">' + [["ev", "Hội nghị & sự kiện"], ["vn", "Hội trong nước"], ["qt", "Quốc tế"]].map(function (t) { return '<button data-ot="' + t[0] + '" aria-pressed="' + (tab === t[0]) + '">' + t[1] + '</button>'; }).join("") + '</div>' +
    '<div class="seg">' + [["all", "Tất cả"], ["mat", "Nhãn khoa"], ["rhm", "Nha khoa"]].map(function (t) { return '<button data-ok="' + t[0] + '" aria-pressed="' + (ck === t[0]) + '">' + t[1] + '</button>'; }).join("") + '</div></div>';
  if (tab === "ev") {
    var E = (S.EV || []).filter(function (e) { return okCk(e.ck || "da"); }), up = E.filter(function (e) { return !e.a || -age(e.b || e.a) >= 0; }), past = E.filter(function (e) { return e.a && -age(e.b || e.a) < 0 && age(e.a) <= 400; }).reverse();
    var row = function (e) { var w = evWhen(e); return '<button class="evrow" data-ev="' + e.i + '"><span class="evd"><b>' + esc(e.a ? e.a.slice(8, 10) : "—") + '</b><small>' + esc(e.a ? "Th" + +e.a.slice(5, 7) + " · " + e.a.slice(0, 4) : "") + '</small></span><span class="evt"><b>' + esc(e.n) + '</b><small>' + esc([evDate(e), e.c ? e.c + (e.q && !e.vn ? ", " + e.q : "") : "", e.src[0] || ""].filter(Boolean).join(" · ")) + '</small></span><span class="evr">' + (w ? '<i>' + esc(w) + '</i>' : '') + (e.ll ? '<em>' + I.pin + 'Bản đồ</em>' : '') + '</span></button>'; };
    h += '<div class="sec"><h3>Sắp diễn ra · ' + up.length + '</h3>' + (up.length ? '<div class="evlist">' + up.map(row).join("") + '</div>' : '<div class="empty">Chưa có hội nghị nào được ghi nhận. Hệ thống đọc dần website các hội; hội nghị sẽ hiện ở đây khi đọc được ngày, địa điểm.</div>') + '</div>';
    if (past.length) h += '<details class="sec"><summary><h3>Đã diễn ra trong năm · ' + past.length + '</h3></summary><div class="evlist">' + past.map(row).join("") + '</div></details>';
  } else {
    var L = O.filter(function (o) { return (tab === "vn" ? o.org === 1 : o.org === 2) && okCk(o.ck || "da"); }).sort(function (a, b) { return (b.posts[0] || {}).d > (a.posts[0] || {}).d ? 1 : -1; });
    h += L.length ? '<div class="ogrid">' + L.map(function (o) { var P = o.posts.filter(function (p) { return age(p.d) <= 365 || !p.d; }).slice(0, 3);
      return '<div class="ocard"><div class="oh">' + logo(o, "logo") + '<div><b>' + esc(o.n) + '</b><small>' + esc(SPN[o.ck] || "Đa ngành") + (o.site ? ' · <a href="' + esc(o.site) + '" target="_blank" rel="noopener">' + esc(o.site.replace(/^https?:\/\/(www\.)?/, "")) + '</a>' : '') + '</small></div></div>' +
        (o.ok ? (P.length ? P.map(function (p) { return '<div class="evp"><a href="' + esc(p.u) + '" target="_blank" rel="noopener"><b>' + esc(p.t) + '</b></a>' + (p.sum ? '<p>' + esc(p.sum) + '</p>' : '') + '<small>' + fmtD(p.d) + (p.ev ? ' · hội nghị ' + esc(evDate(p.ev)) : '') + '</small></div>'; }).join("") : '<p class="muted">Chưa có tin mới trong 12 tháng.</p>') : '<p class="muted">Chưa đọc được website (' + esc(((o.err || [])[0] || "đang chờ lượt đọc").slice(0, 90)) + ').</p>') + '</div>'; }).join("") + '</div>'
      : '<div class="empty">Chưa có dữ liệu. Danh sách ' + (tab === "vn" ? "13 hội y khoa trong nước" : "29 hội, hội nghị, triển lãm quốc tế") + ' đã nằm trong lịch đọc tự động, sẽ hiện sau các lượt đọc tới.</div>';
  }
  el.innerHTML = h + '</div>';
  [].forEach.call(el.querySelectorAll("[data-ot]"), function (b) { b.onclick = function () { S.otab = b.dataset.ot; vOrg(); }; });
  [].forEach.call(el.querySelectorAll("[data-ok]"), function (b) { b.onclick = function () { S.ock = b.dataset.ok; vOrg(); }; });
  [].forEach.call(el.querySelectorAll("[data-ev]"), function (b) { b.onclick = function () { openEv(+b.dataset.ev); }; });
}

/* ═════════ tài khoản, cài app, thông báo ═════════ */
function meMenu() {
  var a = auth(); var ov = document.createElement("div"); ov.className = "ov";
  ov.innerHTML = '<div class="modal" style="max-width:380px"><div class="bd"><h2 style="margin-top:0">' + esc(a.user.pic || a.user.name || "") + '</h2><p style="color:var(--t2)">Dữ liệu cập nhật: ' + esc(fmtAt(S.at)) + '<br>Phiên bản app ' + VER + '</p>' +
    '<p><button class="btn" id="mrl">' + I.ref + 'Tải lại dữ liệu</button></p>' + (standalone() ? '' : '<p><button class="btn" id="minst">' + I.dl + 'Cài app lên máy</button></p>') + '<p><button class="btn" id="mout">Đăng xuất</button></p></div></div>';
  document.body.appendChild(ov); ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
  ov.querySelector("#mrl").onclick = function () { ov.remove(); load(true); };
  if (ov.querySelector("#minst")) ov.querySelector("#minst").onclick = function () { ov.remove(); installApp(); };
  ov.querySelector("#mout").onclick = function () { if (this.dataset.c) { ls(LS_TK, null); location.reload(); } else { this.dataset.c = 1; this.textContent = "Bấm lần nữa để đăng xuất"; } };
}
var deferred = null;
function standalone() { return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; }
function wireInstall() { var b = $("inst"); if (standalone() || !b) return; b.classList.remove("hide"); b.onclick = installApp; setTimeout(instBar, 1200); }
/* v1.4.1: vừa vào app (chưa cài) ⇒ dải mời cài app ở cuối màn hình; "Để sau" ẩn 7 ngày */
function instBar() {
  if (standalone() || document.querySelector(".ibar")) return; var t = +(localStorage.getItem("hs_inst_later") || 0); if (Date.now() - t < 7 * 864e5) return;
  var d = document.createElement("div"); d.className = "ibar"; d.setAttribute("role", "dialog");
  d.innerHTML = '<img src="icons/icon-192.png" alt=""><div><b>Cài Bản đồ bệnh viện lên máy</b><small>Mở nhanh từ màn hình chính, như ứng dụng</small></div><button class="btn pri" id="ib-ok">Cài app</button><button class="ibx" id="ib-no" aria-label="Để sau">' + I.x + '</button>';
  document.body.appendChild(d);
  d.querySelector("#ib-ok").onclick = function () { d.remove(); installApp(); };
  d.querySelector("#ib-no").onclick = function () { d.remove(); try { localStorage.setItem("hs_inst_later", String(Date.now())); } catch (e) {} };
}
window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferred = e; });
window.addEventListener("appinstalled", function () { deferred = null; var b = $("inst"); if (b) b.classList.add("hide"); var ib = document.querySelector(".ibar"); if (ib) ib.remove(); toast("Đã cài app. Mở từ màn hình chính."); });
function installApp() {
  if (deferred) { deferred.prompt(); deferred.userChoice.then(function () { deferred = null; }); return; }
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent), safari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
  var ov = document.createElement("div"); ov.className = "ov";
  ov.innerHTML = '<div class="modal" style="max-width:420px"><div class="bd"><h2 style="margin-top:0">Cài Bản đồ bệnh viện thành ứng dụng</h2>' +
    (ios ? '<ol><li>Bấm nút <b>Chia sẻ</b> (ô vuông có mũi tên) ở thanh dưới Safari.</li><li>Chọn <b>Thêm vào MH chính</b>.</li><li>Bấm <b>Thêm</b>. Biểu tượng app hiện trên màn hình.</li></ol>'
      : safari ? '<ol><li>Trên thanh menu Safari chọn <b>Tệp ▸ Thêm vào Dock</b>.</li></ol>' : '<ol><li>Bấm biểu tượng cài đặt ở cuối thanh địa chỉ (màn hình có mũi tên), hoặc menu ⋮ ▸ <b>Cài đặt ứng dụng</b>.</li><li>Bấm <b>Cài đặt</b>.</li></ol>') +
    '<p><button class="btn pri">Đã hiểu</button></p></div></div>';
  document.body.appendChild(ov); ov.onclick = function (e) { if (e.target === ov || e.target.tagName === "BUTTON") ov.remove(); };
}
window.HSApp = { install: installApp };
function toast(m) { var t = document.createElement("div"); t.className = "toast"; t.textContent = m; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3600); }

/* ── khởi động ── */
function start() {
  if (!auth()) { lg.email = localStorage.getItem(LS_MAIL) || ""; lg.step = lg.email && hasPw(lg.email) ? "pw" : "email"; gate(); return; }
  shell(); route(); render(); load(false);
  setInterval(function () { if (document.visibilityState === "visible") load(false); }, 15 * 60e3);
}
/* ═════════ v1.5 (09/12/2026): giao diện kiểu Facebook / Instagram — người dùng: ảnh lộn xộn, KOL không có bố cục, điện thoại thừa dòng / ảnh mất mặt ═════════ */
/* câu Claude viết về "dữ liệu" (không phải giới thiệu bệnh viện) ⇒ bỏ */
var META_RE = /dữ liệu (được )?cung cấp|trong dữ liệu|chưa có (thông tin|nội dung)|không có thông tin|không (nêu|ghi|đề cập)|các thông tin khác|trang (web|chủ) (có|ghi|chỉ)|website (có|ghi|chỉ)|menu điều hướng/i;
function cleanTq(t) { return (String(t || "").match(/[^.!?]+(?:[.!?]+|$)/g) || []).map(function (x) { return x.trim(); }).filter(function (x) { return x && !META_RE.test(x); }).join(" ").trim(); }
/* ảnh bìa: chỉ nhận ảnh ngang đủ lớn (ảnh dọc / ảnh nhỏ / ảnh lỗi ⇒ nền màu chuyên khoa) */
window.__cvok = function (im) { var w = im.naturalWidth, h = im.naturalHeight; if (w < 500 || w / Math.max(1, h) < 1.25) im.remove(); else im.classList.add("on"); };
function coverImg(h) { var u = coverOf(h); return u ? '<img class="cvi" src="' + esc(u) + '" alt="" referrerpolicy="no-referrer" onload="window.__cvok(this)" onerror="this.remove()">' : ''; }
/* lưới ảnh kiểu Instagram: bỏ ảnh trùng, ảnh nhỏ (biểu tượng, logo), ảnh quá dọc / quá dẹt (băng rôn), ảnh lỗi */
function galList(h) { if (h._gl) return h._gl; var seen = {}, out = [];
  (h.gal || []).forEach(function (g, i) { var k = String(g[0]).replace(/[?#].*$/, "").replace(/-\d{2,4}x\d{2,4}(?=\.\w+$)/, "").replace(/\/(thumb|thumbnail|resize)\/\d+\//i, "/").split("/").pop().toLowerCase();
    if (!k || seen[k] || /logo|icon|favicon|banner|avatar|qr|zalo|facebook|youtube|sprite|placeholder|\.svg$|\.gif$/i.test(g[0])) return; seen[k] = 1; out.push(i); });
  return (h._gl = out); }
window.__gchk = function (im, hid, i) { var w = im.naturalWidth, r = w / Math.max(1, im.naturalHeight), h = S.H[hid];
  if (w >= 360 && r >= 0.6 && r <= 2.4) { im.parentNode.classList.add("on"); return; } if (h) (h._gbad = h._gbad || {})[i] = 1; var b = im.parentNode, g = b.parentNode; b.remove(); galCount(g); };
window.__gerr = function (im, hid, i) { var h = S.H[hid]; if (h) (h._gbad = h._gbad || {})[i] = 1; var b = im.parentNode, g = b.parentNode; b.remove(); galCount(g); };
function galCount(g) { if (!g) return; var sec = g.closest(".sec"); var n = g.querySelectorAll(".gi").length; if (!n && sec) sec.remove(); }
function galHtml(h, n) {
  var L = galList(h).filter(function (i) { return !(h._gbad || {})[i]; }); if (!L.length) return ""; var show = L.slice(0, n || 9);
  return '<div class="sec gsec"><h3>Hình ảnh<span class="muted" style="text-transform:none;letter-spacing:0;font-weight:500">' + (L.length > show.length ? ' · ' + L.length + ' ảnh' : '') + '</span></h3><div class="igrid">' +
    show.map(function (i) { var g = h.gal[i]; return '<button class="gi" data-gi="' + i + '" title="' + esc(g[1] || g[2]) + '"><img src="' + esc(g[0]) + '" alt="" referrerpolicy="no-referrer" loading="lazy" onload="window.__gchk(this,\'' + esc(h.id) + '\',' + i + ')" onerror="window.__gerr(this,\'' + esc(h.id) + '\',' + i + ')"></button>'; }).join("") + '</div>' +
    (L.length > show.length ? '<button class="more" data-gall="1">Xem tất cả ảnh</button>' : '') + '</div>';
}
function lightbox(h, i) {
  var G = galList(h).filter(function (k) { return !(h._gbad || {})[k]; }); if (!G.length) return; var pos = Math.max(0, G.indexOf(i)); var ov = document.createElement("div"); ov.className = "ov lb";
  function paint() { var g = h.gal[G[pos]]; ov.innerHTML = '<div class="lbx"><img src="' + esc(g[0]) + '" alt="" referrerpolicy="no-referrer"><div class="lbc"><span>' + esc(g[1] || "") + (g[2] ? ' · ' + esc(g[2]) : '') + '</span><b>' + (pos + 1) + ' / ' + G.length + '</b></div>' +
    '<button class="lbp" aria-label="Ảnh trước">‹</button><button class="lbn" aria-label="Ảnh sau">›</button><button class="x" aria-label="Đóng">' + I.x + '</button></div>'; }
  function mv(d) { pos = (pos + d + G.length) % G.length; paint(); }
  paint(); document.body.appendChild(ov);
  var kd = function (e) { if (e.key === "Escape") close(); if (e.key === "ArrowRight") mv(1); if (e.key === "ArrowLeft") mv(-1); };
  function close() { ov.remove(); document.removeEventListener("keydown", kd); }
  ov.onclick = function (e) { if (e.target === ov || e.target.closest(".x")) close(); else if (e.target.closest(".lbp")) mv(-1); else if (e.target.closest(".lbn")) mv(1); };
  var sx = null; ov.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true }); ov.addEventListener("touchend", function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) mv(dx < 0 ? 1 : -1); sx = null; });
  document.addEventListener("keydown", kd);
}
/* ảnh bài trong khung đọc / bảng tin: giữ nguyên tỉ lệ (không cắt mặt), hai bên mờ như Facebook */
function media(p, big) { var h = S.H[p.h] || {};
  if (!p.img) return '<div class="fmed none">' + htile(h, "fht", big) + '</div>';
  return '<div class="fmed"><img class="fbg" src="' + esc(p.img) + '" alt="" aria-hidden="true" referrerpolicy="no-referrer" loading="lazy">' + pimg(p, "fimg", big) + '</div>'; }

/* ── TIN MỚI kiểu bảng tin Facebook: vòng tròn bệnh viện mới đăng (như Instagram) + bài đăng ── */
function vNews() {
  var el = $("v-news"), L = S.posts.filter(postOk).filter(function (p) { return (!S.nh || p.h === S.nh) && (!S.q || fold(p.t + " " + p.sum + " " + (S.H[p.h] || {}).n).indexOf(fold(S.q)) >= 0); });
  var ring = {}; S.posts.filter(function (p) { return age(p.d) <= 14 && (S.spec === "all" || (S.H[p.h] || {}).sp === S.spec); }).forEach(function (p) { if (!ring[p.h] || ring[p.h] < p.d) ring[p.h] = p.d; });
  var rl = Object.keys(ring).filter(function (k) { return S.H[k]; }).sort(function (a, b) { return ring[b].localeCompare(ring[a]); });
  var extra = '<span class="sep"></span><select id="fst" class="btn" style="padding:0 10px"><option value="all">Mọi loại tin</option>' + Object.keys(STN).map(function (k) { return '<option value="' + k + '"' + (S.stream === k ? " selected" : "") + '>' + STN[k] + '</option>'; }).join("") + '</select>' + (S.q ? '<button class="btn" id="fq">Tìm: “' + esc(S.q) + '” ✕</button>' : '');
  var n = S.nfeed || 20, h = '<div class="wrap feedw"><div class="fmain">';
  if (rl.length) h += '<div class="stories">' + rl.slice(0, 24).map(function (k) { var x = S.H[k]; return '<button class="story' + (S.nh === k ? " on" : "") + '" data-nh="' + esc(k) + '"><span class="sring" style="--c:' + SPC[hSp(x)] + '">' + logo(x, "slogo") + '</span><small>' + esc(short(x.n).replace(/^BV /, "")) + '</small></button>'; }).join("") + '</div>';
  h += fbar(extra);
  if (S.nh && S.H[S.nh]) h += '<div class="nhbar">' + logo(S.H[S.nh], "slg") + '<span>Chỉ tin của <b>' + esc(S.H[S.nh].n) + '</b></span><button class="lnk" id="nhx">Bỏ lọc ✕</button></div>';
  if (!L.length) h += '<div class="empty">Không có tin khớp bộ lọc.</div>';
  else h += L.slice(0, n).map(fpost).join("") + (L.length > n ? '<button class="btn more2" id="fmore">Xem thêm tin (' + (L.length - n) + ')</button>' : '');
  h += '</div><aside class="frail">' + railHot() + '</aside></div>';
  el.innerHTML = h;
  wireFbar(function () { S.nfeed = 20; vNews(); }); wireFeed(el);
  [].forEach.call(el.querySelectorAll("[data-nh]"), function (b) { b.onclick = function () { S.nh = S.nh === b.dataset.nh ? "" : b.dataset.nh; S.nfeed = 20; vNews(); window.scrollTo(0, 0); }; });
  if ($("nhx")) $("nhx").onclick = function () { S.nh = ""; vNews(); };
  if ($("fmore")) $("fmore").onclick = function () { var y = window.scrollY; S.nfeed = n + 20; vNews(); window.scrollTo(0, y); };
  $("fst").onchange = function () { S.stream = this.value; vNews(); };
  if ($("fq")) $("fq").onclick = function () { S.q = ""; $("q").value = ""; vNews(); };
}
function fpost(p) { var h = S.H[p.h] || {}, txt = p.sum || p.lead || "";
  return '<article class="fpost" data-p="' + p.i + '"><header><button class="fav" data-hh="' + esc(p.h) + '">' + logo(h, "flogo") + '</button><div><b data-hh="' + esc(p.h) + '">' + esc(h.n || "") + '</b><small>' + fmtD(p.d) + (p.s ? ' · <i style="color:' + (STC[p.s] || "#7A869A") + '">' + esc(STN[p.s] || "") + '</i>' : '') + '</small></div></header>' +
    '<div class="ftx"><h3>' + esc(p.t) + '</h3>' + (txt ? '<p>' + esc(txt) + '</p>' : '') + '</div>' + (p.img ? media(p, true) : '') +
    ((p.proc.length || p.han) ? '<div class="fchips">' + hanTag(p) + p.proc.slice(0, 3).map(function (k) { return '<span class="pc">' + esc((PROC[k] || [, k])[1]) + '</span>'; }).join("") + '</div>' : '') +
    '<footer><button data-act="read">' + I.news + 'Xem chi tiết</button><a href="' + esc(p.u) + '" target="_blank" rel="noopener" data-act="src">' + I.web + 'Bài gốc</a><button data-act="share">' + I.share + 'Chia sẻ</button></footer></article>'; }
function wireFeed(root) {
  [].forEach.call(root.querySelectorAll(".fpost"), function (a) { a.onclick = function (e) { var i = +a.dataset.p, t = e.target;
    if (t.closest("[data-hh]")) { e.stopPropagation(); openH(t.closest("[data-hh]").dataset.hh); return; }
    var b = t.closest("[data-act]"); if (b && b.dataset.act === "src") return;
    if (b && b.dataset.act === "share") { e.preventDefault(); var p = S.posts.find(function (x) { return x.i === i; }); if (navigator.share) navigator.share({ title: p.t, url: p.u }).catch(function () {}); else { try { navigator.clipboard.writeText(p.u); toast("Đã chép đường dẫn bài."); } catch (_) {} } return; }
    readPost(i); }; });
}
function railHot() {
  var P = S.posts.filter(function (p) { return age(p.d) <= 30; }), Q = S.posts.filter(function (p) { return age(p.d) > 30 && age(p.d) <= 60; }), t = hotTopics(P, Q).slice(0, 6);
  var up = (S.EV || []).filter(function (e) { return e.a && age(e.a) <= 0 && age(e.a) >= -120; }).slice(0, 3);
  return (t.length ? '<section class="hsec"><div class="hhd"><h3>Chủ đề hot 30 ngày</h3><a href="#/hot" class="lnk" id="rhall">Xem tất cả</a></div>' + barList(t.map(function (x) { return [x.n, x.cur, SPC[x.sp]]; })) + '</section>' : '') +
    (up.length ? '<section class="hsec"><div class="hhd"><h3>Hội nghị sắp tới</h3></div>' + up.map(function (e) { return '<button class="hev" data-ev="' + e.i + '"><b>' + esc(e.n) + '</b><small>' + esc([evDate(e), e.c].filter(Boolean).join(" · ")) + '</small></button>'; }).join("") + '</section>' : '');
}

/* ── KEY STAKEHOLDER: theo từng bệnh viện (thẻ ảnh vuốt ngang), lọc vai trò + chuyên khoa + tìm ── */
function roleKind(r) { return ROLE_ORDER.test(r || "") ? "ld" : ROLE_HEAD.test(r || "") ? "tk" : "bs"; }
function cap1(s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1); }
function vPpl() {
  var el = $("v-ppl"), q = fold(S.pq || ""), rk = S.prk || "all";
  var by = {}; S.staff.forEach(function (s) { var h = S.H[s.h]; if (!h || (S.spec !== "all" && h.sp !== S.spec)) return; if (rk !== "all" && roleKind(s.role) !== rk) return;
    if (q && fold(s.ten + " " + s.dept + " " + s.role + " " + h.n).indexOf(q) < 0) return; var L = by[s.h] || (by[s.h] = []); if (!L.some(function (x) { return fold(x.ten) === fold(s.ten); })) L.push(s); });
  var hs = Object.keys(by).map(function (k) { return [S.H[k], by[k].sort(function (a, b) { return { ld: 0, tk: 1, bs: 2 }[roleKind(a.role)] - { ld: 0, tk: 1, bs: 2 }[roleKind(b.role)] || (b.img ? 1 : 0) - (a.img ? 1 : 0); })]; })
    .sort(function (a, b) { return b[1].length - a[1].length; }), total = hs.reduce(function (n, x) { return n + x[1].length; }, 0);
  var chg = S.people.filter(function (x) { var h = S.H[x.h]; return h && (S.spec === "all" || h.sp === S.spec); }).slice(0, 20);
  var o = '<div class="wrap"><div class="pagehd"><div><h1>Key stakeholder & KOL</h1><p>Ban lãnh đạo, trưởng khoa, bác sĩ của từng bệnh viện · bổ nhiệm mới</p></div></div>' +
    '<div class="fbar"><div class="seg" id="fsp">' + [["all", "Tất cả"], ["mat", "Nhãn khoa"], ["rhm", "Nha khoa"]].map(function (c) { return '<button data-sp="' + c[0] + '" aria-pressed="' + (S.spec === c[0]) + '">' + c[1] + '</button>'; }).join("") + '</div><span class="sep"></span>' +
    '<div class="seg" id="prk">' + [["all", "Mọi vai trò"], ["ld", "Lãnh đạo"], ["tk", "Trưởng khoa · phụ trách"], ["bs", "Bác sĩ"]].map(function (c) { return '<button data-rk="' + c[0] + '" aria-pressed="' + (rk === c[0]) + '">' + c[1] + '</button>'; }).join("") + '</div></div>' +
    '<input id="pq" class="pqin" type="search" placeholder="Tìm theo tên, khoa, chức vụ, bệnh viện…" value="' + esc(S.pq || "") + '">';
  if (chg.length && rk === "all" && !q) o += '<section class="psec"><div class="hhd"><h3>Bổ nhiệm · thay đổi gần đây</h3></div><div class="hscroll">' + chg.map(function (x) { var h = S.H[x.h], st = (h.staff || []).find(function (s) { return fold(s.ten) === fold(x.ten); }) || {};
      return '<button class="apc" data-hh="' + esc(x.h) + '">' + avatar(x.ten, st.img) + '<b>' + esc(x.ten) + '</b><span>' + esc(cap1(x.cv)) + '</span><small>' + esc(short(h.n)) + ' · ' + fmtD(x.d) + '</small></button>'; }).join("") + '</div></section>';
  o += '<p class="muted pcount">' + total + ' người · ' + hs.length + ' bệnh viện</p>';
  o += hs.length ? hs.map(function (x) { var h = x[0], L = x[1];
      return '<section class="psec"><div class="phd" data-hh="' + esc(h.id) + '">' + logo(h, "flogo") + '<div><b>' + esc(h.n) + '</b><small>' + esc(SPN[h.sp] || "") + ' · ' + esc(h.p || "") + ' · ' + L.length + ' người</small></div><span class="phm">Hồ sơ ›</span></div>' +
        '<div class="hscroll">' + L.slice(0, 40).map(function (s) { return '<div class="pcd">' + avatar(s.ten, s.img) + '<b>' + esc(s.ten) + '</b>' + (s.hv ? '<small class="hv">' + esc(s.hv) + '</small>' : '') + (s.role ? '<span class="rl r-' + roleKind(s.role) + '">' + esc(cap1(s.role)) + '</span>' : '') + (s.dept && !/cơ cấu|tổ chức|giới thiệu/i.test(s.dept) ? '<small>' + esc(s.dept) + '</small>' : '') + '</div>'; }).join("") + '</div></section>'; }).join("")
    : '<div class="empty">Không có người khớp bộ lọc.</div>';
  el.innerHTML = o + '</div>';
  [].forEach.call(el.querySelectorAll("#fsp button"), function (b) { b.onclick = function () { S.spec = b.dataset.sp; saveUi(); vPpl(); }; });
  [].forEach.call(el.querySelectorAll("#prk button"), function (b) { b.onclick = function () { S.prk = b.dataset.rk; vPpl(); }; });
  [].forEach.call(el.querySelectorAll("[data-hh]"), function (b) { b.onclick = function () { S.gtab = "ns"; go("gt", b.dataset.hh); }; });
  var inp = $("pq"); inp.oninput = function () { S.pq = inp.value; clearTimeout(vPpl._t); vPpl._t = setTimeout(function () { vPpl(); var x = $("pq"); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }, 250); };
}
function avatar(n, img) { return img ? '<img class="pav" src="' + esc(img) + '" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.outerHTML=\'<div class=&quot;pav av&quot;>' + esc(initials(n)) + '</div>\'">' : '<div class="pav av">' + esc(initials(n)) + '</div>'; }

/* ── TRANG BỆNH VIỆN kiểu trang Facebook: ảnh bìa (chỉ ảnh ngang đẹp, không chữ đè), ảnh đại diện = logo, tên + thẻ + nút bên dưới ── */
function gtPage(el, h) {
  var P = h.prof || {}, c = SPC[hSp(h)];
  var T = [["gt", "Giới thiệu"], ["kp", "Khoa · phòng"], ["dv", "Dịch vụ"], ["ns", "Nhân sự"], ["tin", "Tin mới"], ["ms", "Đấu thầu"]];
  el.innerHTML = '<div class="gpage fbp"><div class="fbcover" style="--c:' + c + '">' + coverImg(h) + '<button class="gback" id="gback">‹ Tất cả bệnh viện</button></div>' +
    '<div class="fbhead">' + logo(h, "fbav") + '<div class="fbt"><h1>' + esc(h.n) + '</h1><div class="meta">' + tagsOf(h, '<span class="tag sp" style="background:' + c + '">' + esc(SPN[h.sp] || "") + '</span>') + (P.nam ? '<span class="tag">Thành lập ' + esc(P.nam) + '</span>' : '') + '</div>' +
    '<div class="fbinfo">' + (h.addr ? '<span>' + I.pin + esc(h.addr) + '</span>' : '') + (h.phone ? '<a href="tel:' + esc(String(h.phone).replace(/[^\d+]/g, "")) + '">' + I.tel + esc(h.phone) + '</a>' : '') + (h.site ? '<a href="' + esc(h.site) + '" target="_blank" rel="noopener">' + I.web + esc(h.site.replace(/^https?:\/\/(www\.)?/, "")) + '</a>' : '') + '</div></div>' +
    '<div class="fbacts"><button class="btn pri' + (isFol(h.id) ? " on" : "") + '" id="gfol">' + (isFol(h.id) ? I.starF : I.star) + (isFol(h.id) ? "Đang theo dõi" : "Theo dõi") + '</button><button class="btn" id="gmap">' + I.map + 'Bản đồ</button>' + (h.site ? '<a class="btn" href="' + esc(h.site) + '" target="_blank" rel="noopener">' + I.web + 'Website</a>' : '') + '</div></div>' +
    '<div class="fbstat"><div><b>' + h.n30 + '</b><span>tin 30 ngày</span></div><div><b>' + h.staff.length + '</b><span>bác sĩ · KOL</span></div><div><b>' + unitCount(h) + '</b><span>khoa · phòng</span></div><div><b>' + ((P.dv || []).length + (P.cng || []).length) + '</b><span>dịch vụ · công nghệ</span></div></div>' +
    '<div class="gtabs" role="tablist">' + T.map(function (t) { return '<button role="tab" data-gt2="' + t[0] + '" aria-selected="' + (S.gtab === t[0]) + '">' + t[1] + '</button>'; }).join("") + '</div><div class="gbody" id="gbody"></div></div>';
  $("gback").onclick = function () { go("gt", ""); };
  $("gmap").onclick = function () { openH(h.id); };
  $("gfol").onclick = function () { follow(h.id, !isFol(h.id)); };
  [].forEach.call(el.querySelectorAll("[data-gt2]"), function (b) { b.onclick = function () { setT(b.dataset.gt2); }; });
  function setT(k) { if (k === "tong") k = "gt"; S.gtab = k; [].forEach.call(el.querySelectorAll("[data-gt2]"), function (x) { x.setAttribute("aria-selected", x.dataset.gt2 === k); }); body(); var tb = el.querySelector(".gtabs"); if (tb && tb.getBoundingClientRect().top < 0) tb.scrollIntoView(); }
  function body() { var b = $("gbody"), t = S.gtab, o;
    if (t === "gt") o = gtHtml(h, "intro"); else if (t === "kp") o = unitsHtml(h); else if (t === "dv") o = dvHtml(h); else if (t === "ns") o = staffHtml(h); else if (t === "ms") o = msHosp(h);
    else o = h.posts.length ? h.posts.slice(0, 40).map(fpost).join("") : '<div class="empty">Chưa có bài.</div>';
    b.innerHTML = o; wireCards(b); wireFeed(b); wireProf(b, h, function (k) { setT(k === "gt" ? "kp" : k); });
    [].forEach.call(b.querySelectorAll("[data-gall]"), function (x) { x.onclick = function () { lightbox(h, galList(h)[0]); }; }); }
  if (!/^(gt|kp|dv|ns|tin|ms)$/.test(S.gtab)) S.gtab = "gt";
  body(); window.scrollTo(0, 0);
}
/* danh bạ trong hồ sơ bệnh viện: chia Lãnh đạo · Trưởng khoa · Bác sĩ, thẻ ảnh vuốt ngang */
function staffHtml0(h) {
  if (!h.staff.length && !h.people.length) return '<div class="empty">Chưa có danh bạ bác sĩ. Danh bạ được cập nhật dần từ trang giới thiệu, ban giám đốc, đội ngũ chuyên gia và từng khoa của website bệnh viện.</div>';
  var out = "", seen = {}, L = h.staff.filter(function (s) { var k = fold(s.ten); if (seen[k]) return false; seen[k] = 1; return true; });
  if (h.people.length) out += '<div class="sec"><h3>Bổ nhiệm · thay đổi gần đây</h3><div class="tl">' + h.people.slice(0, 12).map(function (x) { return '<div><b>' + esc(x.ten) + '</b> · ' + esc(x.cv) + '<small>' + esc(x.ev) + ' · ' + fmtD(x.d) + '</small></div>'; }).join("") + '</div></div>';
  [["ld", "Lãnh đạo"], ["tk", "Trưởng khoa · phụ trách"], ["bs", "Bác sĩ · chuyên gia"]].forEach(function (g) { var G = L.filter(function (s) { return roleKind(s.role) === g[0]; }); if (!G.length) return;
    out += '<div class="sec"><h3>' + g[1] + ' · ' + G.length + '</h3><div class="hscroll">' + G.map(function (s) { return '<div class="pcd">' + avatar(s.ten, s.img) + '<b>' + esc(s.ten) + '</b>' + (s.hv ? '<small class="hv">' + esc(s.hv) + '</small>' : '') + (s.role ? '<span class="rl r-' + g[0] + '">' + esc(cap1(s.role)) + '</span>' : '') + (s.dept && !/cơ cấu|tổ chức|giới thiệu/i.test(s.dept) ? '<small>' + esc(s.dept) + '</small>' : '') + '</div>'; }).join("") + '</div></div>'; });
  return out;
}

if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(function () {});
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
