/*************************************************************************************************
 * MMH — MKT_EventHubTuyen.gs   (Event Hub v2.8 · 26/12/2026) — TUYỂN SINH RÕ AI MỜI, KHÁCH HOÀN TẤT HAY CHƯA, ĐÃ EMAIL CHO AI NGÀY NÀO (người dùng yêu cầu)
 * ─────────────────────────────────────────────────────────────────────────────────────────────
 *  ① ehtCong_ / ehtKet_: từng dòng của file đăng ký ⇒ số đếm theo NGƯỜI MỜI và TÌNH TRẠNG:
 *       người mời  m = MANI / MMH · n = nhà phân phối, đại lý · k = đơn vị khác (viện, trường, kênh khác) · u = chưa ghi nguồn;
 *       tình trạng = cột "Tiến trình" (Done ⇒ hoàn tất · Cancel ⇒ hủy · còn lại ⇒ đã điền thông tin, CHƯA HOÀN TẤT) + cột tải ảnh chuyển khoản (đã gửi ảnh / chưa chuyển khoản).
 *       REG ▸ f.kh = { tt: có cột tiến trình, ck: có cột chuyển khoản, o: { m|n|k|u: [hoàn tất, chưa, hủy, chưa hoàn tất nhưng đã gửi ảnh chuyển khoản] }, ng: [[tên, loại, …4 số]] }. Chỉ SỐ ĐẾM.
 *  ② notice.many { eventId, ruleId, intro, to: [{ pid } | { name, email, kind, contact }] }: gửi cập nhật tới nhiều bên một lần (người mới thì tự thêm vào PARTNERS).
 *       Mỗi thư 1 dòng PNOTICE; cùng một lần bấm chung mã `lot`; `snap` = số liệu lúc gửi (để so từ lần gửi đó tới nay thêm bao nhiêu khách); `body` = nội dung chữ của thư.
 *  ③ ehNotice { nid }: đọc lại nội dung thư đã gửi (đội sự kiện, quản lý). Nội dung không nằm trong gói mở app.
 *  Không thêm dịch vụ Google, không thêm quyền. Kho CÔNG KHAI: không ghi tên khách, email đối tác.
 *************************************************************************************************/
var EHT = { VER: '2.8', MAX: 30,
  M: /\bmani\b|\bmmh\b/,
  N: /\bnpp\b|nha phan phoi|dai ly|\bcong ty\b|\bcty\b|\btnhh\b|\bmeci\b|laphaco|\bs ?p ?i\b|nam dung|viet thai|hung vi|\bi ?care\b/,
  CK1: /chup anh|anh chup|anh man hinh|tai len|bien lai|minh chung|uy nhiem chi/, CK2: /thanh toan|chuyen khoan|giao dich|hoc phi/, CK3: /^(da )?(chuyen khoan|thanh toan|dong phi|nop phi|hoc phi|dong hoc phi)( chua)?$/ };

