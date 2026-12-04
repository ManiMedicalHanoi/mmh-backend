/* ══════════════ MMH_MonthTrain.gs — v1.0 (04/12/2026, người dùng yêu cầu) ══════════════
 * BÁO CÁO THÁNG ▸ mục ĐÀO TẠO của Giang TỰ TỔNG HỢP từ Training Master.
 *   Training Hub ▸ rhMonthTrain (RH_MonthTrain.gs) trả bản tổng hợp mọi buổi đào tạo của tháng (mọi trainer):
 *   I. Đào tạo nội bộ (Sản phẩm · Kỹ năng · SOP · Compliance) · II. Đào tạo NPP / đại lý / đối tác · III. Coaching ·
 *   mỗi buổi: ngày, chủ đề, trainer, đối tượng, mục tiêu, kết quả (không có ⇒ chỉ mục tiêu); buổi Plan ghi "[Kế hoạch]".
 *   ⇒ ghi vào ô Nội dung (cột G) của mục tháng "yyyyMM_Training" (Type "Product-Training & Presentation", PIC Giang) ở sheet MONTH.
 *   Tháng hiện tại + tháng sau (tháng sau = phần "Kế hoạch" của báo cáo tháng). Chưa có mục ⇒ tự thêm
 *   (tháng sau chỉ khi đã có buổi trên Training Master).
 *   KHÔNG ghi đè chữ tự gõ: chỉ ghi khi ô trống hoặc dòng đầu có dấu "tự động từ Training Master"
 *   (muốn tự sửa tay ⇒ xoá dòng đầu đó, hệ thống sẽ không ghi nữa).
 * Chạy: warmCache (10 phút / lần, 6h–21h) ⇒ mtnTick_ ≤ 1 lần / 60 phút.
 * Gọi tay: workflow Kiểm tra ▸ ping "marketing?action=mtnTrain&key=<8 ký tự cuối SS_ID>&op=dry|run|dataorg[&m=yyyyMM]&full=1"
 *   · dry  : xem trước (không ghi) · run : ghi ngay · dataorg : ghi nội dung "202612 Data organization" (1 lần, chỉ khi ô trống)
 */
var MTN = {
  PIC: 'Giang',
  TYPE: 'Product-Training & Presentation',
  TYPE_RE: /training/i,
  MARK: 'tự động từ Training Master',
  TRAIN_URL: 'https://script.google.com/macros/s/AKfycbwsX4cQEoH4LNlmcNfe8qWIM9K6EiDEXy7PjhP9bHY2citL6xHn5L1unsAlQJHyL9EP/exec',
  RH_KEY: 'mmh-rh-training-2026',
  EVERY_MIN: 60,
  /* Kế hoạch tháng 12/2026 — Data organization (người dùng giao 04/12/2026, không có nguồn tự động) */
  DATAORG: { m: '202612', re: /data\s*organi[sz]ation/i, title: '202612 Data organization', type: 'Product-Data organization',
    text: [
      '1. Training Hub: https://manimedicalhanoi.github.io/Training-Hub/',
      '- Mục tiêu: Hoàn thiện nền tảng và các chức năng của Training Hub',
      '- Bắt đầu xây dựng tuyến bài học bằng video đào tạo: giải phẫu ⇒ bệnh học ⇒ kiến thức sản phẩm',
      '',
      '2. Hệ thống dữ liệu trên Google Drive:',
      '- Mục tiêu: Khu trú dữ liệu, chuyển về cấu trúc thư mục mới'
    ].join('\n') }
};

function mtnTz_(){ return Session.getScriptTimeZone() || 'Asia/Ho_Chi_Minh'; }
function mtnYm_(d){ return Utilities.formatDate(d, mtnTz_(), 'yyyyMM'); }
function mtnNext_(m){ var y = +m.slice(0, 4), mo = +m.slice(4, 6) + 1; if(mo > 12){ mo = 1; y++; } return y + ('0' + mo).slice(-2); }
function mtnFy_(m){ var y = +m.slice(0, 4), mo = +m.slice(4, 6); return 'FY' + (y - 1958 - (mo >= 9 ? 0 : 1)); }

function mtnFetch_(m){
  var r = UrlFetchApp.fetch(MTN.TRAIN_URL + '?action=rhMonthTrain&rhKey=' + encodeURIComponent(MTN.RH_KEY) + '&m=' + m + '&_ts=' + Date.now(),
                            { muteHttpExceptions: true, followRedirects: true });
  var t = r.getContentText(), j = null;
  try{ j = JSON.parse(t); }catch(e){ throw new Error('Training Hub trả về không phải JSON (' + r.getResponseCode() + '): ' + t.slice(0, 120)); }
  if(!j || !j.ok) throw new Error('Training Hub: ' + ((j && (j.error || j.message)) || 'lỗi không rõ'));
  return j;
}
/** Dòng của PIC + tháng + loại (đọc B..H) */
function mtnFind_(sh, m, re){
  var last = sh.getLastRow(); if(last < MONTHLY_DATA_ROW) return null;
  var v = sh.getRange(MONTHLY_DATA_ROW, 2, last - MONTHLY_DATA_ROW + 1, 7).getValues();
  for(var i = v.length - 1; i >= 0; i--){
    var mo = String(v[i][2] || '').replace(/[^0-9]/g, '').slice(0, 6);
    if(mo === m && String(v[i][6] || '').trim().toLowerCase() === MTN.PIC.toLowerCase() && (re.test(String(v[i][3] || '')) || re.test(String(v[i][4] || ''))))
      return { row: MONTHLY_DATA_ROW + i, text: String(v[i][5] || '') };
  }
  return null;
}
function mtnBody_(s){ s = String(s || ''); return s.indexOf(MTN.MARK) >= 0 ? s.slice(s.indexOf('\n') + 1).trim() : s.trim(); }
function mtnAuto_(s){ s = String(s || '').trim(); return !s || s.split('\n')[0].indexOf(MTN.MARK) >= 0; }

