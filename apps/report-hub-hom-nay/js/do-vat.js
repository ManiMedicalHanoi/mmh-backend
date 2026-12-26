/* ĐỒ VẬT THEO LOẠI VIỆC: mỗi loại việc là một cảnh nhỏ đặt trên đế tròn (bán kính R mét), nhìn là biết việc gì.
   Hình in trên màn chiếu, điện thoại, báo cáo… là tệp trong img/; bản nối thật sẽ thay bằng ảnh thật của sự kiện, buổi đào tạo. */
import * as T from "../lib3/three.module.min.js";
import { hop, tru, xoay, ong, thang, gop, doi, met, gheTiec, gianHop, denSK, loa, tuiDay, mayTinh, bucNoi, deCuon, chau, coc } from "./do-that.js";
import { MAU } from "./mau-bo.js";

export const R = 1.7;
const PI = Math.PI, S = Math.sin, C = Math.cos;

/* chữ nhật bo góc, toạ độ ảnh 0…1 */
const khung = (w, h, r) => { const s = new T.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s; };
const tam = (w, h, r = 0) => { const g = r ? new T.ShapeGeometry(khung(w, h, r), 8) : new T.PlaneGeometry(w, h); if (r) { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); } return g; };
const khoi = (sh, d, b = .012, n = 3) => met(new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: n, curveSegments: 14 }));
const sao = r => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, q = i % 2 ? r * .46 : r; i ? s.lineTo(C(a) * q, S(a) * q) : s.moveTo(C(a) * q, S(a) * q); } s.closePath(); return s; };
/* tường cong phía sau: cao h, ôm góc a (rad) */
const tuong = (h, a, r = 1.56, d = .06) => gop([met(new T.LatheGeometry([[r, 0], [r + d, 0], [r + d, h], [r, h], [r, 0]].map(q => new T.Vector2(...q)), 56, PI - a / 2, a)), ...[-1, 1].map(e => doi(tru(d / 2, d / 2, h, 12), S(PI + e * a / 2) * (r + d / 2), h / 2, C(PI + e * a / 2) * (r + d / 2)))]);
/* làm mượt mặt cong của hình dựng bằng phép đùn: các mặt kề nhau lệch dưới 40 độ thì dùng chung hướng sáng */
const muot = (g, goc = .76) => { const p = g.attributes.position, n = p.count, F = [], M1 = new Map(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(); for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); const f = b.clone().cross(c); f.dt = f.length(); f.u = f.clone().normalize(); F.push(f); for (let j = 0; j < 3; j++) { const k = [p.getX(i + j), p.getY(i + j), p.getZ(i + j)].map(q => Math.round(q * 2e3)).join(); if (!M1.has(k)) M1.set(k, []); M1.get(k).push(F.length - 1); } } const N = g.attributes.normal, d = new T.Vector3(); for (let i = 0; i < n; i++) { const f = F[Math.floor(i / 3)], k = [p.getX(i), p.getY(i), p.getZ(i)].map(q => Math.round(q * 2e3)).join(); d.set(0, 0, 0); for (const j of M1.get(k)) if (F[j].u.dot(f.u) > goc) d.add(F[j]); d.normalize(); N.setXYZ(i, d.x, d.y, d.z); } return g; };
const giai = s => { const b = atob(s), d = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) d[i] = b.charCodeAt(i); return d.buffer; };