/* tiêu đề cột (đã bỏ dấu) có phải cột bằng chứng chuyển khoản không: câu hướng dẫn chuyển khoản dài thì không phải */
function ehtLaCk_(k){ return EHT.CK3.test(k) || (EHT.CK1.test(k) && EHT.CK2.test(k)); }
function ehtCoCk_(v){ var s = ehNorm_(v); return !!s && !/^(chua|khong|no|0|false)\b/.test(s); }
/* tên nguồn ⇒ người mời. P = đối tác đã khai báo của sự kiện */
function ehtMoi_(s, P){
  var k = ehNorm_(s); if (!k || k === 'khong ghi') return 'u'; if (EHT.M.test(k)) return 'm';
  var p = (P || []).filter(function(x){ var q = ehNorm_(ehS_(x.srcKey) || ehS_(x.name)); return q && (k.indexOf(q) >= 0 || (k.length >= 4 && q.indexOf(k) >= 0)); })[0];
  if (p) return /^(NPP|Đại lý)$/.test(ehS_(p.kind) || 'NPP') ? 'n' : 'k'; return EHT.N.test(k) ? 'n' : 'k';
}
/* bộ cộng: giữ một dòng cho mỗi khách (SĐT 9 số cuối, không có thì họ tên), dòng sau ghi đè tình trạng của dòng trước */
function ehtMo_(){ return { seen: {}, n: 0, tt: 0, ck: 0 }; }
function ehtCong_(K, r){   /* r = { ph, ten, src, tt, ck, day } */
  var ph = String(r.ph == null ? '' : r.ph).replace(/\D/g, ''), k = ph.length >= 9 ? 'p' + ph.slice(-9) : r.ten ? 'n' + ehNorm_(r.ten) : ''; if (!k || k === 'n') return 0;
  var o = K.seen[k], st = ehkTT_(r.tt); if (!o){ K.seen[k] = { s: ehS_(r.src).replace(/\s+/g, ' ').slice(0, 80), t: st, c: ehtCoCk_(r.ck) ? 1 : 0, d: r.day || '' }; K.n++; return 1; }
  if (st) o.t = st; if (!o.s && r.src) o.s = ehS_(r.src).replace(/\s+/g, ' ').slice(0, 80); if (ehtCoCk_(r.ck)) o.c = 1; return 0;
}
/* ⇒ { reg, conf, cancel, pending, other, days, src: { tên: số khách chưa hủy }, kh } */
function ehtKet_(K, P){
  var N = {}, out = { reg: 0, conf: 0, cancel: 0, pending: 0, other: 0, days: {}, src: {} }, O = { m: [0, 0, 0, 0], n: [0, 0, 0, 0], k: [0, 0, 0, 0], u: [0, 0, 0, 0] };
  Object.keys(K.seen).forEach(function(k){
    var x = K.seen[k], i = x.t === 'ok' ? 0 : x.t === 'huy' ? 2 : 1, ten = x.s || '(không ghi)', a = N[ten] = N[ten] || [0, 0, 0, 0]; a[i]++; if (i === 1 && x.c) a[3]++;
    if (i === 2){ out.cancel++; return; } out.reg++; if (!i) out.conf++; else if (x.t) out.pending++; else out.other++; if (x.d) out.days[x.d] = (out.days[x.d] || 0) + 1; out.src[ten] = (out.src[ten] || 0) + 1;
  });
  var L = Object.keys(N).map(function(t){ var l = ehtMoi_(t, P), a = N[t]; a.forEach(function(v, i){ O[l][i] += v; }); return [t, l].concat(a); }).sort(function(a, b){ return (b[2] + b[3]) - (a[2] + a[3]); });
  if (L.length > 16){ var du = L.slice(15), g = ['Nguồn khác', 'k', 0, 0, 0, 0]; du.forEach(function(x){ for (var i = 2; i < 6; i++) g[i] += x[i]; }); L = L.slice(0, 15).concat([g]); }
  out.kh = { tt: K.tt ? 1 : 0, ck: K.ck ? 1 : 0, o: O, ng: L }; return out;
}
/* bản gọn để giữ trong đệm rồi tính lại theo đối tác của từng sự kiện */
function ehtGon_(K){ var M = {}; Object.keys(K.seen).forEach(function(k){ var x = K.seen[k], q = JSON.stringify([x.s, x.t, x.c, x.d]); M[q] = (M[q] || 0) + 1; }); return { n: K.n, tt: K.tt, ck: K.ck, g: Object.keys(M).map(function(q){ return JSON.parse(q).concat(M[q]); }) }; }
function ehtNo_(G){ var K = { n: G.n, tt: G.tt, ck: G.ck, seen: {} }, i = 0; (G.g || []).forEach(function(x){ for (var j = 0; j < x[4]; j++) K.seen[i++] = { s: x[0], t: x[1], c: x[2], d: x[3] }; }); return K; }
/* danh sách đối tác vừa đổi ⇒ xếp lại người mời theo tên nguồn đã đếm */
function ehtLai_(kh, P){ if (!kh || !kh.ng) return kh; kh.o = { m: [0, 0, 0, 0], n: [0, 0, 0, 0], k: [0, 0, 0, 0], u: [0, 0, 0, 0] }; kh.ng.forEach(function(x){ x[1] = x[0] === 'Nguồn khác' ? 'k' : ehtMoi_(x[0], P); for (var i = 0; i < 4; i++) kh.o[x[1]][i] += x[i + 2]; }); return kh; }

