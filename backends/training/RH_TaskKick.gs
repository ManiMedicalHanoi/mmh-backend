/* ════════════════════════════════════════════════════════════════════
   RH_TaskKick.gs (01/12/2026, HUB v3.58) — EMAIL CẢNH BÁO QUÁ HẠN 7:00 + TỔNG HỢP TUẦN CHO HOD (Report Hub v21.0, người dùng yêu cầu)
   Trigger hwWarm (5 phút / lần, chạy đúng giờ) gọi tkkTick_:
     · 07:00–09:59 giờ VN, thứ Hai → thứ Bảy, 1 lần / ngày (TKK_DAY): đọc tkfData (log=1) của 3 backend Report Hub
       (marketing · backoffice · management — MMH_TaskFlow.gs, khoá = 8 ký tự cuối ID bảng tính) ⇒ gộp ⇒ mỗi PIC có việc QUÁ HẠN 1 email:
       To PIC · CC Team leader + HOD phòng ban + Giám đốc + Kế toán (TKK.ACCOUNTANT), gửi mỗi ngày tới khi việc Completed (hoặc được duyệt gia hạn).
       Việc tính quá hạn: sub-task của chính PIC; Key task chỉ tính cho Owner của Key task khi hạn của chính Key task đã qua.
     · Thứ Sáu 16:00–19:59, 1 lần / tuần (TKK_WEEK): mỗi HOD (Tuyen: Sales & Marketing VN · Hoa: Back-office) 1 email tổng hợp
       tình trạng task của phòng ban (theo PIC: đang mở · xong trong tuần · quá hạn · miss từ đầu FY · tới hạn tuần sau) + danh sách quá hạn
       + yêu cầu gia hạn đang chờ, CC Giám đốc.
   BẬT / TẮT: Script Property TKK_ON = 1 (op=on | off) — mặc định TẮT tới khi người dùng xem bản chạy thử (op=dry) và đồng ý. Lượt cuối: TKK_LAST.
   Chạy tay / thử (key = 8 ký tự cuối Script ID Training Hub, như fuKick): action tkKick &op=status|dry|daily|week|on|off [&to=<PIC> = chỉ gửi cho người đó, tiêu đề [Thử]] [&force=1]
   ════════════════════════════════════════════════════════════════════ */
