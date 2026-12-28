/*************************************************************************************************
 * MMH — MKT_EventHubFormV3.gs   (Event Hub v2.5 · 24/12/2026) — mẫu việc theo SOP sự kiện bản "Master v3" (nhóm Marketing)
 * ─────────────────────────────────────────────────────────────────────────────────────────────
 * Nguồn = 1 Google Sheet có 3 tab "Master v<n> - Exhibition | Seminar | Workshop", mỗi dòng 1 việc:
 *   # · Task type · Task · PIC · Start · End · Duration · Phase · Tần suất · Result (đầu mục chính cần nộp) · Form / mẫu · Note
 * Link nguồn KHÔNG ghi trong kho mã (kho công khai): quản lý dán trong app ▸ Chọn việc theo mẫu ▸ Nguồn mẫu ⇒ Script Property EH_FORM_SRC
 *   { id, v } — ghim đúng phiên bản v đã chọn; có bản mới hơn đủ 3 tab thì app hiện nút dùng bản mới, KHÔNG tự đổi khi nhóm đang soạn.
 *   Chưa đặt nguồn ⇒ dùng sheet "Event form_Task" như cũ (ehFormTplOld_).
 * 4 giai đoạn (EH_V3.PHASES) · 7 loại việc (EH_V3.TYPES ⇒ vai trò, dùng cho cổng kiểm soát G2 + đổi đội).
 * Mốc ngày: D- tính từ ngày khai mạc, D+ từ ngày bế mạc; "D" ở cột End của việc Trong / Sau sự kiện và ở cột Start của việc Sau sự kiện = ngày bế mạc;
 *   "Trong tháng" = ngày cuối tháng diễn ra; chữ khác ("Đầu quý", "Theo lịch", "Theo hạn ban tổ chức…") ⇒ để trống hạn, chữ vào gợi ý, Owner đặt ngày.
 * "(Nếu …)" đầu tên việc ⇒ trường cond (app hỏi sự kiện có điều kiện đó không), tên việc bỏ phần trong ngoặc.
 * Dữ liệu mẫu chỉ trả cho người đã đăng nhập; gọi bằng khoá (workflow Kiểm tra, nhật ký công khai) ⇒ chỉ số đếm.
 *************************************************************************************************/
var EH_V3 = {
  PROP: 'EH_FORM_SRC', TTL: 600,
  PHASES: [
    { no: '1', name: 'Trước sự kiện – Kế hoạch',   re: /before.*plan|truoc.*ke hoach/ },
    { no: '2', name: 'Trước sự kiện – Triển khai', re: /before|truoc/ },
    { no: '3', name: 'Trong sự kiện',              re: /during|trong/ },
    { no: '4', name: 'Sau sự kiện',                re: /after|sau/ }
  ],
  /* mã · chữ trong sheet (chuẩn hoá) · vai trò */
  TYPES: [['plan', /overall planning|ke hoach/, 'Owner'], ['kol', /kol/, 'Owner'], ['comm', /communication|digital|truyen thong/, 'Digital'], ['design', /design|thiet ke/, 'Design'],
          ['print', /printing|display|in an/, 'Design'], ['logi', /logistic|venue|hau can/, 'Trade'], ['data', /database|report|du lieu/, 'Owner']]
};
function ehV3Src_(){ try { var o = JSON.parse(PropertiesService.getScriptProperties().getProperty(EH_V3.PROP) || 'null'); return o && o.id ? o : null; } catch(e){ return null; } }
function ehV3Fk_(name){ var n = ehNorm_(name); return /exhib|trien lam/.test(n) ? 'EXHIBITION' : /work/.test(n) ? 'WORKSHOP' : /semi|hoi thao/.test(n) ? 'SEMINAR' : ''; }
/* { 3: { EXHIBITION: sheet, … } } — chỉ tab đang hiện */
function ehV3Tabs_(book){
  var M = {};
  book.getSheets().forEach(function(sh){
    if (sh.isSheetHidden()) return;
    var m = /master\s*v\s*(\d+)/i.exec(sh.getName()), k = m ? ehV3Fk_(sh.getName()) : ''; if (!k) return;
    (M[+m[1]] = M[+m[1]] || {})[k] = sh;
  });
  return M;
}
function ehV3Vers_(M){ return Object.keys(M).map(Number).filter(function(v){ return M[v].EXHIBITION && M[v].SEMINAR && M[v].WORKSHOP; }).sort(function(a, b){ return b - a; }); }

