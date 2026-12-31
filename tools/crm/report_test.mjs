// Thử BÁO CÁO TUẦN của 8 backend cùng 1 kiểu (MMH_ReportFmt.gs): chạy đúng hàm gửi thật (sendWeeklyReport / sendReport_) với dữ liệu bịa, soát email + PDF.
// Chạy: node tools/crm/report_test.mjs   (OUT=<thư mục> ⇒ ghi email / PDF dạng HTML để mở xem)
import fs from 'node:fs'; import path from 'node:path'; import { ctx, ROOT } from './gas_ctx.mjs';
let fail = 0, n = 0;
const ok = (c, t, x) => { n++; if (!c) { fail++; console.log('  ✗ ' + t, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const same = (d, f) => fs.readFileSync(path.join(ROOT, 'backends', d, f), 'utf8');
const ALL = ['marketing', 'backoffice', 'management', 'crm-dental', 'crm-surgical', 'crm-eyeless', 'crm-thai', 'crm-thai-dental'];
ok(new Set(ALL.map(d => same(d, 'MMH_ReportFmt.gs'))).size === 1, 'MMH_ReportFmt.gs giống hệt ở 8 backend');
ok(new Set(ALL.slice(0, 3).map(d => same(d, 'MMH_WeeklyExtra.gs'))).size === 1, 'MMH_WeeklyExtra.gs giống hệt ở 3 backend');

ok(new Set([...ALL.slice(0, 3), 'crm-thai', 'crm-thai-dental'].map(d => same(d, 'MMH_PlanGap.gs'))).size === 1, 'MMH_PlanGap.gs giống hệt ở 5 backend');
ok(new Set(ALL.map(d => same(d, 'MMH_ReportReady.gs'))).size === 1, 'MMH_ReportReady.gs giống hệt ở 8 backend');
const HEAD = ['No.', null, 'Start date', 'Deadline', 'Progress', 'Plan &amp; result', 'Status'], long = Array.from({ length: 40 }, (_, i) => 'Dòng ' + (i + 1)).join('\n');
const text = h => h.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
function look(dir, m, o) {
  const h = m.htmlBody, p = m.attachments[0].html, T = text(h), P = text(p);
  ok(/<p[^>]*>Dear All,<\/p>/.test(h) && !/Dear all/.test(h), 'lời chào Dear All,');
  ok(T.includes('Please find below my weekly report and the plan for next week. Report by: ' + o.name + ' (' + o.title + ')'), 'câu mở đầu + họ tên + chức danh', T.slice(0, 260));
  ok(T.includes('Best regards, ' + o.name + ' — ' + o.title) && P.includes('Weekly Report &amp; Next-Week Plan – ' + o.name), 'chữ ký + đầu PDF có họ tên');
  ok(m.subject === 'RE: Weekly Report (' + o.dept + ') ' + o.name + ' — Week 21/12/2026–27/12/2026' + (o.test || ''), 'tiêu đề', m.subject);
  ok(m.name === o.name + ' (' + o.app + ')', 'tên người gửi', m.name); ok(m.attachments[0].n === o.file, 'tên file PDF', m.attachments[0].n);
  const heads = [...h.matchAll(/<h3[^>]*>(.*?)<\/h3>/g)].map(x => x[1].replace(/&nbsp;.*/, '').trim()); ok(JSON.stringify(heads) === JSON.stringify(o.heads), 'các mục', heads);
  const th = [...h.matchAll(/<thead>(.*?)<\/thead>/g)].map(x => [...x[1].matchAll(/<th [^>]*>(.*?)<\/th>/g)].map(y => y[1])); ok(th.length && th.every(r => r.length === 7 && r.every((c, i) => HEAD[i] === null || c === HEAD[i])), 'mọi bảng cùng 7 cột', th);
  ok((p.match(/<thead>/g) || []).length === 1 && p.includes('print-color-adjust:exact') && p.includes('size:A4 landscape'), 'PDF 1 bảng, 1 hàng tiêu đề, in kèm màu');
  for (const s of [h, p]) { ok(!/undefined|\[object|NaN/.test(s), 'không lộ undefined / NaN', (s.match(/.{60}(undefined|\[object|NaN).{40}/) || [])[0]); ok((s.match(/<table/g) || []).length === (s.match(/<\/table>/g) || []).length && (s.match(/<tbody/g) || []).length === (s.match(/<\/tbody>/g) || []).length, 'thẻ đóng đủ'); }
  for (const w of o.words) ok(T.includes(w) && P.includes(w), 'có nội dung: ' + w);
  ok(!/Tuần này|Tuần sau|Tiến độ|Quá hạn|Kế hoạch tuần/.test(T.replace(/GÕ TAY.*?HẾT/g, '')), 'chữ của mẫu không lẫn tiếng Việt');
  if (process.env.OUT) { fs.writeFileSync(path.join(process.env.OUT, dir + '-email.html'), '<meta charset="utf-8">' + h); fs.writeFileSync(path.join(process.env.OUT, dir + '-pdf.html'), p); }
}
const users = (run, m) => run('rfmtNames_ = function(){ return ' + JSON.stringify(m) + '; }');

// ── 3 backend Report Hub
for (const [dir, pic, title, dept, tag] of [['marketing', 'Thuong', 'Marketing Team Leader', 'Marketing & Product', 'MKT'], ['backoffice', 'Mai', 'Accounting PIC', 'Back Office', 'BO'], ['management', 'Hoa', 'Head of Back Office', 'Management', 'MGMT']]) {
  console.log(dir); const { c, run } = ctx(dir), J = x => JSON.parse(JSON.stringify(x)); c.MAILS = []; c.LOGS = [];
  c.KEYS = [{ no: '12', keyTask: 'Việc <A> & B', type: 'Financial', pic: 'Hau', __src: 'Back Office', subs: [
      { no: '12.1', name: 'Đã xong', pic, start: '2026-12-21', planned: '2026-12-23', status: 'Completed', progress: 100, result: '**I. Mục 1**\nGhi chú: xong\nhttps://vi.du/a?b=1&c=2' },
      { no: '12.2', name: 'Đang làm', pic, start: '2026-12-22', planned: '2026-12-30', status: 'In Progress', progress: 40, result: long },
      { no: '12.3', name: 'Trễ hạn', pic, start: '2026-12-01', planned: '2026-12-10', status: 'In Progress', progress: 0, result: '' }] }];
  run('xsReadWeeklyAll = function(){ return KEYS; }; mmhMail_ = mmhSendObj_ = function(o){ MAILS.push(o); }; logActivity = function(){}; rplAdd_ = function(){ LOGS.push(arguments); };'); users(run, { [pic.toLowerCase()]: 'Trần Thị Đỗ', hau: 'Lê Văn Giả' });
  const u = J(c.userByPic(pic)), W = o => J(c.sendWeeklyReport(u, { from: '2026-12-21', to: '2026-12-27', option: 'dept', pic, ...o })), sv = c.KEYS;
  // việc tuần này chưa cập nhật (MMH_ReportReady.gs)
  run('rrToday_ = function(){ return "2026-12-26"; }; var _pg = pgGate_; pgGate_ = function(){ return null; }; rrLog_ = function(){ return function(){ return LOGN; }; }'); c.LOGN = {};
  const X = (o, sub) => { c.KEYS = [{ no: '20', keyTask: 'Key', pic, __src: 'Back Office', subs: [{ no: '20.1', name: 'Việc X', pic, start: '2026-12-21', planned: '2026-12-31', status: 'In Progress', progress: 50, result: 'ok', ...o }], ...sub }]; const r = W({}); return r.ok ? '' : r.code + ':' + (r.upd || []).map(x => x.why).join(); };
  ok(X({}) === '', 'đã cập nhật ⇒ gửi được'); ok(X({ result: ' ' }) === 'NEED_UPDATE:res', 'chưa có kết quả ⇒ chặn'); ok(X({ status: 'Completed', progress: 100, result: '' }) === 'NEED_UPDATE:res', 'xong mà không ghi kết quả ⇒ chặn');
  ok(X({ status: 'To Do', progress: 0, planned: '2026-12-25' }) === 'NEED_UPDATE:pct', 'tới hạn mà To Do 0% ⇒ chặn'); ok(X({ status: 'To Do', progress: 0 }) === '', 'chưa tới hạn, có ghi kết quả ⇒ được');
  ok(X({ start: '2026-12-10' }) === 'NEED_UPDATE:old', 'việc dở từ tuần trước chưa cập nhật tuần này ⇒ chặn'); c.LOGN = { 'việc x': 1 }; ok(X({ start: '2026-12-10' }) === '', 'có cập nhật trong tuần ⇒ được'); c.LOGN = {}; ok(X({ start: '2026-12-10', result: 'cũ\n[Cập nhật 25/12] xong bước 2' }) === '' && X({ start: '2026-12-10', result: 'cũ\n[Update 21/12]: step 2' }) === '', 'có ghi chú ngày trong tuần ⇒ được');
  ok(X({ start: '2026-12-10', result: 'cũ\n[Cập nhật 25/12] ' }) === 'NEED_UPDATE:old' && X({ start: '2026-12-10', result: 'cũ [Cập nhật 18/12] tuần trước' }) === 'NEED_UPDATE:old' && X({ start: '2026-12-10', result: 'a [Cập nhật 30/12] năm ngoái' }) === 'NEED_UPDATE:old', 'ghi chú trống / của tuần trước ⇒ vẫn chặn');
  ok(c.rrChanged_('a', 'a\n[Cập nhật 26/12] ') === false && c.rrChanged_('a', 'a b') === true && c.rrChanged_('a', '') === false && c.rrLogOk_('update', 'cập nhật công việc "x"', '2026-12-29') === false && c.rrLogOk_('update', 'cập nhật công việc "x" · kết quả', '2026-12-29') === true && c.rrLogOk_('progress', '', '2026-12-29') === false && c.rrLogOk_('update', '', '2026-12-26') === true, 'nhật ký: chỉ tính lần đổi kết quả (từ 28/12)');
  ok(X({ result: 'Điền: link kịch bản, đã duyệt/chưa' }) === 'NEED_UPDATE:res' && X({ result: 'Điền hằng tuần: ngày – số đăng ký'.normalize('NFD') }) === 'NEED_UPDATE:res' && X({ result: 'Điền: ngày họp\n[Cập nhật 26/12] Đã họp' }) === '' && X({ result: 'Điền form: đã gửi' }) === '', 'câu nhắc "Điền:" không phải kết quả');
  ok(!/Điền|link kịch bản/.test(c.rfmtRich_('Điền: link kịch bản\n[Cập nhật 26/12] Đã họp')) && /Đã họp/.test(c.rfmtRich_('Điền: link kịch bản\n[Cập nhật 26/12] Đã họp')) && /–/.test(c.rfmtRich_('Điền: link')), 'báo cáo không in câu nhắc');
  c.LOGN = null; ok(X({ start: '2026-12-10' }) === '', 'không đọc được nhật ký ⇒ không chặn oan');
  ok(X({ status: 'Cancelled', result: '' }) === '' && X({ name: 'Nghỉ phép 25/12', result: '' }) === '' && X({ start: '2026-12-27', result: '' }) === '' && X({ vSrc: 'E:1', result: '' }) === '' && X({ result: '' }, { keyTask: 'Lịch công tác 122026' }) === '', 'bỏ qua: việc huỷ, nghỉ phép, chưa bắt đầu, dòng đồng bộ, công tác');
  ok(X({ pic: 'Hau', result: '' }) === '', 'không xét việc người khác'); c.KEYS = [{ no: '20', keyTask: 'Key', pic, subs: [{ no: '20.1', name: 'Việc X', pic, start: '2026-12-21', planned: '2026-12-31', status: 'In Progress', result: '' }] }]; ok(/"Việc X" \(chưa có kết quả\)/.test(W({}).error), 'câu báo nêu tên việc');
  run('pgGate_ = _pg'); let gg = W({}); ok(gg.code === 'DAY_GAPS' && gg.nu === 1 && gg.next.length && /tuần sau/.test(gg.error) && /Việc X/.test(gg.error), 'thiếu cả hai ⇒ báo cùng lúc', gg); c.MAILS.length = 0; { const s = W({ option: 'self' }); ok(s.code === 'DAY_GAPS' && s.nu === 1 && !c.MAILS.length, 'gửi thử cũng bị chặn khi còn thiếu', s); }
  run('rrOn_ = function(){ return false; }'); c.KEYS = sv; c.MAILS.length = c.LOGS.length = 0;
  // kế hoạch tuần sau 28/12 – 03/01: 12.2 dài 9 ngày ⇒ chỉ tính ngày hạn 30/12; 01/01 nghỉ lễ, 02 – 03/01 cuối tuần
  let g = W({}); ok(!g.ok && g.code === 'DAY_GAPS' && g.next.join() === '2026-12-28,2026-12-29,2026-12-31' && !c.MAILS.length && !c.LOGS.length && /Thứ Hai 28\/12, Thứ Ba 29\/12, Thứ Năm 31\/12/.test(g.error), 'thiếu ngày tuần sau ⇒ không gửi, nêu rõ ngày', g);
  const T = (a, b, st, p2) => ({ no: '13.1', name: 'Nghỉ phép', pic: p2 === undefined ? pic : p2, start: '2026-12-' + a, planned: '2026-12-' + b, status: st || 'To Do' }), K = (...subs) => ({ no: '13', keyTask: 'Khác', pic, subs });
  c.KEYS = [...sv, K(T('28', '31', 'Cancelled'))]; ok(W({}).next.length === 3, 'việc đã huỷ không tính'); c.KEYS = [...sv, K(T('28', '31', '', 'Hau'))]; ok(W({}).next.length === 3, 'việc của người khác không tính');
  c.KEYS = [{ no: '14', keyTask: 'Key không sub', pic, start: '2026-12-28', planned: '2026-12-31', status: 'To Do', subs: [] }]; ok(W({}).ok, 'Key task chưa có sub-task cũng tính'); c.MAILS.length = c.LOGS.length = 0;
  c.KEYS = sv; run('var _pp = pgProp_; pgProp_ = function(k){ return k === "PG_OFF" ? "1" : ""; }'); ok(W({}).ok, 'PG_OFF ⇒ không chặn'); run('pgProp_ = _pp'); ok(J(c.sendWeeklyReport(u, { from: '2026-12-14', to: '2026-12-20', option: 'dept' })).ok, 'tuần cũ không bị chặn');
  c.MAILS.length = 0; g = W({ option: 'all' }); ok(!g.ok && g.code === 'DAY_GAPS_ALL' && !c.MAILS.length, 'gửi cho mọi người: ai cũng thiếu ⇒ không gửi', g); c.MAILS.length = c.LOGS.length = 0;
  c.KEYS = [...sv, K(T('28', '28'), T('31', '31', '', ''))];
  let r = J(c.sendWeeklyReport(u, { from: '2026-12-21', to: '2026-12-27', option: 'dept', pic, trnPic: pic, trn: JSON.stringify([{ d: '2026-12-29', tp: 'Buổi học', ro: 'tr', tm: '09:00', st: 'Plan' }]) }));
  ok(r.ok && c.MAILS.length === 1 && c.LOGS.length === 1, 'gửi chính thức ⇒ 1 thư + ghi nhật ký', r);
  { const L = [c.MAILS[0].to, c.MAILS[0].cc].join(',').split(','), at = u.email.split('@')[0] + '@mani.inc';   // chị Hòa: thư đi qua mmhMailOpts_ rồi ⇒ có sẵn miền thật
    ok(pic === 'Hoa' ? L.filter(x => x === at).length === 1 && L.filter(x => x === u.email).length === 1 : L.filter(x => x === u.email).length === 1, 'người gửi nhận đúng 1 bản ở @mani.inc', L); }
  const o = { name: 'Trần Thị Đỗ', title, dept, app: 'MMH Report Hub', file: 'MMH_' + tag + '_Weekly_TranThiDo_2026-12-21.pdf',
    heads: ['① This week (21/12/2026 – 27/12/2026)', '② Overdue tasks — past deadline, not completed (1)', '③ Plan for next week (28/12/2026 – 03/01/2027)'],
    words: ['Back Office · Financial · PIC: Lê Văn Giả', 'Việc &lt;A&gt; &amp; B', 'I. Mục 1', 'Dòng 40', 'OVERDUE', 'Training (Training Hub)', 'Role: Trainer'] };
  look(dir, c.MAILS[0], o); ok(/<b>Ghi chú:<\/b> xong/.test(c.MAILS[0].htmlBody) && /<a href="https:\/\/vi\.du\/a\?b=1&amp;c=2"/.test(c.MAILS[0].htmlBody), 'nhãn in đậm, link bấm được');
  ok(!c.MAILS[0].htmlBody.includes('#fff;border-radius') && c.MAILS[0].attachments[0].html.includes('<tbody><tr>'), 'ô rất dài được ngắt trang');
  c.MAILS.length = c.LOGS.length = 0; c.KEYS = [...sv, K(T('28', '29'), T('31', '31', '', ''))]; r = J(c.sendWeeklyReport(u, { from: '2026-12-21', to: '2026-12-27', option: 'self' })); ok(r.ok && c.MAILS[0].to === u.email && !c.MAILS[0].cc && !c.LOGS.length && / \(test\)$/.test(c.MAILS[0].subject), 'gửi thử ⇒ chỉ mình, không ghi nhật ký');
  c.KEYS = []; c.MAILS.length = 0; run('pgGate_ = function(){ return null; }'); r = J(c.sendWeeklyReport(u, { from: '2026-12-21', to: '2026-12-27', option: 'dept' })); ok(r.ok && ['No task recorded for this week.', 'No overdue task.', 'No planned task for next week.'].every(x => c.MAILS[0].htmlBody.includes(x) && c.MAILS[0].attachments[0].html.includes(x)), 'tuần trống vẫn đủ 3 mục');
  { c.RAW = []; run('mmhSendObj_ = function(o){ RAW.push(o); }'); c.rptMail_({ to: 'a@manimedicalhanoi.com', cc: 'vtt.hoa@manimedicalhanoi.com' }, 'vtt.hoa@manimedicalhanoi.com');
    ok(c.RAW.length === 1 && c.RAW[0].to === 'a@mani.inc' && c.RAW[0].cc === 'vtt.hoa@manimedicalhanoi.com,vtt.hoa@mani.inc', 'người giữ địa chỉ cũ tự gửi ⇒ thêm bản @mani.inc', c.RAW);
    c.MAILS.length = 0; c.rptMail_({ to: 'a' }, 'b@manimedicalhanoi.com'); c.rptMail_({ to: 'a' }, ''); ok(c.MAILS.length === 2 && c.RAW.length === 1, 'người khác / gửi thử ⇒ như cũ'); }
}

// ── 5 backend CRM
const V = (pic, no, acc, d, st, x) => ({ no, _row: +no, pic, account: acc + '/Hospital/Hà Nội/', accName: acc, accType: 'Hospital', accProv: 'Hà Nội', typeTask: 'Sale-Hospital', typeAction: 'Visiting', start: '2026-12-' + d, finish: '2026-12-' + d, status: st, plan: 'Hẹn bác sĩ', result: 'Người gặp: Dr.Giả\n1. Actions Taken: đã gặp', ...x });
const other = pic => ({ [pic]: { cur: [{ no: '3', type: 'Sales', keyTask: 'Báo cáo T12.2026', status: 'To Do', progress: 0, result: '', subs: [{ no: '3.1', subTask: 'Họp nhóm', pic, status: 'Completed', progress: 100, start: '2026-12-25', planned: '2026-12-25', result: 'Xong' }] }], next: [] } });
const W0 = (c, J, pic, option) => J(c.sendReport_({ pic }, { from: '2026-12-21', to: '2026-12-27', option }, 'week'));
for (const [dir, pic, dept, tag] of [['crm-dental', 'Phuong', 'Dental', 'Dental'], ['crm-surgical', 'Khang', 'Surgical', 'Surgical'], ['crm-eyeless', 'Khang', 'Eyeless', 'Eyeless'], ['crm-thai', 'Miew', 'Thailand Surgical', 'Thailand_Surgical'], ['crm-thai-dental', 'Yong', 'Thailand Dental', 'Thailand_Dental']]) {
  console.log(dir); const { c, book, run } = ctx(dir), J = x => JSON.parse(JSON.stringify(x)), th = /thai/.test(dir); c.MAILS = []; c.BOOK = book;
  c.WK = [V(pic, '10', 'BV Thử', '21', 'Completed', { photo: 'https://a.b/1\nhttps://a.b/2' }), V(pic, '11', 'BV Hai', '22', 'Completed'), V(pic, '12', 'BV Ba', '23', 'In Progress'), V(pic, '13', 'BV Bốn', '29', 'Not Started')];
  run('mmhMail_ = function(o){ MAILS.push(o); }; savePdfToDrive_ = function(){ return { ok:true }; }; rplAdd_ = function(){};'); users(run, { [pic.toLowerCase()]: 'Trần Thị Đỗ' });
  let r, title;
  if (th) { c.OT = other(pic); run('weeklyRows_ = function(){ return WK; }; menTagged_ = function(){ return []; }; _ofs = otherFromSheet_; otherFromSheet_ = function(p, f){ var g = (OT[p] || {})[f === "2026-12-21" ? "cur" : "next"]; return g || []; }; log_ = function(){}; pdf_ = function(h, n){ return { html:h, n:n + ".pdf", getName: function(){ return this.n; }, getBytes: function(){ return []; } }; };');
    run('atRead_ = function(){ return { keys: AT }; }; rrToday_ = function(){ return "2026-12-26"; }; presentRows_ = function(){ return []; }; thtTrips = function(){ return { trips: TR }; };'); c.AT = []; c.TR = [];
    const W = o => J(c.sendReport_({ pic }, { from: '2026-12-21', to: '2026-12-27', option: 'team', ...o }, 'week')); let g = W({});
    ok(!g.ok && g.code === 'DAY_GAPS' && g.next[0] === '2026-12-28' && !g.next.includes('2026-12-29') && !c.MAILS.length && /next week has no plan for Mon 28\/12/.test(g.error), 'Thái: thiếu ngày ⇒ không gửi, báo tiếng Anh', g);
    ok(g.nu === 1 && g.upd[0].why === 'st' && g.upd[0].name === 'BV Ba' && /"BV Ba" \(status not updated\)/.test(g.error), 'Thái: lượt đã qua ngày chưa Completed ⇒ báo cùng lúc', g); ok(J(c.pgApi_({ pic }, { from: '2026-12-21', to: '2026-12-27' })).nu === 1, 'dayGaps trả việc chưa cập nhật'); c.WK[2] = { ...c.WK[2], start: '2026-12-22', finish: '2027-01-08' }; ok(!W({}).nu, 'việc còn theo dõi tiếp + có kết quả ⇒ được'); run('var _ac = activity_; activity_ = function(){ return ACT; }'); c.ACT = []; c.WK[2] = { ...c.WK[2], start: '2026-12-10' }; ok(W({}).upd.map(x => x.why).join() === 'old', 'theo dõi từ tuần trước, tuần này chưa cập nhật ⇒ chặn'); c.ACT = [{ time: '2026-12-22T08:00:00', action: 'update', tab: c.TAB_LABEL.weekly, target: 'BV Ba', detail: '' }]; ok(!W({}).nu, 'đã cập nhật trong tuần ⇒ được'); run('activity_ = _ac'); c.WK[2] = { ...c.WK[2], start: '2026-12-23', finish: '2026-12-23' };
    run('rrOn_ = function(){ return false; }'); ok(J(c.pgApi_({ pic }, { from: '2026-12-21' })).n === g.next.length, 'dayGaps cùng kết quả'); { const d = W({ option: 'download' }); ok(d.code === 'DAY_GAPS' && !d.files && d.next.length, 'Thái: tải PDF bị chặn khi còn thiếu', d); } { const s = W({ option: 'self' }); ok(s.code === 'DAY_GAPS' && !c.MAILS.length, 'Thái: gửi thử cũng bị chặn khi còn thiếu', s); } ok(W({ option: 'self', testTo: 'a@mani.inc' }).ok && c.MAILS.pop().to === 'a@mani.inc' && !c.MAILS.length, 'Thái: chế độ thử của Admin không bị chặn'); run('var _im = isMgr_; isMgr_ = function(){ return true; }'); g = W({ option: 'all' }); run('isMgr_ = _im'); ok(g.code === 'DAY_GAPS_ALL', 'gửi cả nhóm: thiếu hết ⇒ không gửi', g);
    c.TR = [{ pic, start: '2026-12-28', planned: '2026-12-28', approval: 'Not Yet' }]; c.AT = [{ keyTask: 'Others 12/2026', pic, subs: [{ pic, start: '2026-12-30', planned: '2027-01-01', status: 'To Do' }] }]; c.MAILS.length = 0;
    title = c.USERS[pic].title; r = J(c.sendReport_({ pic }, { from: '2026-12-21', to: '2026-12-27', option: 'team', other: other(pic) }, 'week')); }
  if (th) {   // 26/12/2026: khoảng ngày tự gõ ⇒ trọn tuần; việc đã dời hạn (Revised) vẫn vào báo cáo
    const wk = (from, to) => { const q = c.rpWeek_({ from, to }); return q.from + '>' + q.to; };
    ok(wk('2026-12-21', '2026-12-30') === '2026-12-21>2026-12-27' && wk('2026-12-24', '2026-12-24') === '2026-12-21>2026-12-27' && wk('2026-12-20', '2026-12-27') === '2026-12-21>2026-12-27' && wk('2026-12-27', '2026-12-27') === '2026-12-21>2026-12-27', 'Thái: kỳ báo cáo luôn thứ Hai → Chủ nhật');
    { const A = J(c.pgApi_({ pic }, { from: '2026-12-21', to: '2026-12-30' })), B = J(c.pgApi_({ pic }, { from: '2026-12-21', to: '2026-12-27' })); ok(JSON.stringify(A) === JSON.stringify(B), 'Thái: khoảng ngày lệch ⇒ kiểm cùng tuần', A); }
    const keep = c.AT; c.AT = [{ no: '31', keyTask: 'Others 11/2026', pic, subs: [{ no: '31.5', subTask: 'Registration', pic, start: '2026-11-02', planned: '2026-11-30', revised: '2026-12-29', status: 'In Progress', progress: 90 }] }];
    const nx = J(c._ofs(pic, '2026-12-28', '2027-01-03')), cu = J(c._ofs(pic, '2026-12-21', '2026-12-27')); ok(nx.length === 1 && cu.length === 1 && nx[0].subs[0].planned === '2026-12-29' && nx[0].subs[0].start === '2026-11-02' && nx[0].subs[0].no === '31.5', 'Thái: hạn đã dời ⇒ có trong tuần này + tuần sau', nx); c.AT = keep; c.MAILS.length = 1; }
  else { run('ss = function(){ return BOOK; }; ssReal_ = ss; readTab = function(k){ return k === "weekly" ? WK : []; }; rpMark_ = logAct = function(){}; dgOn_ = function(){ return false; }; _TEAM = "' + dir.slice(4) + '";');
    title = J(c.userByPic(pic)).title; c.PH = [1]; run('phcDetect_ = function(){ return { n:0, chains:[] }; };'); r = J(c.sendWeeklyReport(J(c.whoAmI({ pic })), { from: '2026-12-21', to: '2026-12-27', option: 'team', other: other(pic) })); }
  ok(r.ok && c.MAILS.length === 1, 'gửi được', r); if (!c.MAILS.length) continue;
  // 27/12/2026: người báo cáo luôn nhận đúng 1 bản (sau khi đổi miền)
  const rc = m => c.mmhAddr_([m.to, m.cc].filter(Boolean).join(',')).split(','), my = c.mmhAddr_(th ? c.USERS[pic].email : J(c.userByPic(pic)).email);
  ok(/@mani\.inc$/.test(my) && rc(c.MAILS[0]).filter(x => x === my).length === 1 && new Set(rc(c.MAILS[0])).size === rc(c.MAILS[0]).length, 'người gửi nhận 1 bản ở @mani.inc, không trùng địa chỉ', c.MAILS[0].cc);
  if (th) { run('monthlyHtml_ = function(){ return { html:"x", subject:"m" }; }'); c.sendReport_({ pic }, { month: '202612', option: 'team' }, 'month'); ok(rc(c.MAILS.pop()).filter(x => x === my).length === 1, 'Thái: báo cáo tháng người gửi cũng nhận'); ok(W0(c, J, pic, 'download').ok, 'Thái: đủ thông tin ⇒ tải PDF được'); { const n = c.MAILS.length; ok(W0(c, J, pic, 'self').ok && c.MAILS.length === n + 1 && !c.MAILS.pop().cc, 'Thái: đủ thông tin ⇒ gửi thử được, chỉ mình'); } }
  else { ok(J(c.sendWeeklyReport(J(c.whoAmI({ pic })), { from: '2026-12-21', to: '2026-12-27', option: 'download', other: other(pic) })).files.length === 1, 'đủ thông tin ⇒ tải PDF được');
    const rr = c.rptSelfCc_({ to: ['a@mani.inc'], cc: [] }, ['a@manimedicalhanoi.com', 'b@manimedicalhanoi.com', '']); ok(rr.cc.join() === 'b@manimedicalhanoi.com', 'cùng người khác miền ⇒ không gửi 2 bản', rr);
    run('dgOn_ = function(){ return true; }; dgCheck_ = function(){ return { n:1, cur:[], next:["2026-12-28"] }; }; dgReady_ = function(){ return []; }'); const n0 = c.MAILS.length, d = J(c.sendWeeklyReport(J(c.whoAmI({ pic })), { from: '2026-12-21', to: '2026-12-27', option: 'download' }));
    ok(d.code === 'DAY_GAPS' && !d.files && d.next[0] === '2026-12-28' && c.MAILS.length === n0, 'tải PDF bị chặn khi còn thiếu', d);
    const s = o => J(c.sendWeeklyReport(J(c.whoAmI({ pic })), { from: '2026-12-21', to: '2026-12-27', option: 'self', ...o })), s1 = s({});
    ok(s1.code === 'DAY_GAPS' && s1.pic === pic && c.MAILS.length === n0, 'gửi thử cũng bị chặn khi còn thiếu', s1); ok(s({ testTo: 'a@mani.inc' }).ok && c.MAILS.pop().to === 'a@mani.inc', 'chế độ thử của Admin không bị chặn');
    run('dgCheck_ = function(){ return { n:0, cur:[], next:[] }; }'); ok(s({}).ok && !c.MAILS.pop().cc, 'đủ thông tin ⇒ gửi thử được, chỉ mình'); }
  look(dir, c.MAILS[0], { name: 'Trần Thị Đỗ', title, dept, app: 'MMH CRM', file: 'MMH_' + tag + '_Weekly_TranThiDo_2026-12-21.pdf',
    heads: ['① This week — Field visits (21/12/2026 – 27/12/2026)', '② This week — Other tasks', '③ Next week — Field visits (28/12/2026 – 03/01/2027)', '④ Next week — Other tasks'],
    words: ['Field visits · weekly summary', 'Visited 2 accounts', '1 of 3 appointments not carried out as planned, details:', '✓ 21/12 · BV Thử — Completed', '✗ 23/12 · BV Ba — In Progress (overdue)', 'Sale-Hospital', 'Người gặp: Dr.Giả', 'Photo 1', 'Photo 2', 'Báo cáo T12.2026', 'Họp nhóm', 'PIC: Trần Thị Đỗ', 'Hẹn bác sĩ', 'No other task planned for next week.', 'Planned'] });
}
console.log(fail ? 'HỎNG ' + fail + '/' + n : 'Đạt ' + n + '/' + n); process.exit(fail ? 1 : 0);
