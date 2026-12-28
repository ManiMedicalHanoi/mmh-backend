// Thử Có thể tham dự / Không tham dự (28/12/2026): fuSave của crm-surgical + crm-dental, sheet Follow up by Account, doanh số dự kiến, hệ thống tự cập nhật — nạp ĐỦ mã backend, dữ liệu bịa.
// Chạy: node tools/crm/join_test.mjs
import { ctx } from './gas_ctx.mjs';
let fail = 0, n = 0; const ok = (c, t, x) => { n++; if (!c) { fail++; console.log('  ✗ ' + t, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } }, J = x => JSON.parse(JSON.stringify(x));
const obj = r => Object.fromEntries(r.cols.map((c, i) => [c, r.rec[i]]));

{ console.log('crm-surgical');
  const { c, book, run } = ctx('crm-surgical'); let rid = 0; run('var _q=0; Math.random=function(){ return (_q=(_q+0.0137)%1); }');
  c.ME = { pic: 'Viet Ha', local: 'x', level: 'pic', admin: false, tk: true }; c.AUTO = [];
  run(`fuMe_=function(){ return ME; }; ss=function(){ return book; }; ssReal_=ss; book.getUrl=function(){ return 'u'; }; fuTick_=faTick_=function(){}; fuPeople_=function(){ return []; }; faReadNpp_=faReadKq_=function(){ return []; }; faReadMk_=null; faSeed_=null;
       faNewsTrack_=null; faPriceSheet_=hpPriceSheet_=function(){}; fcBuild_=function(){ return AUTO; }; faPriceOf_=function(){ return { per:100000, est:0 }; }; ScriptApp={ getProjectTriggers:function(){ return []; } };
       SpreadsheetApp.newDataValidation=function(){ var o={}; ['requireValueInList','setAllowInvalid','build'].forEach(function(k){ o[k]=function(){ return o; }; }); return o; };`);
  const S = b => { const r = J(run('fuRoute_("fuSave", ' + JSON.stringify({ rid: 'r' + (++rid), ...b }) + ')')); return r; };
  const H = { hosp: 'Bệnh viện Thử Một', prov: 'Phú Thọ', fid: 'F1', own: 'Viet Ha' };
  const FC = run('FC'), m = (y, k) => y * 12 + k - 1; run('faFy_()');
  const row = (id, grp, o) => ({ id, caseId: id, kenh: 'Thầu', grp, npp: 'Hùng Vĩ', hosp: H.hosp, prov: H.prov, tbmt: '', now: '', type: 'MSL', code: 'MSL28', qty: 1200, dur: 12, start: m(2027, 2), others: 0, src: 'Hùng Vĩ', stage: '', ...o });
  c.AUTO = [row('E|1|MSL28', FC.GRP.E, { stage: 'Đã trúng thầu', start: m(2026, 2) }), row('D|1|MSL28', FC.GRP.D, {}), row('M|1|MST', FC.GRP.M, { type: 'MST', code: 'MST15', qty: 0, others: 600 }), row('M|1|CHI', FC.GRP.M, { type: 'CHI', code: '1406', qty: 0, others: 300 }),
    row('D|2|MSL28', FC.GRP.D, { hosp: 'Bệnh viện Thử Hai' }), row('D|3|MSL28', FC.GRP.D, { start: m(2028, 3) })];
  const sync = () => J(run('faSync_({})')), FA = () => Object.fromEntries(J(run('faRead_(faSheet_())')).map(o => [o.id, o])), rev = () => J(run('faRevSum_({ key: String(book.getId()).slice(-8) })'));
  let r = sync(); ok(r.ok && r.n === 6, 'đồng bộ lần đầu', r); let v0 = rev().all; ok(v0.no > 0 && v0.exp === 0, 'chưa ai cập nhật ⇒ nằm ở Sales chưa cập nhật', v0);

  r = S({ ...H, join: 'no', jno: 'PL2600000001', jk: 'dao' }); ok(!r.ok && /nguyên nhân/.test(r.error), 'không tham dự mà thiếu nguyên nhân ⇒ từ chối', r);
  r = S({ ...H, join: 'no', why: 'Giá kế hoạch thấp', note: '=1+1', jno: 'PL2600000001', jk: 'dao,xyz', pkg: 'Gói vật tư mắt' }); let o = obj(r);
  ok(r.ok && o.stage === 10 && o.stageName === 'Không tham dự' && o.join === 'Không tham dự' && o.why === 'Giá kế hoạch thấp' && o.jno === 'PL2600000001' && o.jk === 'dao' && o.tbmt === '' && o.note === '=1+1', 'ghi không cần mã sản phẩm', o);
  const sh = book.getSheetByName('Follow up by Account · Nhật ký'); ok(sh.getMaxColumns() === 30 && sh.d[1][27] === 'Tham dự', 'thêm 4 cột ở cuối, tab cũ 26 cột được nới', sh.d[1]); ok(sh.d[2][18 + 1] === "'=1+1", 'ghi chú bắt đầu bằng = không thành công thức', sh.d[2][19]);
  let f = FA(); ok(f['D|1|MSL28'].stage === 'Không tham dự' && /^\[Tham dự\] Không tham dự: Giá kế hoạch thấp \(Viet Ha, 25\/12\/2026, PL2600000001\)$/.test(f['D|1|MSL28'].note) && f['M|1|MST'].stage === 'Không tham dự', 'ghi ngay vào dòng ② ③ của bệnh viện', f['D|1|MSL28']);
  ok(!f['M|1|CHI'].stage && !f['D|2|MSL28'].stage && !f['D|3|MSL28'].stage && f['E|1|MSL28'].stage === 'Đã trúng thầu', 'nhóm khác, bệnh viện khác, kỳ thầu sau, hợp đồng đang chạy không đổi', f);
  let v = rev(); ok(v.all.no > 0 && v.all.no < v0.no && v.out.length === 2, 'trừ khỏi doanh số dự kiến', [v0.no, v.all.no, v.out]);
  sync(); f = FA(); ok(f['D|1|MSL28'].stage === 'Không tham dự' && f['D|1|MSL28'].note.match(/\[Tham dự\]/g).length === 1 && f['D|1|MSL28'].man === 'join', 'đồng bộ lại không ghi chồng', f['D|1|MSL28']);

  r = S({ ...H, join: 'yes', why: 'Cấu hình mở', jno: 'PL2600000001', jk: 'dao' }); const o2 = obj(r); ok(r.ok && o2.id === o.id && o2.rev === 2 && o2.stage === 1 && o2.join === 'Có thể tham dự' && o2.pkg === 'Gói vật tư mắt', 'đổi ý ⇒ ghi tiếp vào đúng gói', o2);
  f = FA(); ok(f['D|1|MSL28'].stage === '' && /Có thể tham dự: Cấu hình mở/.test(f['D|1|MSL28'].note), 'gỡ Không tham dự ở dòng ②', f['D|1|MSL28']); v = rev(); ok(v.all.exp > 0 && !v.out.length, 'có thể tham dự ⇒ kỳ vọng của Sales', v.all);

  // giai đoạn Sales tự nhập ở dòng ② được trả lại khi đổi ý
  J(run(`faSave_({ id:'D|2|MSL28', stage:'Đã gửi báo giá', note:'Đã gặp trưởng khoa' })`)); const H2 = { ...H, hosp: 'Bệnh viện Thử Hai', fid: 'F2' };
  run('var _D=Date; fuSave_ = (function(g){ return function(p){ return g(p); }; })(fuSave_)'); const at = book.getSheetByName('Follow up by Account'); at.d.forEach(x => { if (x && x[1] === 'D|2|MSL28') x[36] = '2026-12-24 08:00'; });
  r = S({ ...H2, join: 'no', why: 'NPP không tham dự', jno: 'IB2600000009', tbmt: 'IB2600000009', jk: 'dao' }); f = FA(); ok(r.ok && obj(r).tbmt === 'IB2600000009' && f['D|2|MSL28'].stage === 'Không tham dự' && /Đã gặp trưởng khoa/.test(f['D|2|MSL28'].note), 'giữ ghi chú cũ của Sales', f['D|2|MSL28']);
  r = S({ ...H2, join: 'yes', jno: 'IB2600000009', tbmt: 'IB2600000009', stage: 5, jk: 'dao' }); f = FA(); ok(r.ok && obj(r).stage === 5 && f['D|2|MSL28'].stage === 'Đã gửi báo giá' && /Đã gặp trưởng khoa/.test(f['D|2|MSL28'].note), 'đổi ý ⇒ trả lại giai đoạn cũ', [r, f['D|2|MSL28']]);

  // gói có sẵn mã + SL: cập nhật tham dự giữ nguyên, form đầy đủ sau đó giữ tham dự
  const H4 = { ...H, hosp: 'Bệnh viện Thử Bốn', fid: 'F4' }; r = S({ ...H4, items: [{ code: 'MSL22', qty: 500, kind: 'dao' }], stage: 3, start: '2027-04', dur: 24, value: 5e8, due: '2027-02-10', note: 'gốc', pkg: 'Gói mắt', ptype: 'Dao' }); const id4 = obj(r).id;
  r = S({ ...H4, case: id4, join: 'yes', note: 'NPP đang làm hồ sơ', jno: 'PL2600000044', jk: 'dao' }); o = obj(r); ok(r.ok && o.stage === 3 && JSON.parse(o.items)[0].qty === 500 && o.fcStart === '2027-04' && o.fcDur === 24 && o.value === 5e8 && o.due === '2027-02-10' && o.note === 'NPP đang làm hồ sơ | gốc' && o.qty === 500, 'giữ sản phẩm, mốc, giá trị, ghi chú', o);
  r = S({ ...H4, case: id4, items: [{ code: 'MSL22', qty: 600, kind: 'dao' }], stage: 4, note: 'x' }); o = obj(r); ok(o.join === 'Có thể tham dự' && o.jno === 'PL2600000044' && o.stage === 4, 'lưu form đầy đủ không mất trạng thái tham dự', o);
  r = S({ ...H4, case: id4, items: [{ code: 'MSL22', qty: 600, kind: 'dao' }], stage: 10, note: 'x' }); o = obj(r); ok(o.join === 'Không tham dự' && o.why === '', 'chọn bước Không tham dự ở form đầy đủ ⇒ cùng nghĩa', o);
  const rr = { ...H4, join: 'no', why: 'Khác', jno: 'IB2600000077', jk: 'dao', rid: 'trung' }; r = S(rr); const r2 = S(rr); ok(r.ok && r2.dup && r2.rec[1] === r.rec[1], 'gửi lại cùng mã yêu cầu không ghi 2 lần', r2);

  // dòng ③ (chỉ có SL hãng khác) đã được thay bằng gói Sales theo dõi ⇒ không cộng 2 lần
  S({ ...H, join: 'yes', jno: 'PL2600000001', jk: 'dao' }); v = rev(); const e0 = v.all.exp; S({ ...H, items: [{ code: 'MST15', qty: 300, kind: 'dao' }], stage: 3, start: '2027-02', dur: 12, force: 1 }); sync(); v = rev();
  const mine = v.det.rows.filter(x => x[2] === H.hosp && x[1] === 'dao' && x[7] !== 0); ok(!mine.some(x => x[7] === 600) && v.all.exp < e0 + 300 / 12 * 7 * 1e5, 'dòng ③ đã thay không cộng nữa', [e0, v.all.exp, mine]);

  // hệ thống tự cập nhật
  c.PK = {}; run(`tauBook_=function(){ return { npp:[], open:[] }; }; tauNotify_=function(){ return 0; };`);
  const tau = x => J(run('tauRun_({ key:String(book.getId()).slice(-8), ext:' + JSON.stringify(x) + ' })')), cs = id => J(run('fuCases_()')).find(x => x.id === id);
  r = S({ ...H2, join: 'no', why: 'Giá kế hoạch thấp', jno: 'IB2600000009', tbmt: 'IB2600000009', jk: 'dao' }); const id2 = obj(r).id;
  tau({ IB2600000009: { st: 'tb', inv: H2.hosp, prov: H2.prov, close: '10/01/2027' } }); ok(cs(id2).stage === 10 && cs(id2).why === 'Giá kế hoạch thấp', 'còn đang mời thầu ⇒ hệ thống không đổi lại thành Đang dự thầu', cs(id2));
  tau({ IB2600000009: { st: 'mo', inv: H2.hosp, prov: H2.prov, close: '10/01/2027', n: 3, nl: 3, npp: [{ npp: 'Hùng Vĩ', lot: '1', bid: 1e8, rank: 1, of: 3 }] } }); ok(cs(id2).stage === 5 && cs(id2).join === '', 'biên bản có tên NPP của MMH ⇒ theo thực tế', cs(id2));
  r = S({ ...H, hosp: 'Bệnh viện Thử Năm', fid: 'F5', join: 'no', why: 'NPP không tham dự', jno: 'IB2600000055', tbmt: 'IB2600000055', jk: 'chi' }); const id5 = obj(r).id;
  tau({ IB2600000055: { st: 'kq', inv: 'Bệnh viện Thử Năm', prov: H.prov, kqd: '20/01/2027', n: 2, winner: 'Công ty A', win: 9e8, npp: [] } }); ok(cs(id5).stage === 10 && /KQLCNT/.test(cs(id5).note) && cs(id5).why === 'NPP không tham dự', 'có kết quả ⇒ ghi thêm nhà thầu trúng, giữ nguyên nhân', cs(id5));
  r = J(run('faRevSum_({ part:"join", key:String(book.getId()).slice(-8) })')); ok(r.rows.some(x => x[1] === H.hosp && x[4] === 'yes' && x[3] === 'dao') && r.rows.every(x => x[6] !== 'Hệ thống'), 'danh sách cho bộ dựng kho', r.rows);
  r = J(run('fuList_({})')); ok(r.cols.length === 30 && r.rows.every(x => x.length === 30), 'fuList đủ cột', r.cols);
}
{ console.log('crm-dental');
  const { c, book, run } = ctx('crm-dental'); let rid = 0; c.ME = { pic: 'Viet', local: 'x', level: 'pic', admin: false, tk: true, mail: 'v' };
  run('fuMe_=function(){ return ME; }; ss=function(){ return book; }; ssReal_=ss;'); const S = b => J(run('dmSave_(' + JSON.stringify({ rid: 'd' + (++rid), ...b }) + ')'));
  const H = { hosp: 'Bệnh viện Răng Thử', prov: 'Hà Nội', fid: 'R1' };
  let r = S({ ...H, items: [{ kind: 'composite', qty: 40 }, { kind: 'bond', qty: 10 }], stage: 3, note: 'gốc', start: '2027-04', dur: 12 }), o = obj(r); ok(r.ok, 'tạo cơ hội', r); const id = o.id;
  r = S({ ...H, join: 'no', why: 'Cấu hình mở', jno: 'PL2600000100', jk: 'suture' }); let o1 = obj(r); ok(r.ok && o1.id !== id && o1.stage === 10 && o1.why === 'Cấu hình mở' && o1.jk === 'suture', 'gói nhóm hàng khác ⇒ mục riêng, cơ hội đang mở giữ nguyên', o1);
  r = S({ ...H, case: id, join: 'yes', jno: 'IB2600000101', tbmt: 'IB2600000101', jk: 'composite' }); o = obj(r); ok(r.ok && o.stage === 3 && JSON.parse(o.items).length === 2 && o.join === 'Có thể tham dự' && o.fcStart === '2027-04' && /TBMT IB2600000101/.test(o.note) && /gốc/.test(o.note), 'giữ sản phẩm đã nhập', o);
  r = S({ ...H, join: 'no', why: 'NPP không tham dự', jno: 'IB2600000101', tbmt: 'IB2600000101' }); o = obj(r); ok(o.id === id && o.stage === 10 && JSON.parse(o.items).length === 2 && o.why === 'NPP không tham dự', 'cùng số gói ⇒ ghi tiếp vào cơ hội đó', o);
  r = J(run('dmRevSum_({ key:String(book.getId()).slice(-8) })')); ok(!r.rows.length && r.join.filter(x => x[4] === 'no').length === 3, 'không còn trong kỳ vọng, có trong danh sách tham dự', r);
  r = J(run('dmList_({})')); ok(r.cols.length === 30 && r.rows.every(x => x.length === 30), 'fuList đủ cột', r.cols.length);
}
console.log(fail ? `HỎNG ${fail}/${n}` : `Đạt ${n}/${n}`); process.exit(fail ? 1 : 0);
