/* ════════════════════════════════════════════════════════════════════
   MMH_NameMatch.gs (22/12/2026) — bộ so tên cơ sở y tế (hàm thuần wn*), CHÉP NGUYÊN phần "BỘ SO TÊN" của
   backends/tender-info/MMH_WatchNames.gs (sửa 1 nơi chép sang nơi kia). Dùng ở RH_KeyAcc.gs: khách CRM ⇄ bệnh viện trong kho Thị trường thầu.
   ════════════════════════════════════════════════════════════════════ */
var WN = { AUTO: 90, ASK: 65 };

/* ══════════ BỘ SO TÊN (thuần — không gọi dịch vụ Google) ══════════ */
var WN_PROV = [['Hà Nội', ['Hà Nội']], ['Bắc Ninh', ['Bắc Ninh', 'Bắc Giang']], ['Quảng Ninh', ['Quảng Ninh']], ['Hải Phòng', ['Hải Phòng', 'Hải Dương']],
  ['Hưng Yên', ['Hưng Yên', 'Thái Bình']], ['Ninh Bình', ['Ninh Bình', 'Nam Định', 'Hà Nam']], ['Cao Bằng', ['Cao Bằng']], ['Tuyên Quang', ['Tuyên Quang', 'Hà Giang']],
  ['Lào Cai', ['Lào Cai', 'Yên Bái']], ['Thái Nguyên', ['Thái Nguyên', 'Bắc Kạn', 'Bắc Cạn']], ['Lạng Sơn', ['Lạng Sơn']], ['Phú Thọ', ['Phú Thọ', 'Vĩnh Phúc', 'Hòa Bình', 'Hoà Bình']],
  ['Điện Biên', ['Điện Biên']], ['Lai Châu', ['Lai Châu']], ['Sơn La', ['Sơn La']], ['Thanh Hóa', ['Thanh Hóa', 'Thanh Hoá']], ['Nghệ An', ['Nghệ An']], ['Hà Tĩnh', ['Hà Tĩnh']],
  ['Quảng Trị', ['Quảng Trị', 'Quảng Bình']], ['Huế', ['Thừa Thiên Huế', 'Thừa Thiên - Huế', 'TT Huế', 'Huế']], ['Đà Nẵng', ['Đà Nẵng', 'Quảng Nam']], ['Quảng Ngãi', ['Quảng Ngãi', 'Kon Tum']],
  ['Khánh Hòa', ['Khánh Hòa', 'Khánh Hoà', 'Ninh Thuận']], ['Gia Lai', ['Gia Lai', 'Bình Định']], ['Đắk Lắk', ['Đắk Lắk', 'Đắc Lắc', 'Dak Lak', 'Phú Yên']],
  ['Lâm Đồng', ['Lâm Đồng', 'Đắk Nông', 'Đắc Nông', 'Bình Thuận']], ['Tây Ninh', ['Tây Ninh', 'Long An']], ['Đồng Nai', ['Đồng Nai', 'Bình Phước']],
  ['Hồ Chí Minh', ['Hồ Chí Minh', 'TP HCM', 'TPHCM', 'HCM', 'Sài Gòn', 'Bình Dương', 'Bà Rịa - Vũng Tàu', 'Bà Rịa Vũng Tàu', 'Vũng Tàu']],
  ['Vĩnh Long', ['Vĩnh Long', 'Bến Tre', 'Trà Vinh']], ['Đồng Tháp', ['Đồng Tháp', 'Tiền Giang']], ['An Giang', ['An Giang', 'Kiên Giang']],
  ['Cần Thơ', ['Cần Thơ', 'Hậu Giang', 'Sóc Trăng']], ['Cà Mau', ['Cà Mau', 'Bạc Liêu']]];
