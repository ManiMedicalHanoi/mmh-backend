/* ════════════════════════════════════════════════════════════════════════════════════════
   MMH_DentMap.gs v1.0 (30/11/2026, người dùng: "Giang vào Tender Map chỉ thấy nhóm Surgical — cần xem cả dữ liệu nhóm Nha khoa")
   Tender Map (Tender-Result/map) ▸ nhóm "Nha khoa" gọi web app CRM Dental với CÙNG các lệnh như CRM Surgical:
     fuList / fuSave  = CƠ HỘI THẦU · MUA SẮM của nhóm (MMH_Opp.gs, sheet "CƠ HỘI THẦU · MUA SẮM" — dùng chung với Working Map, Họp nhóm, Theo dõi thầu tự cập nhật)
                        đổi sang dạng dòng của Theo dõi thầu Surgical (FU.COLS). Thông tin riêng của Tender Map (mã cơ sở, địa chỉ, tên gói, số TBMT, toạ độ, PIC địa bàn)
                        ghi ở cột 19 "Tender Map (JSON)" — MMH_Opp.gs chỉ đọc 18 cột nên không ảnh hưởng; dòng mới do Working Map ghi ⇒ lấy lại thông tin của lần trước.
                        Sản phẩm: nhóm của Working Map (diaburs · handfile · jizai · rotary · carbide · suture · composite · bond · bleach), nhập theo nhóm chỉ cần SL.
     fuVisits / fuVisitLog / fuLocSave = bản đồ hoạt động (CHÉP từ crm-surgical/MMH_VisitMap.gs v1.1 — sửa 1 nơi xem nơi kia; sheet ẩn "TENDER MAP · VỊ TRÍ ĐỊA BÀN" của file CRM Dental)
     fuCrm  = dữ liệu CRM Dental của 1 cơ sở (chép fuCrm_ của crm-surgical)
     fuFcList / fuNews = rỗng (nhóm Nha khoa chưa có Follow up by Account / sổ gói mới theo NPP).
   Mọi phiên email công ty đều xem được dữ liệu của cả nhóm (như Surgical) — app khoá Sales Nha khoa trong địa bàn của mình (Viet Bắc · Vinh Trung · Phuong Nam).
   v1.1 (27/12/2026, trang Trọng điểm của Tender Result cho nhóm Nha khoa): thêm nhóm "obt" = dụng cụ trám bít ống tủy; fuSave nhận `start` (tháng bắt đầu dự kiến yyyy-MM) + `dur` (thời hạn, tháng)
     + `src`, cất trong cột Tender Map (JSON) ⇒ fuList trả ở fcStart / fcDur như bên Surgical; nơi không gửi thì giữ giá trị của lần trước.
   v1.2 (28/12/2026, người dùng: Sales nhận email KHLCNT / mời thầu thì cập nhật Có thể tham dự · Không tham dự + nguyên nhân): fuSave nhận join = yes | no · why · jno (số KHLCNT / TBMT)
     · jk (nhóm sản phẩm) — không cần mã / số lượng, chép lại thông tin cũ của cơ hội; no ⇒ bước 10. Cất trong cột Tender Map (JSON); fuList trả thêm join, why, jno, jk (giống Surgical).
     fuRevSum trả `join` = gói Sales đã đánh giá trong 12 tháng (bộ dựng kho thị trường bỏ gói "Không tham dự" khỏi doanh số dự kiến).
   Không thêm dịch vụ Google mới (SpreadsheetApp / CacheService / LockService đã dùng) ⇒ không phải cấp quyền lại.
   ════════════════════════════════════════════════════════════════════════════════════════ */
var DM = {
  VER: '1.2',
  JOIN: { yes:'Có thể tham dự', no:'Không tham dự' },
  XCOL: 19, XHDR: 'Tender Map (JSON)',
  KINDS: ['diaburs', 'handfile', 'jizai', 'rotary', 'obt', 'carbide', 'suture', 'composite', 'bond', 'bleach'],
  KN: { diaburs:'DIA-BURS', handfile:'Trâm tay', jizai:'JIZAI', rotary:'Trâm máy khác', obt:'Dụng cụ trám bít', carbide:'Carbide & Surgical burs', suture:'Chỉ khâu nha khoa', composite:'Composite', bond:'Bond', bleach:'Tẩy trắng' },
  OPEN: [1, 2, 3, 4, 5, 6, 11, 12, 13, 14],
  COLS: ['at', 'id', 'rev', 'pic', 'mail', 'fid', 'hosp', 'prov', 'addr', 'pkg', 'tbmt', 'ptype', 'itemsTxt', 'qty', 'value',
         'stage', 'stageName', 'due', 'note', 'items', 'rid', 'src', 'll', 'own', 'fcStart', 'fcDur', 'join', 'why', 'jno', 'jk'],
  DOMAINS: /@(manimedicalhanoi\.com|mani\.inc)$/i
};

