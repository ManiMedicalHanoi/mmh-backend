/* ĐỒ THẬT: hình khối chi tiết của đồ đạc, đúng kích thước thật (mét). Chép từ app Sự kiện MKT (do-that.js v9.0).
   Mọi hình ở đây có toạ độ ảnh tính theo mét, nên chất liệu nào cũng giữ đúng cỡ sợi vải, vân gỗ khi phủ lên. */
import * as T from "../lib3/three.module.min.js";
import { RoundedBoxGeometry } from "../lib3/RoundedBoxGeometry.js";
const PI = Math.PI, V = (x, y, z) => new T.Vector3(x, y, z), S = Math.sin, C = Math.cos;

/* toạ độ ảnh theo mét: chiếu theo mặt nào hướng ra nhiều nhất */
export function met(g) {
  const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = q.attributes.normal, u = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) { let a = 0, b = 0, c = 0; for (let k = 0; k < 3; k++) { a += Math.abs(n.getX(i + k)); b += Math.abs(n.getY(i + k)); c += Math.abs(n.getZ(i + k)); } for (let k = 0; k < 3; k++) { const j = i + k, x = p.getX(j), y = p.getY(j), z = p.getZ(j); if (b >= a && b >= c) { u[j * 2] = x; u[j * 2 + 1] = -z; } else if (a >= c) { u[j * 2] = z; u[j * 2 + 1] = y; } else { u[j * 2] = x; u[j * 2 + 1] = y; } } }
  q.setAttribute("uv", new T.BufferAttribute(u, 2)); return q;
}
/* gộp nhiều hình thành một; giữ toạ độ ảnh nếu có */
export function gop(L) {
  const M = L.map(g => { const q = g.index ? g.toNonIndexed() : g; return q.attributes.uv ? q : met(q); }); let n = 0; M.forEach(g => { n += g.attributes.position.count; }); const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0;
  M.forEach(g => { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); U.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }); const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); g.setAttribute("uv", new T.BufferAttribute(U, 2)); return g;
}
export const doi = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => { g.applyMatrix4(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, "YXZ")), V(s, s, s))); return g; };
export const hop = (w, h, d, r = .01, k = r > .012 ? 2 : 1) => met(new RoundedBoxGeometry(w, h, d, k, Math.min(r, w / 2.02, h / 2.02, d / 2.02)));
export const tru = (a, b, h, n = 24, ho = false) => met(new T.CylinderGeometry(a, b, h, n, 1, ho));
export const xoay = (L, n = 28) => met(new T.LatheGeometry(L.map(q => new T.Vector2(q[0], q[1])), n));
/* ống cong đi qua các điểm */
export const ong = (P, r, n = 20, k = 8, kin = false) => met(new T.TubeGeometry(new T.CatmullRomCurve3(P.map(p => V(...p)), kin, "catmullrom", .2), n, r, k, kin));
export const thang = (a, b, r, k = 8, ho = false) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), l = d.length(), g = new T.CylinderGeometry(r, r, l, k, 1, ho); g.translate(0, l / 2, 0); g.applyMatrix4(new T.Matrix4().compose(A, new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1))); return met(g); };