function wnFold_(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim();
}
var WN_PIX = null;
function wnProvIx_() {
  if (WN_PIX) return WN_PIX;
  WN_PIX = [];
  WN_PROV.forEach(function (p) { p[1].concat([p[0]]).forEach(function (o) { WN_PIX.push([' ' + wnFold_(o) + ' ', p[0]]); }); });
  WN_PIX.sort(function (a, b) { return b[0].length - a[0].length; });
  return WN_PIX;
}
/** tỉnh (cũ / mới, chữ tự do) ⇒ tên 1 trong 34 tỉnh mới, không nhận ra ⇒ '' */
function wnProv_(s) {
  const t = ' ' + wnFold_(s) + ' ';
  if (t.length < 3) return '';
  const ix = wnProvIx_();
  for (let i = 0; i < ix.length; i++) if (t.indexOf(ix[i][0]) >= 0) return ix[i][1];
  return '';
}
/** khoá tên: bỏ dấu, mở viết tắt, bỏ "tỉnh / thành phố", bỏ khoảng trắng */
function wnKey_(s) {
  return wnFold_(s).replace(/^(chu dau tu|ben moi thau|cdt|bmt)\s+/, '').replace(/^(chi nhanh\s+)?(cong ty (co phan|tnhh( mtv| mot thanh vien)?)?)\s+(?=benh vien|phong kham|nha khoa)/, '')
    .replace(/\bbvdkkv\b/g, 'benh vien da khoa khu vuc').replace(/\bbvdk\b/g, 'benh vien da khoa').replace(/\bbvyhct\b/g, 'benh vien y hoc co truyen')
    .replace(/\bbv\b/g, 'benh vien').replace(/\bttyt\b/g, 'trung tam y te').replace(/\bdkkv\b/g, 'da khoa khu vuc').replace(/\bdk\b/g, 'da khoa')
    .replace(/\btw\b/g, 'trung uong').replace(/\bdhyd\b/g, 'dai hoc y duoc').replace(/\bdh\b/g, 'dai hoc').replace(/\btphcm\b|\bhcm\b/g, 'ho chi minh')
    .replace(/\b(tinh|thanh pho|tp)\s+(?=[a-z])/g, '').replace(/\b(huyen|thi xa|thi tran)\s+(?=[a-z])/g, '').replace(/\bquan\s+(?!y\b|doi\b|dan\b|khu\b)(?=[a-z])/g, '').replace(/[^a-z0-9]/g, '');
}
var WN_STOP = { benh: 1, vien: 1, da: 1, khoa: 1, trung: 1, tam: 1, y: 1, te: 1, tinh: 1, thanh: 1, pho: 1, tp: 1, huyen: 1, quan: 1, thi: 1, xa: 1, so: 1,
  khu: 1, vuc: 1, cong: 1, ty: 1, tnhh: 1, co: 1, phan: 1, mot: 1, chu: 1, dau: 1, tu: 1, va: 1, cac: 1, ban: 1, ly: 1, du: 1 };
