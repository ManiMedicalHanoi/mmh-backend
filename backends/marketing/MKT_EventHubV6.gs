/*************************************************************************************************
 * MMH — MKT_EventHubV6.gs   (Event Hub v2.6 · 25/12/2026) — máy chủ cho app Sự kiện MKT v6.0 (theo dõi, lập kế hoạch, toàn cảnh)
 * ─────────────────────────────────────────────────────────────────────────────────────────────
 *  ① Tải lại nhẹ: ehBoot trả `gen` (dấu nội dung). App gửi `since` = gen đang có ⇒ không đổi thì chỉ trả {same:true} (trước: ~1,2 MB / 90 giây / máy).
 *     `fmt=2` ⇒ các bảng lớn trả dạng {c:[tên cột], r:[[giá trị]]} (bỏ tên cột lặp lại và cột trống). App cũ không gửi fmt ⇒ trả như trước.
 *  ② Đệm không giữ bản cũ: có người ghi trong lúc đang dựng dữ liệu ⇒ bản vừa dựng không được cất (trước: mọi máy thấy số cũ tới 25 phút).
 *     Nhiều máy cùng hỏi khi đệm vừa xoá ⇒ 1 lượt dựng, các lượt khác chờ. Lệnh ghi bị từ chối (thiếu quyền, thiếu bằng chứng…) không xoá đệm.
 *  ③ task.bulk {eventId, items:[{id, status, result, pic, due}]}: rà soát nhiều việc 1 lần, 1 lượt ghi, 1 dòng nhật ký, không gửi email.
 *  ④ event.merge {to, from:[id]} / event.unmerge {id} (quản lý): gộp bản ghi trùng. Không xoá dòng nào: bản ghi phụ giữ lại với cột mergedTo (app không hiện,
 *     đồng bộ vẫn nhận ra nên không tạo lại); việc / tệp / bình luận / biên bản / đối tác chuyển sang bản chính, danh sách đã chuyển ghi ở mergedInfo để tách lại được.
 *  ⑤ Đồng bộ nhận ra sự kiện ĐỔI TÊN / ĐỔI NGÀY ở file MKT Offline (trước: tên hoặc ngày khác ⇒ tạo sự kiện mới, bản cũ thành mồ côi — 18/53 bản ghi ngày 25/12/2026).
 *  ⑥ Tên bắt đầu bằng ngày gõ thừa số 0 ("202611027_…") ⇒ đọc là 27/11.
 *  ⑦ 5 cổng kiểm soát nhận bằng chứng ở file nguồn (file kế hoạch, ORDER REPORT, checklist, số đăng ký, số tham dự); việc theo mẫu chưa ai xác nhận và việc sau họp
 *     không quyết định cổng. Phải GIỐNG gates() / pulse6() của app (docs/event-hub/test_v26.js so hai bên).
 *************************************************************************************************/

