/* ════════════════════════════════════════════════════════════════════
   MMH_FcRevSum.gs v1.4 (05/12/2026, người dùng: "email tổng hợp lúc nào cũng phải ra phần số: doanh số chắc chắn · đang tham dự · kỳ vọng do Sales cập nhật
   · dung lượng thị trường còn lại — 1 thanh ngang nhiều màu; tuần này Sales đã cập nhật bao nhiêu doanh số kỳ vọng, sản phẩm gì, số lượng bao nhiêu")
   action fuRevSum {key = 8 ký tự cuối ID Sheet CRM Surgical | phiên Admin} — CHỈ ĐỌC sheet "Follow up by Account", CÙNG LUẬT với Tender Map (app ▸ FA.split, v36 / v43):
     won  = ① Existing trong FY (nw = phần hợp đồng bắt đầu trong FY)  ·  bid = gói NPP đang dự thầu (nếu trúng)
     exp  = Sales đã cập nhật bước làm việc (giai đoạn ở dự báo, hoặc cơ sở có gói Theo dõi thầu đang mở bước 1–4 / 11–14)
     no   = hợp đồng hết hạn trong FY mà Sales chưa cập nhật (② Duy trì / ③ Mở mới)
   + week = dòng Sales sửa trong 7 ngày (cột Lúc sửa / người sửa): số dòng, doanh số kỳ vọng, SL theo nhóm sản phẩm.
   Tiền: VND (giá MANI → NPP). Không ghi gì.
   ════════════════════════════════════════════════════════════════════ */
