/* MÀN HÌNH HÔM NAY — bản mẫu bấm thử.
   Danh sách việc bên trái, việc đang chọn bên phải (cảnh 3D ở trên, phần cập nhật ở dưới). Điện thoại: danh sách trước, chạm vào việc thì mở chi tiết.
   Chữ và nút là HTML thường, hiện trước; cảnh 3D tải xong thì thay vào. Máy không vẽ được 3D vẫn dùng đủ thao tác. Không ghi dữ liệu ra ngoài. */
import { NAY, T2, TUAN, NGUOI, PHONG, LOAI, VAI, taoSo, docCau, dm, thu, th, cong, cach } from "./du-lieu.js";

const $ = i => document.getElementById(i), E = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const Q = new URLSearchParams(location.search), giam = matchMedia("(prefers-reduced-motion:reduce)"), app = $("app"), so = taoSo();
const st = { vai: "nv", pv: "toi", ky: "ngay", mo: "", phong: "" };   /* mo = việc đang chọn */
const nhap = {};   /* kết quả đang gõ dở của từng việc */
let canh = null, nho = false, DONG = [], moCT = false, buocXem = -1;
const ai = () => VAI[st.vai].ai, ten = i => i === "gd" ? "Giám đốc" : NGUOI[i].ten, thuong = s => s.charAt(0).toLowerCase() + s.slice(1), hinhNho = (l, h) => `img/nh-${h ? l + "-" + h : l}.webp`, dong = s => E(s).replace(/ · /g, "\u00a0· ");
const X_ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>', TICH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

/* ───────── hạn ───────── */
const tre = x => so.tre(x), ngayChu = d => { const n = cach(d, NAY); return n === 0 ? "Hôm nay" : n === 1 ? "Ngày mai" : `${thu(d)}, ${dm(d)}`; };
const hanDay = x => tre(x) ? `<span class="do">Trễ ${tre(x)} ngày, hạn ${dm(x.han)}</span>` : `Hạn ${x.gio ? x.gio + " " : ""}${x.han === NAY ? "hôm nay" : x.han === cong(NAY, 1) ? "ngày mai" : thuong(thu(x.han)) + ", " + dm(x.han)}`;
/* cột hạn bên phải mỗi dòng: [chữ chính, chữ phụ, lớp] */
function cotHan(x, trongNgay) { if (x.tt === "x") return ["Đã xong", "", "xong"]; if (tre(x)) return [`Trễ ${tre(x)} ngày`, `hạn ${dm(x.han)}`, "do"]; if (trongNgay) return [x.gio || (x.han === NAY ? "Trong ngày" : ""), "", ""]; return x.han === NAY ? ["Hôm nay", x.gio || "", ""] : x.han === cong(NAY, 1) ? ["Ngày mai", x.gio || "", ""] : [dm(x.han), x.gio || thu(x.han), ""]; }

/* ───────── các dòng của danh sách ───────── */
const moi = f => so.KT.flatMap(k => k.buoc.map((x, i) => [k, x, i]).filter(([k, x, i]) => f(x, k, i)));
/* một sub-task: tên việc đứng đầu, Key task đứng sau */
function dongViec([k, x, i], o = {}) {
  const me = ai(), m = so.muc(k, i, me, o.ql), cho = !o.ql && m.cho; let nhan = null;
  if (x.tt !== "x") { if (x.nhac && x.ai === me) nhan = ["nhac", `${ten(x.nhac.by)} nhắc`]; else if (x.ai === me && x.g && x.g !== me && x.nhan === 0) nhan = ["moi", `${ten(x.g)} vừa giao`]; else if (cho) nhan = ["cho", `Chờ ${ten(cho.ai)}`]; else if (x.nhac && x.nhac.by === me) nhan = ["cho", "Đã nhắc"]; else if (x.tt === "w" && x.ai !== me) nhan = ["duyet", "Chờ duyệt"]; }
  const kt = k.ten === x.t ? "" : k.ten; return { id: k.id + "-" + i, kt: k.id, i, m, t: x.t, v: o.ql ? ten(x.ai) + (kt ? " · " + kt : "") : kt, nhan, han: cotHan(x, o.ngay), loai: k.loai, hinh: k.hinh, xong: x.tt === "x", cho: !!cho };
}
/* một Key task của nhóm: việc đang tới lượt và người làm */
function dongKT(m, ngay) { const k = m.k, x = m.b; return { id: k.id, kt: k.id, i: m.i, m, t: k.ten, v: x.t === k.ten ? ten(x.ai) : `${ten(x.ai)} · ${x.t}`, nac: m.ma, so: `${m.so}/${m.tong}`, nhan: x.nhac && x.nhac.by === ai() ? ["cho", "Đã nhắc"] : null, han: cotHan(x, ngay && x.han === NAY && x.tt !== "w"), loai: k.loai, hinh: k.hinh }; }
function dongPhong(p) { const o = so.phong(p), P = PHONG[p], L = so.nhom([p]), t = L.find(m => m.tre); return { id: "p-" + p, phong: p, L, t: P.ten, v: `${o.mo.length} Key task chưa xong`, v2: t ? `${ten(t.b.ai)} · ${t.b.t}` : "", nac: o.ma, han: o.tre ? [`${o.tre} việc`, "trễ hạn", "do"] : ["", "", ""], tre: o.tre, loai: P.loai, hinh: "" }; }
const gio = x => x.gio || "23:59", theoHan = (a, b) => (!!b.m.b.nhac - !!a.m.b.nhac) || (a.m.b.han < b.m.b.han ? -1 : a.m.b.han > b.m.b.han ? 1 : 0) || (gio(a.m.b) < gio(b.m.b) ? -1 : gio(a.m.b) > gio(b.m.b) ? 1 : 0);
const nhomCo = L => L.filter(g => g[1].length);