function wnToks_(s) {
  const t = wnFold_(s).replace(/\bbvdk\b/g, 'benh vien da khoa').replace(/\bbv\b/g, 'benh vien').replace(/\bttyt\b/g, 'trung tam y te').replace(/\btw\b/g, 'trung uong')
    .split(' ').filter(function (w) { return w && !WN_STOP[w]; });
  const o = {}; t.forEach(function (w) { o[w] = 1; }); return Object.keys(o);
}
function wnDice_(a, b) {
  if (!a.length || !b.length) return 0;
  let n = 0; const B = {}; b.forEach(function (w) { B[w] = 1; });
  a.forEach(function (w) { if (B[w]) n++; });
  return 2 * n / (a.length + b.length);
}
/** danh sách chủ đầu tư [[tên, khmt, tbmt, kqdt, last, tỉnh]] ⇒ chỉ mục để so */
function wnIndex_(list) {
  const ix = { byKey: {}, byProv: {}, all: [] };
  (list || []).forEach(function (r) {
    const name = String(r[0] || '').trim(); if (!name) return;
    const x = { name: name, key: wnKey_(name), p: wnProv_(r[5]) || wnProv_(name), toks: wnToks_(name), n: (+r[1] || 0) + (+r[2] || 0) + (+r[3] || 0) };
    if (x.key.length < 4) return;
    ix.all.push(x);
    (ix.byKey[x.key] = ix.byKey[x.key] || []).push(x);
    (ix.byProv[x.p || '?'] = ix.byProv[x.p || '?'] || []).push(x);
  });
  return ix;
}
/* loại cơ sở + chuyên khoa + số hiệu: 2 tên khác loại (bệnh viện ≠ trạm y tế ≠ trường), khác chuyên khoa (Mắt ≠ đa khoa) hoặc khác số (Quân y 175 ≠ 211) ⇒ không phải 1 nơi */
var WN_SPEC = ['mat', 'rang ham mat', 'nha khoa', 'nhi', 'san', 'phu san', 'phoi', 'lao', 'ung buou', 'tam than', 'da lieu', 'y hoc co truyen', 'phuc hoi chuc nang', 'tim', 'noi tiet', 'chan thuong chinh hinh', 'bong', 'tai mui hong', 'lao khoa', 'huyet hoc', 'truyen mau', 'nhiet doi', 'than kinh', 'thanh nhan', 'quan y', 'cong an', 'buu dien', 'giao thong'];
function wnKind_(f) {
  f = ' ' + f + ' ';
  if (/ so y te /.test(f)) return 'so';
  if (/ tram y te /.test(f)) return 'tyt';
  if (/ trung tam y te /.test(f)) return 'ttyt';
  if (/ benh vien | bv /.test(f)) return 'bv';
  if (/ phong kham | nha khoa /.test(f)) return 'pk';
  if (/ hoc vien | truong | dai hoc /.test(f)) return 'edu';
  if (/ vien /.test(f)) return 'bv';
  if (/ trung tam /.test(f)) return 'tt';
  return 'other';
}
/* tên tỉnh cũ có trong tên (Mắt Nam Định ≠ Mắt Ninh Bình dù cùng tỉnh mới) */
var WN_OLD = null;
function wnOld_(f) {
  if (!WN_OLD) {
    WN_OLD = []; const ali = { 'ba ria vung tau': 'brvt', 'ba ria': 'brvt', 'vung tau': 'brvt', 'tp hcm': 'hcm', 'tphcm': 'hcm', 'hcm': 'hcm', 'sai gon': 'hcm', 'ho chi minh': 'hcm', 'thua thien hue': 'hue', 'tt hue': 'hue', 'hue': 'hue', 'bac can': 'bac kan', 'hoa binh': 'hoa binh', 'thanh hoa': 'thanh hoa', 'khanh hoa': 'khanh hoa', 'dac lac': 'dak lak', 'dak lak': 'dak lak', 'dac nong': 'dak nong' };
    WN_PROV.forEach(function (g) { g[1].forEach(function (o) { const k = wnFold_(o); WN_OLD.push([' ' + k + ' ', ali[k] || k]); }); });
    Object.keys(ali).forEach(function (k) { WN_OLD.push([' ' + k + ' ', ali[k]]); });
    WN_OLD.sort(function (a, b) { return b[0].length - a[0].length; });
  }
  const t = ' ' + f + ' ';
  for (let i = 0; i < WN_OLD.length; i++) if (t.indexOf(WN_OLD[i][0]) >= 0) return WN_OLD[i][1];
  return '';
}
function wnSig_(name) {
  const f = wnFold_(name).replace(/\bbvdk\b/g, 'benh vien da khoa').replace(/\bbv\b/g, 'benh vien').replace(/\bttyt\b/g, 'trung tam y te').replace(/\bpk\b/g, 'phong kham');
  const sp = WN_SPEC.filter(function (k) { return (' ' + f + ' ').indexOf(' ' + k + ' ') >= 0; }).sort().join(',');
  const nums = (f.match(/\b\d+\b/g) || []).filter(function (n) { return n.length < 5; }).sort().join(',');
  return { kind: wnKind_(f), spec: sp, nums: nums, op: wnOld_(f) };
}
/** 2 tên có thể là 1 nơi không (loại · chuyên khoa · số hiệu không mâu thuẫn) */
function wnCompat_(a, b) {
  if (a.kind !== b.kind && !(a.kind === 'other' || b.kind === 'other' || a.kind === 'tt' || b.kind === 'tt')) return false;
  if (a.spec !== b.spec) return false;
  if (a.nums !== b.nums) return false;
  if (a.op && b.op && a.op !== b.op) return false;
  return true;
}
/* tên dạng "TTYT huyện X / trạm y tế / BVĐK khu vực X" hay trùng giữa các tỉnh ⇒ chỉ tự khớp khi biết tỉnh */
function wnGeneric_(key) { return key.length < 13 || /^(trungtamyte|tramyte|phongkham|nhakhoa|benhviendakhoa(khuvuc|huyen|quan(?!y)|thixa|thanhpho)|benhvien(huyen|quan(?!y|doi|dan|khu)|thixa))/.test(key); }

/**
 * ent = {name, alt:[tên khác — tên chuẩn / tên danh mục], prov, no:[tên CĐT người dùng đã chọn "Không phải"], ok: tên CĐT đã xác nhận ở nguồn khác}
 * ⇒ {inv, also:[tên CĐT khác cùng khoá — cùng 1 nơi viết khác], score, how, st:'auto'|'ask'|'none', cands:[[tên, điểm, tỉnh, số gói]]}
 */
