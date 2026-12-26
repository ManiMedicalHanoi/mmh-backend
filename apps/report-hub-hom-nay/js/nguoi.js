/* NHÂN VẬT 3D: người có xương, da, trang phục và cử động. Lấy từ app Sự kiện MKT (nguoi.js v9.0), rút gọn cho màn hình Hôm nay:
   dữ liệu hình nằm trong nguoi-bo.js (một mức chi tiết), thêm bóng đổ thật. Hình gốc: Microsoft Rocketbox (giấy phép MIT). */
import * as T from "../lib3/three.module.min.js";

const B = 37;
export const X = { Pelvis: 0, Spine: 1, Spine1: 2, Spine2: 3, Neck: 4, Head: 5, Jaw: 6, LidL: 7, LidR: 8, L: 9, R: 23 };   /* L, R: xương đòn mỗi bên; +1 bắp tay +2 cẳng tay +3 bàn tay +4.. ngón +10 đùi +11 ống chân +12 bàn chân +13 mũi chân */
const giai = s => { const b = atob(s), d = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) d[i] = b.charCodeAt(i); return d.buffer; };
const anh = async (u, w) => { const im = new Image(); im.src = u; await im.decode(); const o = { premultiplyAlpha: "none", colorSpaceConversion: "none" }; if (w && w < im.naturalWidth) { o.resizeWidth = w; o.resizeQuality = "high"; } try { return await createImageBitmap(im, o); } catch { return im; } };

let CHUNG = null; const KHO = new Map();
const mucLuc = async () => { if (!CHUNG) { const { NGUOI, DONG } = await import("./nguoi-bo.js"); CHUNG = Object.assign({}, NGUOI, { q: new Int16Array(giai(DONG)) }); } return CHUNG; };
export async function napNguoi(ds, nhe) {
  const M = await mucLuc(), L = {};
  await Promise.all([...new Set(ds)].map(async id => {
    if (!KHO.has(id)) KHO.set(id, (async () => {
      const t = M.loai[id], b = giai(t.b), [a, m] = await Promise.all([anh(`img/ng-${id}.webp`, nhe ? 512 : 0), anh(`img/ng-${id}m.webp`)]); let o = 0; const nv = t.nv;
      const rest = new Float32Array(b, 0, B * 7); o = B * 28; const p = new Int16Array(b, o, nv * 4); o += nv * 8; const uv = new Uint16Array(b, o, nv * 2); o += nv * 4; const nn = new Int8Array(b, o, nv * 4); o += nv * 4; const j = new Uint8Array(b, o, nv * 4); o += nv * 4; const w = new Uint8Array(b, o, nv * 4); o += nv * 4; const ix = new Uint16Array(b, o, t.ni);
      const tex = (im, s) => { const x = new T.Texture(im); x.flipY = false; x.premultiplyAlpha = false; if (s) x.colorSpace = T.SRGBColorSpace; x.anisotropy = 4; x.generateMipmaps = true; x.minFilter = T.LinearMipmapLinearFilter; x.needsUpdate = true; return x; };
      return { id, nu: !!t.nu, nv, rest, lum: t.lum, lod: [t.ni], at: { p: new T.BufferAttribute(p, 4), uv: new T.BufferAttribute(uv, 2, true), nn: new T.BufferAttribute(nn, 4, true), j: new T.BufferAttribute(j, 4), w: new T.BufferAttribute(w, 4, true) }, ix, map: tex(a, 1), mat: tex(m, 0) };
    })().catch(e => { KHO.delete(id); throw e; }));
    L[id] = await KHO.get(id);
  }));
  return { M, L };
}