function xem() {
  const v = VAI[st.vai], me = ai(), hom = `${thu(NAY)}, ${dm(NAY)}`, dem = (n, c) => n ? `${n} ${c}` : "";
  if (st.pv === "cty" && !st.phong) { const L = Object.keys(PHONG).map(dongPhong).sort((a, b) => b.tre - a.tre), t = L.reduce((a, p) => a + p.tre, 0); return { t: `${L.reduce((a, p) => a + p.L.length, 0)} Key task chưa xong`, ngay: hom, phu: [[t ? `${t} việc trễ hạn` : "Không có việc trễ hạn", t ? "do" : ""]], nhom: [["", L]] }; }
  if (st.pv === "cty" || st.pv === "nhom") {
    const L = so.nhom(st.phong ? [st.phong] : v.nhom.p).map(m => dongKT(m, 1)).sort(theoHan), a = L.filter(d => d.m.tre), w = L.filter(d => !d.m.tre && d.m.b.tt === "w"), n = L.filter(d => !d.m.tre && d.m.b.tt !== "w" && d.m.b.han === NAY), c = L.filter(d => !d.m.tre && d.m.b.tt !== "w" && d.m.b.han > NAY);
    return { t: `${L.length} Key task chưa xong`, ngay: st.phong ? PHONG[st.phong].ten : v.nhom.ten, phu: [], nhom: nhomCo([["Trễ hạn", a], ["Chờ duyệt", w], ["Đến hạn hôm nay", n], ["Sắp đến hạn", c]]) };
  }
  if (st.pv === "giao") {
    const L = moi((x) => x.g === me && x.ai !== me).map(q => dongViec(q, { ql: 1 })).sort(theoHan), c = d => { const x = d.m.b; return x.tt === "x" ? 4 : tre(x) ? 0 : !x.nhan ? 1 : x.tt === "w" ? 3 : 2; }, x = L.filter(d => d.xong).length;
    return { t: `${L.length - x} việc đã giao, chưa xong`, ngay: hom, phu: [], nhom: nhomCo(["Trễ hạn", "Chưa nhận", "Đang làm", "Chờ duyệt", "Đã xong"].map((t, i) => [t, L.filter(d => c(d) === i)])) };
  }
  if (st.ky === "tuan") {
    const L = moi((x) => x.ai === me && (x.han >= T2 && x.han <= TUAN[5] || x.tt !== "x" && x.han < T2)), mo = L.filter(q => q[1].tt !== "x"), g = [["Trễ hạn", mo.filter(q => tre(q[1])).map(q => dongViec(q))]];
    TUAN.filter(d => d >= NAY).forEach(d => g.push([d === NAY ? `Hôm nay, ${dm(d)}` : `${thu(d)}, ${dm(d)}`, mo.filter(q => q[1].han === d).map(q => dongViec(q, { ngay: 1 })).sort(theoHan)])); g.push(["Đã xong", L.filter(q => q[1].tt === "x").map(q => dongViec(q))]);
    return { t: mo.length ? `${mo.length} việc còn lại trong tuần` : "Đã xong việc tuần này", ngay: `${dm(TUAN[0])} đến ${dm(TUAN[5])}`, phu: [], nhom: nhomCo(g) };
  }
  const L = moi((x) => x.ai === me && (x.tt !== "x" ? x.han <= NAY || x.nhac : x.xongLuc)).map(q => dongViec(q, { ngay: 1 })).sort(theoHan), con = L.filter(d => !d.xong), c = d => d.xong ? 4 : d.cho ? 3 : tre(d.m.b) ? 0 : /^duyệt/i.test(d.t) ? 1 : 2, sap = moi((x) => x.ai === me && x.tt !== "x" && !x.nhac && x.han > NAY && x.han <= TUAN[5]).map(q => dongViec(q)).sort(theoHan);
  const g = nhomCo(["Trễ hạn", "Cần duyệt", "Cần làm", "Chờ người khác", "Đã xong"].map((t, i) => [t, L.filter(d => c(d) === i)])); if (g.length === 1 && g[0][0] === "Cần làm") g[0][0] = "";
  if (sap.length && !nho) g.push(["Sắp đến hạn trong tuần", sap.slice(0, 4)]);
  return { t: con.length ? `${con.length} việc cần làm hôm nay` : "Đã xong việc hôm nay", ngay: hom, phu: [], nhom: g, sap: nho ? sap.length : 0, chinh: L };
}

