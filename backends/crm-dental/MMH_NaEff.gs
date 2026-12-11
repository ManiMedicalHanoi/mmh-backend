/* ════════════════════════════════════════════════════════════════════════════════════════
   MMH_NaEff.gs — v1.0 (11/12/2026, người dùng yêu cầu) · GIỐNG HỆT NHAU ở crm-dental · crm-surgical · crm-eyeless · crm-thai · crm-thai-dental
   MỞ MỚI ĐỊA BÀN / SKU MỚI — HIỆU QUẢ & DOANH SỐ ƯỚC TÍNH (cột "Effectiveness (JSON)" của sheet NEW ACCOUNT & SKU):
     · Kênh: thầu (công lập) — bắt buộc ngày trúng thầu + hiệu lực gói (tháng), SL = SL cả hợp đồng · mua sắm tư nhân — SL dùng / tháng theo từng SKU.
     · Doanh số MMH ước tính (USD) trong FY hiện tại = Σ SL / tháng × giá MANI → NPP (theo mã nếu có bảng giá, không thì giá bán TB theo nhóm SP,
       file 5Y Sales Plan 11/2026) × số tháng từ tháng bắt đầu bán tới hết FY (tháng 8); thầu: không quá hiệu lực gói.
     · Bắt buộc trước khi gửi xác nhận: bối cảnh ngắn · hoạt động chính · người ảnh hưởng nhất (key stakeholder, chọn từ CBC) · yếu tố thành công then chốt.
   Bảng giá chỉ ở máy chủ (kho riêng tư) — app nhận qua action naEffMeta sau khi đăng nhập.
   ════════════════════════════════════════════════════════════════════════════════════════ */
