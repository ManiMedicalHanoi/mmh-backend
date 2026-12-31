/* ═══════════════════════════════════════════════════════════════════════════
 * MMH_ReportFmt.gs — v1.0 (26/12/2026, người dùng duyệt mẫu)
 * GIỐNG HỆT NHAU ở marketing / backoffice / management / crm-dental / crm-surgical / crm-eyeless / crm-thai / crm-thai-dental
 * (sửa 1 nơi ⇒ chép sang nơi khác).
 *
 * 1 KIỂU TRÌNH BÀY cho email + PDF báo cáo tuần của mọi nhóm (theo email Back Office), chữ của mẫu bằng tiếng Anh,
 * nội dung nhân viên gõ giữ nguyên:
 *   · 7 cột cùng độ rộng: No. · Task · Start date · Deadline · Progress · Plan & result · Status, chữ thẳng hàng từ trên xuống.
 *   · Email: mỗi mục 1 bảng. PDF (A4 ngang): cả báo cáo 1 bảng liền ⇒ mỗi trang đúng 1 hàng tiêu đề ở đầu + họ tên + tuần + số trang.
 *   · Bộ chuyển PDF của Google (Chrome) in KHÔNG kèm nền ⇒ phải có print-color-adjust:exact, không thì tiêu đề chữ trắng bị mờ, mất thanh tiến độ.
 *   · Họ tên đầy đủ: cột FullName của RH_Users (Training Master), không có ⇒ tên PIC. KHÔNG ghi họ tên vào code (kho công khai).
 * Dùng: rfmtHub_(o, pdf) — Report Hub · rfmtCrm_(o, pdf) — CRM · rfmtName_(pic) · rfmtSubject_ / rfmtFile_.
 * ═══════════════════════════════════════════════════════════════════════ */
var RFMT = { MASTER:'1byCL6NjhqBuEcd-K5pxYRrQj2XXs6GMIvR79x45mHRQ', NAVY:'#08224A', LINE:'#E3E8F1', MUTE:'#566177', RED:'#C0392B',
             W:['5%', '21%', '7.5%', '7.5%', '7%', '43%', '9%'], LONG:16 };
var RFMT_NAMES = null;

/* ───────── họ tên ───────── */
function rfmtNames_(){
  if (RFMT_NAMES) return RFMT_NAMES;
  var c = null, m = {};
  try{ c = CacheService.getScriptCache(); var hit = c.get('rfmt_names'); if (hit) return (RFMT_NAMES = JSON.parse(hit)); }catch(e){}
  try{
    var sh = SpreadsheetApp.openById(RFMT.MASTER).getSheetByName('RH_Users'), V = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
    var h = V[0].map(function(x){ return String(x).trim(); }), p = h.indexOf('Pic'), f = h.indexOf('FullName');
    if (p >= 0 && f >= 0) V.slice(1).forEach(function(r){ var k = String(r[p] || '').trim().toLowerCase(), n = String(r[f] || '').trim(); if (k && n) m[k] = n; });
    if (c && Object.keys(m).length) c.put('rfmt_names', JSON.stringify(m), 1800);
  }catch(e){ try{ console.warn('[rfmtNames_] ' + e); }catch(_){} }
  return (RFMT_NAMES = m);
}
function rfmtName_(pic){ pic = String(pic || '').trim(); return rfmtNames_()[pic.toLowerCase()] || pic; }
/* ô PIC có thể nhiều người: "Mai, Hoa" */
function rfmtPics_(s){ return String(s || '').split(/\s*[,;]\s*/).filter(String).map(rfmtName_).join(', '); }
function rfmtSubject_(dept, pic, from, to, test){ return 'RE: Weekly Report (' + dept + ') ' + rfmtName_(pic) + ' — Week ' + rfmtD_(from) + '–' + rfmtD_(to) + (test ? ' (test)' : ''); }
function rfmtFile_(tag, pic, from){
  var n = rfmtName_(pic).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9]+/g, '');
  return 'MMH_' + tag + '_Weekly_' + n + '_' + String(from).slice(0, 10) + '.pdf';
}