function wnMatch_(ix, ent) {
  const names = [ent.name].concat(ent.alt || []).filter(function (s) { return s && String(s).trim(); });
  const P = wnProv_(ent.prov) || names.map(wnProv_).filter(String)[0] || '';
  const bad = {}; (ent.no || []).forEach(function (n) { bad[wnKey_(n)] = 1; });
  const sig = names.map(wnSig_);
  // loại khách theo CRM (cột Type: Clinic / Lab / University / Hospital…) khi tên không tự nói loại — "Ân Tâm" (phòng khám) ≠ "Bệnh viện An Bình"
  const tf = wnFold_(ent.type), tk = /clinic|phong kham|nha khoa|\blab|labo|dealer|distributor|\bnpp\b|dai ly|pharma|cong ty/.test(tf) ? 'pk' : /univ|dai hoc|truong|school|college/.test(tf) ? 'edu' : /hospital|benh vien/.test(tf) ? 'bv' : '';
  if (tk) sig.forEach(function (g) { if (g.kind === 'other' || g.kind === 'tt') g.kind = tk; });
  const cand = {};
  const put = function (x, s, how) { if (bad[x.key]) return; const c = cand[x.name]; if (!c || c.s < s) cand[x.name] = { x: x, s: s, how: how }; };
  if (ent.ok) { (ix.byKey[wnKey_(ent.ok)] || []).forEach(function (ok) { put(ok, 98, 'đã xác nhận ở nguồn khác'); }); }
  names.forEach(function (nm, ni) {
    const k = wnKey_(nm); if (k.length < 6) return;
    const same = ix.byKey[k] || [];
    same.forEach(function (x) {
      if (P && x.p && x.p !== P) put(x, 60, 'tên trùng · khác tỉnh');
      else if (P && x.p) put(x, ni ? 96 : 100, ni ? 'tên chuẩn trùng' : 'tên trùng');
      else if (same.length === 1 && !wnGeneric_(k) && wnCompat_(sig[ni], x.sig || (x.sig = wnSig_(x.name)))) put(x, ni ? 92 : 94, (ni ? 'tên chuẩn trùng' : 'tên trùng') + ' · tên riêng');   // tên riêng của bệnh viện, chỉ 1 chủ đầu tư mang tên này
      else put(x, 86, 'tên trùng · chưa rõ tỉnh');
    });
  });
  if (P) {
    const PT = {}; WN_PROV.forEach(function (g) { if (g[0] === P) g[1].concat([g[0]]).forEach(function (o) { wnFold_(o).split(' ').forEach(function (w) { PT[w] = 1; }); }); });
    const rid = function (a) { return a.filter(function (w) { return !PT[w]; }); };   // bỏ từ là tên tỉnh (Hà Tĩnh…) khi so từ riêng
    const T = names.map(function (n) { return rid(wnToks_(n)); }), K = names.map(wnKey_);
    (ix.byProv[P] || []).concat(ix.byProv['?'] || []).forEach(function (x) {
      if (cand[x.name] && cand[x.name].s >= 90) return;
      const xs = x.sig || (x.sig = wnSig_(x.name));
      let best = 0, how = '';
      K.forEach(function (k, i) {
        if (!wnCompat_(sig[i], xs)) return;
        if (xs.kind === 'other' && sig[i].kind !== 'other') return;   // "Trung đoàn 8", "Công an tỉnh" không phải cơ sở y tế
        if (k.length >= 12 && x.key.length >= 12 && k !== x.key && (x.key.indexOf(k) >= 0 || k.indexOf(x.key) >= 0)) { if (80 > best) { best = 80; how = 'tên nằm trong tên kia'; } }
        const xt = rid(x.toks), d = wnDice_(T[i], xt);
        if (d >= 0.67 && T[i].length >= 1 && xt.length >= 1) { const s = Math.round(45 + 40 * d); if (s > best) { best = s; how = 'gần giống (' + Math.round(d * 100) + '% từ riêng)'; } }
      });
      if (best && !x.p) { best = Math.min(best, 82); how += ' · chưa rõ tỉnh'; }   // chủ đầu tư không ghi tỉnh ⇒ chỉ gợi ý, không tự khớp
      if (best >= WN.ASK) put(x, best, how);
    });
  }
  const C = Object.keys(cand).map(function (k) { return cand[k]; }).sort(function (a, b) { return b.s - a.s || b.x.n - a.x.n; });
  if (!C.length) return { inv: '', also: [], score: 0, how: '', st: 'none', cands: [] };
  const top = C[0], near = C.filter(function (c) { return c.s >= WN.AUTO - 5; });
  // nhiều tên gần bằng điểm nhưng CÙNG khoá (vd. "BVĐK Sóc Trăng" · "BVĐK tỉnh Sóc Trăng") = 1 nơi viết khác ⇒ gộp, không phải tên trùng
  const sameKey = near.every(function (c) { return c.x.key === top.x.key; });
  const also = sameKey ? near.slice(1).map(function (c) { return c.x.name; }) : [];
  const rest = C.filter(function (c) { return !(sameKey && c.x.key === top.x.key); });
  const cands = (sameKey ? [top].concat(rest) : C).slice(0, 4).map(function (c) { return [c.x.name, c.s, c.x.p, c.x.n]; });
  const clear = top.s >= WN.AUTO && sameKey;
  return { inv: top.x.name, also: also, score: top.s, how: top.how + (also.length ? ' · gộp ' + (also.length + 1) + ' cách viết' : '') + (!sameKey ? ' · có ' + near.length + ' tên gần bằng nhau' : ''),
    st: clear ? 'auto' : top.s >= WN.ASK ? 'ask' : 'none', cands: cands };
}
