/*************************************************************************************************
 * MMH — MKT_EventHubGhiDanh.gs   (Event Hub v3.2.2 · 29/12/2026) — LINK ĐĂNG KÝ SỰ KIỆN DÙNG CHUNG (nhóm Marketing đề xuất)
 * ─────────────────────────────────────────────────────────────────────────────────────────────
 *  Trước đây mỗi sự kiện một Google Form, câu hỏi mỗi nơi một thứ tự, cột EVENT NAME phải điền tay ⇒ app đếm sai. Nay một trang đăng ký chung (kho app ▸ dang-ky/),
 *  câu hỏi chia phần cố định, hai mẫu: CÓ cấp CME và KHÔNG cấp CME. Khách gửi là có ngay 1 dòng trong file Data đăng ký kèm đúng EVENT NAME và mã sự kiện.
 *  ① EVENTS.dk = JSON cấu hình của từng sự kiện (ehxSach_): on, cme, ng (rhm | mat), ten, gio, bcv, tiet, mt, uu, goi [{ t, p }], pc (phí CME), ck { nh, ten, chu, stk, nd }, anh 0|1|2, vat, tep [bang, cccd, cchn],
 *     ks (composite | tram | khoan | tay), nguon, max, han, lh. Sửa bằng ehSave op dk.save (phụ trách chính, quản lý).
 *  ② Trang công khai (không đăng nhập): action ehDk op = ds (sự kiện đang nhận đăng ký) · xem (một sự kiện) · gui (gửi đăng ký) · tep (tệp kèm theo) · dem (đếm lại, chỉ báo cho app).
 *     Trang chỉ đọc bản tóm tắt ở Script Property EHX_E_<mã> (không mở Sheet) ⇒ mở nhanh. KHÔNG BAO GIỜ trả họ tên, số điện thoại, số người đăng ký ra trang công khai.
 *  ③ Ghi vào file Data đăng ký tổng, hai tab "ĐĂNG KÝ · CME" và "ĐĂNG KÝ · KHÔNG CME" (tự tạo ở lần gửi đầu tiên). KHÔNG đụng tab, dòng đang có. Cột tìm theo TÊN tiêu đề: nhóm thêm cột riêng hay đổi thứ tự cột vẫn đúng.
 *     appendRow (Google bảo đảm không đè nhau) giữ chỗ trước, rồi mới điền đủ dòng ⇒ không cần khoá ghi chung, không làm chậm Report Hub. Gửi lại cùng `rid` ⇒ không thêm dòng.
 *     Cùng số điện thoại đăng ký lại ⇒ thêm dòng mới, giữ tình trạng Done của dòng trước (không ai mất tình trạng đã xác nhận).
 *  ④ Tệp khách gửi (ảnh chuyển khoản, bằng cấp, CCCD, chứng chỉ) vào thư mục "Đăng ký chung · Tệp khách gửi" cạnh file Data đăng ký: quyền xem theo thư mục đó, KHÔNG mở link công khai.
 *  ⑥ v3.2.1 (người dùng yêu cầu: có phần cho phép sử dụng thông tin, trang giống khảo sát MMH): đồng ý xử lý dữ liệu cá nhân là bắt buộc; đồng ý nhận thông tin từ MMH là tuỳ chọn, ghi ở cột riêng
 *     (tab tạo trước bản này: cột mới tự thêm ở cuối, ehxDauCot_).
 *  ⑦ v3.2.2 (người dùng yêu cầu, như khảo sát MMH): trang cảm ơn mời theo dõi trang Facebook MANI Dental (nha khoa) hoặc MANI Ophthalmic (nhãn khoa); khách bấm thì op fb ghi cột "Theo dõi trang Facebook".
 *     Facebook không cho kiểm chứng nên chỉ là khách tự xác nhận. Tắt theo từng sự kiện: dk.fb = 0 (cấu hình cũ chưa có fb = đang bật). KHÔNG hứa quà ở lời mời này.
 *  ⑤ Sự kiện mẫu (cột sample) ghi vào sổ Event Hub, không vào file thật.
 *  Đếm: ehrDem_ / ehrKhach_ nhận dòng của hai tab này theo "Mã sự kiện" (MKT_EventHubDangKy.gs). Không thêm quyền Google. Kho CÔNG KHAI: không ghi tên khách, số tài khoản, link file.
 *************************************************************************************************/
var EHX = { VER: '3.2.2', TAB: { c: 'ĐĂNG KÝ · CME', k: 'ĐĂNG KÝ · KHÔNG CME' }, P: 'EHX_E_', DIR: 'Đăng ký chung · Tệp khách gửi', MB: 9, SOTEP: 8, PHUT: 40, NGAY: 12,
  LOAI: { ck: ['Ảnh chụp chuyển khoản', 'Chuyen khoan'], bang: ['Bằng cấp', 'Bang cap'], cccd: ['Ảnh căn cước công dân', 'CCCD'], cchn: ['Chứng chỉ hành nghề', 'Chung chi hanh nghe'] },
  KS: ['composite', 'tram', 'khoan', 'tay'], MO: 'Pending' };