/* ───────── vẽ danh sách ───────── */
const veDong = d => `<button type="button" class="dong-v${d.xong ? " xong" : ""}${d.id === st.mo ? " chon" : ""}" data-id="${E(d.id)}" aria-pressed="${d.id === st.mo}"><img src="${hinhNho(d.loai, d.hinh)}" alt="" width="80" height="68" loading="lazy"><span class="c"><b>${dong(d.t)}</b>${d.v ? `<span>${dong(d.v)}</span>` : ""}${d.v2 ? `<span class="do">${dong(d.v2)}</span>` : ""}${d.nac ? `<span class="nac">${d.nac.map(n => `<i class="${n}"></i>`).join("")}${d.so ? `<em>${d.so}</em>` : ""}</span>` : ""}${d.nhan ? `<span class="the ${d.nhan[0]}">${E(d.nhan[1])}</span>` : ""}</span><span class="h ${d.han[2]}">${d.han[2] === "xong" ? TICH : ""}<b>${E(d.han[0])}</b>${d.han[1] ? `<span>${E(d.han[1])}</span>` : ""}</span></button>`;
function ve(lien) {
  const v = VAI[st.vai], X = xem(); DONG = X.nhom.flatMap(g => g[1]); const coChon = DONG.some(d => d.id === st.mo);
  if (!coChon) { st.mo = (DONG.find(d => !d.xong && !d.cho) || DONG.find(d => !d.xong) || DONG[0] || {}).id || ""; buocXem = -1; if (moCT) dongCT(); }
  $("ngay").textContent = X.ngay; $("don").textContent = X.t; $("phu").hidden = !X.phu.length; $("phu").innerHTML = X.phu.map(([t, c]) => `<span class="${c}">${E(t)}</span>`).join(""); $("lui").hidden = !st.phong;
  $("pv").innerHTML = v.pv.length < 2 ? "" : v.pv.map(p => `<button type="button" data-pv="${p}" aria-pressed="${st.pv === p}">${{ toi: "Của tôi", nhom: v.nhom && v.nhom.goi === "nhóm" ? "Nhóm" : "Bộ phận", cty: "Phòng ban", giao: "Đã giao" }[p]}</button>`).join("");
  $("ky").innerHTML = st.pv !== "toi" ? "" : [["ngay", "Hôm nay"], ["tuan", "Tuần này"]].map(([k, t]) => `<button type="button" data-ky="${k}" aria-pressed="${st.ky === k}">${t}</button>`).join("");
  $("anhNg").textContent = ten(ai()).charAt(0); $("anhNg").setAttribute("aria-label", `Tài khoản: ${ten(ai())}`); $("kpiSo").textContent = v.kpi.diem + "%"; $("kpiVong").style.strokeDasharray = `${v.kpi.diem} 100`;
  const cu = $("viec").scrollTop; $("viec").innerHTML = X.nhom.map(([t, L]) => (t ? `<h2 class="${t === "Trễ hạn" ? "do" : ""}">${E(t)}<span>${L.length}</span></h2>` : "") + L.map(veDong).join("")).join("") + (X.sap ? `<button type="button" class="sap" data-sap>${X.sap} việc sắp đến hạn trong tuần</button>` : "") || '<p class="trong">Chưa có việc nào.</p>'; $("viec").scrollTop = lien ? cu : 0;
  veTuan(); datHero(X); vePhieu(); veCanh(lien);
}
/* điện thoại: còn chỗ thì hiện cảnh 3D của việc đầu tiên phía trên danh sách */
function datHero(X) { const h = $("hero"), d = $("viec"); h.hidden = true; app.classList.remove("co-hero"); if (!nho || moCT || !X.chinh || !DONG.length) return; const con = d.clientHeight - [...d.children].reduce((a, e) => a + e.offsetHeight, 0) - 10; if (con >= 170) { h.hidden = false; app.classList.add("co-hero"); h.style.height = Math.min(con, 290) + "px"; h.setAttribute("aria-label", "Mở việc: " + chon().t); } }
function dsNguoi() { const v = VAI[st.vai], N = Object.keys(NGUOI); return st.phong ? N.filter(n => NGUOI[n].p === st.phong) : st.pv === "cty" ? N : st.pv === "nhom" ? N.filter(n => v.nhom.p.includes(NGUOI[n].p)) : [ai()]; }
function veTuan() { const ds = dsNguoi(), w = so.demTuan(ds); veTuan.w = w; veTuan.ds = ds; $("tuan").hidden = st.pv === "giao"; $("tuanTen").innerHTML = `Tuần này đã xong <b>${w.xong}/${w.tong}</b> việc`; $("tuanCot").innerHTML = `<i style="width:${w.tong ? Math.round(w.xong / w.tong * 100) : 0}%"></i>`; }
const chon = () => DONG.find(d => d.id === st.mo);

