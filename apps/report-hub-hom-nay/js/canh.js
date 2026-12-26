/* CẢNH 3D của màn hình Hôm nay.
   Giao diện (man-hinh.js) tính chỗ đặt từng việc theo điểm ảnh; tệp này dựng đúng chỗ đó trong không gian 3D:
   đế tròn + đồ vật theo loại việc, cung tiến độ quanh đế, người đứng ở nấc đang làm, đường nối các việc trong ngày.
   Chỉ vẽ khi có thay đổi. Khi đứng yên, hình được vẽ chồng nhiều lượt để bóng mềm và nét, rồi dừng hẳn. */
import * as T from "../lib3/three.module.min.js";
import { RoomEnvironment } from "../lib3/RoomEnvironment.js";
import { khoDo, R } from "./do-vat.js";
import { napNguoi, damNguoi } from "./nguoi.js";

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), kep = (x, a, b) => Math.min(b, Math.max(a, x));
const emDan = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, emRa = t => 1 - Math.pow(1 - t, 3), emNay = t => { const c = 1.35, q = t - 1; return 1 + (c + 1) * q * q * q + c * q * q; };
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
export const MAU = { xong: "#3cc07f", dang: "#ffe100", tre: "#f2604a", duyet: "#74b9ea", chua: "#54748a" };
const CUNG0 = 104 * PI / 180, R1 = 1.79, R2 = 2.03, CAODE = .2;   /* cung tiến độ: từ trái qua phải phía trước đế */
const LOAI = ["m1", "m2", "m3", "m5", "f1", "f2", "f3", "f4"], CHO = 4;