/* ── tiện ích dùng chung với bản Surgical (tên giống để chép mã VisitMap / fuCrm không phải sửa) ── */
function fuToday_(){ return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function fuAddDays_(iso, n){ var d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function fuTxt_(v, max){ var s = tfS_(v).replace(/\r\n?/g, '\n'); if(max && s.length > max) s = s.slice(0, max); return /^[=+\-@]/.test(s) ? "'" + s : s; }
function fuMe_(p){
  if(typeof FLW_ME_ !== 'undefined' && FLW_ME_) return FLW_ME_;   /* 30/12/2026: ô Sales gõ trên Google Sheet Follow up (MMH_FollowList.gs) */
  var AUTH = 'Tender Map chỉ dành cho tài khoản email công ty (@manimedicalhanoi.com hoặc @mani.inc) — đăng nhập để xem.';
  if(!tfS_(p && p.tk)) return { err:AUTH };
  var me = null; try{ me = tfWho_(p); }catch(e){ me = { err:String(e && e.message || e) }; }
  if(!me || me.err || !me.pic) return { err:(me && me.err) || AUTH };
  var mail = '';
  try{ var d = tfS_(p.tk), dot = d.indexOf('.'); mail = tfS_(JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(d.substring(0, dot))).getDataAsString()).e).toLowerCase(); }catch(e){}
  if(mail.indexOf('@') >= 0 && !DM.DOMAINS.test(mail)) return { err:AUTH };
  return { pic:me.pic, local:me.local || '', level:me.level || '', admin:!!me.admin, tk:true, mail:mail };
}

/* ═════════ BẢN ĐỒ HOẠT ĐỘNG (chép crm-surgical/MMH_VisitMap.gs) ═════════ */
var VM = {
  VER: '1.1d',
  TAB: 'TENDER MAP · VỊ TRÍ ĐỊA BÀN',
  HDR: ['Thời gian', 'Mã KH', 'Tên khách hàng', 'Tỉnh / thành', 'Vĩ độ', 'Kinh độ', 'Mã cơ sở (Tender Map)', 'Tên cơ sở (Tender Map)', 'Nguồn', 'Người cập nhật', 'Ghi chú', 'Tên chuẩn'],
  FROM: '2025-09-01',                      /* FY67 */
  ACC_COLS: ['code', 'name', 'type', 'province', 'area', 'pic', 'address', 'gps', 'loc', 'std', 'kind', 'last', 'ph'],
  LAST_N: 3,
  ROW_COLS: ['d', 'pic', 'acc', 'act', 'st', 'lat', 'lng', 'photo', 'task']
};