/* ───────── cảnh 3D của việc đang chọn ───────── */
function veCanh(lien) {
  const d = chon(), khung = moCT || !nho ? $("khung3d") : $("hero"), a = app.getBoundingClientRect(), q = khung.getBoundingClientRect(), hien = d && !khung.hidden && q.width > 40 && q.height > 90;
  if (!canh) { const o = $("tinh"); if (o) o.remove(); if (hien) { const e = document.createElement("img"); e.id = "tinh"; e.className = "tinh"; e.alt = ""; e.src = hinhNho(d.loai, d.hinh); Object.assign(e.style, { left: q.left - a.left + "px", top: q.top - a.top + "px", width: q.width + "px", height: q.height + "px" }); $("san").append(e); } return; }
  if (!hien) { canh.hien({ tram: [] }, true); return; }
  const w = q.width, h = q.height, r = Math.min(w * .39, (h - 10) / 2.42), x = q.left - a.left + w / 2, y = q.top - a.top + (h - 2.42 * r) / 2 + 1.56 * r, ng = []; let buoc, sang = false, id;
  if (d.phong) { buoc = d.nac; id = d.id; PHONG[d.phong].ng.forEach((n, j) => ng.push({ id: n + "-p", loai: NGUOI[n].loai, vi: "cung", buoc: [6, 3][j], dang: ["nghe", "noi"][j] })); }
  else {
    const k = so.tim(d.kt), i = iXem(d), b = k.buoc[i]; buoc = so.maBuoc(k); id = k.id; sang = !!(b.nhac && b.ai === ai() && b.tt !== "x");
    ng.push({ id: b.ai, rieng: 1, loai: NGUOI[b.ai].loai, vi: "cung", buoc: i, dang: b.tt === "x" ? "votay" : tre(b) ? "nghi" : "doc" });
    const kia = b.nhac && b.tt !== "x" && b.ai === ai() ? b.nhac.by : ""; if (kia) { const g = i / k.buoc.length < .5 ? 1 : -1; ng.push({ id: "nhac-" + kia, loai: NGUOI[kia].loai, vi: "trong", goc: .74 * g, xa: 1.24, dang: "noi", quay: -.45 * g }); }
  }
  canh.hien({ tram: [{ id, loai: d.loai, hinh: d.hinh || "", x, y, r, yaw: -.2, buoc, sang, ng }], duong: null, o: [] }, lien);
}

/* ───────── phần cập nhật ───────── */
const iXem = d => buocXem >= 0 ? buocXem : d.i, khoa = (k, i) => [st.vai, k.id, i].join("|");
function vePhieu() {
  const d = chon(), p = $("phieu"); if (!d) { p.hidden = true; return; } p.hidden = false; $("ct").classList.toggle("ct-phong", !!d.phong);
  if (d.phong) { p.innerHTML = `<div class="ph-t"><h2>${E(d.t)}</h2><p class="tt">${E(d.v)}${d.tre ? ` · <span class="do">${d.tre} việc trễ hạn</span>` : ""}</p><div class="nut"><button type="button" class="chinh" data-phong="${d.phong}">Xem việc của phòng</button></div></div><div class="ph-p"><ol class="kt-ds">${d.L.slice(0, 4).map(m => `<li><button type="button" data-phong="${d.phong}" data-kt="${m.id}"><span><b>${dong(m.k.ten)}</b><span>${E(ten(m.b.ai))} · ${E(m.b.t)}</span></span><em class="${m.tre ? "do" : ""}">${m.tre ? `Trễ ${m.tre} ngày` : dm(m.b.han)}</em></button></li>`).join("")}</ol></div>`; p.m = null; return; }
  const me = ai(), k = so.tim(d.kt), i = iXem(d), x = k.buoc[i], m = so.muc(k, i, me, x.ai !== me), cua = x.ai === me, duyet = cua && (x.tt === "w" || /^duyệt/i.test(x.t)), dang = nhap[khoa(k, i)], T = [];
  if (x.tt === "x") T.push("Đã xong"); else T.push(hanDay(x)); if (!cua) T.push(`Người làm: ${E(ten(x.ai))}`); if (x.g && x.g !== me && cua) T.push(`${E(ten(x.g))} giao`); if (x.tt !== "x" && x.g === me && !x.nhan && !cua) T.push("Chưa nhận");
  let g = ""; const o = (nhan, goi, gt) => `<label class="kq-o">${nhan}<textarea id="kq" rows="2" placeholder="${E(goi)}">${E(dang != null ? dang : gt || "")}</textarea></label>`;
  if (x.tt === "x") g = x.kq ? `<p class="kq-x">${E(x.kq)}</p>` : "";
  else if (cua && m.cho) g = `<p class="kq-x">Đang chờ ${E(ten(m.cho.ai))}: ${E(thuong(m.cho.t))}.</p><div class="nut"><button type="button" class="chinh" data-viec="nhac">Nhắc ${E(ten(m.cho.ai))}</button></div>`;
  else if (cua) g = o(duyet ? "Nhận xét" : "Kết quả", duyet ? "Không bắt buộc" : "Đã làm được gì? Còn vướng gì?", x.kq) + `<div class="nut"><button type="button" class="chinh" data-viec="xong">${duyet ? "Duyệt" : "Hoàn thành"}</button><button type="button" class="phu-nut" data-viec="${duyet ? "tra" : "ghi"}">${duyet ? "Yêu cầu chỉnh sửa" : "Lưu tiến độ"}</button></div>`;
  else g = (x.kq ? `<p class="kq-x">Tiến độ: ${E(x.kq)}</p>` : "") + o("Lời nhắc", "Không bắt buộc") + `<div class="nut"><button type="button" class="chinh" data-viec="nhac">Nhắc ${E(ten(x.ai))}</button></div>`;
  p.innerHTML = `<div class="ph-t">${k.ten === x.t ? "" : `<p class="ph-kt">${dong(k.ten)}</p>`}<h2>${E(x.t)}</h2><p class="tt">${T.join(" · ")}</p>${x.nhac && cua && x.tt !== "x" ? `<p class="loi"><b>${E(ten(x.nhac.by))} nhắc ${/^\d/.test(x.nhac.luc) ? "lúc " : ""}${E(x.nhac.luc)}</b>${E(x.nhac.t)}</p>` : ""}${g}</div><div class="ph-p"><h3>Đã xong ${m.so}/${m.tong} sub-task</h3><ol class="buoc">${k.buoc.map((y, j) => `<li><button type="button" class="${m.ma[j]}${j === i ? " nay" : ""}" data-buoc="${j}"><i></i><span>${E(y.t)}</span><em>${E(ten(y.ai))}<u>${dm(y.han)}</u></em></button></li>`).join("")}</ol></div>`; p.m = m; p.scrollTop = 0;
}
function chonViec(id, i = -1) { if (nho) { st.mo = id; buocXem = i; moChiTiet(); return; } if (st.mo === id && buocXem === i) return; st.mo = id; buocXem = i; danhDau(); nhanViec(); vePhieu(); veCanh(); }
const danhDau = () => $("viec").querySelectorAll(".dong-v").forEach(b => { const c = b.dataset.id === st.mo; b.classList.toggle("chon", c); b.setAttribute("aria-pressed", c); });
/* mở việc mới được giao thì người giao thấy là đã nhận */
function nhanViec() { const d = chon(); if (!d || d.phong) return; const k = so.tim(d.kt), i = iXem(d), x = k.buoc[i]; if (x.ai === ai() && x.g && so.nhan(k.id, i)) bao(`Đã báo cho ${ten(x.g)}: bạn đã nhận việc.`); }
function moChiTiet() { moCT = true; $("hero").hidden = true; app.classList.add("mo-ct"); danhDau(); nhanViec(); vePhieu(); veCanh(true); $("ctLui").focus({ preventScroll: true }); }
function dongCT() { if (!moCT) return; moCT = false; app.classList.remove("mo-ct"); }
const veDS = () => { dongCT(); buocXem = -1; ve(true); };