/* thứ tự cột của hai tab. k = khoá câu trả lời app gửi */
var EHX_DAU = [['EVENT NAME', '_en'], ['Timestamp', '_gio'], ['Mã đăng ký', '_ma'], ['Họ và tên', 'ten'], ['Số điện thoại', 'sdt'], ['Email', 'em'], ['Chức danh', 'cd'], ['Đơn vị công tác', 'dv'], ['Tỉnh thành', 'tinh'], ['Hình thức tham dự', '_goi'], ['Anh chị biết đến sự kiện qua', 'ng']],
    EHX_CME = [['Đăng ký nhận CME', 'cme'], ['Giới tính', 'gt'], ['Ngày sinh', 'ns'], ['Nơi sinh', 'noi'], ['Số căn cước công dân', 'cccd'], ['Đơn vị ghi trên chứng nhận', 'dvcn'], ['Địa chỉ nhận chứng nhận CME', 'dccn'], ['Bằng cấp', '_t_bang'], ['Ảnh căn cước công dân', '_t_cccd'], ['Chứng chỉ hành nghề', '_t_cchn']],
    EHX_CUOI = [['Chuyên môn', 'cm'], ['Số ca trung bình', 'k_ca'], ['Sản phẩm đang dùng', 'k_sp'], ['Sản phẩm dùng thêm', 'k_sp2'], ['Điều hài lòng', 'k_hl'], ['Điều chưa hài lòng', 'k_chl'], ['Yếu tố quyết định khi mua', 'k_qd'], ['Câu trả lời khác', 'k_kh'],
      ['Học phí', '_phi'], ['Ảnh chụp chuyển khoản', '_t_ck'], ['Hóa đơn: mã số thuế', 'v_mst'], ['Hóa đơn: tên', 'v_ten'], ['Hóa đơn: địa chỉ', 'v_dc'], ['Đồng ý xử lý dữ liệu cá nhân', '_dy'], ['Đồng ý nhận thông tin từ MMH', '_nt'], ['Theo dõi trang Facebook', '_fb'], ['Tiến trình', '_tt'], ['Note', '_note'], ['Mã sự kiện', '_id']];
function ehxCot_(cme){ return EHX_DAU.concat(cme ? EHX_CME : [], EHX_CUOI); }
function ehxLaTab_(t){ return t === EHX.TAB.c || t === EHX.TAB.k; }