var TKK = {
  SRC: [
    { src:'marketing',  url:'https://script.google.com/macros/s/AKfycbzn-5chMgO7lQPKmot8P7UkP9C40MdCPtiTTa4H1gcKepVsnr1IYfcB7sSdK1_jrZYY/exec', key:'uSW0rrw8' },
    { src:'backoffice', url:'https://script.google.com/macros/s/AKfycbxWT_M07dwPD77zgzouJpJn4R64n6T6l57sVvsU3I2RgtN6JZcMrRR9eoovKE_DuFuN_g/exec', key:'t_z8yspA' },
    { src:'management', url:'https://script.google.com/macros/s/AKfycbzKQYH154xD3JQSiNQCNJuReFB2VjH3W1_r6zOqnmkV9cP7__mi0ukTn_hDWxX_WHgs/exec', key:'RS9L4OVQ' }
  ],
  APP: 'https://manimedicalhanoi.github.io/MMH-Report/',
  DIRECTOR: 'Nguyen Ha',
  ACCOUNTANT: 'Hoa',                          // Kế toán — CC luôn gửi (như KPI EMAIL DIRECTORY ô C2: vtt.hoa)
  HODS: [ { pic:'Tuyen', dept:'Sales & Marketing VN' }, { pic:'Hoa', dept:'Back-office' } ],
  LB: { marketing:'Marketing & Sales', backoffice:'Back Office', management:'Management' }
};
function tkkS_(v){ return String(v == null ? '' : v).trim(); }
function tkkSame_(a, b){ return tkkS_(a) !== '' && tkkS_(a).toLowerCase() === tkkS_(b).toLowerCase(); }
function tkkH_(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }
function tkkVn_(iso){ iso = tkkS_(iso).slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '—'; }
function tkkDays_(a, b){ return Math.round((new Date(b) - new Date(a)) / 864e5); }
function tkkFetch_(s, log){
  var r = UrlFetchApp.fetch(s.url + '?action=tkfData&key=' + s.key + (log ? '&log=1' : ''), { muteHttpExceptions:true, followRedirects:true }), j = null;
  try{ j = JSON.parse(r.getContentText()); }catch(e){}
  if(!j || !j.ok) throw new Error(s.src + ': ' + (j ? j.error : 'HTTP ' + r.getResponseCode()));
  return j;
}
/* gộp dữ liệu 3 phòng ban */
var TKK_MEMO = null;
function tkkLoad_(log){
  if(TKK_MEMO && !log) return TKK_MEMO;
  var all = { items:[], people:{}, pend:[], miss:{}, errs:[], today:'' };
  TKK.SRC.forEach(function(s){
    try{
      var j = tkkFetch_(s, log); all.today = j.today || all.today;
      (j.items || []).forEach(function(x){ x.src = s.src; all.items.push(x); });
      Object.keys(j.people || {}).forEach(function(k){ if(!all.people[k]) all.people[k] = j.people[k]; });
      (j.pendDl || []).forEach(function(x){ all.pend.push(x); });
      (j.miss || []).forEach(function(m){ var b = all.miss[m.pic] || (all.miss[m.pic] = { fy:0, d30:0, days:0 }); b.fy += m.fy; b.d30 += m.d30; b.days += m.days; });
    }catch(e){ all.errs.push(String(e.message || e).slice(0, 200)); }
  });
  if(!all.today) all.today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  TKK_MEMO = all;
  return all;
}
function tkkOpen_(st){ return !/complet|cancel/i.test(tkkS_(st)); }
/* việc quá hạn "của" 1 người: sub-task của họ; Key task chỉ khi họ là Owner và hạn của Key task đã qua */
function tkkOverdueOf_(all, pic){
  return all.items.filter(function(x){
    if(!tkkOpen_(x.st) || !x.d || x.d >= all.today) return false;
    return x.key ? tkkSame_(x.kp, pic) : tkkSame_(x.pic, pic);
  }).sort(function(a, b){ return a.d < b.d ? -1 : 1; });
}
function tkkEmail_(all, pic){ var u = all.people[pic]; return u ? u.email : ''; }
function tkkLead_(all, pic){
  var u = all.people[pic]; if(!u || !u.team) return '';
  for(var k in all.people){ var x = all.people[k]; if(k !== pic && x.team === u.team && x.level === 'lead') return k; }
  return '';
}
function tkkHod_(all, pic){
  var u = all.people[pic]; if(!u) return '';
  if(u.level === 'hod' || u.level === 'director') return '';
  for(var k in all.people){ var x = all.people[k]; if(x.level === 'hod' && x.dept === u.dept) return k; }
  return '';
}
function tkkSend_(to, cc, subject, html, test){
  var T = to.filter(Boolean), C = cc.filter(function(x, i){ return x && T.indexOf(x) < 0 && cc.indexOf(x) === i; });
  if(test){ T = [test]; C = []; subject = '[Thử] ' + subject; }
  if(!T.length) return false;
  var o = { to:T.join(','), subject:subject, htmlBody:html, name:'MMH Report Hub' }; if(C.length) o.cc = C.join(',');
  mmhMail_(o); return true;
}
function tkkTable_(rows, today){
  var h = '<table style="border-collapse:collapse;font-size:13px;margin:6px 0 12px;min-width:560px">'
    + '<tr style="background:#F0F4F8;color:#3E5266"><th style="text-align:left;padding:6px 8px">Công việc</th><th style="text-align:left;padding:6px 8px">Key task</th><th style="text-align:left;padding:6px 8px">Phòng ban</th><th style="padding:6px 8px">Hạn</th><th style="padding:6px 8px">Trễ</th><th style="padding:6px 8px">Trạng thái</th></tr>';
  rows.forEach(function(x){
    h += '<tr style="border-top:1px solid #E6EAEF"><td style="padding:6px 8px"><b>' + tkkH_(x.n) + '</b>' + (x.key ? ' <span style="color:#8A97A6">(Key task)</span>' : '') + '</td>'
      + '<td style="padding:6px 8px;color:#5B6B7D">' + tkkH_(x.key ? '—' : x.k) + '</td><td style="padding:6px 8px;color:#5B6B7D">' + tkkH_(TKK.LB[x.src] || x.src) + '</td>'
      + '<td style="padding:6px 8px;text-align:center">' + tkkVn_(x.d) + '</td><td style="padding:6px 8px;text-align:center;color:#A8433F"><b>' + tkkDays_(x.d, today) + ' ngày</b></td>'
      + '<td style="padding:6px 8px;text-align:center">' + tkkH_(x.st) + ' · ' + (x.pct || 0) + '%</td></tr>';
  });
  return h + '</table>';
}
/* ① email quá hạn mỗi sáng */
function tkkDaily_(opt){
  opt = opt || {};
  var all = tkkLoad_(!opt.dry), out = { at:new Date().toISOString(), today:all.today, errs:all.errs, sent:[], skip:[] };
  var pics = {}; all.items.forEach(function(x){ if(tkkOpen_(x.st) && x.d && x.d < all.today) pics[x.key ? x.kp : x.pic] = 1; });
  Object.keys(pics).sort().forEach(function(pic){
    if(opt.only && !tkkSame_(opt.only, pic)) return;
    var od = tkkOverdueOf_(all, pic); if(!od.length) return;
    var em = tkkEmail_(all, pic); if(!em){ out.skip.push(pic + ' (chưa có email)'); return; }
    var lead = tkkLead_(all, pic), hod = tkkHod_(all, pic);
    var cc = [lead, hod, tkkSame_(pic, TKK.DIRECTOR) ? '' : TKK.DIRECTOR, TKK.ACCOUNTANT].filter(function(x){ return x && !tkkSame_(x, pic); }).map(function(x){ return tkkEmail_(all, x); });
    var miss = all.miss[pic] || { fy:0 };
    var html = '<div style="font:14px/1.6 Aptos,Calibri,Arial,sans-serif;color:#1F2D3A"><p>Dear ' + tkkH_(pic) + ',</p>'
      + '<p>Hệ thống MMH Report Hub thông báo bạn đang có <b style="color:#A8433F">' + od.length + ' công việc quá hạn</b> chưa hoàn thành (tính đến ' + tkkVn_(all.today) + '/' + all.today.slice(0, 4) + '):</p>'
      + tkkTable_(od, all.today)
      + '<p>Vui lòng hoàn thành và chuyển trạng thái <b>Completed</b> trên Report Hub, hoặc gửi <b>Xin gia hạn</b> (cần ' + tkkH_(hod || TKK.DIRECTOR) + ' duyệt) nếu cần thêm thời gian.'
      + (miss.fy ? ' Từ đầu năm tài chính bạn đã có <b>' + miss.fy + '</b> deadline bị trễ.' : '') + '</p>'
      + '<p><a href="' + TKK.APP + '" style="display:inline-block;padding:8px 16px;border-radius:7px;background:#3A5CAA;color:#fff;text-decoration:none;font-weight:600">Mở Report Hub</a></p>'
      + '<p>Email này gửi lúc 7:00 mỗi sáng cho tới khi các công việc trên được hoàn thành.</p><p>Trân trọng,<br>Hệ thống MMH Report Hub</p>'
      + '<p style="color:#8A97A6;font-size:12px">Email tự động — vui lòng không trả lời email này.</p></div>';
    var subj = '[MMH Report Hub] Cảnh báo: ' + od.length + ' công việc quá hạn — ' + pic + ' (' + tkkVn_(all.today) + ')';
    if(opt.dry){ out.sent.push({ pic:pic, n:od.length, to:em, cc:cc, dry:true }); return; }
    try{ tkkSend_([em], cc, subj, html, opt.test ? tkkEmail_(all, opt.test) || opt.test : ''); out.sent.push({ pic:pic, n:od.length }); }
    catch(e){ out.skip.push(pic + ': ' + String(e.message || e).slice(0, 120)); }
  });
  return out;
}
/* ② email tổng hợp tuần cho HOD */
function tkkMonday_(iso){ var d = new Date(iso + 'T00:00:00'), w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function tkkAdd_(iso, n){ var d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function tkkWeek_(opt){
  opt = opt || {};
  var all = tkkLoad_(false), t = all.today, w0 = tkkMonday_(t), w1 = tkkAdd_(w0, 6), n0 = tkkAdd_(w0, 7), n1 = tkkAdd_(w0, 13);
  var out = { at:new Date().toISOString(), week:w0, errs:all.errs, sent:[] };
  TKK.HODS.forEach(function(h){
    if(opt.only && !tkkSame_(opt.only, h.pic)) return;
    var staff = Object.keys(all.people).filter(function(k){ return all.people[k].dept === h.dept && all.people[k].level !== 'director'; });
    var rows = staff.map(function(pic){
      var mine = all.items.filter(function(x){ return x.key ? (tkkSame_(x.kp, pic) && x.d) : tkkSame_(x.pic, pic); });
      var open = mine.filter(function(x){ return tkkOpen_(x.st) && !x.key; }).length;
      var done = mine.filter(function(x){ return /complet/i.test(x.st) && x.d >= w0 && x.d <= w1; }).length;
      var od = tkkOverdueOf_(all, pic);
      var next = mine.filter(function(x){ return tkkOpen_(x.st) && x.d >= n0 && x.d <= n1; }).length;
      var m = all.miss[pic] || { fy:0, d30:0 };
      return { pic:pic, open:open, done:done, od:od, next:next, missFy:m.fy, miss30:m.d30 };
    }).filter(function(r){ return r.open || r.done || r.od.length || r.missFy; })
      .sort(function(a, b){ return b.od.length - a.od.length || b.missFy - a.missFy; });
    var odAll = []; rows.forEach(function(r){ r.od.forEach(function(x){ odAll.push({ x:x, pic:r.pic }); }); });
    var pend = all.pend.filter(function(p){ return tkkSame_(p.approver, h.pic); });
    var td = 'padding:6px 8px;border-top:1px solid #E6EAEF;text-align:center';
    var html = '<div style="font:14px/1.6 Aptos,Calibri,Arial,sans-serif;color:#1F2D3A"><p>Dear ' + tkkH_(h.pic) + ',</p>'
      + '<p>Hệ thống MMH Report Hub gửi tổng hợp tình trạng công việc của phòng ban <b>' + tkkH_(h.dept) + '</b> tuần ' + tkkVn_(w0) + ' – ' + tkkVn_(w1) + '/' + w1.slice(0, 4) + '.</p>'
      + '<p><b>Tóm tắt:</b> ' + rows.reduce(function(a, r){ return a + r.done; }, 0) + ' việc hoàn thành trong tuần · <b style="color:#A8433F">' + odAll.length + ' việc đang quá hạn</b> · '
      + rows.reduce(function(a, r){ return a + r.next; }, 0) + ' việc tới hạn tuần sau · ' + pend.length + ' yêu cầu gia hạn chờ bạn duyệt.</p>'
      + '<table style="border-collapse:collapse;font-size:13px;margin:6px 0 14px;min-width:560px"><tr style="background:#F0F4F8;color:#3E5266">'
      + '<th style="text-align:left;padding:6px 8px">PIC</th><th style="padding:6px 8px">Đang mở</th><th style="padding:6px 8px">Xong trong tuần</th><th style="padding:6px 8px">Đang quá hạn</th><th style="padding:6px 8px">Deadline bị miss (FY)</th><th style="padding:6px 8px">Tới hạn tuần sau</th></tr>'
      + rows.map(function(r){ return '<tr><td style="' + td + ';text-align:left"><b>' + tkkH_(r.pic) + '</b></td><td style="' + td + '">' + r.open + '</td><td style="' + td + '">' + r.done + '</td>'
          + '<td style="' + td + (r.od.length ? ';color:#A8433F;font-weight:700' : '') + '">' + r.od.length + '</td><td style="' + td + '">' + r.missFy + '</td><td style="' + td + '">' + r.next + '</td></tr>'; }).join('')
      + '</table>'
      + (odAll.length ? '<p><b>Công việc đang quá hạn</b></p>' + tkkTable_(odAll.map(function(o){ var x = JSON.parse(JSON.stringify(o.x)); x.n = o.pic + ' · ' + x.n; return x; }), t) : '<p>Không có công việc quá hạn.</p>')
      + (pend.length ? '<p><b>Yêu cầu gia hạn chờ bạn duyệt</b></p><ul>' + pend.map(function(p){ return '<li>' + tkkH_(p.by) + ' · ' + tkkH_(p.task) + ': ' + tkkVn_(p.oldDue) + ' ⇒ ' + tkkVn_(p.newDue) + ' — ' + tkkH_(p.reason) + '</li>'; }).join('') + '</ul>' : '')
      + '<p><a href="' + TKK.APP + '" style="display:inline-block;padding:8px 16px;border-radius:7px;background:#3A5CAA;color:#fff;text-decoration:none;font-weight:600">Mở Report Hub</a></p>'
      + '<p>Trân trọng,<br>Hệ thống MMH Report Hub</p><p style="color:#8A97A6;font-size:12px">Email tự động gửi chiều thứ Sáu hằng tuần.</p></div>';
    var subj = '[MMH Report Hub] Tổng hợp công việc tuần ' + tkkVn_(w0) + ' – ' + tkkVn_(w1) + ' · ' + h.dept;
    if(opt.dry){ out.sent.push({ hod:h.pic, rows:rows.length, od:odAll.length, pend:pend.length, dry:true, html:opt.html ? html : undefined }); return; }
    try{ tkkSend_([tkkEmail_(all, h.pic)], [tkkEmail_(all, TKK.DIRECTOR)], subj, html, opt.test ? tkkEmail_(all, opt.test) || opt.test : ''); out.sent.push({ hod:h.pic, od:odAll.length }); }
    catch(e){ out.sent.push({ hod:h.pic, err:String(e.message || e).slice(0, 120) }); }
  });
  return out;
}
/* trigger hwWarm */
function tkkTick_(){
  var P = PropertiesService.getScriptProperties();
  if(P.getProperty('TKK_ON') !== '1') return null;
  var now = new Date(), h = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'H'), dow = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'u');
  var day = Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'), out = null;
  if(h >= 7 && h < 10 && dow !== 7 && P.getProperty('TKK_DAY') !== day){
    P.setProperty('TKK_DAY', day);
    try{ out = { daily:tkkDaily_({}) }; }catch(e){ out = { daily:{ err:String(e.message || e).slice(0, 200) } }; }
  }
  if(dow === 5 && h >= 16 && h < 20 && P.getProperty('TKK_WEEK') !== day){
    P.setProperty('TKK_WEEK', day);
    try{ out = out || {}; out.week = tkkWeek_({}); }catch(e){ out = out || {}; out.week = { err:String(e.message || e).slice(0, 200) }; }
  }
  if(out) try{ P.setProperty('TKK_LAST', JSON.stringify(out).slice(0, 8000)); }catch(e){}
  return out;
}
/** action tkKick (key = 8 ký tự cuối Script ID Training Hub) — op=status (mặc định) · dry · daily · week; &to=<PIC> chỉ gửi người đó; &only=<PIC> chỉ 1 người */
function apiTkKick(p){
  var id = ''; try{ id = ScriptApp.getScriptId(); }catch(e){}
  if(!p || !id || String(p.key || '') !== id.slice(-8)) return { ok:false, code:'KEY', error:'Sai khoá.' };
  var op = String(p.op || 'status'), o = { only:tkkS_(p.only), test:tkkS_(p.to), html:String(p.html || '') === '1' };
  if(op === 'on' || op === 'off'){ PropertiesService.getScriptProperties().setProperty('TKK_ON', op === 'on' ? '1' : '0'); return { ok:true, on:op === 'on' }; }
  if(op === 'dry') return { ok:true, daily:tkkDaily_({ dry:true, only:o.only }), week:String(p.week || '') === '1' ? tkkWeek_({ dry:true, only:o.only, html:o.html }) : 'thêm &week=1 để xem email tuần' };
  if(op === 'daily') return { ok:true, run:tkkDaily_(o) };
  if(op === 'week') return { ok:true, run:tkkWeek_(o) };
  var P = PropertiesService.getScriptProperties(), last = null; try{ last = JSON.parse(P.getProperty('TKK_LAST') || 'null'); }catch(e){}
  return { ok:true, on:P.getProperty('TKK_ON') === '1', day:P.getProperty('TKK_DAY') || '', week:P.getProperty('TKK_WEEK') || '', last:last };
}