function lamViec(viec) {
  const p = $("phieu"), m = p.m; if (!m) return; const t = ($("kq") ? $("kq").value : "").trim(), k = m.k; delete nhap[khoa(k, m.i)];
  if (viec === "nhac") { const b = m.cho || m.b, i = k.buoc.indexOf(b); so.nhacViec(k.id, i, ai(), t); bao(`Đã nhắc ${ten(b.ai)}: ${thuong(b.t)}.`, st.vai !== "nv" && b.ai === "linh" ? ["Xem màn hình của Linh", () => dat({ vai: "nv" })] : hoan()); return nho ? veDS() : ve(true); }
  if (viec === "ghi") { so.ghi(k.id, m.i, t); bao("Đã lưu tiến độ.", hoan()); return ve(true); }
  if (viec === "tra") { so.traLai(k.id, m.i, t); bao("Đã gửi yêu cầu chỉnh sửa.", hoan()); return nho ? veDS() : ve(true); }
  const cu = st.mo, tiep = so.hoanThanh(k.id, m.i, t), nk = so.tim(k.id); if (canh) { canh.buoc(k.id, so.maBuoc(nk)); canh.dang(ai(), "votay"); }
  bao(`Đã xong: ${thuong(m.b.t)}.${tiep ? ` Tiếp theo, ${tiep.ai === ai() ? "bạn" : ten(tiep.ai)} ${thuong(tiep.t)}.` : ""}`, hoan(), 8000);
  /* để người xem thấy nấc tiến độ đổi màu rồi mới sang việc kế tiếp */
  const nut = p.querySelectorAll("button"); nut.forEach(b => { b.disabled = true; }); setTimeout(() => { if (st.mo !== cu) return; st.mo = ""; buocXem = -1; if (nho) dongCT(); ve(true); }, giam.matches || !canh ? 0 : 1100);
}
const hoan = () => ["Hoàn tác", () => { so.hoanTac(); ve(true); }];

/* ───────── bảng nổi ───────── */
function moHop(lop, dau, than) { const e = $("hop"); e.className = "hop " + lop; e.innerHTML = `<div role="dialog" aria-modal="true"><div class="hop-dau"><div>${dau}</div><button type="button" class="dong" aria-label="Đóng">${X_}</button></div>${than}</div>`; e.hidden = false; e.querySelector(".dong").focus({ preventScroll: true }); }
const dongHop = () => { $("hop").hidden = true; $("kpiNut").setAttribute("aria-expanded", "false"); };
function moTuan() { const w = veTuan.w, mot = veTuan.ds.length === 1; moHop("tuan-hop", `<h2>Đã xong ${w.xong}/${w.tong} việc trong tuần</h2><p>${dm(TUAN[0])} đến ${dm(TUAN[5])}</p>`, `<ul class="ds">${w.X.map(q => `<li><img src="${hinhNho(q.k.loai, q.k.hinh)}" alt=""><div><b>${E(q.b.t)}</b><span>${mot ? "" : E(ten(q.b.ai)) + " · "}${dong(q.k.ten)}</span>${q.b.kq ? `<span>${E(q.b.kq)}</span>` : ""}</div><em>${dm(q.b.han)}</em></li>`).join("") || "<li>Chưa có việc nào xong.</li>"}</ul>`); }
function moKpi() { const v = VAI[st.vai].kpi; $("kpiNut").setAttribute("aria-expanded", "true"); moHop("kpi-hop", `<h2>KPI quý này: ${v.diem}%</h2>`, `<div class="kp">${v.d.map(([t, a, b, u]) => `<div><span>${E(t)}</span><b>${a}${u}${u === "%" ? "" : "/" + b}</b><i style="--w:${Math.min(100, a / b * 100)}%"></i></div>`).join("")}</div>`); }
function moMenu() { const n = NGUOI[ai()]; moHop("menu-hop", `<h2>${E(n.ten)}</h2>${n.vai === n.ten ? "" : `<p>${E(n.vai)}</p>`}`, `<div class="nut"><button type="button" class="chinh" data-day>Mở Report Hub đầy đủ</button></div>`); }
function moDay() { const e = $("dayDu"); e.innerHTML = `<header><b>Report Hub đầy đủ</b><button type="button" class="chinh" id="dayDong">Về màn hình Hôm nay</button></header><figure><img src="img/hien-tai${nho ? "-m" : ""}.webp" alt="Màn hình Tổng quan hiện tại của Report Hub"></figure>`; e.hidden = false; $("dayDong").onclick = () => { e.hidden = true; }; $("dayDong").focus(); }
let baoT = 0; function bao(t, nut, ms = 5200) { const e = $("bao"), d = document.createElement("div"), s = document.createElement("span"); s.textContent = t; d.append(s); if (nut) { const b = document.createElement("button"); b.type = "button"; b.textContent = nut[0]; b.onclick = () => { e.replaceChildren(); nut[1](); }; d.append(b); } e.replaceChildren(d); clearTimeout(baoT); baoT = setTimeout(() => e.replaceChildren(), ms); }

