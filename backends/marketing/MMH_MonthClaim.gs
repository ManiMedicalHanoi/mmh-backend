/* ══════════════ MMH_MonthClaim.gs — v1.0 (18/12/2026, người dùng yêu cầu) ══════════════
 * BÁO CÁO THÁNG ▸ Key task "yyyyMM_Claim" (khiếu nại chất lượng sản phẩm) TỰ TỔNG HỢP từ hệ thống Claim (Training Hub ▸ RH_Claim.gs ▸ clmMonth):
 *   số khiếu nại mới / đã đóng / đang xử lý / quá hạn, phân luồng (Chất lượng · RA MMH · Giao hàng (MMH Sale Support)), từng hồ sơ: khách hàng, sản phẩm, hiện tượng, mức độ, tình trạng,
 *   phương án; kế hoạch tháng sau = hồ sơ còn mở. Ghi vào ô Nội dung (cột G) của mục tháng ở sheet MONTH (Type "Product-Claim", PIC Giang).
 *   Tháng hiện tại + tháng trước (đến ngày 10 — kịp báo cáo tháng nội bộ; không gửi MANI HQ). Chưa có mục ⇒ tự thêm (chỉ khi tháng có hồ sơ).
 *   KHÔNG ghi đè chữ tự gõ: chỉ ghi khi ô trống hoặc dòng đầu có dấu "tự động từ hệ thống Claim".
 * Chạy: warmCache (10 phút / lần, 6h–21h) ⇒ mclTick_ ≤ 1 lần / 20 phút ⇒ nội dung đổi theo back end Claim.
 * Gọi tay: workflow Kiểm tra ▸ ping "marketing?action=mclMonth&key=<8 ký tự cuối SS_ID>&op=dry|run|status[&m=yyyyMM]&full=1"
 */
var MCL = { PIC: 'Giang', TYPE: 'Product-Claim', TYPE_FB: 'Product-Data organization', RE: /claim|khiếu nại/i, MARK: 'tự động từ hệ thống Claim', EVERY_MIN: 20 };

function mclPrev_(m){ var y = +m.slice(0, 4), mo = +m.slice(4, 6) - 1; if(mo < 1){ mo = 12; y--; } return y + ('0' + mo).slice(-2); }
function mclFetch_(m){
  var r = UrlFetchApp.fetch(MTN.TRAIN_URL + '?action=clmMonth&rhKey=' + encodeURIComponent(MTN.RH_KEY) + '&m=' + m + '&save=1&_ts=' + Date.now(), { muteHttpExceptions: true, followRedirects: true });
  var t = r.getContentText(), j = null;
  try{ j = JSON.parse(t); }catch(e){ throw new Error('Training Hub trả về không phải JSON (' + r.getResponseCode() + '): ' + t.slice(0, 120)); }
  if(!j || !j.ok) throw new Error('Training Hub: ' + ((j && (j.error || j.message)) || 'lỗi không rõ'));
  return j;
}
function mclFind_(sh, m){
  var last = sh.getLastRow(); if(last < MONTHLY_DATA_ROW) return null;
  var v = sh.getRange(MONTHLY_DATA_ROW, 2, last - MONTHLY_DATA_ROW + 1, 7).getValues();
  for(var i = v.length - 1; i >= 0; i--){
    var mo = String(v[i][2] || '').replace(/[^0-9]/g, '').slice(0, 6);
    if(mo === m && String(v[i][6] || '').trim().toLowerCase() === MCL.PIC.toLowerCase() && (MCL.RE.test(String(v[i][3] || '')) || MCL.RE.test(String(v[i][4] || ''))))
      return { row: MONTHLY_DATA_ROW + i, text: String(v[i][5] || '') };
  }
  return null;
}
function mclAuto_(s){ s = String(s || '').trim(); return !s || s.split('\n')[0].indexOf(MCL.MARK) >= 0; }
function mclBody_(s){ s = String(s || ''); return s.indexOf(MCL.MARK) >= 0 ? s.slice(s.indexOf('\n') + 1).trim() : s.trim(); }

