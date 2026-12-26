/* MÀN HÌNH HÔM NAY — bản mẫu bấm thử.
   Tính chỗ đặt từng việc theo cỡ màn hình, giao cho canh.js dựng 3D, còn chữ và nút là HTML thường. Không ghi dữ liệu ra ngoài.
   Chữ, nút và ảnh tĩnh hiện trước; cảnh 3D tải xong thì thay vào. Máy không vẽ được 3D vẫn dùng đủ thao tác. */
import { NAY, TUAN, NGUOI, PHONG, LOAI, VAI, taoSo, docCau, dm, thu, th, cong, cach } from "./du-lieu.js";

const $ = i => document.getElementById(i), E = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const Q = new URLSearchParams(location.search), giam = matchMedia("(prefers-reduced-motion:reduce)"), app = $("app"), so = taoSo();
const st = { vai: "nv", pv: "toi", ky: "ngay", mo: "", phong: "" };
const nhap = {};   /* kết quả đang gõ dở của từng việc: không mất khi đóng phiếu hoặc khi màn hình đổi cỡ */
let canh = null, W = 1, H = 1, veW = 0, veH = 0, nho = false, DS = [], TRAM = [], cuoi = "", dichXong = null;
const ten = i => NGUOI[i].ten, ai = () => VAI[st.vai].ai, thuong = s => s.charAt(0).toLowerCase() + s.slice(1), anhLoai = (l, h) => `img/dv-${h && h !== "" ? l + "-" + h : l}.webp`, anhKT = k => anhLoai(k.loai, k.hinh);
const hanChu = (x, day) => { const n = cach(x.han, NAY), g = x.gio ? " " + x.gio : ""; return n < 0 ? `hạn ${dm(x.han)}` : n === 0 ? `Hôm nay${g}` : n === 1 ? `Ngày mai${g}` : `${day ? thu(x.han) + " " : ""}${dm(x.han)}${g}`; };

/* ───────── nội dung của từng cách xem ───────── */
function xem() {
  const v = VAI[st.vai], me = ai();
  if (st.phong) { const p = PHONG[st.phong], L = so.nhom([st.phong]); return { kieu: "luoi", L, so: L.length, don: "Key task đang mở", ngay: "Phòng " + p.ten, phu: demPhu(L), tong: L.length }; }
  if (st.pv === "nhom") { const L = so.nhom(v.nhom.p); return { kieu: "luoi", L, so: L.length, don: "Key task đang mở", ngay: v.nhom.ten, phu: demPhu(L), tong: L.length }; }
  if (st.pv === "cty") { const L = Object.keys(PHONG).map(p => so.phong(p)), t = L.reduce((a, p) => a + p.mo.length, 0), r = L.reduce((a, p) => a + p.tre, 0); return { kieu: "phong", L, so: t, don: "Key task đang mở", ngay: "Năm phòng ban", phu: r ? `<span class="do">${r} việc trễ hạn</span>` : "Không có việc trễ hạn" }; }
  if (st.pv === "giao") { const L = so.giao(me), x = L.filter(m => m.cot === "xong").length, r = L.filter(m => m.tre).length; return { kieu: "giao", L, so: L.length, don: "việc đã giao", ngay: thu(NAY) + ", " + dm(NAY), phu: `${x} hoàn thành` + (r ? `, <span class="do">${r} trễ hạn</span>` : "") }; }
  if (st.ky === "tuan") { const L = so.tuan(me), w = so.demTuan([me]); return { kieu: "tuan", L, so: w.tong - w.xong, don: "việc còn lại trong tuần", ngay: `${dm(TUAN[0])} đến ${dm(TUAN[5])}`, phu: `${w.xong} việc đã hoàn thành` }; }
  const L = so.ngay(me), con = L.filter(m => !m.xong), nh = con.filter(m => m.nhac), moi = con.filter(m => m.giao && m.b.nhan === 0), w = so.tuan(me).filter(m => !m.xong && m.b.han > NAY).length;
  const P = []; if (nh.length) P.push(`<span class="va">${E(thuongTen(nh[0].b.nhac.by))} nhắc ${nh.length} việc</span>`); if (moi.length) P.push(`${moi.length} việc mới được giao`); if (L.length > con.length) P.push(`${L.length - con.length} việc đã hoàn thành`);
  const sl = con.reduce((a, m) => a + 1 + (m.khac || []).length, 0); return { kieu: "duong", L: L.slice(0, 5), so: sl, don: con.length ? "việc cần hoàn thành hôm nay" : "Đã hoàn thành các việc hôm nay", ngay: thu(NAY) + ", " + dm(NAY), phu: P.join("<br>"), nua: w ? [`${w} việc sắp tới trong tuần`, () => { st.ky = "tuan"; ve(); }] : null };
}
const thuongTen = i => i === "gd" ? "Giám đốc" : ten(i);
const demPhu = L => { const r = L.filter(m => m.tre).length, w = L.filter(m => m.b.tt === "w").length; return [r ? `<span class="do">${r} trễ hạn</span>` : "", w ? `${w} chờ duyệt` : ""].filter(Boolean).join(", ") || "Không có việc trễ hạn"; };

/* nhãn chữ của một việc */
function nhan(m, kieu) {
  if (kieu === "phong") { const p = PHONG[m.p]; return { t: p.ten, the: m.tre ? ["tre", `${m.tre} trễ hạn`] : null, v: `${m.mo.length} Key task đang mở`, h: "" }; }
  const x = m.b, tr = m.tre ? ["tre", `Trễ hạn ${m.tre} ngày`] : null;
  if (kieu === "giao") return { t: `${ten(x.ai)}: ${thuong(x.t)}`, the: tr, v: m.k.ten === x.t ? "" : m.k.ten, h: m.xong ? "" : m.tre ? "" : hanChu(x) };
  if (kieu === "luoi") return { t: m.k.ten, the: tr || (x.tt === "w" ? ["duyet", "Chờ duyệt"] : null), v: `${thuongTen(x.ai)}: ${thuong(x.t)}`, h: `${m.so}/${m.tong} việc con` };
  const the = m.xong ? ["xong", "Hoàn thành"] : m.nhac ? ["nhac", `${thuongTen(m.nhac.by)} nhắc`] : tr || (m.giao && x.nhan === 0 ? ["moi", `${thuongTen(m.giao)} giao việc mới`] : x.tt === "w" ? ["duyet", "Chờ bạn duyệt"] : null);
  return { t: m.k.ten, the, v: x.t, h: m.xong ? "" : m.cho ? `Chờ ${thuongTen(m.cho.ai)} hoàn thành bước trước` : hanChu(x) + (m.khac && m.khac.length ? ` · thêm ${m.khac.length} việc` : ""), cho: !!m.cho };
}

