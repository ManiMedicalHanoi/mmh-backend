/* MMH Hospital Intel — Bản đồ bệnh viện (v1.0, 08/12/2026)
   Dữ liệu: Training Hub hsData (phiên email công ty) ⇒ gói gzip do GitHub Actions cào website bệnh viện + Claude Haiku tóm tắt (mmh-backend ▸ tools/hosp).
   Màn: Bản đồ · Tin mới · Xu hướng · Nhân sự · Theo dõi. Hồ sơ bệnh viện mở bên phải (máy tính) / toàn màn (điện thoại). */
(function () {
"use strict";
var VER = "1.0";
var TH = window.HS_API || "https://script.google.com/macros/s/AKfycbwsX4cQEoH4LNlmcNfe8qWIM9K6EiDEXy7PjhP9bHY2citL6xHn5L1unsAlQJHyL9EP/exec";
var LS_TK = "mmh_tk", LS_MAIL = "mmh_last_email", LS_DATA = "hs_data_v1", LS_UI = "hs_ui_v1";
var $ = function (id) { return document.getElementById(id); };
var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
var fold = function (s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase(); };
function ls(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null"); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }

/* ── danh mục (khớp tools/hosp/taxonomy.mjs) ── */
var SPN = { mat: "Nhãn khoa", rhm: "Nha khoa", nk: "Ngoại khoa", da: "Đa khoa", cq: "Cơ quan quản lý" };
var SPC = { mat: "#0E8C7E", rhm: "#2F6DA8", nk: "#8A5A2B", da: "#3F5B74", cq: "#B8651A" };
var STN = { ky_thuat: "Kỹ thuật & xu hướng", mua_sam: "Mua sắm & đấu thầu", nghien_cuu: "Nghiên cứu khoa học", nhan_su: "Nhân sự & tổ chức", dao_tao: "Đào tạo & hội nghị", chinh_sach: "Chính sách & văn bản", hoat_dong: "Hoạt động & sự kiện" };
var STC = { ky_thuat: "#0E8C7E", mua_sam: "#B8651A", nghien_cuu: "#2F6DA8", nhan_su: "#A8433F", dao_tao: "#5A84A6", chinh_sach: "#4A5568", hoat_dong: "#7A869A" };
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
  ref: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/></svg>'
};

/* ── trạng thái ── */
var S = { view: "map", hid: "", htab: "tong", spec: "all", own: "all", onlyFol: false, stream: "all", range: 90, opp: false, q: "", tspec: "mat", B: null, H: {}, posts: [], staff: [], people: [], follow: {}, me: "", at: "", vb: null, loaded: false };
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
  var em = lg.email || (localStorage.getItem(LS_MAIL) || ""), h = '<div class="gate"><form class="gcard" id="gform" autocomplete="on"><img src="icons/icon-192.png" alt=""><h1>Bản đồ bệnh viện</h1><p>MMH Hospital Intel · tin tức, nhân sự, mua sắm của bệnh viện khách hàng</p>';
  if (lg.step === "email") h += '<label for="lg-email">Email công ty</label><input id="lg-email" type="email" autocomplete="username" value="' + esc(em) + '" placeholder="ten@manimedicalhanoi.com" required><button class="btn pri" type="submit">Tiếp tục</button>';
  else if (lg.step === "pw") h += '<input type="hidden" autocomplete="username" value="' + esc(lg.email) + '"><label for="lg-pw">Mật khẩu của ' + esc(lg.email) + '</label><input id="lg-pw" type="password" autocomplete="current-password" required><button class="btn pri" type="submit">Đăng nhập</button><button class="lnk" type="button" id="lg-code">Quên mật khẩu? Nhận mã qua email</button>';
  else if (lg.step === "code") h += '<label for="lg-c">Mã 6 số đã gửi tới ' + esc(lg.email) + '</label><input id="lg-c" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required><button class="btn pri" type="submit">Xác nhận</button>';
  else if (lg.step === "set") h += '<input type="hidden" autocomplete="username" value="' + esc(lg.email) + '"><label for="lg-n1">Tạo mật khẩu (ít nhất 8 ký tự) để lần sau đăng nhập nhanh</label><input id="lg-n1" type="password" autocomplete="new-password" minlength="8"><label for="lg-n2">Nhập lại</label><input id="lg-n2" type="password" autocomplete="new-password"><button class="btn pri" type="submit">Lưu mật khẩu</button><button class="lnk" type="button" id="lg-skip">Để sau</button>';
  h += (lg.err ? '<div class="err">' + esc(lg.err) + '</div>' : "") + '</form></div>';
  document.body.innerHTML = h;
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
function csytRows() { var c = window.WM_DATA && WM_DATA.vnCsyt; return c ? c.rows : []; }
function ingest(B, follow) {
  S.B = B; S.at = B.at; S.follow = follow || S.follow || {}; S.H = {};
  var cs = {}; csytRows().forEach(function (r) { cs[r[0]] = r; });
  B.hosp.forEach(function (h) { var c = cs[h.id]; if (c && !h.lat && c[8]) { h.lat = c[8]; h.lng = c[9]; } if (!h.p && c) h.p = c[5]; h.posts = []; h.staff = []; h.people = []; S.H[h.id] = h; });
  S.posts = B.posts.map(function (r, i) { var p = { i: i, h: r[0], d: r[1], t: r[2], u: r[3], img: r[4], s: r[5], sp: r[6] || [], proc: r[7] || [], mmh: r[8] || [], sum: r[9], sig: r[10], why: r[11], ai: r[12], lead: r[13] || "" };
    if (S.H[p.h]) S.H[p.h].posts.push(p); return p; }).sort(function (a, b) { return (b.d || "").localeCompare(a.d || ""); });
  S.staff = B.staff.map(function (r) { var s = { h: r[0], hv: r[1], ten: r[2], role: r[3], dept: r[4], img: r[5] }; if (S.H[s.h]) S.H[s.h].staff.push(s); return s; });
  S.people = B.people.map(function (r) { var x = { h: r[0], d: r[1], ten: r[2], cv: r[3], ev: r[4], u: r[5] }; if (S.H[x.h]) S.H[x.h].people.push(x); return x; }).sort(function (a, b) { return (b.d || "").localeCompare(a.d || ""); });
  Object.keys(S.H).forEach(function (k) { var h = S.H[k]; h.posts.sort(function (a, b) { return (b.d || "").localeCompare(a.d || ""); });
    h.n30 = h.posts.filter(function (p) { return age(p.d) <= 30; }).length; h.n90 = h.posts.filter(function (p) { return age(p.d) <= 90; }).length;
    h.opp = h.posts.filter(function (p) { return p.sig >= 2 && age(p.d) <= 90; }).length; h.lastD = (h.posts[0] || {}).d || ""; });
  S.loaded = true;
}
function load(force) {
  var c = ls(LS_DATA);
  var p = c && c.gz ? gunzipB64(c.gz).then(function (B) { ingest(B, c.follow); render(); }) : Promise.resolve();
  return p.catch(function () {}).then(function () {
    return hubGet("hsData", { tk: tk(), since: (!force && c && c.gen) || "" }).then(function (d) {
      if (!d || !d.ok) { if (d && d.code === "AUTH") { ls(LS_TK, null); gate(); return; } toast((d && d.error) || "Chưa tải được dữ liệu."); return; }
      S.me = d.me || S.me;
      if (d.same) { S.follow = d.follow || S.follow; if (c) { c.follow = S.follow; ls(LS_DATA, c); } render(); return; }
      if (d.empty) { S.follow = d.follow || {}; S.empty = true; render(); return; }
      return gunzipB64(d.gz).then(function (B) { ingest(B, d.follow); try { ls(LS_DATA, { gen: d.gen, gz: d.gz, follow: d.follow }); } catch (e) {} render(); if (c && c.gen !== d.gen) toast("Vừa có dữ liệu mới."); });
    }, function () { if (!S.loaded) toast("Không kết nối được máy chủ. Đang xem dữ liệu lưu trên máy."); });
  });
}
var TODAY = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
function age(d) { if (!d) return 9999; return Math.round((Date.parse(TODAY) - Date.parse(d)) / 864e5); }
function fmtD(d) { if (!d) return "không rõ ngày"; var a = age(d); if (a <= 0) return "hôm nay"; if (a === 1) return "hôm qua"; if (a < 7) return a + " ngày trước"; var p = d.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }
function hSp(h) { return h.sp === "cq" ? "cq" : h.sp; }
function mono(h, cls) { var w = String(h.n || "").replace(/^(Bệnh viện|Hệ thống|Sở|Cục|Bộ)\s+/i, "").split(/\s+/).filter(Boolean); var t = ((w[0] || "")[0] || "") + ((w[1] || "")[0] || "");
  return '<div class="mono ' + (cls || "") + '" style="background:' + (SPC[hSp(h)] || "#3F5B74") + '">' + esc(t.toUpperCase()) + '</div>'; }
function logo(h, cls) { var u = h.logo || h.icon; if (!u) return mono(h, cls); return '<img class="' + (cls || "logo") + '" src="' + esc(u) + '" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.outerHTML=window.__mono(\'' + esc(h.id) + '\',\'' + (cls || "") + '\')">'; }
window.__mono = function (id, cls) { var h = S.H[id]; return h ? mono(h, cls === "logo" ? "" : cls) : ""; };
function postOk(p) {
  if (S.spec !== "all" && !(p.sp.indexOf(S.spec) >= 0 || (S.H[p.h] && S.H[p.h].sp === S.spec))) return false;
  if (S.stream !== "all" && p.s !== S.stream) return false;
  if (S.range && age(p.d) > S.range) return false;
  if (S.opp && !(p.sig >= 2)) return false;
  return true;
}
function isFol(id) { var f = S.follow[id]; var a = auth(); return !!(f && a && f.by && f.by.indexOf(a.user.pic || a.user.local || "") >= 0); }

/* ── khung ── */
function shell() {
  var a = auth(), nm = (a.user.pic || a.user.name || "?");
  document.body.innerHTML =
    '<header class="top"><div class="brand" id="go-home"><img src="icons/icon-192.png" alt=""><div><b>Bản đồ bệnh viện</b><span>MMH Hospital Intel</span></div></div>' +
    '<div class="search">' + I.search + '<input id="q" type="search" placeholder="Tìm bệnh viện, bài viết, bác sĩ, thủ thuật…" autocomplete="off"><div class="sres hide" id="sres"></div></div>' +
    '<nav class="tabs" id="tabs">' + tabBtns() + '</nav>' +
    '<div class="acts"><button class="btn inst-d hide" id="inst">' + I.dl + 'Cài app</button><button class="ava" id="me" title="' + esc(nm) + '">' + esc(nm.slice(0, 2).toUpperCase()) + '</button></div></header>' +
    '<main><section class="view" id="v-map"></section><section class="view" id="v-news"></section><section class="view" id="v-trend"></section><section class="view" id="v-ppl"></section><section class="view" id="v-fol"></section></main>' +
    '<nav class="bnav" id="bnav">' + tabBtns(1) + '</nav>';
  $("go-home").onclick = function () { go("map"); };
  [].forEach.call(document.querySelectorAll("[data-v]"), function (b) { b.onclick = function () { go(b.dataset.v); }; });
  $("me").onclick = meMenu; wireSearch(); wireInstall();
}
function tabBtns(mob) {
  var T = [["map", "Bản đồ", I.map], ["news", "Tin mới", I.news], ["trend", "Xu hướng", I.trend], ["ppl", "Nhân sự", I.ppl], ["fol", "Theo dõi", I.star]];
  return T.map(function (t) { return '<button data-v="' + t[0] + '">' + t[2] + '<span>' + t[1] + '</span></button>'; }).join("");
}
function go(v, hid) { S.view = v; if (hid !== undefined) S.hid = hid; var h = "#/" + v + (S.hid && v === "map" ? "/" + S.hid : ""); if (location.hash !== h) history.pushState(null, "", h); render(); window.scrollTo(0, 0); }
window.addEventListener("popstate", function () { route(); render(); });
function route() { var m = location.hash.match(/^#\/(map|news|trend|ppl|fol)(?:\/([\w-]+))?/); if (m) { S.view = m[1]; if (m[1] === "map") S.hid = m[2] || ""; } }
function render() {
  if (!$("tabs")) return;
  [].forEach.call(document.querySelectorAll("[data-v]"), function (b) { if (b.dataset.v === S.view) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  ["map", "news", "trend", "ppl", "fol"].forEach(function (v) { $("v-" + v).classList.toggle("on", v === S.view); });
  if (!S.loaded) { $("v-" + S.view).innerHTML = '<div class="loading"><div style="width:320px"><div class="skl"></div><div class="skl" style="width:70%"></div><div class="skl"></div><p style="text-align:center">Đang tải dữ liệu bệnh viện…</p></div></div>'; return; }
  ({ map: vMap, news: vNews, trend: vTrend, ppl: vPpl, fol: vFol })[S.view]();
}

/* ═════════ BẢN ĐỒ ═════════ */
var MAP = { W: 1000, H: 1400, built: false };
function proj(lng, lat) { var k = 78; return [(lng - 101.8) * k * 0.96, (23.6 - lat) * k]; }
function vMap() {
  var el = $("v-map"), hs = hospList();
  if (!el.querySelector(".mapv")) {
    el.innerHTML = '<div class="mapv" id="mapv"><aside class="side" id="side"><span class="grab" id="grab"></span><div class="hd"><h2>Bệnh viện theo dõi</h2><div class="chips" id="spchips"></div><div class="chips" style="margin-top:6px" id="ochips"></div></div><div class="hlist" id="hlist"></div></aside>' +
      '<div class="mapbox" id="mapbox"><svg id="msvg" xmlns="http://www.w3.org/2000/svg"></svg><div class="mstat" id="mstat"></div><div class="mtools"><button id="zin" title="Phóng to">' + I.plus + '</button><button id="zout" title="Thu nhỏ">' + I.minus + '</button><button id="zall" title="Cả nước">' + I.home + '</button></div>' +
      '<div class="legend"><b>Chú thích</b>' + ["mat", "rhm", "da", "cq"].map(function (k) { return '<span><i class="dot" style="background:' + SPC[k] + '"></i>' + SPN[k] + '</span>'; }).join("") + '<span><i class="dot" style="background:#8C9BAD;opacity:.6"></i>Cơ sở y tế khác (1.269)</span></div><div class="tip hide" id="tip"></div></div>' +
      '<div class="det-pane hide" id="det"></div></div>';
    buildMap(); wireMap();
    $("grab").onclick = function () { $("side").classList.toggle("full"); };
  }
  $("spchips").innerHTML = [["all", "Tất cả"], ["mat", "Nhãn khoa"], ["rhm", "Nha khoa"], ["da", "Đa khoa"], ["cq", "Cơ quan"]].map(function (c) { return '<button class="chip" data-sp="' + c[0] + '" aria-pressed="' + (S.spec === c[0]) + '">' + (c[0] !== "all" ? '<i style="background:' + SPC[c[0]] + '"></i>' : "") + c[1] + '</button>'; }).join("");
  $("ochips").innerHTML = [["all", "Công + tư"], ["cl", "Công lập"], ["tn", "Tư nhân"]].map(function (c) { return '<button class="chip" data-own="' + c[0] + '" aria-pressed="' + (S.own === c[0]) + '">' + c[1] + '</button>'; }).join("") + '<button class="chip" id="onlyf" aria-pressed="' + S.onlyFol + '">' + I.star.replace("<svg", '<svg width="13" height="13"') + 'Tôi theo dõi</button>';
  [].forEach.call($("spchips").children, function (b) { b.onclick = function () { S.spec = b.dataset.sp; saveUi(); vMap(); }; });
  [].forEach.call(document.querySelectorAll("[data-own]"), function (b) { b.onclick = function () { S.own = b.dataset.own; vMap(); }; });
  $("onlyf").onclick = function () { S.onlyFol = !S.onlyFol; vMap(); };
  $("hlist").innerHTML = hs.length ? hs.map(hRow).join("") : '<div class="empty">Chưa có bệnh viện nào khớp bộ lọc.</div>';
  [].forEach.call($("hlist").children, function (r) { if (r.dataset.id) r.onclick = function () { openH(r.dataset.id); }; });
  var all = Object.keys(S.H).map(function (k) { return S.H[k]; });
  $("mstat").innerHTML = '<div><b>' + all.filter(function (h) { return h.ok; }).length + '</b><span>bệnh viện đã cào</span></div><div><b>' + S.posts.filter(function (p) { return age(p.d) <= 30; }).length + '</b><span>tin 30 ngày</span></div><div><b>' + S.posts.filter(function (p) { return p.sig >= 2 && age(p.d) <= 90; }).length + '</b><span>tín hiệu cơ hội</span></div>';
  drawMarkers(hs);
  if (S.hid && S.H[S.hid]) showDet(S.hid, true); else { $("det").classList.add("hide"); $("mapv").classList.remove("det"); }
}
function hospList() {
  return Object.keys(S.H).map(function (k) { return S.H[k]; }).filter(function (h) {
    if (S.spec !== "all" && h.sp !== S.spec) return false; if (S.own !== "all" && h.own !== S.own) return false; if (S.onlyFol && !isFol(h.id)) return false; return true;
  }).sort(function (a, b) { return (b.opp - a.opp) || (b.n30 - a.n30) || (a.pri - b.pri) || (b.lastD || "").localeCompare(a.lastD || ""); });
}
function hRow(h) {
  return '<div class="hrow' + (h.id === S.hid ? " on" : "") + '" data-id="' + esc(h.id) + '">' + logo(h) + '<div style="min-width:0"><b>' + esc(h.n) + '</b><small><i class="dot" style="background:' + SPC[hSp(h)] + '"></i>' + esc(SPN[h.sp] || "") + ' · ' + esc(h.p || "") + (isFol(h.id) ? ' · theo dõi' : '') + '</small>' +
    (h.ok ? '' : '<small style="color:var(--warn)">Chưa vào được website</small>') + '</div><div class="n"><b>' + h.n30 + '</b><br>tin 30 ngày</div></div>';
}
function buildMap() {
  var svg = $("msvg"), g = window.WM_DATA && WM_DATA.vnGeo, out = [], minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
  function ring(r) { return r.map(function (c, i) { var p = proj(c[0], c[1]); minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("") + "Z"; }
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
  if (dur !== 0 && window.MM && MM.tween) MM.tween(vbGet(), box, dur || 420, function (v) { svg.setAttribute("viewBox", v.map(function (n) { return n.toFixed(2); }).join(" ")); }, "io").then(done);
  else { svg.setAttribute("viewBox", box.map(function (n) { return n.toFixed(2); }).join(" ")); done(); }
}
function zoomBy(f, cx, cy) { var v = vbGet(); cx = cx == null ? v[0] + v[2] / 2 : cx; cy = cy == null ? v[1] + v[3] / 2 : cy; var w = Math.max(40, Math.min(MAP.full[2] * 1.4, v[2] * f)), h = v[3] * (w / v[2]);
  S.vb = [cx - (cx - v[0]) * (w / v[2]), cy - (cy - v[1]) * (h / v[3]), w, h]; $("msvg").setAttribute("viewBox", S.vb.join(" ")); labels(); }
function wireMap() {
  var svg = $("msvg"), tip = $("tip"), drag = null, pts = {};
  $("zin").onclick = function () { zoomBy(0.6); }; $("zout").onclick = function () { zoomBy(1.6); }; $("zall").onclick = function () { S.vb = null; zoomTo(MAP.full.slice()); };
  svg.addEventListener("wheel", function (e) { e.preventDefault(); var p = svgPt(e); zoomBy(e.deltaY > 0 ? 1.18 : 0.85, p[0], p[1]); }, { passive: false });
  svg.addEventListener("pointerdown", function (e) { pts[e.pointerId] = [e.clientX, e.clientY]; if (Object.keys(pts).length === 1) drag = { x: e.clientX, y: e.clientY, v: vbGet(), moved: 0 }; else drag = { pinch: dist(), v: vbGet() }; });
  window.addEventListener("pointermove", function (e) {
    if (!drag || !pts[e.pointerId]) return; pts[e.pointerId] = [e.clientX, e.clientY]; var r = svg.getBoundingClientRect();
    if (drag.pinch) { var d = dist(), f = drag.pinch / Math.max(1, d), v = drag.v, w = v[2] * f, h = v[3] * f; S.vb = [v[0] + (v[2] - w) / 2, v[1] + (v[3] - h) / 2, w, h]; svg.setAttribute("viewBox", S.vb.join(" ")); return; }
    var dx = (e.clientX - drag.x) * drag.v[2] / r.width, dy = (e.clientY - drag.y) * drag.v[3] / r.height; drag.moved = Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
    if (drag.moved > 4) { svg.classList.add("drag"); S.vb = [drag.v[0] - dx, drag.v[1] - dy, drag.v[2], drag.v[3]]; svg.setAttribute("viewBox", S.vb.join(" ")); }
  });
  window.addEventListener("pointerup", function (e) { delete pts[e.pointerId]; if (drag && !Object.keys(pts).length) { svg.classList.remove("drag"); if (drag.moved > 4 || drag.pinch) labels(); setTimeout(function () { drag = null; }, 0); } });
  function dist() { var k = Object.keys(pts); if (k.length < 2) return 1; var a = pts[k[0]], b = pts[k[1]]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  svg.addEventListener("click", function (e) {
    if (drag && drag.moved > 4) return; var t = e.target;
    if (t.classList.contains("mk")) { openH(t.dataset.id); return; }
    if (t.classList.contains("prov")) { [].forEach.call(svg.querySelectorAll(".prov.on"), function (x) { x.classList.remove("on"); }); t.classList.add("on"); var b = t.getBBox(); zoomTo([b.x - 20, b.y - 20, b.width + 40, b.height + 40]); }
  });
  svg.addEventListener("mousemove", function (e) { var t = e.target; if (t.classList.contains("mk")) { var h = S.H[t.dataset.id], r = $("mapbox").getBoundingClientRect(); tip.innerHTML = esc(h.n) + ' · ' + h.n30 + ' tin 30 ngày'; tip.style.left = (e.clientX - r.left) + "px"; tip.style.top = (e.clientY - r.top) + "px"; tip.classList.remove("hide"); } else tip.classList.add("hide"); });
  svg.addEventListener("mouseleave", function () { tip.classList.add("hide"); });
}
function svgPt(e) { var svg = $("msvg"), r = svg.getBoundingClientRect(), v = vbGet(); return [v[0] + (e.clientX - r.left) / r.width * v[2], v[1] + (e.clientY - r.top) / r.height * v[3]]; }
function drawMarkers(hs) {
  var g = $("gmk"); if (!g) return; var set = {}; hs.forEach(function (h) { set[h.id] = 1; });
  var all = Object.keys(S.H).map(function (k) { return S.H[k]; }).filter(function (h) { return h.lat; });
  g.innerHTML = all.map(function (h) { var p = proj(h.lng, h.lat), r = 4 + Math.min(5, Math.sqrt(h.n90 || 0)); h._xy = p;
    return '<circle class="mk' + (h.id === S.hid ? " on" : "") + (set[h.id] ? "" : " dim") + '" data-id="' + esc(h.id) + '" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + SPC[hSp(h)] + '"/>'; }).join("");
  var hot = all.filter(function (h) { return h.posts.some(function (p) { return p.sig >= 2 && age(p.d) <= 3; }); }).slice(0, 3);
  $("grings").innerHTML = hot.map(function (h) { return '<circle class="ring" cx="' + h._xy[0] + '" cy="' + h._xy[1] + '" r="6" stroke="' + SPC[hSp(h)] + '"/>'; }).join("");
  labels();
}
function labels() {
  var g = $("glab"); if (!g) return; var v = vbGet(), zoom = MAP.full[2] / v[2]; if (zoom < 2.2) { g.innerHTML = ""; return; }
  var fs = 11 * v[2] / $("msvg").getBoundingClientRect().width;
  g.innerHTML = Object.keys(S.H).map(function (k) { return S.H[k]; }).filter(function (h) { return h._xy && h._xy[0] > v[0] && h._xy[0] < v[0] + v[2] && h._xy[1] > v[1] && h._xy[1] < v[1] + v[3]; }).slice(0, 40)
    .map(function (h) { return '<text class="mlab" x="' + (h._xy[0] + 8 * fs / 11) + '" y="' + (h._xy[1] + 4 * fs / 11) + '" style="font-size:' + fs.toFixed(2) + 'px;stroke-width:' + (fs / 3.5).toFixed(2) + 'px">' + esc(short(h.n)) + '</text>'; }).join("");
}
function short(n) { return String(n).replace(/^Bệnh viện\s+/i, "BV ").replace(/Răng Hàm Mặt/g, "RHM").replace(/Trung ương/g, "TW").replace(/Thành phố Hồ Chí Minh|TP\. Hồ Chí Minh/g, "TP.HCM"); }
function openH(id) {
  S.hid = id; S.htab = "tong"; history.pushState(null, "", "#/map/" + id);
  if (S.view !== "map") { S.view = "map"; render(); } else { vMap(); }
  var h = S.H[id]; if (h && h._xy && window.innerWidth > 760) { var v = vbGet(), z = Math.min(v[2], MAP.full[2] / 3.2); zoomTo([h._xy[0] - z / 2, h._xy[1] - z * 0.6, z, z * 1.2], 480); }
}

/* ═════════ HỒ SƠ BỆNH VIỆN ═════════ */
function showDet(id) {
  var h = S.H[id], el = $("det"); if (!h) return; $("mapv").classList.add("det"); el.classList.remove("hide");
  var cover = h.hero || (h.posts.find(function (p) { return p.img; }) || {}).img || "";
  var sp = '<span class="tag sp" style="background:' + SPC[hSp(h)] + '">' + esc(SPN[h.sp] || "") + '</span>';
  el.innerHTML = '<div class="cover" style="' + (cover ? "background-image:url('" + esc(cover).replace(/'/g, "%27") + "')" : "") + '"><button class="x" id="dx" aria-label="Đóng">' + I.x + '</button></div>' +
    '<div class="phead">' + logo(h, "lg") + '<h1>' + esc(h.n) + '</h1><div class="meta">' + sp + '<span class="tag">' + (h.own === "tn" ? "Tư nhân" : h.own === "cl" ? "Công lập" : "—") + '</span><span class="tag">' + esc(h.p || "") + '</span>' + (h.pri === 1 ? '<span class="tag">Ưu tiên cao</span>' : '') + '</div>' +
    '<div class="contact">' + (h.addr ? '<div>' + I.pin + esc(h.addr) + '</div>' : '') + (h.phone ? '<div>' + I.tel + esc(h.phone) + '</div>' : '') + (h.site ? '<div>' + I.web + '<a href="' + esc(h.site) + '" target="_blank" rel="noopener">' + esc(h.site.replace(/^https?:\/\//, "")) + '</a></div>' : '') + '</div>' +
    '<div class="prow"><button class="btn' + (isFol(h.id) ? " on" : "") + '" id="dfol">' + (isFol(h.id) ? I.starF : I.star) + (isFol(h.id) ? "Đang theo dõi" : "Theo dõi") + '</button><button class="btn" id="dcrawl">' + I.ref + 'Cào ngay</button>' +
    '<a class="btn" target="_blank" rel="noopener" href="https://manimedicalhanoi.github.io/Tender-Result/map/?q=' + encodeURIComponent(h.n) + '">Gói thầu (Tender Map)</a></div></div>' +
    '<div class="kpis"><div><b>' + h.n30 + '</b><span>Tin 30 ngày</span></div><div><b>' + h.opp + '</b><span>Tín hiệu cơ hội</span></div><div><b>' + h.staff.length + '</b><span>Cán bộ</span></div><div><b>' + (h.depts || []).length + '</b><span>Khoa · phòng</span></div></div>' +
    '<div class="ptabs" role="tablist">' + [["tong", "Tổng quan"], ["tin", "Tin mới"], ["ns", "Nhân sự"], ["ms", "Mua sắm"], ["nc", "Nghiên cứu · đào tạo"]].map(function (t) { return '<button role="tab" data-t="' + t[0] + '" aria-selected="' + (S.htab === t[0]) + '">' + t[1] + '</button>'; }).join("") + '</div><div class="pbody" id="pbody"></div>';
  $("dx").onclick = function () { S.hid = ""; history.pushState(null, "", "#/map"); el.classList.add("hide"); $("mapv").classList.remove("det"); vMap(); };
  $("dfol").onclick = function () { follow(h.id, !isFol(h.id)); };
  $("dcrawl").onclick = function () { crawlNow([h.id]); };
  [].forEach.call(el.querySelectorAll("[data-t]"), function (b) { b.onclick = function () { S.htab = b.dataset.t; [].forEach.call(el.querySelectorAll("[data-t]"), function (x) { x.setAttribute("aria-selected", x === b); }); pbody(h); }; });
  pbody(h);
}
function pbody(h) {
  var b = $("pbody"), t = S.htab, out = "";
  if (t === "tong") {
    var top = h.posts.filter(function (p) { return p.sig >= 2; }).slice(0, 3);
    if (!h.ok) out += '<div class="why">Chưa vào được website của bệnh viện này' + (h.err && h.err[0] ? " (" + esc(h.err[0]) + ")" : "") + '. Bấm Theo dõi rồi nhập đúng địa chỉ website ở mục Theo dõi.</div>';
    if (top.length) out += '<div class="sec"><h3>Tín hiệu cơ hội cho MMH</h3>' + top.map(card).join("") + '</div>';
    var pc = {}; h.posts.forEach(function (p) { p.proc.forEach(function (k) { pc[k] = (pc[k] || 0) + 1; }); });
    var pk = Object.keys(pc).sort(function (a, b) { return pc[b] - pc[a]; });
    if (pk.length) out += '<div class="sec"><h3>Thủ thuật được nhắc tới</h3><div class="dlist">' + pk.map(function (k) { return '<a href="#/trend" data-proc="' + k + '">' + esc((PROC[k] || [, k])[1]) + ' · ' + pc[k] + '</a>'; }).join("") + '</div></div>';
    var ab = h.about || h.desc; if (ab) out += '<div class="sec"><h3>Giới thiệu</h3><div class="about clip" id="ab">' + esc(ab) + '</div><button class="more" id="abm">Xem thêm</button></div>';
    if (h.orgChart) out += '<div class="sec org"><h3>Sơ đồ tổ chức</h3><a href="' + esc(h.orgChart) + '" target="_blank" rel="noopener"><img src="' + esc(h.orgChart) + '" alt="Sơ đồ tổ chức" referrerpolicy="no-referrer" loading="lazy" onerror="this.closest(\'.sec\').remove()"></a></div>';
    if ((h.depts || []).length) out += '<div class="sec"><h3>Khoa · phòng · trung tâm (' + h.depts.length + ')</h3><div class="dlist">' + h.depts.map(function (d) { return '<a href="' + esc(d[1]) + '" target="_blank" rel="noopener">' + esc(d[0]) + '</a>'; }).join("") + '</div></div>';
    if (h.posts.length) out += '<div class="sec"><h3>Tin mới nhất</h3>' + h.posts.slice(0, 5).map(card).join("") + '</div>';
    if (!out) out = '<div class="empty">Chưa có dữ liệu. Bấm "Cào ngay" để lấy thông tin.</div>';
  } else if (t === "tin") out = h.posts.length ? h.posts.slice(0, 60).map(card).join("") : '<div class="empty">Chưa có bài.</div>';
  else if (t === "ns") out = staffHtml(h);
  else if (t === "ms") { var ms = h.posts.filter(function (p) { return p.s === "mua_sam"; }); out = '<div class="sec"><h3>Mời báo giá · mua sắm trên website</h3>' + (ms.length ? ms.map(card).join("") : '<div class="empty">Chưa thấy tin mua sắm trên website.</div>') + '</div><a class="btn" target="_blank" rel="noopener" href="https://manimedicalhanoi.github.io/Tender-Result/map/?q=' + encodeURIComponent(h.n) + '">Xem gói thầu muasamcong trên Tender Map</a>'; }
  else if (t === "nc") { var nc = h.posts.filter(function (p) { return p.s === "nghien_cuu" || p.s === "dao_tao"; }); out = nc.length ? nc.map(card).join("") : '<div class="empty">Chưa có bài nghiên cứu / đào tạo.</div>'; }
  b.innerHTML = out; wireCards(b);
  if ($("abm")) $("abm").onclick = function () { $("ab").classList.toggle("clip"); this.textContent = $("ab").classList.contains("clip") ? "Xem thêm" : "Thu gọn"; };
  [].forEach.call(b.querySelectorAll("[data-proc]"), function (a) { a.onclick = function (e) { e.preventDefault(); S.tspec = PROC[a.dataset.proc][0]; S.tproc = a.dataset.proc; go("trend"); }; });
}
var ROLE_ORDER = /giám đốc|viện trưởng|chủ tịch/i, ROLE_HEAD = /trưởng|phụ trách/i;
function staffHtml(h) {
  if (!h.staff.length && !h.people.length) return '<div class="empty">Chưa có danh sách cán bộ. Danh sách được cào dần qua mỗi lượt (trang giới thiệu, ban giám đốc, đội ngũ, từng khoa).</div>';
  var out = "";
  if (h.people.length) out += '<div class="sec"><h3>Thay đổi nhân sự gần đây</h3><div class="tl">' + h.people.slice(0, 12).map(function (x) { return '<div><b>' + esc(x.ten) + '</b> · ' + esc(x.cv) + '<small>' + esc(x.ev) + ' · ' + fmtD(x.d) + '</small></div>'; }).join("") + '</div></div>';
  var lead = h.staff.filter(function (s) { return ROLE_ORDER.test(s.role); }).sort(function (a, b) { return (/phó/i.test(a.role) ? 1 : 0) - (/phó/i.test(b.role) ? 1 : 0); });
  if (lead.length) out += '<div class="sec"><h3>Ban lãnh đạo</h3><div class="ppl">' + lead.map(function (s) { return pp(s); }).join("") + '</div></div>';
  var by = {}; h.staff.filter(function (s) { return lead.indexOf(s) < 0; }).forEach(function (s) { var k = s.dept || "Khác (nhắc tới trong bài viết)"; (by[k] = by[k] || []).push(s); });
  Object.keys(by).sort(function (a, b) { return (a.indexOf("Khác") === 0) - (b.indexOf("Khác") === 0) || by[b].length - by[a].length; }).forEach(function (k) {
    var L = by[k].sort(function (a, b) { return (ROLE_HEAD.test(b.role) ? 1 : 0) - (ROLE_HEAD.test(a.role) ? 1 : 0); });
    out += '<div class="dept"><h4>' + esc(k) + ' · ' + L.length + '</h4><div class="ppl">' + L.slice(0, 40).map(function (s) { return pp(s); }).join("") + '</div></div>'; });
  return out;
}
function initials(n) { var w = String(n).split(/\s+/); return ((w[w.length - 2] || "")[0] || "") + ((w[w.length - 1] || "")[0] || ""); }
function pp(s, extra) { return '<div class="pp">' + (s.img ? '<img src="' + esc(s.img) + '" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.outerHTML=\'<div class=av>' + esc(initials(s.ten)) + '</div>\'">' : '<div class="av">' + esc(initials(s.ten)) + '</div>') +
  '<b>' + esc(s.ten) + '</b><small>' + esc(s.hv) + '</small>' + (s.role ? '<small class="rl">' + esc(s.role) + '</small>' : '') + (extra || '') + '</div>'; }

/* ── thẻ tin + cửa sổ đọc ── */
function stTag(s) { return s ? '<span class="st" style="background:' + (STC[s] || "#7A869A") + '">' + esc(STN[s] || s) + '</span>' : ''; }
function thumb(p, cls) { var h = S.H[p.h] || {}; if (p.img) return '<img class="' + (cls || "th") + '" src="' + esc(p.img) + '" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.outerHTML=window.__ph(' + p.i + ')">'; return window.__ph(p.i, cls); }
window.__ph = function (i, cls) { var p = S.posts[S.posts.findIndex(function (x) { return x.i === i; })] || {}; var h = S.H[p.h] || {}; return '<div class="' + (cls || "th") + ' ph" style="background:' + (STC[p.s] || SPC[hSp(h)] || "#3F5B74") + '">' + esc(short(h.n || "").slice(0, 26)) + '</div>'; };
function card(p) {
  var h = S.H[p.h] || {};
  return '<div class="card" data-p="' + p.i + '">' + thumb(p) + '<div style="min-width:0"><b>' + esc(p.t) + '</b>' + (p.sum ? '<p>' + esc(p.sum) + '</p>' : (p.lead ? '<p>' + esc(p.lead) + '</p>' : '')) +
    '<div class="ln">' + stTag(p.s) + (p.sig >= 2 ? '<span class="sig">Cơ hội</span>' : '') + p.proc.slice(0, 2).map(function (k) { return '<span class="pc">' + esc((PROC[k] || [, k])[1]) + '</span>'; }).join("") + '<span>' + esc(short(h.n || "")) + ' · ' + fmtD(p.d) + '</span></div></div></div>';
}
function wireCards(root) { [].forEach.call(root.querySelectorAll("[data-p]"), function (c) { c.onclick = function () { readPost(+c.dataset.p); }; }); }
function readPost(i) {
  var p = S.posts.find(function (x) { return x.i === i; }); if (!p) return; var h = S.H[p.h] || {};
  var ov = document.createElement("div"); ov.className = "ov";
  ov.innerHTML = '<article class="modal" role="dialog" aria-modal="true"><div class="im" style="' + (p.img ? "background-image:url('" + esc(p.img).replace(/'/g, "%27") + "')" : "background:" + (STC[p.s] || "#3F5B74")) + '"><button class="x" aria-label="Đóng">' + I.x + '</button></div><div class="bd">' +
    '<div class="ln" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' + stTag(p.s) + (p.sig >= 2 ? '<span class="sig">Cơ hội cho MMH</span>' : '') + p.proc.map(function (k) { return '<span class="pc">' + esc((PROC[k] || [, k])[1]) + '</span>'; }).join("") + '</div>' +
    '<h2>' + esc(p.t) + '</h2><div class="src" style="display:flex;align-items:center;gap:8px;color:var(--t3);font-size:13px;cursor:pointer" id="mh">' + logo(h, "logo") + '<span><b style="color:var(--t1)">' + esc(h.n || "") + '</b><br>' + fmtD(p.d) + '</span></div>' +
    (p.sum ? '<div class="sum">' + esc(p.sum) + '</div>' : '') + (p.why ? '<div class="why">' + esc(p.why) + '</div>' : '') +
    (p.mmh.length ? '<div class="mmh" style="margin:10px 0">' + p.mmh.map(function (k) { return '<span>' + esc(MMHN[k] || k) + '</span>'; }).join("") + '</div>' : '') +
    (p.lead ? '<p class="lead2">' + esc(p.lead) + '…</p>' : '') + '<p><a class="btn pri" href="' + esc(p.u) + '" target="_blank" rel="noopener">Đọc bài gốc trên website bệnh viện</a></p></div></article>';
  document.body.appendChild(ov);
  var close = function () { ov.remove(); document.removeEventListener("keydown", kd); }; var kd = function (e) { if (e.key === "Escape") close(); };
  ov.onclick = function (e) { if (e.target === ov) close(); }; ov.querySelector(".x").onclick = close; document.addEventListener("keydown", kd);
  ov.querySelector("#mh").onclick = function () { close(); openH(p.h); };
}

/* ═════════ TIN MỚI (kiểu đọc báo) ═════════ */
function fbar(extra) {
  return '<div class="fbar"><div class="seg" id="fsp">' + [["all", "Tất cả"], ["mat", "Nhãn khoa"], ["rhm", "Nha khoa"], ["nk", "Ngoại khoa"]].map(function (c) { return '<button data-sp="' + c[0] + '" aria-pressed="' + (S.spec === c[0]) + '">' + c[1] + '</button>'; }).join("") + '</div>' +
    '<span class="sep"></span><div class="seg" id="frg">' + [[7, "7 ngày"], [30, "30 ngày"], [90, "90 ngày"], [365, "1 năm"]].map(function (c) { return '<button data-r="' + c[0] + '" aria-pressed="' + (S.range === c[0]) + '">' + c[1] + '</button>'; }).join("") + '</div>' + (extra || "") + '</div>';
}
function wireFbar(fn) {
  [].forEach.call(document.querySelectorAll("#fsp button"), function (b) { b.onclick = function () { S.spec = b.dataset.sp; saveUi(); fn(); }; });
  [].forEach.call(document.querySelectorAll("#frg button"), function (b) { b.onclick = function () { S.range = +b.dataset.r; saveUi(); fn(); }; });
}
function vNews() {
  var el = $("v-news"), L = S.posts.filter(postOk).filter(function (p) { return !S.q || fold(p.t + " " + p.sum + " " + (S.H[p.h] || {}).n).indexOf(fold(S.q)) >= 0; });
  var extra = '<span class="sep"></span><select id="fst" class="btn" style="padding:0 10px"><option value="all">Mọi luồng tin</option>' + Object.keys(STN).map(function (k) { return '<option value="' + k + '"' + (S.stream === k ? " selected" : "") + '>' + STN[k] + '</option>'; }).join("") + '</select>' +
    '<button class="btn' + (S.opp ? " on" : "") + '" id="fopp">Chỉ tín hiệu cơ hội</button>' + (S.q ? '<button class="btn" id="fq">Tìm: “' + esc(S.q) + '” ✕</button>' : '');
  var lead = L.filter(function (p) { return p.img; }).sort(function (a, b) { return (b.sig - a.sig) || (b.d || "").localeCompare(a.d || ""); });
  var A = lead[0], R = lead.slice(1, 5);
  var h = '<div class="wrap"><div class="pagehd"><div><h1>Tin mới từ bệnh viện</h1><p>' + L.length + ' tin · cập nhật ' + esc(fmtAt(S.at)) + '</p></div></div>' + fbar(extra);
  if (!L.length) h += '<div class="empty">Không có tin khớp bộ lọc.</div>';
  else {
    if (A) h += '<div class="lead"><div class="lcard" data-p="' + A.i + '">' + lcIm(A) + '<div class="bd">' + stTag(A.s) + (A.sig >= 2 ? ' <span class="sig">Cơ hội</span>' : '') + '<h2>' + esc(A.t) + '</h2><p>' + esc(A.sum || A.lead) + '</p>' + (A.why ? '<div class="why">' + esc(A.why) + '</div>' : '') + src(A) + '</div></div>' +
      '<div class="lstack">' + R.map(function (p) { return '<div class="lcard" data-p="' + p.i + '">' + lcIm(p) + '<div class="bd">' + stTag(p.s) + '<h3>' + esc(p.t) + '</h3>' + src(p) + '</div></div>'; }).join("") + '</div></div>';
    var shown = {}; [A].concat(R).forEach(function (p) { if (p) shown[p.i] = 1; });
    var cols = Object.keys(STN).map(function (k) { return [k, L.filter(function (p) { return p.s === k && !shown[p.i]; })]; }).filter(function (x) { return x[1].length; });
    h += '<div class="cols">' + cols.map(function (c) { return '<div class="col"><h2 style="color:' + STC[c[0]] + '"><i style="background:' + STC[c[0]] + '"></i>' + STN[c[0]] + ' · ' + c[1].length + '</h2>' + c[1].slice(0, 8).map(card).join("") + '</div>'; }).join("") + '</div>';
  }
  el.innerHTML = h + '</div>';
  wireFbar(vNews); wireCards(el);
  $("fst").onchange = function () { S.stream = this.value; vNews(); }; $("fopp").onclick = function () { S.opp = !S.opp; vNews(); };
  if ($("fq")) $("fq").onclick = function () { S.q = ""; $("q").value = ""; vNews(); };
  if (window.MM) MM.reveal(el, { sel: ".lcard,.col" });
}
function lcIm(p) { return '<div class="im" ' + (p.img ? 'style="background-image:url(\'' + esc(p.img).replace(/'/g, "%27") + '\')"' : '') + '>' + (p.img ? '' : '<div class="ph" style="background:' + (STC[p.s] || "#3F5B74") + '">' + esc(short((S.H[p.h] || {}).n || "")) + '</div>') + '</div>'; }
function src(p) { var h = S.H[p.h] || {}; return '<div class="src">' + ((h.logo || h.icon) ? '<img src="' + esc(h.logo || h.icon) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove()">' : '') + '<span>' + esc(h.n || "") + ' · ' + fmtD(p.d) + '</span></div>'; }
function fmtAt(a) { if (!a) return "—"; var d = new Date(a); return d.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" }); }

/* ═════════ XU HƯỚNG THỦ THUẬT ═════════ */
function vTrend() {
  var el = $("v-trend"), months = []; for (var i = 11; i >= 0; i--) { var d = new Date(Date.parse(TODAY)); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i); months.push(d.toISOString().slice(0, 7)); }
  var specs = [["mat", "Nhãn khoa"], ["rhm", "Nha khoa"], ["nk", "Ngoại khoa"]];
  var h = '<div class="wrap"><div class="pagehd"><div><h1>Xu hướng thủ thuật</h1><p>Số bài các bệnh viện nhắc tới từng nhóm thủ thuật · 12 tháng gần nhất · sản phẩm MMH liên quan</p></div></div>';
  if (S.tproc) { var P = S.posts.filter(function (p) { return p.proc.indexOf(S.tproc) >= 0; });
    h += '<div class="fbar"><button class="btn" id="tback">← Mọi thủ thuật</button><b style="font-size:16px;color:var(--navy)">' + esc(PROC[S.tproc][1]) + '</b><span style="color:var(--t3)">' + P.length + ' bài</span></div><div class="col">' + (P.length ? P.map(card).join("") : '<div class="empty">Chưa có bài.</div>') + '</div></div>';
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
function vPpl() {
  var el = $("v-ppl"), q = fold(S.pq || "");
  var chg = S.people.filter(function (x) { return S.spec === "all" || (S.H[x.h] || {}).sp === S.spec; });
  var ns = S.posts.filter(function (p) { return p.s === "nhan_su" && postOk(Object.assign({}, p, { s: "nhan_su" })); });
  var dir = S.staff.filter(function (s) { var h = S.H[s.h] || {}; return (S.spec === "all" || h.sp === S.spec) && (!q || fold(s.ten + " " + s.dept + " " + s.role + " " + h.n).indexOf(q) >= 0); })
    .sort(function (a, b) { return (ROLE_ORDER.test(b.role) ? 2 : ROLE_HEAD.test(b.role) ? 1 : 0) - (ROLE_ORDER.test(a.role) ? 2 : ROLE_HEAD.test(a.role) ? 1 : 0) || (b.img ? 1 : 0) - (a.img ? 1 : 0); });
  var h = '<div class="wrap"><div class="pagehd"><div><h1>Nhân sự bệnh viện</h1><p>Thay đổi nhân sự · ban lãnh đạo · đội ngũ chuyên môn theo khoa (cào dần từ website)</p></div></div>' + fbar() +
    '<div class="lead" style="grid-template-columns:1fr 1.4fr"><div class="col"><h2 style="color:#A8433F"><i style="background:#A8433F"></i>Thay đổi nhân sự gần đây</h2>' +
    (chg.length ? '<div class="tl">' + chg.slice(0, 30).map(function (x) { var hh = S.H[x.h] || {}; return '<div><b>' + esc(x.ten) + '</b> · ' + esc(x.cv) + '<small>' + esc(x.ev) + '</small><small>' + esc(short(hh.n || "")) + ' · ' + fmtD(x.d) + '</small></div>'; }).join("") + '</div>' : '') +
    (ns.length ? ns.slice(0, 12).map(card).join("") : (!chg.length ? '<div class="empty">Chưa có tin nhân sự.</div>' : '')) + '</div>' +
    '<div class="col"><h2 style="color:var(--navy)"><i style="background:var(--navy)"></i>Danh bạ cán bộ · ' + dir.length + '</h2><input id="pq" class="btn" style="width:100%;margin:6px 0 12px;font-weight:400" placeholder="Tìm theo tên, khoa, chức vụ, bệnh viện…" value="' + esc(S.pq || "") + '">' +
    '<div class="ppl">' + dir.slice(0, 120).map(function (s) { return pp(s, '<small style="color:var(--t2)">' + esc(short((S.H[s.h] || {}).n || "")) + (s.dept ? ' · ' + esc(s.dept) : '') + '</small>'); }).join("") + '</div></div></div></div>';
  el.innerHTML = h; wireFbar(vPpl); wireCards(el);
  var inp = $("pq"); inp.oninput = function () { S.pq = inp.value; clearTimeout(vPpl._t); vPpl._t = setTimeout(function () { vPpl(); var x = $("pq"); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }, 250); };
}

/* ═════════ THEO DÕI ═════════ */
function vFol() {
  var el = $("v-fol"), a = auth(), me = a.user.pic || a.user.local || "";
  var mine = Object.keys(S.follow).filter(function (id) { return (S.follow[id].by || []).indexOf(me) >= 0; });
  var h = '<div class="wrap"><div class="pagehd"><div><h1>Bệnh viện tôi theo dõi</h1><p>Bệnh viện được theo dõi được cào mỗi đêm; bấm "Cào ngay" để lấy dữ liệu trong 10–30 phút.</p></div><button class="btn pri" id="fcr"' + (mine.length ? "" : " disabled") + '>' + I.ref + 'Cào ngay các bệnh viện của tôi</button></div>' +
    '<div class="col" style="margin-bottom:18px">' + (mine.length ? mine.map(function (id) { var hh = S.H[id] || (S.addMap || {})[id] || { id: id, n: id, sp: "da" }; return hRow(Object.assign({ n30: 0, ok: 1 }, hh)); }).join("") : '<div class="empty">Chưa theo dõi bệnh viện nào. Tìm và thêm ở dưới.</div>') + '</div>' +
    '<div class="col"><h2 style="color:var(--navy)"><i style="background:var(--navy)"></i>Thêm bệnh viện / phòng khám</h2><p style="color:var(--t2);margin:4px 0 10px">Tìm trong danh mục 1.269 cơ sở y tế (Tender Map). Không có ⇒ nhập tên + website.</p>' +
    '<input id="fq2" class="btn" style="width:100%;font-weight:400" placeholder="Gõ tên bệnh viện, tỉnh…"><div id="fres" style="margin-top:8px"></div>' +
    '<div style="display:grid;grid-template-columns:2fr 1fr 2fr auto;gap:8px;margin-top:14px"><input id="an" class="btn" style="font-weight:400" placeholder="Tên cơ sở (không có trong danh mục)"><input id="ap" class="btn" style="font-weight:400" placeholder="Tỉnh / TP"><input id="aw" class="btn" style="font-weight:400" placeholder="Website, vd. nhakhoaabc.vn"><button class="btn pri" id="aadd">Thêm</button></div></div></div>';
  el.innerHTML = h;
  [].forEach.call(el.querySelectorAll(".hrow"), function (r) { r.onclick = function () { openH(r.dataset.id); }; });
  $("fcr").onclick = function () { crawlNow(mine); };
  $("fq2").oninput = function () { var q = fold(this.value); if (q.length < 2) { $("fres").innerHTML = ""; return; }
    var R = csytRows().filter(function (r) { return fold(r[1] + " " + r[5]).indexOf(q) >= 0; }).slice(0, 12);
    $("fres").innerHTML = R.map(function (r) { var f = S.follow[r[0]] && (S.follow[r[0]].by || []).indexOf(me) >= 0; return '<div class="hrow" data-cs="' + esc(r[0]) + '"><div class="mono" style="background:' + (SPC[r[3] === "mat" ? "mat" : r[3] === "rhm" ? "rhm" : "da"]) + ';width:34px;height:34px;font-size:12px">' + esc((r[1].replace(/^Bệnh viện\s+/i, "")[0] || "").toUpperCase()) + '</div><div><b>' + esc(r[1]) + '</b><small>' + esc(r[5]) + (r[10] === "tn" ? " · tư nhân" : "") + '</small></div><div class="n"><button class="btn' + (f ? " on" : "") + '">' + (f ? "Đang theo dõi" : "Theo dõi") + '</button></div></div>'; }).join("");
    [].forEach.call($("fres").querySelectorAll("[data-cs]"), function (r) { r.querySelector("button").onclick = function (e) { e.stopPropagation(); var w = prompt("Website của bệnh viện (để trống nếu không biết):", ""); follow(r.dataset.cs, true, w || ""); }; }); };
  $("aadd").onclick = function () { var n = $("an").value.trim(); if (!n) { toast("Nhập tên cơ sở."); return; } hubPost("hsFollow", { tk: tk(), op: "add", n: n, p: $("ap").value.trim(), web: $("aw").value.trim() }).then(function (d) { if (d && d.ok) { S.follow = d.follow; toast("Đã thêm. Bấm Cào ngay để lấy dữ liệu."); vFol(); } else toast((d && d.error) || "Chưa thêm được."); }); };
}
function follow(id, on, web) {
  hubPost("hsFollow", { tk: tk(), id: id, op: on ? "on" : "off", web: web || "" }).then(function (d) {
    if (d && d.ok) { S.follow = d.follow; var c = ls(LS_DATA); if (c) { c.follow = d.follow; ls(LS_DATA, c); } toast(on ? "Đã theo dõi. Bệnh viện sẽ được cào trong lượt kế tiếp." : "Đã bỏ theo dõi."); render(); }
    else toast((d && d.error) || "Chưa lưu được.");
  }, function () { toast("Không kết nối được máy chủ."); });
}
function crawlNow(ids) {
  if (!ids.length) return; hubPost("hsCrawl", { tk: tk(), ids: ids.join(",") }).then(function (d) { toast(d && d.ok ? d.note : ((d && d.error) || "Chưa gọi được lượt cào.")); }, function () { toast("Không kết nối được máy chủ."); });
}

/* ═════════ TÌM KIẾM ═════════ */
function wireSearch() {
  var q = $("q"), box = $("sres"), sel = -1;
  q.addEventListener("input", function () { var v = fold(q.value.trim()); if (v.length < 2) { box.classList.add("hide"); return; } box.innerHTML = searchHtml(v); box.classList.remove("hide"); sel = -1;
    [].forEach.call(box.querySelectorAll(".it"), function (it) { it.onmousedown = function (e) { e.preventDefault(); pick(it); }; }); });
  q.addEventListener("keydown", function (e) { var its = box.querySelectorAll(".it"); if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, Math.min(its.length - 1, sel + (e.key === "ArrowDown" ? 1 : -1))); [].forEach.call(its, function (x, i) { x.classList.toggle("on", i === sel); }); }
    if (e.key === "Enter") { e.preventDefault(); if (sel >= 0 && its[sel]) pick(its[sel]); else { S.q = q.value.trim(); box.classList.add("hide"); go("news"); } } if (e.key === "Escape") box.classList.add("hide"); });
  q.addEventListener("blur", function () { setTimeout(function () { box.classList.add("hide"); }, 150); });
  function pick(it) { box.classList.add("hide"); var t = it.dataset; if (t.h) openH(t.h); else if (t.p) readPost(+t.p); else if (t.proc) { S.tproc = t.proc; go("trend"); } else if (t.s) { S.pq = t.s; go("ppl"); } else if (t.cs) { go("fol"); setTimeout(function () { $("fq2").value = t.cs; $("fq2").dispatchEvent(new Event("input")); }, 50); } q.blur(); }
}
function searchHtml(v) {
  var H = Object.keys(S.H).map(function (k) { return S.H[k]; }).filter(function (h) { return fold(h.n + " " + h.p).indexOf(v) >= 0; }).slice(0, 6);
  var CS = csytRows().filter(function (r) { return !S.H[r[0]] && fold(r[1] + " " + r[5]).indexOf(v) >= 0; }).slice(0, 4);
  var P = S.posts.filter(function (p) { return fold(p.t + " " + p.sum).indexOf(v) >= 0; }).slice(0, 6);
  var ST = S.staff.filter(function (s) { return fold(s.ten).indexOf(v) >= 0; }).slice(0, 5);
  var PR = Object.keys(PROC).filter(function (k) { return fold(PROC[k][1]).indexOf(v) >= 0; });
  var o = "";
  if (H.length) o += '<h6>Bệnh viện</h6>' + H.map(function (h) { return '<div class="it" data-h="' + esc(h.id) + '">' + logo(h, "logo") + '<div><b>' + esc(h.n) + '</b><small>' + esc(SPN[h.sp] || "") + ' · ' + esc(h.p || "") + ' · ' + h.n30 + ' tin 30 ngày</small></div></div>'; }).join("");
  if (PR.length) o += '<h6>Thủ thuật</h6>' + PR.map(function (k) { return '<div class="it" data-proc="' + k + '"><div class="ph" style="background:' + SPC[PROC[k][0]] + '"></div><div><b>' + esc(PROC[k][1]) + '</b><small>' + SPN[PROC[k][0]] + '</small></div></div>'; }).join("");
  if (P.length) o += '<h6>Bài viết</h6>' + P.map(function (p) { return '<div class="it" data-p="' + p.i + '">' + (p.img ? '<img src="' + esc(p.img) + '" referrerpolicy="no-referrer" alt="">' : '<div class="ph"></div>') + '<div><b>' + esc(p.t.slice(0, 90)) + '</b><small>' + esc(short((S.H[p.h] || {}).n || "")) + ' · ' + fmtD(p.d) + '</small></div></div>'; }).join("");
  if (ST.length) o += '<h6>Cán bộ</h6>' + ST.map(function (s) { return '<div class="it" data-s="' + esc(s.ten) + '">' + (s.img ? '<img src="' + esc(s.img) + '" referrerpolicy="no-referrer" alt="">' : '<div class="ph"></div>') + '<div><b>' + esc(s.hv + " " + s.ten) + '</b><small>' + esc(s.role || s.dept || "") + ' · ' + esc(short((S.H[s.h] || {}).n || "")) + '</small></div></div>'; }).join("");
  if (CS.length) o += '<h6>Cơ sở chưa theo dõi</h6>' + CS.map(function (r) { return '<div class="it" data-cs="' + esc(r[1]) + '"><div class="ph"></div><div><b>' + esc(r[1]) + '</b><small>' + esc(r[5]) + ' · bấm để theo dõi</small></div></div>'; }).join("");
  return o || '<div style="padding:12px 16px;color:var(--t3)">Không thấy kết quả. Nhấn Enter để tìm trong toàn bộ tin.</div>';
}

/* ═════════ tài khoản, cài app, thông báo ═════════ */
function meMenu() {
  var a = auth(); var ov = document.createElement("div"); ov.className = "ov";
  ov.innerHTML = '<div class="modal" style="max-width:380px"><div class="bd"><h2 style="margin-top:0">' + esc(a.user.pic || a.user.name || "") + '</h2><p style="color:var(--t2)">Dữ liệu cập nhật: ' + esc(fmtAt(S.at)) + '<br>Phiên bản app ' + VER + '</p>' +
    '<p><button class="btn" id="mrl">' + I.ref + 'Tải lại dữ liệu</button></p><p><button class="btn" id="mout">Đăng xuất</button></p></div></div>';
  document.body.appendChild(ov); ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
  ov.querySelector("#mrl").onclick = function () { ov.remove(); load(true); };
  ov.querySelector("#mout").onclick = function () { if (this.dataset.c) { ls(LS_TK, null); location.reload(); } else { this.dataset.c = 1; this.textContent = "Bấm lần nữa để đăng xuất"; } };
}
var deferred = null;
function wireInstall() {
  var b = $("inst"), standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone; if (standalone) return;
  b.classList.remove("hide"); b.onclick = installApp;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferred = e; });
}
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
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(function () {});
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