/* ghế tiệc khách sạn: khung ống sơn vàng nhạt, đệm ngồi và lưng bọc vải, lưng cong đầu tròn */
export function gheTiec() {
  const dem = new RoundedBoxGeometry(.45, .085, .45, 3, .036), p = dem.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / .225, z = p.getZ(i) / .225; if (p.getY(i) > 0) p.setY(i, p.getY(i) + .016 * (1 - x * x) * (1 - z * z)); if (z < 0) p.setX(i, p.getX(i) * (1 + z * .07)); } dem.computeVertexNormals();
  const s = new T.Shape(), w = .205, h = .43, r = .13; s.moveTo(-w + .03, 0); s.lineTo(w - .03, 0); s.quadraticCurveTo(w, 0, w, .03); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r * 1.1, h); s.lineTo(-w + r * 1.1, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, .03); s.quadraticCurveTo(-w, 0, -w + .03, 0);
  const lung = new T.ExtrudeGeometry(s, { depth: .022, bevelEnabled: true, bevelThickness: .016, bevelSize: .014, bevelSegments: 2, curveSegments: 6, steps: 1 }), q = lung.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i); q.setZ(i, q.getZ(i) + x * x * .55 - Math.pow(y / h, 2) * .025); } lung.computeVertexNormals();
  const K = [], c = .0115; [-1, 1].forEach(e => { K.push(ong([[e * .222, .012, -.285], [e * .212, .24, -.232], [e * .208, .46, -.222], [e * .212, .72, -.245], [e * .196, .93, -.285], [e * .13, 1.0, -.312]], c, 12, 5), thang([e * .2, .43, .2], [e * .212, .012, .235], c, 6, 1), thang([e * .205, .425, -.21], [e * .2, .425, .2], c * .9, 5, 1), thang([e * .218, .16, -.245], [e * .207, .16, .222], c * .7, 5, 1)); });
  K.push(ong([[-.13, 1.0, -.312], [0, 1.012, -.33], [.13, 1.0, -.312]], c, 6, 5), thang([-.2, .425, .2], [.2, .425, .2], c * .9, 5, 1), thang([-.205, .425, -.21], [.205, .425, -.21], c * .9, 5, 1)); [[-.212, .235], [.212, .235], [-.222, -.285], [.222, -.285]].forEach(([x, z]) => K.push(doi(tru(.015, .016, .016, 6), x, .008, z)));
  return { nem: gop([met(doi(dem, 0, .462, .005)), met(doi(lung, 0, .53, -.262, -.1))]), chan: gop(K) };
}

/* khăn trải bàn phủ chạm sàn: mép bàn bo tròn, nếp rủ sâu dần xuống dưới, bốn góc xoè thành nếp lớn */
export function khanBan(w, d, h, o = {}) {
  const r = .035, a = w / 2 - r, b = d / 2 - r, W = o.nep || .125, sau = o.sau || .02, P = [], g = new T.BufferGeometry(), canh = [[a * 2, 0], [b * 2, 1], [a * 2, 2], [b * 2, 3]], hat = o.hat || 3;
  /* chu vi: điểm, hướng ra ngoài, gần góc bao nhiêu */
  const T1 = [[-a, b + r, 1, 0, 0, 1], [a + r, b, 0, -1, 1, 0], [a, -b - r, -1, 0, 0, -1], [-a - r, -b, 0, 1, -1, 0]]; let s = 0; T1.forEach(([x, z, dx, dz, nx, nz], i) => { const l = i % 2 ? b * 2 : a * 2, n = Math.max(6, Math.round(l / (o.mau || .031))); for (let j = 0; j < n; j++) { const t = j / n; P.push([x + dx * l * t, z + dz * l * t, nx, nz, s + l * t, Math.min(t, 1 - t) * l]); } s += l; const g0 = i * -PI / 2 + PI / 2; for (let j = 0; j < 5; j++) { const e = g0 - j / 5 * PI / 2, cx = [a, a, -a, -a][i], cz = [b, -b, -b, b][i]; P.push([cx + C(e) * r, cz + S(e) * r, C(e), S(e), s + j * .011, 0]); } s += .055; });
  const n = P.length, M = 9, pos = [], uv = [], ix = [], rn = i => { const x = S(i * 127.1 + hat * 31.7) * 43758.5453; return x - Math.floor(x); }, nhieu = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return rn(i) * (1 - u) + rn(i + 1) * u; };
  for (let j = 0; j <= M; j++) { const v = j / M, y = h * (1 - v), k = Math.pow(v, .8), k2 = Math.min(1, v * 9); P.forEach(([x, z, nx, nz, l, e]) => { const goc = Math.exp(-e * e / .012), ph = l / W * PI * 2 + (nhieu(l * 3.1) - .5) * 5, nep = (Math.pow(.5 + .5 * S(ph), 1.5) - .4) * sau * k * (.55 + .9 * nhieu(l * 1.7 + 9)) + (nhieu(l * 9 + v * 2) - .5) * .006 * k, ra = .004 * k2 + .014 * k + nep * (1 - goc * .7) + goc * .05 * Math.pow(v, 1.25); pos.push(x + nx * ra, Math.max(.004, y - (j ? 0 : 0)), z + nz * ra); uv.push(l, y); }); }
  for (let j = 0; j < M; j++) for (let i = 0; i < n; i++) { const i1 = (i + 1) % n, A = j * n + i, B = j * n + i1, D = A + n, E = B + n; ix.push(A, D, B, B, D, E); }
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  /* mặt bàn: nhô nhẹ ở mép cho mềm */
  const sh = new T.Shape(); P.forEach(([x, z], i) => i ? sh.lineTo(x, -z) : sh.moveTo(x, -z)); const mat = new T.ShapeGeometry(sh, 1).rotateX(-PI / 2).translate(0, h + .001, 0); const mp = mat.attributes.position, mu = mat.attributes.uv; for (let i = 0; i < mp.count; i++) mu.setXY(i, mp.getX(i), mp.getZ(i));
  return gop([g, mat]);
}

