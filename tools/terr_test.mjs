// Kiểm luật địa bàn Surgical (MMH_Terr.gs): các bản sao giống hệt nhau, bản Python ra cùng kết quả, mốc 04/01/2027 đúng. Chạy: node tools/terr_test.mjs
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), F = 'backends/crm-surgical/MMH_Terr.gs', src = fs.readFileSync(path.join(ROOT, F), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('✗', t); } else console.log('✓', t); };
for (const f of ['backends/tender-info/MMH_Terr.gs', 'backends/cust-data/MMH_Terr.gs']) ok(fs.readFileSync(path.join(ROOT, f), 'utf8') === src, f + ' giống bản gốc');
for (const f of ['../tender-result/map/terr.js', '../Tender-Result/map/terr.js', '../mmh-crm/wmap/terr.js', '../MMH-CRM/wmap/terr.js']) if (fs.existsSync(path.join(ROOT, f))) ok(fs.readFileSync(path.join(ROOT, f), 'utf8') === src, f + ' giống bản gốc');
const G = vm.createContext({ Date }); vm.runInContext(src, G);
const A = '2027-01-04', B = '2027-01-03', V = 'Viet Ha', T = 'Thang', K = 'Khang';
const C = [ // tỉnh, tên cơ sở, địa chỉ, loại SP, PIC từ 04/01/2027
  ['Hà Nội', 'Bệnh viện Mắt Trung ương', '', [], T], ['Hà Nội', 'Bệnh viện Răng Hàm Mặt Trung ương Hà Nội', '', [], V], ['Ha Noi', 'BỆNH VIỆN MẮT HÀ NỘI 2', '', [], V], ['Hà Nội', 'Bệnh viện Hữu nghị Việt Đức', '', [], T],
  ['Hà Nội', 'Bệnh viện Hữu nghị Việt Đức, cơ sở Ngọc Hồi (ĐK Nông nghiệp cũ)', '', [], V], ['TP. Hà Nội', 'Bệnh viện E', '', [], T], ['Hà Nội', 'Trung tâm Tim mạch - Bệnh viện E', '', [], V], ['Hà Nội', 'Bệnh viện 19-8, Bộ Công an', 'Phường Từ Liêm, Hà Nội', [], V],
  ['Hà Nội', 'Bệnh viện Thanh Nhàn', '42 Thanh Nhàn, Phường Bạch Mai', [], V], ['Hà Nội', 'Bệnh viện Bạch Mai', '', [], T], ['Hà Nội', 'Bệnh viện Mắt Sài Gòn - Hà Nội (chi nhánh số 1)', '', [], V], ['Hà Nội', 'Bệnh viện Mắt Quốc tế Việt - Nga Hà Nội', '', [], T],
  ['Hà Nội', 'Phòng khám Mắt Thử', 'Quận Long Biên', [], T], ['Hà Nội', 'Phòng khám Mắt Thử', 'Quận Hà Đông', [], V], ['Hà Nội', 'Sở Y tế Hà Nội', '', [], V], ['Hưng Yên', 'Bệnh viện Mắt Thái Bình', '', [], V], ['Thái Bình', '', '', [], V], ['Bắc Giang', '', '', [], V],
  ['Nghe An', '', '', [], V], ['Hải Phòng', '', '', [], T], ['Quảng Bình', '', '', [], T], ['Hue', '', '', [], T], ['Đà Nẵng', 'Bệnh viện Đà Nẵng', '', [], T], ['Đà Nẵng', 'Bệnh viện Đà Nẵng', '', ['ghim'], K], ['Đà Nẵng', 'Bệnh viện Đà Nẵng', '', ['ghim', 'dao'], T],
  ['Đà Nẵng', 'Bệnh viện Đa khoa khu vực Tam Kỳ', '', [], K], ['Quảng Nam', '', '', [], K], ['Quảng Ngãi', '', '', [], K], ['TP HCM', 'Bệnh viện Mắt', '', [], K], ['Cà Mau', '', '', [], K], ['', 'x', '', [], '']];