export function taoCanh(host, o = {}) {
  const cv = document.createElement("canvas"); cv.setAttribute("aria-hidden", "true"); let r;
  try { r = new T.WebGLRenderer({ canvas: cv, antialias: false, alpha: false, powerPreference: "high-performance" }); } catch { return null; }
  if (!r.capabilities.isWebGL2 && r.capabilities.isWebGL2 !== undefined) { r.dispose(); return null; }
  if (!r.extensions.has("EXT_color_buffer_float") && !r.extensions.has("EXT_color_buffer_half_float")) { r.dispose(); return null; }
  host.prepend(cv);
  const mem = (() => { try { const g = r.getContext(), x = g.getExtension("WEBGL_debug_renderer_info"); return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ""); } catch { return false; } })();
  const yeu = (navigator.deviceMemory || 8) < 4;   /* máy ít bộ nhớ: vẽ nhẹ hơn */
  let giam = !!o.giam, soMau = o.soMau || (mem ? 6 : innerWidth < 720 ? 28 : 40), nho = false, tyLe = 1;
  r.debug.checkShaderErrors = false; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.autoClear = false; r.setClearColor(0, 0);

  const sc = new T.Scene(), cam = new T.PerspectiveCamera(16, 1, 1, 300), pm = new T.PMREMGenerator(r); sc.environment = pm.fromScene(new RoomEnvironment(), .03).texture; sc.environmentIntensity = .34;
  const key = new T.DirectionalLight("#fff0dc", 2.35), troi = new T.DirectionalLight("#dcebf7", 1.25);
  for (const [l, c] of [[key, mem ? 1024 : 2048], [troi, mem ? 512 : 1024]]) { l.castShadow = true; l.shadow.mapSize.setScalar(c); l.shadow.bias = -.0006; l.shadow.normalBias = .03; l.shadow.radius = 3; sc.add(l, l.target); }
  const san = new T.Mesh(new T.PlaneGeometry(400, 400).rotateX(-PI / 2), new T.ShadowMaterial({ color: "#04121c", opacity: .5 })); san.receiveShadow = true; san.position.y = .003; san.renderOrder = -1; san.material.depthWrite = false; sc.add(san);
  const K = khoDo(() => doi());

  /* ── khung vẽ: cảnh → ảnh chồng → màn hình (nền chuyển màu + các ô nền) ── */
  const RT = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: mem ? 0 : yeu ? 2 : 4 }), AC = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false });
  const tamHinh = new T.Mesh(new T.PlaneGeometry(2, 2)), scT = new T.Scene(), camT = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); scT.add(tamHinh); tamHinh.frustumCulled = false;
  const VSH = "varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}";
  /* chồng ảnh: mới × a + cũ × (1 − a) */
  const mChong = new T.ShaderMaterial({ uniforms: { t: { value: null }, a: { value: 1 } }, vertexShader: VSH, fragmentShader: "uniform sampler2D t;uniform float a;varying vec2 vU;void main(){gl_FragColor=texture2D(t,vU)*a;}", depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusConstantAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusConstantAlphaFactor });
  const O = 8, mRa = new T.ShaderMaterial({ uniforms: { t: { value: null }, sz: { value: new T.Vector2() }, o: { value: Array.from({ length: O }, () => new T.Vector4()) }, oa: { value: new Array(O).fill(0) }, ph: { value: 1.06 }, dpr: { value: 1 } }, vertexShader: VSH, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D t;uniform vec2 sz;uniform vec4 o[${O}];uniform float oa[${O}];uniform float ph;uniform float dpr;varying vec2 vU;
      vec3 trungTinh(vec3 c){const float S=.76,D=.15;float x=min(c.r,min(c.g,c.b));float f=x<.08?x-6.25*x*x:.04;c-=f;float p=max(c.r,max(c.g,c.b));if(p<S)return c;float d=1.-S;float n=1.-d*d/(p+d-S);c*=n/p;float g=1.-1./(D*(p-n)+1.);return mix(c,vec3(n),g);}
      vec3 ra(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));}
      float hop(vec2 p,vec4 b,float r){vec2 h=b.zw*.5,q=abs(p-b.xy-h)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
      void main(){vec2 p=vec2(vU.x*sz.x,(1.-vU.y)*sz.y);vec2 q=(vU-vec2(.56,.6))*vec2(sz.x/max(sz.x,sz.y)*1.05,sz.y/max(sz.x,sz.y)*1.15);float d=length(q);vec3 a=vec3(.235,.385,.482),b=vec3(.165,.283,.363),c=vec3(.094,.172,.224);vec3 n=mix(a,b,smoothstep(0.,.36,d));n=mix(n,c,smoothstep(.3,.86,d));
        for(int i=0;i<${O};i++){float w=oa[i];if(w!=0.){float e=hop(p,o[i],18.);n=mix(n,w>0.?vec3(1.):vec3(0.,.05,.08),abs(w)*clamp(.5-e,0.,1.));}}
        vec4 s=texture2D(t,vU);vec3 m=s.a>.0005?ra(trungTinh(s.rgb/s.a*ph)):vec3(0.);float h=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;gl_FragColor=vec4(m*s.a+n*(1.-s.a)+h/255.,1.);}` });
  const veTam = (m, dich) => { tamHinh.material = m; r.setRenderTarget(dich); r.render(scT, camT); };

  /* ── máy quay: hướng cố định, chỉ dời chỗ ── */
  let W = 1, H = 1, F = 3000, PIT = .6, D0 = 40; const fw = V(), rt = V(1, 0, 0), up = V(), C0 = V(), C = V();
  function datMay() { PIT = (nho ? 36 : 33) * PI / 180; fw.set(0, -Math.sin(PIT), -Math.cos(PIT)); up.crossVectors(rt, fw).normalize(); F = Math.max(W, H) * 2.5; D0 = F / 60; C0.copy(fw).multiplyScalar(-D0); cam.fov = 2 * Math.atan(H / 2 / F) * 180 / PI; cam.aspect = W / H; cam.near = Math.max(1, D0 * .25); cam.far = D0 * 2.6; cam.updateProjectionMatrix(); cam.up.copy(up); }
  const xuong = (x, y) => { const d = V().copy(fw).multiplyScalar(F).addScaledVector(rt, x - W / 2).addScaledVector(up, H / 2 - y), t = -C0.y / d.y; return { p: C0.clone().addScaledVector(d, t), t }; };   /* điểm ảnh → mặt sàn */
  const len = p => { const d = p.clone().sub(cam.position), z = d.dot(fw); return [W / 2 + d.dot(rt) / z * F, H / 2 - d.dot(up) / z * F, F / z]; };

  /* ── chuyển động ── */
  const DS = new Set(); let raf = 0, truoc = 0, dem = 0, song = 0, sua = true, alive = true, an = document.hidden;
  const chay = (ms, f, xong, tre = 0, em = emDan) => { if (giam) { f(1); xong && xong(); doi(); return null; } const a = { t: -tre, ms, f, xong, em }; DS.add(a); doi(); return a; };
  const doi = () => { dem = 0; sua = true; if (!raf && alive && !an) raf = requestAnimationFrame(khung); };
  const thuc = (s = 6) => { if (!giam) { song = Math.max(song, s); doi(); } };   /* người cử động nhẹ thêm vài giây rồi nghỉ */

  /* ── các việc trên cảnh ── */
  const TR = new Map(), NG = new Map(); let dam = null, damXong = null, duong = null, tapTrung = "", lech = 0, lechT = 0, moTa = null;
  const matCung = Object.fromEntries(Object.entries(MAU).map(([k, c]) => [k, new T.MeshStandardMaterial({ color: new T.Color(c).multiplyScalar(k === "chua" ? .62 : .5), emissive: c, emissiveIntensity: k === "chua" ? .12 : .4, roughness: .8, envMapIntensity: .4 })]));
  const hinhCung = new Map(); const cung = (n, i) => { const k = n + "|" + i; if (!hinhCung.has(k)) { const kh = .034, b = 2 * CUNG0 / n, a0 = -CUNG0 + i * b + kh / 2, a1 = a0 + b - kh, s = new T.Shape(), m = Math.max(6, Math.round(40 / n)); for (let j = 0; j <= m; j++) { const a = a0 + (a1 - a0) * j / m; j ? s.lineTo(Math.sin(a) * R2, -Math.cos(a) * R2) : s.moveTo(Math.sin(a) * R2, -Math.cos(a) * R2); } for (let j = m; j >= 0; j--) { const a = a0 + (a1 - a0) * j / m; s.lineTo(Math.sin(a) * R1, -Math.cos(a) * R1); } const g = new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 2, curveSegments: 1 }); g.rotateX(-PI / 2); hinhCung.set(k, g); } return hinhCung.get(k); };
  const gocBuoc = (n, i) => -CUNG0 + (Math.min(n - 1, Math.max(0, i)) + .5) * 2 * CUNG0 / n;
  const quang = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), q = g.createRadialGradient(64, 64, 26, 64, 64, 64); q.addColorStop(0, "rgba(255,255,255,.95)"); q.addColorStop(.5, "rgba(255,255,255,.42)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  const matQuang = new T.MeshBasicMaterial({ map: quang, color: "#fff1cf", transparent: true, opacity: .2, depthWrite: false }), hinhQuang = new T.PlaneGeometry(1, 1).rotateX(-PI / 2), matVong = new T.MeshBasicMaterial({ color: "#ffe100" }), hinhVong = new T.RingGeometry(2.115, 2.165, 128).rotateX(-PI / 2);

  function veCung(s, b) { while (s.vong.children.length < b.length) s.vong.add(new T.Mesh()); s.vong.children.slice(b.length).forEach(m => s.vong.remove(m)); b.forEach((k, i) => { const m = s.vong.children[i]; m.geometry = cung(b.length, i); m.material = matCung[k] || matCung.chua; m.receiveShadow = true; m.castShadow = false; }); s.b = b.slice(); }
  function dungTram(d) { const g = new T.Group(), k = K.dung(d.loai, d.hinh), v = new T.Group(); k.position.y = CAODE; g.add(k, v); const q = new T.Mesh(hinhQuang, matQuang); q.scale.setScalar(R * 3.9); q.position.y = .006; q.renderOrder = -2; q.visible = false; const vg = new T.Mesh(hinhVong, matVong); vg.position.y = .012; vg.scale.setScalar(1 / (R * 3.9)); q.add(vg); g.add(q); sc.add(g); const s = { id: d.id, g, do: k.userData.do, khoi: k, vong: v, quang: q, x: 0, z: 0, k: 1, mo: 0, an: 1, yaw: 0, b: [], loai: d.loai + "|" + (d.hinh || "") }; TR.set(d.id, s); return s; }
  function apTram(s) { const q = Math.max(.0001, s.mo * s.an); s.g.visible = q > .004; s.g.position.set(s.x, 0, s.z); s.g.scale.setScalar(s.k * q); s.do.rotation.y = s.yaw + lech; }

  /* mô tả cảnh: { tram:[{id,loai,hinh,x,y,r,yaw,buoc,sang,ng}], duong:[id…], o:[{x,y,w,h,a}] } — x, y, r tính bằng điểm ảnh */
  function hien(m, lien) {
    moTa = m; const cu = new Set(TR.keys()), nhanh = lien || giam; let i = 0;
    for (const d of m.tram) {
      const q = xuong(d.x, d.y), k = d.r * q.t / R, dich = { x: q.p.x, z: q.p.z, k, yaw: d.yaw || 0 }; let s = TR.get(d.id); cu.delete(d.id);
      if (s && s.loai !== d.loai + "|" + (d.hinh || "")) { sc.remove(s.g); TR.delete(d.id); s = null; }
      if (!s) { s = dungTram(d); Object.assign(s, dich); veCung(s, d.buoc || []); if (nhanh) { s.mo = 1; apTram(s); } else { s.mo = 0; apTram(s); const z = s; chay(620, t => { z.mo = t; apTram(z); }, null, 40 + 75 * i, emNay); } }
      else { if (JSON.stringify(s.b) !== JSON.stringify(d.buoc || [])) veCung(s, d.buoc || []); if (nhanh) { Object.assign(s, dich); s.mo = 1; apTram(s); } else if (Math.hypot(s.x - dich.x, s.z - dich.z) > .01 || Math.abs(s.k - k) > .01 || s.mo < 1 || Math.abs(s.yaw - dich.yaw) > .01) { const a = { x: s.x, z: s.z, k: s.k, yaw: s.yaw, mo: s.mo }, z = s; if (z.ch) DS.delete(z.ch); z.ch = chay(720, t => { for (const n in dich) z[n] = a[n] + (dich[n] - a[n]) * t; z.mo = a.mo + (1 - a.mo) * t; apTram(z); }, null, 22 * i); } }
      s.quang.visible = !!d.sang; s.px = d; i++;
    }
    for (const id of cu) { const s = TR.get(id); TR.delete(id); if (nhanh) sc.remove(s.g); else { const a = s.mo; chay(240, t => { s.mo = a * (1 - t); apTram(s); }, () => sc.remove(s.g), 0, emDan); } }
    datNguoi(m, nhanh); veDuong(m, nhanh); mRa.uniforms.oa.value.fill(0); (m.o || []).slice(0, O).forEach((q, j) => { mRa.uniforms.o.value[j].set(q.x, q.y, q.w, q.h); mRa.uniforms.oa.value[j] = q.a; }); thuc(5); doi();
  }
  /* đường nối các việc: đi qua mép trước của từng đế */
  function diemDuong(ids) { const P = []; ids.forEach((id, i) => { const s = TR.get(id); if (!s) return; const d = s.px, q = xuong(d.x, d.y), k = d.r * q.t / R; P.push(V(q.p.x, 0, q.p.z)); if (i < ids.length - 1) { const n = m2(ids[i + 1]); if (n) P.push(V((q.p.x + n.x) / 2, 0, (q.p.z + n.z) / 2 + k * (nho ? .15 : .55))); } }); return P; }
  const m2 = id => { const s = TR.get(id); if (!s) return null; const q = xuong(s.px.x, s.px.y); return q.p; };
  function veDuong(m, nhanh) {
    if (duong) { const d = duong; duong = null; if (nhanh) sc.remove(d.q); else chay(200, t => { d.q.material.opacity = d.a * (1 - t); }, () => sc.remove(d.q)); }
    if (!m.duong || m.duong.length < 2) return; const P = diemDuong(m.duong), c = new T.CatmullRomCurve3(P, false, "centripetal", .5), n = 90, w = .15, v = [], ix = [], k = TR.get(m.duong[0]); const kw = m.tram.length ? m.tram[0].r * xuong(m.tram[0].x, m.tram[0].y).t / R : 1;
    for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n), t = c.getTangent(i / n), a = V(-t.z, 0, t.x).normalize().multiplyScalar(w * kw); v.push(p.x + a.x, .002, p.z + a.z, p.x - a.x, .002, p.z - a.z); if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); const mt = new T.MeshBasicMaterial({ color: "#cfe3f2", transparent: true, opacity: nho ? .13 : .2, depthWrite: false, side: T.DoubleSide }), q = new T.Mesh(g, mt); q.renderOrder = -3; sc.add(q); duong = { q, a: nho ? .13 : .2, c }; if (!nhanh) { mt.opacity = 0; const d = duong; chay(500, t => { mt.opacity = d.a * t; }, null, 260); }
  }

  /* ── người ── */
  const CHAN = { dung: "nghe", doc: "doc2", noi: "noi", nghe: "nghe", nghi: "nghi", votay: "votay", lam: "lamban", vay: "vay", di: "di", tho: "tho" };
  const nap = napNguoi(LOAI, o.nhe).then(kho => { const ds = []; LOAI.forEach(l => { for (let i = 0; i < CHO; i++) ds.push({ loai: l, ten: 1, da: .97 + i * .05 }); }); dam = damNguoi(kho, ds, { moi: 1.5 }); dam.ds = ds; dam.G.renderOrder = 1; sc.add(dam.G); ds.forEach((_, i) => { dam.an(i); }); dam.dung = new Map(); if (moTa) datNguoi(moTa, true); thuc(6); doi(); return true; }).catch(e => { console.warn("Không nạp được nhân vật", e); return false; });
  function xin(loai, id) { if (dam.dung.has(id)) return dam.dung.get(id); const b = new Set(dam.dung.values()); for (let i = 0; i < CHO; i++) { const j = LOAI.indexOf(loai) * CHO + i; if (!b.has(j)) { dam.dung.set(id, j); return j; } } return -1; }
  const choNguoi = (d, n) => { const s = xuong(d.x, d.y), k = d.r * s.t / R, b = (d.buoc || []).length || 1, th = n.vi === "trong" ? n.goc || 0 : gocBuoc(b, n.buoc || 0) + (n.le || 0), rr = n.vi === "trong" ? n.xa == null ? 1.15 : n.xa : 1.9, x = Math.sin(th) * rr, z = Math.cos(th) * rr; return { x: s.p.x + x * k, z: s.p.z + z * k, y: (n.vi === "trong" ? CAODE : .055) * k, r: n.quay == null ? kep(th, -1, 1) * .32 : n.quay, c: k * (n.co || 1.06) }; };
  function datNguoi(m, nhanh) {
    if (!dam) return; const cu = new Set(NG.keys());
    for (const d of m.tram) for (const n of d.ng || []) { const id = n.id + "@" + (n.rieng ? "" : d.id); cu.delete(id); const q = choNguoi(d, n); let p = NG.get(id); if (!p) { const j = xin(n.loai, id); if (j < 0) continue; p = { id, j, nu: n.loai[0] === "f", mo: nhanh ? 1 : 0, s: (j * 1.7) % 3, tram: d.id }; NG.set(id, p); Object.assign(p, q); if (!nhanh) { const z = p; chay(320, t => { z.mo = t; }, null, 320 + 60 * (j % 5)); } } else if (nhanh || p.tram === d.id && !p.di) { if (nhanh) Object.assign(p, q); else { const a = { x: p.x, z: p.z, y: p.y, c: p.c }, z = p; chay(720, t => { if (z.di) return; for (const h in a) z[h] = a[h] + (q[h] - a[h]) * t; }); p.r = q.r; } } else if (!p.di) Object.assign(p, q); p.tram = d.id; p.dang = CHAN[n.dang] || "nghe"; p.dich = q; p.n = n; }
    for (const id of cu) { const p = NG.get(id); NG.delete(id); const a = p.mo, j = p.j; const tat = () => { dam.an(j); dam.dung.delete(id); }; if (nhanh) tat(); else { BIEN.add(p); chay(160, t => { p.mo = a * (1 - t); }, () => { BIEN.delete(p); tat(); }); } }
  }
  const BIEN = new Set();
  function veNguoi(dt, dong) { if (!dam) return; for (const p of [...NG.values(), ...BIEN]) { if (dong) p.s += dt; const s = TR.get(p.tram), an2 = s ? s.an : 1; dam.dang(p.j, [{ ten: p.di ? "di" : p.dang, s: p.di ? p.ds : p.s }]); dam.tinh(); dam.mo(p.j, p.mo * (an2 > .6 ? 1 : an2 / .6)); if (p.mo * an2 < .02) { dam.an(p.j); continue; } dam.dat(p.x, p.y, p.z, p.r, p.c * (p.nu ? .945 : .975), 1.0); } dam.ghi(cam, H); }
  /* người đi từ việc này sang việc khác: vòng theo mép trước của đế, qua đường nối, rồi vòng tới đúng nấc */
  const vong = (d, a, b) => { const s = xuong(d.x, d.y), k = d.r * s.t / R, L = [], lim = CUNG0 + .1; a = kep(a, -lim, lim); b = kep(b, -lim, lim); const n = Math.max(1, Math.round(Math.abs(b - a) / .5)); for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n; L.push(V(s.p.x + Math.sin(t) * 2.16 * k, 0, s.p.z + Math.cos(t) * 2.16 * k)); } return L; };
  const goc = (d, x, z) => { const s = xuong(d.x, d.y); return Math.atan2(x - s.p.x, z - s.p.z); };
  function di(id, dich, xong) {
    const p = [...NG.values()].find(q => q.id.startsWith(id + "@")), d = moTa && moTa.tram.find(t => t.id === dich.tram), ket = () => { xong && xong(); }; if (!p || !d) return ket();
    const q = choNguoi(d, Object.assign({}, p.n, dich)), d0 = moTa.tram.find(t => t.id === p.tram), P = [V(p.x, 0, p.z)];
    if (d0 && d0.id !== d.id) { const g = V((d0.x + d.x) / 2, 0, 0), m = xuong((d0.x + d.x) / 2, (d0.y + d.y) / 2 + (nho ? 0 : d.r * .35)).p; P.push(...vong(d0, goc(d0, p.x, p.z), goc(d0, m.x, m.z)).slice(1), m, ...vong(d, goc(d, m.x, m.z), goc(d, q.x, q.z)).slice(0, -1)); } else if (d0) P.push(...vong(d, goc(d, p.x, p.z), goc(d, q.x, q.z)).slice(1, -1));
    P.push(V(q.x, 0, q.z)); const c = new T.CatmullRomCurve3(P, false, "centripetal"), L = c.getLength(); if (giam || L < .05) { Object.assign(p, q); p.tram = d.id; ket(); doi(); return; }
    const tg = kep(L / (2.1 * q.c) * 1000, 520, 3200), a = { y: p.y, c: p.c }; p.di = 1; p.ds = p.ds || 0; let t0 = 0, r0 = null; chay(tg, t => { const e = c.getPointAt(kep(t, 0, 1)), g = c.getTangentAt(kep(t, 0, 1)), w = Math.atan2(g.x, g.z); p.ds += (t - t0) * L / (1.28 * q.c); t0 = t; p.x = e.x; p.z = e.z; p.y = .03 * q.c + (q.y - .03 * q.c) * kep((t - .9) * 10, 0, 1); p.c = a.c + (q.c - a.c) * t; if (t < .9) { let dr = w - p.r; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); p.r += dr * .25; } else { if (r0 == null) r0 = p.r; let dr = q.r - r0; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); p.r = r0 + dr * kep((t - .9) * 10, 0, 1); } }, () => { p.di = 0; Object.assign(p, q); p.tram = d.id; ket(); thuc(5); }, 0, t => t);
  }

  function datCho(id, dich) { const p = [...NG.values()].find(q => q.id.startsWith(id + "@")), d = moTa && moTa.tram.find(t => t.id === dich.tram); if (!p || !d) return; Object.assign(p, choNguoi(d, Object.assign({}, p.n, dich))); p.tram = d.id; doi(); }

  /* ── phóng tới một việc: các việc khác lui đi ── */
  const mayQ = { a: V(), b: V() }; let chMay = null;
  const doiMay = (b, ms = 780) => { mayQ.a.copy(C); mayQ.b.copy(b); if (chMay) DS.delete(chMay); chMay = chay(ms, t => { C.lerpVectors(mayQ.a, mayQ.b, t); }, () => { chMay = null; }); };
  function phong(id, k, lien) { const s = TR.get(id); if (!s) return; tapTrung = id; const q = xuong(s.px.x, s.px.y), ks = s.px.r * q.t / R, Z = F * ks * R / k.r, P = V(q.p.x, 0, q.p.z), b = P.addScaledVector(rt, -(k.x - W / 2) * Z / F).addScaledVector(up, -(H / 2 - k.y) * Z / F).addScaledVector(fw, -Z); if (lien) C.copy(b); else doiMay(b); for (const z of TR.values()) { const dich = z.id === id ? 1 : 0, a = z.an; if (a === dich) continue; if (lien) { z.an = dich; apTram(z); } else chay(dich ? 420 : 300, t => { z.an = a + (dich - a) * t; apTram(z); }); } if (duong) duong.q.visible = false; thuc(6); doi(); }
  function thoat(lien) { if (!tapTrung) return; tapTrung = ""; if (lien) C.copy(C0); else doiMay(C0, 700); let i = 0; for (const z of TR.values()) { const a = z.an; if (a === 1) continue; if (lien) { z.an = 1; apTram(z); } else chay(520, t => { z.an = a + (1 - a) * t; apTram(z); }, null, 90 + 40 * i++, emNay); } if (duong) duong.q.visible = true; thuc(5); doi(); }

  /* ── một khung hình ── */
  const j0 = V(), dirK = V(-.52, .86, .62).normalize(), t1 = V(), t2 = V();
  function anhSang(k) {   /* k = −1: đang chuyển động; k ≥ 0: lượt chồng thứ k, nguồn sáng xê dịch để bóng mềm và góc khuất tối dần */
    const g = tapTrung && TR.get(tapTrung), tam = g ? V(g.x, .6, g.z) : TAM.clone(), bk = g ? g.k * 3.4 : BK; const n = k < 0 ? 0 : k + 1, a = halton(n, 2) * PI * 2, q = k < 0 ? 0 : Math.sqrt(halton(n, 3)) * .075; t1.crossVectors(dirK, UP).normalize(); t2.crossVectors(t1, dirK); j0.copy(dirK).addScaledVector(t1, Math.cos(a) * q).addScaledVector(t2, Math.sin(a) * q).normalize(); key.position.copy(tam).addScaledVector(j0, bk * 2.2); key.target.position.copy(tam);
    if (k < 0) j0.set(.12, 1, .2).normalize(); else { const u = halton(n, 5), w = halton(n, 7) * PI * 2, s = Math.sqrt(u) * .94, c = Math.sqrt(1 - s * s); j0.set(s * Math.cos(w), c, s * Math.sin(w)); } troi.position.copy(tam).addScaledVector(j0, bk * 2.2); troi.target.position.copy(tam); key.target.updateMatrixWorld(); troi.target.updateMatrixWorld();
    for (const l of [key, troi]) { const s = l.shadow.camera; if (Math.abs(s.right - bk) > .05) { s.left = s.bottom = -bk; s.right = s.top = bk; s.near = .1; s.far = bk * 4.6; s.updateProjectionMatrix(); } }
  }
  /* rê chuột vào một việc: đế nhích lên nhẹ */
  function re(id) { for (const z of TR.values()) { const d = z.id === id ? 1.045 : 1, a = z.g.scale.x / (z.k * Math.max(.0001, z.mo * z.an)); if (z.reT === d || z.an < 1 || z.mo < 1) continue; z.reT = d; chay(180, t => { z.g.scale.setScalar(z.k * z.mo * z.an * (a + (d - a) * t)); }, null, 0, emRa); } }
  let TAM = V(0, .6, 0), BK = 12; const doTam = () => { const b = new T.Box3(); if (moTa) for (const d of moTa.tram) { const q = xuong(d.x, d.y), k = d.r * q.t; b.expandByPoint(V(q.p.x - k * 1.5, 0, q.p.z - k * 1.4)); b.expandByPoint(V(q.p.x + k * 1.5, k * 1.6, q.p.z + k * 1.5)); } if (b.isEmpty()) return; b.getCenter(TAM); BK = b.getSize(V()).length() / 2; };
  function ve(k) {
    if (k <= 0) doTam(); cam.position.copy(C); cam.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(rt, up, fw.clone().negate())); if (k >= 0) cam.setViewOffset(cv.width, cv.height, halton(k + 1, 2) - .5, halton(k + 1, 3) - .5, cv.width, cv.height); else cam.clearViewOffset(); cam.updateMatrixWorld(); anhSang(k);
    r.setRenderTarget(RT); r.clear(); r.render(sc, cam); let t = RT.texture;
    if (k >= 0) { const a = 1 / (k + 1); mChong.uniforms.t.value = RT.texture; mChong.uniforms.a.value = a; mChong.blendAlpha = a; r.setRenderTarget(AC); if (k === 0) { r.clear(); } veTam(mChong, AC); t = AC.texture; }
    mRa.uniforms.t.value = t; veTam(mRa, null);
  }
  function khung(now) {
    raf = 0; if (!alive || an) return; const dt = Math.min(.05, truoc ? (now - truoc) / 1000 : .016); truoc = now; let dong = false;
    for (const a of [...DS]) { a.t += dt * 1000; if (a.t < 0) { dong = true; continue; } const t = Math.min(1, a.t / a.ms); a.f(a.em(t)); if (t >= 1) { DS.delete(a); a.xong && a.xong(); } dong = true; }
    if (Math.abs(lechT - lech) > .0015) { lech += (lechT - lech) * Math.min(1, dt * 9); for (const s of TR.values()) s.do.rotation.y = s.yaw + lech; dong = true; } else if (lech !== lechT) { lech = lechT; for (const s of TR.values()) s.do.rotation.y = s.yaw + lech; }
    if (song > 0) { song -= dt; dong = true; }
    if (dong) { veNguoi(dt, true); ve(-1); dem = 0; if (!mem) nhip(dt); raf = requestAnimationFrame(khung); return; }
    if (sua) { veNguoi(0, false); sua = false; dem = 0; }
    if (dem < soMau) { ve(dem++); if (dem < soMau) raf = requestAnimationFrame(khung); else { truoc = 0; o.khiYen && o.khiYen(); } }
  }
  /* máy yếu: hạ độ nét khi đang chuyển động chậm */
  let cham = 0; function nhip(dt) { if (dt > .034) cham++; else cham = Math.max(0, cham - .5); if (cham > 24 && tyLe > .62) { cham = 0; tyLe *= .8; co(W, H, true); } }

  function co(w, h, giu) { W = Math.max(1, w); H = Math.max(1, h); nho = W < 720; const d = Math.min(o.dpr || devicePixelRatio || 1, yeu ? 1.4 : 2) * tyLe; r.setPixelRatio(d); r.setSize(W, H, false); cv.style.width = W + "px"; cv.style.height = H + "px"; RT.setSize(cv.width, cv.height); AC.setSize(cv.width, cv.height); mRa.uniforms.sz.value.set(W, H); mRa.uniforms.dpr.value = d; if (!giu) { datMay(); C.copy(C0); tapTrung = ""; for (const s of TR.values()) s.an = 1; } doi(); }
  const hienTrang = () => { an = document.hidden; if (!an) doi(); }; document.addEventListener("visibilitychange", hienTrang); cv.addEventListener("webglcontextlost", e => { e.preventDefault(); alive = false; o.khiMat && o.khiMat(); });
  datMay(); C.copy(C0);
  return { hien, phong, thoat, di, datCho, re, co, thuc, doi, nap, len, cv, mem,
    /* xoay nhẹ mọi đồ vật quanh đế của nó (kéo tay hoặc rê chuột) */
    xoay(x) { lechT = kep(x, -1.5, 1.5); doi(); }, get goc() { return lechT; },
    buoc(id, b) { const s = TR.get(id); if (!s) return; const cu = s.b, i = b.findIndex((k, j) => k !== cu[j]); veCung(s, b); if (s.px) s.px.buoc = b; if (i >= 0 && !giam) { const m = s.vong.children[i]; chay(460, t => { m.scale.y = 1 + Math.sin(t * PI) * 5; m.position.y = Math.sin(t * PI) * .06; }, () => { m.scale.y = 1; m.position.y = 0; }); } doi(); },
    dang(id, d) { for (const p of NG.values()) if (p.id.startsWith(id + "@")) p.dang = CHAN[d] || d; thuc(4); },
    set giam(x) { giam = x; }, get tapTrung() { return tapTrung; }, choDuong: () => duong && duong.c,
    async yen() { await nap; while (K.dangCho() > 0) await new Promise(t => setTimeout(t, 60)); doi(); }, get dem() { return dem; }, get soMau() { return soMau; }, dangChay: () => DS.size > 0 || song > 0,
    dong() { alive = false; cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", hienTrang); r.dispose(); cv.remove(); } };
}