/* ───────── chữ vừa chỗ: đo trước khi đặt, thiếu chỗ thì bớt dòng ít cần nhất ───────── */
const but = document.createElement("canvas").getContext("2d"), soDong = (s, co, dam, rong) => { but.font = `${dam} ${co}px Inter, sans-serif`; return Math.max(1, Math.ceil(but.measureText(s).width / (rong * .97))); };
const coChu = gon => gon ? (nho ? [15, 13.5] : [15.5, 14]) : [W < 380 ? 16 : nho ? 17 : 18, nho ? 14.5 : 15.5];
const caoDong = (q, k, rong, gon) => { const [a, b] = coChu(gon); return k === "the" ? (q.the ? 25 : 0) : !q[k] ? 0 : soDong(q[k], k === "t" ? a : b, k === "t" ? 700 : k === "h" ? 600 : 400, rong) * (k === "t" ? a * 1.25 : b * 1.38) + 1; };
const caoNhan = (q, rong, gon) => ["the", "t", "v", "h"].reduce((s, k) => s + caoDong(q, k, rong, gon), 0);
function chonDong(q, rong, cao, kieu, gon) { const r = { mot: false }, t = caoDong(q, "t", rong, gon), the = caoDong(q, "the", rong, gon); r.mot = t + the > cao; let con = cao - the - (r.mot ? coChu(gon)[0] * 1.25 : t); for (const k of kieu === "giao" || kieu === "duong" ? ["h", "v"] : ["v", "h"]) { const c = caoDong(q, k, rong, gon); if (c && c <= con) { r[k] = true; con -= c; } } return r; }

/* ───────── chỗ đặt: tính theo điểm ảnh ───────── */
function vung() { const a = app.getBoundingClientRect(); if (!nho) return innerHeight <= 660 ? { x0: 316, x1: W - 24, y0: 76, y1: H - 86 } : { x0: 336, x1: W - 30, y0: 92, y1: H - 108 }; const d = $("dau").getBoundingClientRect().bottom - a.top, c = $("tuan").hidden ? $("them").getBoundingClientRect().top - a.top : $("tuan").getBoundingClientRect().top - a.top; const le = W >= 600 ? 14 : 0; return { x0: le, x1: W - le, y0: d + 4, y1: c - 6 }; }
const TREN = 1.5, DUOI = .76, NGANG = 1.22;
/* kiểu sóng: từ trái sang phải, việc gấp nhất ở gần nhất */
function xepSong(n, v, chu = 102) { const w = (v.x1 - v.x0) / n, h = v.y1 - v.y0, r = Math.min(n === 1 ? 190 : w * (nho ? .4 : .44), (h - chu) / (n > 1 ? 3.15 : 2.35), 196), yT = v.y1 - chu - DUOI * r - 4, yC = n > 1 ? Math.max(v.y0 + TREN * r, yT - 1.18 * r) : yT, le = Math.max(0, (yC - TREN * r - v.y0) / 2); return Array.from({ length: n }, (_, i) => { const x = v.x0 + w * (i + .5), y = (i % 2 ? yC : yT) - le, nw = Math.min(330, n > 2 ? 2 * w - 2 * NGANG * r - 8 : w * .98, n > 1 && yT - yC < chu ? w - 8 : 330); return { x, y, r, n: [x - nw / 2, y + DUOI * r + 8, nw, "giua"] }; }); }
/* kiểu so le trên điện thoại: đồ vật một bên, chữ bên kia */
function xepSoLe(n, v, chu = 108) { const h = v.y1 - v.y0, w = v.x1 - v.x0; let r = Math.min(w * .212, 112); const hop = q => n < 2 ? h / (TREN + DUOI) >= q : ((p => p >= Math.max(chu + .1 * q, 1.12 * q) && (n < 3 || 2 * p - (TREN + DUOI) * q >= chu + 6))((h - (TREN + DUOI) * q) / (n - 1))); while (r > 34 && !hop(r)) r -= 1; const p = n < 2 ? 0 : Math.min((h - (TREN + DUOI) * r) / (n - 1), 2.05 * r + 20), cao = (TREN + DUOI) * r + p * (n - 1), y0 = v.y0 + (h - cao) / 2 + TREN * r; return Array.from({ length: n }, (_, i) => { const ph = i % 2, x = ph ? v.x1 - NGANG * r - 6 : v.x0 + NGANG * r + 6, y = y0 + p * i, rong = w - 2 * NGANG * r - 30; return { x, y, r, n: [ph ? v.x0 + 16 : v.x1 - 14 - rong, y - (i === n - 1 ? .3 : i ? .37 : .5) * r, rong, "trai"] }; }); }
function xepLuoi(n, v, chu = 104) { const w = v.x1 - v.x0, h = v.y1 - v.y0; let t = null; for (let c = 1; c <= n; c++) { if (c > 1 && w / c < 196) break; const d = Math.ceil(n / c), r = Math.min(w / c * .4, (h / d - chu) / (TREN + DUOI), 170); if (!t || r > t.r + 1) t = { c, d, r }; } const { c, d, r } = t, cao = (TREN + DUOI) * r + chu, ho = Math.min(h / d, cao + 46), y0 = v.y0 + (h - ho * d) / 2; return Array.from({ length: n }, (_, i) => { const dong = Math.floor(i / c), sl = dong === d - 1 ? n - c * (d - 1) : c, ww = w / c, x = v.x0 + (w - ww * sl) / 2 + ww * (i % c + .5), y = y0 + ho * dong + (ho - cao) / 2 + TREN * r, nw = Math.min(ww * .97, 320); return { x, y, r, n: [x - nw / 2, y + DUOI * r + 6, nw, "giua"] }; }); }
/* cột: mỗi ngày hoặc mỗi tình trạng một cột */
function xepCot(cot, v, chu = 70, giua = false) {
  const n = cot.length, w = (v.x1 - v.x0) / n, dau = 40, h = v.y1 - v.y0 - dau, m = Math.max(2, ...cot.map(c => c.L.length)), O = [], C = cot.map((c, j) => ({ ...c, x: v.x0 + w * j, w, y: v.y0, h: v.y1 - v.y0 }));
  let r = Math.min(w * .36, (h / m - chu) / (TREN + DUOI), 104);
  /* thiếu chiều cao mà cột rộng: đồ vật bên trái, chữ bên phải */
  if (r < 40 && w >= 250) { const ho = Math.min(h / m, 128); r = Math.min((ho - 8) / (TREN + DUOI), w * .15, 54); C.forEach(c => c.L.forEach((q, i) => { const y0 = v.y0 + dau + ho * i, x = c.x + 14 + NGANG * r, xn = x + NGANG * r + 12; O.push({ m: q, x, y: y0 + (ho - (TREN + DUOI) * r) / 2 + TREN * r, r, n: [xn, y0 + 4, c.x + w - 12 - xn, "trai", ho - 8] }); })); return { O, cot: C, r }; }
  const ho = Math.min(h / m, (TREN + DUOI) * r + chu + 26); C.forEach(c => c.L.forEach((q, i) => { const x = c.x + w * .5, y = v.y0 + dau + (giua ? (h - ho * c.L.length) / 2 : 6) + ho * i + TREN * r; O.push({ m: q, x, y, r, n: [x - w * .48, y + DUOI * r + 5, w * .96, "giua"] }); })); return { O, cot: C, r };
}
/* hàng: điện thoại, hoặc khi khung hẹp */
function xepHang(cot, v, tr = 66, cap = 1) {
  const L = cot.flatMap(c => c.L.map((m, i) => ({ m, c, dau: i === 0 }))), moi = Math.ceil(L.length / cap), h = v.y1 - v.y0, w = (v.x1 - v.x0) / cap, ho = Math.min(h / moi, 128), r = Math.min((ho - 8) / (TREN + DUOI), 58), y0 = v.y0 + (h - ho * moi) / 2;
  return L.map((q, k) => { const i = k % moi, X0 = v.x0 + w * Math.floor(k / moi), x = X0 + tr + NGANG * r + 2, xn = X0 + tr + 2 * NGANG * r + 14, dau = q.dau || !i; return { ...q, dau, x, y: y0 + ho * i + (ho - (TREN + DUOI) * r) / 2 + TREN * r, r, n: [xn, y0 + ho * i + 4, X0 + w - xn - 14, "trai", ho - 8], ten: dau && tr > 20 ? [X0 + 14, y0 + ho * i + ho / 2 - 18, tr - 12] : null, ke: i && (dau || tr < 20) ? [X0 + 14, y0 + ho * i, w - 28] : null }; });
}