for (const [p, n, a, k, w] of C) { const r = G.terrWho_({ prov: p, name: n, addr: a, kinds: k, day: A }); ok(r.pic === w, `${p} · ${n || '—'}${k.length ? ' · ' + k : ''} ⇒ ${r.pic}${r.sure ? '' : ' (không rõ)'}`); }
ok(C.every(([p, n, a, k, w]) => { const r = G.terrWho_({ prov: p, name: n, addr: a, kinds: k, day: B }); return r.pic === (w === T ? V : w); }), 'trước 04/01/2027: Viet Ha đứng tên cả miền Bắc');
ok(G.terrTo_({ prov: 'Hải Phòng', day: B }).join() === V + ',' + T && G.terrTo_({ prov: 'Hải Phòng', day: A }).join() === T, 'người nhận tin trước / sau mốc');
ok(G.terrTo_({ prov: 'Hà Nội', name: 'Sở Y tế Hà Nội', day: A }).join() === V + ',' + T, 'Hà Nội không rõ bệnh viện ⇒ cả hai');
ok(G.terrFix_('Khang', { prov: 'Ha Noi', name: 'BỆNH VIỆN MẮT SÀI GÒN - HÀ NỘI', day: A }) === V && G.terrFix_('Khang', { prov: 'Ha Noi', name: 'x', day: B }) === 'Khang' && G.terrFix_('Khang', { prov: 'Ho Chi Minh', day: A }) === 'Khang', 'terrFix_');
const py = JSON.parse(execFileSync('python3', ['-c', `import sys,json; sys.path.insert(0,'${ROOT}/tools'); import terr
print(json.dumps([[terr.who(p,n,a,k,d) for p,n,a,k,_ in json.loads(sys.stdin.read())] for d in ['${A}']] if 0 else [[list(terr.who(p,n,a,k,d)) for p,n,a,k,_ in C] for C in [json.loads(sys.stdin.read())] for d in ['${A}','${B}']]))`], { input: JSON.stringify(C) }));
[A, B].forEach((d, i) => ok(C.every(([p, n, a, k], j) => { const r = G.terrWho_({ prov: p, name: n, addr: a, kinds: k, day: d }), q = py[i][j]; return r.pic === q[0] && r.zone === q[1] && r.sure === q[2]; }), 'bản Python cùng kết quả · ngày ' + d));
// máy chủ thầu: người nhận tin theo địa bàn + ghim da Đà Nẵng
{ const { ctx } = await import('./crm/gas_ctx.mjs'); const { c, run } = ctx('tender-info'); c.DAY = A; run('terrDay_ = function () { return DAY; }');
  const who = (o, d) => { c.DAY = d; return run('nppmWho_(' + JSON.stringify(o) + ')').to.join(); };
  ok(who({ prov: 'Hà Nội', text: 'Bệnh viện Mắt Trung ương' }, A) === T && who({ prov: 'Hà Nội', text: 'Bệnh viện Mắt Trung ương' }, B) === V + ',' + T && who({ prov: 'Nghệ An', text: 'Bệnh viện Mắt Nghệ An' }, A) === V && who({ prov: '', text: 'x', force: 'khang' }, A) === K, 'thư gói NPP tới đúng Sales');
  c.DAY = A; const bk = (...a) => run('wtbkPic_(' + a.map(x => JSON.stringify(x)).join(',') + ')');
  ok(bk('Nhãn khoa', 'Hà Nội', 'Bệnh viện Mắt Hà Nội\nMua vật tư Bệnh viện Mắt Trung ương', 'MK-DAO') === V && bk('Ngoại khoa', 'Đà Nẵng', 'Bệnh viện Đà Nẵng\nx', 'NG-MANIPLER') === K && bk('Nha khoa', 'Nghệ An', 'x', '') === 'Viet', 'PIC ở Thông tin thầu MANI');
  const it = { prov: 'Đà Nẵng', region: 'Miền Trung', inv: 'Bệnh viện Đà Nẵng', invKey: 'k', name: 'x', dn: true, terr: run("wtrSurgTo_('Đà Nẵng', 'Bệnh viện Đà Nẵng', 'x')"), targets: [] }, P = p => ({ pic: p, line: 'surg', addon: {}, addProv: {} });
  const sc = p => run('wtrScope_')(P(p), it); ok(sc(T) === 'area' && sc(K) === 'ghim' && !sc(V), 'phạm vi gói Đà Nẵng: Thang (dao, chỉ), Khang (ghim da)');
  const rel = { kw: ['x'], rule: [], goods: [], target: [], hit: true, doc: [{ high: 'MK-DAO', grp: 'Dao' }, { high: 'NG-MANIPLER', grp: 'Kìm đính da' }] }, gh = (p, r) => run('wtrGhim_')(P(p), it, sc(p) || 'area', r);
  ok(gh(T, rel).doc.length === 1 && gh(T, rel).doc[0].high === 'MK-DAO' && gh(K, rel).doc[0].high === 'NG-MANIPLER' && gh(K, { ...rel, doc: [rel.doc[0]] }) === null && gh(T, { ...rel, doc: [rel.doc[1]] }) === null, 'dòng ghim da Đà Nẵng chỉ Khang nhận, dao chỉ Thang nhận'); }
console.log(bad ? bad + ' LỖI' : 'Đạt'); process.exit(bad ? 1 : 0);