var FRS = { VER:'1.4', OUT:{ 'Trượt thầu':1, 'Không tham dự':1, 'Tạm dừng theo dõi':1, 'Không thành công':1, 'Dừng theo dõi':1 }, JCOLS:['no', 'hosp', 'prov', 'kind', 'join', 'why', 'pic', 'at'] };
/* part=join (28/12/2026): gói Sales đã đánh giá tham dự trong 12 tháng ⇒ bộ dựng kho thị trường bỏ gói "Không tham dự" khỏi nhóm Đã ra hồ sơ / Chưa ra hồ sơ */
function faJoinList_(){
  var cut = Utilities.formatDate(new Date(Date.now() - 365 * 864e5), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'), out = [];
  fuCases_().forEach(function(c){ if(!c.join || String(c.at) < cut || /^TEST/i.test(c.pic) || /^Hệ thống/.test(c.pic)) return;
    fuKindsOf_(c).forEach(function(k, i, a){ if(a.indexOf(k) === i) out.push([c.jno || c.tbmt || '', c.hosp, c.prov, k, c.stage === 10 ? 'no' : 'yes', c.why, c.pic, String(c.at).slice(0, 10)]); }); });
  return out;
}

function faRevSum_(p){
  if(!faKeyOk_(p)){ var me = fuMe_(p); if(me.err || !me.admin) return { ok:false, code:'AUTH', error:'Cần khoá file hoặc phiên Admin.' }; }
  if(tfS_(p.part) === 'join') return { ok:true, v:FRS.VER, cols:FRS.JCOLS, rows:faJoinList_() };
  var fy = faFy_(), sh = faSheet_(), rows = faRead_(sh).map(faDerive_);
  /* cơ sở có gói Theo dõi thầu đang mở (bước 1–4 kênh thầu · 11–14 tư nhân) */
  var H = {};
  try{ fuCases_().forEach(function(c){ if((c.stage >= 1 && c.stage <= 4) || (c.stage === 5 && c.join) || (c.stage >= 11 && c.stage <= 14)) H[fuNk_(c.hosp)] = 1; }); }catch(e){}
  var since = Date.now() - 7 * 864e5;
  var blank = function(){ return { won:0, nw:0, bid:0, exp:0, no:0, nExp:0, nNo:0, k:{}, q:{}, week:{ n:0, exp:0, q:{}, hosp:{} } }; };
  var all = blank(), pics = {};
  var det = [];   /* 14/12/2026: từng dòng kỳ vọng / chưa cập nhật / đang dự (Tender Result ▸ Hợp đồng: thống kê theo nhóm SP + địa bàn) */
  /* 22/12/2026 (người dùng: thống kê từng Sales = Existing Tender (từ FY trước · FY này: New chuyển từ hãng khác / Remaining) + Potential (Expected · Not Yet Updated)):
     từng hợp đồng đang tính + từng dòng đã trượt / dừng ⇒ bộ dựng kho thị trường tra lịch sử bệnh viện để tách New / Remaining và kiểm độ phủ.
     [nhóm, cơ sở, tỉnh, PIC, VND trong FY, 1 = bắt đầu trong FY này, số TBMT, tháng bắt đầu, tháng hết, giai đoạn] */
  var wonL = [], outL = [];
  function add(o, kind, f, v){ var x = o.k[kind] = o.k[kind] || { won:0, bid:0, exp:0, no:0 }; x[f] += v; o[f] += v; }
  rows.forEach(function(r){
    var kind = fcKind_(r.type), inc = /^Có/.test(faStr_(r.inFc)), stage = faStr_(r.stage);
    var g = r.kenh === 'Tư nhân' ? 'tn' : (stage === 'Đang dự thầu' && String(r.grp).charAt(0) !== '①') ? 'bid' : String(r.grp).charAt(0);
    if(stage && stage !== 'Đang dự thầu' && /file FY68/.test(faStr_(r.src)) && !/,(stage|join\d*),/.test(',' + faStr_(r.man) + ',')) stage = '';   /* giai đoạn điền sẵn từ file kế hoạch NPP — không tính */
    var targets = [all, pics[r.pic || '—'] = pics[r.pic || '—'] || blank()];
    /* 28/12/2026: dòng đã thay bằng gói Sales đang theo dõi / gói đã có dữ liệu thầu mới (stale) không cộng nữa — dòng ③ chỉ có SL hãng khác trước đây vẫn cộng ⇒ tính 2 lần */
    var expV = r.stale ? 0 : r.qty > 0 ? (inc ? (+r.valFy || 0) : 0) : (r.others && r.dur && r.n && r.price ? r.others / r.dur * r.n * r.price : 0);
    var tier = '';
    if(g === '①'){ if(inc) tier = 'won'; }
    else if(g === 'bid'){ if(+r.valFy) tier = 'bid'; }
    else if(!FRS.OUT[stage]){ tier = (stage && stage !== 'Đang dự thầu') || H[fuNk_(r.hosp)] ? 'exp' : 'no'; }
    var at = r.at instanceof Date ? r.at.getTime() : Date.parse(String(r.at || '').replace(' ', 'T'));
    var byS = faStr_(r.by), manual = faStr_(r.man) || /^S\|/.test(faStr_(r.id));
    if(tier && tier !== 'won'){ var dv = tier === 'bid' ? (+r.valFy || 0) : expV; if(dv) det.push([tier, kind, faStr_(r.hosp), faStr_(r.prov), faStr_(r.pic), Math.round(dv), stage, Math.round(r.qty > 0 ? (r.qtyFy || r.qty) : (r.others || 0)), r.kenh === 'Tư nhân' ? 1 : 0]); }
    var cell = function(v){ return [kind, faStr_(r.hosp), faStr_(r.prov), faStr_(r.pic), Math.round(v), fy.m0 && r.start && r.start >= fy.m0 ? 1 : 0, faStr_(r.tbmt), r.start ? fcMs_(r.start) : '', r.end ? fcMs_(r.end) : '', stage]; };
    if(tier === 'won') wonL.push(cell(+r.valFy || 0));
    else if(!tier && g !== '①' && FRS.OUT[stage]){ var oV = expV || (stage === 'Không tham dự' && !r.stale && r.qty > 0 ? +r.valFy || 0 : 0); if(oV) outL.push(cell(oV)); }
    targets.forEach(function(o){
      if(tier === 'won'){ add(o, kind, 'won', +r.valFy || 0); if(fy.m0 && r.start && r.start >= fy.m0) o.nw += +r.valFy || 0; }
      else if(tier === 'bid') add(o, kind, 'bid', +r.valFy || 0);
      else if(tier === 'exp' && expV){ add(o, kind, 'exp', expV); o.nExp++; o.q[kind] = (o.q[kind] || 0) + (r.qty > 0 ? (r.qtyFy || r.qty) : (r.others || 0)); }
      else if(tier === 'no' && expV){ add(o, kind, 'no', expV); o.nNo++; }
      /* Sales cập nhật trong 7 ngày (không tính lượt đồng bộ của hệ thống) */
      if(at && at >= since && manual && byS && !/^(Hệ thống|system)/i.test(byS) && tier === 'exp' && expV){
        o.week.n++; o.week.exp += expV; o.week.q[kind] = (o.week.q[kind] || 0) + (r.qty > 0 ? (r.qtyFy || r.qty) : (r.others || 0)); o.week.hosp[r.hosp] = 1;
      }
    });
  });
  function fin(o){
    ['won', 'nw', 'bid', 'exp', 'no'].forEach(function(k){ o[k] = Math.round(o[k]); });
    Object.keys(o.k).forEach(function(k){ var x = o.k[k]; Object.keys(x).forEach(function(f){ x[f] = Math.round(x[f]); }); });
    Object.keys(o.q).forEach(function(k){ o.q[k] = Math.round(o.q[k]); });
    o.week.exp = Math.round(o.week.exp); o.week.nHosp = Object.keys(o.week.hosp).length; delete o.week.hosp;
    Object.keys(o.week.q).forEach(function(k){ o.week.q[k] = Math.round(o.week.q[k]); });
    return o;
  }
  fin(all); Object.keys(pics).forEach(function(k){ fin(pics[k]); });
  return { ok:true, v:FRS.VER, cur:'VND', fy:'FY' + fy.fy, from:fy.from, to:fy.to, kinds:FC_KIND_NAME, all:all, pics:pics, n:rows.length, url:ss().getUrl() + '#gid=' + sh.getSheetId(), won:wonL, out:outL,
    det:{ cols:['tier', 'kind', 'hosp', 'prov', 'pic', 'vnd', 'stage', 'qty', 'tn'], rows:det } };
}