function xep(X) {
  const v = vung(), n = X.L.length, r = { tram: [], phu: "", o: [], duong: null }; let P = []; if (!n) return r;
  const vw = v.x1 - v.x0, vh = v.y1 - v.y0, rong = vw / Math.max(1, vh), song = !nho || W >= 600 && rong > 1.05;
  const hang = (cot, tr, tuan) => { P = xepHang(cot, v, tr, tuan && vw >= 760 ? 2 : 1); P.forEach(p => { if (p.ten) r.phu += `<div class="hang-ten${p.c.nay ? " nay" : ""}" style="left:${p.ten[0]}px;top:${p.ten[1]}px;width:${p.ten[2]}px">${E(p.c.ten)}<span>${tuan ? E(p.c.phu) : ""}</span></div>`; if (p.ke) r.phu += `<div class="hang-ke" style="left:${p.ke[0]}px;width:${p.ke[2]}px;top:${p.ke[1]}px"></div>`; }); };
  if (X.kieu === "duong") { const chuSong = Math.min(150, Math.max(102, 12 + Math.max(...X.L.map(m => caoNhan(nhan(m, X.kieu), Math.min(330, vw / n * .97)))))), Z = song ? xepSong(n, v, chuSong) : xepSoLe(n, v); if (!song && Z[0].r < Math.min(62, W * .16) || song && vw / n < 150) hang([{ L: X.L }], 8); else { P = Z.map((p, i) => ({ ...p, m: X.L[i] })); r.duong = true; } }
  else if (X.kieu === "luoi" || X.kieu === "phong") {
    const luoi = song && vw / Math.min(3, n) >= 205, L = X.kieu === "phong" ? X.L : X.L.slice(0, luoi ? 6 : Math.max(3, Math.min(6, Math.floor(vh / 76)))); X.du = n - L.length;
    if (luoi) P = xepLuoi(L.length, v, X.kieu === "phong" ? 84 : 104).map((p, i) => ({ ...p, m: L[i] })); else hang([{ L }], 8);
  } else {
    const tuan = X.kieu === "tuan", cot = tuan ? TUAN.map(d => ({ id: d, ten: th(d), phu: dm(d), nay: d === NAY, L: X.L.filter(m => m.ngay === d) })) : [["chua", "Chưa nhận"], ["dang", "Đang thực hiện"], ["duyet", "Chờ duyệt"], ["xong", "Hoàn thành"]].map(([id, t]) => ({ id, ten: t, L: X.L.filter(m => m.cot === id) })).filter(c => c.L.length || c.id !== "duyet").map(c => ({ ...c, phu: String(c.L.length) }));
    const day = Math.max(...cot.map(c => c.L.length)) > 2, k = song && vw / cot.length >= (tuan ? 140 : 190) ? xepCot(cot, v, tuan ? (day ? 66 : 88) : 86, tuan) : null;
    if (k && (!tuan || k.r >= 34)) { r.ngan = day && tuan; P = k.O; k.cot.forEach(c => { if (c.nay || !tuan) r.o.push({ x: c.x + 5, y: c.y, w: c.w - 10, h: c.h, a: c.nay ? .12 : .06 }); r.phu += `<div class="cot-ten${c.nay ? " nay" : ""}" style="left:${c.x}px;top:${c.y + 10}px;width:${c.w}px">${E(c.ten)} <span>${E(c.phu)}</span></div>`; }); }
    else hang(tuan ? cot.map(c => ({ ...c, L: c.L.filter(m => !m.xong || c.nay) })) : cot, tuan ? 62 : 74, tuan);
  }
  r.P = P; r.gon = P[0].r < 84; return r;
}

