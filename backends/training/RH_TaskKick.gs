/* ════════════════════════════════════════════════════════════════════
   RH_TaskKick.gs (01/12/2026, HUB v3.58) — EMAIL CẢNH BÁO QUÁ HẠN 7:00 + TỔNG HỢP TUẦN CHO HOD (Report Hub v21.0, người dùng yêu cầu)
   Trigger hwWarm (5 phút / lần, chạy đúng giờ) gọi tkkTick_:
     · 07:00–09:59 giờ VN, thứ Hai → thứ Bảy, 1 lần / ngày (TKK_DAY): đọc tkfData (log=1) của 3 backend Report Hub
       (marketing · backoffice · management — MMH_TaskFlow.gs, khoá = 8 ký tự cuối ID bảng tính) ⇒ gộp ⇒ mỗi PIC có việc QUÁ HẠN 1 email:
       To PIC · CC Team leader + HOD phòng ban CỦA PIC đó, gửi mỗi ngày tới khi việc Completed (hoặc được duyệt gia hạn).
       Việc tính quá hạn: sub-task của chính PIC; Key task chỉ tính cho Owner của Key task khi hạn của chính Key task đã qua.
       03/12/2026 (Giám đốc yêu cầu — nhận quá nhiều email cảnh báo): Giám đốc + Kế toán KHÔNG còn trong CC từng email cá nhân;
       thay bằng 1 email TỔNG HỢP / ngày (tkkSummary_) To Giám đốc · CC Kế toán: 1 việc quá hạn theo phòng ban (+ nhóm) · 2 PIC có nhiều việc quá hạn nhất · 3 danh sách tổng (không có đoạn "Nội dung gồm").
       Giám đốc không nhận email cá nhân (việc quá hạn của Giám đốc nằm trong email tổng hợp).
     · Thứ Sáu 16:00–19:59, 1 lần / tuần (TKK_WEEK): mỗi HOD (Tuyen: Sales & Marketing VN · Hoa: Back-office) 1 email tổng hợp
       tình trạng task của phòng ban (theo PIC: đang mở · xong trong tuần · quá hạn · miss từ đầu FY · tới hạn tuần sau) + danh sách quá hạn
       + yêu cầu gia hạn đang chờ, CC Giám đốc.
   11/12/2026: thêm 3 nguồn CRM VN (crm-dental · crm-surgical · crm-eyeless, action tkfData của MMH_CrmMiss.gs): lượt đi địa bàn quá ngày chưa cập nhật
     + Công việc khác quá hạn của Sales vào CÙNG email cảnh báo (link mở MMH CRM #quahan), email tổng hợp Giám đốc, tổng hợp tuần HOD.
   11/12/2026 (người dùng yêu cầu): email 7:00 có thêm mục ĐẾN HẠN HÔM NAY (việc mở có hạn = hôm nay) — chỉ có việc đến hạn hôm nay (chưa quá hạn) ⇒ vẫn gửi, To PIC, KHÔNG CC.
   BẬT / TẮT: Script Property TKK_ON = 1 (op=on | off) — mặc định TẮT tới khi người dùng xem bản chạy thử (op=dry) và đồng ý. Lượt cuối: TKK_LAST.
   Chạy tay / thử (key = 8 ký tự cuối Script ID Training Hub, như fuKick): action tkKick &op=status|dry|daily|summary|week|on|off [&to=<PIC> = chỉ gửi cho người đó, tiêu đề [Thử]] [&force=1]
   ════════════════════════════════════════════════════════════════════ */