/* ── cấu hình ── */
function ehxCfg_(e){ var o = null; try { o = typeof e.dk === 'string' ? JSON.parse(e.dk || 'null') : e.dk; } catch(er){} return o && typeof o === 'object' ? o : null; }
function ehxCo_(e){ return !!ehxCfg_(e || {}); }
function ehxMoRoi_(e){ var o = ehxCfg_(e || {}); return !!(o && (+o.on || o.mo)); }   /* đã từng mở link ⇒ tính là có form đăng ký, đã nối file. App ▸ dkMo97() phải GIỐNG HỆT */
function ehxChu_(v, n){ return ehS_(v).replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').replace(/[ \t]+/g, ' ').trim().slice(0, n); }
function ehxTien_(v){ var n = Math.round(+String(v == null ? '' : v).replace(/[^\d]/g, '')); return n > 0 && n < 1e9 ? n : 0; }
function ehxNgay_(v){ v = ehS_(v).slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; }
function ehxSach_(x){   /* chỉ giữ trường biết, cắt độ dài */
  x = x || {}; var c = x.ck || {}, o = { on: x.on ? 1 : 0, cme: x.cme ? 1 : 0, ng: x.ng === 'mat' ? 'mat' : 'rhm', ten: ehxChu_(x.ten, 160), gio: ehxChu_(x.gio, 60), bcv: ehxChu_(x.bcv, 200), tiet: ehxChu_(x.tiet, 80), mt: ehxChu_(x.mt, 1500), uu: ehxChu_(x.uu, 600),
    goi: (Array.isArray(x.goi) ? x.goi : []).map(function(g){ return { t: ehxChu_(g && g.t, 120), p: ehxTien_(g && g.p) }; }).filter(function(g){ return g.t; }).slice(0, 6), pc: x.cme ? ehxTien_(x.pc) : 0,
    ck: { nh: /^\d{6}$/.test(ehS_(c.nh)) ? ehS_(c.nh) : '', ten: ehxChu_(c.ten, 80), chu: ehxChu_(c.chu, 120), stk: ehS_(c.stk).replace(/[^0-9A-Za-z]/g, '').slice(0, 24), nd: ehxChu_(c.nd, 60) }, anh: [0, 1, 2].indexOf(+x.anh) >= 0 ? +x.anh : 0, vat: x.vat ? 1 : 0, fb: x.fb == null || +x.fb ? 1 : 0,
    tep: x.cme ? (Array.isArray(x.tep) ? x.tep : []).filter(function(t){ return /^(bang|cccd|cchn)$/.test(t); }).slice(0, 3) : [], ks: EHX.KS.indexOf(x.ks) >= 0 ? x.ks : '', nguon: (Array.isArray(x.nguon) ? x.nguon : []).map(function(t){ return ehxChu_(t, 80); }).filter(Boolean).slice(0, 12),
    max: Math.max(0, Math.min(5000, Math.round(+x.max || 0))), han: ehxNgay_(x.han), lh: ehxChu_(x.lh, 160), mo: ehxNgay_(x.mo) };
  return o;
}
function ehxLoi_(o){   /* thiếu gì thì chưa mở được link */
  var thu = o.goi.some(function(g){ return g.p; }) || o.pc; if (thu && !o.ck.stk) return 'Sự kiện có thu học phí: cần nhập ngân hàng, chủ tài khoản và số tài khoản nhận tiền.'; if (o.ck.stk && !(o.ck.ten && o.ck.chu)) return 'Cần đủ tên ngân hàng và chủ tài khoản.';
  if (o.ck.stk && !thu) return 'Đã nhập tài khoản nhận tiền nhưng chưa có mức học phí nào.'; return '';
}
/* EVENT NAME ghi vào file = tên ở file MKT Offline (app khớp theo tên này) */
function ehxTen_(e){ return ehS_(e.offlineName) || ehS_(e.name); }

/* ── bản tóm tắt cho trang công khai: chỉ thông tin được phép công khai ── */
function ehxTom_(e, P, R){
  var o = ehxCfg_(e); if (!o) return null; o = ehxSach_(o); var ng = ['MANI'], them = function(t){ t = ehS_(t); if (t && !ng.some(function(x){ return ehNorm_(x) === ehNorm_(t); })) ng.push(t); };
  var doi = (P || []).filter(function(p){ return ehS_(p.eventId) === ehS_(e.id) && ehS_(p.active) !== 'Không' && ehS_(p.name); }); doi.forEach(function(p){ them(ehS_(p.srcKey) || ehS_(p.name)); }); o.nguon.forEach(them);
  var reg = R && +R.reg || 0; return { s: ehS_(e.id), en: ehxTen_(e), ten: o.ten || ehS_(e.name), start: ehS_(e.start).slice(0, 10), end: ehS_(e.end || e.start).slice(0, 10), city: ehS_(e.city), venue: ehS_(e.venue), loai: ehS_(e.type), bcv: o.bcv || ehS_(e.speakers), mau: ehS_(e.sample) ? 1 : 0,
    huy: ehS_(e.state) === 'Huỷ' || ehS_(e.mergedTo) || ehrTat_(e) ? 1 : 0, day: o.max && reg >= o.max ? 1 : 0, nguon: ng.slice(0, 16), moi: doi.map(function(p){ return [ehS_(p.id), ehS_(p.srcKey) || ehS_(p.name)]; }).slice(0, 16), o: o };
}
function ehxLuu_(e, P, R){ var pr = PropertiesService.getScriptProperties(), k = EHX.P + ehS_(e.id), t = ehxTom_(e, P, R), cu = pr.getProperty(k), het = t && t.end && t.end < ehIso_(new Date(Date.now() - 30 * 864e5)); if (!t || het){ if (cu) pr.deleteProperty(k); return null; }
  var s = JSON.stringify(t); if (unescape(encodeURIComponent(s)).length > 8800){ t.o.mt = t.o.mt.slice(0, 500); s = JSON.stringify(t); }   /* Script Property tối đa 9 KB */ if (s !== cu){ pr.setProperty(k, s); try { CacheService.getScriptCache().removeAll([k, 'ehx_ds']); } catch(er){} } return t; }
/* trong nhịp quét: tên, ngày, địa điểm, đối tác, số chỗ đổi ⇒ trang công khai đổi theo */
function ehxLam_(events, P, reg){ var n = 0; (events || []).forEach(function(e){ if (ehxCo_(e)){ ehxLuu_(e, P, (reg || {})[ehS_(e.id)]); n++; } }); return n; }
function ehxLay_(s){ s = ehS_(s); if (!/^[A-Za-z0-9_\-]{3,40}$/.test(s)) return null; var c = CacheService.getScriptCache(), k = EHX.P + s, h = c.get(k); if (!h){ h = PropertiesService.getScriptProperties().getProperty(k) || '-'; try { c.put(k, h, 120); } catch(er){} } if (h === '-') return null; try { return JSON.parse(h); } catch(er){ return null; } }
/* mo | dong (chưa mở, đã đóng) | day (đủ số lượng) | het (qua hạn, qua ngày) */
function ehxTT_(t){ var nay = ehIso_(new Date()), o = t.o; if (t.huy || !o.on) return 'dong'; if ((t.end && t.end < nay) || (o.han && o.han < nay)) return 'het'; return t.day ? 'day' : 'mo'; }

/* ── vé: chống gửi tự động, chống giả mã ── */
function ehxKy_(s){ var P = PropertiesService.getScriptProperties(), k = P.getProperty('EHX_SECRET'); if (!k){ k = Utilities.getUuid() + Utilities.getUuid(); P.setProperty('EHX_SECRET', k); } return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, k)).replace(/=+$/, '').slice(0, 24); }
function ehxVe_(s){ var t = Date.now().toString(36); return t + '.' + ehxKy_('v|' + s + '|' + t); }
function ehxVeOk_(s, v){ var m = /^([a-z0-9]{6,12})\.([\w\-]{24})$/.exec(String(v || '')); if (!m || ehxKy_('v|' + s + '|' + m[1]) !== m[2]) return 0; var tuoi = Date.now() - parseInt(m[1], 36); return tuoi < 0 || tuoi > EHX.NGAY * 36e5 ? 0 : tuoi < 4000 ? -1 : 1; }
function ehxMa_(rid){ var h = ehxKy_('m|' + rid).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/[O0I1]/g, 'X'); return 'DK-' + (h + 'XXXXXXXX').slice(0, 8); }