/* ───────── vẽ ───────── */
function ve(lien) {
  st.mo && dongPhieu(true); veW = W; veH = H; const v = VAI[st.vai], X = xem(); DS = X.L; cuoi = X.kieu;
  $("ngay").textContent = $("ngayNho").textContent = X.ngay; $("so").textContent = X.so; $("so").hidden = X.kieu === "duong" && !X.so; $("don").textContent = X.don; $("phu").innerHTML = X.phu;
  $("pv").innerHTML = v.pv.length < 2 ? "" : v.pv.map(p => `<button type="button" data-pv="${p}" aria-pressed="${st.pv === p}">${{ toi: "Của tôi", nhom: v.nhom && v.nhom.goi === "nhóm" ? (nho ? "Nhóm" : "Cả nhóm") : nho ? "Bộ phận" : "Cả bộ phận", cty: "Phòng ban", giao: "Đã giao" }[p]}</button>`).join("");
  $("ky").innerHTML = st.pv !== "toi" ? "" : [["ngay", nho && v.pv.length > 1 || vua() && W < 1000 && v.pv.length > 1 ? "Ngày" : "Hôm nay"], ["tuan", nho || W < 1000 ? "Tuần" : "Tuần này"]].map(([k, t]) => `<button type="button" data-ky="${k}" aria-pressed="${st.ky === k}">${t}</button>`).join("");
  $("dau").classList.toggle("ql", v.pv.length > 1); $("anhNg").textContent = ten(ai()).charAt(0); $("anhNg").setAttribute("aria-label", `${ten(ai())}: tài khoản và Report Hub đầy đủ`); const k = v.kpi.diem; $("kpiSo").textContent = k + "%"; $("kpiVong").style.strokeDasharray = `${k * .97} 100`;
  veTuan(); $("lui").hidden = !st.phong; $("tieu").style.visibility = ""; app.classList.toggle("co-lui", !!st.phong);
  const L = xep(X); TRAM = []; let h = L.phu; const nua = X.nua || (X.du > 0 ? [`Còn ${X.du} Key task khác`, () => moDS("Các Key task khác", X.L.slice(-X.du))] : null); $("nua").hidden = !nua || nho && X.kieu === "duong"; if (nua) { $("nua").textContent = nua[0]; $("nua").onclick = nua[1]; }
  if (!DS.length) h = `<p class="trong" style="left:${nho ? 24 : 340}px;right:24px;top:${H * .42}px">${X.kieu === "giao" ? "Chưa có việc nào được giao." : "Không có việc nào trong thời gian này."}</p>`;
  const toiAi = ai(), dau = X.kieu === "duong" ? X.L.find(m => !m.xong && !m.cho) || X.L.find(m => !m.xong) : null;
  (L.P || []).forEach((p, i) => {
    const m = p.m, id = X.kieu === "phong" ? "p-" + m.p : m.id, q = nhan(m, X.kieu), kieu = X.kieu, [nx, ny, nw, al, nh] = p.n, tr = p.y - TREN * p.r, du = p.y + DUOI * p.r, x0 = Math.min(nx, p.x - NGANG * p.r), x1 = Math.max(nx + nw, p.x + NGANG * p.r), hang = al !== "giua", y0 = nh ? ny - 4 : tr, y1 = nh ? ny + nh + 4 : hang ? du : Math.max(du, ny + 70);
    const xong = m.xong && kieu !== "phong", vua = nh ? chonDong(q, nw, nh, kieu, L.gon) : null, chu = (q.the && !(kieu === "tuan" && L.gon && q.the[0] === "xong") ? `<span class="the ${q.the[0]}">${E(q.the[1])}</span>` : "") + `<b>${E(q.t.replace(/ · /g, "\u00a0· "))}</b>` + (q.v && !(L.gon && xong) && !L.ngan && (!vua || vua.v) ? `<span class="v">${E(q.v)}</span>` : "") + (q.h && !(kieu === "tuan") && (!vua || vua.h) ? `<span class="h${q.cho ? " cho" : ""}">${E(q.h)}</span>` : "");
    const kn = nh ? `top:50%;transform:translateY(-50%)` : hang ? `top:${ny - y0}px;transform:translateY(-50%)` : `top:${ny - y0}px`;
    h += `<button type="button" class="tram ${al}${L.gon ? " gon" : ""}${xong ? " xong" : ""}${vua && vua.mot ? " mot" : ""}" data-id="${E(id)}" style="left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px"><span class="n" style="left:${nx - x0}px;width:${nw}px;${kn}">${chu}</span></button>`;
    const ng = [], yaw = hang ? (p.x < W / 2 ? .26 : -.26) : kieu === "duong" ? [.26, -.2, -.3, .2, -.24][i % 5] * (p.x > W * .72 && i % 2 === 0 ? 1 : 1) : nh ? .24 : p.x < (vung().x0 + W) / 2 - 40 ? .24 : p.x > (vung().x0 + W) / 2 + 40 ? -.24 : -.16;
    if (kieu === "phong") PHONG[m.p].ng.forEach((a, j) => ng.push({ id: a + "-" + m.p, loai: NGUOI[a].loai, vi: "cung", buoc: [6, 3][j], dang: ["nghe", "noi"][j] }));
    else if (kieu === "duong") { if (m === dau) ng.push({ id: toiAi, rieng: 1, loai: NGUOI[toiAi].loai, vi: "cung", buoc: m.i, dang: "doc" }); if (m.nhac) ng.push({ id: "nhac-" + m.nhac.by, loai: NGUOI[m.nhac.by].loai, vi: "trong", goc: m.i / m.tong < .5 ? .74 : -.74, xa: 1.24, dang: "noi", quay: m.i / m.tong < .5 ? -.4 : .5 }); if (m.cho && !m.nhac) ng.push({ id: "cho-" + m.cho.ai, loai: NGUOI[m.cho.ai].loai, vi: "cung", buoc: m.k.buoc.indexOf(m.cho), dang: "doc" }); }
    else if (kieu === "luoi" || kieu === "giao") { const a = m.b.ai; ng.push({ id: a + "-" + id, loai: NGUOI[a].loai, vi: "cung", buoc: m.i, dang: m.xong ? "votay" : m.tre ? "nghi" : "doc", co: kieu === "giao" ? 1.55 : 1.12 }); }
    else if (kieu === "tuan" && m === X.L.find(z => !z.xong)) ng.push({ id: toiAi, rieng: 1, loai: NGUOI[toiAi].loai, vi: "cung", buoc: m.i, dang: "doc" });
    TRAM.push({ id, m, loai: kieu === "phong" ? PHONG[m.p].loai : m.k.loai, hinh: kieu === "phong" ? "" : m.k.hinh, x: p.x, y: p.y, r: p.r, yaw, buoc: kieu === "phong" ? m.ma : m.ma, sang: !!(kieu !== "phong" && m.nhac && kieu === "duong"), ng });
  });
  if (!canh) TRAM.forEach(t => { h += `<div class="tinh" style="left:${t.x - t.r * 1.18}px;top:${t.y - t.r * 1.3}px;width:${t.r * 2.36}px;height:${t.r * 1.9}px"><img src="${anhLoai(t.loai, t.hinh)}" alt=""></div>`; });
  $("tramLop").innerHTML = h; if (canh) canh.hien({ tram: TRAM, duong: L.duong ? TRAM.map(t => t.id) : null, o: L.o }, lien);
}
function veTuan() { const v = VAI[st.vai], ds = st.phong ? Object.keys(NGUOI).filter(n => NGUOI[n].p === st.phong) : st.pv === "toi" || !v.nhom && st.pv !== "cty" ? [ai()] : st.pv === "cty" ? Object.keys(NGUOI) : Object.keys(NGUOI).filter(n => v.nhom.p.includes(NGUOI[n].p)), w = so.demTuan(ds); veTuan.w = w; veTuan.ds = ds; $("tuan").hidden = st.pv === "giao"; $("tuanTen").textContent = `Tuần này xong ${w.xong}/${w.tong}${nho ? "" : " việc"}`; $("thO").placeholder = nho || W < 900 ? "Thêm việc mới" : W < 1060 ? "Thêm việc, ví dụ: họp chiều mai 14h" : "Thêm việc, ví dụ: họp với đại lý chiều mai 14h"; $("tuanTom").textContent = w.X.length ? "Đã xong: " + w.X.slice(0, 2).map(q => thuong(q.b.t)).join(", ") + (w.X.length > 2 ? `, cùng ${w.X.length - 2} việc khác.` : ".") : "Chưa có việc hoàn thành trong tuần."; const mx = Math.max(1, ...TUAN.map(d => w.o[d][1])), muc = nho ? 3 : 4, tl = Math.max(1, Math.ceil(mx / muc)); $("tuanCot").innerHTML = TUAN.map(d => { const [x, t] = w.o[d], a = Math.ceil(t / tl), c = Math.round(x / tl); return `<i class="${d === NAY ? "nay" : ""}"><u>${Array.from({ length: Math.min(muc, a) }, (_, i) => `<s class="${i < c ? "x" : ""}"></s>`).join("")}</u>${th(d)}</i>`; }).join(""); }

