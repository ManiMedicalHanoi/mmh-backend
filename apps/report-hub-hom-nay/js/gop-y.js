/* GÓP Ý theo từng phần của bản mẫu.
   Góp ý lưu trên máy người xem. Người xem có quyền ghi trên trang thì góp ý lưu thêm vào sổ chung của trang; còn lại dùng nút sao chép để gửi qua Zalo hoặc email. */
const PHAN = [
  { id: "muctieu", ten: "Mục đích", h: "Việc cần làm khi mở Report Hub", p: "Màn hình này hiện ngay sau khi đăng nhập. Mỗi người thấy việc của mình trong ngày, xếp theo hạn. Quản lý có thể xem việc của nhóm, phòng ban và việc đã giao.", dat: { vai: "nv" } },
  { id: "homnay", ten: "Danh sách việc", h: "Danh sách việc hôm nay", p: "Dòng in đậm là việc cần làm, dòng dưới là Key task. Hạn ở bên phải. Việc trễ hạn đứng đầu.", dat: { vai: "nv" }, soi: "#viec" },
  { id: "nhac", ten: "Việc được nhắc", h: "Việc được nhắc", p: "Khi quản lý nhắc, việc được đưa lên trước các việc cùng ngày. Nhãn vàng ghi tên người nhắc. Lời nhắc nằm trong phần chi tiết.", dat: { vai: "nv" }, soi: '.dong-v[data-id="bc-4"]' },
  { id: "tiendo", ten: "Hình 3D và tiến độ", h: "Hình 3D và tiến độ", p: "Hình cho biết loại việc. Vòng quanh đế chia thành các phần theo số sub-task. Xanh lá là đã xong, vàng là đang làm, xanh dương là chờ duyệt, đỏ là trễ hạn, xám là chưa đến lượt.", dat: { vai: "nv", mo: "ws-2", chiChon: 1 }, soi: "#khung3d,#hero" },
  { id: "capnhat", ten: "Cập nhật việc", h: "Cập nhật ngay trên màn hình", p: "Nhập kết quả rồi bấm Hoàn thành. Người phụ trách sub-task tiếp theo sẽ thấy việc của mình. Nếu bấm nhầm, chọn Hoàn tác.", dat: { vai: "nv", mo: "ws-2" }, soi: "#phieu" },
  { id: "them", ten: "Thêm việc", h: "Thêm việc bằng một câu", p: "Ứng dụng tự điền người làm, hạn, Key task và loại việc. Bạn có thể sửa trước khi thêm.", dat: { vai: "tn" }, go: "Vy thiết kế standee khuyến mại thứ Sáu", soi: "#them" },
  { id: "tuan", ten: "Tuần này và KPI", h: "Tuần này và KPI", p: "Chọn Tuần này để xem việc theo từng ngày. Bấm vào số việc đã xong để xem lại kết quả. Bấm KPI để xem từng chỉ tiêu.", dat: { vai: "nv", ky: "tuan" }, soi: "#viec" },
  { id: "nhom", ten: "Nhóm, phòng ban", h: "Theo dõi nhóm và phòng ban", p: "Trưởng nhóm và Trưởng bộ phận thấy từng Key task, sub-task đang làm và người phụ trách. Giám đốc chọn phòng để xem Key task của phòng đó.", dat: { vai: "gd", pv: "cty" }, soi: "#viec" },
  { id: "giao", ten: "Việc đã giao", h: "Việc đã giao", p: "Các việc được xếp theo trạng thái: trễ hạn, chưa nhận, đang làm, chờ duyệt, đã xong. Chọn một việc để nhắc người làm.", dat: { vai: "gd", pv: "giao" }, soi: "#viec" },
  { id: "daydu", ten: "Report Hub đầy đủ", h: "Report Hub giữ nguyên", p: "Nút này mở lịch, báo cáo tuần, công tác, đào tạo và các mục khác. Dữ liệu vẫn được ghi vào các file Google Sheet đang dùng.", dat: { vai: "nv" }, soi: "#dayNut,#anhNg" }
];
const Y = [["dongy", "Đồng ý"], ["sua", "Cần sửa"], ["bo", "Nên bỏ"]], KL = [["lam", "Nên làm"], ["chinh", "Chỉnh thêm"], ["chua", "Chưa cần"]], KHOA = "rh_homnay_gopy_v1";
const $ = i => document.getElementById(i), E = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let nhan = [];   /* góp ý của người khác đã lưu vào trang: chỉ chủ trang đọc được */
let MH = null, G = { ten: "", kl: "", chung: "", p: {} }, i = -1, db = null, uid = "", luuT = 0, daLuu = "";
const doc = () => { try { const q = JSON.parse(localStorage.getItem(KHOA) || "null"); if (q && q.p) G = Object.assign(G, q); } catch { /* trình duyệt chặn bộ nhớ: vẫn góp ý được trong lần mở này */ } };
const luu = () => { try { localStorage.setItem(KHOA, JSON.stringify(G)); } catch { /* như trên */ } dem(); clearTimeout(luuT); luuT = setTimeout(ghiChung, 900); };
const co = q => q && (q.v || (q.t || "").trim()), nho = () => innerWidth < 860, de = matchMedia("(min-width:860px) and (max-width:1279px),(min-width:860px) and (max-height:759px)");
function dem() { const n = PHAN.filter(q => co(G.p[q.id])).length + (G.kl || G.chung ? 1 : 0); $("gopSo").hidden = !n; $("gopSo").textContent = n; }
async function ghiChung() { if (!db || !uid) return; const s = JSON.stringify(G); if (s === daLuu) return; try { await db.doc("gopy/" + uid).set({ ...JSON.parse(s), luc: new Date().toISOString() }); daLuu = s; baoLuu(true); } catch { baoLuu(false); } }
function baoLuu(ok) { const e = $("gyLuu"); if (e) { e.textContent = ok ? "Đã lưu góp ý." : "Chưa lưu được. Hãy bấm Sao chép góp ý rồi gửi qua Zalo hoặc email."; e.className = "kq" + (ok ? " ok" : ""); } }