/* ── phép quay (bộ bốn số) ── */
const qn = (a, i, b, j, c, k) => { const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3]; c[k] = aw * bx + ax * bw + ay * bz - az * by; c[k + 1] = aw * by - ax * bz + ay * bw + az * bx; c[k + 2] = aw * bz + ax * by - ay * bx + az * bw; c[k + 3] = aw * bw - ax * bx - ay * by - az * bz; };
const qv = (q, i, x, y, z, o, k) => { const a = q[i], b = q[i + 1], c = q[i + 2], w = q[i + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[k] = x + w * tx + b * tz - c * ty; o[k + 1] = y + w * ty + c * tx - a * tz; o[k + 2] = z + w * tz + a * ty - b * tx; };
const S = [new Float32Array(B * 4), new Float32Array(B * 4)], tq = new Float32Array(8), tv = new Float32Array(12);
const trucQ = (x, y, z, g, o, k = 0) => { const s = Math.sin(g / 2); o[k] = x * s; o[k + 1] = y * s; o[k + 2] = z * s; o[k + 3] = Math.cos(g / 2); };
/* quay ngắn nhất đưa hướng a về hướng b */
const tuHuong = (ax, ay, az, bx, by, bz, o, k = 0) => { const la = Math.hypot(ax, ay, az) || 1, lb = Math.hypot(bx, by, bz) || 1; ax /= la; ay /= la; az /= la; bx /= lb; by /= lb; bz /= lb; let w = 1 + ax * bx + ay * by + az * bz, x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; if (w < 1e-5) { x = 0; y = 1; z = 0; w = 0; } const l = Math.hypot(x, y, z, w); o[k] = x / l; o[k + 1] = y / l; o[k + 2] = z / l; o[k + 3] = w / l; };

/* ── một đám người ──
   ds: [{ loai, cao, day, kinh, ten (bảng tên), ao: "#…", quan: "#…", da: 1 }] */
export function damNguoi(kho, ds, o = {}) {
  const { M, L } = kho, n = ds.length, G = new T.Group(), RONG = B * 3 + 3, du = new Float32Array(RONG * Math.max(1, n) * 4), tex = new T.DataTexture(du, RONG, Math.max(1, n), T.RGBAFormat, T.FloatType); tex.needsUpdate = true;
  const Q = new Float32Array(B * 4), P = new Float32Array(B * 3), c = new T.Color(), par = M.par, hien = new Uint8Array(n), LO = new Uint8Array(n), xoa = [], W = ds.map(() => ({ x: 0, y: 0, z: 0 }));
  const mau = (h, k, i, a) => { if (h) c.set(h); du.set(h ? [c.r, c.g, c.b, a == null ? 1 : a] : [0, 0, 0, 0], (i * RONG + B * 3 + k) * 4); };
  ds.forEach((d, i) => { const t = L[d.loai]; mau(t.lum[0] ? d.ao : null, 0, i); mau(t.lum[1] ? d.quan : null, 1, i); du.set([d.da || 1, (d.kinh ? 1 : 0) + (d.ten ? 2 : 0), t.lum[0] || 1, t.lum[1] || 1], (i * RONG + B * 3 + 2) * 4); });
  const uni = { uX: { value: tex } }, VD = `attribute float hang;attribute vec4 xi;attribute vec4 xw;attribute vec4 position4;uniform sampler2D uX;varying vec4 vA;varying vec4 vQ;varying vec4 vK;varying float vMo;
mat4 xg(float b){int c=int(b+.5)*3,r=int(hang+.5);vec4 a=texelFetch(uX,ivec2(c,r),0),d=texelFetch(uX,ivec2(c+1,r),0),e=texelFetch(uX,ivec2(c+2,r),0);return mat4(a.x,d.x,e.x,0.,a.y,d.y,e.y,0.,a.z,d.z,e.z,0.,a.w,d.w,e.w,1.);}
mat4 xuong(){return xg(xi.x)*xw.x+xg(xi.y)*xw.y+xg(xi.z)*xw.z+xg(xi.w)*xw.w;}`;
  const vat = t => {
    const m = new T.MeshStandardMaterial({ map: t.map, roughness: .8, metalness: 0, alphaTest: .42, side: T.DoubleSide }); if (o.moi != null) m.envMapIntensity = o.moi;
    m.onBeforeCompile = s => { s.uniforms.uX = uni.uX; s.uniforms.uM = { value: t.mat };
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n" + VD).replace("#include <beginnormal_vertex>", "mat4 X0=xuong();vec3 objectNormal=normalize(mat3(X0)*normal);").replace("#include <begin_vertex>", `vA=texelFetch(uX,ivec2(${B * 3},int(hang+.5)),0);vQ=texelFetch(uX,ivec2(${B * 3 + 1},int(hang+.5)),0);vK=texelFetch(uX,ivec2(${B * 3 + 2},int(hang+.5)),0);vMo=floor(vK.x/10.+.0001);vK.x-=vMo*10.;float ph=position4.w;float bo=(ph>.5&&ph<1.5&&mod(vK.y,2.)<.5)||(ph>1.5&&vK.y<1.5)?0.:1.;vec3 transformed=(X0*vec4(position4.xyz/15000.*bo,1.)).xyz;if(bo<.5)transformed=vec3(0.,-99.,0.);`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D uM;varying vec4 vA;varying vec4 vQ;varying vec4 vK;varying float vMo;float mDa;").replace("#include <map_fragment>", `if(vMo>.5&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))<vMo/16.)discard;
#include <map_fragment>
        vec3 mk=texture2D(uM,vMapUv).rgb;float lu=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));mDa=mk.b;
        diffuseColor.rgb=mix(diffuseColor.rgb,vA.rgb*clamp(pow(lu/vK.z,.8),.25,1.7),mk.r*vA.a);diffuseColor.rgb=mix(diffuseColor.rgb,vQ.rgb*clamp(pow(lu/vK.w,.7),.3,1.8),mk.g*vQ.a);diffuseColor.rgb*=mix(1.,vK.x,mk.b);`).replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(.82,.56,mDa);").replace("#include <normal_fragment_begin>", "float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;"); };
    m.customProgramCacheKey = () => "nguoi90b"; return m;
  };
  const vatBong = () => { const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uX = uni.uX; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n" + VD).replace("#include <begin_vertex>", `vec4 k0=texelFetch(uX,ivec2(${B * 3 + 2},int(hang+.5)),0);float ph=position4.w;float bo=(ph>.5&&ph<1.5&&mod(k0.y,2.)<.5)||(ph>1.5&&k0.y<1.5)?0.:1.;vec3 transformed=(xuong()*vec4(position4.xyz/15000.*bo,1.)).xyz;if(bo<.5)transformed=vec3(0.,-99.,0.);vA=vQ=vK=vec4(0.);vMo=0.;`); }; m.customProgramCacheKey = () => "nguoibong"; return m; };
  const LOAI = [...new Set(ds.map(d => d.loai))].map(id => {
    const t = L[id], ai = ds.map((d, i) => i).filter(i => ds[i].loai === id), m = vat(t), mb = vatBong(); let s = 0; xoa.push(m, mb);
    const muc = t.lod.map(k => { const g = new T.InstancedBufferGeometry(), h = new T.InstancedBufferAttribute(new Float32Array(ai.length), 1); h.setUsage(T.DynamicDrawUsage); g.setAttribute("position", new T.BufferAttribute(new Float32Array(3), 3)); g.setAttribute("position4", t.at.p); g.setAttribute("normal", t.at.nn); g.setAttribute("uv", t.at.uv); g.setAttribute("xi", t.at.j); g.setAttribute("xw", t.at.w); g.setAttribute("hang", h); g.setIndex(new T.BufferAttribute(t.ix.subarray(s, s + k), 1)); s += k; g.instanceCount = 0; const q = new T.Mesh(g, m); q.customDepthMaterial = mb; q.frustumCulled = false; q.castShadow = true; q.receiveShadow = !!o.nhanBong; G.add(q); xoa.push(g); return { q, g, h }; });
    return { t, ai, muc };
  });

  /* ── lấy dáng từ một đoạn cử động ── */
  const doan = (ten, nu) => M.dong[(nu ? "f_" : "m_") + ten] || M.dong["m_" + ten] || M.dong.m_dung;
  function lay(ten, nu, s, dich) {   /* s: giây; ⇒ ghi 37 phép quay vào dich, trả về chỗ hông */
    const d = doan(ten, nu), q = M.q, f = d.f, N = d.n; let u = s * f; if (d.l) { u %= N; if (u < 0) u += N; } else u = Math.min(N - 1.001, Math.max(0, u)); const i = Math.floor(u), k = u - i, j = d.l ? (i + 1) % N : Math.min(N - 1, i + 1), W1 = B * 3 + 3, a = d.o + i * W1, b = d.o + j * W1;
    for (let x = 0; x < B; x++) { let ax = q[a + x * 3] / 32767, ay = q[a + x * 3 + 1] / 32767, az = q[a + x * 3 + 2] / 32767, bx = q[b + x * 3] / 32767, by = q[b + x * 3 + 1] / 32767, bz = q[b + x * 3 + 2] / 32767; const aw = Math.sqrt(Math.max(0, 1 - ax * ax - ay * ay - az * az)); let bw = Math.sqrt(Math.max(0, 1 - bx * bx - by * by - bz * bz)); if (ax * bx + ay * by + az * bz + aw * bw < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; } ax += (bx - ax) * k; ay += (by - ay) * k; az += (bz - az) * k; const w = aw + (bw - aw) * k, l = 1 / Math.hypot(ax, ay, az, w), o4 = x * 4; dich[o4] = ax * l; dich[o4 + 1] = ay * l; dich[o4 + 2] = az * l; dich[o4 + 3] = w * l; }
    const h = B * 3; hong[0] = (q[a + h] + (q[b + h] - q[a + h]) * k) / 10000; hong[1] = (q[a + h + 1] + (q[b + h + 1] - q[a + h + 1]) * k) / 10000; hong[2] = (q[a + h + 2] + (q[b + h + 2] - q[a + h + 2]) * k) / 10000; return hong;
  }
  const hong = [0, 0, 0], H = [0, 0, 0], tron = (a, b, w) => { for (let x = 0; x < B * 4; x += 4) { const s = a[x] * b[x] + a[x + 1] * b[x + 1] + a[x + 2] * b[x + 2] + a[x + 3] * b[x + 3] < 0 ? -w : w, v = 1 - w; let p = a[x] * v + b[x] * s, q = a[x + 1] * v + b[x + 1] * s, r = a[x + 2] * v + b[x + 2] * s, u = a[x + 3] * v + b[x + 3] * s; const l = 1 / Math.hypot(p, q, r, u); a[x] = p * l; a[x + 1] = q * l; a[x + 2] = r * l; a[x + 3] = u * l; } };
  const GQ = new Float32Array(B * 4), GP = new Float32Array(B * 3); let t0 = null, i0 = 0;
  const fk = (a, b) => { const r = t0.rest; for (let x = a; x < b; x++) { const p = par[x]; if (p < 0) { GQ.set(Q.subarray(0, 4), 0); GP[0] = H[0]; GP[1] = H[1]; GP[2] = H[2]; continue; } qn(GQ, p * 4, Q, x * 4, GQ, x * 4); const k = p * 7, m = x * 7; qv([-r[k], -r[k + 1], -r[k + 2], r[k + 3]], 0, r[m + 4] - r[k + 4], r[m + 5] - r[k + 5], r[m + 6] - r[k + 6], tv, 0); qv(GQ, p * 4, tv[0], tv[1], tv[2], tv, 3); GP[x * 3] = GP[p * 3] + tv[3]; GP[x * 3 + 1] = GP[p * 3 + 1] + tv[4]; GP[x * 3 + 2] = GP[p * 3 + 2] + tv[5]; } };
  const api = {
    G, n, W, tex, lay, doan,
    /* bắt đầu người i: đoạn dưới (chân, hông), đoạn trên (thân, tay); d: [{ ten, s, tren: { ten, s } , w }] trộn lần lượt */
    dang(i, D) {
      i0 = i; t0 = L[ds[i].loai]; const nu = t0.nu; let dau = 1;
      for (const d of D) { const q = dau ? Q : S[0], h = lay(d.ten, nu, d.s, q), a = h[0], b = h[1], e = h[2]; if (d.tren) { lay(d.tren.ten, nu, d.tren.s, S[1]); q.set(S[1].subarray(4, X.L * 4), 4); for (const s of [X.L, X.R]) q.set(S[1].subarray(s * 4, (s + 10) * 4), s * 4); }
        if (dau) { H[0] = a; H[1] = b; H[2] = e; dau = 0; } else { tron(Q, S[0], d.w); H[0] += (a - H[0]) * d.w; H[1] += (b - H[1]) * d.w; H[2] += (e - H[2]) * d.w; } }
      H[1] *= t0.rest[5] / M.hong[nu ? 1 : 0]; return api;
    },
    /* quay thêm một xương theo trục của người (x phải→trái, y lên, z tới trước) trước khi tính */
    xoay(x, ax, ay, az, g) { trucQ(ax, ay, az, g, tq); them.push([x, tq[0], tq[1], tq[2], tq[3]]); return api; },
    ha(y, z = 0) { H[1] += y; H[2] += z; return api; },
    tinh() { let a = 0; for (const [x, p, q, r, w] of them.sort((u, v) => u[0] - v[0])) { fk(a, x + 1); tq[0] = p; tq[1] = q; tq[2] = r; tq[3] = w; qn(tq, 0, GQ, x * 4, tq, 4); GQ.set(tq.subarray(4, 8), x * 4); a = x + 1; } fk(a, B); them.length = 0; return api; },
    /* đưa bàn tay (b = X.L | X.R) tới điểm (x, y, z) trong hệ của người; lech: hướng khuỷu; ban: hướng ngón [x,y,z] và lòng bàn tay */
    tay(b, x, y, z, w = 1, kx = b === X.L ? .5 : -.5, ky = -1, kz = -.35, ngon) {
      if (w <= 0) return api; const u = b + 1, f = b + 2, h = b + 3, sx = GP[u * 3], sy = GP[u * 3 + 1], sz = GP[u * 3 + 2], ex = GP[f * 3], ey = GP[f * 3 + 1], ez = GP[f * 3 + 2], hx = GP[h * 3], hy = GP[h * 3 + 1], hz = GP[h * 3 + 2]; if (w < 1) { x = hx + (x - hx) * w; y = hy + (y - hy) * w; z = hz + (z - hz) * w; }
      const l1 = Math.hypot(ex - sx, ey - sy, ez - sz), l2 = Math.hypot(hx - ex, hy - ey, hz - ez); let dx = x - sx, dy = y - sy, dz = z - sz, D = Math.hypot(dx, dy, dz) || 1e-3; const m = (l1 + l2) * .995; if (D > m) { const k = m / D; dx *= k; dy *= k; dz *= k; D = m; } const nx = dx / D, ny = dy / D, nz = dz / D, ca = Math.max(-1, Math.min(1, (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D))), sa = Math.sqrt(1 - ca * ca);
      if (w < 1) { const ow = 1 - w; kx = kx * w + (ex - (sx + hx) / 2) * 3 * ow; ky = ky * w + (ey - (sy + hy) / 2) * 3 * ow; kz = kz * w + (ez - (sz + hz) / 2) * 3 * ow; } let k = kx * nx + ky * ny + kz * nz, px = kx - nx * k, py = ky - ny * k, pz = kz - nz * k, l = Math.hypot(px, py, pz) || 1; px /= l; py /= l; pz /= l;
      const Ex = sx + (nx * ca + px * sa) * l1, Ey = sy + (ny * ca + py * sa) * l1, Ez = sz + (nz * ca + pz * sa) * l1; tuHuong(ex - sx, ey - sy, ez - sz, Ex - sx, Ey - sy, Ez - sz, tq); quayCay(u, tq); const e2x = GP[f * 3], e2y = GP[f * 3 + 1], e2z = GP[f * 3 + 2]; tuHuong(GP[h * 3] - e2x, GP[h * 3 + 1] - e2y, GP[h * 3 + 2] - e2z, sx + dx - e2x, sy + dy - e2y, sz + dz - e2z, tq); quayCay(f, tq);
      if (ngon) { const g = b + 8; tuHuong(GP[g * 3] - GP[h * 3], GP[g * 3 + 1] - GP[h * 3 + 1], GP[g * 3 + 2] - GP[h * 3 + 2], ngon[0], ngon[1], ngon[2], tq); if (w < 1) { tq[0] *= w; tq[1] *= w; tq[2] *= w; const l3 = Math.hypot(tq[0], tq[1], tq[2], tq[3]); for (let v = 0; v < 4; v++) tq[v] /= l3; } quayCay(h, tq); if (ngon.length > 3) { /* xoay lòng bàn tay quanh trục ngón: ngón cái hướng về [3..5] */ const fx = ngon[0], fy = ngon[1], fz = ngon[2], fl = Math.hypot(fx, fy, fz), a = fx / fl, c1 = fy / fl, d = fz / fl, tx = GP[(b + 5) * 3] - GP[h * 3], ty = GP[(b + 5) * 3 + 1] - GP[h * 3 + 1], tz = GP[(b + 5) * 3 + 2] - GP[h * 3 + 2]; let q1 = tx * a + ty * c1 + tz * d; const u1 = [tx - a * q1, ty - c1 * q1, tz - d * q1]; q1 = ngon[3] * a + ngon[4] * c1 + ngon[5] * d; const u2 = [ngon[3] - a * q1, ngon[4] - c1 * q1, ngon[5] - d * q1], g1 = Math.atan2((u1[1] * u2[2] - u1[2] * u2[1]) * a + (u1[2] * u2[0] - u1[0] * u2[2]) * c1 + (u1[0] * u2[1] - u1[1] * u2[0]) * d, u1[0] * u2[0] + u1[1] * u2[1] + u1[2] * u2[2]); trucQ(a, c1, d, g1 * w, tq); quayCay(h, tq); } } return api;
    },
    /* nắm ngón: g 0 duỗi … 1 nắm */
    nam(b, g, cai = g) { for (const [x, m] of [[b + 6, 1.15], [b + 7, 1.3], [b + 8, 1.2], [b + 9, 1.35]]) quayNgon(b, x, m * g); quayNgon(b, b + 4, .35 * cai); quayNgon(b, b + 5, .6 * cai); return api; },
    /* nhìn về hướng: ngang (rad, trái dương), dọc (rad, xuống dương) */
    cho(x, o3) { const p = x * 3; return [GP[p], GP[p + 1], GP[p + 2]]; },
    qua(x) { return GQ.subarray(x * 4, x * 4 + 4); },
    /* miệng nói, chớp mắt */
    mat(noi, chop) { if (noi) { trucQ(1, 0, 0, noi, tq); quayTai(X.Jaw, tq); } if (chop) { for (const x of [X.LidL, X.LidR]) { trucQ(1, 0, 0, chop, tq); quayTai(x, tq); } } return api; },
    /* đặt người xuống chỗ (x, y, z), quay r, cỡ c, ngang d; ghi vào ảnh dữ liệu */
    dat(x, y, z, r, c = 1, d = 1) {
      const re = t0.rest, C = Math.cos(r), S1 = Math.sin(r); let k = i0 * RONG * 4; const w = W[i0]; w.x = x; w.y = y; w.z = z; w.r = r; w.c = c; w.d = d; hien[i0] = 1;
      for (let b = 0; b < B; b++) {
        const m = b * 7; qn(GQ, b * 4, [-re[m], -re[m + 1], -re[m + 2], re[m + 3]], 0, tq, 0); const a = tq[0], e = tq[1], f = tq[2], g = tq[3], r00 = 1 - 2 * (e * e + f * f), r01 = 2 * (a * e - f * g), r02 = 2 * (a * f + e * g), r10 = 2 * (a * e + f * g), r11 = 1 - 2 * (a * a + f * f), r12 = 2 * (e * f - a * g), r20 = 2 * (a * f - e * g), r21 = 2 * (e * f + a * g), r22 = 1 - 2 * (a * a + e * e), px = re[m + 4], py = re[m + 5], pz = re[m + 6], tx = GP[b * 3] - (r00 * px + r01 * py + r02 * pz), ty = GP[b * 3 + 1] - (r10 * px + r11 * py + r12 * pz), tz = GP[b * 3 + 2] - (r20 * px + r21 * py + r22 * pz);
        const cd = C * c * d, sd = S1 * c * d; du[k] = cd * r00 + sd * r20; du[k + 1] = cd * r01 + sd * r21; du[k + 2] = cd * r02 + sd * r22; du[k + 3] = cd * tx + sd * tz + x; du[k + 4] = c * r10; du[k + 5] = c * r11; du[k + 6] = c * r12; du[k + 7] = c * ty + y; du[k + 8] = -sd * r00 + cd * r20; du[k + 9] = -sd * r01 + cd * r21; du[k + 10] = -sd * r02 + cd * r22; du[k + 11] = -sd * tx + cd * tz + z; k += 12;
      } return api;
    },
    /* ma trận 16 số của một xương trong phòng (để gắn đồ cầm tay) */
    khung(x, out, lx = 0, ly = 0, lz = 0) { const w = W[i0], C = Math.cos(w.r), S1 = Math.sin(w.r), c = w.c, q = GQ, k = x * 4, a = q[k], e = q[k + 1], f = q[k + 2], g = q[k + 3], m = [1 - 2 * (e * e + f * f), 2 * (a * e + f * g), 2 * (a * f - e * g), 2 * (a * e - f * g), 1 - 2 * (a * a + f * f), 2 * (e * f + a * g), 2 * (a * f + e * g), 2 * (e * f - a * g), 1 - 2 * (a * a + e * e)], px = GP[x * 3] + m[0] * lx + m[3] * ly + m[6] * lz, py = GP[x * 3 + 1] + m[1] * lx + m[4] * ly + m[7] * lz, pz = GP[x * 3 + 2] + m[2] * lx + m[5] * ly + m[8] * lz; for (let j = 0; j < 3; j++) { const X1 = m[j * 3], Y1 = m[j * 3 + 1], Z1 = m[j * 3 + 2]; out[j * 4] = C * X1 + S1 * Z1; out[j * 4 + 1] = Y1; out[j * 4 + 2] = -S1 * X1 + C * Z1; out[j * 4 + 3] = 0; } out[12] = c * (C * px + S1 * pz) + w.x; out[13] = c * py + w.y; out[14] = c * (-S1 * px + C * pz) + w.z; out[15] = 1; return out; },
    an(i) { hien[i] = 0; },
    /* a: 0 ẩn hẳn … 1 hiện đủ; ở giữa thì vẽ thưa điểm ảnh, dùng lúc người vừa bước vào hoặc ra khỏi cửa */
    mo(i, a) { du[(i * RONG + B * 3 + 2) * 4] = (ds[i].da || 1) + 10 * Math.round((1 - Math.min(1, Math.max(0, a))) * 16); },
    /* chọn mức chi tiết theo khoảng cách rồi đẩy lên card màn hình */
    ghi(cam, cao) {
      const v = cam.position, h = 1 / Math.tan((cam.fov || 40) * Math.PI / 360) * (cao || 800) / 2, m0 = o.gan || 330, m1 = o.xa || 105;
      LOAI.forEach(l => { const c1 = [0, 0, 0]; l.ai.forEach(i => { if (!hien[i]) return; const w = W[i], d = Math.hypot(w.x - v.x, w.y + .9 - v.y, w.z - v.z), px = 1.7 * h / d; const k = 0; LO[i] = k; const q = l.muc[k]; q.h.array[c1[k]++] = i; }); l.muc.forEach((q, k) => { q.g.instanceCount = c1[k]; q.q.visible = c1[k] > 0; q.h.needsUpdate = true; }); }); tex.needsUpdate = true;
    },
    xoa() { xoa.forEach(x => x.dispose()); tex.dispose(); }
  };
  const them = [];
  /* quay xương x và cả nhánh con của nó quanh gốc x */
  const con = par.map((_, x) => { const L1 = [x]; for (let y = x + 1; y < B; y++) if (L1.includes(par[y])) L1.push(y); return L1; });
  function quayCay(x, q) { const q2 = [q[0], q[1], q[2], q[3]], ox = GP[x * 3], oy = GP[x * 3 + 1], oz = GP[x * 3 + 2]; for (const y of con[x]) { qn(q2, 0, GQ, y * 4, tv, 0); GQ[y * 4] = tv[0]; GQ[y * 4 + 1] = tv[1]; GQ[y * 4 + 2] = tv[2]; GQ[y * 4 + 3] = tv[3]; if (y !== x) { qv(q2, 0, GP[y * 3] - ox, GP[y * 3 + 1] - oy, GP[y * 3 + 2] - oz, tv, 0); GP[y * 3] = ox + tv[0]; GP[y * 3 + 1] = oy + tv[1]; GP[y * 3 + 2] = oz + tv[2]; } } }
  /* quay theo trục riêng của người tại chính xương đầu (hàm, mí mắt): trục ngang của đầu */
  function quayTai(x, q) { const r = t0.rest, h = X.Head, m = h * 7; qn(GQ, h * 4, [-r[m], -r[m + 1], -r[m + 2], r[m + 3]], 0, tv, 0); const D = [tv[0], tv[1], tv[2], tv[3]]; qv(D, 0, q[0], q[1], q[2], tv, 4); quayCay(x, [tv[4], tv[5], tv[6], q[3]]); }
  /* gập ngón về lòng bàn tay: trục = ngang của bàn tay (từ ngón trỏ sang nhóm ngón sau) */
  function quayNgon(b, x, g) { const a = b + 6, c1 = b + 8, h = b + 3; let ux = GP[c1 * 3] - GP[a * 3], uy = GP[c1 * 3 + 1] - GP[a * 3 + 1], uz = GP[c1 * 3 + 2] - GP[a * 3 + 2], l = Math.hypot(ux, uy, uz) || 1; if (b === X.L) l = -l; trucQ(ux / l, uy / l, uz / l, g, tq); quayCay(x, tq); }
  return api;
}