/* ══════════ TRANG CÔNG KHAI ══════════ */
function ehDk_(p){
  var op = String(p.op || 'xem'); if (op === 'ds') return ehxDs_(p); var t = ehxLay_(p.s); if (!t) return { ok:false, code:'KHONG', error:'Link đăng ký không đúng hoặc sự kiện đã kết thúc.' };
  if (op === 'xem') return ehxXem_(t, p); if (op === 'gui') return ehxGui_(t, p); if (op === 'tep') return ehxTep_(t, p); if (op === 'fb') return ehxFb_(t, p); if (op === 'dem') return ehxDem_(t); return { ok:false, error:'Không rõ yêu cầu.' };
}
function ehxDs_(p){
  var c = CacheService.getScriptCache(), h = c.get('ehx_ds'), L; if (h) try { L = JSON.parse(h); } catch(er){}
  if (!L){ var A = PropertiesService.getScriptProperties().getProperties(); L = []; Object.keys(A).forEach(function(k){ if (k.indexOf(EHX.P) !== 0) return; try { var t = JSON.parse(A[k]), tt = ehxTT_(t); if (tt === 'mo' || tt === 'day') L.push({ s: t.s, ten: t.ten, start: t.start, end: t.end, city: t.city, venue: t.venue, bcv: t.bcv, gio: t.o.gio, cme: t.o.cme, tiet: t.o.tiet, day: tt === 'day' ? 1 : 0, mau: t.mau }); } catch(er){} });
    L.sort(function(a, b){ return a.start < b.start ? -1 : a.start > b.start ? 1 : a.ten < b.ten ? -1 : 1; }); try { c.put('ehx_ds', JSON.stringify(L.slice(0, 60)), 60); } catch(er){} }
  return { ok:true, ds: L.filter(function(x){ return !x.mau || String(p.thu || '') === '1'; }) };
}
function ehxXem_(t, p){
  var tt = ehxTT_(t), o = t.o, moi = t.moi.filter(function(m){ return m[0] === String(p.n || ''); })[0], r = { ok:true, s: t.s, tt: tt, ten: t.ten, start: t.start, end: t.end, city: t.city, venue: t.venue, bcv: t.bcv, loai: t.loai, mau: t.mau, cme: o.cme, ng: o.ng, gio: o.gio, tiet: o.tiet, mt: o.mt, uu: o.uu, lh: o.lh, fb: o.fb === 0 ? 0 : 1 };
  if (tt !== 'mo' && !ehxTokOk_(p.ma, p.tok)) return r; r.goi = o.goi; r.pc = o.pc; r.ck = o.ck.stk ? o.ck : null; r.anh = o.anh; r.vat = o.vat; r.tep = o.tep; r.ks = o.ks; r.nguon = t.nguon; r.moi = moi ? moi[1] : ''; r.han = o.han; r.v = ehxVe_(t.s); return r;
}
function ehxTok_(ma){ return ehxKy_('t|' + ma); }
function ehxTokOk_(ma, tok){ return /^DK-[A-Z0-9]{8}$/.test(String(ma || '')) && ehxTok_(ma) === String(tok || ''); }