/* ───────── phiếu chi tiết ───────── */
function moViec(id) {
  if (id.startsWith("p-")) { st.phong = id.slice(2); ve(); return; }
  const t = TRAM.find(z => z.id === id), m = t ? t.m : null; if (!m) return; st.mo = id; app.classList.add("dang-mo"); $("lui").hidden = false; $("tieu").style.visibility = "hidden";
  if (m.b.g && m.b.nhan === 0 && m.b.ai === ai()) { so.nhan(m.k.id, m.i); bao(`${thuongTen(m.b.g)} đã thấy bạn nhận việc này.`); }
  if (canh && cuoi === "duong" && m.b.ai === ai() && !m.xong) canh.datCho(ai(), { tram: id, buoc: m.i }); vePhieu(m); const p = $("phieu"); p.hidden = false; p.scrollTop = 0; if (canh) { const pr = p.getBoundingClientRect(), a = app.getBoundingClientRect(), tr = nho ? pr.top - a.top : H; canh.phong(id, nho ? { x: W / 2, y: tr - tr * .27, r: Math.min(W * .3, tr * .335) } : { x: (W - 434) / 2 + 6, y: H * .6, r: Math.min((W - 480) * .29, H * .27) }); }
  p.querySelector(".dong").focus({ preventScroll: true });
}
const khoaNhap = m => [st.vai, m.k.id, m.i].join("|");
function vePhieu(m) {
  const k = m.k, x = m.b, me = ai(), dangDo = nhap[khoaNhap(m)], cua = x.ai === me, duyet = cua && (x.tt === "w" || /^duyệt/i.test(x.t)), kt = k.buoc.length, thu2 = x.g && x.g !== me && cua ? `${thuongTen(x.g)} giao · ` : "", han = m.tre ? `<span class="do">trễ hạn ${m.tre} ngày</span>` : hanChu(x, 1).replace(/^H/, "h").replace(/^N/, "n");
  let nay = "";
  if (m.xong) nay = `<h3>${E(x.t)}</h3><p>${cua ? "" : E(thuongTen(x.ai)) + " "}đã hoàn thành${x.kq ? ": " + E(x.kq) : ""}</p>`.replace("<p>đã", "<p>Đã");
  else if (cua && m.cho) nay = `<h3>${E(x.t)}</h3><p>Đang chờ ${E(thuongTen(m.cho.ai))} hoàn thành: ${E(thuong(m.cho.t))}.</p><div class="nut"><button type="button" class="chinh" data-viec="nhac">Nhắc ${E(ten(m.cho.ai))}</button></div>`;
  else if (cua) nay = `<h3>${E(x.t)}</h3><p>${thu2}${han}</p><textarea id="kq" rows="2" aria-label="Kết quả hoặc tiến độ" placeholder="${duyet ? "Nhận xét (không bắt buộc)" : "Kết quả hoặc tiến độ (không bắt buộc)"}">${E(dangDo != null ? dangDo : x.kq || "")}</textarea><div class="nut"><button type="button" class="chinh" data-viec="xong">${duyet ? "Duyệt" : "Hoàn thành"}</button><button type="button" class="phu-nut" data-viec="${duyet ? "tra" : "ghi"}">${duyet ? "Yêu cầu chỉnh sửa" : "Lưu tiến độ"}</button></div>`;
  else nay = `<h3>${E(x.t)}</h3><p>${E(thuongTen(x.ai))}, ${E(NGUOI[x.ai].vai)}<br>${x.g === me && !x.nhan ? "Chưa nhận việc · " : ""}${han}${x.kq ? "<br>Kết quả ghi gần nhất: " + E(x.kq) : ""}</p><textarea id="kq" rows="2" aria-label="Lời nhắc" placeholder="Lời nhắc gửi ${E(ten(x.ai))} (không bắt buộc)">${E(dangDo || "")}</textarea><div class="nut"><button type="button" class="chinh" data-viec="nhac">Nhắc ${E(ten(x.ai))}</button></div>`;
  $("phieu").innerHTML = `<div class="ph-dau"><p>${E(LOAI[k.loai].ten)}</p><button type="button" class="dong" aria-label="Đóng"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><h2>${E(k.ten.replace(/ · /g, "\u00a0· "))}</h2>` + (m.nhac && cua ? `<div class="loi"><b>${E(thuongTen(m.nhac.by))} nhắc lúc ${E(m.nhac.luc)}</b>${E(m.nhac.t)}</div>` : "") + `<div class="nay-o">${nay}</div><div class="buoc"><p class="buoc-ten">Các việc con: đã xong ${m.so}/${kt}</p><ol>` + k.buoc.map((y, i) => `<li class="${{ xong: "x", dang: "d", tre: "t", duyet: "w", chua: "" }[m.ma[i]]}"><div><b>${E(y.t)}</b><span> ${E(thuongTen(y.ai))}</span>${y.kq && y.tt === "x" ? `<q>${E(y.kq)}</q>` : ""}</div>${y.ai === me && y.tt !== "x" && i !== m.i ? `<button type="button" class="mo-buoc" data-buoc="${i}">Mở, ${dm(y.han)}</button>` : `<em>${dm(y.han)}</em>`}</li>`).join("") + `</ol><button type="button" class="mo-day" data-viec="day">Mở trong Report Hub đầy đủ</button></div>`; $("phieu").m = m;
}
/* mở một việc con khác của cùng Key task ngay trong phiếu */
function moBuoc(i) { const m = $("phieu").m, q = so.muc(m.k, i, ai()); q.id = m.id; vePhieu(q); $("phieu").scrollTop = 0; if (canh && cuoi === "duong") canh.datCho(ai(), { tram: m.id, buoc: q.i }); }
function dongPhieu(im) { if (!st.mo) return; st.mo = ""; app.classList.remove("dang-mo"); $("phieu").hidden = true; $("tieu").style.visibility = ""; $("lui").hidden = !st.phong; if (!canh) return; canh.thoat(!!im); }
function lamViec(viec) {
  const m = $("phieu").m, t = ($("kq") ? $("kq").value : "").trim(); if (!m) return;
  if (viec === "day") return moDay(); delete nhap[khoaNhap(m)]; if (viec === "nhac") { const b = m.cho || m.b, i = m.k.buoc.indexOf(b); so.nhacViec(m.k.id, i, ai(), t); bao(`Đã nhắc ${ten(b.ai)}: ${thuong(b.t)}.`, st.vai !== "nv" && b.ai === "linh" ? ["Xem màn hình của Linh", () => dat({ vai: "nv", pv: "toi", ky: "ngay" })] : null); dongPhieu(); setTimeout(() => ve(), giam.matches ? 0 : 720); return; }
  if (viec === "ghi") { so.ghi(m.k.id, m.i, t); bao("Đã lưu tiến độ."); vePhieu(so.muc(m.k, m.i, ai())); return; } if (viec === "tra") { so.traLai(m.k.id, m.i, t || "Yêu cầu chỉnh sửa"); bao("Đã gửi yêu cầu chỉnh sửa."); dongPhieu(); return; }
  hoanThanh(m, t);
}
/* hoàn thành: nấc đổi màu, người đi sang việc kế tiếp, con số cập nhật */
function hoanThanh(m, t) {
  const id = m.id, tiep = so.hoanThanh(m.k.id, m.i, t), k = so.tim(m.k.id), ma = so.maBuoc(k); if (canh) { canh.buoc(id, ma); canh.dang(ai(), "votay"); }
  const chu = tiep ? tiep.ai === ai() ? `Bước tiếp theo: ${thuong(tiep.t)}, hạn ${dm(tiep.han)}.` : `Chuyển sang ${thuongTen(tiep.ai)}: ${thuong(tiep.t)}.` : "Key task này đã hoàn thành."; bao(`Đã hoàn thành: ${thuong(m.b.t)}. ${chu}`, ["Hoàn tác", () => { so.hoanTac(); ve(); }], 8000);
  const doi = giam.matches || !canh ? 0 : 900; setTimeout(() => { if (st.mo !== id) return; dongPhieu(); setTimeout(() => { const ke = st.pv === "toi" && st.ky === "ngay" ? so.ngay(ai()).find(z => !z.xong && !z.cho) : null, co = ke && TRAM.find(z => z.id === ke.id); const xong = () => { if (!st.mo) ve(); }; if (canh && co && co.id !== id && !giam.matches) { nhanXong(id); canh.di(ai(), { tram: co.id, buoc: ke.i }, xong); } else xong(); }, giam.matches || !canh ? 0 : 640); }, doi);
}
function nhanXong(id) { const e = document.querySelector(`.tram[data-id="${id}"]`); if (!e) return; e.classList.add("xong"); const n = e.querySelector(".n"), t = n.querySelector(".the"); if (t) t.remove(); n.insertAdjacentHTML("afterbegin", '<span class="the xong">Hoàn thành</span>'); const h = n.querySelector(".h"); if (h) h.remove(); const c = so.ngay(ai()).filter(z => !z.xong).reduce((a, z) => a + 1 + z.khac.length, 0); $("so").textContent = c; }