/* giàn nhôm hộp 4 ống chính, thanh giằng chữ V */
export function gianHop(l, k = .24) { const L = [], h = k / 2, n = Math.max(2, Math.round(l / .5)); [[-h, -h], [h, -h], [h, h], [-h, h]].forEach(([y, z]) => L.push(thang([-l / 2, y, z], [l / 2, y, z], .021, 10))); for (let i = 0; i < n; i++) { const x0 = -l / 2 + i * l / n, x1 = x0 + l / n, m = (x0 + x1) / 2; [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([a, b]) => { const f = (x, e) => a ? [x, a * h, e * h] : [x, e * h, b * h]; L.push(thang(f(x0, -1), f(m, 1), .0085, 5, 1), thang(f(m, 1), f(x1, -1), .0085, 5, 1)); }); } [-1, 1].forEach(e => L.push(doi(hop(.012, k + .04, k + .04, .004, 1), e * l / 2, 0, 0))); return gop(L); }
/* đèn sân khấu: thân hộp tản nhiệt, vành ống kính, càng treo chữ U */
export const denSK = () => { const L = [doi(tru(.085, .1, .2, 26), 0, 0, 0), doi(tru(.105, .105, .03, 28), 0, -.11, 0), doi(tru(.07, .085, .05, 22), 0, .12, 0)]; for (let i = 0; i < 5; i++) L.push(doi(tru(.094, .094, .006, 24), 0, -.06 + i * .032, 0)); L.push(ong([[-.125, -.01, 0], [-.13, .16, 0], [-.09, .24, 0], [.09, .24, 0], [.13, .16, 0], [.125, -.01, 0]], .009, 22, 6), thang([0, .24, 0], [0, .34, 0], .013, 8)); return gop(L); };
/* loa cột: thùng dưới, cột loa mảnh phía trên */
export const loa = () => ({ thung: gop([doi(hop(.42, .56, .46, .02, 3), 0, .31, 0), doi(hop(.15, .92, .16, .015, 3), 0, 1.62, 0), thang([0, .58, 0], [0, 1.18, 0], .02, 12)]), luoi: gop([doi(hop(.36, .46, .012, .01), 0, .31, .233), doi(hop(.12, .86, .012, .008), 0, 1.62, .083)]) });

/* chai nước 500 ml: thân có gân, nắp, nhãn */
export const chaiNuoc = () => ({ than: xoay([[0, 0], [.026, 0], [.031, .006], [.0315, .03], [.0298, .036], [.0315, .042], [.0315, .058], [.0298, .064], [.0315, .07], [.0315, .125], [.0305, .14], [.026, .162], [.017, .184], [.0125, .194], [.0125, .206]], 11), nap: xoay([[0, .222], [.0132, .222], [.0145, .219], [.0145, .203], [0, .203]], 9), nhan: xoay([[.0319, .076], [.0319, .118]], 11) });
/* ly thuỷ tinh có chân thấp */
export const coc = () => xoay([[0, .004], [.027, .004], [.0285, 0], [.033, .1], [.0315, .1], [.027, .01], [0, .01]], 18);