var NAE = {
  VER: '1.0',
  RATE: 26000,                              /* tỷ giá cố định VND / USD (bảng giá theo mã của crm-surgical tính bằng VND) */
  /* [mã nhóm, tên VN, tên EN, giá USD / đơn vị, đơn vị VN, đơn vị EN] — giá bán TB MMH → NPP (5Y Sales Plan 202611, cột "Giá dùng ước tính thầu") */
  GROUPS: {
    dental: [
      ['311', 'Trâm K / Reamer (K-files, Reamers)', 'K-files / Reamers', 0.32, 'cái', 'pcs'],
      ['312', 'Trâm H (H-files)', 'H-files', 0.30, 'cái', 'pcs'],
      ['313', 'Trâm máy JIZAI', 'JIZAI NiTi files', 4.05, 'cái', 'pcs'],
      ['314', 'NRT (GPR, côn, paste carrier…)', 'NRT (GPR, points, paste carriers…)', 0.55, 'cái', 'pcs'],
      ['315', 'Trâm gai (Barbed broaches)', 'Barbed broaches', 0.24, 'cái', 'pcs'],
      ['316', 'Square broaches', 'Square broaches', 0.13, 'cái', 'pcs'],
      ['320', 'Mũi khoan kim cương DIA-BURS', 'DIA-BURS', 0.56, 'cái', 'pcs'],
      ['321', 'Peeso / Gates', 'Peeso / Gates drills', 0.63, 'cái', 'pcs'],
      ['322', 'Mũi khoan Carbide / Surgical burs', 'Carbide / Surgical burs', 2.21, 'cái', 'pcs'],
      ['328', 'Spreader / Plugger', 'Spreaders / Pluggers', 0.36, 'cái', 'pcs'],
      ['411', 'Chỉ khâu nha khoa', 'Dental sutures', 1.21, 'sợi', 'pcs'],
      ['5002', 'Composite', 'Composite', 9.25, 'tuýp', 'tubes'],
      ['5003', 'Tẩy trắng', 'Bleaching', 7.53, 'bộ', 'sets'],
      ['5004', 'Mani Bond', 'Mani Bond', 15.77, 'lọ', 'bottles'],
      ['5001', 'Nhựa PMMA', 'PMMA acrylics', 27.67, 'bộ', 'sets'],
      ['DOT', 'Phụ kiện nha khoa khác', 'Other dental accessories', 7.98, 'cái', 'pcs']
    ],
    surgical: [
      ['422', 'Dao nhãn khoa', 'Ophthalmic knives', 3.53, 'cái', 'pcs'],
      ['421', 'Chỉ khâu nhãn khoa', 'Ophthalmic sutures', 3.58, 'sợi', 'pcs'],
      ['424', 'Chỉ khâu PGA nhãn khoa', 'Ophthalmic PGA sutures', 5.02, 'sợi', 'pcs'],
      ['120', 'Kìm đính da Manipler (ghim da)', 'Manipler skin stapler', 2.65, 'cái', 'pcs'],
      ['112', 'Dụng cụ tháo ghim', 'Staple remover', 31.87, 'cái', 'pcs'],
      ['425', 'Kìm vi phẫu 25G', 'Micro forceps 25G', 63.78, 'cái', 'pcs'],
      ['426', 'Kìm vi phẫu 27G', 'Micro forceps 27G', 107.06, 'cái', 'pcs'],
      ['427', 'Móc mở vùng bè', 'Trabeculotomy Hook', 0, 'cái', 'pcs']
    ],
    eyeless: [
      ['211', 'EBT', 'EBT', 0.15, 'sợi', 'pcs'], ['212', 'EBR', 'EBR', 0.37, 'sợi', 'pcs'], ['214', 'EMT', 'EMT', 0.15, 'sợi', 'pcs'],
      ['215', 'EMR', 'EMR', 0.20, 'sợi', 'pcs'], ['217', 'EST', 'EST', 0.30, 'sợi', 'pcs'], ['218', 'ESR', 'ESR', 0.20, 'sợi', 'pcs'],
      ['431', 'ESZ', 'ESZ', 0.52, 'sợi', 'pcs']
    ]
  },
  TEAM_SET: { dental:'dental', thaid:'dental', surgical:'surgical', thai:'surgical', eyeless:'eyeless' }
};
function naeS_(v, n){ return String(v == null ? '' : v).trim().slice(0, n || 600); }
function naeN_(v){ var x = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isFinite(x) ? x : 0; }
function naeTeam_(){ var t = ''; try{ t = String(NA_ENV.team() || ''); }catch(e){} return t; }
function naeSet_(){ return NAE.GROUPS[NAE.TEAM_SET[naeTeam_()] || 'dental']; }
function naeYm_(s){ var m = /^(\d{4})-?(\d{2})/.exec(String(s || '')); return m ? m[1] + '-' + m[2] : ''; }
function naeAdd_(ym, k){ if(!ym) return ''; var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + k; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + ('0' + (m + 1)).slice(-2); }
function naeFyEnd_(ym){ var y = +ym.slice(0, 4), m = +ym.slice(5, 7); return (m >= 9 ? y + 1 : y) + '-08'; }
function naeMonths_(a, b){ return (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)) + 1; }
function naeFyName_(ym){ var y = +ym.slice(0, 4), m = +ym.slice(5, 7); return 'FY' + ((m >= 9 ? y : y - 1) - 1958); }
/* giá / đơn vị: theo mã (bảng giá MANI → NPP của crm-surgical) ⇒ theo nhóm */
function naePrice_(g, code){
  if(code && typeof faPriceOf_ === 'function'){ try{ var p = faPriceOf_(String(code).trim(), ''); if(p && +p.per > 0 && !p.est) return { usd:Math.round(+p.per / NAE.RATE * 100) / 100, src:'code' }; }catch(e){} }
  var row = naeSet_().filter(function(x){ return x[0] === String(g); })[0];
  return { usd: row ? row[3] : 0, src: row && row[3] ? 'group' : 'none' };
}
/* làm sạch + tính lại doanh số trên máy chủ (không tin số app gửi) */
function naEffClean_(d, o){
  d = d || {};
  var e = { v:NAE.VER, chan: d.chan === 'tender' ? 'tender' : 'private', ctx:naeS_(d.ctx, 500), act:naeS_(d.act, 500), ksh:naeS_(d.ksh, 120), kshRole:naeS_(d.kshRole, 120),
            ksf:naeS_(d.ksf, 400), tbmt:naeS_(d.tbmt, 40), award:naeS_(d.award, 10), valid:Math.max(0, Math.min(60, Math.round(naeN_(d.valid)))), start:naeYm_(d.start),
            rows:(d.rows || []).slice(0, 30).map(function(r){ return { g:naeS_(r.g, 10), code:naeS_(r.code, 60), qty:Math.max(0, naeN_(r.qty)) }; }).filter(function(r){ return r.g || r.code; }) };
  if(!e.start){ var base = e.chan === 'tender' && e.award ? naeAdd_(naeYm_(e.award), 1) : naeYm_((o && o.orderDate) || '');   /* thầu: bắt đầu tháng sau ngày trúng thầu */ e.start = base || Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM'); }
  var fe = naeFyEnd_(e.start), mFy = Math.max(0, naeMonths_(e.start, fe));
  if(e.chan === 'tender' && e.valid) mFy = Math.min(mFy, e.valid);
  var usdM = 0, noPrice = 0;
  e.rows.forEach(function(r){
    var p = naePrice_(r.g, r.code), perM = e.chan === 'tender' ? (e.valid ? r.qty / e.valid : 0) : r.qty;
    r.usd = p.usd; r.src = p.src; r.perM = Math.round(perM * 100) / 100;
    if(!p.usd && r.qty) noPrice++;
    usdM += perM * p.usd;
  });
  e.usdM = Math.round(usdM); e.monthsFy = mFy; e.fy = naeFyName_(e.start); e.usdFy = Math.round(usdM * mFy); e.noPrice = noPrice;
  if(e.chan === 'tender') e.usdContract = Math.round(e.rows.reduce(function(s, r){ return s + r.qty * r.usd; }, 0));
  return e;
}
/* các ô còn thiếu trước khi gửi xác nhận */
function naEffMiss_(o){
  if(PropertiesService.getScriptProperties().getProperty('NA_EFF_OFF') === '1') return [];
  var e = o.eff || {}, m = [];
  if(!e.ctx) m.push(naL_('Bối cảnh ngắn', 'Short context'));
  if(!e.act) m.push(naL_('Hoạt động chính', 'Main activities'));
  if(!e.ksh) m.push(naL_('Người ảnh hưởng nhất (key stakeholder)', 'Key stakeholder'));
  if(!e.ksf) m.push(naL_('Yếu tố thành công then chốt', 'Key success factor'));
  if(e.chan === 'tender'){ if(!e.award) m.push(naL_('Ngày trúng thầu', 'Tender award date')); if(!e.valid) m.push(naL_('Hiệu lực gói thầu (tháng)', 'Contract validity (months)')); }
  if(!(e.rows || []).some(function(r){ return r.qty > 0; })) m.push(e.chan === 'tender' ? naL_('SL theo hợp đồng của từng SKU', 'Contract quantity per SKU') : naL_('SL dùng / tháng của từng SKU', 'Monthly usage per SKU'));
  return m;
}
/* dòng thông tin trong email Mở mới */
function naEffRows_(o){
  var e = o.eff; if(!e || !e.ctx) return [];
  var en = naL_('', 'x') === 'x', f = function(n){ return Number(n || 0).toLocaleString('en-US'); };
  var rev = e.usdFy ? f(e.usdFy) + ' USD ' + (en ? 'in ' : 'trong ') + e.fy + ' (≈ ' + f(e.usdM) + ' USD / ' + (en ? 'month' : 'tháng') + ', ' + e.monthsFy + (en ? ' months from ' : ' tháng từ ') + e.start + ')' : '';
  return [
    [en ? 'Channel' : 'Kênh', e.chan === 'tender' ? (en ? 'Public tender' : 'Thầu công lập') + (e.tbmt ? ' · ' + e.tbmt : '') + (e.award ? (en ? ' · awarded ' : ' · trúng thầu ') + e.award : '') + (e.valid ? ' · ' + e.valid + (en ? ' months' : ' tháng') : '') : (en ? 'Private purchase' : 'Mua sắm tư nhân')],
    [en ? 'Est. MMH sales' : 'Doanh số MMH ước tính', rev],
    [en ? 'Context' : 'Bối cảnh', e.ctx], [en ? 'Main activities' : 'Hoạt động chính', e.act],
    [en ? 'Key stakeholder' : 'Người ảnh hưởng nhất', e.ksh + (e.kshRole ? ' (' + e.kshRole + ')' : '')], [en ? 'Key success factor' : 'Yếu tố thành công', e.ksf]
  ].filter(function(r){ return r[1]; });
}
/* action naEffMeta — nhóm SP + giá (phiên đăng nhập) cho app tính thử trước khi lưu */
function naEffMeta(user, p){
  var set = naeSet_(), en = naL_('', 'x') === 'x';
  return { ok:true, ver:NAE.VER, team:naeTeam_(), groups:set.map(function(x){ return { k:x[0], name:en ? x[2] : x[1], usd:x[3], unit:en ? x[5] : x[4] }; }),
           byCode: typeof faPriceOf_ === 'function', off: PropertiesService.getScriptProperties().getProperty('NA_EFF_OFF') === '1' };
}
/* action naEffQuote — giá theo mã (chỉ khi có bảng giá theo mã) */
function naEffQuote(user, p){
  var codes = naeS_(p.codes, 2000).split(',').map(function(s){ return s.trim(); }).filter(String).slice(0, 40), out = {};
  codes.forEach(function(c){ var pr = naePrice_('', c); if(pr.src === 'code') out[c] = pr.usd; });
  return { ok:true, prices:out };
}