/* ───────── thêm việc bằng một câu ───────── */
const tuTay = {}, moThem = m => { $("thMo").hidden = !m; $("them").classList.toggle("mo", m); app.classList.toggle("dang-them", m); };
const dsGiao = () => ({ nv: [], tn: ["quan", "linh", "vy", "khoi"], bp: ["thao", "quan", "linh", "vy", "khoi", "son", "an"], gd: ["gd", "thao", "quan", "linh", "nam", "long", "bich", "yen", "son", "an"] })[st.vai], ktMo = () => so.KT.filter(k => k.buoc.some(x => x.tt !== "x"));
function chuanBiThem() { $("thLoai").innerHTML = Object.entries(LOAI).map(([k, l]) => `<option value="${k}">${l.ten}</option>`).join(""); $("thHan").innerHTML = Array.from({ length: 13 }, (_, i) => cong(NAY, i)).filter(d => th(d) !== "CN").map(d => `<option value="${d}">${d === NAY || d === cong(NAY, 1) ? ngayChu(d) + ", " + dm(d) : ngayChu(d)}</option>`).join(""); }
function doiVaiThem() { const L = dsGiao(); $("thAiO").hidden = !L.length; $("thO").placeholder = L.length && !nho ? "Nhập việc mới hoặc giao việc" : "Nhập việc mới"; $("thAi").innerHTML = (L.length ? L : [ai()]).map(n => `<option value="${n}">${n === ai() ? "Tôi" : ten(n)}</option>`).join(""); $("thKt").innerHTML = '<option value="">Key task mới</option>' + ktMo().map(k => `<option value="${k.id}">${E(k.ten)}</option>`).join(""); $("thGoi").innerHTML = "<span>Ví dụ</span>" + (st.vai === "nv" ? ["Họp với đại lý chiều mai 14h", "Thiết kế poster khuyến mại thứ Sáu"] : ["Linh gửi danh sách khách mời workshop Đà Nẵng trước 17h", st.vai === "gd" ? "Nam báo cáo kết quả đào tạo thứ Bảy" : "Vy thiết kế standee khuyến mại thứ Sáu"]).map(t => `<button type="button" data-goi="${E(t)}">${E(t)}</button>`).join(""); }
function docThem() { const s = $("thO").value.trim(); $("thXem").hidden = !s; $("thGoi").hidden = !!s; if (!s) { for (const k in tuTay) delete tuTay[k]; $("thNut").textContent = "Thêm việc"; return; } const r = docCau(s, ktMo(), dsGiao()), k = r.kt && so.tim(r.kt); if (!tuTay.thKt) $("thKt").value = r.kt || ""; if (!tuTay.thLoai) $("thLoai").value = k ? k.loai : r.loai || "baocao"; if (!tuTay.thHan) { $("thHan").value = r.han || NAY; if (!$("thHan").value) $("thHan").value = NAY; } if (!tuTay.thAi) $("thAi").value = r.ai || ai(); docThem.r = r; nutThem(); }
const nutThem = () => { $("thNut").textContent = $("thAi").value && $("thAi").value !== ai() ? "Giao việc" : "Thêm việc"; };
function guiThem(e) {
  e.preventDefault(); const s = $("thO").value.trim(); if (!s) { moThem(true); $("thO").focus(); return; } const a = $("thAi").value || ai(), han = $("thHan").value || NAY, gio = (docThem.r || {}).gio, loai = $("thLoai").value; let t = s; if (a !== ai()) t = t.replace(new RegExp("^\\s*" + ten(a) + "\\s+", "i"), ""); t = t.replace(/\s*(trước\s*)?(\d{1,2}(h|g|:)\d{0,2})?\s*(chiều|sáng|tối)?\s*(hôm nay|ngày mai|mai|thứ (hai|ba|tư|năm|sáu|bảy|[2-7])( tuần sau)?|tuần sau|\d{1,2}\/\d{1,2})?\s*(lúc\s*)?(\d{1,2}(h|g|:)\d{0,2})?\s*$/i, "").trim() || s; t = t.charAt(0).toUpperCase() + t.slice(1);
  const q = so.them({ t, loai, han, gio, ai: a, by: ai(), kt: $("thKt").value }); $("thO").value = ""; docThem(); moThem(false); $("thO").blur(); doiVaiThem(); st.phong = ""; buocXem = -1; st.mo = q.k.id + "-" + q.i;
  if (a !== ai()) { st.pv = "giao"; ve(); bao(`Đã giao ${ten(a)}: ${thuong(t)}.`, a === "linh" ? ["Xem màn hình của Linh", () => dat({ vai: "nv", ky: han === NAY ? "ngay" : "tuan" })] : hoan(), 9000); }
  else { st.pv = "toi"; st.ky = han <= NAY ? "ngay" : "tuan"; ve(); bao(`Đã thêm: ${thuong(t)}.`, hoan(), 7000); }
  const d = $("viec").querySelector(".chon"); if (d) d.scrollIntoView({ block: "nearest" });
}

