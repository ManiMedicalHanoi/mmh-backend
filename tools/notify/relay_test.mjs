// Hết hạn mức MailApp ở backend không có Gmail API (CRM, Back Office) ⇒ thư vào hàng chờ 'P:…' ⇒ Training Hub gửi bằng Gmail API của mmh.product, relay.py không lấy (dữ liệu giả).
import assert from 'node:assert/strict'; import { ctx } from '../crm/gas_ctx.mjs';
const VI = 'Dịch vụ bị gọi quá nhiều lần trong một ngày: email.', EN = 'Service invoked too many times for one day: email.';
const addAppend = book => { const ins = book.insertSheet; book.insertSheet = function (n) { const s = ins.call(this, n); s.appendRow = r => { s.getRange(Math.max(2, s.getLastRow() + 1), 1, 1, r.length).setValues([r]); s.mc = Math.max(s.mc, r.length); }; s.hideSheet = () => {}; return s; }; };
const th = ctx('training'); th.c.SENT = []; th.c.FAIL = false;
th.run('MailApp = { getRemainingDailyQuota:function(){ return 0; }, sendEmail:function(){ throw new Error("không được gọi MailApp"); } }; mmhMailApi_ = function(o){ if (FAIL) throw new Error("hỏng"); SENT.push(o); }; hubNorm = function(x){ return String(x || ""); }; ScriptApp = { getScriptId:function(){ return "xxxx12345678"; } }; wtkTok_ = function(){ return "t"; }; mrKick_ = function(){ KICK++; return 204; }; KICK = 0;');
const op = q => th.run('apiMailRelay(' + JSON.stringify({ key: '12345678', ...q }) + ')');
for (const dir of ['crm-surgical', 'crm-dental', 'crm-eyeless', 'backoffice']) for (const mode of ['quota', 'vi', 'en']) {
  const { c, book, run } = ctx(dir); addAppend(book); c.N = 0; c.ERR = mode === 'en' ? EN : VI;
  run(`MailApp = { getRemainingDailyQuota:function(){ ${mode === 'quota' ? 'return 0' : 'throw new Error("x")'}; }, sendEmail:function(){ N++; throw new Error(ERR); } };`);
  run('mmhMail_({ to:"a@manimedicalhanoi.com", cc:"b@manimedicalhanoi.com", subject:"Báo cáo", htmlBody:"<b>x</b>", name:"Thử" })');
  const sh = book.getSheetByName('_MAIL_RELAY'); assert.ok(sh, dir + ' ' + mode + ': có hàng chờ');
  assert.match(sh.getRange(2, 3).getValue(), /^P:/); assert.equal(c.N, mode === 'quota' ? 0 : 1);
  th.book.sh = th.book.sh.filter(s => s.nm !== '_MAIL_RELAY').concat(sh); th.c.SENT.length = 0;
  assert.equal(op({ op: 'take' }).items.length, 0, 'mmh.notify không lấy thư P');
  const t = th.run('mrTick_()'); assert.equal(t.prod.sent, 1); assert.equal(t.wait, 0); assert.equal(th.c.KICK, 0);
  assert.equal(th.c.SENT.length, 1); assert.equal(th.c.SENT[0].to, 'a@mani.inc'); assert.equal(th.c.SENT[0].subject, 'Báo cáo'); assert.equal(th.c.SENT[0].htmlBody, '<b>x</b>');
  assert.equal(sh.getRange(2, 4).getValue(), 'fb'); th.run('mrTick_()'); assert.equal(th.c.SENT.length, 1, 'không gửi lần hai');
  /* Gmail API hỏng ⇒ trả về hàng chờ thường, mmh.notify gửi */
  sh.getRange(2, 4, 1, 4).setValues([['wait', 0, '', '']]); th.c.FAIL = true; assert.equal(op({ op: 'prod' }).prod.err, 1); th.c.FAIL = false;
  assert.equal(sh.getRange(2, 3).getValue(), 'hết hạn mức'); const it = op({ op: 'take' }).items; assert.equal(it.length, 1); assert.equal(it[0].m.to, 'a@mani.inc');
}
{ /* lỗi khác hạn mức vẫn báo lỗi · backend không có hàng chờ ⇒ câu dễ hiểu */
  const { c, book, run } = ctx('crm-surgical'); addAppend(book);
  run('MailApp = { getRemainingDailyQuota:function(){ return 99; }, sendEmail:function(){ throw new Error("Invalid email"); } };');
  assert.throws(() => run('mmhMail_({ to:"a@mani.inc", subject:"s", body:"b" })'), /Invalid email/); assert.equal(book.getSheetByName('_MAIL_RELAY'), null);
  const t = ctx('crm-thai'); t.run('MailApp = { getRemainingDailyQuota:function(){ return 0; }, sendEmail:function(){ throw new Error("' + VI + '"); } };');
  assert.throws(() => t.run('mmhMail_({ to:"a@mani.inc", subject:"s", body:"b" })'), /hết số email/);
}
console.log('✓ thư hết hạn mức đi bằng mmh.product qua Training Hub');