function mclRun_(o){
  o = o || {};
  var now = new Date(), cur = mtnYm_(now), day = +Utilities.formatDate(now, mtnTz_(), 'd');
  var months = o.m ? [String(o.m).replace(/\D/g, '').slice(0, 6)] : (day <= 10 ? [mclPrev_(cur), cur] : [cur]);
  var res = { ok: true, dry: !!o.dry, at: Utilities.formatDate(now, mtnTz_(), 'dd/MM/yyyy HH:mm'), months: [] }, plan = [];
  months.forEach(function(m){ try{ plan.push({ m: m, j: mclFetch_(m) }); }catch(e){ res.months.push({ m: m, error: String(e && e.message || e) }); } });
  if(!plan.length) return res;
  var lock = LockService.getScriptLock();
  if(!o.dry && !lock.tryLock(20000)){ res.ok = false; res.error = 'Máy chủ đang bận (khoá ghi)'; return res; }
  var wrote = 0;
  try{
    var sh = shMonthly(); if(!sh) return { ok: false, error: 'Không thấy sheet MONTH' };
    plan.forEach(function(x){
      var m = x.m, j = x.j, body = String(j.text || '').trim();
      var text = 'Cập nhật ' + Utilities.formatDate(now, mtnTz_(), 'dd/MM HH:mm') + ' · ' + MCL.MARK + '\n\n' + body;
      var hit = mclFind_(sh, m), info = { m: m, counts: j.counts, row: hit ? hit.row : 0 };
      if(o.full) info.text = text;
      if(hit){
        if(!mclAuto_(hit.text)) info.act = 'manual';
        else if(mclBody_(hit.text) === body) info.act = 'same';
        else { info.act = 'update'; if(!o.dry){ sh.getRange(hit.row, 7).setValue(text); wrote++; } }
      } else if(j.counts && j.counts.total){
        info.act = 'add';
        if(!o.dry){
          var row = Math.max(sh.getLastRow() + 1, MONTHLY_DATA_ROW), vals = [mtnFy_(m), m, MCL.TYPE, m + '_Claim · Khiếu nại chất lượng sản phẩm', text, MCL.PIC];
          try{ sh.getRange(row, 3, 1, 6).setValues([vals]); }
          catch(e){ vals[2] = MCL.TYPE_FB; sh.getRange(row, 3, 1, 6).setValues([vals]); info.typeFb = String(e && e.message || e); }
          info.row = row; wrote++;
        }
      } else info.act = 'skip';
      res.months.push(info);
    });
    if(wrote){ SpreadsheetApp.flush(); touchVersion(); }
  } finally { if(!o.dry) lock.releaseLock(); }
  res.wrote = wrote;
  PropertiesService.getScriptProperties().setProperty('MCL_LAST', JSON.stringify({ at: res.at, wrote: wrote, months: res.months.map(function(x){ return x.m + ':' + (x.act || x.error); }) }));
  return res;
}
function mclTick_(){
  var P = PropertiesService.getScriptProperties(), at = +P.getProperty('MCL_AT') || 0;
  if(Date.now() - at < MCL.EVERY_MIN * 60000) return;
  P.setProperty('MCL_AT', String(Date.now()));
  try{ mclRun_({}); }catch(e){ try{ P.setProperty('MCL_ERR', String(e && e.message || e)); }catch(_e){} }
}
function mclMonth_(p){
  if(String(p.key || '') !== String(SS_ID).slice(-8)) return { ok: false, error: 'key' };
  var op = String(p.op || 'dry');
  if(op === 'status'){ var P = PropertiesService.getScriptProperties(); return { ok: true, last: P.getProperty('MCL_LAST') || '', err: P.getProperty('MCL_ERR') || '' }; }
  return mclRun_({ dry: op !== 'run', m: p.m, full: true });
}
