/* MMH_NaCare.gs v1.0 (29/12/2026, người dùng yêu cầu) — MỞ MỚI ĐỊA BÀN / SKU MỚI: LỊCH SỬ CHĂM SÓC KHÁCH. File GIỐNG HỆT ở 5 backend CRM.
   Tính MỌI loại hoạt động trên báo cáo tuần (Visiting, Telephone, Email, Message, Event… theo cột Type action), không riêng Visiting.
   Luật giữ nguyên: hoạt động của chính PIC của case, đúng account, chưa huỷ, ngày bắt đầu ≤ ngày ghi nhận (đơn đầu tiên / NPP xác nhận).
   Trả thêm: by = số lượt từng loại · after = số hoạt động ghi SAU ngày ghi nhận (không tính, nhưng phải nói rõ cho Sales biết lý do).
   App CRM (khối v426-js) dùng cùng luật — sửa 1 nơi xem nơi kia. */
function naWeeklyProof_(pic, account, until, src){
  var key = naNorm_(account), me = naNorm_(pic), rows = [], out = { n:0, last:'', list:[], by:{}, after:0, until:until || '' };
  if(!key) return out;
  try{
    (src || NA_ENV.weekly()).forEach(function(w){
      if(naNorm_(w.pic) !== me || naNorm_(w.acc) !== key || /cancel/i.test(w.status)) return;
      var d = naIso_(w.start); if(!d) return;
      if(until && d > until){ out.after++; return; }
      var a = naS_(w.action) || naL_('Khác', 'Other');
      out.by[a] = (out.by[a] || 0) + 1;
      rows.push({ d:d, a:a, s:w.status || '', r:String(w.result || '').slice(0, 140) });
    });
  }catch(e){}
  rows.sort(function(a, b){ return a.d < b.d ? 1 : -1; });
  out.n = rows.length; out.last = rows.length ? rows[0].d : ''; out.list = rows.slice(0, 8);
  return out;
}
/* Chữ "Chưa có" / "No visit" ở đầu câu là dấu app nhận ra điều kiện này CHƯA đạt — đổi chữ thì sửa cả app (naChecks). */
function naWeeklyText_(w){
  if(!w || !w.n){
    if(w && w.after) return naL_('Chưa có hoạt động nào tới ngày ' + w.until + ' (' + w.after + ' hoạt động ghi sau ngày này)', 'No visit, call or message up to ' + w.until + ' (' + w.after + ' logged after this date)');
    return naL_('Chưa có hoạt động nào trên báo cáo tuần', 'No visit, call or message in the weekly report yet');
  }
  var by = Object.keys(w.by || {}).sort(function(a, b){ return w.by[b] - w.by[a]; }).map(function(k){ return k + ' ' + w.by[k]; }).join(', ');
  return naL_(w.n + ' hoạt động trên báo cáo tuần', w.n + (w.n > 1 ? ' activities' : ' activity') + ' in the weekly report') + (by ? ' (' + by + ')' : '') + naL_(' · gần nhất ', ' · last ') + w.last;
}
/* câu báo thiếu khi gửi xác nhận */
function naCareMiss_(w){
  return naL_('Lịch sử chăm sóc account trên Báo cáo tuần (gặp, gọi điện, email, nhắn tin… đều được tính', 'Care history in the weekly report (visit, call, e-mail, message all count') +
    (w && w.after ? naL_('; đang có ' + w.after + ' hoạt động nhưng ghi sau ngày ghi nhận ' + w.until, '; ' + w.after + ' logged, but after the recorded date ' + w.until) : naL_('; chưa có hoạt động nào tới ngày ghi nhận', '; none up to the recorded date')) + ')';
}
/* ?action=naCareDiag&key=<8 ký tự cuối ID Sheet> — CHỈ ĐỌC, chỉ số đếm (nhật ký GitHub công khai): không tên khách, không tên PIC */
function naCareDiag_(p){
  var id = String(NA_ENV.ss().getId()).slice(-8); if(!p || String(p.key || '') !== id) return { ok:false, code:'KEY', error:'key?' };
  var W = NA_ENV.weekly(), types = {}, st = {};
  W.forEach(function(w){ var a = naS_(w.action) || '(trống)'; types[a] = (types[a] || 0) + 1; });
  naReadAll_().forEach(function(o){
    var x = naWeeklyProof_(o.pic, o.account, o.orderDate, W), k = naNorm_(o.account), g = st[o.status] = st[o.status] || { case_:0, coLichSu:0, chiLoaiKhacVisiting:0, chiSauNgay:0, chiDongNghiep:0, khongCo:0 };
    g.case_++;
    if(x.n){ g.coLichSu++; if(!Object.keys(x.by).some(function(a){ return /visit/i.test(a); })) g.chiLoaiKhacVisiting++; }
    else if(x.after) g.chiSauNgay++;
    else if(W.some(function(w){ return naNorm_(w.acc) === k && !/cancel/i.test(w.status); })) g.chiDongNghiep++;
    else g.khongCo++;
  });
  return { ok:true, v:'1.0', dong:W.length, loai:types, case_:st };
}