/* ───────── chữ + màu ───────── */
function rfmtE_(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function rfmtD_(d){
  if (d && d.getTime) d = Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(d || '');
}
function rfmtCol_(p){ return p >= 100 ? '#1E7B34' : p >= 50 ? '#1F3F8A' : p > 0 ? '#B86E00' : '#8A97B5'; }
function rfmtStCol_(s){ s = String(s || ''); return /complet/i.test(s) ? '#1E6B3A' : /progress/i.test(s) ? '#1F3F8A' : /cancel/i.test(s) ? '#8A1C1C' : RFMT.MUTE; }
function rfmtPct_(p){ return Math.max(0, Math.min(100, Math.round(Number(p) || 0))); }
/* nội dung người dùng gõ: giữ nguyên chữ + xuống dòng; **đậm**, "Nhãn:" đầu dòng in đậm, link bấm được */
function rfmtRich_(t){
  t = (typeof rrHint_ === 'function' ? rrHint_(t) : String(t == null ? '' : t)).trim();
  if (!t) return '<span style="color:#B0B8C8">–</span>';
  var L = [];
  t = t.replace(/https?:\/\/[^\s<>"]+/g, function(u){ L.push(u); return '\u0001' + (L.length - 1) + '\u0002'; });
  t = rfmtE_(t).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/^([^\n:<\u0001]{1,38}:)(?=\s|$)/gm, '<b>$1</b>').replace(/\r?\n/g, '<br>');
  return t.replace(/\u0001(\d+)\u0002/g, function(_, i){ var u = L[+i]; return '<a href="' + rfmtE_(u) + '" style="color:#1F3F8A">' + rfmtE_(u.length > 60 ? u.slice(0, 57) + '…' : u) + '</a>'; });
}
function rfmtPhoto_(url){
  var a = String(url || '').split(/\s+/).filter(function(x){ return /^https?:/.test(x); });
  return a.map(function(u, i){ return ' &nbsp;<a href="' + rfmtE_(u) + '" style="color:#1F3F8A">' + (a.length > 1 ? 'Photo ' + (i + 1) : '1 photo') + '</a>'; }).join('');
}

/* ───────── khung chung ─────────
 * R = { name, title, dept, from, to, taskHead, warn (HTML cảnh báo, tuỳ chọn), sections:[
 *       { title, red, empty, keys:[{ no, name, pct (null = ẩn), noteHtml, st, subs:[{ no, name, meta, a, b, p, r, photo, st, od, sum, bold }] }] }
 *       { title, leave:[{ days, n, note }] } ] } */
function rfmtBuild_(R, pdf){
  var N = RFMT.NAVY, LN = RFMT.LINE, MU = RFMT.MUTE, pad = pdf ? '3px 7px' : '7px 9px', E = rfmtE_;
  var td = function(h, x, c){ return '<td ' + (c || '') + ' style="padding:' + pad + ';border-bottom:1px solid ' + LN + ';vertical-align:top;' + (x || '') + '">' + h + '</td>'; };
  var cell = function(w, bg){ return w > 0 ? '<td width="' + w + '%" style="background:' + bg + ';height:4px;line-height:4px;mso-line-height-rule:exactly;font-size:0">&nbsp;</td>' : ''; };
  var bar = function(p){
    var w = pdf ? 52 : 64, c = rfmtCol_(p);
    return '<div style="font-weight:700;color:' + c + '">' + p + '%</div><table role="presentation" align="center" cellpadding="0" cellspacing="0" width="' + w + '" style="width:' + w + 'px;border-collapse:collapse;margin:2px auto 0"><tr>' + cell(p, c) + cell(100 - p, '#DCE3EF') + '</tr></table>';
  };
  var head = '<tr>' + ['No.', R.taskHead || 'Task', 'Start date', 'Deadline', 'Progress', 'Plan &amp; result', 'Status'].map(function(h, i){
    return '<th width="' + RFMT.W[i] + '" style="width:' + RFMT.W[i] + ';padding:' + (pdf ? '5px 7px' : '8px 9px') + ';background:' + N + ';color:#fff;font-weight:700;white-space:nowrap;text-align:' + (i === 1 || i === 5 ? 'left' : 'center') + '">' + h + '</th>'; }).join('') + '</tr>';
  var kd = function(h, x, c){ return '<td ' + (c || '') + ' style="padding:' + pad + ';background:#EEF3FB;vertical-align:top;border-bottom:1px solid ' + LN + ';' + x + '">' + h + '</td>'; };
  var keyRow = function(k){
    var p = k.pct == null ? null : rfmtPct_(k.pct);
    return '<tr>' + kd(E(k.no), 'color:' + N + ';font-weight:700;text-align:center;white-space:nowrap') + kd(E(k.name), 'color:' + N + ';font-weight:700', 'colspan="3"') +
      kd(p == null ? '' : p + '%', 'color:' + rfmtCol_(p || 0) + ';font-weight:700;text-align:center') + kd(k.noteHtml || '', 'color:' + MU + ';word-break:break-word') +
      kd(E(k.st || ''), 'color:' + rfmtStCol_(k.st) + ';font-weight:700;text-align:center;white-space:nowrap') + '</tr>';
  };
  var subRow = function(s){
    var bg = s.od ? 'background:#FDEEEE;' : s.sum ? 'background:#F1F8F3;' : '';
    return '<tr>' + td(E(s.no), bg + 'text-align:center;white-space:nowrap;color:' + (s.sum ? '#1E7B34;font-weight:700' : MU)) +
      td((s.bold ? '<b>' + E(s.name || '—') + '</b>' : E(s.name || '—')) + (s.meta ? '<div style="font-size:' + (pdf ? '7.5pt' : '9pt') + ';color:' + MU + '">' + E(s.meta) + '</div>' : ''), bg + 'word-break:break-word') +
      td(E(rfmtD_(s.a)) || '–', bg + 'text-align:center;white-space:nowrap') +
      td((E(rfmtD_(s.b)) || '–') + (s.od ? '<div style="font-size:' + (pdf ? '7pt' : '8.5pt') + '">OVERDUE</div>' : ''), bg + 'text-align:center;white-space:nowrap' + (s.od ? ';color:' + RFMT.RED + ';font-weight:700' : '')) +
      td(bar(rfmtPct_(s.p)), bg + 'text-align:center') + td(rfmtRich_(s.r) + rfmtPhoto_(s.photo), bg + 'word-break:break-word') +
      td(E(s.st || '—'), bg + 'text-align:center;white-space:nowrap;font-weight:700;color:' + rfmtStCol_(s.st)) + '</tr>';
  };
  /* ô dài hơn RFMT.LONG dòng được phép ngắt sang trang sau (hàng tiêu đề tự lặp lại), ô ngắn giữ nguyên 1 khối */
  var grp = function(h, s){
    var n = s ? String(s.r || '').split('\n').reduce(function(x, l){ return x + Math.max(1, Math.ceil(l.length / 90)); }, 0) : 0;
    return '<tbody' + (pdf && n <= RFMT.LONG ? ' style="break-inside:avoid"' : '') + '>' + h + '</tbody>';
  };
  var secH = function(s, i){ var c = s.red ? RFMT.RED : N; return '<tr><td colspan="7" style="padding:' + (i ? 13 : 7) + 'px 7px 5px;font-size:10pt;font-weight:700;color:' + c + ';border-bottom:1.5px solid ' + c + '">' + s.title + '</td></tr>'; };
  var leaveRows = function(s){ return s.leave.map(function(x){ return '<tr>' + td('<b>' + E(x.days) + '</b>', '', 'colspan="2"') + td('Working days: <b>' + E(x.n) + '</b>', '', 'colspan="3"') + td('Note: ' + (E(x.note) || '—'), '', 'colspan="2"') + '</tr>'; }).join(''); };
  var body = function(s, i){
    if (s.leave) return grp((pdf ? secH(s, i) : '') + leaveRows(s));
    if (!s.keys || !s.keys.length) return grp(secH(s, i) + '<tr>' + td('<span style="color:' + MU + '">' + E(s.empty) + '</span>', '', 'colspan="7"') + '</tr>');
    return s.keys.map(function(k, ki){
      var first = (pdf && !ki ? secH(s, i) : '') + keyRow(k), subs = k.subs || [];
      return grp(first + (subs[0] ? subRow(subs[0]) : ''), subs[0]) + subs.slice(1).map(function(x){ return grp(subRow(x), x); }).join('');
    }).join('');
  };
  var table = function(h, b){
    return '<table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;width:100%;table-layout:fixed;font-size:' + (pdf ? '8.5pt;line-height:1.34' : '10.5pt;line-height:1.4') + ';color:#0B1426"><colgroup>' +
      RFMT.W.map(function(w){ return '<col style="width:' + w + '">'; }).join('') + '</colgroup>' + (h ? '<thead>' + h + '</thead>' : '') + b + '</table>';
  };
  if (pdf){
    var run = '<tr><td colspan="7" style="padding:0 0 6px"><table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td style="font-size:12pt;font-weight:700;color:' + N + '">Weekly Report &amp; Next-Week Plan – ' + E(R.name) +
      '<span style="font-size:9pt;font-weight:400;color:' + MU + '"> &nbsp; ' + E([R.title, R.dept].filter(String).join(' · ')) + '</span></td><td style="text-align:right;font-size:10pt;font-weight:700;color:' + N + ';white-space:nowrap">' + rfmtD_(R.from) + ' – ' + rfmtD_(R.to) + '</td></tr></table></td></tr>';
    return '<html><head><meta charset="utf-8"><style>@page{size:A4 landscape;margin:10mm 11mm 12mm;@bottom-left{content:"MANI Medical Hanoi";font:7.5pt Aptos,Arial;color:#6B778C}@bottom-right{content:"Page " counter(page) " / " counter(pages);font:7.5pt Aptos,Arial;color:#6B778C}}' +
      '*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;font-family:Aptos,Arial,sans-serif}a{text-decoration:none}</style></head><body>' + (R.warn || '') + table(run + head, R.sections.map(body).join('')) + '</body></html>';
  }
  var h3 = function(s){ return '<h3 style="margin:20px 0 7px;font-size:12.5pt;font-weight:700;color:' + (s.red ? RFMT.RED : N) + '">' + s.title + '</h3>'; };
  return (R.warn || '') + '<div style="font-family:Aptos,Calibri,\'Segoe UI\',Arial,sans-serif;font-size:11pt;color:#0B1426;line-height:1.45">' +
    '<p style="margin:0 0 10px">Dear All,</p><p style="margin:0 0 10px">Please find below my weekly report and the plan for next week.</p>' +
    '<p style="margin:0 0 10px"><b>Report by:</b> ' + E(R.name) + (R.title ? ' (' + E(R.title) + ')' : '') + '</p>' +
    R.sections.map(function(s, i){ return h3(s) + (s.leave ? table('', body(s, i)) : s.keys && s.keys.length ? table(head, body(s, i)) : '<p style="margin:0;color:' + MU + '">' + E(s.empty) + '</p>'); }).join('') +
    '<p style="margin:20px 0 2px">Best regards,</p><p style="margin:0"><b>' + E(R.name) + '</b>' + (R.title ? ' — ' + E(R.title) : '') + '</p>' +
    '<p style="margin:0;color:' + MU + ';font-size:10pt">MANI Medical Hanoi · ' + E(R.dept) + '</p></div>';
}
function rfmtN_(n, one, many){ return n + ' ' + (n === 1 ? one : many); }
function rfmtNo_(secs){ secs.forEach(function(s, i){ s.title = String.fromCharCode(0x2460 + i) + ' ' + s.title; }); return secs; }

/* ───────── Report Hub (Marketing · Back Office · Management) ─────────
 * o = { pic, title, dept, from, to, nf, nt, cur, next, od } — cur / next / od = danh sách key task đã lọc (sub trong k.subs) */
function rfmtHub_(o, pdf){
  var me = String(o.pic || '').trim().toLowerCase();
  var keys = function(list, isNext){ return (list || []).map(function(k){
    var kp = String(k.pic || '').trim();
    return { no:k.no, name:k.keyTask, pct:ktPctShown(k), noteHtml:rfmtE_([k.__src, k.type, kp && kp.toLowerCase() !== me ? 'PIC: ' + rfmtPics_(kp) : ''].filter(String).filter(Boolean).join(' · ')),
      subs:(k.subs || []).map(function(s){ var due = s.revised || s.planned; return { no:s.no, name:s.name || s.subTask, a:isNext ? (s.start || due) : s.start, b:due, p:subPctGS(s), r:s.result, st:s.status, od:isOverdueGS(s) }; }) }; }); };
  var n = function(list){ return (list || []).reduce(function(x, k){ return x + (k.subs || []).length; }, 0); };
  var cnt = function(list){ return list && list.length ? ' &nbsp;·&nbsp; ' + rfmtN_(list.length, 'key task', 'key tasks') + ', ' + rfmtN_(n(list), 'sub-task', 'sub-tasks') : ''; };
  var S = [{ title:'This week (' + rfmtD_(o.from) + ' – ' + rfmtD_(o.to) + ')' + cnt(o.cur), empty:'No task recorded for this week.', keys:keys(o.cur, false) }];
  if (o.od) S.push({ title:'Overdue tasks — past deadline, not completed (' + n(o.od) + ')', red:true, empty:'No overdue task.', keys:n(o.od) ? keys(o.od, false) : [] });
  S.push({ title:'Plan for next week (' + rfmtD_(o.nf) + ' – ' + rfmtD_(o.nt) + ')' + cnt(o.next), empty:'No planned task for next week.', keys:keys(o.next, true) });
  return rfmtBuild_({ name:rfmtName_(o.pic), title:o.title, dept:o.dept, from:o.from, to:o.to, taskHead:'Sub Task', sections:rfmtNo_(S) }, pdf);
}

/* ───────── CRM (Dental · Surgical · Eyeless · Thailand) — dữ liệu như wrBody_ ─────────
 * o = { pic, title, team, from, to, nf, nt, cur, next, otherCur, otherNext, leaveCur, leaveNext, warn } */
function rfmtCrm_(o, pdf){
  var today = wkToday_();
  var done = function(r){ return !wrFuture_(r, today) && /complet/i.test(String(r.status || '')); };
  var live = function(a){ return a.filter(function(r){ return !/cancel/i.test(String(r.status || '')); }); };
  var avg = function(a){ a = live(a); return a.length ? a.reduce(function(s, r){ return s + wrPct_(r, today); }, 0) / a.length : 0; };
  var row = function(r, i, isNext){ return { no:r.no || (i + 1), name:r.accName, bold:1, meta:[r.accType, r.accProv, r.typeAction].filter(Boolean).join(' · '), a:r.start, b:r.finish || r.start, p:wrPct_(r, today),
    r:isNext ? (r.plan || r.nextAction) : (r.result || r.plan), photo:r.photo, st:wrStatus_(r, today, 'en'), od:!isNext && wrOverdue_(r, today) }; };
  var visits = function(rows, isNext, a, b){
    rows = (rows || []).slice().sort(function(x, y){ return String(wkIso_(x.start)).localeCompare(String(wkIso_(y.start))); });
    var tbd = rows.filter(wrIsTbd_), office = rows.filter(function(r){ return !wrIsTbd_(r) && wrIsOffice_(r); }), field = rows.filter(function(r){ return !wrIsTbd_(r) && !wrIsOffice_(r); });
    var act = live(field), ok = act.filter(done), out = [];
    if (act.length || tbd.length){                                              /* ① dòng tổng hợp tuần */
      var t = tbd[0] || {}, pct = 0, txt, st;
      if (isNext){ txt = String(t.plan || '').trim() || rfmtN_(act.length, 'field appointment', 'field appointments') + ' planned for the week'; st = 'Planned'; }
      else {
        pct = act.length ? ok.length / act.length * 100 : (/complet/i.test(String(t.status || '')) ? 100 : 0);
        var acc = {}; ok.forEach(function(r){ acc[wrN_(r.accName)] = 1; });
        var miss = act.length - ok.length;
        txt = (String(t.result || '').trim() || 'Visited ' + rfmtN_(Object.keys(acc).length, 'account', 'accounts')) + '\n' + (!act.length ? 'No specific field appointment this week.' :
          (miss > 0 ? miss + ' of ' + rfmtN_(act.length, 'appointment', 'appointments') + ' not carried out as planned, details' : act.length === 1 ? 'The appointment was carried out as planned' : 'All ' + act.length + ' appointments carried out as planned') + ':\n' +
          act.map(function(r){ return (done(r) ? '✓ ' : '✗ ') + wrDm_(r.start) + ' · ' + (r.accName || '—') + ' — ' + (done(r) ? 'Completed' : wrStatus_(r, today, 'en') + (wrOverdue_(r, today) ? ' (overdue)' : '')); }).join('\n'));
        st = act.length && ok.length === act.length ? 'Completed' : ok.length + '/' + act.length;
      }
      out.push({ no:act.length, name:'Field visits · weekly summary', pct:isNext ? null : pct, subs:[{ no:'Σ', sum:1, bold:1, name:'Field visits', meta:(tbd.length ? 'Weekly plan · ' : '') + rfmtN_(act.length, 'planned appointment', 'planned appointments'), a:a, b:b, p:pct, r:txt, st:st }] });
    }
    var g = {}, ord = [];                                                       /* ② theo Type task */
    field.forEach(function(r){ var k = String(r.typeTask || '').trim() || '— No type —'; if (!g[k]){ g[k] = []; ord.push(k); } g[k].push(r); });
    ord.sort(function(x, y){ return x.localeCompare(y); }).forEach(function(k){ out.push({ no:g[k].length, name:k, pct:avg(g[k]), subs:g[k].map(function(r, i){ return row(r, i, isNext); }) }); });
    if (office.length) out.push({ no:office.length, name:'Office work / team meeting', pct:avg(office), subs:office.map(function(r, i){ return row(r, i, isNext); }) });   /* ③ */
    return out;
  };
  var other = function(list, isNext){ return (list || []).map(function(g){
    var fut = function(x){ var s = wkIso_(x.start || x.planned); return isNext && !!s && s > today; };
    var st = function(x){ return fut(x) && /complet/i.test(String(x.status || '')) ? 'Planned' : (x.status || 'To Do'); }, p = function(x){ return fut(x) ? 0 : wrOtherPct_(x); };
    return { no:'', name:g.keyTask || '—', pct:p(g), st:st(g), noteHtml:rfmtE_(g.type || 'Other') + (!isNext && String(g.result || '').trim() ? '<div style="color:#0B1426">' + rfmtRich_(g.result) + '</div>' : ''),
      subs:(g.subs || []).map(function(x){ return { no:x.no || '', name:x.subTask, meta:x.pic ? 'PIC: ' + rfmtPics_(x.pic) : '', a:wkIso_(x.start), b:wkIso_(x.planned), p:p(x), r:isNext ? '' : x.result, st:st(x) }; }) }; }); };
  var lv = function(list){ return list.map(function(x){ return { days:x.from === x.to ? lvLab_(x.from, true) : lvLab_(x.from, true) + ' – ' + lvLab_(x.to, true), n:x.days, note:x.note }; }); };
  var wk = ' (' + rfmtD_(o.from) + ' – ' + rfmtD_(o.to) + ')', nw = ' (' + rfmtD_(o.nf) + ' – ' + rfmtD_(o.nt) + ')';
  var S = [{ title:'This week — Field visits' + wk, empty:'No activity recorded for this week.', keys:visits(o.cur, false, o.from, o.to) },
           { title:'This week — Other tasks', empty:'No other task recorded for this week.', keys:other(o.otherCur, false) }];
  if (o.leaveCur && o.leaveCur.length) S.push({ title:'This week — Leave', leave:lv(o.leaveCur) });
  S.push({ title:'Next week — Field visits' + nw, empty:'No planned activity for next week.', keys:visits(o.next, true, o.nf, o.nt) }, { title:'Next week — Other tasks', empty:'No other task planned for next week.', keys:other(o.otherNext, true) });
  if (o.leaveNext && o.leaveNext.length) S.push({ title:'Next week — Leave', leave:lv(o.leaveNext) });
  return rfmtBuild_({ name:rfmtName_(o.pic), title:o.title, dept:o.team, from:o.from, to:o.to, taskHead:'Account / Task', warn:o.warn, sections:rfmtNo_(S) }, pdf);
}