/* số liệu gộp dùng cho email, ghi kèm mỗi thư */
function ehtSo_(st, R){ var kh = R && R.f && R.f.kh, o = kh && kh.o, c = function(k){ return o ? o[k][0] + o[k][1] : null; }; return { r: st.reg, t: st.target, tt: kh ? kh.tt : 0, ck: kh ? kh.ck : 0, ok: kh && kh.tt ? o.m[0] + o.n[0] + o.k[0] + o.u[0] : null, cho: kh && kh.tt ? o.m[1] + o.n[1] + o.k[1] + o.u[1] : null, m: c('m'), n: c('n'), k: c('k'), u: c('u') }; }
function ehtCua_(pt, R){ var kh = R && R.f && R.f.kh, q = ehNorm_(ehS_(pt.srcKey) || ehS_(pt.name)); if (!kh || !kh.tt || !q) return null; var a = [0, 0]; kh.ng.forEach(function(x){ var k = ehNorm_(x[0]); if (k && k !== 'khong ghi' && (k.indexOf(q) >= 0 || q.indexOf(k) >= 0)){ a[0] += x[2]; a[1] += x[3]; } }); return a; }
/* các dòng số liệu trong thư gửi đối tác */
function ehtDong_(ev, pt, st, R){
  var s = ehtSo_(st, R), L = [], chua = s.ck ? 'Đã điền thông tin, chưa hoàn tất chuyển khoản' : 'Đã điền thông tin, chưa hoàn tất đăng ký';
  L.push(['Tổng số khách đăng ký', st.reg + (st.target ? ' / mục tiêu ' + st.target + ' (' + st.pct + '%)' : '')]);
  if (s.ok != null) L.push(['Đã hoàn tất đăng ký', String(s.ok)], [chua, String(s.cho)]);
  if (st.target > st.reg && st.dleft != null && st.dleft >= 0) L.push(['Còn thiếu so với mục tiêu', (st.target - st.reg) + ' khách']);
  if (s.m != null && (s.m || s.n || s.k)){ L.push(['MANI Medical Hanoi mời', s.m + ' khách'], ['Nhà phân phối, đại lý mời', s.n + ' khách']); if (s.k) L.push(['Đơn vị khác mời', s.k + ' khách']); }
  var me = st.byP.filter(function(x){ return x.id === ehS_(pt.id); })[0] || {}, a = ehtCua_(pt, R);
  if (me.n != null) L.push(['Đăng ký qua ' + ehS_(pt.name), me.n + (me.quota ? ' / chỉ tiêu ' + me.quota : '') + ' khách' + (a && (a[0] || a[1]) ? ' (hoàn tất ' + a[0] + ', chưa hoàn tất ' + a[1] + ')' : '')]);
  return L;
}
function ehtNt_(n){ var x = ehClean2_(n); x.co = ehS_(x.body) ? 1 : 0; delete x.body; return x; }   /* dòng thông báo gửi về app: không kèm nội dung thư */