function mtnRun_(o){
  o = o || {};
  var now = new Date(), cur = mtnYm_(now), months = o.m ? [String(o.m).replace(/\D/g, '').slice(0, 6)] : [cur, mtnNext_(cur)];
  var res = { ok: true, dry: !!o.dry, at: Utilities.formatDate(now, mtnTz_(), 'dd/MM/yyyy HH:mm'), months: [] }, plan = [];
  /* đọc Training Hub TRƯỚC (ngoài khoá ghi) */
  months.forEach(function(m){
    try{ var j = mtnFetch_(m); plan.push({ m: m, j: j }); }
    catch(e){ res.months.push({ m: m, error: String(e && e.message || e) }); }
  });
  if(!plan.length) return res;
  var lock = LockService.getScriptLock();
  if(!o.dry && !lock.tryLock(20000)){ res.ok = false; res.error = 'Máy chủ đang bận (khoá ghi)'; return res; }
  var wrote = 0;
  try{
    var sh = shMonthly(); if(!sh) return { ok: false, error: 'Không thấy sheet MONTH' };
    plan.forEach(function(x){
      var m = x.m, j = x.j, body = String(j.text || '').trim();
      var text = 'Cập nhật ' + Utilities.formatDate(now, mtnTz_(), 'dd/MM') + ' · ' + MTN.MARK + '\n\n' + body;
      var hit = mtnFind_(sh, m, MTN.TYPE_RE), info = { m: m, counts: j.counts, row: hit ? hit.row : 0 };
      if(o.full) info.text = text;
      if(hit){
        if(!mtnAuto_(hit.text)) info.act = 'manual';                         // chữ tự gõ ⇒ không ghi đè
        else if(mtnBody_(hit.text) === body) info.act = 'same';
        else { info.act = 'update'; if(!o.dry){ sh.getRange(hit.row, 7).setValue(text); wrote++; } }
      } else if(m === cur || (j.counts && j.counts.total)){
        info.act = 'add';
        if(!o.dry){
          var row = Math.max(sh.getLastRow() + 1, MONTHLY_DATA_ROW);
          sh.getRange(row, 3, 1, 6).setValues([[mtnFy_(m), m, MTN.TYPE, m + '_Training', text, MTN.PIC]]);
          info.row = row; wrote++;
        }
      } else info.act = 'skip';
      res.months.push(info);
    });
    if(wrote){ SpreadsheetApp.flush(); touchVersion(); }
  } finally { if(!o.dry) lock.releaseLock(); }
  res.wrote = wrote;
  PropertiesService.getScriptProperties().setProperty('MTN_LAST', JSON.stringify({ at: res.at, wrote: wrote, months: res.months.map(function(x){ return x.m + ':' + (x.act || x.error); }) }));
  return res;
}
/** warmCache: ≤ 1 lần / 60 phút */
function mtnTick_(){
  var P = PropertiesService.getScriptProperties(), at = +P.getProperty('MTN_AT') || 0;
  if(Date.now() - at < MTN.EVERY_MIN * 60000) return;
  P.setProperty('MTN_AT', String(Date.now()));
  try{ mtnRun_({}); }catch(e){ try{ P.setProperty('MTN_ERR', String(e && e.message || e)); }catch(_e){} }
}
function mtnDataOrg_(dry){
  var D = MTN.DATAORG, sh = shMonthly(); if(!sh) return { ok: false, error: 'Không thấy sheet MONTH' };
  var hit = mtnFind_(sh, D.m, D.re), out = { ok: true, row: hit ? hit.row : 0, text: D.text };
  if(hit && String(hit.text).trim()){ out.act = 'manual'; out.current = hit.text; return out; }
  out.act = hit ? 'fill' : 'add';
  if(dry) return out;
  var lock = LockService.getScriptLock(); if(!lock.tryLock(20000)) return { ok: false, error: 'Máy chủ đang bận (khoá ghi)' };
  try{
    if(hit) sh.getRange(hit.row, 7).setValue(D.text);
    else { var row = Math.max(sh.getLastRow() + 1, MONTHLY_DATA_ROW); sh.getRange(row, 3, 1, 6).setValues([[mtnFy_(D.m), D.m, D.type, D.title, D.text, MTN.PIC]]); out.row = row; }
    SpreadsheetApp.flush(); touchVersion();
  } finally { lock.releaseLock(); }
  return out;
}
function mtnTrain_(p){
  if(String(p.key || '') !== String(SS_ID).slice(-8)) return { ok: false, error: 'key' };
  var op = String(p.op || 'dry');
  if(op === 'dataorg') return mtnDataOrg_(false);
  if(op === 'dataorgdry') return mtnDataOrg_(true);
  if(op === 'status'){ var P = PropertiesService.getScriptProperties(); return { ok: true, last: P.getProperty('MTN_LAST') || '', err: P.getProperty('MTN_ERR') || '' }; }
  return mtnRun_({ dry: op !== 'run', m: p.m, full: true });
}