function chu() {
  const L = ["GÓP Ý BẢN MẪU MÀN HÌNH HÔM NAY (REPORT HUB)"]; if (G.ten.trim()) L.push("Người góp ý: " + G.ten.trim()); if (G.kl) L.push("Kết luận: " + KL.find(q => q[0] === G.kl)[1]); L.push("");
  PHAN.forEach((q, n) => { const g = G.p[q.id]; if (co(g)) L.push(`${n + 1}. ${q.ten}: ${g.v ? Y.find(z => z[0] === g.v)[1] : "Có ý kiến"}${(g.t || "").trim() ? ". " + g.t.trim() : ""}`); });
  const tr = PHAN.map((q, n) => co(G.p[q.id]) ? 0 : n + 1).filter(Boolean); if (tr.length && tr.length < PHAN.length) L.push(`Chưa góp ý phần: ${tr.join(", ")}`); if (G.chung.trim()) L.push("", "Ý kiến chung: " + G.chung.trim()); return L.join("\n");
}
async function docNhan(u) {
  try {
    if (!db || !((await u.isOwner()) || false)) return; const s = await db.collection("gopy").get();
    nhan = s.docs.filter(d => d.id !== uid).map(d => d.data()).filter(x => x && (x.kl || (x.chung || "").trim() || Object.values(x.p || {}).some(co)));
    if (nhan.length && !$("gy").hidden && (i === -2 || i >= PHAN.length)) ve();
  } catch { /* không đọc được thì thôi, phần góp ý của mình vẫn dùng bình thường */ }
}
const nhanCua = x => `<li><b>${E((x.ten || "").trim() || "Chưa ghi tên")}</b><span>${E((KL.find(q => q[0] === x.kl) || ["", ""])[1])}</span>${(x.chung || "").trim() ? `<em>${E(x.chung)}</em>` : ""}${PHAN.map((q, n) => { const g = (x.p || {})[q.id]; return co(g) ? `<em>${n + 1}. ${E(q.ten)}: ${E([(Y.find(z => z[0] === g.v) || ["", ""])[1], String(g.t || "").trim()].filter(Boolean).join(". "))}</em>` : ""; }).join("")}</li>`;
const daNhan = () => nhan.length ? `<h3>Góp ý đã nhận: ${nhan.length} người</h3><ul class="tong">${nhan.map(nhanCua).join("")}</ul>` : "";
const cs = (L, v, d) => `<div class="cs">${L.map(([k, t]) => `<button type="button" data-${d}="${k}" aria-pressed="${v === k}">${t}</button>`).join("")}</div>`;
function ve() {
  const e = $("gy"), n = PHAN.length; if (i >= n) return veGui(); if (i === -2) return veTat(); const q = PHAN[i], g = G.p[q.id] || {};
  e.innerHTML = `<div class="gy-than"><div class="gy-so"><span>Phần ${i + 1}/${n}</span><span><button type="button" data-tat>Xem tất cả</button></span></div><h2>${E(q.h)}</h2><p>${E(q.p)}</p></div>
    <div class="y ghim"><b>Góp ý</b>${cs(Y, g.v, "y")}<textarea id="gyT" rows="${nho() ? 1 : 2}" placeholder="Cần sửa gì" aria-label="Ý kiến về phần ${E(q.ten)}">${E(g.t || "")}</textarea></div>
    <div class="gy-chan"><button type="button" class="phu-nut" data-di="-1">${i ? "Trước" : "Đóng"}</button><button type="button" class="chinh" data-di="1">${i + 1 < n ? "Tiếp theo" : "Gửi góp ý"}</button></div>`;
}
function veTat() { $("gy").innerHTML = `<div class="gy-than"><div class="gy-so"><span>${PHAN.length} phần</span><button type="button" data-dong>Đóng</button></div>${daNhan()}<h2>Các phần góp ý</h2><ul class="tong">${PHAN.map((q, n) => { const g = G.p[q.id]; return `<li><button type="button" data-phan="${n}" style="min-height:32px;text-align:left"><b>${n + 1}. ${E(q.ten)}</b></button><span>${g && g.v ? Y.find(z => z[0] === g.v)[1] : co(g) ? "Có ý kiến" : ""}</span></li>`; }).join("")}</ul></div><div class="gy-chan"><button type="button" class="chinh" data-gui>Gửi góp ý</button></div>`; }
function veGui() {
  const L = PHAN.map((q, n) => [q, n, G.p[q.id]]).filter(q => co(q[2]));
  $("gy").innerHTML = `<div class="gy-than"><div class="gy-so"><span></span><button type="button" data-tat>Xem tất cả</button></div><h2>Gửi góp ý</h2><div class="y"><b>Kết luận chung</b>${cs(KL, G.kl, "kl")}<textarea id="gyC" rows="3" placeholder="Ý kiến chung" aria-label="Ý kiến chung">${E(G.chung)}</textarea><label>Người góp ý<input id="gyN" type="text" value="${E(G.ten)}" autocomplete="name"></label></div>
    ${L.length ? `<ul class="tong">${L.map(([q, n, g]) => `<li><b>${n + 1}. ${E(q.ten)}</b><span>${g.v ? Y.find(z => z[0] === g.v)[1] : ""}</span>${(g.t || "").trim() ? `<em>${E(g.t)}</em>` : ""}</li>`).join("")}</ul>` : `<p>Chưa có góp ý cho từng phần.</p>`}
    <p class="kq" id="gyLuu">${db ? "Góp ý tự lưu khi nhập." : "Góp ý mới lưu trên máy này. Sao chép rồi gửi qua Zalo hoặc email."}</p><textarea id="gyV" rows="4" readonly hidden style="width:100%;margin-top:10px;border:1.5px solid #c5d3dc;border-radius:10px;padding:10px 12px;font-size:15px"></textarea>${daNhan()}</div>
    <div class="gy-chan"><button type="button" class="phu-nut" data-di="-1">Trước</button><button type="button" class="chinh" data-chep>Sao chép góp ý</button></div>`;
}
/* đưa màn hình về đúng trạng thái của phần đang giải thích rồi khoanh vùng */
let soiT = 0; const boGo = () => { const o = $("thO"); if (PHAN.some(q => q.go && q.go === o.value)) { o.value = ""; o.dispatchEvent(new Event("input", { bubbles: true })); } };
function chieu() {
  const q = PHAN[i], app = $("app"); $("soi").hidden = true; app.style.transform = ""; if (!q) { return; } const lap = () => { boGo(); MH.dat({ pv: "toi", ky: "ngay", mo: "", ...q.dat, ...(nho() ? { chiChon: 0 } : {}) }, true); if (q.go) { MH.moThem(true); $("thO").value = q.go; $("thO").dispatchEvent(new Event("input", { bubbles: true })); } };
  clearTimeout(soiT); soiT = setTimeout(() => { lap(); soiT = setTimeout(khoanh, 420); }, 60);
}
function khoanh() {
  const q = PHAN[i], s = $("soi"), app = $("app"); if (!q || !q.soi || $("gy").hidden) { s.hidden = true; $("gy").classList.remove("trai"); return; } const e = [...document.querySelectorAll(q.soi)].find(z => z.getClientRects().length && z.getBoundingClientRect().width > 0 && getComputedStyle(z).visibility !== "hidden"); if (!e) { s.hidden = true; return; }
  let r = e.getBoundingClientRect(); const tr = 52; $("gy").classList.toggle("trai", de.matches && r.right > innerWidth - $("gy").offsetWidth); if (q.gom) { const L = [r, ...[...document.querySelectorAll(q.gom)].map(z => z.getBoundingClientRect())], x0 = Math.min(...L.map(z => z.left)), y0 = Math.min(...L.map(z => z.top)); r = { left: x0, top: y0, width: Math.max(...L.map(z => z.right)) - x0, height: Math.max(...L.map(z => z.bottom)) - y0 }; } if (nho()) { const d = $("gy").getBoundingClientRect().top, vung = d - tr, can = r.height > vung - 20 ? r.top - tr - 14 : r.top + r.height / 2 - (tr + vung / 2), toi = Math.max(0, app.getBoundingClientRect().bottom - d); const dy = Math.min(toi, Math.max(0, can)); app.style.transform = `translateY(${-dy}px)`; r = { left: r.left, top: r.top - dy, width: r.width, height: r.height }; }
  const p = 6, x = Math.max(4, r.left - p), y = Math.max(tr + 4, r.top - p), x1 = Math.min(innerWidth - 4, r.left + r.width + p), y1 = r.top + r.height + p; Object.assign(s.style, { left: x + "px", top: y + "px", width: x1 - x + "px", height: y1 - y + "px" }); s.hidden = false;
}
function mo(n = 0) { i = n; $("gy").hidden = false; $("gopNut").setAttribute("aria-pressed", "true"); ve(); chieu(); const t = $("gy").querySelector(".gy-than"); if (t) t.scrollTop = 0; $("moDau") && $("moDau").remove(); }
function dong() { $("gy").hidden = true; $("soi").hidden = true; $("app").style.transform = ""; $("gopNut").setAttribute("aria-pressed", "false"); boGo(); MH.moThem(false); MH.dongCT(); }
async function chep(b) {
  const t = chu(), v = $("gyV"), k = $("gyLuu"); let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch { ok = false; } v.value = t; v.hidden = false; if (!ok) { v.focus(); v.select(); try { ok = document.execCommand("copy"); } catch { ok = false; } } k.textContent = ok ? "Đã sao chép. Dán vào Zalo hoặc email để gửi." : "Không sao chép tự động được. Nhấn giữ khung chữ bên dưới để chép."; k.className = "kq" + (ok ? " ok" : ""); if (ok) b.textContent = "Đã sao chép"; k.scrollIntoView({ block: "nearest" }); ghiChung();
}
export function batDau(m) {
  MH = m; doc(); const cu = m.du && m.du.gy; if (cu && cu.g && cu.g.p) G = Object.assign(G, cu.g); m.gy = () => ({ g: G, i: $("gy").hidden ? -1 : i }); dem(); const g = $("gy");
  $("gopNut").onclick = () => { if (!g.hidden) dong(); else mo(0); };
  g.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset; if (d.di) { const n = i + +d.di; if (n < 0) return dong(); if (i < 0) return mo(0); return mo(n); } if ("tat" in d) { i = -2; $("soi").hidden = true; return ve(); } if ("dong" in d) return dong(); if ("gui" in d) return mo(PHAN.length); if (d.phan) return mo(+d.phan); if ("chep" in d) return chep(b);
    if (d.y) { const q = G.p[PHAN[i].id] = G.p[PHAN[i].id] || {}; q.v = q.v === d.y ? "" : d.y; b.parentNode.querySelectorAll("button").forEach(z => z.setAttribute("aria-pressed", z.dataset.y === q.v)); luu(); } if (d.kl) { G.kl = G.kl === d.kl ? "" : d.kl; b.parentNode.querySelectorAll("button").forEach(z => z.setAttribute("aria-pressed", z.dataset.kl === G.kl)); luu(); } });
  g.addEventListener("input", e => { const t = e.target; if (t.id === "gyT") { const q = G.p[PHAN[i].id] = G.p[PHAN[i].id] || {}; q.t = t.value; luu(); } else if (t.id === "gyC") { G.chung = t.value; luu(); } else if (t.id === "gyN") { G.ten = t.value; luu(); } });
  addEventListener("resize", () => { clearTimeout(soiT); soiT = setTimeout(khoanh, 500); }); addEventListener("keydown", e => { if (e.key === "Escape" && !g.hidden) dong(); });
  /* lời mở đầu, một lần trên mỗi máy */
  let da = false; try { da = !!localStorage.getItem(KHOA + "_mo"); } catch { da = false; } if (cu && cu.i !== -1) { if (cu.i === -2) { mo(0); i = -2; ve(); } else mo(Math.min(cu.i, PHAN.length)); } else if (location.hash === "#gop-y") mo(0); else if (!cu && !da && !new URLSearchParams(location.search).get("vai")) { const d = document.createElement("div"); d.className = "mo-dau"; d.id = "moDau"; d.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="mdT"><h2 id="mdT">Màn hình Hôm nay</h2><p>Bản mẫu màn hình đầu tiên của Report Hub. Chọn vai trò ở thanh trên cùng để xem màn hình của Nhân viên, Trưởng nhóm, Trưởng bộ phận hoặc Giám đốc.</p><p>Tên người và số liệu chỉ dùng để minh hoạ.</p><div class="nut"><button type="button" class="chinh" data-m="thu">Dùng thử</button><button type="button" class="phu-nut" data-m="xem">Xem từng phần</button></div></div>`; $("app").append(d); d.onclick = e => { const b = e.target.closest("[data-m]"); if (!b && e.target !== d) return; try { localStorage.setItem(KHOA + "_mo", "1"); } catch { /* bỏ qua */ } d.remove(); if (b && b.dataset.m === "xem") mo(0); }; if (navigator.userActivation && navigator.userActivation.hasBeenActive) d.querySelector(".chinh").focus({ preventScroll: true }); }
  /* sổ góp ý chung của trang: chỉ có khi người xem đã đăng nhập và được quyền ghi */
  const c = self.claude; if (c && c.use) Promise.all([c.use("db"), c.use("user")]).then(async ([a, u]) => { if (!a || !u) return; uid = await u.id(); if (!uid) return; const s = await a.doc("gopy/" + uid).get().catch(() => null); if (s && s.exists) { const x = s.data(), trong = !G.kl && !G.chung && !Object.values(G.p).some(co); if (trong && x && x.p) { G = Object.assign(G, JSON.parse(JSON.stringify({ ten: x.ten || "", kl: x.kl || "", chung: x.chung || "", p: x.p }))); dem(); if (!g.hidden) ve(); } } db = a; docNhan(u); if (!g.hidden && i >= PHAN.length) ve(); if (Object.values(G.p).some(co) || G.kl || G.chung) ghiChung(); }).catch(() => {});
}
export { chu, PHAN };