export function khoDo(khiCoAnh = () => {}) {
  const TL = new T.TextureLoader(), ANH = new Map(); let cho = 0;
  const anh = (n, lap) => { const k = n + (lap || ""); if (!ANH.has(k)) { cho++; const t = TL.load(`img/${n}.webp`, () => { cho--; khiCoAnh(); }, undefined, () => { cho--; khiCoAnh(); }); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (lap) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.setScalar(lap); } ANH.set(k, t); } return ANH.get(k); };
  const v = (c, r = .7, m = 0, o) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
  const M = {
    de: v("#efebe4", .62), trang: v("#f6f4f0", .6), kem: v("#eadfcb", .8), giay: v("#fbfaf7", .85), xanhnhat: v("#bdd2e2", .75), thepx: v("#5a84a6", .55), navy: v("#2c4a5e", .55), dam: v("#1a2b37", .5), den: v("#17191c", .42), nhung: v("#22282e", .95),
    vang: v("#f7cf12", .42), vangm: v("#c9ad7b", .36, .75), xu: v("#e2b23a", .3, .8), bac: v("#c9ced3", .32, .85), thep: v("#8d959c", .38, .7), do: v("#b8432e", .55), kinh: v("#9fc4dc", .08, .1, { emissive: "#6fa3c4", emissiveIntensity: .35 }), kinhtoi: v("#1b2b38", .12, .2),
    go: v("#ffffff", .5, 0, { map: anh("cl-go", 1.2) }), san: v("#ffffff", .52, 0, { map: anh("cl-san", .75) }), tham: v("#93a9ba", .98, 0, { map: anh("cl-tham", 2.2) }), thamx: v("#54748c", .98, 0, { map: anh("cl-tham", 2.2) }), betong: v("#c9ccce", .85), vai: v("#e7e1d6", .95), vaix: v("#4f7898", .95), vaidam: v("#33556d", .95),
    sang: v("#000", 1, 0, { emissive: "#fff3d8", emissiveIntensity: 1.6 }), sangtr: v("#000", 1, 0, { emissive: "#ffffff", emissiveIntensity: 1.05 }), thungg: v("#ffffff", .85, 0, { map: anh("cl-thung") }), cay: v("#ffffff", .55, 0, { map: anh("cl-cay2"), alphaTest: .45, side: T.DoubleSide }), dat: v("#4b3a2c", 1), carton: v("#c79c68", .9)
  };
  M.thungg.map.flipY = false; M.cay.map.flipY = false;
  const mAnh = new Map(), vatAnh = (n, sang) => { const k = n + (sang ? "+" : ""); if (!mAnh.has(k)) mAnh.set(k, sang ? v("#000", .35, 0, { emissive: "#ffffff", emissiveMap: anh(n), emissiveIntensity: sang }) : v("#ffffff", .55, 0, { map: anh(n) })); return mAnh.get(k); };

  /* mô hình gốm: thùng các tông, chậu cây */
  const hinhMau = {}; const mau = k => { if (hinhMau[k]) return hinhMau[k]; const e = MAU[k].p[0], b = giai(e.b); let o = 0; const p = new Int16Array(b, o, e.nv * 4); o += e.nv * 8; const u = new Int16Array(b, o, e.nv * 2); o += e.nv * 4; const n = new Int8Array(b, o, e.nv * 4); o += e.nv * 4; const ix = new Uint16Array(b, o, e.ni), P = new Float32Array(e.nv * 3), N = new Float32Array(e.nv * 3), U = new Float32Array(e.nv * 2); for (let i = 0; i < e.nv; i++) { for (let j = 0; j < 3; j++) { P[i * 3 + j] = p[i * 4 + j] / 32000 * e.k; N[i * 3 + j] = n[i * 4 + j] / 127; } U[i * 2] = u[i * 2] / 4096; U[i * 2 + 1] = u[i * 2 + 1] / 4096; } const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); g.setAttribute("uv", new T.BufferAttribute(U, 2)); g.setIndex(new T.BufferAttribute(ix, 1)); return hinhMau[k] = g; };

  /* bộ gom: cùng vật liệu thì nhập làm một hình cho nhẹ */
  function bo() {
    const L = new Map(), G = new T.Group();
    const b = (g, m, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) => { doi(g, x, y, z, rx, ry, rz, s); if (!L.has(m)) L.set(m, []); L.get(m).push(g); return b; };
    /* hình in: w × h mét; sang > 0 là màn phát sáng */
    b.anh = (n, w, h, x, y, z, ry = 0, rx = 0, sang = 0, r = 0) => { const q = new T.Mesh(tam(w, h, r), vatAnh(n, sang)); q.position.set(x, y, z); q.rotation.set(rx, ry, 0, "YXZ"); q.receiveShadow = !sang; G.add(q); return b; };
    b.nhom = (x, y, z, ry, f, s = 1, rx = 0) => { const c = bo(); f(c); const g = c.xong(); g.position.set(x, y, z); g.rotation.set(rx, ry, 0, "YXZ"); g.scale.setScalar(s); G.add(g); return b; };
    b.xong = () => { for (const [m, A] of L) { const q = new T.Mesh(A.length > 1 ? gop(A) : A[0], m); q.castShadow = q.receiveShadow = true; G.add(q); } return G; };
    return b;
  }
  const cay = (b, x, z, s = 1) => { b(chau(.2, .34), M.trang, x, 0, z, 0, 0, 0, s); b(tru(.17, .17, .02, 24), M.dat, x, .3 * s, z, 0, 0, 0, s); b(mau("cay2").clone(), M.cay, x, .28 * s, z, x * 3, 0, 0, s * .92); };
  let gheMau = null; const ghe = (b, x, z, ry, m = M.vai, y = 0, s = 1) => { if (!gheMau) { gheMau = gheTiec(); muot(gheMau.nem); } const g = { nem: gheMau.nem.clone(), chan: gheMau.chan.clone() }; b(g.nem, m, x, y, z, ry, 0, 0, s); b(g.chan, M.vangm, x, y, z, ry, 0, 0, s); };
  const lap = (b, x, y, z, ry, s = 1.15, hinh) => b.nhom(x, y, z, ry, q => { const m = mayTinh(); q(m.than, M.bac); q(m.phim, M.den); if (hinh) q.anh(hinh, .302, .192, 0, .119, -.1372, 0, -.28, .95); else q(m.man, M.kinhtoi); }, s);
  const banDai = (b, x, z, w, d, ry = 0, m = M.go) => b.nhom(x, 0, z, ry, q => { q(hop(w, .035, d, .012, 2), m, 0, .74, 0); [-1, 1].forEach(e => [-1, 1].forEach(f => q(thang([e * (w / 2 - .06), 0, f * (d / 2 - .06)], [e * (w / 2 - .06), .725, f * (d / 2 - .06)], .017, 10), M.den))); });
  const logo = (b, x, y, z, w, ry = 0, rx = 0) => b.anh("nh-thung", w, w * .3125, x, y, z, ry, rx);

  const D = {
    /* sự kiện: sân khấu, màn LED, giàn đèn, hàng ghế */
    sukien(b, a) {
      b.san = M.san; const z0 = -.98;
      b(hop(2.36, .2, .92, .015), M.nhung, 0, .1, z0 + .12); b(hop(2.38, .018, .025, .006), M.bac, 0, .196, z0 + .585);
      b(hop(2.02, 1.05, .07, .012), M.den, 0, 1.3, z0 - .13); b.anh(a || "kv-composite", 1.94, .97, 0, 1.3, z0 - .09, 0, 0, .98);
      [-1.13, 1.13].forEach(x => { b(doi(gianHop(2.12, .15), 0, 0, 0, 0, 0, PI / 2), M.bac, x, 1.06, z0 - .16); b(hop(.34, .03, .34, .01), M.den, x, .015, z0 - .16); }); b(gianHop(2.5, .15), M.bac, 0, 2.12, z0 - .16);
      [-.72, 0, .72].forEach(x => { b(denSK(), M.den, x, 1.93, z0 + .05, 0, -.55, 0, .82); b(tru(.075, .075, .01, 20), M.sang, x, 1.865, z0 + .092, 0, -.55); });
      const L = [-1.36, 1.36]; L.forEach(x => { const l = loa(); b(l.thung, M.den, x, 0, -.36, x > 0 ? -.35 : .35, 0, 0, .82); b(l.luoi, M.dam, x, 0, -.36, x > 0 ? -.35 : .35, 0, 0, .82); });
      const p = bucNoi(); b(p.than, M.navy, .8, .2, z0 + .3, -.2, 0, 0, .8); b(p.mat, M.go, .8, .2, z0 + .3, -.2, 0, 0, .8); b(p.mic, M.den, .8, .2, z0 + .3, -.2, 0, 0, .8); b.anh("nh-thung", .3, .1875, .762, .72, z0 + .47, -.2);
      [.02, .6].forEach((z, i) => [-.84, -.28, .28, .84].forEach(x => ghe(b, x, z, PI, i ? M.vaix : M.vaix)));
    },
    /* đào tạo: màn chiếu, hai bàn học, máy tính, chậu cây */
    daotao(b, a) {
      b.san = M.san; b(tuong(2.02, 2.35), M.kem); b(hop(2.0, 1.16, .05, .02), M.trang, 0, 1.24, -1.16); b.anh(a || "sl-jizai", 1.9, 1.069, 0, 1.24, -1.13, 0, 0, .95);
      [-.66, .66].forEach((x, i) => { banDai(b, x, .02, 1.08, .5); lap(b, x - .26, .758, .03, PI, 1.05); lap(b, x + .27, .758, .03, PI, 1.05); b(hop(.21, .008, .29, .003), M.giay, x, .762, .02, .1); [-.27, .27].forEach(e => ghe(b, x + e, .5, PI, M.vaidam)); });
      cay(b, -1.22, -.72, .95);
    },
    /* bài đăng: điện thoại lớn, đèn vòng, hộp sản phẩm */
    baidang(b, a) {
      b.san = M.trang; b(tuong(1.32, 2.2), M.xanhnhat);
      b.nhom(.02, .05, -.42, -.16, q => { q(khoi(khung(1.02, 2.08, .14), .07, .02, 4), M.den, 0, 1.06, -.05); q.anh(a || "dt-baidang", .96, 1.98, 0, 1.06, .046, 0, 0, .96, .1); q(hop(.26, .055, .012, .005, 2), M.den, 0, 1.99, .05); q(hop(.02, .2, .05, .008), M.bac, .535, 1.45, -.01); }, 1, -.07);
      b.nhom(-1.12, 0, .06, .5, q => { q(new T.TorusGeometry(.3, .036, 14, 56), M.sangtr, 0, 1.42, 0); q(new T.TorusGeometry(.3, .043, 14, 56), M.den, 0, 1.42, -.018); q(thang([0, .55, -.02], [0, 1.12, -.02], .014, 10), M.den); [0, 2.1, 4.2].forEach(t => q(thang([0, .6, -.02], [S(t) * .3, .012, C(t) * .3 - .02], .012, 8), M.den)); });
      b(tru(.27, .27, .5, 44), M.trang, 1.05, .25, .1); b.nhom(1.05, .5, .1, -.42, q => { q(hop(.4, .3, .12, .008), M.den, 0, .152, 0); q.anh("hop-nano", .392, .294, 0, .152, .0615); });
    },
    /* ấn phẩm: standee, poster trên giá, bàn duyệt mẫu in */
    anpham(b, a) {
      a = a || "mau-poster-2"; b.san = M.san; b.nhom(-.62, 0, -.5, .22, q => { q(deCuon(.84), M.bac); q(hop(.85, 2.0, .008, .003), M.trang, 0, 1.08, 0); q.anh(a.replace("poster", "standee"), .835, 1.96, 0, 1.08, .006); });
      b.nhom(.62, 0, -.52, -.24, q => { const w = .92, h = 1.3; [-1, 1].forEach(e => q(thang([e * .34, 0, .18], [e * .1, 2.02, -.08], .02, 8), M.go)); q(thang([0, 0, -.55], [0, 1.9, -.07], .02, 8), M.go); q(hop(1.0, .04, .07, .01), M.go, 0, .52, .13); q.nhom(0, 1.19, .085, 0, k => { k(hop(w, h, .022, .005), M.trang); k.anh(a, w - .03, h - .03, 0, 0, .013); }, 1, -.115); });
      banDai(b, .1, .62, 1.3, .52, 0, M.trang); b.anh("mau-flyer-1", .3, .42, -.32, .763, .6, .25, -PI / 2); b.anh("mau-flyer-1", .3, .42, .02, .764, .63, -.12, -PI / 2);
      ["#2c4a5e", "#5a84a6", "#bcd4e6", "#ffe100", "#c0452f"].forEach((c, i) => b(hop(.07, .006, .34, .002), v(c, .6), .46 + i * .012, .764 + i * .006, .6, -.5 + i * .26));
    },
    /* báo cáo: tập báo cáo lớn, cột số liệu */
    baocao(b, a) {
      b.san = M.trang; b.nhom(-.2, .02, -.42, .14, q => { q(hop(1.28, 1.8, .03, .012), M.xanhnhat, .1, .92, -.09, 0, 0, -.045); q(hop(1.28, 1.8, .03, .012), M.giay, .04, .92, -.045, 0, 0, -.018); q(hop(1.28, 1.8, .03, .012), M.giay, 0, .92, 0); q.anh(a || "bc-thang", 1.25, 1.764, 0, .92, .017); q(hop(.42, .13, .16, .02), M.den, 0, 1.8, -.03); [-1, 1].forEach(e => q(ong([[-.12, 1.86, e * .07 - .03], [-.13, 2.02, e * .1 - .03], [0, 2.1, e * .11 - .03], [.13, 2.02, e * .1 - .03], [.12, 1.86, e * .07 - .03]], .011, 20, 6), M.bac)); q(hop(1.0, .05, .5, .02), M.navy, .04, .0, -.03); }, 1, -.07);
      [[.42, M.xanhnhat], [.62, M.thepx], [.86, M.navy], [1.2, M.vang]].forEach(([h, m], i) => b(hop(.19, h, .19, .016), m, .74 + i * .22, h / 2, .28 - i * .17));
      b(hop(.62, .05, .46, .014), M.navy, .1, .025, .86, -.16); b(hop(.56, .035, .41, .006), M.giay, .1, .067, .86, -.16); b(hop(.62, .02, .46, .01), M.thepx, .1, .095, .86, -.12); b(tru(.011, .011, .34, 10), M.vang, .12, .118, .87, .5, 0, PI / 2);
    },
    /* công tác: bảng giờ bay, va li */
    congtac(b, a) {
      b.san = M.betong; b(tuong(2.05, 2.3), M.navy); b(hop(2.04, 1.14, .07, .015), M.den, 0, 1.28, -1.16); b.anh(a || "bang-bay", 1.96, 1.045, 0, 1.28, -1.122, 0, 0, 1);
      const va = (x, z, ry, s, m, c) => b.nhom(x, 0, z, ry, q => { q(hop(.6, .86, .3, .07, 5), m, 0, .51, 0); for (let i = 0; i < 6; i++) q(hop(.045, .7, .322, .02, 3), m, -.215 + i * .086, .51, 0); q(hop(.612, .02, .312, .008), c, 0, .51, 0); [-1, 1].forEach(e => { [-1, 1].forEach(f => q(tru(.038, .038, .03, 16), M.den, e * .22, .04, f * .1, 0, 0, PI / 2)); q(thang([e * .13, .92, -.08], [e * .13, 1.24, -.08], .011, 8), M.bac); }); q(hop(.32, .035, .04, .014, 3), M.den, 0, 1.255, -.08); q(hop(.2, .03, .05, .012, 3), M.den, 0, .955, .04); }, s);
      va(-.42, .1, .42, 1.18, M.vang, M.den); va(.42, .28, -.25, .84, M.thepx, M.den); cay(b, 1.16, -.52, .95);
    },
    /* họp: bàn tròn, bốn ghế, màn hình */
    hop(b, a) {
      b.san = M.thamx; b(tuong(1.98, 2.2), M.kem); b(hop(1.78, 1.02, .055, .015), M.den, 0, 1.24, -1.2); b.anh(a || "sl-hop", 1.7, .956, 0, 1.24, -1.168, 0, 0, .95);
      const z = .06; b(tru(.7, .7, .04, 60), M.go, 0, .74, z); b(tru(.05, .05, .7, 18), M.den, 0, .37, z); b(tru(.36, .38, .025, 40), M.den, 0, .0125, z);
      [[-.72, -.36, 1.0], [.72, -.36, -1.0], [-.74, .52, 2.2], [.74, .52, -2.2]].forEach(([x, zz, r]) => ghe(b, x * 1.12, z + zz, r, M.vaix));
      lap(b, -.2, .76, z - .12, .6, 1.05); b(hop(.21, .008, .29, .003), M.giay, .24, .764, z + .1, -.4); [[.02, .34], [.42, -.22]].forEach(([x, q]) => { b(tru(.036, .028, .08, 18), M.trang, x, .8, z + q); });
    },
    /* đơn hàng, kho: kệ hàng, thùng trên pa lét */
    khohang(b) {
      b.san = M.betong; const th = (x, y, z, ry = 0, s = 1) => b(mau("thung").clone(), M.thungg, x, y, z, ry, 0, 0, s), nh = (x, y, z, ry = 0, s = 1) => b.anh("nh-thung", .24 * s, .15 * s, x + S(ry) * .197 * s, y + .15 * s, z + C(ry) * .197 * s, ry);
      [-1.06, 0, 1.06].forEach(x => [-1.26, -.82].forEach(z => b(hop(.05, 2.0, .05, .006), M.navy, x, 1, z))); [.42, 1.06, 1.7].forEach(y => { [-1.26, -.82].forEach(z => b(hop(2.14, .07, .035, .006), M.vang, 0, y, z)); b(hop(2.1, .02, .46, .004), M.thep, 0, y + .035, -1.04); });
      [[-.78, .47], [-.27, .47], [.3, .47], [.82, .47], [-.8, 1.11], [-.28, 1.11], [.78, 1.11], [.27, 1.75], [.8, 1.75]].forEach(([x, y], i) => { th(x, y, -1.03, (i % 3 - 1) * .05); if (i % 2 === 0) nh(x, y, -1.03, (i % 3 - 1) * .05); });
      b.nhom(-.12, 0, .22, .16, q => { for (let i = 0; i < 6; i++) q(hop(1.24, .022, .12, .004), M.carton, 0, .132, -.4 + i * .16); [-.55, 0, .55].forEach(x => q(hop(.1, .1, .94, .005), M.carton, x, .07, 0)); for (let i = 0; i < 4; i++) q(hop(1.24, .018, .09, .004), M.carton, 0, .01, -.38 + i * .25); });
      const c = [[-.4, .145, -.06], [.17, .145, -.14], [-.33, .145, .42], [.24, .145, .34], [-.36, .487, .12], [.2, .487, .08], [-.08, .83, .12]]; c.forEach(([x, y, z], i) => { const r = .16 + (i % 2 ? .06 : -.05); th(x, y, z, r); if (i > 1) nh(x, y, z, r, 1.05); });
      th(1.08, 0, .34, -.4, 1.05); nh(1.08, 0, .34, -.4, 1.05); th(1.1, .36, .32, -.2, .95);
    },
    /* hồ sơ thầu, pháp lý: các cặp hồ sơ lớn, con dấu */
    hoso(b) {
      b.san = M.trang; const cap = (x, z, ry, m, nh, h = 1.52, w = .4, ng = 0) => b.nhom(x, 0, z, ry, q => { q(hop(w, h, 1.06, .035, 4), m, 0, h / 2, 0, 0, 0, ng); q(hop(w - .07, h - .07, 1.04, .01), M.giay, 0, h / 2 + .012, .012, 0, 0, ng); q.nhom(0, h / 2, .5355, 0, k => k.anh(nh, w * .62, w * .62 * 2.667, 0, h * .13, 0)); q(new T.TorusGeometry(.055, .013, 10, 30), M.bac, 0, h * .14, .534); q(tru(.05, .05, .004, 24), M.den, 0, h * .14, .5335, 0, PI / 2); });
      cap(-.86, -.42, .1, M.navy, "hs-thau"); cap(-.42, -.46, .06, M.vang, "hs-kythuat", 1.62); cap(.02, -.44, .02, M.thepx, "hs-phaply"); cap(.5, -.42, -.05, M.dam, "hs-thau", 1.44);
      b(hop(.86, .03, 1.16, .008), M.giay, .92, .015, .34, -.3); b.anh("hd-chungtu", .8, 1.1, .92, .032, .34, -.3, -PI / 2);
      b.nhom(.98, .03, .42, -.3, q => { q(xoay([[0, .74], [.07, .73], [.115, .67], [.12, .6], [.08, .5], [.055, .38], [.06, .27], [.15, .21], [.19, .18], [.19, .12], [0, .12]], 36), M.go); q(tru(.2, .2, .1, 40), M.den, 0, .07, 0); q(tru(.185, .185, .025, 40), M.do, 0, .012, 0); });
    },
    /* dữ liệu, phần mềm: máy tính lớn */
    dulieu(b, a) {
      b.san = M.trang; b(tuong(1.0, 2.0), M.thepx); b.nhom(0, .02, .1, 0, q => { const m = mayTinh(); q(m.than, M.bac); q(doi(hop(.31, .2, .004, .003), 0, .1185, -.1392, -.28), M.den); q.anh(a || "mt-solieu", .3, .191, 0, .119, -.1366, 0, -.28, .96); for (let i = 0; i < 4; i++) for (let j = 0; j < 12; j++) q(hop(.0185, .004, .018, .0015, 1), M.den, -.1265 + j * .023, .0165, -.082 + i * .0225); q(hop(.09, .002, .052, .001), M.thep, 0, .0152, .058); }, 6.3);
      b(xoay([[0, 0], [.13, 0], [.135, .04], [.1, .1], [0, .12]], 30), M.trang, 1.22, 0, .82, 0, 0, 0, 1);
    },
    /* khảo sát: máy tính bảng lớn, năm sao, túi quà */
    khaosat(b, a) {
      b.san = M.trang; b(tuong(1.15, 2.0), M.xanhnhat); b.nhom(-.1, .16, -.36, .12, q => { q(khoi(khung(1.24, 1.72, .1), .05, .018, 4), M.den, 0, .92, -.03); q.anh(a || "kh-khaosat", 1.17, 1.633, 0, .92, .04, 0, 0, .96, .05); q(hop(.9, .06, .62, .025, 3), M.bac, 0, -.13, -.12); q(hop(.26, .7, .07, .02, 3), M.bac, 0, .2, -.19, 0, .22); }, 1, -.1);
      for (let i = 0; i < 5; i++) b(khoi(sao(.17), .05, .012), i < 4 ? M.vang : M.xanhnhat, -.72 + i * .36, .165, .78 - Math.abs(i - 2) * .05, 0, -.18);
      const t = tuiDay(.5, .56, .22); b(t.than, M.navy, 1.04, 0, .1, -.4); b(t.quai, M.vang, 1.04, 0, .1, -.4); b.anh("nh-thung", .27, .17, 1.04 - S(.4) * .13, .27, .1 + C(.4) * .13, -.4);
    },
    /* thăm khách hàng: bệnh viện */
    khachhang(b) {
      b.san = M.betong; const z = -.55, kn = (x, y, w, h, zz) => { b(hop(w + .05, h + .05, .03, .006), M.thep, x, y, zz); b(hop(w, h, .03, .004), M.kinh, x, y, zz + .008); };
      b(hop(2.02, 1.62, .86, .02), M.trang, 0, .81, z - .1); b(hop(2.1, .07, .94, .015), M.thepx, 0, 1.64, z - .1); b(hop(1.0, .34, .5, .015), M.trang, 0, 1.82, z - .16); b.anh("bv-bien", 1.36, .21, 0, 1.4, z + .335); b(hop(.4, .4, .06, .02), M.thepx, 0, 1.84, z + .1); b(hop(.055, .25, .02, .004), M.giay, -.075, 1.84, z + .14); b(hop(.055, .25, .02, .004), M.giay, .075, 1.84, z + .14); b(hop(.1, .055, .02, .004), M.giay, 0, 1.84, z + .14);
      [.98, .52].forEach((y, r) => [-.78, -.46, .46, .78].forEach(x => kn(x, y, .22, .3, z + .335))); [-.14, .16].forEach(x => kn(x, .98, .22, .3, z + .335));
      kn(0, .34, .56, .62, z + .335); b(hop(.012, .62, .02, .003), M.trang, 0, .34, z + .362); b(hop(.98, .05, .5, .015), M.thepx, 0, .74, z + .56); [-1, 1].forEach(e => b(tru(.022, .022, .72, 14), M.trang, e * .42, .36, z + .76)); b(hop(1.1, .05, .62, .01), M.de, 0, .025, z + .6);
      cay(b, -1.22, .1, .92); cay(b, 1.24, .02, .92);
      b.nhom(.66, 0, .72, .22, q => { q(hop(.98, .2, .42, .07, 4), M.navy, 0, .2, 0); q(hop(.56, .19, .37, .07, 4), M.kinhtoi, -.03, .36, 0); q(hop(.44, .03, .33, .012), M.navy, -.03, .455, 0); [-.3, .3].forEach(x => [-1, 1].forEach(e => { q(tru(.088, .088, .05, 24), M.den, x, .092, e * .195, 0, PI / 2); q(tru(.05, .05, .054, 18), M.bac, x, .092, e * .196, 0, PI / 2); })); [-1, 1].forEach(e => q(hop(.02, .05, .09, .008), M.sangtr, .488, .235, e * .14)); });
    },
    /* tài chính, chứng từ: máy tính tay, chứng từ, tiền xu */
    taichinh(b) {
      b.san = M.trang; b.nhom(-.34, .05, -.42, .2, q => { q(hop(1.14, 1.62, .16, .08, 5), M.navy, 0, .84, 0); q(hop(.96, .32, .02, .02, 3), M.kinhtoi, 0, 1.39, .078); [.7, .82, .94].forEach((x, i) => q(hop(.055, .16, .01, .004), M.sangtr, x - .55, 1.39, .092)); for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) q(hop(.195, .155, .06, .03, 3), c === 3 ? (r === 4 ? M.vang : M.thepx) : M.trang, -.36 + c * .24, 1.09 - r * .2, .085); }, 1, -.14);
      b(hop(.86, 1.2, .02, .006), M.giay, .72, .62, -.36, -.36, -.12); b.nhom(.72, .62, -.36, -.36, q => q.anh("hd-chungtu", .82, 1.158, 0, 0, .0125), 1, -.12);
      [[.42, 5], [.74, 8], [1.06, 3]].forEach(([x, n], i) => { for (let k = 0; k < n; k++) b(tru(.145, .145, .042, 40), M.xu, x + S(k * 9 + i) * .012, .021 + k * .045, .5 - i * .1 + C(k * 7) * .012); });
    }
  };

  const KHO = new Map();
  /* một cảnh: g = đế + đồ vật; đồ vật nằm trong nhóm g.userData.do để xoay riêng */
  function dung(loai, hinh) {
    const k = loai + "|" + (hinh || ""); if (!KHO.has(k)) { const b = bo(); (D[loai] || D.baocao)(b, hinh); KHO.set(k, { do: b.xong(), san: b.san || M.trang }); }
    const q = KHO.get(k), g = new T.Group(), d = q.do.clone(); if (!dung.de) { dung.de = met(new T.LatheGeometry([[0, -.2], [1.655, -.2], [1.69, -.19], [1.7, -.165], [1.7, -.035], [1.69, -.01], [1.655, 0], [1.615, .002]].map(p => new T.Vector2(...p)), 112)); dung.mat = met(new T.CircleGeometry(1.617, 96).rotateX(-PI / 2)); }
    const de = new T.Mesh(dung.de, M.de), mat = new T.Mesh(dung.mat, q.san); de.castShadow = de.receiveShadow = mat.receiveShadow = true; g.add(de); const x = new T.Group(); x.add(mat, d); g.add(x); g.userData.do = x; return g;
  }
  return { M, dung, LOAI: Object.keys(D), dangCho: () => cho };
}