function vmSheet_(){
  var book = ss(), sh = book.getSheetByName(VM.TAB);
  if(!sh){
    sh = book.insertSheet(VM.TAB);
    sh.getRange(1, 1, 1, VM.HDR.length).setValues([VM.HDR]).setFontWeight('bold').setBackground('#CFE2F3');
    sh.setFrozenRows(1);
  } else if(tfS_(sh.getRange(1, VM.HDR.length).getValue()) !== VM.HDR[VM.HDR.length - 1]){
    sh.getRange(1, 1, 1, VM.HDR.length).setValues([VM.HDR]).setFontWeight('bold');                /* thêm cột mới ở cuối (Tên chuẩn) */
  }
  try{ if(!sh.isSheetHidden()) sh.hideSheet(); }catch(e){}
  return sh;
}
/* mã KH ⇒ vị trí đang dùng (dòng mới nhất; dòng "xoá" = bỏ ghim) */
function vmLocs_(){
  var sh = vmSheet_(), last = sh.getLastRow(), m = {};
  if(last < 2) return m;
  sh.getRange(2, 1, last - 1, VM.HDR.length).getValues().forEach(function(r){
    var c = tfS_(r[1]); if(!c) return;
    var lat = Number(r[4]), lng = Number(r[5]), fid = tfS_(r[6]);
    var std = tfS_(r[11]), prev = m[c];
    if(tfS_(r[8]) === 'tên'){ if(prev) prev[7] = std; else m[c] = ['', '', '', '', '', tfS_(r[9]), '', std]; return; }          /* dòng chỉ đổi tên chuẩn */
    if(!(lat && lng) && !fid){ if(prev && prev[7]) m[c] = ['', '', '', '', '', '', '', prev[7]]; else delete m[c]; return; }
    m[c] = [lat || '', lng || '', fid, tfS_(r[7]), tfS_(r[8]) || 'tay', tfS_(r[9]), r[0] instanceof Date ? Utilities.formatDate(r[0], 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm') : tfS_(r[0]), std || (prev && prev[7]) || ''];
  });
  return m;
}
function vmGps_(cell){
  var g = parseGps_(cell).gps, m = /(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/.exec(String(g || ''));
  if(!m) return null;
  var lat = +m[1], lng = +m[2];
  return (lat > 7 && lat < 24.5 && lng > 101.5 && lng < 118) ? [lat, lng] : null;
}
/* cụm GPS: trung vị + số điểm trong bán kính 1,5 km quanh trung vị */
function vmCluster_(pts){
  if(!pts || !pts.length) return null;
  var la = pts.map(function(p){ return p[0]; }).sort(function(a, b){ return a - b; }), lo = pts.map(function(p){ return p[1]; }).sort(function(a, b){ return a - b; });
  var mid = Math.floor(pts.length / 2), cl = la[mid], cg = lo[mid], cos = Math.cos(cl * Math.PI / 180);
  var k = pts.filter(function(p){ var dy = (p[0] - cl) * 111, dx = (p[1] - cg) * 111 * cos; return dx * dx + dy * dy <= 2.25; }).length;
  return [Math.round(cl * 1e5) / 1e5, Math.round(cg * 1e5) / 1e5, pts.length, k];
}

/* mã ảnh Drive trong ô Photo link (nhiều link cách nhau dấu cách / xuống dòng) */
function vmPhotoIds_(cell){
  var out = [];
  (S(cell).match(/[-\w]{25,}/g) || []).forEach(function(id){ if(out.indexOf(id) < 0 && out.length < 4) out.push(id); });
  return out;
}
function vmCut_(v, n){ v = S(v).replace(/\s*\n+\s*/g, ' · ').replace(/\s+/g, ' ').trim(); return v.length > n ? v.slice(0, n - 1) + '…' : v; }
/* danh sách địa bàn + mọi lượt việc khách hàng (dạng gọn) — đệm theo phiên bản 2 tab */
function vmCore_(from){
  return cachedFor_('VM3|' + from, ['customer', 'weekly'], function(){
    var acc = [], byCode = {}, byChk = {}, byNm = {}, pts = {};
    readTab('customer').forEach(function(c){
      var code = S(c.code); if(!code || byCode[code] != null) return;
      byCode[code] = acc.length;
      acc.push([code, S(c.name), S(c.type), S(c.province), S(c.area), S(c.pic), S(c.address), null]);
      byChk[normName_(checkName(c))] = byCode[code];
      var nk = normName_(c.name) + '|' + normName_(c.province); if(!(nk in byNm)) byNm[nk] = byCode[code];
    });
    var pics = [], acts = [], sts = [], tasks = [], rows = [], to = fuAddDays_(fuToday_(), 92), today = fuToday_(), last = {}, ph = {};
    function ix(arr, v){ var i = arr.indexOf(v); if(i < 0){ arr.push(v); i = arr.length - 1; } return i; }
    readTab('weekly').forEach(function(r){
      var d = d2s(r.start); if(!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
      var raw = S(r.account), a = parseCheckName(raw), nm = a.name || raw;
      if(!nm || /^TBD$/i.test(nm)) return;
      var ai = byChk[normName_(raw)];
      if(ai == null) ai = byNm[normName_(nm) + '|' + normName_(a.province || r.province)];
      if(ai == null){                                                                 /* khách chưa có trong 1. CUSTOMER CODE */
        var xk = 'x|' + normName_(nm) + '|' + normName_(a.province || r.province);
        ai = byCode[xk]; if(ai == null){ ai = byCode[xk] = acc.length; acc.push(['', nm, a.type || S(r.type), a.province || S(r.province), a.area || S(r.area), S(r.pic), '', null]); }
      }
      var g = vmGps_(r.gpsInfo);
      if(g && /^visit/i.test(S(r.typeAction))) (pts[ai] = pts[ai] || []).push(g);
      if(d <= today){                                                                   /* v1.1 — lượt gần nhất + ảnh gần nhất (mọi thời gian) */
        var ids = vmPhotoIds_(r.photo);
        if(ids.length && !(ph[ai] && ph[ai][0] >= d)) ph[ai] = [d, ids];
        var L = last[ai] = last[ai] || [];
        if(L.length < VM.LAST_N || d > L[L.length - 1][0]){
          L.push([d, S(r.pic), S(r.typeAction), S(r.status), vmCut_(r.result, 200), vmCut_(r.feedback, 100), vmCut_(r.nextAction, 120), ids]);
          L.sort(function(x, y){ return x[0] < y[0] ? 1 : x[0] > y[0] ? -1 : 0; });
          if(L.length > VM.LAST_N) L.length = VM.LAST_N;
        }
      }
      if(d < from || d > to) return;
      rows.push([d, ix(pics, S(r.pic) || '—'), ai, ix(acts, S(r.typeAction) || '—'), ix(sts, S(r.status) || '—'), g ? g[0] : '', g ? g[1] : '', S(r.photo) ? 1 : 0, ix(tasks, S(r.typeTask) || '—')]);
    });
    Object.keys(pts).forEach(function(i){ acc[i][7] = vmCluster_(pts[i]); });
    acc.forEach(function(a, i){ a[8] = null; a[9] = null; a[10] = null; a[11] = last[i] || null; a[12] = ph[i] || null; });
    rows.sort(function(x, y){ return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0; });
    return { acc:acc, pics:pics, acts:acts, sts:sts, tasks:tasks, rows:rows, to:to };
  });
}
function fuVisits_(p){
  var me = fuMe_(p);
  if(me.err) return { ok:false, code:'AUTH', error:me.err };
  var from = tfIso_(p.from) || VM.FROM, core = vmCore_(from), L = vmLocs_();
  var STD = (typeof VM_STD !== 'undefined') ? VM_STD : {};
  var acc = core.acc.map(function(a){ var o = a.slice(), sd = a[0] && STD[a[0]]; o[8] = (a[0] && L[a[0]]) || null;
    o[9] = (o[8] && o[8][7]) || (sd && (typeof sd === 'string' ? sd : sd[0])) || ''; o[10] = (sd && typeof sd !== 'string' && sd[1]) || ''; return o; });
  return { ok:true, v:VM.VER, from:from, to:core.to, today:fuToday_(), accCols:VM.ACC_COLS, acc:acc, pics:core.pics, acts:core.acts, sts:core.sts, tasks:core.tasks, cols:VM.ROW_COLS, rows:core.rows };
}
/* nhật ký đầy đủ của 1 khách hàng (mọi thời gian) */
function fuVisitLog_(p){
  var me = fuMe_(p);
  if(me.err) return { ok:false, code:'AUTH', error:me.err };
  var code = tfS_(p.code), acc = null;
  if(code) acc = readTab('customer').filter(function(c){ return S(c.code) === code; })[0] || null;
  var chk = acc ? normName_(checkName(acc)) : '', nk = acc ? normName_(acc.name) + '|' + normName_(acc.province) : normName_(p.name) + '|' + normName_(p.prov);
  if(!acc && nk.length < 6) return { ok:false, error:'Thiếu mã / tên khách hàng.' };
  var cut = function(v, n){ v = S(v); return v.length > n ? v.slice(0, n) + '…' : v; };
  var rows = readTab('weekly').filter(function(r){ var raw = S(r.account), a = parseCheckName(raw);
      return (chk && normName_(raw) === chk) || normName_(a.name || raw) + '|' + normName_(a.province || r.province) === nk; })
    .map(function(r){ var g = parseGps_(r.gpsInfo), gp = vmGps_(r.gpsInfo), ph = /https?:\/\/\S+/.exec(S(r.photo));
      return { no:S(r.no), d:d2s(r.start), f:d2s(r.finish), pic:S(r.pic), task:S(r.typeTask), act:S(r.typeAction), proc:S(r.process), prod:S(r.product),
               plan:cut(r.plan, 600), res:cut(r.result, 1500), st:S(r.status), fb:cut(r.feedback, 400), next:cut(r.nextAction, 400), stop:cut(r.stopReason, 300),
               photo:ph ? ph[0] : '', gps:gp ? gp[0] + ',' + gp[1] : '', addr:cut(g.gpsAddr, 160) }; })
    .sort(function(a, b){ return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; }).slice(0, 300);
  return { ok:true, v:VM.VER, acc:acc ? { code:S(acc.code), name:S(acc.name), type:S(acc.type), province:S(acc.province), area:S(acc.area), pic:S(acc.pic), address:S(acc.address) } : null, rows:rows };
}
/* ghim vị trí / gắn cơ sở y tế cho 1 mã KH (ghi nối tiếp; op=clear ⇒ bỏ ghim) */
function fuLocSave_(p){
  var me = fuMe_(p);
  if(me.err) return { ok:false, code:'AUTH', error:me.err };
  var code = tfS_(p.code); if(!code) return { ok:false, error:'Thiếu mã khách hàng.' };
  var clear = tfS_(p.op) === 'clear', lat = Number(p.lat), lng = Number(p.lng), fid = tfS_(p.fid).slice(0, 60);
  if(!clear && tfS_(p.op) !== 'name'){
    var okLL = lat > 7 && lat < 24.5 && lng > 101.5 && lng < 118;
    if(!okLL && !fid) return { ok:false, error:'Vị trí nằm ngoài Việt Nam.' };
    if(!okLL){ lat = ''; lng = ''; }
  }
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var sh = vmSheet_();
    if(tfS_(p.op) === 'name'){                                                                    /* chỉ đổi tên chuẩn của khách (tên đúng ngoài đời) */
      sh.getRange(sh.getLastRow() + 1, 1, 1, VM.HDR.length).setValues([[new Date(), fuTxt_(code, 40), fuTxt_(p.name, 200), fuTxt_(p.prov, 60), '', '', '', '', 'tên', fuTxt_(me.pic, 60), fuTxt_(p.note, 300), fuTxt_(p.std, 200)]]);
      return { ok:true, code:code, loc:vmLocs_()[code] || null };
    }
    var row = [new Date(), fuTxt_(code, 40), fuTxt_(p.name, 200), fuTxt_(p.prov, 60), clear ? '' : (lat === '' ? '' : Math.round(lat * 1e6) / 1e6), clear ? '' : (lng === '' ? '' : Math.round(lng * 1e6) / 1e6),
               clear ? '' : fuTxt_(fid, 60), clear ? '' : fuTxt_(p.fname, 200), clear ? 'xoá' : fuTxt_(p.src || 'tay', 20), fuTxt_(me.pic, 60), fuTxt_(p.note, 300), ''];
    sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
  } finally { lock.releaseLock(); }
  return { ok:true, code:code, loc:vmLocs_()[code] || null };
}


/* ═════════ fuCrm (chép crm-surgical/MMH_TenderFU.gs) ═════════ */
function fuNk_(s){
  var k = ' ' + String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ') + ' ';
  for(var i = 0; i < 2; i++) k = k.replace(/ bvdk /g, ' benh vien da khoa ').replace(/ bv /g, ' benh vien ').replace(/ ttyt /g, ' trung tam y te ').replace(/ dk /g, ' da khoa ')
    .replace(/ tw /g, ' trung uong ').replace(/ tp /g, ' thanh pho ').replace(/ hcm /g, ' ho chi minh ').replace(/ (tinh|thanh pho) /g, ' ');
  return k.replace(/\s+/g, '');
}
function fuPk_(s){ return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '').replace(/^(thanhpho|tp|tinh)/, '').replace(/^(hcm|tphcm|saigon)$/, 'hochiminh'); }
function fuCrm_(p){
  var me = fuMe_(p);
  if(me.err) return { ok:false, code:'AUTH', error:me.err };
  var hosp = tfS_(p.hosp), key = fuNk_(hosp); if(key.length < 6) return { ok:false, error:'Thiếu tên cơ sở.' };
  var provs = [tfS_(p.prov)].concat(tfS_(p.olds).split('|')).map(fuPk_).filter(Boolean);
  var ck = 'fucrm|' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, key + '|' + provs.join(','))).slice(0, 22), C = CacheService.getScriptCache();
  try{ var hit = C.get(ck); if(hit) return JSON.parse(hit); }catch(e){}
  var okProv = function(pv){ var k = fuPk_(pv); return !k || provs.indexOf(k) >= 0; };
  var cand = customerIndex().map(function(c){ var k = fuNk_(c.name), sc = 0;
      if(k === key) sc = 3; else if(k.length >= 10 && key.length >= 10 && (k.indexOf(key) >= 0 || key.indexOf(k) >= 0) && Math.min(k.length, key.length) / Math.max(k.length, key.length) >= 0.75) sc = 2;
      return { c:c, sc:sc + (fuPk_(c.province) && provs.indexOf(fuPk_(c.province)) >= 0 ? 0.5 : 0) }; })
    .filter(function(x){ return x.sc >= 2 && okProv(x.c.province); }).sort(function(a, b){ return b.sc - a.sc; });
  /* v1.4 — mã KH đã được gắn với cơ sở này trên Tender Map (sheet TENDER MAP · VỊ TRÍ ĐỊA BÀN) ⇒ ưu tiên tuyệt đối */
  var fid = tfS_(p.fid);
  if(fid && typeof vmLocs_ === 'function'){
    var L = vmLocs_(), linked = Object.keys(L).filter(function(c){ return L[c][2] === fid; });
    if(linked.length){ var ci = customerIndex(); cand = linked.map(function(c){ return { c:ci.filter(function(x){ return x.code === c; })[0], sc:9 }; }).filter(function(x){ return x.c; }).concat(cand.filter(function(x){ return linked.indexOf(x.c.code) < 0; })); }
  }
  var out = { ok:true, v:DM.VER, acc:null, alt:0 };
  if(cand.length){
    var acc = cand[0].c, ak = fuNk_(acc.name), since = Utilities.formatDate(new Date(Date.now() - 365 * 864e5), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
    out.acc = { code:acc.code, name:acc.name, type:acc.type, province:acc.province, area:acc.area, pic:acc.pic }; out.alt = cand.length - 1;
    var vis = readTab('weekly').filter(function(r){ var a = parseCheckName(S(r.account)); return fuNk_(a.name || r.account) === ak && okProv(a.province || r.province); })
      .map(function(r){ return { d:d2s(r.start), pic:S(r.pic), act:S(r.typeAction), st:S(r.status), res:S(r.result).slice(0, 600), fb:S(r.feedback).slice(0, 200), next:S(r.nextAction).slice(0, 200) }; })
      .filter(function(v){ return v.d && v.d <= fuToday_(); }).sort(function(a, b){ return a.d < b.d ? 1 : -1; });
    var v12 = vis.filter(function(v){ return v.d >= since; }), done = v12.filter(function(v){ return /^complete/i.test(v.st); }).length;
    out.visits = { n12:v12.length, done12:done, total:vis.length, last:vis.slice(0, 30) };
    out.cbc = readTab('cbc').filter(function(r){ return S(r.code) === acc.code; }).slice(0, 15)
      .map(function(r){ return { name:S(r.contact), title:S(r.jobTitle), spec:S(r.specialize), role:S(r.role), inf:S(r.influence) }; }).filter(function(x){ return x.name; });
    var ords = readTab('order').filter(function(r){ return (S(r.code) === acc.code || fuNk_(r.name) === ak) && d2s(r.day) >= since; }), nos = {}, amt = 0, pr = {}, lastD = '';
    ords.forEach(function(r){ nos[S(r.orderNo) || (d2s(r.day) + '|' + S(r.pic))] = 1; amt += num(r.amount); var k = S(r.ptype) || S(r.detail).slice(0, 40) || '—'; pr[k] = (pr[k] || 0) + num(r.qty); if(d2s(r.day) > lastD) lastD = d2s(r.day); });
    out.orders = { n:Object.keys(nos).length, amount:Math.round(amt), last:lastD, prods:Object.keys(pr).map(function(k){ return [k, pr[k]]; }).sort(function(a, b){ return b[1] - a[1]; }).slice(0, 8) };
  }
  try{ C.put(ck, JSON.stringify(out), 600); }catch(e){}
  return out;
}

/* ═════════ fuList / fuSave ⇄ CƠ HỘI THẦU · MUA SẮM ═════════ */
function dmSheet_(){
  var s = oppSheet_();
  if(tfS_(s.getRange(1, DM.XCOL).getValue()) !== DM.XHDR){
    s.getRange(1, DM.XCOL).setValue(DM.XHDR).setFontWeight('bold').setBackground('#003047').setFontColor('#FFFFFF');
    try{ s.setColumnWidth(DM.XCOL, 220); }catch(e){}
  }
  return s;
}
/* mọi dòng (mọi lần cập nhật) + JSON Tender Map; dòng không có JSON (Working Map ghi) ⇒ lấy JSON của lần trước cùng ID */
function dmRows_(){
  var s = dmSheet_(), n = s.getLastRow() - 1; if(n < 1) return [];
  var V = s.getRange(2, 1, n, DM.XCOL).getValues(), tz = 'Asia/Ho_Chi_Minh', last = {}, out = [];
  V.forEach(function(r){
    var id = tfS_(r[1]); if(!id) return;
    var x = null; try{ x = tfS_(r[18]) ? JSON.parse(tfS_(r[18])) : null; }catch(e){}
    if(x) last[id] = x; else x = last[id] || {};
    var lines = []; try{ lines = JSON.parse(tfS_(r[15]) || '[]') || []; }catch(e){}
    var d = function(v){ return v instanceof Date && !isNaN(v) ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : tfS_(v).slice(0, 10); };
    out.push({ at:r[0] instanceof Date && !isNaN(r[0]) ? Utilities.formatDate(r[0], tz, 'yyyy-MM-dd HH:mm:ss') : tfS_(r[0]), id:id, rev:+r[2] || 1, pic:tfS_(r[3]), mail:tfS_(r[4]),
      code:tfS_(r[5]), acc:tfS_(r[6]), prov:tfS_(r[7]), stage:+r[9] || 0, stageName:tfS_(r[10]), usd:+r[12] || 0, due:d(r[13]), note:tfS_(r[14]), lines:lines,
      rid:tfS_(r[16]), del:/^x$/i.test(tfS_(r[17])), x:x });
  });
  return out;
}
function dmKind_(g){ g = tfS_(g).toLowerCase(); return DM.KINDS.indexOf(g) >= 0 ? g : 'diaburs'; }
/* v1.2 — tham dự chỉ có nghĩa khi khớp bước (GIỐNG fuJoin_ của crm-surgical): 10 = Không tham dự · 1–5 = Có thể tham dự · bước khác ⇒ trống */
function dmJoin_(stage, join, why){
  if(stage === 10) return [DM.JOIN.no, join === DM.JOIN.yes ? '' : tfS_(why)];
  if(stage >= 1 && stage <= 5 && join === DM.JOIN.yes) return [join, tfS_(why)];
  return ['', ''];
}
function dmJk_(v){ return tfS_(v).toLowerCase().split(/[^a-z]+/).filter(function(k, i, a){ return DM.KINDS.indexOf(k) >= 0 && a.indexOf(k) === i; }); }
/* 1 dòng cơ hội ⇒ mảng theo DM.COLS (giống fuRowOut_ của Surgical) */
function dmOut_(o){
  var x = o.x || {}, it = (o.lines || []).map(function(l){ var k = dmKind_(l.g); return { code:tfS_(l.code) || DM.KN[k], qty:+l.qty || 0, kind:k, name:l.code ? '' : DM.KN[k] }; });
  var qty = it.reduce(function(a, l){ return a + (l.qty || 0); }, 0), STG = OPP.STG_VI;
  var txt = it.map(function(l){ return l.code + ' ' + l.qty; }).join('; ');
  return [o.at, o.id, o.rev, o.pic, o.mail, tfS_(x.fid), o.acc, o.prov, tfS_(x.addr), tfS_(x.pkg), tfS_(x.tbmt), tfS_(x.ptype), txt, qty,
          Math.round((o.usd || 0) * OPP.RATE.VND), o.stage, STG[o.stage] || o.stageName, o.due, o.note, JSON.stringify(it), o.rid, tfS_(x.src) || 'Working Map / CRM',
          tfS_(x.ll), tfS_(x.own) || o.pic, tfS_(x.start), +x.dur || 0].concat(dmJoin_(o.stage, tfS_(x.join), x.why), [tfS_(x.jno), tfS_(x.jk)]);
}
function dmList_(p){
  var me = fuMe_(p);
  if(me.err) return { ok:false, code:'AUTH', v:DM.VER, error:me.err, stages:OPP.STG_VI };
  var R = dmRows_(), dead = {};
  R.forEach(function(o){ if(o.del) dead[o.id] = 1; });
  var rows = R.filter(function(o){ return !dead[o.id]; }).map(dmOut_);
  return { ok:true, v:DM.VER, team:'dental', me:{ pic:me.pic, local:me.local, level:me.level, admin:!!me.admin, tk:true }, people:[], stages:OPP.STG_VI, cols:DM.COLS, rows:rows, kinds:DM.KINDS, kn:DM.KN };
}
function dmSave_(p){
  var me = fuMe_(p);
  if(me.err) return { ok:false, code:'AUTH', error:me.err };
  var hosp = tfS_(p.hosp).slice(0, 200), stage = parseInt(p.stage, 10) || 0, jn = DM.JOIN[tfS_(p.join)] ? tfS_(p.join) : '';
  if(!hosp) return { ok:false, error:'Chưa chọn cơ sở y tế.' };
  if(jn === 'no' && !tfS_(p.why) && !tfS_(p.note)) return { ok:false, error:'Chọn nguyên nhân không tham dự.' };
  if(jn) stage = jn === 'no' ? 10 : (stage >= 1 && stage <= 5 ? stage : 1);
  if(!(stage >= 1 && OPP.STG_VI[stage])) return { ok:false, error:'Chưa chọn giai đoạn.' };
  var items = p.items; if(typeof items === 'string'){ try{ items = JSON.parse(items); }catch(e){ items = []; } }
  var lines = (Array.isArray(items) ? items : []).slice(0, 40).map(function(it){
    var k = dmKind_(it && it.kind), code = tfS_(it && it.code); if(code === DM.KN[k]) code = '';
    return { g:k, code:code.slice(0, 80), qty:Math.max(0, parseFloat(it && it.qty) || 0), price:'', cur:'VND' };
  }).filter(function(l){ return l.qty > 0 || l.code; });
  var rid = tfS_(p.rid).slice(0, 80), id = tfS_(p['case']);
  var lock = LockService.getScriptLock(); if(!lock.tryLock(25000)) return { ok:false, error:'Hệ thống đang bận — thử lại sau ít giây.' };
  try{
    var R = dmRows_(), prev = null, rev = 1;
    if(rid){ var hit = R.filter(function(o){ return o.rid === rid; })[0]; if(hit) return { ok:true, dup:true, rec:dmOut_(hit), cols:DM.COLS }; }
    if(jn && !id) id = dmSameNo_(R, p);                                       /* gói này đã đánh giá / đang theo dõi ⇒ ghi tiếp vào đúng cơ hội đó */
    if(id){
      R.forEach(function(o){ if(o.id === id){ rev = Math.max(rev, o.rev + 1); if(!prev || o.rev >= prev.rev) prev = o; } });
      if(!prev) return { ok:false, error:'Không tìm thấy cơ hội ' + id + ' — tải lại rồi thử lại.' };
    } else if(!jn && tfS_(p.force) !== '1'){
      /* chống tạo trùng: cùng cơ sở (mã cơ sở hoặc tên + tỉnh) còn cơ hội đang mở */
      var key = fuNk_(hosp) + '|' + fuPk_(p.prov), cur = {};
      R.forEach(function(o){ if(!cur[o.id] || o.rev >= cur[o.id].rev) cur[o.id] = o; });
      var dup = Object.keys(cur).map(function(k){ return cur[k]; }).filter(function(o){
        return !o.del && DM.OPEN.indexOf(o.stage) >= 0 && ((tfS_(p.fid) && tfS_(o.x.fid) === tfS_(p.fid)) || fuNk_(o.acc) + '|' + fuPk_(o.prov) === key); })[0];
      if(dup) return { ok:false, code:'DUP', error:'Cơ sở này đã có cơ hội đang theo dõi.', 'case':dmOut_(dup), cols:DM.COLS };
    }
    var ps = prev ? +prev.stage || 0 : 0;
    if(jn && ps >= 6 && ps <= 8) return { ok:false, code:'HAS_RESULT', error:'Gói này đã có kết quả ("' + OPP.STG_VI[ps] + '"), không cập nhật tham dự được nữa.' };
    if(jn === 'yes' && !(parseInt(p.stage, 10) > 0) && ps >= 1 && ps <= 5) stage = ps;
    /* 01/12/2026 (người dùng): Đang dự thầu (5) · Đã trúng (7) · Trượt (8) chỉ do hệ thống tự cập nhật (MMH_TenderAuto.gs) */
    if([5, 7, 8].indexOf(stage) >= 0 && stage !== (prev ? +prev.stage || 0 : 0) && !(stage === 5 && /^IB\d{8,}/i.test(tfS_(p.tbmt).replace(/\s+/g, ''))))
      return { ok:false, code:'AUTO_STAGE', error:'Giai đoạn này do hệ thống tự cập nhật khi có thông báo mời thầu / mở thầu / kết quả. Nhập số TBMT (nếu có) để hệ thống khớp nhanh hơn.' };
    if(stage === 6 && prev && +prev.stage >= 1 && +prev.stage <= 5)   /* 05/12/2026 — bước "Duy trì" chỉ sau kết quả trúng thầu */
      return { ok:false, code:'KEEP_STAGE', error:'Bước "Duy trì" mở sau khi gói có kết quả trúng thầu. Gói này đang ở bước "' + OPP.STG_VI[+prev.stage] + '".' };
    if(!id) id = 'OP' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyMMdd') + '-' + Utilities.getUuid().slice(0, 6).toUpperCase();
    if(jn && prev) lines = prev.lines || [];                                    /* cập nhật tham dự: giữ sản phẩm, giá trị đã nhập */
    var pic = prev ? prev.pic : me.pic, usd = jn && prev ? prev.usd : Math.round(oppUsd_(lines) * 100) / 100;
    var px = prev ? prev.x : {}, jo = dmJoin_(stage, jn ? DM.JOIN[jn] : tfS_(px.join), jn ? p.why : px.why), x = { fid:tfS_(p.fid).slice(0, 60) || tfS_(px.fid), addr:tfS_(p.addr).slice(0, 300) || tfS_(px.addr), pkg:tfS_(p.pkg).slice(0, 300),
      tbmt:tfS_(p.tbmt).slice(0, 80), ptype:tfS_(p.ptype).slice(0, 120), ll:tfS_(p.ll).slice(0, 40) || tfS_(px.ll), own:tfS_(p.own).slice(0, 40) || tfS_(px.own), src:tfS_(p.src).slice(0, 40) || 'Tender Map',
      start:/^20\d\d-(0[1-9]|1[0-2])$/.test(tfS_(p.start)) ? tfS_(p.start) : tfS_(px.start), dur:Math.max(0, Math.min(120, parseInt(p.dur, 10) || 0)) || +px.dur || 0 };
    if(jo[0]){ x.join = jo[0]; x.why = jo[1].slice(0, 200); }
    var jno = tfS_(jn && p.jno) || tfS_(px.jno), jk = dmJk_(jn && p.jk ? p.jk : px.jk).join(','); if(jno) x.jno = jno.slice(0, 40); if(jk) x.jk = jk;
    if(jn){ x.pkg = x.pkg || tfS_(px.pkg); x.ptype = x.ptype || tfS_(px.ptype); if(!/^IB\d{8,}/i.test(x.tbmt.replace(/\s+/g, ''))) x.tbmt = tfS_(px.tbmt); }
    var txt = lines.map(function(l){ return (l.code || DM.KN[l.g]) + ' ' + l.qty; }).join('; ');
    var note = tfS_(p.note);
    if(jn && prev) note = [note.slice(0, 1000), tfS_(prev.note)].filter(function(t, i, a){ return t && a.indexOf(t) === i; }).join(' | ');
    if(x.tbmt && note.indexOf(x.tbmt) < 0) note = (note ? note + '\n' : '') + 'TBMT ' + x.tbmt;            /* Theo dõi thầu tự cập nhật (MMH_TenderAuto) đọc số TBMT trong Tình hình */
    var kind = stage >= 11 ? 'Mua sắm' : 'Thầu';
    var row = [new Date(), id, rev, pic, me.mail || '', prev ? prev.code : '', hosp, tfS_(p.prov).slice(0, 80) || (prev ? prev.prov : ''), kind, stage, OPP.STG_VI[stage], txt.slice(0, 2000), usd,
      tfIso_(p.due) || (jn && prev ? prev.due : '') || '', fuTxt_(note, 2000), JSON.stringify(lines), rid, '', JSON.stringify(x)];
    var s = dmSheet_(); s.getRange(s.getLastRow() + 1, 1, 1, row.length).setValues([row]);
    var o = { at:Utilities.formatDate(row[0], 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'), id:id, rev:rev, pic:pic, mail:row[4], code:row[5], acc:hosp, prov:row[7], stage:stage, stageName:row[10],
      usd:usd, due:row[13], note:note, lines:lines, rid:rid, x:x };
    return { ok:true, rec:dmOut_(o), cols:DM.COLS };
  } finally { lock.releaseLock(); }
}

/* cơ hội có cùng số (TBMT hoặc số KHLCNT đã đánh giá) ở cùng cơ sở ⇒ ID */
function dmSameNo_(R, p){
  var n = function(v){ return tfS_(v).replace(/\s+/g, '').toUpperCase().replace(/-\d{1,2}$/, ''); }, no = n(p.jno || p.tbmt), cur = {}, hit = '', hk = fuNk_(p.hosp);
  if(!/^[A-Z]{2}\d{8,}$/.test(no)) return '';
  R.forEach(function(o){ if(!cur[o.id] || o.rev >= cur[o.id].rev) cur[o.id] = o; });
  Object.keys(cur).forEach(function(k){ var o = cur[k], x = o.x || {};
    if(!o.del && (n(x.tbmt) === no || n(x.jno) === no) && ((tfS_(p.fid) && tfS_(x.fid) === tfS_(p.fid)) || fuNk_(o.acc) === hk)) hit = k; });
  return hit;
}

/* ═════════ điều phối (Mã.gs ▸ /^fu[A-Z]/) ═════════ */
function dmRoute_(a, p){
  try{
    if(a === 'fuList') return dmList_(p);
    if(a === 'fuSave'){ var sv = dmSave_(p); if(sv && sv.ok && !sv.dup && sv.rec && typeof flwTouch_ === 'function'){ try{ flwTouch_(sv.rec); }catch(e){} } return sv; }
    if(/^fuFlw/.test(a)) return flwRoute_(a, p);   /* MMH_FollowList.gs — bảng Follow up thầu (Google Sheet) */
    if(a === 'fuVisits') return fuVisits_(p);
    if(a === 'fuVisitLog') return fuVisitLog_(p);
    if(a === 'fuLocSave') return fuLocSave_(p);
    if(a === 'fuCrm') return fuCrm_(p);
    if(a === 'fuFcList'){ var m = fuMe_(p); if(m.err) return { ok:false, code:'AUTH', error:m.err }; return { ok:true, v:DM.VER, team:'dental', cols:[], rows:[], stages:[], prices:{}, priv:[], lists:{}, sync:{} }; }
    if(a === 'fuNews'){ var m2 = fuMe_(p); if(m2.err) return { ok:false, code:'AUTH', error:m2.err }; return { ok:true, v:DM.VER, team:'dental', cols:[], rows:[], base:'', last:'' }; }
    if(a === 'fuRevSum') return dmRevSum_(p);   /* 05/12/2026: cơ hội Sales đang mở cho email / Tender Map (chỉ đọc, khoá file) */
    if(a === 'fuMeta') return { ok:true, v:DM.VER, team:'dental', stages:OPP.STG_VI, kinds:DM.KINDS, kn:DM.KN };
  }catch(e){ return { ok:false, error:String(e && e.message || e) }; }
  return null;
}

/* ═════════ fuRevSum (05/12/2026, người dùng: email tổng hợp luôn có "doanh số kỳ vọng do Sales cập nhật") ═════════
   khoá = 8 ký tự cuối ID Sheet CRM Dental (như tauRun). CHỈ ĐỌC: lần cập nhật MỚI NHẤT của mỗi cơ hội còn mở (bước 1–5 · 11–14, chưa xoá)
   ⇒ [id, pic, stage, usd, at, lines [g, qty]] + sửa trong 7 ngày (week). Bộ dựng kho thị trường quy SL nhóm ⇒ doanh số (giá TB MMH → NPP theo nhóm). */
function dmRevSum_(p){
  var real = (typeof ssReal_ === 'function') ? ssReal_() : ss();
  if(!(tfS_(p.key) && tfS_(p.key) === String(real.getId()).slice(-8))){ var me = fuMe_(p); if(me.err || !me.admin) return { ok:false, code:'KEY', error:'Sai khoá.' }; }
  var R = dmRows_(), cur = {}, dead = {}, since = Date.now() - 7 * 864e5;
  R.forEach(function(o){ if(o.del) dead[o.id] = 1; if(!cur[o.id] || o.rev >= cur[o.id].rev) cur[o.id] = o; });
  var rows = Object.keys(cur).filter(function(id){ return !dead[id] && DM.OPEN.indexOf(cur[id].stage) >= 0; }).map(function(id){ var o = cur[id];
    var at = Date.parse(String(o.at || '').replace(' ', 'T') + '+07:00');
    return [id, o.pic, o.stage, Math.round((o.usd || 0) * 100) / 100, o.at, (o.lines || []).map(function(l){ return [dmKind_(l.g), +l.qty || 0]; }), at && at >= since ? 1 : 0, o.acc, o.prov]; });
  var cut = Utilities.formatDate(new Date(Date.now() - 365 * 864e5), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'), join = [];
  Object.keys(cur).forEach(function(id){ var o = cur[id], x = o.x || {}, j = dmJoin_(o.stage, tfS_(x.join), x.why); if(dead[id] || !j[0] || String(o.at) < cut || (!x.join && /^tau\|/.test(o.rid))) return;
    var ks = (o.lines || []).map(function(l){ return dmKind_(l.g); }).concat(dmJk_(x.jk));
    ks.forEach(function(k, i){ if(ks.indexOf(k) === i) join.push([tfS_(x.jno) || tfS_(x.tbmt), o.acc, o.prov, k, o.stage === 10 ? 'no' : 'yes', j[1], o.pic, String(o.at).slice(0, 10)]); }); });
  return { ok:true, v:DM.VER, cols:['id', 'pic', 'stage', 'usd', 'at', 'lines', 'week', 'acc', 'prov'], rows:rows, kn:DM.KN, join:join };
}