/* ───────── đổi vai, phạm vi ───────── */
export function dat(o, lien) { if (o.vai && o.vai !== st.vai) { st.vai = o.vai; st.pv = "toi"; st.ky = "ngay"; st.phong = ""; } st.phong = o.phong || ""; if (o.pv) st.pv = VAI[st.vai].pv.includes(o.pv) ? o.pv : "toi"; if (o.ky) st.ky = o.ky; st.mo = o.mo || ""; buocXem = -1; dongCT(); dongHop(); moThem(false); $("bao").replaceChildren(); $("vaiChon").value = st.vai; $("vai").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.vai === st.vai)); doiVaiThem(); coKhung(); ve(lien); if (o.mo && nho && !o.chiChon) moChiTiet(); }
export const MH = { dat, st, so, moThem, moTuan, moKpi, dongHop, dongCT: () => { if (moCT) veDS(); }, canh: () => canh, ve };
let W = 0, H = 0; function coKhung() { const a = app.getBoundingClientRect(); W = Math.round(a.width); H = Math.round(a.height); nho = innerWidth < 860; app.classList.toggle("hep", !nho && W < 1180); app.classList.toggle("thap", !nho && H < 680); }
const dangGo = () => { const a = document.activeElement; return !!a && app.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
/* bàn phím điện thoại chỉ làm khung thấp đi: đang gõ thì giữ nguyên */
let coT = 0; function coLai() { const w = W, h = H, n = nho; coKhung(); if (w === W && h === H && n === nho) return; if (dangGo() && w === W) { H = h; return; } if (n !== nho) dongCT(); if (canh) canh.co(W, H); const go = dangGo() && document.activeElement.id === "kq"; ve(true); if (go && $("kq")) $("kq").focus({ preventScroll: true }); }

function noi() {
  const V2 = Object.entries(VAI); $("vai").innerHTML = V2.map(([k, v]) => `<button type="button" data-vai="${k}">${v.ten}</button>`).join(""); $("vaiChon").innerHTML = V2.map(([k, v]) => `<option value="${k}">${v.ten}</option>`).join("");
  const nut = (i, s, f) => { $(i).addEventListener("click", e => { const b = e.target.closest(s); if (b) f(b.dataset, b); }); };
  nut("vai", "[data-vai]", d => dat({ vai: d.vai })); $("vaiChon").onchange = e => dat({ vai: e.target.value }); nut("pv", "[data-pv]", d => dat({ pv: d.pv })); nut("ky", "[data-ky]", d => dat({ ky: d.ky }));
  nut("viec", ".dong-v", d => chonViec(d.id)); nut("viec", "[data-sap]", () => dat({ ky: "tuan" })); $("hero").onclick = () => { if (!keo.vua) chonViec(st.mo); }; $("ctLui").onclick = veDS; $("lui").onclick = () => dat({ pv: "cty" });
  nut("phieu", "[data-viec]", d => lamViec(d.viec)); nut("phieu", "[data-buoc]", d => { buocXem = +d.buoc; nhanViec(); vePhieu(); veCanh(); }); nut("phieu", "[data-phong]", d => dat({ pv: "cty", phong: d.phong, mo: d.kt || "", chiChon: !d.kt }));
  $("phieu").oninput = e => { const m = $("phieu").m; if (e.target.id === "kq" && m) nhap[khoa(m.k, m.i)] = e.target.value; };
  $("tuan").onclick = moTuan; $("kpiNut").onclick = moKpi; $("dayNut").onclick = moDay; $("anhNg").onclick = moMenu; $("hop").onclick = e => { if (e.target === $("hop") || e.target.closest(".dong")) return dongHop(); if (e.target.closest("[data-day]")) { dongHop(); moDay(); } };
  addEventListener("keydown", e => { if (e.key !== "Escape") return; if (!$("dayDu").hidden) $("dayDu").hidden = true; else if (!$("hop").hidden) dongHop(); else if (!$("thMo").hidden) { moThem(false); $("thO").blur(); } else if (moCT) veDS(); else if (st.phong) dat({ pv: "cty" }); });
  $("viec").addEventListener("keydown", e => { if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return; const L = [...$("viec").querySelectorAll(".dong-v")], i = L.indexOf(document.activeElement); if (i < 0) return; const b = L[i + (e.key === "ArrowDown" ? 1 : -1)]; if (b) { e.preventDefault(); b.focus(); if (!nho) chonViec(b.dataset.id); } });
  $("them").onsubmit = guiThem; $("thO").onfocus = () => { $("bao").replaceChildren(); if (!$("thO").value) doiVaiThem(); docThem(); moThem(true); }; $("thO").oninput = docThem; ["thLoai", "thHan", "thAi", "thKt"].forEach(i => { $(i).onchange = () => { tuTay[i] = 1; if (i === "thKt" && $("thKt").value) $("thLoai").value = so.tim($("thKt").value).loai; nutThem(); }; }); nut("thGoi", "[data-goi]", d => { $("thO").value = d.goi; docThem(); $("thO").focus({ preventScroll: true }); });
  addEventListener("pointerdown", e => { if (!$("thMo").hidden && !e.target.closest("#them")) moThem(false); });
  /* kéo ngang để xoay cảnh 3D */
  for (const S of [$("khung3d"), $("hero")]) S.addEventListener("pointerdown", e => { keo.id = e.pointerId; keo.x = e.clientX; keo.g = canh ? canh.goc : 0; keo.dang = keo.vua = false; });
  addEventListener("pointermove", e => { if (!canh || keo.id !== e.pointerId) return; const d = e.clientX - keo.x; if (Math.abs(d) > 7) keo.dang = true; if (keo.dang) canh.xoay(keo.g + d / (nho ? 150 : 260)); });
  const tha = e => { if (keo.id !== e.pointerId) return; keo.id = null; if (keo.dang) { keo.vua = true; setTimeout(() => { keo.vua = false; }, 60); setTimeout(() => { if (keo.id == null && canh) canh.xoay(0); }, 500); } }; addEventListener("pointerup", tha); addEventListener("pointercancel", tha);
  const hen = ms => { clearTimeout(coT); coT = setTimeout(coLai, ms); }; addEventListener("focusout", () => hen(260)); addEventListener("resize", () => hen(120)); new ResizeObserver(() => hen(120)).observe(app); giam.addEventListener("change", () => { if (canh) canh.giam = giam.matches; });
  /* phần cập nhật cao thấp theo từng việc: cảnh 3D xếp lại theo chỗ còn trống */
  let kh = 0; new ResizeObserver(() => { const h = Math.round($("khung3d").getBoundingClientRect().height); if (Math.abs(h - kh) > 3) { kh = h; veCanh(true); } }).observe($("khung3d"));
}
const keo = { id: null, x: 0, g: 0, dang: false, vua: false };

/* ───────── khởi động ───────── */
const TAG = { "nhan-vien": { vai: "nv" }, "truong-nhom": { vai: "tn" }, "truong-bo-phan": { vai: "bp" }, "giam-doc": { vai: "gd" } };
async function batDau(du) {
  du = du && du.st ? du : null; noi(); chuanBiThem(); coKhung(); if (du) { so.nap(du.so); Object.assign(nhap, du.nhap); } const t = du ? { ...du.st } : TAG[location.hash.slice(1)] || {}; for (const k of ["vai", "pv", "ky"]) if (Q.get(k)) t[k] = Q.get(k);
  st.vai = ""; dat({ vai: VAI[t.vai] ? t.vai : "nv", pv: t.pv, ky: t.ky, phong: PHONG[t.phong] ? t.phong : "", mo: t.mo, chiChon: 1 }, true); $("cho").remove(); if (du && du.go) { $("thO").value = du.go; docThem(); moThem(true); } window.MH = MH; MH.du = du; giuLai(); addEventListener("hashchange", () => { const q = TAG[location.hash.slice(1)]; if (q) dat(q); });
  import("./gop-y.js").then(m => m.batDau(MH)).catch(e => console.warn(e)); if (document.fonts) document.fonts.ready.then(() => { if (!dangGo()) ve(true); }); if (Q.get("khong3d")) return;
  try {
    const { taoCanh } = await import("./canh.js"), c = taoCanh($("san"), { giam: giam.matches, soMau: +Q.get("mau") || 0, dpr: +Q.get("dpr") || 0, khiYen: () => { document.documentElement.dataset.yen = "1"; }, khiMat: () => { canh = null; const v = $("san").querySelector("canvas"); if (v) v.remove(); veCanh(true); } });
    if (!c) return; canh = c; coKhung(); c.co(W, H); const o = $("tinh"); if (o) o.remove(); veCanh(true); if (c.cv.animate && !giam.matches) c.cv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out" }); await c.nap;
  } catch (e) { console.warn("Dùng ảnh tĩnh thay cảnh 3D", e); }
}
/* trang có bản mới thì trình xem tải lại: giữ vai đang xem, việc đã thử, chữ đang gõ và góp ý */
function giuLai() { const h = self.claude && self.claude.hot; if (h && h.snapshot) h.snapshot(() => JSON.parse(JSON.stringify({ st, so: so.xuat(), nhap, go: $("thO").value, gy: MH.gy ? MH.gy() : null }))); }
{ const h = self.claude && self.claude.hot; if (h && h.ready) h.ready(batDau); else batDau(h && h.data); }