/* ───────── bảng nổi ───────── */
function moHop(lop, h) { const e = $("hop"); e.className = "hop " + lop; e.innerHTML = `<div role="dialog" aria-modal="true"><div class="ph-dau"><div>${h[0]}</div><button type="button" class="dong" aria-label="Đóng"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>${h[1]}</div>`; e.hidden = false; e.querySelector(".dong").focus({ preventScroll: true }); }
const dongHop = () => { $("hop").hidden = true; $("kpiNut").setAttribute("aria-expanded", "false"); };
function moTuan() { const w = veTuan.w, mot = veTuan.ds.length === 1; moHop("tuan-hop", [`<h2>Đã hoàn thành trong tuần</h2><p class="tom">${dm(TUAN[0])} đến ${dm(TUAN[5])}: ${w.xong}/${w.tong} việc${mot ? "" : " của " + (st.phong ? "phòng " + PHONG[st.phong].ten : st.pv === "cty" ? "các phòng ban" : VAI[st.vai].nhom.ten)}.</p>`, `<ul class="ds">${w.X.map(q => `<li><div class="o"><img src="${anhKT(q.k)}" alt=""><div><b>${E(q.b.t)}</b><span>${E(q.k.ten)}${mot ? "" : " · " + E(thuongTen(q.b.ai))}</span>${q.b.kq ? `<span>${E(q.b.kq)}</span>` : ""}</div><em>${dm(q.b.han)}</em></div></li>`).join("") || "<li>Chưa có việc hoàn thành trong tuần.</li>"}</ul>`]); }
function moKpi() { const v = VAI[st.vai].kpi; $("kpiNut").setAttribute("aria-expanded", "true"); moHop("kpi-hop", [`<h2>KPI quý này: ${v.diem}%</h2><p class="tom">${st.vai === "gd" ? "Mức hoàn thành của từng phòng ban." : "Mức hoàn thành từng chỉ tiêu."}</p>`, `<div class="kp">${v.d.map(([t, a, b, u]) => `<div><span>${E(t)}</span><b>${a}${u}${u === "%" ? "" : "/" + b}</b><i style="--w:${Math.min(100, a / b * 100)}%"></i></div>`).join("")}</div>`]); }
function moMenu() { const n = NGUOI[ai()]; moHop("menu-hop", [`<h2>${E(n.ten)}</h2><p class="tom">${E(n.vai)}</p>`, `<div class="nut"><button type="button" class="chinh" data-day>Mở Report Hub đầy đủ</button></div>`]); }
function moDS(t, L) { moHop("tuan-hop", [`<h2>${E(t)}</h2>`, `<ul class="ds">${L.map(m => `<li><button type="button" data-xem="${E(m.id)}"><img src="${anhKT(m.k)}" alt=""><span style="color:inherit;font-size:inherit"><b>${E(m.k.ten)}</b><span>${E(thuongTen(m.b.ai))}: ${E(thuong(m.b.t))}</span></span><em class="${m.tre ? "do" : ""}">${m.tre ? "Trễ " + m.tre + " ngày" : dm(m.b.han)}</em></button></li>`).join("")}</ul>`]); moDS.L = L; }
function moDay() { const e = $("dayDu"); e.innerHTML = `<header><b>Report Hub đầy đủ: màn hình hiện tại, giữ nguyên</b><button type="button" class="chinh" id="dayDong">Về màn hình Hôm nay</button></header><figure><img src="img/hien-tai${nho ? "-m" : ""}.webp" alt="Màn hình Tổng quan hiện tại của Report Hub, tên người đã thay bằng tên hư cấu"></figure>`; e.hidden = false; $("dayDong").onclick = () => { e.hidden = true; }; $("dayDong").focus(); }
let baoT = 0; function bao(t, nut, ms = 5200) { const e = $("bao"), d = document.createElement("div"), s = document.createElement("span"); s.textContent = t; d.append(s); if (nut) { const b = document.createElement("button"); b.type = "button"; b.textContent = nut[0]; b.onclick = () => { e.replaceChildren(); nut[1](); }; d.append(b); } e.replaceChildren(d); clearTimeout(baoT); baoT = setTimeout(() => e.replaceChildren(), ms); }