var TKK = {
  SRC: [
    { src:'marketing',  url:'https://script.google.com/macros/s/AKfycbzn-5chMgO7lQPKmot8P7UkP9C40MdCPtiTTa4H1gcKepVsnr1IYfcB7sSdK1_jrZYY/exec', key:'uSW0rrw8' },
    { src:'backoffice', url:'https://script.google.com/macros/s/AKfycbxWT_M07dwPD77zgzouJpJn4R64n6T6l57sVvsU3I2RgtN6JZcMrRR9eoovKE_DuFuN_g/exec', key:'t_z8yspA' },
    { src:'management', url:'https://script.google.com/macros/s/AKfycbzKQYH154xD3JQSiNQCNJuReFB2VjH3W1_r6zOqnmkV9cP7__mi0ukTn_hDWxX_WHgs/exec', key:'RS9L4OVQ' },
    /* 11/12/2026 — việc CRM chưa cập nhật (MMH_CrmMiss.gs ở 3 backend CRM VN, khoá = 8 ký tự cuối ID file CRM): lượt đi địa bàn quá ngày + Công việc khác quá hạn */
    { src:'crm-dental',   crm:1, url:'https://script.google.com/macros/s/AKfycbyzmhECZZfbOZUyXOK5O70ukwTgQ9DHp70MN-HUAL0wMpOptdTTbaGcvMEmcnCrCji6/exec', key:'A0BJJJj0' },
    { src:'crm-surgical', crm:1, url:'https://script.google.com/macros/s/AKfycbxxckrqwkfhE0fszm1XVdpYyEHU_PCKQWMKE_2wBnMTgoJCZ-1nRZ_fhOCPXXsVfEE/exec', key:'Lo5LoauM' },
    { src:'crm-eyeless',  crm:1, url:'https://script.google.com/macros/s/AKfycbxsoTRbRWZRaf-z7-xRy_oIkM-Yv1HoCOjVRO-K6oRRh3Dr7MMg4v53K0qqpMfZ_K5IAg/exec', key:'tFXVduZA' }
  ],
  CRM_APP: 'https://manimedicalhanoi.github.io/MMH-CRM/',
  CRM_FROM: '15/12/2026',                     // ngày bắt đầu trừ KBI việc CRM quá hạn (khớp kpi KDK.CRM_FROM)
  APP: 'https://manimedicalhanoi.github.io/MMH-Report/',
  DIRECTOR: 'Nguyen Ha',
  DIRECTOR_HONOR: 'sếp Hà',                  // lời chào email tổng hợp (như KSC_MAIL.HONOR)
  ACCOUNTANT: 'Hoa',                          // Kế toán — CC email tổng hợp gửi Giám đốc (như KPI EMAIL DIRECTORY ô C2: vtt.hoa)
  SUM_MAX: 250,                               // email tổng hợp: số dòng tối đa ở danh sách tổng (thân email Gmail ≤ ~200 KB)
  HODS: [ { pic:'Tuyen', dept:'Sales & Marketing VN' }, { pic:'Hoa', dept:'Back-office' } ],
  LB: { marketing:'Marketing & Sales', backoffice:'Back Office', management:'Management', 'crm-dental':'CRM Dental', 'crm-surgical':'CRM Surgical', 'crm-eyeless':'CRM Eyeless' },
  /* ảnh chụp màn hình thật (dữ liệu giả) của bảng Việc quá hạn trên Report Hub — nhúng vào email quá hạn (02/12/2026) */
  IMG: 'https://manimedicalhanoi.github.io/MMH-Report/docs/mail/quahan.jpg'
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
function tkkOpen_(st){ return !/complet|cancel|stop|h[uủ]y|d[uừ]ng/i.test(tkkS_(st)); }
function tkkIsCrm_(src){ return /^crm-/.test(tkkS_(src)); }
function tkkAppOf_(src){ return tkkIsCrm_(src) ? TKK.CRM_APP : TKK.APP; }
/* việc quá hạn "của" 1 người: sub-task của họ; Key task chỉ khi họ là Owner và hạn của Key task đã qua */
function tkkOverdueOf_(all, pic){
  return all.items.filter(function(x){
    if(!tkkOpen_(x.st) || !x.d || x.d >= all.today) return false;
    return x.key ? tkkSame_(x.kp, pic) : tkkSame_(x.pic, pic);
  }).sort(function(a, b){ return a.d < b.d ? -1 : 1; });
}
/* 11/12/2026 — việc ĐẾN HẠN HÔM NAY của 1 người (cùng luật người phụ trách như quá hạn): nhắc làm xong trong ngày để không bị tính quá hạn */
function tkkDueOf_(all, pic){
  return all.items.filter(function(x){
    if(!tkkOpen_(x.st) || x.d !== all.today) return false;
    return x.key ? tkkSame_(x.kp, pic) : tkkSame_(x.pic, pic);
  });
}
function tkkTodayTable_(rows){
  return mstTable_(['Công việc', 'Key task', 'Phòng ban', 'Trạng thái'], rows.map(function(x){
    return ['<b>' + tkkH_(x.n) + '</b>' + (x.key ? ' (Key task)' : ''), tkkH_(x.key ? '—' : x.k), tkkH_(TKK.LB[x.src] || x.src), tkkH_(x.st) + ' · ' + (x.pct || 0) + '%'];
  }), { w:[260, 190, 110, 140] });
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
var TKK_IMG = null;
function tkkImg_(){
  if(TKK_IMG !== null) return TKK_IMG;
  try{ var r = UrlFetchApp.fetch(TKK.IMG + '?v=' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyyMMdd'), { muteHttpExceptions:true });
    TKK_IMG = r.getResponseCode() === 200 && /image/.test(String(r.getHeaders()['Content-Type'] || r.getHeaders()['content-type'] || '')) ? r.getBlob().setName('quahan.jpg') : false; }
  catch(e){ TKK_IMG = false; }
  return TKK_IMG;
}
function tkkSend_(to, cc, subject, html, test, img){
  var T = to.filter(Boolean), C = cc.filter(function(x, i){ return x && T.indexOf(x) < 0 && cc.indexOf(x) === i; });
  if(test){ T = [test]; C = []; subject = '[Thử] ' + subject; }
  if(!T.length) return false;
  var o = { to:T.join(','), subject:subject, htmlBody:html, name:'MMH Report Hub' }; if(C.length) o.cc = C.join(',');
  if(img) o.inlineImages = { quahan:img };
  mmhAutoMail_(o, 'tkk'); return true;   /* 03/12/2026: email tự động ⇒ mmh.notify (MMH_MailRelay.gs) */
}
function tkkTable_(rows, today, withPic){
  /* bảng theo kiểu email chuẩn (MMH_MailStyle.gs): tiêu đề nền xám chữ HOA, viền #BFBFBF */
  return mstTable_((withPic ? ['PIC'] : []).concat(['Công việc', 'Key task', 'Phòng ban', 'Hạn', 'Trễ', 'Trạng thái']),
    rows.map(function(x){
      return (withPic ? ['<b>' + tkkH_(x.who) + '</b>'] : []).concat([
        '<b>' + tkkH_(x.n) + '</b>' + (x.key ? ' (Key task)' : ''), tkkH_(x.key ? '—' : x.k), tkkH_(TKK.LB[x.src] || x.src),
        tkkVn_(x.d), mstC_(tkkDays_(x.d, today) + ' ngày', 'bad'), tkkH_(x.st) + ' · ' + (x.pct || 0) + '%']);
    }), { w: withPic ? [70, 200, 150, 80, 60, 55, 85] : [230, 170, 90, 60, 60, 90], center: withPic ? [4, 5] : [3, 4] });
}
/* ① email quá hạn mỗi sáng */
function tkkDaily_(opt){
  opt = opt || {};
  var all = tkkLoad_(!opt.dry), out = { at:new Date().toISOString(), today:all.today, errs:all.errs, sent:[], skip:[] };
  var pics = {}; all.items.forEach(function(x){ if(tkkOpen_(x.st) && x.d && x.d <= all.today) pics[x.key ? x.kp : x.pic] = 1; });
  Object.keys(pics).sort().forEach(function(pic){
    if(opt.only && !tkkSame_(opt.only, pic)) return;
    var od = tkkOverdueOf_(all, pic), dt = tkkDueOf_(all, pic); if(!od.length && !dt.length) return;
    var em = tkkEmail_(all, pic); if(!em){ out.skip.push(pic + ' (chưa có email)'); return; }
    /* Giám đốc chỉ nhận email tổng hợp (tkkSummary_) */
    if(tkkIsDir_(all, pic)){ out.skip.push(pic + ' (Giám đốc — chỉ nhận email tổng hợp)'); return; }
    var lead = tkkLead_(all, pic), hod = tkkHod_(all, pic);
    /* CC = người quản lý trực tiếp: Team leader + HOD phòng ban của PIC (03/12/2026: bỏ Giám đốc + Kế toán) */
    var cc = od.length ? [lead, hod].filter(function(x){ return x && !tkkSame_(x, pic); }).map(function(x){ return tkkEmail_(all, x); }) : [];   /* chỉ đến hạn hôm nay ⇒ chỉ gửi PIC, không CC */
    var miss = all.miss[pic] || { fy:0 };
    var img = opt.dry ? false : tkkImg_();
    /* link mở thẳng bảng Việc quá hạn trên Report Hub, mỗi phòng ban 1 link */
    var both = od.concat(dt), bySrc = {}; both.forEach(function(x){ bySrc[x.src] = (bySrc[x.src] || 0) + 1; });
    var links = Object.keys(bySrc).map(function(src){ return mstA_('Mở danh sách ' + (od.length ? 'việc quá hạn' : 'công việc') + (Object.keys(bySrc).length > 1 ? ' · ' + (TKK.LB[src] || src) : ''), tkkAppOf_(src) + '#quahan=' + src) + ' (' + bySrc[src] + ' việc)'; });
    var hasCrm = both.some(function(x){ return tkkIsCrm_(x.src); }), hasRh = both.some(function(x){ return !tkkIsCrm_(x.src); });
    var nSec = 0, sec = function(t){ nSec++; return mstH_(nSec + '. ' + t); };
    var html = mstDoc_([
      mstP_('Dear ' + tkkH_(pic) + ','),
      mstP_('Hệ thống ' + (hasRh && !hasCrm ? 'MMH Report Hub' : !hasRh ? 'MMH CRM' : 'MMH Report Hub và MMH CRM') + ' thông báo bạn đang có '
        + [od.length ? mstC_(od.length + ' công việc quá hạn', 'bad') + ' chưa hoàn thành' : '', dt.length ? mstC_(dt.length + ' công việc đến hạn hôm nay', 'warn') : ''].filter(Boolean).join(' và ')
        + ', tính đến ngày ' + tkkVn_(all.today) + '/' + all.today.slice(0, 4) + '.' + (dt.length ? ' Việc đến hạn hôm nay cần hoàn thành và cập nhật trong ngày để không bị tính quá hạn.' : '')),
      od.length ? sec('CÔNG VIỆC QUÁ HẠN') : '',
      od.length ? tkkTable_(od, all.today) : '',
      dt.length ? sec('ĐẾN HẠN HÔM NAY (' + tkkVn_(all.today) + ')') : '',
      dt.length ? tkkTodayTable_(dt) : '',
      sec('CÁCH CẬP NHẬT NHANH'),
      mstUl_([
        { t:'Bấm link dưới đây: ' + (hasRh && !hasCrm ? 'Report Hub' : !hasRh ? 'CRM' : 'Report Hub / CRM') + ' mở ra và hiện ngay bảng <b>Việc quá hạn</b> của bạn.', sub:links },
        dt.length ? 'Việc đến hạn hôm nay: làm xong thì cập nhật <b>Completed</b> ngay trong ngày; chưa kịp thì ' + (hasRh ? 'gửi <b>Xin gia hạn</b> (Report Hub) / ' : '') + 'dời ngày (CRM) <b>trước hết hôm nay</b>.' : '',
        hasRh ? 'Hoặc trên Report Hub: bấm nút đỏ <b>Quá hạn</b> trên thanh trên cùng (điện thoại: thanh dưới ▸ <b>Cập nhật</b> ▸ tab <b>Quá hạn</b>).' : '',
        hasRh ? 'Trên từng dòng: <b>✓ Hoàn thành</b> (bấm 2 lần để xác nhận) · <b>📅 Gia hạn</b> (chọn hạn mới) · <b>✏️</b> để ghi kết quả chi tiết.' : '',
        hasCrm ? 'Việc trên CRM (lượt đi địa bàn, gọi điện, Công việc khác): mở MMH CRM ▸ nút đỏ <b>Chưa cập nhật</b> trên thanh trên cùng (điện thoại: <b>Thêm</b> ▸ <b>Việc chưa cập nhật</b>) ▸ <b>Cập nhật</b>: đã làm thì ghi kết quả và chuyển Completed, chưa làm thì đổi ngày, không làm nữa thì chọn Cancel / Stop kèm lý do.' : '',
        miss.fy ? 'Từ đầu năm tài chính đã có <b>' + miss.fy + '</b> deadline bị trễ.' : '',
        hasRh ? 'Từ ngày 04/12/2026: mỗi dòng việc trễ hạn trên Report Hub bị trừ <b>1 điểm Key Behaviour (KBI)</b> của tháng. Cần dời hạn thì gửi <b>Xin gia hạn</b> trước ngày hạn để Manager phụ trách duyệt (việc Giám đốc giao hoặc Manager xin gia hạn: Giám đốc duyệt).' : '',
        hasCrm ? 'Từ ngày ' + TKK.CRM_FROM + ': mỗi việc CRM quá ngày mà chưa cập nhật bị trừ <b>1 điểm Key Behaviour (KBI)</b> của tháng. Chưa làm kịp thì <b>dời ngày trước ngày hạn</b>.' : ''
      ]),
      img && hasRh ? '<tr><td style="padding:4px 0 8px 0;"><img src="cid:quahan" width="' + MST.W + '" alt="Bảng Việc quá hạn trên MMH Report Hub" style="display:block;width:' + MST.W + 'px;max-width:100%;height:auto;border:1px solid ' + MST.LINE + ';"></td></tr>' : '',
      mstP_('Email này được gửi lúc 7:00 mỗi sáng (thứ Hai đến thứ Bảy) khi bạn có việc quá hạn hoặc việc đến hạn trong ngày.'),
      mstSign_(hasRh ? undefined : 'Hệ thống MMH CRM')
    ]);
    var subj = '[' + (hasRh && !hasCrm ? 'MMH Report Hub' : !hasRh ? 'MMH CRM' : 'MMH') + '] ' + (od.length ? 'Cảnh báo: ' + od.length + ' công việc quá hạn' + (dt.length ? ' · ' + dt.length + ' đến hạn hôm nay' : '') : 'Nhắc việc: ' + dt.length + ' công việc đến hạn hôm nay') + ' — ' + pic + ' (' + tkkVn_(all.today) + ')';
    if(opt.dry){ out.sent.push({ pic:pic, n:od.length, today:dt.length, to:em, cc:cc, dry:true }); return; }
    try{ tkkSend_([em], cc, subj, html, opt.test ? tkkEmail_(all, opt.test) || opt.test : '', hasRh ? img : false); out.sent.push({ pic:pic, n:od.length, today:dt.length, crm:od.filter(function(x){ return tkkIsCrm_(x.src); }).length, img:!!(img && hasRh) }); }
    catch(e){ out.skip.push(pic + ': ' + String(e.message || e).slice(0, 120)); }
  });
  return out;
}
function tkkIsDir_(all, pic){ var u = all.people[pic]; return tkkSame_(pic, TKK.DIRECTOR) || !!(u && u.level === 'director'); }
/* ①b email TỔNG HỢP quá hạn toàn công ty mỗi sáng — To Giám đốc · CC Kế toán (03/12/2026) */
function tkkSummary_(opt){
  opt = opt || {};
  var all = tkkLoad_(false), t = all.today, out = { at:new Date().toISOString(), today:t, errs:all.errs };
  var pics = {}; all.items.forEach(function(x){ if(tkkOpen_(x.st) && x.d && x.d < t) pics[x.key ? x.kp : x.pic] = 1; });
  var rows = Object.keys(pics).map(function(pic){
    var od = tkkOverdueOf_(all, pic), u = all.people[pic] || {};
    var late = od.map(function(x){ return tkkDays_(x.d, t); });
    return { pic:pic, dept:u.dept || 'Khác', team:u.team || u.dept || 'Khác', od:od, n:od.length,
      max:late.length ? Math.max.apply(null, late) : 0, d30:late.filter(function(d){ return d > 30; }).length,
      d1:late.filter(function(d){ return d <= 1; }).length, missFy:(all.miss[pic] || {}).fy || 0 };
  }).filter(function(r){ return r.n; });
  var nAll = rows.reduce(function(a, r){ return a + r.n; }, 0);
  out.people = rows.length; out.items = nAll;
  if(!rows.length){ out.skip = 'Không có công việc quá hạn'; return out; }
  /* theo phòng ban → nhóm */
  var depts = {};
  rows.forEach(function(r){
    var d = depts[r.dept] || (depts[r.dept] = { dept:r.dept, n:0, ppl:0, max:0, d30:0, teams:{} });
    d.n += r.n; d.ppl++; d.max = Math.max(d.max, r.max); d.d30 += r.d30;
    var tm = d.teams[r.team] || (d.teams[r.team] = { team:r.team, n:0, ppl:0, max:0, d30:0 });
    tm.n += r.n; tm.ppl++; tm.max = Math.max(tm.max, r.max); tm.d30 += r.d30;
  });
  var dl = Object.keys(depts).map(function(k){ return depts[k]; }).sort(function(a, b){ return b.n - a.n; });
  /* 1. thống kê theo phòng ban (dòng in đậm) + từng nhóm trong phòng ban */
  var deptRows = [];
  dl.forEach(function(d){
    deptRows.push(['<b>' + tkkH_(d.dept) + '</b>', '<b>Cả phòng ban</b>', '<b>' + d.ppl + '</b>', mstC_(String(d.n), 'bad'), '<b>' + d.max + ' ngày</b>', '<b>' + (d.d30 || 0) + '</b>']);
    var tl = Object.keys(d.teams).map(function(k){ return d.teams[k]; }).sort(function(a, b){ return b.n - a.n; });
    if(tl.length > 1) tl.forEach(function(tm){ deptRows.push(['&nbsp;', tkkH_(tm.team), tm.ppl, tm.n, tm.max + ' ngày', tm.d30 || '0']); });
  });
  /* 2. PIC có nhiều việc quá hạn nhất (xếp giảm dần) */
  rows.sort(function(a, b){ return b.n - a.n || b.max - a.max || (a.pic < b.pic ? -1 : 1); });
  var memRows = rows.map(function(r, i){
    return [i + 1, '<b>' + tkkH_(r.pic) + '</b>', tkkH_(r.dept) + (r.team && r.team !== r.dept ? '<br><span style="color:#5B6B7C;">' + tkkH_(r.team) + '</span>' : ''),
      mstC_(String(r.n), 'bad'), r.d30 || '0', r.max + ' ngày', r.d1 || '0', r.missFy];
  });
  /* 3. danh sách tổng: theo phòng ban → PIC nhiều việc trước → hạn cũ trước */
  var rank = {}; rows.forEach(function(r, i){ rank[r.pic] = i; });
  var list = []; rows.slice().sort(function(a, b){ return a.dept < b.dept ? -1 : a.dept > b.dept ? 1 : rank[a.pic] - rank[b.pic]; })
    .forEach(function(r){ r.od.forEach(function(x){ var y = JSON.parse(JSON.stringify(x)); y.who = r.pic; list.push(y); }); });
  var cut = list.length > TKK.SUM_MAX ? list.length - TKK.SUM_MAX : 0; if(cut) list = list.slice(0, TKK.SUM_MAX);
  var dayTxt = tkkVn_(t) + '/' + t.slice(0, 4);
  var html = mstDoc_([
    mstP_('Dear ' + tkkH_(TKK.DIRECTOR_HONOR || TKK.DIRECTOR) + ','),
    mstP_('Hệ thống MMH Report Hub tổng hợp ' + mstC_(nAll + ' công việc quá hạn', 'bad') + ' của <b>' + rows.length + ' nhân sự</b> toàn công ty, tính đến ngày ' + dayTxt
      + '. Mỗi nhân sự đã nhận email cảnh báo riêng (CC Team leader và Trưởng phòng ban).'),
    mstH_('1. VIỆC QUÁ HẠN THEO PHÒNG BAN'),
    mstTable_(['Phòng ban', 'Nhóm', 'Nhân sự', 'Việc quá hạn', 'Trễ lâu nhất', 'Trễ > 30 ngày'], deptRows,
      { w:[190, 160, 70, 90, 95, 95], center:[2, 3, 4, 5] }),
    mstH_('2. PIC CÓ NHIỀU VIỆC QUÁ HẠN NHẤT'),
    mstTable_(['#', 'PIC', 'Phòng ban · Nhóm', 'Quá hạn', 'Trễ > 30 ngày', 'Trễ lâu nhất', 'Mới (≤ 1 ngày)', 'Miss từ đầu FY'], memRows,
      { w:[30, 95, 160, 65, 75, 80, 75, 75], center:[0, 3, 4, 5, 6, 7] }),
    mstH_('3. DANH SÁCH TỔNG'),
    tkkTable_(list, t, true),
    cut ? mstP_('Còn ' + cut + ' công việc quá hạn khác — xem đầy đủ trên ' + mstA_('MMH Report Hub', TKK.APP) + '.') : '',
    mstP_('Xem chi tiết: ' + mstA_('Mở MMH Report Hub', TKK.APP)),
    mstSign_('Hệ thống MMH Report Hub', 'Email tổng hợp gửi lúc 7:00 mỗi sáng (thứ Hai – thứ Bảy) khi có công việc quá hạn.')
  ]);
  var subj = '[MMH Report Hub] Tổng hợp công việc quá hạn toàn công ty: ' + nAll + ' việc · ' + rows.length + ' nhân sự (' + tkkVn_(t) + ')';
  var to = tkkEmail_(all, TKK.DIRECTOR), cc = tkkEmail_(all, TKK.ACCOUNTANT);
  if(opt.dry){ out.dry = true; out.to = to; out.cc = cc; out.depts = dl.map(function(d){ return d.dept + ': ' + d.n; }); if(opt.html) out.html = html; return out; }
  try{ out.sent = tkkSend_([to], [cc], subj, html, opt.test ? tkkEmail_(all, opt.test) || opt.test : ''); }
  catch(e){ out.err = String(e.message || e).slice(0, 160); }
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
    var nDone = rows.reduce(function(a, r){ return a + r.done; }, 0), nNext = rows.reduce(function(a, r){ return a + r.next; }, 0);
    var sec = 0, B = [
      mstP_('Dear ' + tkkH_(h.pic) + ','),
      mstP_('Hệ thống MMH Report Hub thông báo tình trạng công việc của phòng ban <b>' + tkkH_(h.dept) + '</b> tuần ' + tkkVn_(w0) + ' – ' + tkkVn_(w1) + '/' + w1.slice(0, 4) + '.'),
      mstH_((++sec) + '. TÓM TẮT TUẦN'),
      mstKv_([['Tuần', tkkVn_(w0) + ' – ' + tkkVn_(w1) + '/' + w1.slice(0, 4)], ['Hoàn thành trong tuần', nDone + ' việc'],
              ['Đang quá hạn', odAll.length ? mstC_(odAll.length + ' việc', 'bad') : '0 việc'], ['Tới hạn tuần sau', nNext + ' việc'], pend.length ? ['Chờ bạn duyệt gia hạn', pend.length + ' yêu cầu'] : null]),
      mstH_((++sec) + '. TÌNH TRẠNG THEO PIC'),
      rows.length ? mstTable_(['PIC', 'Đang mở', 'Xong trong tuần', 'Đang quá hạn', 'Deadline bị miss (FY)', 'Tới hạn tuần sau'],
        rows.map(function(r){ return ['<b>' + tkkH_(r.pic) + '</b>', r.open, r.done, r.od.length ? mstC_(String(r.od.length), 'bad') : '0', r.missFy, r.next]; }),
        { w:[160, 90, 110, 100, 130, 110], center:[1, 2, 3, 4, 5] }) : mstP_('Không có dữ liệu công việc trong tuần.'),
      mstH_((++sec) + '. CÔNG VIỆC ĐANG QUÁ HẠN'),
      odAll.length ? tkkTable_(odAll.map(function(o){ var x = JSON.parse(JSON.stringify(o.x)); x.who = o.pic; return x; }), t, true) : mstP_('Không có công việc quá hạn.')
    ];
    if(pend.length){
      B.push(mstH_((++sec) + '. YÊU CẦU GIA HẠN CHỜ DUYỆT'));
      B.push(mstTable_(['Người xin', 'Công việc', 'Hạn cũ', 'Hạn xin đổi', 'Lý do'],
        pend.map(function(p){ return ['<b>' + tkkH_(p.by) + '</b>', tkkH_(p.task), tkkVn_(p.oldDue), tkkVn_(p.newDue), tkkH_(p.reason)]; }),
        { w:[90, 220, 80, 90, 220], center:[2, 3] }));
    }
    B.push(mstP_('Xem chi tiết: ' + mstA_('Mở MMH Report Hub', TKK.APP)));
    B.push(mstSign_('Hệ thống MMH Report Hub', 'Email tự động gửi chiều thứ Sáu hằng tuần.'));
    var html = mstDoc_(B);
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
    try{ out.summary = tkkSummary_({}); }catch(e){ out.summary = { err:String(e.message || e).slice(0, 200) }; }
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
  if(op === 'dry') return { ok:true, daily:tkkDaily_({ dry:true, only:o.only }), summary:tkkSummary_({ dry:true, html:o.html }), week:String(p.week || '') === '1' ? tkkWeek_({ dry:true, only:o.only, html:o.html }) : 'thêm &week=1 để xem email tuần' };
  if(op === 'daily') return { ok:true, run:tkkDaily_(o) };
  if(op === 'week') return { ok:true, run:tkkWeek_(o) };
  if(op === 'summary') return { ok:true, run:tkkSummary_(o) };
  var P = PropertiesService.getScriptProperties(), last = null; try{ last = JSON.parse(P.getProperty('TKK_LAST') || 'null'); }catch(e){}
  return { ok:true, on:P.getProperty('TKK_ON') === '1', day:P.getProperty('TKK_DAY') || '', week:P.getProperty('TKK_WEEK') || '', last:last };
}