/* ② gửi nhiều bên */
function ehtGui_(ss, me, d, ev, now){
  var L = (d.to || []).slice(0, EHT.MAX + 1), rule = /^(prog|thieu|final|manual)$/.test(ehS_(d.ruleId)) ? ehS_(d.ruleId) : 'prog'; if (!L.length) return { ok:false, error:'Chọn ít nhất một nơi nhận.' }; if (L.length > EHT.MAX) return { ok:false, error:'Mỗi lần gửi tối đa ' + EHT.MAX + ' nơi nhận.' };
  var P = ehRead_(ss, 'PARTNERS'), cua = P.filter(function(p){ return ehS_(p.eventId) === ehS_(ev.id); }), laMail = function(s){ return !!s && s.split(',').every(function(x){ return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x); }); }, sach = function(s){ return ehS_(s).replace(/[;\s]+/g, ',').replace(/^,+|,+$/g, ''); }, T = [], loi = '';
  L.some(function(x){   /* kiểm hết trước rồi mới gửi: không gửi dở dang vì một dòng nhập sai */
    var p = x.pid ? cua.filter(function(q){ return ehS_(q.id) === ehS_(x.pid); })[0] : cua.filter(function(q){ return ehNorm_(q.name) === ehNorm_(x.name); })[0], em = sach(x.email), moi = !p;
    if (!p && !ehS_(x.name)){ loi = 'Có nơi nhận chưa ghi tên.'; return true; } if (em && !laMail(em)){ loi = 'Email của ' + (ehS_(x.name) || ehS_(p.name)) + ' chưa đúng.'; return true; } if (!em && !(p && ehS_(p.email))){ loi = (ehS_(x.name) || ehS_(p.name)) + ' chưa có email.'; return true; }
    if (!p) p = { id: 'P' + Utilities.getUuid().replace(/-/g, '').slice(0, 8).toUpperCase(), eventId: ev.id, name: ehS_(x.name), kind: EHG.KINDS.indexOf(ehS_(x.kind)) >= 0 ? ehS_(x.kind) : 'NPP', contact: ehS_(x.contact), email: em, cc: sach(x.cc), quota: '', srcKey: '', token: ehgTok_(), active: 'Có', note: '', by: me.pic, at: now, sample: ehS_(ev.sample) ? 'x' : '' };
    if (T.some(function(q){ return q.p.id === p.id; })) return false; T.push({ p: p, moi: moi, sua: !moi && em && em !== sach(p.email) ? em : '' }); return false;
  });
  if (loi) return { ok:false, error: loi };
  T.forEach(function(q){ if (q.moi){ ehAppend_(ss, 'PARTNERS', EH.COLS.PARTNERS, [q.p]); cua.push(q.p); } else if (q.sua){ q.p.email = q.sua; q.p.by = me.pic; q.p.at = now; ehPut_(ss, 'PARTNERS', EH.COLS.PARTNERS, q.p); } });
  var R = ehgRegGet_(ss)[ev.id] || {}, today = ehIso_(new Date()); if (R.f && R.f.kh) ehtLai_(R.f.kh, cua); var st = ehgStats_(ev, R, cua, today), snap = JSON.stringify(ehtSo_(st, R)), lot = 'L' + ehgTok_().slice(0, 8), rows = [], kq = [];
  T.forEach(function(q){ var m = ehgMail_(ev, q.p, rule, st, d.intro, R), r = ehgSend_(ev, q.p, m, me); kq.push({ name: ehS_(q.p.name), ok: !!r.ok, err: r.err || '', note: r.note || '' });
    rows.push({ id: 'PN' + ehgTok_().slice(0, 10), key: '', eventId: ev.id, ruleId: rule, partnerId: q.p.id, to: m.to, cc: m.cc, subject: m.subject, mode: 'manual', status: r.ok ? 'Đã gửi' : 'Lỗi', due: today, sentAt: now, by: me.pic, note: r.err || r.note || '', sample: ehS_(ev.sample) ? 'x' : '', snap: snap, body: m.text, lot: lot }); });
  ehAppend_(ss, 'PNOTICE', EH.COLS.PNOTICE, rows);
  /* thông báo đang chờ bấm Gửi của đúng những nơi vừa gửi ⇒ coi như đã gửi, không nhắc lại */
  var da = {}; kq.forEach(function(x, i){ if (x.ok) da[T[i].p.id] = 1; }); ehRead_(ss, 'PNOTICE').forEach(function(n){ if (ehS_(n.eventId) === ehS_(ev.id) && ehS_(n.status) === 'Chờ gửi' && da[ehS_(n.partnerId)] && ehS_(n.ruleId) !== 'final'){ n.status = 'Bỏ qua'; n.note = 'Đã gửi trong thư ngày ' + ehD2_(today); n.by = me.pic; n.sentAt = now; ehPut_(ss, 'PNOTICE', EH.COLS.PNOTICE, n); } });
  var ok = kq.filter(function(x){ return x.ok; }).length; ehLog_(ss, me, 'Email tuyển sinh', ev.id, '', EHG.RULE_VI[rule] + ' · gửi ' + ok + '/' + kq.length + ': ' + kq.map(function(x){ return x.name + (x.ok ? '' : ' (lỗi)'); }).join(', ').slice(0, 300));
  return { ok:true, sent: ok, kq: kq, partners: ehRead_(ss, 'PARTNERS').filter(function(p){ return ehS_(p.eventId) === ehS_(ev.id); }).map(ehClean2_), notices: ehRead_(ss, 'PNOTICE').filter(function(x){ return ehS_(x.eventId) === ehS_(ev.id); }).map(ehtNt_) };
}
/* ③ đọc lại một thư */
function ehNotice_(p){
  var ss = ehBook_(), me = ehMe_(p, ss); if (me.err) return { ok:false, code:'AUTH', error: me.err }; var n = ehRead_(ss, 'PNOTICE').filter(function(x){ return ehS_(x.id) === ehS_(p.nid); })[0]; if (!n) return { ok:false, error:'Không thấy thư này.' };
  var ev = ehRead_(ss, 'EVENTS').filter(function(e){ return ehS_(e.id) === ehS_(n.eventId); })[0]; if (!me.manager && !(ev && EH.ROLES.some(function(r){ return ehS_(ev[r]) === me.pic; }))) return { ok:false, code:'PERM', error:'Nội dung thư chỉ dành cho đội sự kiện và quản lý.' };
  return { ok:true, id: ehS_(n.id), subject: ehS_(n.subject), to: ehS_(n.to), cc: ehS_(n.cc), at: ehS_(n.sentAt), by: ehS_(n.by), body: ehS_(n.body) };
}