/* ───────── thêm việc ───────── */
const tuTay = {}; const moThem = m => { app.classList.toggle("dang-them", !!m); $("thMo").hidden = !m; $("them").classList.toggle("mo", m); };
function chuanBiThem() {
  $("thLoai").innerHTML = Object.entries(LOAI).map(([k, l]) => `<option value="${k}">${l.ten}</option>`).join("");
  $("thHan").innerHTML = Array.from({ length: 13 }, (_, i) => cong(NAY, i)).filter(d => th(d) !== "CN").map(d => `<option value="${d}">${d === NAY ? "Hôm nay" : d === cong(NAY, 1) ? "Ngày mai" : thu(d)}, ${dm(d)}</option>`).join("");
}
const dsGiao = () => st.vai === "nv" ? [] : st.vai === "tn" ? ["quan", "linh", "vy", "khoi"] : st.vai === "bp" ? ["thao", "quan", "linh", "vy", "khoi", "son", "an"] : ["gd", "thao", "quan", "linh", "nam", "long", "bich", "yen", "son", "an"];
function doiVaiThem() { const L = dsGiao(); $("thAiO").hidden = !L.length; $("thAi").innerHTML = (L.length ? L : [ai()]).map(n => `<option value="${n}">${n === ai() ? "Tôi" : ten(n)}</option>`).join(""); $("thKt").innerHTML = '<option value="">Tạo Key task mới</option>' + so.KT.filter(k => k.buoc.some(x => x.tt !== "x")).map(k => `<option value="${k.id}">${E(k.ten)}</option>`).join(""); $("thGoi").innerHTML = (st.vai === "nv" ? ["Họp với đại lý chiều mai 14h", "Thiết kế poster khuyến mại thứ Sáu"] : ["Linh gửi danh sách khách mời workshop Đà Nẵng trước 17h", st.vai === "gd" ? "Nam báo cáo kết quả đào tạo thứ Bảy" : "Vy thiết kế standee khuyến mại thứ Sáu"]).map(t => `<button type="button" data-goi="${E(t)}">${E(t)}</button>`).join(""); }
function docThem() { const s = $("thO").value.trim(); $("thXem").hidden = !s; $("thGoi").hidden = !!s; if (!s) { for (const k in tuTay) delete tuTay[k]; return; } const r = docCau(s, so.KT.filter(k => k.buoc.some(x => x.tt !== "x")), dsGiao()); const k = r.kt && so.tim(r.kt); if (!tuTay.thKt) $("thKt").value = r.kt || ""; if (!tuTay.thLoai) $("thLoai").value = k ? k.loai : r.loai || "baocao"; if (!tuTay.thHan) { $("thHan").value = r.han || NAY; if (!$("thHan").value) $("thHan").value = NAY; } if (!tuTay.thAi) $("thAi").value = r.ai || ai(); docThem.r = r; anhThem(); }
const anhThem = () => { const k = $("thKt").value && so.tim($("thKt").value); $("thAnh").src = k ? anhKT(k) : anhLoai($("thLoai").value); };
function guiThem(e) {
  e.preventDefault(); const s = $("thO").value.trim(); if (!s) { moThem(true); $("thO").focus(); return; } const a = $("thAi").value || ai(), han = $("thHan").value || NAY, gio = (docThem.r || {}).gio, loai = $("thLoai").value; let t = s; if (a !== ai()) t = t.replace(new RegExp("^\\s*" + ten(a) + "\\s+", "i"), ""); t = t.replace(/\s*(trước\s*)?(\d{1,2}(h|g|:)\d{0,2})?\s*(chiều|sáng|tối)?\s*(hôm nay|ngày mai|mai|thứ (hai|ba|tư|năm|sáu|bảy|[2-7])( tuần sau)?|tuần sau|\d{1,2}\/\d{1,2})?\s*(lúc\s*)?(\d{1,2}(h|g|:)\d{0,2})?\s*$/i, "").trim() || s; t = t.charAt(0).toUpperCase() + t.slice(1);
  const q = so.them({ t, loai, han, gio, ai: a, by: ai(), kt: $("thKt").value }); $("thO").value = ""; for (const k in tuTay) delete tuTay[k]; docThem(); moThem(false); $("thO").blur(); doiVaiThem();
  if (a !== ai()) { st.pv = "giao"; st.phong = ""; ve(); bao(`Đã giao ${ten(a)}: ${thuong(t)}, hạn ${dm(han)}.`, a === "linh" ? ["Xem màn hình của Linh", () => dat({ vai: "nv", pv: "toi", ky: han === NAY ? "ngay" : "tuan" })] : null, 9000); }
  else { st.pv = "toi"; st.phong = ""; st.ky = han <= NAY ? "ngay" : "tuan"; ve(); bao(`Đã thêm: ${thuong(t)}, hạn ${dm(han)}.`, ["Hoàn tác", () => { so.hoanTac(); ve(); }], 7000); } return q;
}