/* ── đọc ── */
function ehV3Tpl_(src, force){
  var ck = 'eh_v3_' + src.v + '_' + src.id.slice(-6), hit = !force && (ehBigGet_(ck) || ehBigGet_(ck + '_ok')); if (hit) return hit;   /* v3.0: bản đã đọc trong 6 giờ dùng ngay, ehMauTick_ đọc lại 30 phút / lần */
  try {
    var book = SpreadsheetApp.openById(src.id), M = ehV3Tabs_(book), T = M[src.v];
    if (!T) return { ok:false, error:'File mẫu việc không còn 3 tab "Master v' + src.v + '" — mở Nguồn mẫu để chọn lại.' };
    var forms = {}, names = [];
    ['EXHIBITION', 'SEMINAR', 'WORKSHOP'].forEach(function(k){
      if (!T[k]) throw new Error('Thiếu tab Master v' + src.v + ' cho ' + EH_FORM_KEYS[k] + '.');
      forms[k] = { label: T[k].getName(), type: EH_FORM_KEYS[k], phases: ehV3Read_(T[k], k) }; names.push(T[k].getName());
    });
    var newer = ehV3Vers_(M).filter(function(v){ return v > src.v; })[0] || 0;
    var out = { ok:true, v3: src.v, sheet: 'Master v' + src.v, tabs: names, book: book.getName(), at: ehNow_(), newer: newer, forms: forms };
    ehBigPut_(ck, out, EH_V3.TTL); ehBigPut_(ck + '_ok', out, 21600);
    return out;
  } catch(e){
    var last = ehBigGet_(ck + '_ok'); if (last){ last.stale = 'Chưa đọc lại được file mẫu (' + String(e && e.message || e).slice(0, 120) + ') — đang dùng bản đọc lúc ' + String(last.at).slice(0, 16).replace('T', ' ') + '.'; return last; }
    return { ok:false, error:'Chưa đọc được file mẫu việc: ' + String(e && e.message || e).slice(0, 200) };
  }
}
function ehV3Read_(sh, fk){
  var lr = Math.min(sh.getLastRow(), 400), lc = Math.min(sh.getLastColumn(), 26), V = sh.getRange(1, 1, lr, lc).getDisplayValues(), hr = -1, C = {};
  for (var i = 0; i < Math.min(V.length, 12) && hr < 0; i++){ var N = V[i].map(ehNorm_); if (N.indexOf('task') >= 0 && N.indexOf('phase') >= 0) hr = i; }
  if (hr < 0) throw new Error('Tab "' + sh.getName() + '": không thấy dòng tiêu đề có cột Task và Phase.');
  V[hr].forEach(function(h, j){
    var n = ehNorm_(h), k = String(h).trim() === '#' ? 'no' : n === 'task type' ? 'type' : n === 'task' ? 'title' : n === 'pic' ? 'pic' : /^(start|ngay bat dau)/.test(n) ? 's' : /^(end|ngay ket thuc)/.test(n) ? 'e' :
            n === 'phase' ? 'phase' : /^(tan suat|frequency)/.test(n) ? 'freq' : /^(result|ket qua)/.test(n) ? 'res' : /^form/.test(n) ? 'form' : /^(note|ghi chu)/.test(n) ? 'note' : '';
    if (k && C[k] == null) C[k] = j;
  });
  var need = { type: 'Task type', pic: 'PIC', s: 'Start', e: 'End' }, miss = Object.keys(need).filter(function(k){ return C[k] == null; }).map(function(k){ return need[k]; });
  if (miss.length) throw new Error('Tab "' + sh.getName() + '" thiếu cột ' + miss.join(', ') + '.');
  var RT = null; if (C.form != null && lr > hr + 1){ try { RT = sh.getRange(hr + 2, C.form + 1, lr - hr - 1, 1).getRichTextValues(); } catch(e){} }
  var phases = EH_V3.PHASES.map(function(p){ return { no: p.no, name: p.name, tasks: [] }; }), cur = phases[0], seen = {};
  for (var r = hr + 1; r < V.length; r++){
    var g = function(k){ return C[k] == null ? '' : String(V[r][C[k]] || '').normalize('NFC').trim(); }, raw = g('title'); if (!raw) continue;
    var pn = ehNorm_(g('phase')), pi = -1; if (pn) EH_V3.PHASES.forEach(function(p, q){ if (pi < 0 && p.re.test(pn)) pi = q; }); if (pi >= 0) cur = phases[pi];
    var m = /^\(\s*nếu\s+([^)]*)\)\s*/i.exec(raw), title = m ? raw.slice(m[0].length) : raw, sT = g('s'), eT = g('e'), so = ehFormOff_(sT), eo = ehFormOff_(eT);
    var key = fk + '|' + cur.no + '|' + ehNorm_(title).slice(0, 60); if (seen[key]) key += '|' + (g('no') || r); seen[key] = 1;
    var t = { no: g('no'), title: title, pic: g('pic'), s: so, e: eo, sText: sT, eText: eT, key: key, type: ehV3Type_(g('type')) };
    if (m) t.cond = m[1].trim();
    if (so === 0 && cur.no === '4') t.sC = 1;                                   /* C = tính từ ngày bế mạc */
    if (eo === 0 && (cur.no === '3' || cur.no === '4')) t.eC = 1;
    if (eo == null && ehNorm_(eT) === 'trong thang') t.eM = 1;                  /* cuối tháng diễn ra */
    var f = g('freq'); if (f && !/^1\s*lần$/i.test(f)) t.freq = f;
    var rs = g('res').split(/[;\n]/).map(function(x){ return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean); if (rs.length) t.res = rs;
    var fm = ehV3Form_(g('form'), RT && RT[r - hr - 1] && RT[r - hr - 1][0]); if (fm) t.form = fm;
    if (g('note')) t.note = g('note').slice(0, 600);
    cur.tasks.push(t);
  }
  return phases.filter(function(p){ return p.tasks.length; });
}
function ehV3Type_(s){ var n = ehNorm_(s), k = ''; EH_V3.TYPES.forEach(function(t){ if (!k && t[1].test(n)) k = t[0]; }); return k || String(s || '').trim(); }
function ehV3Role_(type){ var r = ''; EH_V3.TYPES.forEach(function(t){ if (t[0] === type) r = t[2]; }); return r; }
/* "Form https://…" hoặc chữ gắn link ⇒ "Tên mẫu | link" (1 chuỗi, lưu ở cột form của TASKS) */
function ehV3Form_(text, rich){
  var m = /https?:\/\/[^\s|]+/.exec(text), url = m ? m[0] : '', name = text.replace(/https?:\/\/[^\s|]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!url && rich){ try { url = rich.getLinkUrl() || ''; if (!url) rich.getRuns().forEach(function(x){ if (!url) url = x.getLinkUrl() || ''; }); } catch(e){} }
  if (!/^https?:\/\//.test(url)) url = '';
  return name || url ? (name || 'Form') + (url ? ' | ' + url : '') : '';
}

/* ── người phụ trách: "Thuong / Minh Trang" ⇒ Thuong + cùng làm Minh Trang · "Sales team" ⇒ Sales của sự kiện · "MMH Team" ⇒ chưa giao ── */
function ehV3Pic_(raw, e){
  var names = Object.keys(ehUsers_()), all = String(raw || '').split('/').map(function(x){ return x.trim(); }).filter(Boolean).map(function(x){
    var n = ehNorm_(x), grp = /^sales/.test(n);
    return { label: x, grp: grp, who: names.filter(function(k){ return ehNorm_(k) === n; })[0] || (grp ? ehS_(e && e.Sales) : '') };
  });
  return { pic: (all.filter(function(x){ return x.who; })[0] || {}).who || '', all: all };
}
/* những người / nhóm cùng làm, ngoài người đã chọn (chọn người khác hẳn mẫu ⇒ không ghi) */
function ehV3Co_(w, pic){
  if (w.pic && !w.all.some(function(x){ return x.who === pic; })) return '';
  return w.all.filter(function(x){ return x.grp || !x.who || x.who !== pic; }).map(function(x){ return x.grp || !x.who ? x.label : x.who; }).join(' / ');
}
/* người phụ trách hoặc người cùng làm (cột pic2) ⇒ được cập nhật việc */
function ehMine_(t, pic){ return !!t && !!pic && (ehS_(t.pic) === pic || ehS_(t.pic2).split(' / ').indexOf(pic) >= 0); }
/* ── ngày: sOffset = "S-60" (từ khai mạc) | "C+1" (từ bế mạc) ── */
function ehStartAt_(e, so){
  var m = /^([SC])([+-]?\d+)$/.exec(ehS_(so)); if (!m) return '';
  var d = ehDate_(ehS_(m[1] === 'C' ? (e.end || e.start) : e.start)); if (!(d instanceof Date)) return '';
  d.setDate(d.getDate() + (+m[2])); return ehIso_(d);
}
/* đổi ngày sự kiện ⇒ hạn + ngày bắt đầu của việc chưa đổi hạn tay dời theo; true = có đổi */
function ehRedate_(e, t){
  if (ehS_(t.dueManual)) return false;
  var ch = false, so = ehS_(t.sOffset);
  if (ehS_(t.offset) !== ''){
    var d = ehDue_(e, t.offset, ehS_(t.unit));
    if (d && d !== ehS_(t.due)){
      if (!so){ var d0 = ehDate_(ehS_(t.due)), sa = ehDate_(ehS_(t.startAt)); if (d0 && sa){ sa.setDate(sa.getDate() + Math.round((ehDate_(d) - d0) / 864e5)); t.startAt = ehIso_(sa); } }   /* việc theo mẫu cũ */
      t.due = d; ch = true;
    }
  }
  if (so){ var s = ehStartAt_(e, so); if (s && s !== ehS_(t.startAt)){ t.startAt = s; ch = true; } }
  return ch;
}
/* 1 việc mẫu v3 + mục đã tick p {pic?, due?} ⇒ các trường riêng của TASKS */
function ehV3Fields_(e, t, p){
  var who = ehV3Pic_(t.pic, e), pic = p.pic != null ? ehS_(p.pic) : who.pic, man = /^\d{4}-\d{2}-\d{2}$/.test(ehS_(p.due)) ? ehS_(p.due) : '';
  var unit = t.eM ? 'Cuối tháng' : t.eC ? 'Ngày cuối' : '', off = t.eM ? 0 : t.e != null ? t.e : t.eText ? '' : t.s != null ? t.s : '', so = t.s == null ? '' : (t.sC || t.s > 0 ? 'C' : 'S') + (t.s > 0 ? '+' : '') + t.s;
  if (man) { off = ''; unit = ''; }
  return { pic: pic, pic2: ehV3Co_(who, pic), due: man || (off === '' ? '' : ehDue_(e, off, unit)), offset: off, unit: unit, dueManual: man ? 'x' : '', startAt: ehStartAt_(e, so), sOffset: so,
           hint: off === '' && !man ? (t.eText || t.sText || '') : '', type: t.type, role: ehV3Role_(t.type), freq: t.freq || '', deliver: (t.res || []).join('; '), got: '',
           proof: t.res ? 'file' : '', form: t.form || '', tnote: t.note || '' };
}
/* đủ kết quả để chuyển Xong bằng các đầu mục đã tick ("x0 x2") */
function ehGotAll_(t){
  var D = ehS_(t.deliver).split(';').map(function(x){ return x.trim(); }).filter(Boolean), G = ehS_(t.got).split(/\s+/);
  return D.length > 0 && D.every(function(x, i){ return G.indexOf('x' + i) >= 0; });
}

/* ── nguồn mẫu (quản lý): op=src · url (link Google Sheet, trống = bỏ, quay về Event form_Task) · v (phiên bản, trống = mới nhất đủ 3 tab) ── */
function ehV3SrcApi_(p, me){
  if (!me || !me.manager) return { ok:false, code:'PERM', error:'Chỉ quản lý được đổi nguồn mẫu việc.' };
  var pr = PropertiesService.getScriptProperties(), url = ehS_(p.url), cur = ehV3Src_();
  if (!url && !p.v){ pr.deleteProperty(EH_V3.PROP); ehLog_(ehBook_(), me, 'Nguồn mẫu việc', '', '', 'Dùng lại sheet Event form_Task'); return { ok:true, off:true }; }
  var m = /\/d\/([-\w]{20,})/.exec(url) || /^([-\w]{25,})$/.exec(url), id = m ? m[1] : (!url && cur ? cur.id : '');
  if (!id) return { ok:false, error:'Dán link Google Sheet có 3 tab "Master v… - Exhibition / Seminar / Workshop".' };
  var book; try { book = SpreadsheetApp.openById(id); } catch(e){ return { ok:false, error:'Máy chủ chưa mở được file này — chia sẻ cho mmh.product@manimedicalhanoi.com (quyền xem) rồi thử lại.' }; }
  var vs = ehV3Vers_(ehV3Tabs_(book)), v = p.v ? +p.v : vs[0];
  if (!vs.length) return { ok:false, error:'File "' + book.getName() + '" chưa có đủ 3 tab "Master v… - Exhibition / Seminar / Workshop" (tab đang ẩn không tính).' };
  if (vs.indexOf(v) < 0) return { ok:false, error:'Không có bản v' + v + ' đủ 3 tab.' };
  var F = ehV3Tpl_({ id: id, v: v }, true); if (!F.ok || F.stale) return { ok:false, error: F.error || F.stale };
  pr.setProperty(EH_V3.PROP, JSON.stringify({ id: id, v: v }));
  ehLog_(ehBook_(), me, 'Nguồn mẫu việc', '', '', F.book + ' · Master v' + v);
  return ehV3Out_(F, me);
}
/* bản trả cho app: quản lý thấy thêm link nguồn */
function ehV3Out_(F, me){ var o = {}; for (var k in F) o[k] = F[k]; if (me && me.manager){ var s = ehV3Src_(); if (s) o.srcUrl = 'https://docs.google.com/spreadsheets/d/' + s.id + '/edit'; } return o; }
function ehV3Count_(F){ var b = {}; Object.keys(F.forms).forEach(function(k){ b[k] = F.forms[k].phases.map(function(ph){ return ph.no + ': ' + ph.tasks.length; }); }); return { ok:true, sheet: F.sheet, newer: F.newer || 0, stale: !!F.stale, forms: b }; }