/* bình đun cà phê, trà bằng thép: chân, thân, nắp vòm, vòi */
export const binhDun = () => ({ thep: gop([xoay([[0, .09], [.15, .09], [.165, .1], [.168, .13], [.168, .4], [.176, .408], [.176, .42], [.16, .43], [.15, .47], [.11, .51], [.05, .53], [0, .535]], 40), xoay([[0, .03], [.06, .03], [.06, .06], [.03, .062], [0, .062]], 20), ...[0, 1, 2].map(i => ong([[S(i * 2.1) * .13, .1, C(i * 2.1) * .13], [S(i * 2.1) * .165, .05, C(i * 2.1) * .165], [S(i * 2.1) * .18, .004, C(i * 2.1) * .18]], .009, 8, 6)), doi(tru(.011, .011, .07, 10), 0, .165, .2, PI / 2), doi(tru(.013, .009, .05, 10), 0, .145, .232), doi(tru(.02, .02, .02, 16), 0, .545, 0)]), den: gop([doi(tru(.017, .02, .03, 14), 0, .565, 0), doi(hop(.012, .05, .014, .004), 0, .2, .232), ...[-1, 1].map(e => ong([[e * .165, .36, .02], [e * .205, .33, 0], [e * .165, .3, -.02]], .009, 8, 6))]) });
/* khay, đĩa tròn, kệ bánh nhiều tầng */
export const khay = (r, v = .012) => xoay([[0, .004], [r * .7, .004], [r * .92, v], [r, v + .004], [r, v], [r * .92, v - .004], [r * .68, 0], [0, 0]], 40);
export const keBanh = () => gop([khay(.17), doi(khay(.135), 0, .16, 0), doi(khay(.1), 0, .31, 0), thang([0, 0, 0], [0, .42, 0], .006, 8), met(doi(new T.TorusGeometry(.024, .005, 8, 20), 0, .444, 0))]);

/* túi đay: thân hộp hơi phồng, miệng thuôn, hai quai */
export const tuiDay = (w = .34, h = .36, d = .13) => { const g = new RoundedBoxGeometry(w, h, d, 6, .018), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = y / h + .5; p.setXYZ(i, x * (1 - .05 * t * t), y + h / 2, z * (1.08 - .3 * t * t) + S(x * 21 + t * 4) * .004); } g.computeVertexNormals(); return { than: met(g), quai: gop([-1, 1].map(e => ong([[-w * .22, h * .82, e * d * .42], [-w * .2, h * 1.12, e * d * .3], [0, h * 1.34, e * d * .22], [w * .2, h * 1.12, e * d * .3], [w * .22, h * .82, e * d * .42]], .0095, 22, 6))) }; };
/* máy tính xách tay mở */
export const mayTinh = () => ({ than: gop([doi(hop(.32, .013, .225, .006, 2), 0, .008, 0), doi(hop(.32, .212, .007, .006, 2), 0, .118, -.142, -.28)]), man: doi(met(new T.PlaneGeometry(.302, .192)), 0, .119, -.1375, -.28), phim: doi(met(new T.PlaneGeometry(.27, .1).rotateX(-PI / 2)), 0, .0152, -.035) });
/* bục phát biểu: mặt trước nghiêng, mặt bàn chếch, hai mic cổ ngỗng */
export const bucNoi = () => { const s = new T.Shape(); s.moveTo(-.25, 0); s.lineTo(.25, 0); s.lineTo(.33, 1.06); s.lineTo(-.33, 1.06); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: .4, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 2 }); return { than: met(doi(g, 0, .05, -.2)), mat: gop([doi(hop(.74, .035, .54, .012, 3), 0, 1.145, .0, .12), doi(hop(.62, .05, .46, .01, 2), 0, .025, 0)]), mic: gop([-1, 1].flatMap(e => [ong([[e * .1, 1.15, .1], [e * .1, 1.28, .11], [e * .085, 1.4, .06], [e * .07, 1.45, -.01]], .0045, 16, 6), doi(tru(.0095, .0095, .05, 12), e * .066, 1.462, -.034, 1.2), doi(tru(.022, .026, .015, 16), e * .1, 1.155, .1)])) }; };
/* đế standee cuốn bằng nhôm */
export const deCuon = w => gop([doi(hop(w + .05, .085, .2, .034, 4), 0, .0425, 0), doi(hop(w + .055, .085, .016, .007, 2), 0, .0425, .1), ...[-1, 1].map(e => doi(hop(.05, .02, .34, .009, 2), e * w * .32, .01, 0))]);
/* chậu cây men trắng */
export const chau = (r = .2, h = .36) => xoay([[0, 0], [r * .72, 0], [r * .78, .012], [r * .96, h * .72], [r, h * .96], [r * .99, h], [r * .92, h], [r * .9, h * .9], [0, h * .88]], 40);
/* tay nắm cửa ống dài */
export const tayCua = (h = .62) => gop([thang([0, -h / 2, .055], [0, h / 2, .055], .014, 12), ...[-1, 1].map(e => thang([0, e * h * .36, 0], [0, e * h * .36, .055], .009, 10))]);