/* ══════════ ① ② dữ liệu cho app ══════════ */
function ehBust_(){ var c = CacheService.getScriptCache(); c.remove('eh_boot'); try { c.put('eh_w', Utilities.getUuid(), 21600); } catch(e){} }
function ehW_(){ return CacheService.getScriptCache().get('eh_w') || ''; }
function ehHash_(s){ return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s, Utilities.Charset.UTF_8).map(function(b){ return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('').slice(0, 12); }
/* dấu nội dung = phiên bản 4 bộ đệm (dữ liệu chung · file MKT · số đăng ký · kho ảnh) + cài đặt + quyền của người hỏi */
function ehGen_(who){
  try {
    var c = CacheService.getScriptCache(), g = c.getAll(['eh_boot', 'eh_link', 'eh_reg', 'eh_kho']), v = ['eh_boot', 'eh_link', 'eh_reg', 'eh_kho'].map(function(k){ return g[k] ? JSON.parse(g[k]).v : ''; });
    if (!v[0]) return '';
    return v.join('.') + '.' + ehHash_(JSON.stringify([ehCfg_(), who.pic, who.level, !!who.admin, EH.VER]));
  } catch(e){ return ''; }
}
function ehPack_(L){
  if (!L || !L.length) return L; var c = [], seen = {};
  L.forEach(function(o){ for (var k in o) if (!seen[k] && o[k] !== '' && o[k] != null){ seen[k] = 1; c.push(k); } });
  return { c: c, r: L.map(function(o){ var r = c.map(function(k){ var v = o[k]; return v == null ? '' : v; }); while (r.length && r[r.length - 1] === '') r.pop(); return r; }) };
}
/* dựng dữ liệu chung khi đệm nguội: 1 lượt dựng, có người ghi xen giữa ⇒ không cất */
function ehBootBase_(book){
  var c = CacheService.getScriptCache(), b = null, i;
  for (i = 0; i < 16 && c.get('eh_building'); i++){ Utilities.sleep(750); b = ehBigGet_('eh_boot'); if (b && b.fyFrom) return b; }
  c.put('eh_building', '1', 60);
  try { var w = ehW_(); b = ehBootBuild_(book()); if (ehW_() === w) ehBigPut_('eh_boot', b, EH_BC.TTL); } finally { try { c.remove('eh_building'); } catch(e){} }
  return b;
}
/* lệnh ghi bị từ chối trước khi ghi gì ⇒ đệm vẫn đúng */
function ehNoWrite_(p, out){ return String(p.op || '') === 'notice.preview' || !!(out && out.ok === false && /^(PERM|PROOF|BLOCK|OPEN|AUTH)$/.test(String(out.code || ''))); }

/* ══════════ ③ ④ lệnh ghi mới ══════════ */
function ehRuns_(sh, col, rows, val){   /* ghi 1 giá trị vào 1 cột ở nhiều dòng, gom các dòng liền nhau */
  rows = rows.slice().sort(function(a, b){ return a - b; }); var i = 0;
  while (i < rows.length){ var j = i; while (j + 1 < rows.length && rows[j + 1] === rows[j] + 1) j++; var n = rows[j] - rows[i] + 1, V = []; for (var k = 0; k < n; k++) V.push([val]); sh.getRange(rows[i], col, n, 1).setValues(V); i = j + 1; }
}
function ehPutRuns_(ss, name, cols, objs){
  objs = objs.slice().sort(function(a, b){ return a._r - b._r; }); var sh = ss.getSheetByName(name), i = 0;
  while (i < objs.length){ var j = i; while (j + 1 < objs.length && objs[j + 1]._r === objs[j]._r + 1) j++; sh.getRange(objs[i]._r, 1, j - i + 1, cols.length).setValues(objs.slice(i, j + 1).map(function(o){ return ehRow_(cols, o); })); i = j + 1; }
}
/* việc sinh theo mẫu mà chưa ai động tới (app ▸ isTpl) */
function ehIsTpl_(t){ var u = ehS_(t.updatedBy); return ehS_(t.createdBy) === 'Hệ thống' && (!u || u === 'Hệ thống') && (ehS_(t.status) || 'Chưa làm') === 'Chưa làm' && ehS_(t.dueManual) !== 'x' && !ehS_(t.noteId) && !ehS_(t.result); }
/* v2.6.1 (người dùng chốt 25/12/2026): sự kiện đã qua ngày kết thúc ⇒ việc có hạn trước hôm nay coi như HOÀN THÀNH. Chỉ tính khi đọc, KHÔNG ghi đè cột status trên Sheet
   (ghi Xong thật lúc đóng sự kiện). Còn mở: việc có hạn từ hôm nay trở đi, và việc có người chuyển lại Đang làm / Pending / Chờ duyệt SAU khi sự kiện kết thúc (tính từ EH_QUA_TU). App ▸ qua62() GIỐNG HỆT. */
var EH_QUA_TU = '2026-12-25T13:00:00';
function ehQua_(t, e, today){
  var st = ehS_(t.status), en = e ? ehS_(e.end || e.start).slice(0, 10) : '', due = ehS_(t.due).slice(0, 10), up = ehS_(t.updatedAt).replace(' ', 'T');
  if (!en || en >= today || /^(Xong|Bỏ qua)$/.test(st) || (due && due >= today)) return false;
  return !(/^(Đang làm|Pending|Chờ duyệt)$/.test(st) && up > EH_QUA_TU && up.slice(0, 10) > en && !/^(|Hệ thống)$/.test(ehS_(t.updatedBy)));
}
function ehQuaList_(tasks, evBy, today){ return tasks.map(function(t){ if (!ehQua_(t, evBy[ehS_(t.eventId)], today)) return t; var c = {}; for (var k in t) c[k] = t[k]; c.status = 'Xong'; return c; }); }
var EH_MOVE = ['FILES', 'COMMENTS', 'MEETINGS', 'CHECKINS', 'PARTNERS', 'PNOTICE', 'APPROVALS'];
function ehMoveRows_(ss, tab, ids, to, only){   /* đổi eventId; trả các mã dòng đã chuyển */
  var sh = ss.getSheetByName(tab); if (!sh) return []; var L = ehRead_(ss, tab); if (!L.length) return [];
  var H = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(ehS_), ci = H.indexOf('eventId') + 1; if (!ci) return [];
  var hit = L.filter(function(r){ return ids.indexOf(ehS_(r.eventId)) >= 0 && (!only || only(r)); }); if (hit.length) ehRuns_(sh, ci, hit.map(function(r){ return r._r; }), to);
  return hit.map(function(r){ return ehS_(r.id); });
}
function ehSave6_(ss, me, op, d, events, evBy, now){
  if (op === 'task.bulk'){
    var ev = evBy[ehS_(d.eventId)]; if (!ev) return { ok:false, error:'Không thấy sự kiện.' };
    var boss = ehCanEv_(me, ev), I = {}, n = 0; (d.items || []).slice(0, 300).forEach(function(x){ if (x && ehS_(x.id)){ I[ehS_(x.id)] = x; n++; } }); if (!n) return { ok:false, error:'Chưa chọn việc nào.' };
    var out = [], skip = [], day = now.slice(8, 10) + '/' + now.slice(5, 7);
    ehRead_(ss, 'TASKS').forEach(function(t){
      var x = I[ehS_(t.id)]; if (!x || ehS_(t.eventId) !== ev.id) return;
      if (!boss && !ehMine_(t, me.pic)){ skip.push(ehS_(t.title)); return; }
      if ('status' in x){ var s = ehS_(x.status); if (['Chưa làm', 'Đang làm', 'Xong', 'Bỏ qua'].indexOf(s) < 0 || (ehS_(t.status) === 'Chờ duyệt' && !boss)){ skip.push(ehS_(t.title)); return; } t.status = s; t.doneAt = s === 'Xong' ? now : ''; t.block = ''; }
      if (ehS_(x.result)) t.result = ehS_(x.result).slice(0, 2000); else if (ehS_(t.status) === 'Xong' && ehS_(t.proof) && !ehS_(t.result)) t.result = 'Xác nhận đã xong khi rà soát ' + day;
      if (boss && 'pic' in x) t.pic = ehS_(x.pic); if (boss && 'due' in x){ t.due = ehS_(x.due); t.dueManual = 'x'; }
      t.updatedAt = now; t.updatedBy = me.pic; out.push(t);
    });
    if (!out.length) return { ok:false, code: skip.length ? 'PERM' : '', error: skip.length ? 'Bạn không phụ trách các việc này.' : 'Không thấy việc (có thể đã bị xoá).' };
    ehPutRuns_(ss, 'TASKS', EH.COLS.TASKS, out);
    var c = {}; out.forEach(function(t){ c[t.status] = (c[t.status] || 0) + 1; }); ehLog_(ss, me, 'Rà soát công việc', ev.id, '', out.length + ' việc: ' + Object.keys(c).map(function(k){ return k + ' ' + c[k]; }).join(', '));
    return { ok:true, tasks: out.map(ehClean2_), skipped: skip };
  }
  if (op === 'event.merge'){
    if (!me.manager) return { ok:false, code:'PERM', error:'Chỉ quản lý được gộp bản ghi sự kiện.' };
    var to = evBy[ehS_(d.to)], from = (d.from || []).map(function(i){ return evBy[ehS_(i)]; }).filter(function(e){ return e && to && e.id !== to.id && !ehS_(e.mergedTo); });
    if (!to || ehS_(to.mergedTo) || !from.length) return { ok:false, error:'Không thấy bản ghi cần gộp (có thể đã được gộp).' };
    var T = ehRead_(ss, 'TASKS'), have = {}, FILL = ['planFileId', 'planUrl', 'folderId', 'folderUrl', 'offlineName', 'regUrl', 'regLoc', 'regOn', 'target', 'actual', 'cover', 'venue', 'city', 'organizer', 'speakers', 'products', 'note', 'Owner', 'Digital', 'Design', 'Trade', 'Sales'], nMove = 0;
    T.forEach(function(t){ if (ehS_(t.eventId) === to.id) have[ehNorm_(t.title)] = 1; });
    from.forEach(function(e){
      var info = { at: now, by: me.pic, fill: {}, tasks: [], rows: {} };
      FILL.forEach(function(k){ if (!ehS_(to[k]) && ehS_(e[k])){ info.fill[k] = ehS_(e[k]); to[k] = e[k]; if (/^(planFileId|planUrl|offlineName)$/.test(k)) e[k] = ''; } });
      if (info.fill.planFileId && ehS_(to.src) === 'OFFLINE' || info.fill.offlineName && ehS_(to.src) === 'FILE'){ info.src = ehS_(to.src); to.src = 'OFFLINE+FILE'; }
      /* việc theo mẫu chưa ai động tới mà bản chính đã có việc cùng tên ⇒ để lại (không hiện), không làm danh sách bị nhân đôi */
      var mine = T.filter(function(t){ return ehS_(t.eventId) === e.id; }), stay = {}; mine.forEach(function(t){ if (ehIsTpl_(t) && have[ehNorm_(t.title)]) stay[ehS_(t.id)] = 1; });
      mine.forEach(function(t){ if (stay[ehS_(t.id)] && mine.some(function(k){ return ehS_(k.parentId) === ehS_(t.id) && !stay[ehS_(k.id)]; })) delete stay[ehS_(t.id)]; });
      info.tasks = ehMoveRows_(ss, 'TASKS', [e.id], to.id, function(t){ return !stay[ehS_(t.id)]; }); mine.forEach(function(t){ if (!stay[ehS_(t.id)]) have[ehNorm_(t.title)] = 1; });
      EH_MOVE.forEach(function(tab){ var ids = ehMoveRows_(ss, tab, [e.id], to.id); if (ids.length) info.rows[tab] = ids; nMove += ids.length; }); nMove += info.tasks.length;
      e.mergedTo = to.id; e.mergedInfo = JSON.stringify(info).slice(0, 45000); e.updatedAt = now; e.updatedBy = me.pic; ehPut_(ss, 'EVENTS', EH.COLS.EVENTS, e);
      ehLog_(ss, me, 'Gộp bản ghi', to.id, '', ehS_(e.name) + ' (' + e.id + ', ' + ehS_(e.start) + ') vào ' + ehS_(to.name));
    });
    to.updatedAt = now; to.updatedBy = me.pic; ehPut_(ss, 'EVENTS', EH.COLS.EVENTS, to); SpreadsheetApp.flush();
    return { ok:true, event: ehClean2_(to), events: [to].concat(from).map(ehClean2_), tasks: ehRead_(ss, 'TASKS').filter(function(t){ return ehS_(t.eventId) === to.id; }).map(ehClean2_), files: ehRead_(ss, 'FILES').filter(function(f){ return ehS_(f.eventId) === to.id; }).map(ehClean2_), moved: nMove };
  }
  if (op === 'event.unmerge'){
    if (!me.manager) return { ok:false, code:'PERM', error:'Chỉ quản lý được tách bản ghi sự kiện.' };
    var u = evBy[ehS_(d.id)]; if (!u || !ehS_(u.mergedTo)) return { ok:false, error:'Bản ghi này chưa được gộp.' };
    var m = evBy[ehS_(u.mergedTo)], f = {}; try { f = JSON.parse(ehS_(u.mergedInfo) || '{}'); } catch(e){}
    var inL = function(L){ var s = {}; (L || []).forEach(function(i){ s[i] = 1; }); return function(r){ return !!s[ehS_(r.id)]; }; };
    if (m){
      ehMoveRows_(ss, 'TASKS', [m.id], u.id, inL(f.tasks)); Object.keys(f.rows || {}).forEach(function(tab){ if (EH_MOVE.indexOf(tab) >= 0) ehMoveRows_(ss, tab, [m.id], u.id, inL(f.rows[tab])); });
      Object.keys(f.fill || {}).forEach(function(k){ if (!ehS_(u[k])) u[k] = f.fill[k]; if (ehS_(m[k]) === ehS_(f.fill[k])) m[k] = ''; }); if (f.src) m.src = f.src;
      m.updatedAt = now; m.updatedBy = me.pic; ehPut_(ss, 'EVENTS', EH.COLS.EVENTS, m);
    }
    u.mergedTo = ''; u.mergedInfo = ''; u.updatedAt = now; u.updatedBy = me.pic; ehPut_(ss, 'EVENTS', EH.COLS.EVENTS, u); ehLog_(ss, me, 'Tách bản ghi', u.id, '', ehS_(u.name) + (m ? ' khỏi ' + ehS_(m.name) : ''));
    SpreadsheetApp.flush(); var S = {}; S[u.id] = 1; if (m) S[m.id] = 1;
    return { ok:true, event: ehClean2_(u), events: [u, m].filter(Boolean).map(ehClean2_), tasks: ehRead_(ss, 'TASKS').filter(function(t){ return S[ehS_(t.eventId)]; }).map(ehClean2_), reload: true };
  }
  return null;
}

/* ══════════ ⑤ ⑥ đồng bộ ══════════ */
/* sự kiện đã có mà tên cũ không còn trong file MKT Offline và rất giống dòng mới ⇒ là cùng 1 sự kiện vừa đổi tên / đổi ngày. Chỉ nhận khi đúng 1 bản khớp rõ. */
var EH_REN = { DAYS: 75, MIN: 3, DICE: .6, GAP: .12, STOP: /^(20\d{6,7}|workshop|seminar|training|exhibition|dental|the|and|with|cho|cua|trong|tai|hoi|thao)$/ };
function ehRenWords_(s){ var o = {}; ehWords_(s).forEach(function(w){ if (!EH_REN.STOP.test(w)) o[w] = 1; }); return Object.keys(o); }
function ehRenamed_(events, inFile, o){
  var w = ehRenWords_(o.name), S = []; if (w.length < EH_REN.MIN) return null;
  events.forEach(function(e){
    var on = ehS_(e.offlineName); if (!on || inFile[evsNorm_(on)] || ehS_(e.sample) || ehS_(e.closedAt) || (ehS_(e.mergedTo))) return;
    if (Math.abs(ehDays_(ehS_(e.start), o.start)) > EH_REN.DAYS || (ehS_(e.type) && ehType_(o.form + ' ' + o.type) !== 'Sự kiện' && ehS_(e.type) !== 'Sự kiện' && ehS_(e.type) !== ehType_(o.form + ' ' + o.type) && ehS_(e.start) !== o.start)) return;
    var x = ehRenWords_(on), n = w.filter(function(k){ return x.indexOf(k) >= 0; }).length, dice = 2 * n / (w.length + x.length); if (n >= EH_REN.MIN && dice >= EH_REN.DICE) S.push({ e: e, d: dice });
  });
  S.sort(function(a, b){ return b.d - a.d; }); if (!S.length || (S[1] && S[0].d - S[1].d < EH_REN.GAP)) return null; return S[0].e;
}
/* "202611027…" (9 số, thừa số 0 trước ngày) ⇒ "20261127…" */
function ehFix9_(s){ return String(s == null ? '' : s).replace(/^(\s*20\d{2}(?:0[1-9]|1[0-2]))0([12]\d|3[01])(?!\d)/, '$1$2'); }

/* ══════════ ⑦ bằng chứng cho 5 cổng (app ▸ gates() v6.0) ══════════ */
function ehStm_(t){   /* việc thuộc luồng nào (app ▸ stm6) */
  var g = ehNorm_(t.group), p = parseInt(ehS_(t.phase), 10) || 0, ty = ehS_(t.type), r = ehS_(t.role);
  if (ty){ if (ty === 'comm') return /dang ky|tuyen sinh|zalo/.test(ehNorm_(t.title)) ? 'reg' : 'post'; if (/design|print/.test(ty)) return 'art'; if (p === 3) return 'day'; if (p === 4) return 'rep'; return ty === 'logi' ? 'logi' : ty === 'data' ? 'reg' : 'plan'; }
  if (/tuyen sinh/.test(g)) return 'reg'; if (/truyen thong/.test(g)) return 'post'; if (/thiet ke|an pham/.test(g)) return 'art'; if (/hau can|gian hang/.test(g)) return 'logi'; if (/ngay d|trong su kien/.test(g)) return 'day'; if (/sau su kien|follow/.test(g)) return 'rep';
  if (/ke hoach|phe duyet|kol|doi tac/.test(g)) return 'plan'; return r === 'Design' ? 'art' : r === 'Trade' ? 'logi' : r === 'Digital' ? 'post' : 'plan';
}
var EH_OKRE = /hoan thanh|hoan thien|da (chuan bi|ship|gui|co|xong|nhan)|dong goi|^xong|^ok|^done|completed/;
/* chưa đọc được file đăng ký ⇒ số ở CUSTOMER LIST; chưa đặt mục tiêu ⇒ Target participant ở file MKT Offline (app ▸ regOf / regStats) */
function ehEvidStats_(st, e, X){ var k = ((X || {}).link || {})[ehS_(e.id)] || {}, c = k.cust || {}; if (!st.via && !st.reg && +c.reg) { st.reg = +c.reg; st.conf = st.conf || +c.conf || 0; } if (!st.target && +(k.off || {}).tPart) st.target = +k.off.tPart; return st; }
function ehEvid_(e, L, X, R, st, today){   /* L = việc lá đang tính của sự kiện */
  X = X || {}; var id = ehS_(e.id), k = (X.link || {})[id] || {}, off = k.off || {}, PL = (X.plan || {})[id] || {}, left = ehS_(e.start) ? ehDays_(today, ehS_(e.start)) : 999, past = ehS_(e.start) ? ehDays_(ehS_(e.end || e.start), today) > 0 : false;
  var T = { art: [], logi: [], reg: [] }; L.forEach(function(t){ var s = ehStm_(t); if (T[s]) T[s].push({ ok: ehS_(t.status) === 'Xong', due: ehS_(t.due), id: ehS_(t.id) }); });
  var ds = (k.designs || []).filter(function(d){ return !/cancel|hu[yỷ]/i.test(d.st || ''); }).map(function(d){ return { ok: /complete|hoàn thành|xong/i.test(d.st || '') || !!d.done, d: ehS_(d.dl) }; });
  (X.apv || []).forEach(function(a){ if (ehS_(a.eventId) === id && ehS_(a.kind) !== 'post') ds.push({ ok: /^Đã/.test(ehS_(a.status)), d: ehS_(a.due) }); });
  if (past) ds.forEach(function(x){ if (!x.d || x.d < today) x.ok = true; });   /* v2.6.1: sự kiện đã qua ⇒ hạng mục ở file nguồn coi như xong */
  var web = /webinar|online|zoom|truc tuyen/.test(ehNorm_([e.type, e.format, off.form].map(ehS_).join(' '))), ck = (PL.checklist || []).filter(function(c){ return c.item; }).map(function(c){ return { ok: past || EH_OKRE.test(ehNorm_(c.status)) }; }).concat(T.logi), nCk = ck.filter(function(c){ return c.ok; }).length;
  return { purl: ehS_(e.planUrl), kol: ehS_(off.kol) || ehS_((PL.info || {}).speakers) || ehS_(e.speakers), reg: st.reg, regLate: T.reg.some(function(t){ return !t.ok && t.due && t.due < today; }), pre: ds.filter(function(d){ return !d.d || !ehS_(e.start) || d.d <= ehS_(e.start); }),
           logiN: nCk, logiM: ck.length, logiOk: ck.length > 0 && nCk === ck.length, web: web, fair: ehgExpo_(e), can: ehrCan_(e), left: left, past: past, act: (+e.actual || 0) || (+off.aPart || 0) || (past ? +((k.cust || {}).conf) || 0 : 0), rv: ehS_(off.review).trim() };
}
function ehGateEvid_(k, crit, P, L){   /* bổ sung / thay điều kiện của 1 cổng theo bằng chứng */
  var has = function(s){ return L.some(function(t){ return ehStm_(t) === s; }); };
  var ev = function(t, ok){ var i = crit.map(function(c){ return c.t; }).indexOf(t); if (i >= 0){ if (ok) crit[i].ok = true; } else crit.push({ t: t, ok: !!ok }); };
  if (k === 'G1'){ crit = crit.filter(function(c){ return !/^File kế hoạch|^Kết nối file đăng ký|^Form đăng ký|^Chốt KOL/.test(c.t) || c.ok; });
    ev('Có file kế hoạch', !!P.purl); if (!P.fair) ev('Đã có báo cáo viên', !!P.kol); if (P.can) ev('Đã mở đăng ký', P.reg > 0); }
  if (k === 'G2'){ crit = crit.filter(function(c){ return !/^\d* ?[Vv]iệc (ấn phẩm|hậu cần)/.test(c.t) || has(/ấn phẩm/.test(c.t) ? 'art' : 'logi'); });
    var d = P.pre.filter(function(x){ return x.ok; }).length; ev(P.pre.length ? 'Ấn phẩm ' + d + '/' + P.pre.length : 'Có đơn ấn phẩm', P.pre.length > 0 && d === P.pre.length);
    if (!P.web) ev(P.logiM ? 'Hậu cần ' + P.logiN + '/' + P.logiM : 'Có checklist hậu cần', P.logiOk || (P.past && P.logiN > 0)); }
  if (k === 'G3'){ crit = crit.filter(function(c){ return !/^\d* ?[Vv]iệc chuẩn bị/.test(c.t) || L.length; }); if (P.can) ev('Có danh sách khách đăng ký', P.reg > 0); if (!crit.length) crit.push({ t: 'Đã qua các mốc chuẩn bị', ok: P.past || P.left <= 0 }); }
  if (k === 'G4') crit.forEach(function(c){ if (/^Có số khách tham dự/.test(c.t)) c.ok = P.act > 0; });
  if (k === 'G5') ev('Đã ghi báo cáo, đánh giá', !!P.rv);
  return crit;
}
function ehEvidCtx_(ss){ var plan = {}, apv = []; ehRead_(ss, 'PLAN_JSON').forEach(function(r){ try { plan[ehS_(r.eventId)] = JSON.parse(r.json); } catch(e){} }); try { apv = ehApvList_(ss); } catch(e){} return { link: ehLinkGet_(ss), plan: plan, apv: apv }; }