/* kiểm câu trả lời ⇒ { loi, o } ; o = câu trả lời sạch theo khoá cột */
function ehxKiem_(t, A){
  var o = t.o, x = {}, thieu = [], lay = function(k, n){ return (x[k] = ehxChu_(A[k], n)); }, can = function(k, n, ten){ if (!lay(k, n)) thieu.push(ten); };
  can('ten', 80, 'Họ và tên'); can('sdt', 24, 'Số điện thoại'); can('em', 120, 'Email'); can('dv', 160, 'Đơn vị công tác'); can('tinh', 60, 'Tỉnh thành'); if (o.ng === 'rhm') can('cd', 90, 'Chức danh'); else lay('cd', 90); can('ng', 90, 'Biết đến sự kiện qua');
  var so = x.sdt.replace(/[^\d+]/g, '').replace(/^\+?84(?=\d{9}$)/, '0'); if (x.sdt && !/^0\d{9,10}$/.test(so)) return { loi: 'Số điện thoại chưa đúng, vui lòng nhập đủ 10 số.', o: 'sdt' }; x.sdt = so; if (x.em && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(x.em)) return { loi: 'Email chưa đúng.', o: 'em' };
  if (/https?:\/\/|<[a-z]/i.test([x.ten, x.dv, x.tinh].join(' '))) return { loi: 'Họ tên, đơn vị không được chứa đường link.', o: 'ten' };
  var g = null; if (o.goi.length){ g = o.goi[+A.goi]; if (!g || A.goi === '' || A.goi == null) thieu.push('Hình thức tham dự'); } x._goi = g ? g.t : '';
  if (o.cme){ lay('cme', 10); if (!/^(Có|Không)$/.test(x.cme)) thieu.push('Đăng ký nhận CME');
    if (x.cme === 'Có'){ can('gt', 6, 'Giới tính'); can('ns', 10, 'Ngày sinh'); can('noi', 80, 'Nơi sinh'); can('cccd', 20, 'Số căn cước công dân'); can('dccn', 240, 'Địa chỉ nhận chứng nhận'); lay('dvcn', 160); if (!x.dvcn) x.dvcn = x.dv;
      var nay = new Date(), ns = ehxNgay_(x.ns), nam = +ns.slice(0, 4), d = ns ? new Date(nam, +ns.slice(5, 7) - 1, +ns.slice(8)) : null; if (x.ns && (!d || d.getDate() !== +ns.slice(8) || nam < 1925 || nam > nay.getFullYear() - 17)) return { loi: 'Ngày sinh chưa đúng.', o: 'ns' }; x.cccd = x.cccd.replace(/\s/g, ''); if (x.cccd && !/^(\d{9}|\d{12})$/.test(x.cccd)) return { loi: 'Số căn cước công dân gồm 12 số.', o: 'cccd' }; } }
  if (o.ks){ can('cm', 90, 'Chuyên môn'); can('k_ca', 60, 'Số ca trung bình'); can('k_sp', 300, 'Sản phẩm đang dùng'); ['k_sp2', 'k_hl', 'k_chl', 'k_qd'].forEach(function(k){ lay(k, 400); }); lay('k_kh', 900); }
  if (o.vat && ehS_(A.vat) === '1'){ can('v_mst', 20, 'Mã số thuế'); can('v_ten', 200, 'Tên trên hóa đơn'); can('v_dc', 300, 'Địa chỉ trên hóa đơn'); if (x.v_mst && !/^\d{10}(-?\d{3})?$|^\d{12}$/.test(x.v_mst.replace(/\s/g, ''))) return { loi: 'Mã số thuế gồm 10, 12 hoặc 13 số.', o: 'v_mst' }; }
  if (String(A.dy) !== '1') return { loi: 'Cần xác nhận đồng ý xử lý dữ liệu cá nhân để gửi đăng ký.', o: 'dy' }; if (thieu.length) return { loi: 'Còn thiếu: ' + thieu.join(', ') + '.', o: '' };
  var phi = (g ? g.p : 0) + (x.cme === 'Có' ? o.pc : 0); x._phi = phi || ''; x._dy = 'Đồng ý'; x._nt = String(A.nt) === '1' ? 'Đồng ý' : ''; return { x: x, phi: phi };
}
/* sổ, tab ghi vào. Sự kiện mẫu ghi vào sổ Event Hub */
function ehxSo_(t){ return t.mau ? ehBook_() : SpreadsheetApp.openById(EH_REG_MASTER); }
function ehxTab_(b, cme, tao){
  var ten = EHX.TAB[cme ? 'c' : 'k'], sh = b.getSheetByName(ten), C = ehxCot_(cme); if (!sh){ if (!tao) return null; try { sh = b.insertSheet(ten); } catch(er){ Utilities.sleep(700); sh = b.getSheetByName(ten); if (!sh) throw er; }   /* hai người gửi đầu tiên cùng lúc: tab đã có */
    sh.getRange(1, 1, 1, C.length).setValues([C.map(function(c){ return c[0]; })]).setFontWeight('bold').setBackground('#2C4A5E').setFontColor('#FFFFFF'); sh.setFrozenRows(1);
    try { sh.setFrozenColumns(4); sh.getRange(1, 1, 1, C.length).setWrap(true).setVerticalAlignment('middle'); var tt = C.map(function(c){ return c[1]; }), n = sh.getMaxRows() - 1; sh.getRange(2, tt.indexOf('_tt') + 1, n, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Done', 'Pending', 'Cancel'], true).setAllowInvalid(true).build()); sh.getRange(2, 2, n, 1).setNumberFormat('dd/MM/yyyy HH:mm:ss'); if (cme) sh.getRange(2, tt.indexOf('ns') + 1, n, 1).setNumberFormat('dd/MM/yyyy'); sh.setColumnWidth(1, 260); sh.setColumnWidth(4, 170); } catch(er){}
  } return sh;
}
/* tiêu đề ⇒ cột; cột app cần mà bị xoá thì thêm lại ở cuối */
function ehxDauCot_(sh, cme){
  var lc = Math.max(1, sh.getLastColumn()), H = sh.getRange(1, 1, 1, lc).getValues()[0].map(ehNorm_), M = {}, them = []; ehxCot_(cme).forEach(function(c){ var i = H.indexOf(ehNorm_(c[0])); if (i < 0){ i = lc + them.length; them.push(c[0]); } M[c[1]] = i + 1; });
  if (them.length) sh.getRange(1, lc + 1, 1, them.length).setValues([them]).setFontWeight('bold'); return M;
}
function ehxOChu_(v){ return typeof v === 'string' && v ? (/^\d{4}-\d\d-\d\d( \d\d:\d\d:\d\d)?$/.test(v) ? v : "'" + v) : v; }   /* mọi câu trả lời ghi dạng chữ: giữ số 0 đầu, không thành công thức */
function ehxDong_(sh, cot, ma){ var n = sh.getLastRow() - 1; if (n < 1) return 0; var V = sh.getRange(2, cot, n, 1).getValues(); for (var i = V.length - 1; i >= 0; i--) if (ehS_(V[i][0]) === ma) return i + 2; return 0; }
function ehxGhiO_(sh, r, M, o){   /* ghi từng đoạn cột liền nhau, không đụng cột nhóm tự thêm */
  var L = Object.keys(o).filter(function(k){ return M[k]; }).map(function(k){ return [M[k], ehxOChu_(o[k])]; }).sort(function(a, b){ return a[0] - b[0]; }), i = 0; while (i < L.length){ var j = i; while (j + 1 < L.length && L[j + 1][0] === L[j][0] + 1) j++; sh.getRange(r, L[i][0], 1, j - i + 1).setValues([L.slice(i, j + 1).map(function(x){ return x[1]; })]); i = j + 1; }
}
function ehxGui_(t, p){
  var c = CacheService.getScriptCache(), rid = String(p.rid || ''); if (!/^[A-Za-z0-9_\-]{12,60}$/.test(rid)) return { ok:false, error:'Thiếu mã gửi, vui lòng tải lại trang.' }; var ma = ehxMa_(t.s + '|' + rid), ck = 'ehx_r_' + ma, xong = { ok:true, ma: ma, tok: ehxTok_(ma) };
  if (c.get(ck) === '1') return Object.assign({ lai: 1 }, xong); if (String(p.web || '')) return xong;   /* ô bẫy: máy tự điền ⇒ báo xong, không ghi */
  var tt = ehxTT_(t); if (tt !== 'mo') return { ok:false, code: tt.toUpperCase(), error: tt === 'day' ? 'Số lượng đăng ký đã đạt mức tối đa.' : 'Sự kiện đã ngừng nhận đăng ký.' };
  var ve = ehxVeOk_(t.s, p.v); if (ve === 0) return { ok:false, code:'VE', error:'Trang mở đã lâu, vui lòng bấm gửi lại.' }; if (ve < 0) return { ok:false, code:'NHANH', error:'Vui lòng kiểm tra lại thông tin rồi bấm gửi.' };
  var A = p.a; if (typeof A === 'string') try { A = JSON.parse(A); } catch(er){ A = null; } if (!A) return { ok:false, error:'Chưa nhận được thông tin đăng ký.' }; var K = ehxKiem_(t, A); if (K.loi) return { ok:false, code:'THIEU', error: K.loi, o: K.o };
  var ph = 'ehx_p_' + Math.floor(Date.now() / 6e4) + t.s, so = +c.get(ph) || 0; if (so >= EHX.PHUT) return { ok:false, busy:true, error:'Đang có nhiều người đăng ký cùng lúc, vui lòng gửi lại sau 1 phút.' }; c.put(ph, String(so + 1), 90);
  var x = K.x, b = ehxSo_(t), sh = ehxTab_(b, t.o.cme, 1), M = ehxDauCot_(sh, t.o.cme), r = String(p.lai || '') === '1' ? ehxDong_(sh, M._ma, ma) : 0, tz = 'Asia/Ho_Chi_Minh'; try { tz = b.getSpreadsheetTimeZone() || tz; } catch(er){}
  x._en = t.en; x._gio = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss').replace('T', ' '); x._ma = ma; x._id = t.s; x._tt = EHX.MO; x._note = ''; var cu = ehxTruoc_(sh, M, t.s, x.sdt, ma); if (cu.r){ x._note = 'Đăng ký lại, lần trước ở dòng ' + cu.r; if (cu.tt === 'ok') x._tt = 'Done'; }
  if (r && ehS_(sh.getRange(r, M.ten).getValue())){ try { c.put(ck, '1', 21600); } catch(er){} xong.phi = K.phi; return Object.assign({ lai: 1 }, xong); }   /* lượt trước đã điền đủ, chỉ mất phản hồi */
  if (!r){ var W = Math.max.apply(null, [M._ma, M._id, M._en]), h = []; for (var i = 0; i < W; i++) h.push(''); h[M._ma - 1] = ma; h[M._id - 1] = t.s; h[M._en - 1] = t.en; sh.appendRow(h); SpreadsheetApp.flush(); r = ehxDong_(sh, M._ma, ma); if (!r) return { ok:false, busy:true, error:'Chưa ghi được đăng ký, vui lòng bấm gửi lại.' }; }
  ehxGhiO_(sh, r, M, x); SpreadsheetApp.flush(); if (ehS_(sh.getRange(r, M._ma).getValue()) !== ma) return { ok:false, busy:true, error:'Chưa ghi được đăng ký, vui lòng bấm gửi lại.' };
  try { c.put(ck, '1', 21600); } catch(er){} xong.phi = K.phi; return xong;
}
/* cùng số điện thoại đã đăng ký sự kiện này chưa ⇒ dòng gần nhất và tình trạng (chỉ dùng trong máy chủ) */
function ehxTruoc_(sh, M, s, sdt, ma){ var n = sh.getLastRow() - 1, o = { r: 0, tt: '' }; if (n < 1) return o; var W = Math.max(M.sdt, M._id, M._tt, M._ma), V = sh.getRange(2, 1, n, W).getValues(), d = sdt.slice(-9); for (var i = V.length - 1; i >= 0; i--) if (ehS_(V[i][M._id - 1]) === s && ehS_(V[i][M._ma - 1]) !== ma && String(V[i][M.sdt - 1]).replace(/\D/g, '').slice(-9) === d) return { r: i + 2, tt: ehkTT_(V[i][M._tt - 1]) }; return o; }

/* ── tệp khách gửi ── */
function ehxDir_(t){
  var pr = PropertiesService.getScriptProperties(), k = t.mau ? 'EHX_DIR_THU' : 'EHX_DIR', id = pr.getProperty(k), g = null; if (id) try { g = DriveApp.getFolderById(id); if (g.isTrashed && g.isTrashed()) g = null; } catch(er){ g = null; }
  if (!g){ var cha = null; if (!t.mau) try { var it = DriveApp.getFileById(EH_REG_MASTER).getParents(); if (it.hasNext()) cha = it.next(); } catch(er){} if (!cha) cha = ehFilesRoot_(); var co = cha.getFoldersByName(EHX.DIR); g = co.hasNext() ? co.next() : cha.createFolder(EHX.DIR); pr.setProperty(k, g.getId()); }
  var ten = (t.start.replace(/-/g, '') + ' ' + t.ten).replace(/[\\\/:*?"<>|]+/g, ' ').slice(0, 100).trim(), f = g.getFoldersByName(ten); return f.hasNext() ? f.next() : g.createFolder(ten);
}
function ehxTep_(t, p){
  var ma = String(p.ma || ''), l = EHX.LOAI[String(p.k || '')], c = CacheService.getScriptCache(); if (!ehxTokOk_(ma, p.tok)) return { ok:false, code:'VE', error:'Link bổ sung tệp không đúng.' }; if (!l || (p.k === 'ck' ? !t.o.anh : t.o.tep.indexOf(p.k) < 0)) return { ok:false, error:'Sự kiện này không nhận loại tệp đó.' };
  var mime = String(p.mime || ''), duoi = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'application/pdf': 'pdf' }[mime], b64 = String(p.data || '').replace(/^data:[^,]*,/, ''); if (!duoi) return { ok:false, error:'Chỉ nhận ảnh (JPG, PNG) hoặc PDF.' }; if (!b64) return { ok:false, error:'Tệp trống.' }; if (b64.length * .75 > EHX.MB * 1048576) return { ok:false, error:'Tệp lớn hơn ' + EHX.MB + ' MB.' };
  var rk = 'ehx_t_' + ma + String(p.rid || '').slice(0, 40), da = p.rid && c.get(rk); if (da) return { ok:true, lai: 1 }; var nk = 'ehx_n_' + ma, so = +c.get(nk) || 0; if (so >= EHX.SOTEP) return { ok:false, error:'Mỗi đăng ký gửi tối đa ' + EHX.SOTEP + ' tệp.' };
  var sh = ehxTab_(ehxSo_(t), t.o.cme), M = sh && ehxDauCot_(sh, t.o.cme), r = sh ? ehxDong_(sh, M._ma, ma) : 0; if (!r) return { ok:false, error:'Không thấy đăng ký này trong danh sách.' }; if (ehS_(sh.getRange(r, M._id).getValue()) !== t.s) return { ok:false, error:'Mã đăng ký không thuộc sự kiện này.' };
  var B = Utilities.base64Decode(b64), dau = B.slice(0, 5).map(function(x){ return (x + 256) % 256; }), that = duoi === 'jpg' ? dau[0] === 255 && dau[1] === 216 : duoi === 'png' ? dau[0] === 137 && dau[1] === 80 : duoi === 'pdf' ? dau[0] === 37 && dau[1] === 80 : true; if (!that) return { ok:false, error:'Tệp không đúng định dạng ảnh hoặc PDF.' };
  var ten = ma + ' - ' + l[1] + (so ? ' ' + (so + 1) : '') + ' - ' + ehS_(sh.getRange(r, M.ten).getValue()).replace(/[\\\/:*?"<>|]+/g, ' ').slice(0, 60) + '.' + duoi, f = ehxDir_(t).createFile(Utilities.newBlob(B, mime, ten)), o = sh.getRange(r, M['_t_' + p.k]), cu = ehS_(o.getValue());
  o.setValues([[(cu ? cu + '\n' : '') + f.getUrl()]]); SpreadsheetApp.flush(); c.put(nk, String(so + 1), 21600); if (p.rid) c.put(rk, '1', 21600); return { ok:true, ma: ma };
}
/* trang cảm ơn: khách mở trang Facebook rồi quay lại (opened), hoặc báo đã theo dõi từ trước (before) ⇒ ghi đúng dòng của đăng ký đó */
function ehxFb_(t, p){
  var ma = String(p.ma || ''), st = String(p.st || ''), c = CacheService.getScriptCache(), k = 'ehx_f_' + ma; if (!ehxTokOk_(ma, p.tok)) return { ok:false, code:'VE', error:'Mã đăng ký không đúng.' }; if (st !== 'opened' && st !== 'before') return { ok:false, error:'Thiếu thông tin.' }; if (c.get(k)) return { ok:true, lai: 1 };
  var sh = ehxTab_(ehxSo_(t), t.o.cme), M = sh && ehxDauCot_(sh, t.o.cme), r = sh ? ehxDong_(sh, M._ma, ma) : 0; if (!r || ehS_(sh.getRange(r, M._id).getValue()) !== t.s) return { ok:false, error:'Không thấy đăng ký này trong danh sách.' };
  sh.getRange(r, M._fb).setValues([[st === 'opened' ? 'Đã mở trang và xác nhận theo dõi (' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'HH:mm dd/MM') + ')' : 'Xác nhận đã theo dõi từ trước']]); SpreadsheetApp.flush(); c.put(k, '1', 21600); return { ok:true };
}
/* có người vừa đăng ký ⇒ đếm lại riêng sự kiện đó (trang gọi sau khi đã báo khách xong). Không trả số ra ngoài */
function ehxDem_(t){ var c = CacheService.getScriptCache(), k = 'ehx_d_' + t.s; if (t.mau || c.get(k)) return { ok:true }; c.put(k, '1', 20); try { ehgRegTick_(true, t.s); c.remove('ehg_' + t.s); } catch(e){} return { ok:true }; }

/* ══════════ ehSave op dk.save ══════════ */
function ehxSau_(p){ var d = p.data; if (typeof d === 'string') d = JSON.parse(d); d = d || {}; var ss = ehBook_(), id = ehS_(d.eventId || d.id), E = ehRead_(ss, 'EVENTS'); if (!E.some(ehxCo_)) return; var e = E.filter(function(x){ return ehS_(x.id) === id; })[0]; if (e && ehxCo_(e)) ehxLuu_(e, ehRead_(ss, 'PARTNERS'), ehgRegGet_(ss)[id]); }
function ehxSave_(ss, me, d, ev, now){
  var o = ehxSach_(d.dk), cu = ehxCfg_(ev), l = o.on ? ehxLoi_(o) : ''; if (l) return { ok:false, error: l }; if (o.on && !ehS_(ev.start)) return { ok:false, error:'Sự kiện chưa có ngày, chưa mở đăng ký được.' };
  if (cu && !!+cu.cme !== !!o.cme && !ehS_(ev.sample)) try { var sh = SpreadsheetApp.openById(EH_REG_MASTER).getSheetByName(EHX.TAB[+cu.cme ? 'c' : 'k']); if (sh && ehxDong_(sh, ehxDauCot_(sh, +cu.cme)._id, ehS_(ev.id))) return { ok:false, error:'Sự kiện đã có khách đăng ký theo mẫu ' + (+cu.cme ? 'có CME' : 'không CME') + ', không đổi mẫu được nữa.' }; } catch(er){}
  o.mo = (cu && ehxNgay_(cu.mo)) || (o.on ? ehIso_(new Date()) : ''); ev.dk = JSON.stringify(o); if (o.on && ehrTat_(ev)) ev.regOn = 'Có'; ev.updatedAt = now; ev.updatedBy = me.pic; ehPut_(ss, 'EVENTS', EH.COLS.EVENTS, ev); var P = ehRead_(ss, 'PARTNERS'); ehxLuu_(ev, P, ehgRegGet_(ss)[ehS_(ev.id)]);
  ehLog_(ss, me, 'Link đăng ký', ev.id, '', !cu || !!+cu.on !== !!o.on ? (o.on ? 'Mở nhận đăng ký' : 'Đóng nhận đăng ký') : 'Sửa nội dung link đăng ký'); return { ok:true, event: ehClean2_(ev) };
}
/* chẩn đoán: chỉ số đếm (nhật ký workflow công khai). op=status | quyen */
function ehxApi_(p){
  if (String(p.key || '') !== ehKey_()) return { ok:false, error:'Sai khoá' }; var A = PropertiesService.getScriptProperties().getProperties(), n = { mo: 0, day: 0, het: 0, dong: 0, mau: 0 }; Object.keys(A).forEach(function(k){ if (k.indexOf(EHX.P) === 0) try { var t = JSON.parse(A[k]); if (t.mau) n.mau++; else n[ehxTT_(t)]++; } catch(e){} });
  var out = { ok:true, ver: EHX.VER, link: n }, thu = function(k, fn){ try { out[k] = fn(); } catch(e){ out[k] = 'lỗi: ' + String(e && e.message || e).slice(0, 100); } }, f, b;
  thu('sua', function(){ f = DriveApp.getFileById(EH_REG_MASTER); return String(f.getAccess(Session.getEffectiveUser())); }); thu('dong', function(){ b = SpreadsheetApp.openById(EH_REG_MASTER); return ['c', 'k'].map(function(k){ var sh = b.getSheetByName(EHX.TAB[k]); return sh ? sh.getLastRow() - 1 : -1; }); });
  thu('mui', function(){ return b.getSpreadsheetTimeZone(); }); thu('thuMuc', function(){ var pa = f.getParents(); return pa.hasNext() ? String(pa.next().getAccess(Session.getEffectiveUser())) : 'không có'; }); return out;
}