/* ───────── đổi vai, phạm vi ───────── */
export function dat(o, lien) { if (o.vai && o.vai !== st.vai) { st.vai = o.vai; st.pv = "toi"; st.ky = "ngay"; } st.phong = o.phong || ""; if (o.pv) st.pv = VAI[st.vai].pv.includes(o.pv) ? o.pv : "toi"; if (o.ky) st.ky = o.ky; dongHop(); moThem(false); $("bao").replaceChildren(); if (st.mo) dongPhieu(true); $("vaiChon").value = st.vai; $("vai").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.vai === st.vai)); doiVaiThem(); do2(); ve(lien); if (o.mo) setTimeout(() => moViec(o.mo), 60); }
/* số nút, ô bấm nhìn thấy cùng lúc ở màn hình đầu (vai nhân viên), đếm bằng cùng một cách trên bản hiện tại và bản mẫu */
export const MH = { get dem() { return nho ? ["37", "10", 27] : ["59", "12", 20.3]; }, dat, st, so, moViec, dongPhieu, moThem, moTuan, moKpi, dongHop, TRAM: () => TRAM, canh: () => canh, ve };
function do2() { const a = app.getBoundingClientRect(); W = Math.round(a.width); H = Math.round(a.height); nho = innerWidth < 860; app.classList.toggle("vua", vua()); }
const vua = () => !nho && W < ((VAI[st.vai] || VAI.nv).pv.length > 1 ? 1290 : 1160);
/* bàn phím điện thoại chỉ làm khung thấp đi: đang gõ thì giữ nguyên, gõ xong mới sắp lại nếu cỡ khung đã đổi */
const dangGo = () => { const a = document.activeElement; return !!a && app.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
let coT = 0; function coLai() { do2(); if (Math.abs(W - veW) < 2 && Math.abs(H - veH) < 2) return; if (dangGo() && W === veW) return; if (canh) canh.co(W, H); veLai(); }
function veLai() { const m = st.mo, i = m && $("phieu").m ? $("phieu").m.i : -1; if (m) { st.mo = ""; app.classList.remove("dang-mo"); $("phieu").hidden = true; } ve(true); if (m) { moViec(m); if (i >= 0 && $("phieu").m && $("phieu").m.i !== i) moBuoc(i); } }

function noi() {
  const V2 = Object.entries(VAI); $("vai").innerHTML = V2.map(([k, v]) => `<button type="button" data-vai="${k}" aria-pressed="${k === st.vai}">${v.ten}</button>`).join(""); $("vaiChon").innerHTML = V2.map(([k, v]) => `<option value="${k}">${v.ten}</option>`).join("");
  $("vai").onclick = e => { const b = e.target.closest("[data-vai]"); if (b) dat({ vai: b.dataset.vai }); }; $("vaiChon").onchange = e => dat({ vai: e.target.value });
  $("pv").onclick = e => { const b = e.target.closest("[data-pv]"); if (b) dat({ pv: b.dataset.pv }); }; $("ky").onclick = e => { const b = e.target.closest("[data-ky]"); if (b) dat({ ky: b.dataset.ky }); };
  $("tramLop").onclick = e => { const b = e.target.closest(".tram"); if (b && !keo.vua) moViec(b.dataset.id); }; $("lui").onclick = () => { if (st.mo) dongPhieu(); else { st.phong = ""; ve(); } };
  $("phieu").onclick = e => { if (e.target.closest(".dong")) return dongPhieu(); const c = e.target.closest("[data-buoc]"); if (c) return moBuoc(+c.dataset.buoc); const b = e.target.closest("[data-viec]"); if (b) lamViec(b.dataset.viec); };
  $("phieu").oninput = e => { if (e.target.id === "kq") nhap[khoaNhap($("phieu").m)] = e.target.value; };
  addEventListener("focusout", () => { clearTimeout(coT); coT = setTimeout(coLai, 260); });
  $("tuan").onclick = moTuan; $("kpiNut").onclick = moKpi; $("dayNut").onclick = moDay; $("anhNg").onclick = moMenu; $("hop").onclick = e => { if (e.target === $("hop") || e.target.closest(".dong")) return dongHop(); if (e.target.closest("[data-day]")) { dongHop(); return moDay(); } const b = e.target.closest("[data-xem]"); if (b) { const m = moDS.L.find(z => z.id === b.dataset.xem); dongHop(); if (m) { TRAM.push({ id: m.id, m, loai: m.k.loai, hinh: m.k.hinh, x: W * .5, y: H * .55, r: 90, yaw: .2, buoc: m.ma, ng: [{ id: m.b.ai + "-" + m.id, loai: NGUOI[m.b.ai].loai, vi: "cung", buoc: m.i, dang: "doc" }] }); if (canh) canh.hien({ tram: TRAM, duong: null, o: [] }, true); moViec(m.id); } } };
  addEventListener("keydown", e => { if (e.key !== "Escape") return; if (!$("dayDu").hidden) $("dayDu").hidden = true; else if (!$("hop").hidden) dongHop(); else if (!$("thMo").hidden) { moThem(false); $("thO").blur(); } else if (st.mo) dongPhieu(); else if (st.phong) { st.phong = ""; ve(); } });
  $("them").onsubmit = guiThem; $("thO").onfocus = () => { $("bao").replaceChildren(); doiVaiThem(); docThem(); moThem(true); }; $("thO").oninput = docThem; ["thLoai", "thHan", "thAi", "thKt"].forEach(i => { $(i).onchange = () => { tuTay[i] = 1; if (i === "thKt" && $("thKt").value) $("thLoai").value = so.tim($("thKt").value).loai; anhThem(); }; }); $("thGoi").onclick = e => { const b = e.target.closest("[data-goi]"); if (b) { $("thO").value = b.dataset.goi; docThem(); $("thO").focus({ preventScroll: true }); } };
  addEventListener("pointerdown", e => { if (!$("thMo").hidden && !e.target.closest("#them")) moThem(false); });
  /* kéo ngang để xoay đồ vật; rê chuột thì nghiêng nhẹ */
  const S = $("san"); S.addEventListener("pointerdown", e => { keo.id = e.pointerId; keo.x = e.clientX; keo.g = canh ? canh.goc : 0; keo.dang = false; keo.vua = false; });
  addEventListener("pointermove", e => { if (!canh) return; if (keo.id === e.pointerId) { const d = e.clientX - keo.x; if (!keo.dang && Math.abs(d) > 7) keo.dang = true; if (keo.dang) canh.xoay(keo.g + d / (nho ? 150 : 260)); } else if (e.pointerType === "mouse" && keo.id == null && !giam.matches && e.target.closest("#san")) canh.xoay((e.clientX / innerWidth - .5) * .22); });
  const tha = e => { if (keo.id !== e.pointerId) return; keo.id = null; if (keo.dang) { keo.vua = true; setTimeout(() => { keo.vua = false; }, 60); setTimeout(() => { if (keo.id == null && canh) canh.xoay(0); }, 500); } }; addEventListener("pointerup", tha); addEventListener("pointercancel", tha);
  if (matchMedia("(hover:hover)").matches) { S.addEventListener("pointerover", e => { const b = e.target.closest(".tram"); if (canh) canh.re(b ? b.dataset.id : ""); }); S.addEventListener("pointerleave", () => { if (canh) { canh.re(""); canh.xoay(0); } }); }
  addEventListener("resize", () => { clearTimeout(coT); coT = setTimeout(coLai, 120); }); new ResizeObserver(() => { clearTimeout(coT); coT = setTimeout(coLai, 120); }).observe(app); giam.addEventListener("change", () => { if (canh) canh.giam = giam.matches; });
}
const keo = { id: null, x: 0, g: 0, dang: false, vua: false };

/* ───────── khởi động ───────── */
const TAG = { "nhan-vien": { vai: "nv" }, "truong-nhom": { vai: "tn" }, "truong-bo-phan": { vai: "bp" }, "giam-doc": { vai: "gd" } };
async function batDau(du) {
  du = du && du.st ? du : null; noi(); chuanBiThem(); do2(); if (du) { so.nap(du.so); Object.assign(nhap, du.nhap); } const t = du ? { ...du.st } : TAG[location.hash.slice(1)] || {}; if (Q.get("vai")) t.vai = Q.get("vai"); if (Q.get("pv")) t.pv = Q.get("pv"); if (Q.get("ky")) t.ky = Q.get("ky");
  st.vai = ""; dat({ vai: VAI[t.vai] ? t.vai : "nv", pv: t.pv, ky: t.ky, phong: PHONG[t.phong] ? t.phong : "" }, true); $("cho").remove(); if (du && du.go) { $("thO").value = du.go; doiVaiThem(); docThem(); moThem(true); } if (du && t.mo) moViec(t.mo); window.MH = MH; MH.du = du; giuLai(); addEventListener("hashchange", () => { const q = TAG[location.hash.slice(1)]; if (q) dat(q); });
  import("./gop-y.js").then(m => m.batDau(MH)).catch(e => console.warn(e)); if (Q.get("khong3d")) return;
  try {
    const { taoCanh } = await import("./canh.js"), c = taoCanh($("san"), { giam: giam.matches, soMau: +Q.get("mau") || 0, dpr: +Q.get("dpr") || 0, khiYen: () => { document.documentElement.dataset.yen = "1"; }, khiMat: () => { canh = null; const v = $("san").querySelector("canvas"); if (v) v.remove(); ve(true); } });
    if (!c) return; const g = dangGo() ? document.activeElement : null, gi = g && [g.id, g.selectionStart, g.selectionEnd]; canh = c; do2(); c.co(W, H); veLai(); if (gi && $(gi[0]) && document.activeElement !== $(gi[0])) { $(gi[0]).focus({ preventScroll: true }); try { $(gi[0]).setSelectionRange(gi[1], gi[2]); } catch { /* ô chọn không có vị trí con trỏ */ } } c.cv.animate && !giam.matches && c.cv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out" }); await c.nap;
  } catch (e) { console.warn("Dùng ảnh tĩnh thay cảnh 3D", e); }
}
/* trang có bản mới thì trình xem tải lại trang: giữ vai đang xem, việc đã thử, chữ đang gõ và góp ý */
function giuLai() { const h = self.claude && self.claude.hot; if (h && h.snapshot) h.snapshot(() => JSON.parse(JSON.stringify({ st, so: so.xuat(), nhap, go: $("thO").value, gy: MH.gy ? MH.gy() : null }))); }
{ const h = self.claude && self.claude.hot; if (h && h.ready) h.ready(batDau); else batDau(h && h.data); }
