// Thử bảng Follow up thầu (30/12/2026, MMH_FollowList.gs): bộ dựng kho gửi danh sách, Sales lưu từ app, Sales gõ trên Google Sheet, cập nhật lại sau 6 tháng — nạp ĐỦ mã 2 backend, dữ liệu bịa.
// Chạy: node tools/crm/follow_test.mjs
import { ctx } from './gas_ctx.mjs';
let fail = 0, n = 0; const ok = (c, t, x) => { n++; if (!c) { fail++; console.log('  ✗ ' + t, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } }, J = x => JSON.parse(JSON.stringify(x));

function chay(dir, G, KD, ma) {
  console.log(dir); const surg = dir === 'crm-surgical', { c, book, run } = ctx(dir); let rid = 0;
  c.ME = { pic: 'Viet Ha', local: 'x', level: 'pic', admin: false, tk: true };
  // Sheet giả đủ phương thức định dạng của bảng (mọi hàm định dạng = bỏ qua), khoá theo người dùng, tệp mới tạo
  run(`(function(){ var s=book.insertSheet('thu'), R=Object.getPrototypeOf(s.getRange(1,1)), S=Object.getPrototypeOf(s); book.sh.pop();
    ['setFontFamily','merge','setHorizontalAlignment','setWrapStrategy','setBorder','clearFormat','clearNote'].forEach(function(k){ if(!R[k]) R[k]=function(){ return this; }; });
    R.setNote=function(t){ (this.s.notes=this.s.notes||{})[this.r+','+this.c]=t; return this; }; R.clearNote=function(){ if(this.s.notes) delete this.s.notes[this.r+','+this.c]; return this; };
    S.setConditionalFormatRules=S.hideColumns=S.setRowHeight=S.setFrozenColumns=S.setFrozenRows=function(){}; S.deleteColumns=function(a,k){ this.mc-=k; };
    S.protect=function(){ var p={}; ['setDescription','setUnprotectedRanges','addEditor','removeEditors','setDomainEdit','setWarningOnly'].forEach(function(k){ p[k]=function(){ return p; }; }); p.getEditors=function(){ return []; }; p.canDomainEdit=function(){ return true; }; return p; };
    var g0=S.getRange; S.getRange=function(a){ if(typeof a==='string') return g0.call(this, 1, 1); return g0.apply(this, arguments); };
    book.getNumSheets=function(){ return this.sh.length; }; book.getUrl=function(){ return 'https://sheet'; }; book.setSpreadsheetLocale=book.setSpreadsheetTimeZone=function(){}; book.deleteSheet=function(){}; })();
    var bieu=function(){ var o={}; ['whenFormulaSatisfied','setBackground','setFontColor','setBold','setRanges','requireValueInList','setAllowInvalid','build'].forEach(function(k){ o[k]=function(){ return o; }; }); return o; };
    SpreadsheetApp.newDataValidation=bieu; SpreadsheetApp.newConditionalFormatRule=bieu; SpreadsheetApp.create=function(){ return book; }; SpreadsheetApp.WrapStrategy={ CLIP:1 }; SpreadsheetApp.BorderStyle={ SOLID:1 };
    LockService.getUserLock=function(){ return { tryLock:function(){ return true; }, releaseLock:function(){} }; };
    fuMe_=(function(){ return function(p){ return FLW_ME_ || ME; }; })(); ss=function(){ return book; }; ssReal_=ss; book.getUrl=function(){ return 'https://sheet'; };
    vmCore_=function(){ return CORE; }; var _q=0; Math.random=function(){ return (_q=(_q+0.0137)%1); };`);
  c.CORE = { acc: [['N01', 'BV Đa khoa Thử Một', 'BV', 'Phú Thọ', '', 'Viet Ha', '', '', '', '', '', [['2026-12-10', 'Viet Ha', 'Visiting', 'Completed', 'Bác sĩ hỏi giá dao 2.2', '']]]], rows: [['2026-12-10', 0, 0, 0, 0], ['2026-11-02', 0, 0, 0, 0], ['2026-01-05', 0, 0, 0, 0]], sts: ['Completed'], pics: ['Viet Ha'], acts: ['Visiting'] };
  if (surg) run(`fuTick_=faTick_=function(){}; fuPeople_=function(){ return []; }; faCaseUpsert_=function(){}; faPriceOf_=function(c){ return /^MSL/.test(c) ? { per:52000, est:0 } : null; };`);
  const R = run('typeof fuRoute_') === 'function' && surg ? 'fuRoute_' : 'dmRoute_', A = (a, p) => J(run(R + '(' + JSON.stringify(a) + ',' + JSON.stringify(p || {}) + ')')), key = '12345678';
  const D = (id, name, prov, tt, date, need, usd, o) => [id, G, 'Nhóm thử', 'cái', name, prov, 'Viet Ha', tt, date, need, usd, usd / (need || 1), ['Hãng A'], (o && o.mani) || 0, (o && o.no) || '', (o && o.npp) || '', (o && o.f) || 0, (o && o.mc) || '', (o && o.gk) || 0, (o && o.gt) || 0, (o && o.mw) || ''];
  const rows = [D('V1', 'Bệnh viện đa khoa Thử Một', 'Phú Thọ', 'mt', '2027-01-10', 1000, 2000, { no: 'IB2600000001', npp: 'Chưa có thông tin', f: 2, mc: 'MSL22, MSL28', gk: 260000, gt: 240000, mw: 'Khớp 2 mã, giá cao hơn 8%' }), D('V2', 'Bệnh viện Thử Hai', 'Hà Nội', 'ma', '2027-03-01', 600, 1200, { mani: 1 }), D('V3', 'Trung tâm y tế Thử Ba', 'Nghệ An', 'ht', '2026-10-01', 100, 200)];
  let r = A('fuFlwPut', { key: 'sai', rows }); ok(r.code === 'KEY', 'sai khoá ⇒ từ chối', r);
  r = A('fuFlwPut', { key, rows, olds: { 'Phú Thọ': ['Vĩnh Phúc', 'Hoà Bình'] }, sort: 1, book: surg ? '' : 'ID_GIA_LAP_12345678' }); ok(r.ok && r.n === 3 && r.state.none === 3 && !r.sumErr, 'gửi danh sách lần đầu', r);
  const sh = book.getSheetByName(surg ? 'Nhãn khoa, ngoại khoa' : 'Nha khoa'), ix = k => run('flwIx_(' + JSON.stringify(k) + ')') + 1, cell = (i, k) => (sh.d[3 + i] || [])[ix(k)];
  ok(cell(1, 'up') === 'Chưa cập nhật' && cell(1, 'mv') === 'Dự được' && /cuoi\.png/.test(cell(1, 'f')) && cell(1, 'npp') === 'Chưa có thông tin' && Math.round(cell(1, 'gp') * 100) === 8, 'cột mức đáp ứng, NPP, chênh giá', sh.d[4]);
  ok(cell(1, 'n6') === 2 && /hỏi giá dao/.test(cell(1, 'lt')), 'lịch sử chăm sóc lấy từ báo cáo tuần (khớp tên viết tắt)', [cell(1, 'n6'), cell(1, 'lt')]);
  let L = A('fuFlwList', { tk: 'x' }); const O = (l, i) => Object.fromEntries(l.cols.map((k, j) => [k, l.rows[i][j]])); ok(L.ok && L.rows.length === 3 && O(L, 0).f === 2 && O(L, 0).up === '' && O(L, 0).n6 === 2, 'app đọc danh sách', L.ok && O(L, 0));
  const k1 = O(L, 0).k, k2 = O(L, 1).k, k3 = O(L, 2).k;
  // ── Sales lưu từ app
  r = A('fuFlwSave', { tk: 'x', k: k1, stage: 2, code: ma, start: '2027-03', rid: 'a' + (++rid) }); ok(!r.ok && r.code === 'QTY', 'thiếu số lượng ⇒ báo', r);
  r = A('fuFlwSave', { tk: 'x', k: k1, stage: 2, code: ma, qty: 800, rid: 'a' + (++rid) }); ok(!r.ok && r.code === 'START', 'thiếu tháng ⇒ báo', r);
  r = A('fuFlwSave', { tk: 'x', k: k1, stage: 2, code: ma, qty: 800, start: '2027-03', dur: 24, note: 'Gặp khoa Mắt', rid: 'a' + (++rid) }); const o1 = r.ok && O({ cols: r.cols, rows: [r.row] }, 0);
  ok(r.ok && o1.up === 'ok' && o1.qty === 800 && o1.start === '2027-03' && o1.by === 'Viet Ha' && o1.exp === (surg ? Math.round(800 * 52000 / 26000) : 1600), 'lưu đủ ⇒ Đã cập nhật + kỳ vọng một năm (gói 24 tháng)', r.ok ? o1 : r);
  ok(cell(1, 'up') === 'Đã cập nhật' && cell(1, 'start') === '03/2027' && cell(1, 'by') === 'Viet Ha', 'Google Sheet đổi ngay', sh.d[4]);
  r = A('fuFlwSave', { tk: 'x', k: k2, join: 'no', why: 'Bệnh viện dừng kỹ thuật', rid: 'a' + (++rid) }); ok(r.ok && O({ cols: r.cols, rows: [r.row] }, 0).up === 'no', 'không tham dự', r);
  // ── Sales gõ trên Google Sheet
  const tay = (i, o) => { for (const k in o) sh.d[3 + i][ix(k)] = o[k]; }; tay(3, { code: ma, qty: '120', start: '05/2027', note: 'Gõ tay' });
  L = A('fuFlwList', { tk: 'x' }); const o3 = O(L, 2); ok(o3.up === 'ok' && o3.qty === 120 && o3.start === '2027-05' && o3.src === 'Google Sheet' && o3.by === 'Viet Ha', 'ô gõ trên Google Sheet vào sổ', o3);
  tay(3, { join: 'Không', note: '' }); L = A('fuFlwList', { tk: 'x' }); ok(O(L, 2).join === '' && Object.values(sh.notes || {}).some(t => /lý do/.test(t)), 'không tham dự thiếu lý do ⇒ ghi chú nhắc, không ghi sổ', [O(L, 2), sh.notes]);
  tay(3, { join: '', note: 'Gõ tay' });
  // ── lượt ban ngày: thứ tự dòng giữ, dòng ra khỏi danh sách thì trống, dòng mới nối cuối, dữ liệu Sales giữ
  const rows2 = [D('V9', 'Bệnh viện Thử Chín', 'Huế', 'kh', '2027-02-01', 9000, 9000), rows[0], rows[2]]; r = A('fuFlwPut', { key, rows: rows2 }); ok(r.ok && r.state.ok === 2 && cell(1, 'name') === 'Bệnh viện đa khoa Thử Một' && !cell(2, 'name') && cell(4, 'name') === 'Bệnh viện Thử Chín', 'lượt ban ngày không dời dòng', [r, cell(1, 'name'), cell(2, 'name'), cell(4, 'name')]);
  r = A('fuFlwPut', { key, rows: rows2, sort: 1 }); ok(cell(1, 'name') === 'Bệnh viện Thử Chín' && cell(2, 'up') === 'Đã cập nhật', 'lượt đêm xếp lại', [cell(1, 'name'), cell(2, 'up')]);
  // ── 31/12/2026: hệ thống không tự ghi lặp. Ghi chú bắt đầu bằng "-", "+", "=" · chữ dài · xuống dòng kiểu Windows ⇒ mở bảng bao nhiêu lần cũng không thêm dòng lịch sử, dòng sổ
  { const LG = book.getSheetByName('Lịch sử cập nhật'), dem = () => LG.d.filter(z => z && z[1]).length, so = () => run(surg ? 'fuSheet_().getLastRow()' : 'dmSheet_().getLastRow()'), mo = () => { const t = [dem(), so()]; for (let i = 0; i < 3; i++) A('fuFlwList', { tk: 'x' }); A('fuFlwPut', { key, rows: rows2, sort: 1 }); return [dem() - t[0], so() - t[1]]; };
    const dai = 'Kế hoạch rất dài. '.repeat(80).trim();
    for (const nt of ['- Gặp khoa Mắt, chờ dự toán', '+ Đã gửi báo giá', '=chờ thầu', 'dòng 1\r\ndòng 2', dai]) { r = A('fuFlwSave', { tk: 'x', k: k1, stage: 2, code: ma, qty: 800, start: '2027-03', dur: 24, note: nt, rid: 'n' + (++rid) }); const m = mo(); ok(r.ok && m[0] === 0 && m[1] === 0, 'mở bảng nhiều lần không ghi lặp: ' + nt.slice(0, 12), m); if (nt[0] === '-') ok(String(cell(2, 'note')).indexOf('- Gặp') === 0, 'ô kế hoạch không có dấu nháy thừa', cell(2, 'note')); }
    let q = [dem(), so()]; tay(2, { qty: '900' }); L = A('fuFlwList', { tk: 'x' }); const o9 = O(L, 1); ok(o9.qty === 900 && String(o9.note).indexOf(dai) === 0 && dem() - q[0] === 1 && so() - q[1] === 1, 'Sales chỉ sửa số lượng ⇒ ghi đúng 1 lần, kế hoạch dài giữ nguyên', [o9.qty, String(o9.note).length, dem() - q[0], so() - q[1]]);
    for (const v of ['950', '900', '950']) { q = dem(); tay(2, { qty: v }); L = A('fuFlwList', { tk: 'x' }); if (v !== '950' || q) ok(O(L, 1).qty === +v || v === '950', 'sửa qua lại trong ngày vẫn ghi: ' + v, O(L, 1).qty); }
    // Google Sheet đổi chữ khi đọc lại (nguyên nhân bất kỳ) ⇒ ghi nhiều nhất 1 lần rồi thôi
    run('var _cl=flwCells_, _sv=flwState_; flwCells_=function(r){ var c=_cl(r); if(c[5]) c[5]="§"+c[5].replace(/§/g,""); return c; }; flwState_=function(a,b){ var o=_sv(a,b); if(o.note) o.note=o.note.replace(/§/g,""); return o; };'); A('fuFlwList', { tk: 'x' }); const z = mo(); ok(z[0] === 0 && z[1] === 0, 'chữ đọc lại khác chữ ghi ⇒ không lặp mãi', z); run('flwCells_=_cl; flwState_=_sv;');
    // dọn dòng đã lỡ ghi lặp
    r = A('fuFlwDon', { key, op: 'run' }); const cu = LG.d[LG.d.length - 1].slice(), n0 = dem(); LG.d.push(cu.slice(), cu.slice()); let lap = 0;
    if (!surg) { const S = book.getSheetByName('CƠ HỘI THẦU · MUA SẮM'), c0 = S.d[S.d.length - 1].slice(), c1 = c0.slice(); c1[3] = +c0[3] + 1; c1[15] = "'" + c0[15]; c1[17] = 'gs|abc|2026-12-31'; c1[1] = '2026-12-31 07:16:00'; const cl = cu.slice(); cl[1] = '2026-12-31 07:16'; cl[2] = c1[4]; cl[4] = c1[7]; LG.d.push(cl); const c2 = c0.slice(); c2[3] = +c0[3] + 2; c2[15] = 'Ý mới'; c2[17] = 'gs|def|2026-12-31'; S.d.push(c1, c2); lap = 1; }
    const s0 = so(); r = A('fuFlwDon', { key }); ok(r.ok && r.op === 'dry' && r.lichSu === 2 + lap && r.so === lap && dem() === n0 + 2 + lap && so() === s0, 'dọn: xem trước chỉ đếm', r); r = A('fuFlwDon', { key, op: 'run' }); ok(r.ok && dem() === n0 && so() === s0 - lap && book.getSheetByName('_FLW_DON').getLastRow() >= 2 + lap, 'dọn: bỏ đúng dòng lặp, giữ dòng Sales sửa thật, có bản lưu', [r, dem() - n0, so() - s0]); ok(A('fuFlwDon', { key: 'sai', op: 'run' }).code === 'KEY', 'dọn cần khoá'); }
  // ── v1.2: Không tham dự ⇒ ô chỉ hiện đúng lý do Sales gõ, sửa lại bao nhiêu lần cũng không nối dài
  { const so = () => run(surg ? 'fuSheet_().getLastRow()' : 'dmSheet_().getLastRow()'), i = [1, 2, 3].find(j => cell(j, 'name') === 'Trung tâm y tế Thử Ba'), dai = ('- Giá kế hoạch thấp hơn giá bán. ' + 'Khoa muốn dùng thử trước khi đổi loại. '.repeat(12)).trim();
    for (const ld of ['Bệnh viện dùng hãng khác', '- Giá thấp. Chờ đợt sau', dai, 'Lý do mới']) { const a = so(); tay(i, { join: 'Không', stage: '', note: ld }); for (let j = 0; j < 4; j++) A('fuFlwList', { tk: 'x' }); A('fuFlwPut', { key, rows: rows2, sort: 1 }); ok(cell(i, 'note') === ld && so() - a === 1 && /ham dự/.test(cell(i, 'up')), 'không tham dự, lý do giữ đúng chữ đã gõ: ' + ld.slice(0, 14), [cell(i, 'note'), so() - a, cell(i, 'up')]); }
    // lệnh dọn: những lần v1.0 tự ghi lại (lý do mới = cả ô cũ) bị bỏ, trả chữ gốc; lần Sales sửa thật thì giữ
    if (!surg) { const S = book.getSheetByName('CƠ HỘI THẦU · MUA SẮM'), LG = book.getSheetByName('Lịch sử cập nhật'), g0 = S.d[S.d.length - 1].slice(), goc = '- Bệnh viện chọn hãng khác vì giá kế hoạch thấp. ' + 'Hàng đang dùng còn đủ đến quý hai. '.repeat(9) + 'Hẹn gặp lại', them = (rev, why, note, rid, gio) => { const r = g0.slice(), x = JSON.parse(g0[19]); x.why = why; r[1] = '2026-12-31 ' + gio; r[3] = +g0[3] + rev; r[15] = note; r[17] = rid; r[19] = JSON.stringify(x); S.d.push(r); const l = Array(14).fill(''); l[1] = r[1]; l[2] = r[4]; l[3] = 'Nha khoa'; l[4] = r[7]; l[13] = note; LG.d.push(l); };
      them(1, '', goc, 'he-thong', '06:00'); let w = '', n1 = goc; for (let j = 0; j < 4; j++) { const o = "'" + [w, n1].filter((z, q, a) => z && a.indexOf(z) === q).join('. ').slice(0, 999); w = o.slice(0, 200); n1 = [o, n1].filter((z, q, a) => a.indexOf(z) === q).join(' | ').slice(0, 2000); them(2 + j, w, n1, 'gs|x' + j + '|2026-12-31', '07:1' + j); }
      const a = S.d.filter(Boolean).length; r = A('fuFlwDon', { key }); ok(r.so === 4 && r.goi.length === 1 && r.goi[0][0] === 4 && Math.abs(r.goi[0][1] - goc.length) < 3 && r.goi[0][2] > goc.length, 'dọn: nhận ra 4 lần tự ghi nối dài', r); r = A('fuFlwDon', { key, op: 'run' }); ok(S.d.filter(Boolean).length === a - 4 && r.traLai >= 1 && cell(i, 'note') === goc && cell(i, 'at') === '2026-12-31 06:00', 'dọn: trả đúng chữ gốc, giờ gốc về bảng', [r, cell(i, 'note'), cell(i, 'at')]);
      them(9, 'Sales đổi lý do', goc, 'gs|that|2026-12-31', '09:00'); r = A('fuFlwDon', { key }); ok(r.so === 0, 'dọn: lần Sales sửa thật được giữ', r); S.d.pop(); LG.d.pop(); } }
  // ── lưu ở sổ theo dõi cũ (Tender Map) ⇒ bảng đổi theo
  const w = run(surg ? 'fuCases_()' : 'flwCases_()').length; r = A('fuSave', { tk: 'x', hosp: 'Bệnh viện Thử Chín', prov: 'Huế', stage: 3, items: [{ code: ma, qty: 500, kind: KD }], start: '2027-04', dur: 12, rid: 'z1', pkg: 'Gói thử' });
  ok(r.ok && cell(1, 'up') === 'Đã cập nhật' && cell(1, 'qty') === '500', 'lưu ở Tender Map ⇒ Google Sheet đổi theo', [r.ok || r, w, cell(1, 'up'), cell(1, 'qty')]);
  // ── số liệu email + quá 6 tháng
  r = A('fuFlwStat', { key }); ok(r.ok && r.rows.length === 3, 'số liệu cho email', r.ok ? r.rows.length : r); r = A('fuFlwStat', { key, brief: 1 }); ok(r.ok && r.state.ok === 2 && r.state.no === 1 && !r.rows, 'bản số đếm', r);
  run('var _n=flwAge_; flwAge_=function(){ return 200; };'); L = A('fuFlwList', { tk: 'x' }); ok(L.rows.every((_, i) => O(L, i).up === 'old'), 'quá 6 tháng ⇒ cần cập nhật lại', L.rows.map((_, i) => O(L, i).up)); run('flwAge_=_n;');
  // ── bệnh viện ngoài bảng
  r = A('fuFlwSave', { tk: 'x', k: 'khong-co', g: G, gn: 'Nhóm thử', name: 'Bệnh viện Ngoài Bảng', prov: 'Lào Cai', need: 100, usd: 200, stage: 1, code: ma, qty: 90, start: '2027-06', rid: 'b1' }); ok(r.ok && O({ cols: r.cols, rows: [r.row] }, 0).qty === 90, 'bệnh viện ngoài bảng vẫn cập nhật được', r);
  c.ME = { err: 'chưa đăng nhập' }; r = A('fuFlwList', {}); ok(r.code === 'AUTH', 'chưa đăng nhập ⇒ không trả dữ liệu', r);
}
chay('crm-surgical', 'MK-DAO', 'dao', 'MSL22');
chay('crm-dental', 'NK-MUI-KHOAN', 'diaburs', 'BR-31');
console.log(fail ? `✗ ${fail}/${n} lỗi` : `✓ ${n} phép thử đạt`); process.exit(fail ? 1 : 0);
