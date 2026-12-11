/* ════════════════════════════════════════════════════════════════════
   MMH_VisitBot.gs v1.0 (11/12/2026, người dùng yêu cầu) — GIỐNG HỆT ở crm-surgical + crm-dental.
   Dữ liệu CHỈ ĐỌC cho bot tổng hợp đi địa bàn tuần / tháng (phiên Claude, tools/visit/*): action vbData {key = 8 ký tự cuối ID Sheet CRM}
     na  = mọi case Mở mới & SKU mới (bỏ nhật ký dài)
     fa  = Follow up by Account (chỉ crm-surgical: doanh số ước tính theo bệnh viện × mã) + rev = faRevSum_ (4 tầng doanh số theo PIC)
     opp = cơ hội thầu / mua sắm bản mới nhất (crm-dental, MMH_Opp.gs)
   Không ghi gì. Không trả SĐT / email.
   ════════════════════════════════════════════════════════════════════ */
function vbData_(p){
  if(String((p && p.key) || '') !== String(ssReal_().getId()).slice(-8)) return { ok:false, code:'AUTH', error:'Cần khoá file.' };
  var out = { ok:true, v:'1.0', team:(typeof TEAM === 'function' ? TEAM() : '') };
  try{
    out.na = naReadAll_().map(function(o){
      var x = {}; Object.keys(o).forEach(function(k){ if(/phone|email|mail/i.test(k)) return; var v = o[k];
        if(typeof v === 'string' && v.length > 600) v = v.slice(0, 600); x[k] = v; });
      return x;
    });
  }catch(e){ out.naErr = String(e && e.message || e); }
  if(typeof faRead_ === 'function' && typeof faSheet_ === 'function'){
    try{
      out.fa = faRead_(faSheet_()).map(faDerive_).map(function(r){
        return { pic:r.pic, kenh:r.kenh, grp:r.grp, npp:r.npp, hosp:r.hosp, prov:r.prov, tbmt:r.tbmt, kind:r.kind, type:r.type, code:r.code, qty:r.qty, dur:r.dur,
          start:r.start, end:r.end, price:r.price, n:r.n, qtyFy:r.qtyFy, valFy:r.valFy, inFc:r.inFc, stage:r.stage, prog:r.prog, chance:r.chance,
          brand:r.brand, note:String(r.note || '').slice(0, 200), due:r.due, others:r.others, at:r.at, by:r.by };
      });
      if(typeof faRevSum_ === 'function') out.rev = faRevSum_(p);
    }catch(e){ out.faErr = String(e && e.message || e); }
  }
  if(typeof oppRows_ === 'function'){
    try{ out.opp = oppLatest_(oppRows_()).filter(function(r){ return !r.del; }).map(function(r){ delete r.rid; delete r.del; return r; }); }
    catch(e){ out.oppErr = String(e && e.message || e); }
  }
  return out;
}
