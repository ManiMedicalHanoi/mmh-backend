/* ════════════════════════════════════════════════════════════════════
   MMH_WatchWeekly.gs v1.0 (30/11/2026, người dùng yêu cầu) — TỔNG HỢP TUẦN: MỌI GÓI KẾ HOẠCH LCNT / MỜI THẦU PHÁT SINH TRONG TUẦN CÓ THỂ CÓ SẢN PHẨM MANI
   "Dù có bấm theo dõi hay không, hệ thống không được bỏ sót gói nào có thể có sản phẩm MANI" ⇒ lưới an toàn RỘNG HƠN tin thầu hằng ngày (MMH_WatchArea.gs):
     · nhận gói khớp QUY TẮC nhóm SP MMH hoặc chỉ trùng TỪ KHOÁ (bộ từ khoá tab "Từ khoá sản phẩm MMH" — MMH_WatchSuspect.gs), trong TÊN GÓI / dự toán
       hoặc trong HSMT đã đọc chữ (MMH_WatchText.gs). Mỗi dòng ghi rõ khớp ở đâu (tên gói · HSMT) và mức (quy tắc = chắc · từ khoá = cần xem).
     · tách Nha khoa · Nhãn khoa · Ngoại khoa và loại sản phẩm (nhóm WTQ_GROUPS: Trâm nội nha cầm tay, Dao phẫu thuật nhãn khoa…).
     · nhóm chủ đầu tư: Khách hàng MANI (khớp khách CRM có PIC chăm sóc — bảng TÊN CHUNG · ĐỐI CHIẾU, Tự khớp / Đã xác nhận) ·
       Đã có lịch sử trúng thầu MANI (chưa có PIC chăm sóc — Thông tin thầu MANI ① + `wins` do GitHub gửi từ file thầu NPP / KQTT hãng MANI) · Chủ đầu tư mới (chưa có cả 2).
     · thêm danh sách "Gói vật tư chung của khách hàng MANI chưa đọc được HSMT" (tên gói không có từ khoá ⇒ chỉ HSMT mới biết) để không bỏ sót.
   Tuần = thứ Bảy → thứ Sáu (giờ VN), theo NGÀY ĐĂNG / CẬP NHẬT tin. Email do GitHub gửi từ mmh.notify (tools/notify/tender_weekly.py, workflow
   "Thầu — tổng hợp tuần gói có sản phẩm MANI", thứ Sáu 17:xx). Máy chủ chỉ trả dữ liệu:
     botWeek {key, from, to, wins:[tên chủ đầu tư]} ⇒ {from, to, pkgs:[…], vt:[…], stat, to:[email], cc:[email]}
   Người nhận: Script Property WTW_TO = {"to":["Viet",…],"cc":[…]} (tên PIC), mặc định WTW.TO / WTW.CC.
   ════════════════════════════════════════════════════════════════════ */
/* v1.1 (30/11/2026, chạy thử thật tuần 21–27/11: 32 gói khớp tên, phần lớn nhiễu — "chỉ" ⇐ "chỉ thị màu / chỉ định thầu", "phục hồi" ⇐ "Phục hồi chức năng",
   "răng" ⇐ tên "Bệnh viện Răng Hàm Mặt" trong tên gói thuốc, "dao" ⇐ "dao mổ điện / siêu âm"): TÊN GÓI bỏ tên chủ đầu tư + cụm không phải sản phẩm (WTW.STOP) trước khi so;
   gói chỉ trùng TỪ KHOÁ (không khớp quy tắc) phải qua bộ lọc tên gói vật tư (WTB.VT, MMH_WatchBulk.gs) và không là gói xét nghiệm. Khớp trong HSMT không đổi. */
/* v1.8 (25/12/2026, người dùng: "đã đóng thầu phải nói rõ đóng trong tuần này; gói chưa ra kết quả gồm gói vừa đóng tuần này và gói đã đóng trước đó; có kết quả làm nhóm riêng; ghi giá trị ước tính"):
   mo  = gói ĐÓNG THẦU TRONG TUẦN, chưa có kết quả · mo0 = gói đóng trước đó (≤ WTW.BACK ngày), vẫn chưa có kết quả
   kq  = gói CÓ KẾT QUẢ ĐĂNG TRONG TUẦN có hàng nhóm SP MMH (MANI / nhà phân phối / hãng khác trúng), nodata = 1: đã đăng kết quả mà chưa tải được danh sách hàng
   kh  = giá kế hoạch các mặt hàng nhóm SP MMH (hồ sơ ⇒ quyết định kế hoạch ⇒ suy từ bảo đảm dự thầu)
   est = giá trị ước tính theo giá bán trung bình MMH (MMH_WatchPrice.gs) của từng gói
   late = gói đăng ở tuần trước nhưng hệ thống đọc được hồ sơ sau khi email tuần đó đã gửi ⇒ đưa vào tuần này (trước đây bị bỏ sót) */
const WTW = { VER: '1.10', BACK: 120, LATE: 21, STOP: /phục hồi chức năng|chỉ định|chỉ thị|chỉ tiêu|chỉ số|dao mổ điện|dao điện|dao mổ siêu âm|dao siêu âm|dao động|dao cắt đốt|(?:bệnh viện|bv|trung tâm y tế|viện|khoa)\s+(?:răng[\s-]+hàm[\s-]+mặt|mắt)(?:\s+(?:trung ương|thành phố|tỉnh|tp\.?)[^,;:()]*)?/gi,
  WEAK: /xét nghiệm/i, TO: ['Viet', 'Vinh', 'Phuong', 'Viet Ha', 'Khang', 'Thang'], CC: ['Tuyen', 'Nguyen Ha', 'Giang'], MAX: 800,
  MAP: 'https://manimedicalhanoi.github.io/Tender-Result/map/' };

function wtwDay_(v) {
  if (v instanceof Date) return isNaN(v) ? '' : Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  const s = wtS_(v); let m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s); if (m) return m[0];
  m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
}
/** chuyên khoa của 1 nhóm / 1 từ khoá: "Nha khoa" · "Nhãn khoa" · "Ngoại khoa" (chuỗi spec có thể gồm nhiều, cách ; ,) */
function wtwSpecs_(spec) { return wtS_(spec).split(/[;,]/).map(function (x) { return x.trim(); }).filter(function (x) { return /^(Nha khoa|Nhãn khoa|Ngoại khoa)$/.test(x); }); }

/** chữ ⇒ [{spec, grp, lv:'rule'|'kw', kw}] — quy tắc trước, từ khoá sau */
function wtwHits_(text, G, KW, byName) {
  const out = [], seen = {}, t = wtS_(text); if (!t) return out;
  const add = function (spec, grp, lv, kw) { const k = spec + '|' + grp + '|' + lv; if (seen[k]) return; seen[k] = 1; out.push({ spec: spec, grp: grp, lv: lv, kw: kw || '' }); };
  wtqClassify_(t.slice(0, 240), t).forEach(function (c) { if (!wtqFocus_(c)) return; const g = G[c] || {}; wtwSpecs_(g.spec).forEach(function (s) { add(s, g.name || c, 'rule', ''); }); });
  wtqKwHits_(KW, t).forEach(function (k) {
    const codes = wtS_(k.groups).split(/[;,]/).map(function (x) { return x.trim(); }).filter(String);
    const specs = wtwSpecs_(k.spec.join(';'));
    if (codes.length && !codes.some(wtqFocus_)) return;
    if (codes.length) codes.filter(wtqFocus_).forEach(function (c) { const g = G[c] || byName[c] || {}; (wtwSpecs_(g.spec).length ? wtwSpecs_(g.spec) : specs).forEach(function (s) { add(s, g.name || c, 'kw', k.kw); }); });
    else specs.forEach(function (s) { add(s, '(từ khoá ' + k.kw + ')', 'kw', k.kw); });
  });
  return out;
}
/** chủ đầu tư có lịch sử trúng thầu MANI: Thông tin thầu MANI tab ① (Trúng thầu MANI) + tab ② dòng NPP trúng + `wins` (GitHub: file thầu NPP, KQTT hãng MANI) */
function wtwWinKeys_(wins) {
  const K = {};
  (wins || []).forEach(function (n) { const k = wnKey_(n); if (k) K[k] = 1; });
  try {
    const book = wtbkBook_();
    [[WTBK.TABS.win, null], [WTBK.TABS.npp, /\bwin\b|trúng/i]].forEach(function (x) {
      const sh = book.getSheetByName(x[0]); if (!sh || sh.getLastRow() < 2) return;
      const V = sh.getDataRange().getValues();
      let hr = -1; for (let r = 0; r < Math.min(6, V.length); r++) if (V[r].some(function (c) { return wtS_(c) === 'Chủ đầu tư'; })) { hr = r; break; }
      if (hr < 0) return;
      const ci = V[hr].map(wtS_).indexOf('Chủ đầu tư'), ri = V[hr].map(wtS_).findIndex(function (c) { return /^Kết quả/.test(c); });
      for (let r = hr + 1; r < V.length; r++) {
        if (x[1] && !(ri >= 0 && x[1].test(wtS_(V[r][ri])) && !/không/i.test(wtS_(V[r][ri])))) continue;
        const k = wnKey_(V[r][ci]); if (k) K[k] = 1;
      }
    });
  } catch (e) { Logger.log('wtwWinKeys_: ' + e.message); }
  return K;
}
/** tuần mặc định: thứ Bảy tuần trước → thứ Sáu (hôm nay là thứ Sáu ⇒ tính đến hôm nay) */
function wtwRange_(p) {
  const f = wtwDay_(p.from), t = wtwDay_(p.to);
  if (f && t) return [f, t];
  const now = new Date(), dow = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'u');   // 1 = T2 … 7 = CN
  const back = (dow - 5 + 7) % 7, end = new Date(now.getTime() - back * 864e5);
  return [wtrDay_(new Date(end.getTime() - 6 * 864e5)), wtrDay_(end)];
}
function wtwWeek_(p) {
  const P0 = PropertiesService.getScriptProperties();
  if (wtS_(p.op) === 'mark') {
    const w = wtwDay_(p.to); if (!w) return { ok: false, error: 'thiếu to' };
    P0.setProperty('WTW_SENT_' + w, wtNow_());
    // v1.8: nhớ các số gói đã đưa vào email ⇒ tuần sau biết gói nào còn sót
    const N = typeof p.nos === 'string' ? wtJson_(p.nos, null) : p.nos; if (!N) return { ok: true, sent: w };
    const o = {}; ['kh', 'tb', 'kq'].forEach(function (k) { o[k] = (N[k] || []).map(wtBare_).filter(String).join(','); });
    P0.setProperty('WTW_NOS_' + w, JSON.stringify(o).slice(0, 8900));
    const cut = wtrDay_(new Date(Date.now() - 70 * 864e5));
    P0.getKeys().forEach(function (k) { const m = /^WTW_NOS_(\d{4}-\d\d-\d\d)$/.exec(k); if (m && m[1] < cut) P0.deleteProperty(k); });
    return { ok: true, sent: w, n: ['kh', 'tb', 'kq'].map(function (k) { return (N[k] || []).length; }) };
  }
  // v1.9 (26/12/2026): 1 lượt làm hết việc mất ~5 phút, thêm gói đóng thầu 4 tháng thì vượt 6 phút của Google ⇒ GitHub gọi 4 lượt nhỏ:
  // part = pk (kế hoạch, hồ sơ mời thầu) · mo (đóng thầu chờ kết quả) · kq (có kết quả) · npp (nhà phân phối đang dự); trống = tất cả (cách cũ).
  // Thời gian từng bước ghi vào Script Property WTW_PROF_<part> ngay khi xong bước ⇒ lượt bị Google dừng vẫn biết dừng ở đâu (op=prof). Kết quả giữ 8 phút ⇒ GitHub gọi lại không phải tính lại.
  if (wtS_(p.op) === 'prof') { const o = {}; ['all', 'pk', 'mo', 'kq', 'npp'].forEach(function (k) { o[k] = wtJson_(P0.getProperty('WTW_PROF_' + k), null); }); return { ok: true, prof: o }; }
  const T0 = Date.now(), R = wtwRange_(p), from = R[0], to = R[1], part_ = /^(pk|mo|kq|npp)$/.test(wtS_(p.part)) ? wtS_(p.part) : '', need = function (k) { return !part_ || part_ === k; };
  const Ch = CacheService.getScriptCache(), rk = 'wtw_r_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify([WTW.VER, from, to, part_, p.pend || '', p.wins || '', p.testTo || '']), Utilities.Charset.UTF_8)).slice(0, 22);
  if (part_ && !wtTrue_(p.fresh)) { const o = wtJson_(wtBigGet_(Ch, rk), null); if (o && o.ok) { o.cached = 1; return o; } }
  const PF = []; let t1 = T0;
  const lap = function (k) { const n = Date.now(); PF.push([k, n - t1]); t1 = n; try { P0.setProperty('WTW_PROF_' + (part_ || 'all'), JSON.stringify({ at: wtNow_(), T: PF }).slice(0, 8000)); } catch (e) {} };
  const done = function (o) { o.part_ = part_; o.prof = PF; o.ms = Date.now() - T0; if (part_) { try { wtBigPut_(Ch, rk, JSON.stringify(o).replace(/[^\x00-\x7f]/g, function (c) { return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4); }), 480); } catch (e) {} } return o; };
  // v1.6: số TBMT NPP của MMH đang dự (GitHub đọc file thầu NPP) ⇒ gói vào email dù HSMT chưa đọc được
  const PEND = {}; (typeof p.pend === 'string' ? wtJson_(p.pend, []) : (p.pend || [])).forEach(function (n) { const b = wtBare_(n); if (b) PEND[b] = 1; });
  const ss = wtBook_(), data = wtLoad_(ss), G = wtqGroups_(), KW = wtrKw_(), byName = {};
  Object.keys(G).forEach(function (c) { byName[G[c].name] = G[c]; }); lap('tin');
  let DOC = {}; try { if (part_ !== 'kq') DOC = wteHitsBy_(); } catch (e) {} lap('hồ sơ');
  let crm = {}; try { if (part_ !== 'kq' && part_ !== 'npp') crm = wnMaps_().inv || {}; } catch (e) {} lap('crm');
  const wins = wtwWinKeys_(typeof p.wins === 'string' ? wtJson_(p.wins, []) : p.wins);
  const H = wtHits_(ss), hb = {}; H.forEach(function (h) { const b = wtBare_(h.no); if (b) (hb[b] = hb[b] || []).push(h); });
  const SRC = wteSrcMap_(H);   // v1.8: tính 1 lần (trước đây dựng lại cho TỪNG tin ⇒ lượt chạy gần 5 phút)
  lap('gói tìm thấy');
  let IA = {}; try { if (part_ !== 'kq') IA = wtabItems_(); } catch (e) {} lap('danh mục');
  const PT = wtpTable_(false), META = wtwMeta_(H), LATE = wtwLateFn_(P0, to), lateFrom = wtrDay_(new Date(new Date(from + 'T12:00:00+07:00').getTime() - WTW.LATE * 864e5));
  const vt = wtbNameFn_(wtbVtP_(false)), vtK = wtbNameFn_(wtbVtP_(true)), EXC = new RegExp(WTB.VT.exc, 'i');
  const clean = function (txt, inv) {
    let t = wtS_(txt).normalize('NFC');
    const iv = wtS_(inv).normalize('NFC').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (iv.length > 6) t = t.replace(new RegExp(iv, 'gi'), ' ');
    return t.replace(WTW.STOP, ' ');
  };
  const STG = { khmt: 'Kế hoạch LCNT', tbmt: 'Mời thầu' }, pick = {}, vtList = [], stat = { kh: 0, tb: 0, inRange: 0, hsmtRead: 0, hsmtNot: 0 };
  if (need('pk')) ['khmt', 'tbmt'].forEach(function (type) {
    (data[type] || []).forEach(function (r) {
      const d = wtwDay_(r.upd || r.date); if (!d || d < lateFrom || d > to) return;
      const old = d < from; if (old && !LATE(type === 'khmt' ? 'kh' : 'tb', wtBare_(r.no), d, wtwReadAt_(DOC[wtBare_(r.no)]))) return;
      const b = wtBare_(r.no) || (type + ':' + wtNorm_(r.inv) + ':' + wtNorm_(r.name)).slice(0, 120);
      const key = type + '|' + b; if (pick[key] && pick[key].day >= d) return;
      if (!old) stat.inRange++;
      const inv = wtS_(r.inv), ik = wtNorm_(inv), wk = wnKey_(inv);
      const cust = (crm[ik] || []).map(function (x) { return { src: x[0], code: x[1], name: x[2], pic: x[4] }; });
      const tag = cust.length ? 'cust' : wins[wk] ? 'win' : 'new';
      // v1.2 (01/12/2026, người dùng): KHÔNG đoán theo tên gói — chỉ dòng danh mục đọc được trong hồ sơ (HSMT / QĐ KHLCNT), kèm link file
      const hits = [];
      // HSMT / tài liệu đã đọc chữ (TBMT; KHLCNT có quyết định phê duyệt)
      const docs = DOC[wtBare_(r.no)] || [], hs = hb[wtBare_(r.no)] || [];
      const read = docs.some(function (x) { return /từ khoá/.test(x.status); });
      const hasFile = hs.some(function (h) { return (h.files || []).some(function (f) { return f && WTE.DOC_RE.test(wtS_(f.kind) + ' ' + wtS_(f.name)); }) || ((h.info || {}).agentFiles || []).some(function (a) { return a && /chương|hsmt|yêu cầu/i.test(wtS_(a.type) + ' ' + wtS_(a.name)); }); });
      const ctx = wtS_(r.name) + ' ' + inv, LL = wtwLines_(wtBare_(r.no), DOC, IA, ctx), plan = wtwPlan_(LL, wtBare_(r.no), IA, META, null, PT);
      LL.forEach(function (h) {
        const g = byName[h.grp] || null, specs = g ? wtwSpecs_(g.spec) : [h.sp === 'dent' ? 'Nha khoa' : 'Nhãn khoa'];
        specs.forEach(function (s) { hits.push({ spec: s, grp: h.grp || '(từ khoá ' + h.kw + ')', lv: h.lv, kw: h.kw, where: h.kind, snip: h.snip, url: h.url, item: h.item, ev: h.ev, iq: h.iq }); });   // v1.5: ev = đánh giá cấu hình (pkg_eval.py)
      });
      const hsmt = type === 'khmt' ? '' : read ? 'Đã đọc' : docs.length ? 'Không đọc được chữ' : hasFile ? 'Đã tải, chưa đọc' : 'Chưa tải HSMT';
      if (type === 'tbmt' && !old) { if (read) stat.hsmtRead++; else stat.hsmtNot++; }
      const it = { stage: STG[type], type: type, no: wtS_(r.no), name: wtS_(r.name).slice(0, 300), proj: wtS_(r.proj).slice(0, 200), inv: inv, prov: wtS_(r.prov), day: d,
        price: wtrNum_(r.price), close: type === 'tbmt' ? wtwDay_(r.open) : '', form: wtS_(r.form), tag: tag, cust: cust.slice(0, 4), hsmt: hsmt,
        link: WTW.MAP + '?pk=' + encodeURIComponent(wtS_(r.no)) + '&pv=' + encodeURIComponent(wtS_(r.prov)) + (type === 'tbmt' ? '&fl=1' : '') };
      const src = SRC[wtBare_(r.no)] || {};   // v1.4 (01/12/2026): link nguồn — HSMT, tài liệu đã tải, trang gói muasamcong
      it.src = { page: src.page || '', hsmt: src.hsmt || '', files: src.files || [], doc: (hits.filter(function (h) { return h.url; })[0] || {}).url || '' };
      if (old) { it.late = 1; stat.late = (stat.late || 0) + 1; }
      if (hits.length) { it.hits = hits.slice(0, 40); it.kh = plan; it.est = wtwPkgEst_(PT, wtBare_(r.no), DOC, IA, ctx); pick[key] = it; return; }
      if (old) return;
      if (type === 'tbmt' && PEND[wtBare_(r.no)]) { it.hits = []; it.npp = 1; pick[key] = it; return; }
      // không có từ khoá: gói vật tư chung của khách hàng MANI mà HSMT chưa đọc được ⇒ cần xem tay
      if (type === 'tbmt' && tag === 'cust' && !read && vt(r.name) && !EXC.test(wtS_(r.name)) && !vtList.some(function (x) { return x.no === it.no; })) vtList.push(it);
    });
  });
  const pkgs = Object.keys(pick).map(function (k) { return pick[k]; });
  // v1.3 (01/12/2026, người dùng: tránh trùng): gói đã báo trong email sáng / chuông (RH_Notify 3 app thầu) trong tuần ⇒ nhãn "đã báo dd/mm"
  lap('kế hoạch, mời thầu');
  if (need('pk')) try { const SN = wtwSeen_(from); pkgs.concat(vtList).forEach(function (x) { const z = SN[wtBare_(String(x.no || '').toUpperCase())]; if (z) x.seen = { at: z.at, who: z.who.slice(0, 6) }; }); stat.seen = pkgs.filter(function (x) { return x.seen; }).length; }
  catch (e) { stat.seenErr = String(e.message || e).slice(0, 120); }
  pkgs.forEach(function (x) { x.lv = x.hits.some(function (h) { return h.lv === 'rule'; }) ? 'rule' : x.npp ? 'npp' : 'kw'; if (x.type === 'khmt') stat.kh++; else stat.tb++; });
  const ORD = { cust: 0, win: 1, new: 2 };
  pkgs.sort(function (a, b) { return ORD[a.tag] - ORD[b.tag] || (a.lv === b.lv ? 0 : a.lv === 'rule' ? -1 : 1) || String(b.day).localeCompare(String(a.day)); });
  // v1.5 (04/12/2026, người dùng: "tổng hợp theo các bước, giảm dần: đã đóng thầu (MANI tham dự ⇒ bảng nhà thầu + đánh giá sơ bộ) · đã ra HSMT (MANI dự? cấu hình mở / đóng)
  // · đã ra kế hoạch (dao hay chỉ…)"): gói ĐÓNG THẦU trong tuần có sản phẩm MANI (HSMT đã đọc) hoặc NPP của MMH dự (Thông tin thầu MANI ②) + nhà thầu / hạng giá.
  const KQS = wtwKqSet_(data);
  lap('đã báo');
  const mo = need('mo') ? wtwClosed_(data, DOC, from, to, crm, wins, SRC, PEND, IA, PT, KQS, META) : []; lap('đóng thầu');
  const moWk = mo.filter(function (x) { return x.wk; }), mo0 = mo.filter(function (x) { return !x.wk; }); stat.mo = moWk.length; stat.mo0 = mo0.length;
  let kq = []; if (need('kq')) try { kq = wtwResults_(data, from, to, lateFrom, PEND, KQS, LATE, SRC); } catch (e) { stat.kqErr = String(e.message || e).slice(0, 160); }
  stat.kq = kq.length; lap('kết quả');
  // v1.7 (04/12/2026, người dùng: "đầu email tổng hợp toàn bộ gói NPP / đại lý của MANI đang tham dự, theo nhóm, mặt hàng, giá trị USD, khả năng cao / thấp, doanh số")
  let part = []; if (need('npp')) try { part = wtwPart_(data, DOC, PEND, SRC, IA, PT, KQS, META); } catch (e) { stat.partErr = String(e.message || e).slice(0, 160); }
  stat.part = part.length; lap('nhà phân phối dự');
  const P = PropertiesService.getScriptProperties(), cfg = wtJson_(P.getProperty('WTW_TO'), {}) || {};
  const mails = function (L) { const o = []; (L || []).forEach(function (pic) { const m = wtrMailOf_(pic); if (m && o.indexOf(m) < 0) o.push(m); }); return nppmBoth_(mmhAddr_(o)); };   // mmh.product nhận cả @mani.inc + @manimedicalhanoi.com (như email thầu NPP)
  const test = wtS_(p.testTo), toN = test ? [test] : cfg.to || WTW.TO, ccN = test ? [] : cfg.cc || WTW.CC;
  if (part_ && part_ !== 'pk') return done(part_ === 'mo' ? { ok: true, from: from, to: to, mo: moWk, mo0: mo0, stat: stat } : part_ === 'kq' ? { ok: true, from: from, to: to, kq: kq, stat: stat } : { ok: true, from: from, to: to, part: part, stat: stat });
  return done({ ok: true, v: WTW.VER, from: from, to: to, mo: moWk, mo0: mo0, kq: kq, part: part, pkgs: pkgs.slice(0, WTW.MAX), more: Math.max(0, pkgs.length - WTW.MAX), vt: vtList.slice(0, 200), stat: stat,
    winKeys: Object.keys(wins).length, sent: P0.getProperty('WTW_SENT_' + to) || '', toNames: toN, ccNames: ccN, toMails: mails(toN), ccMails: mails(ccN).filter(function (m) { return mails(toN).indexOf(m) < 0; }) });
}

/** v1.3: số TBMT / KHLCNT đã có trong thông báo thầu (RH_Notify, Training Master) từ ngày `from` ⇒ { no: {at:'dd/MM', who:[PIC]} } — ngày báo SỚM nhất.
    Chỉ đọc ≤ 8.000 dòng cuối (sheet ghi nối tiếp theo thời gian). Thông báo nhiều gói (Thông tin thầu MANI) cũng tính cho từng số trong đó. */
function wtwSeen_(from) {
  const sh = SpreadsheetApp.openById(WT.MASTER_ID).getSheetByName('RH_Notify'); if (!sh) return {};
  const last = sh.getLastRow(); if (last < 2) return {};
  const n = Math.min(8000, last - 1), V = sh.getRange(last - n + 1, 1, n, 8).getValues();
  const APPS = { 'Theo dõi gói thầu': 1, 'Thông tin thầu MANI': 1, 'Theo dõi thầu': 1 }, f0 = String(from || '').slice(0, 10), out = {};
  const tz = 'Asia/Ho_Chi_Minh', RE = /\b((?:IB|PL)\d{8,12})/g;
  for (let i = V.length - 1; i >= 0; i--) {
    const r = V[i]; if (!APPS[wtS_(r[3])] || wtS_(r[4]) === 'snap') continue;
    const at = r[1] instanceof Date ? r[1] : new Date(r[1]); if (isNaN(at)) continue;
    const day = Utilities.formatDate(at, tz, 'yyyy-MM-dd'); if (day < f0) break;
    const who = wtS_(r[2]), txt = [r[5], r[6], r[7]].map(wtS_).join(' '); let m; RE.lastIndex = 0;
    while ((m = RE.exec(txt))) {
      const o = out[m[1]] = out[m[1]] || { d: day, who: [] };
      if (day < o.d) o.d = day;
      if (who && o.who.indexOf(who) < 0) o.who.push(who);
    }
  }
  Object.keys(out).forEach(function (k) { out[k].at = out[k].d.slice(8, 10) + '/' + out[k].d.slice(5, 7); });
  return out;
}

/** v1.8 — giờ sớm nhất một tài liệu của gói có dòng hàng nhóm SP MMH được xác nhận (chưa có ⇒ '') */
function wtwReadAt_(docs) {
  let t = ''; (docs || []).forEach(function (d) { if (!(d.hits || []).length) return; const x = d.aiAt || d.at || ''; if (x && (!t || x < t)) t = x; });
  return t;
}
/** gói đăng từ tuần trước còn sót? ⇒ hàm (loại kh|tb|kq, số, ngày đăng, giờ đọc được). Tuần đã nhớ danh sách gói ⇒ so danh sách; tuần chưa nhớ (trước 25/12/2026) ⇒ so giờ đọc với giờ gửi email tuần đó */
function wtwLateFn_(P0, to) {
  const all = P0.getProperties(), IN = { kh: {}, tb: {}, kq: {} }, HAS = {};
  Object.keys(all).forEach(function (k) {
    const m = /^WTW_NOS_(\d{4}-\d\d-\d\d)$/.exec(k); if (!m || m[1] >= to) return;   // chính tuần đang dựng (gửi lại) không tính
    HAS[m[1]] = 1; const j = wtJson_(all[k], {}) || {};
    Object.keys(IN).forEach(function (t) { wtS_(j[t]).split(',').forEach(function (b) { if (b) IN[t][b] = 1; }); });
  });
  return function (t, b, day, readAt) {
    if (!b || IN[t][b]) return false;
    const d = new Date(day + 'T12:00:00+07:00'), dow = +Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'u'), fri = wtrDay_(new Date(d.getTime() + ((5 - dow + 7) % 7) * 864e5));
    if (HAS[fri]) return true;
    const sent = wtS_(all['WTW_SENT_' + fri]); return !!(sent && readAt && readAt > sent);
  };
}
/** v1.8 — MỌI dòng hàng nhóm SP MMH của 1 gói: dòng Claude xác nhận khi đọc chữ (DOC) + dòng chỉ có trong danh mục hàng hóa đầy đủ (IA — đọc thẳng ảnh trang scan).
    25/12/2026: gói PL2600470696 có 2 dòng dao (STT 378, 379), bản đọc chữ dính 2 dòng làm một nên email chỉ hiện 1.
    ⇒ [{grp, code, sp: dent|surg, item, snip, ev, iq: {q, u, pu, pt, s}, url, kind}] */
function wtwLines_(b, DOC, IA, ctx) {
  const rows = (IA[b] || []).map(function (l) { return [l.item, l.u, l.q, l.pu || 0, l.pt || 0, l.code, l.lot, l]; }), used = [], out = [];
  (DOC[b] || []).forEach(function (dc) { (dc.hits || []).forEach(function (h) {
    const m = wtqyMatch_(rows, h), q = wtwHitQ_(h), cd = wtwCode_(typeof h.high === 'string' ? h.high : '', wtS_(h.item) || h.snip, ctx), mv = cd && cd !== h.high && wtqGroups_()[cd];
    if (m) used.push(m[7]);
    out.push({ grp: mv ? mv.name : h.grp, code: cd, sp: mv ? wtabSpec_(cd) : (h.spec || [])[0] || '', item: wtS_(h.item).slice(0, 90), snip: wtS_(h.snip).slice(0, 300), ev: h.ev || null, iq: q, url: dc.url || '', kind: dc.kind || dc.name || 'hồ sơ', lv: h.high ? 'rule' : 'kw', kw: h.kw || '', h: wtS_(h.h).slice(0, 80) });
  }); });
  (IA[b] || []).forEach(function (l) {
    if (used.indexOf(l) >= 0) return;
    const cd = wtwCode_(l.code, l.item, ctx), mv = cd !== l.code && wtqGroups_()[cd];
    out.push({ grp: mv ? mv.name : l.grp, code: cd, sp: wtabSpec_(cd), item: wtS_(l.item).slice(0, 90), snip: l.lot || '', ev: null, iq: l.q ? { q: l.q, u: l.u, pu: l.pu || 0, pt: l.pt || 0, s: 'dm' } : (l.pu ? { q: 0, u: l.u, pu: l.pu, pt: l.pt || 0 } : null), url: l.url || '', kind: l.k || 'Danh mục hàng hóa', lv: 'rule', kw: '', h: l.lot || '' });
  });
  return out;
}
/** 26/12/2026: số lượng · đơn giá của 1 dòng hồ sơ: danh mục hàng hóa đầy đủ / dòng chữ trước (wtqyOf_), không có ⇒ số đọc ở bước đối chiếu cấu hình (h.ev, s = 'ev').
    Trước đây dòng chỉ có số ở h.ev không được tính giá trị ước tính và lọt qua bước chặn giá vô lý (An Bình: composite 138 triệu đồng / tuýp). */
function wtwHitQ_(h) {
  const z = wtqyOf_(h) || {}, e = h.ev || {};
  if (z.src === 'amb') return { q: 0, u: wtS_(z.unit), pu: 0, pt: 0, s: 'amb' };
  const o = { q: +z.qty || 0, u: wtS_(z.unit), pu: +z.price || 0, pt: +z.amt || 0, s: wtS_(z.src) };
  if (!o.q && +e.q > 0) { o.q = +e.q; o.u = o.u || wtS_(e.u); o.pu = o.pu || +e.pu || 0; o.pt = o.pt || +e.pt || 0; o.s = 'ev'; }
  return o;
}
/** 26/12/2026: chỉ khâu cỡ 9-0 trở lên, hoặc 8-0 trong gói chuyên khoa mắt, là chỉ khâu nhãn khoa dù bước đọc hồ sơ xếp vào nha khoa (BV ĐK Trung ương Cần Thơ) */
function wtwCode_(code, item, ctx) {
  if (code !== 'NK-CHI') return code;
  const m = /(?:^|\D)(\d{1,2})\s*[-\/.,]\s*0(?!\d)/.exec(wtS_(item)), z = m ? +m[1] : 0;
  return z <= 12 && (z >= 9 || (z === 8 && /mắt|nhãn khoa/i.test(wtS_(ctx).normalize('NFC')))) ? 'MK-CHI' : code;
}
/** số phần trong tên phần / cột phần: "Lô/phần 2" · "Phần 378" · "2" ⇒ '2' */
function wtwLotNo_(s) { const m = /(?:phần|phan|lô|lo)\D{0,4}(\d{1,4})\b|^\s*(\d{1,4})\s*$/i.exec(wtS_(s)); return m ? String(+(m[1] || m[2])) : ''; }
/** v1.8 — GIÁ KẾ HOẠCH của các dòng hàng nhóm SP MMH (đồng). Thứ tự: ① đơn giá / thành tiền ghi trong chính hồ sơ ② quyết định phê duyệt kế hoạch của gói (Mã KHLCNT), cùng mặt hàng + cùng số lượng
    ③ suy từ bảo đảm dự thầu của phần (chỉ sau khi mở thầu). Ghi thẳng vào l.iq.pu / pt, l.iq.src = 'hs' | 'kh' | 'bd'. ⇒ { vnd, n (số dòng có giá), m (số dòng), src } */
function wtwPlan_(L, b, IA, meta, bid, PT) {
  const o = { vnd: 0, n: 0, m: L.length, src: '' }, M = meta[b] || {}, S = {}, seen = {};
  const PL = M.plan && IA[M.plan] ? IA[M.plan].filter(function (l) { return l.pu > 0 || l.pt > 0; }).map(function (l) { return [l.item, l.u, l.q, l.pu || 0, l.pt || 0, l.code, l.lot]; }) : [];
  const k = M.sec > 0 && M.price > 0 ? M.sec / M.price : 0, lots = (bid && bid.lots) || {}, LN = {};
  if (k >= 0.008 && k <= 0.032) Object.keys(lots).forEach(function (lk) { const z = lots[lk]; if (!z.bd) return; const v = z.bd / k; if (z.min && v < z.min * 0.9 && z.n > 1) return; const no = wtwLotNo_(z.nm); LN[lk] = { v: v, no: no, cd: wtqClassify_(wtS_(z.nm).slice(0, 200), wtS_(z.nm))[0] || '', tk: z.nm }; });
  L.forEach(function (l) {
    const q = l.iq = l.iq || {}; let amt = q.s === 'amb' ? 0 : (q.pt || (q.q && q.pu ? q.q * q.pu : 0)), src = amt ? 'hs' : '';
    const tl = function (v) { const e = PT && q.q > 0 ? wtpEst_(PT, l.code, l.item, '', wtwUnit_(q.u), q.q, wtS_(q.u) + ' ' + wtS_(l.snip), 0) : null; return e && e.usd ? v / 26000 / e.usd : 0; }, odd = function (k0) { return k0 && (k0 > 25 || k0 < 0.04); };
    if (q.s === 'ev' && amt && odd(tl(amt))) { amt = 0; src = ''; q.q = 0; q.pu = 0; q.pt = 0; q.s = 'amb'; }   // số lượng và giá cùng đọc từ 1 dòng chữ mà không khớp nhau ⇒ không in số nào
    if (!amt && !q.pu && q.s !== 'amb' && l.ev && (l.ev.pt || l.ev.pu)) { q.pu = l.ev.pu || 0; amt = l.ev.pt || (q.q || l.ev.q || 0) * q.pu; src = amt ? 'hs' : ''; }
    if (!amt && PL.length) { const m = wtqyMatch_(PL, { item: l.item, snip: l.snip, high: l.code }); if (m && (!q.q || q.s === 'ev' || !m[2] || +m[2] === +q.q)) { amt = m[4] || m[2] * m[3]; q.pu = m[3]; if ((!q.q || q.s === 'ev') && m[2]) { q.q = m[2]; q.u = m[1] || q.u; } if (amt && q.q) q.s = 'dm'; src = 'kh'; } }
    if (!amt) { const no = wtwLotNo_(l.h || l.snip), ks = Object.keys(LN).filter(function (x) { return (no && LN[x].no === no) || (l.h && l.h.toUpperCase().indexOf(x) >= 0 && x); });
      const same = no ? L.filter(function (y) { return wtwLotNo_(y.h || y.snip) === no; }).length : 0;
      if (ks.length === 1 && same <= 1) { amt = LN[ks[0]].v; src = 'bd'; } }
    if (!amt || amt > 5e11) return;
    // 26/12/2026: chặn số vô lý — phần thầu gồm nhiều mặt hàng thì giá suy từ bảo đảm là của CẢ PHẦN (Đức Giang: 3,34 tỷ cho 1 dòng chỉ 10/0) ⇒ giá suy ra chỉ nhận khi có số lượng
    // và bằng 0,8–8 lần giá MMH bán nhà phân phối; giá đọc từ hồ sơ bỏ khi lệch quá 25 lần (đọc nhầm cột)
    const k0 = tl(amt);
    if (src === 'bd' && !(k0 >= 0.8 && k0 <= 8)) return;
    if (src !== 'bd' && odd(k0)) { q.pu = 0; q.pt = 0; return; }
    if (!q.pu && q.q) q.pu = Math.round(amt / q.q);
    if (!q.pt) q.pt = Math.round(amt); q.src = src; S[src] = 1;
    const key = [l.grp, l.item, q.q, q.pu].join('|'); if (seen[key] && src !== 'bd') return; seen[key] = 1;   // cùng dòng nằm ở 2 tài liệu
    o.vnd += amt; o.n++;
  });
  o.vnd = Math.round(o.vnd); o.src = Object.keys(S).join(','); return o;
}
/** số gói ⇒ { plan: mã KHLCNT, sec: tổng bảo đảm dự thầu, price: giá gói } từ thông tin bot đọc ở trang gói */
function wtwMeta_(H) {
  const o = {}; H.forEach(function (h) {
    const b = wtBare_(h.no); if (!/^(IB|DC)/.test(b)) return; const I = h.info || {}, F = I.fields || {}, MF = I.moFields || {}, x = o[b] = o[b] || { plan: '', sec: 0, price: 0 };
    x.plan = x.plan || wtBare_(I.planNo || F['Mã KHLCNT'] || MF['Mã KHLCNT']); x.sec = x.sec || wtmtSec_(F['Số tiền bảo đảm dự thầu'] || F['Số tiền đảm bảo dự thầu']);
    x.price = x.price || wtmtSec_(F['Giá gói thầu'] || MF['Giá gói thầu']) || wtrNum_(I.price);
  }); return o;
}
/** giá trị ước tính (USD) của 1 gói theo giá bán trung bình MMH: danh mục hàng hóa đầy đủ trước; chưa có ⇒ tài liệu đọc được nhiều nhất (không cộng nhiều tài liệu, tránh tính 2 lần).
    ⇒ { usd, n: số mặt hàng tính được, m: số mặt hàng nhóm SP MMH } */
/** đơn vị ghi ghép: "sợi/tép", "cái/chiếc" ⇒ cái; "Hộp/6 cây" ⇒ hộp (số cây trong hộp đọc từ chữ) */
function wtwUnit_(u) { const A = wtpFold_(u).split(/[\/,;]|\bhoac\b/).map(function (x) { return x.replace(/[^a-z]/g, ''); }).filter(String); return A.length > 1 ? (A.every(function (x) { return WTP.ONE.test(x); }) ? 'cái' : WTP.PACKU.test(A[0]) ? A[0] : u) : u; }
function wtwPkgEst_(PT, b, DOC, IA, ctx) {
  const unit = wtwUnit_;
  const sum = function (L) { const o = { usd: 0, n: 0, m: L.length }; L.forEach(function (l) { if (!(l.q > 0) || l.q > 1e6) return; const e = wtpEst_(PT, wtwCode_(l.code, l.item, ctx), l.item, '', unit(l.u), l.q, l.u + ' ' + (l.snip || '')); const k = e.usd && l.s === 'ev' && l.pu > 0 ? l.q * l.pu / 26000 / e.usd : 0; if (e.usd && !(k > 25 || (k && k < 0.04))) { o.usd += e.usd; o.n++; } }); return o; };
  let best = sum((IA[b] || []).map(function (l) { return { code: l.code, item: l.item, u: l.u, q: l.q, snip: l.lot }; }));
  (DOC[b] || []).forEach(function (d) {
    const seen = {}, o = sum((d.hits || []).map(function (h) { const q = wtwHitQ_(h); return { code: typeof h.high === 'string' ? h.high : '', item: wtS_(h.item || h.snip).slice(0, 160), u: q.u, q: q.q, pu: q.pu, s: q.s, snip: wtS_(h.snip) }; })
      .filter(function (l) { const k = l.snip || l.item; if (seen[k]) return false; seen[k] = 1; return true; }));
    if (o.usd > best.usd || (!best.usd && o.m > best.m)) best = o;
  });
  best.usd = Math.round(best.usd); return best;
}
/** gói đã đăng kết quả trên muasamcong ⇒ { số: ngày đăng sớm nhất } */
function wtwKqSet_(data) {
  const o = {}; (data.kqdt || []).forEach(function (r) { const b = wtBare_(r.no), d = wtwDay_(r.upd || r.date); if (b && (!o[b] || (d && d < o[b]))) o[b] = d || o[b] || '0'; }); return o;
}
/** v1.8 — gói CÓ KẾT QUẢ trong tuần (ngày đăng kết quả), có hàng nhóm SP MMH. Nguồn: Thông tin thầu MANI ① ② ③.
    ⇒ [{no, b, name, inv, prov, day, appr, close, wk (đóng thầu cũng trong tuần), mani, usd, usdM, npp: [{npp, res}], late, nodata}] */
function wtwResults_(data, from, to, lateFrom, PEND, KQS, LATE, SRC) {
  const base = wtmtBase_(), R = {}, at = function (b) { return R[b] = R[b] || { mani: 0, usd: 0, usdM: 0, appr: '', first: '', inv: '', prov: '', npp: [], grp: {} }; };
  const C = {}; Object.keys(WTMT.COLS).forEach(function (t) { C[t] = {}; WTMT.COLS[t].forEach(function (c, i) { C[t][c] = i; }); });
  const low = function (o, k, v) { if (v && (!o[k] || v < o[k])) o[k] = v; };
  (base.W || []).forEach(function (r) { const c = C.W, o = at(r[c.b]); o.usd += +r[c.usd] || 0; if (r[c.mani]) { o.mani++; o.usdM += +r[c.usd] || 0; } o.inv = o.inv || r[c.inv]; o.prov = o.prov || r[c.prov]; o.appr = o.appr || r[c.appr]; low(o, 'first', r[c.first]); o.grp[r[c.grp]] = 1; });
  (base.O || []).forEach(function (r) { const c = C.O, o = at(r[c.b]); o.usd += +r[c.usd] || 0; o.appr = o.appr || r[c.appr]; low(o, 'first', r[c.first]); o.grp[r[c.grp]] = 1; });
  (base.N || []).forEach(function (r) { const c = C.N; if (r[c.res] === 'P') return; const o = at(r[c.b]); o.inv = o.inv || r[c.inv]; o.prov = o.prov || r[c.prov]; o.appr = o.appr || r[c.appr]; if (!o.npp.some(function (x) { return x.npp === r[c.npp] && x.res === r[c.res]; })) o.npp.push({ npp: r[c.npp], res: r[c.res] }); });
  const KQ = {}, TB = {}; (data.kqdt || []).forEach(function (r) { const b = wtBare_(r.no); if (b && !KQ[b]) KQ[b] = r; }); (data.tbmt || []).forEach(function (r) { const b = wtBare_(r.no); if (b && !TB[b]) TB[b] = r; });
  const Q = {}; (base.N || []).forEach(function (r) { if (r[C.N.res] === 'P') Q[r[C.N.b]] = 1; });
  const out = [], put = function (b, o, day, late) {
    const k = KQ[b] || {}, t = TB[b] || {}, close = wtwDay_(t.open), sm = SRC[b] || {};
    out.push({ no: wtS_(k.no || t.no) || b, b: b, name: wtS_(k.name || t.name).slice(0, 300), inv: wtS_(k.inv || t.inv) || o.inv, prov: wtS_(k.prov || t.prov) || o.prov, day: day, appr: o.appr || '', close: close, wk: close && close >= from && close <= to ? 1 : 0,
      mani: o.mani || 0, usd: Math.round(o.usd || 0), usdM: Math.round(o.usdM || 0), npp: o.npp || [], grp: Object.keys(o.grp || {}), late: late ? 1 : 0, nodata: o.nodata ? 1 : 0, page: sm.page || '',
      link: WTW.MAP + '?pk=' + encodeURIComponent(b) + '&pv=' + encodeURIComponent(wtS_(k.prov || t.prov)) });
  };
  Object.keys(R).forEach(function (b) {
    const o = R[b], day = KQS[b] && KQS[b] !== '0' ? KQS[b] : o.appr; if (!day || day > to || day < lateFrom) return;
    if (day >= from) put(b, o, day, 0); else if (LATE('kq', b, day, o.first)) put(b, o, day, 1);
  });
  Object.keys(Object.assign({}, PEND, Q)).forEach(function (b) { if (KQS[b] && !R[b]) put(b, { nodata: 1 }, KQS[b], 0); });   // nhà phân phối của MMH dự, đã đăng kết quả, chưa tải được danh sách hàng
  out.sort(function (a, b) { return (b.mani ? 1 : 0) - (a.mani ? 1 : 0) || b.npp.length - a.npp.length || b.usd - a.usd; });
  return out.slice(0, 150);
}

/** v1.5: gói ĐÓNG THẦU, CHƯA CÓ KẾT QUẢ (v1.8: đóng trong [from, to] ⇒ wk = 1, đóng trước đó ≤ WTW.BACK ngày ⇒ wk = 0) liên quan MMH ⇒ [{no, name, inv, prov, close, price, tag, lines:[{grp, item, q, u, ev}], npp:[{npp, lot, bid, res}], bid:{n, lots}}] */
function wtwClosed_(data, DOC, from, to, crm, wins, src, PEND, IA, PT, KQS, META) {
  PEND = PEND || {}; const back = wtrDay_(new Date(new Date(to + 'T12:00:00+07:00').getTime() - WTW.BACK * 864e5));
  const NB = {};
  try { const base = wtmtBase_(), ci = {}; WTMT.COLS.N.forEach(function (c, i) { ci[c] = i; });
    base.N.forEach(function (r) { (NB[r[ci.b]] = NB[r[ci.b]] || []).push({ npp: r[ci.npp], lot: r[ci.lot], res: r[ci.res], bid: +r[ci.bid] || 0, winner: r[ci.winner], why: r[ci.why] }); }); } catch (e) {}
  const out = [], seen = {};
  (data.tbmt || []).forEach(function (r) {
    const cl = wtwDay_(r.open), b = wtBare_(r.no); if (!b || seen[b] || !cl || cl < back || cl > to || KQS[b]) return;
    const ctx = wtS_(r.name) + ' ' + wtS_(r.inv), LL = wtwLines_(b, DOC, IA, ctx), lines = LL.slice(0, 12);
    const npp = NB[b] || [];
    if (!lines.length && !npp.length && !PEND[b]) return;
    if (npp.length && npp.every(function (x) { return x.res !== 'P'; })) return;   // Thông tin thầu MANI đã có kết quả
    seen[b] = 1;
    const inv = wtS_(r.inv), ik = wtNorm_(inv), cust = (crm[ik] || []).map(function (x) { return { pic: x[4] }; });
    const sm = src[b] || {};
    out.push({ no: wtS_(r.no), b: b, pend: PEND[b] ? 1 : 0, name: wtS_(r.name).slice(0, 300), inv: inv, prov: wtS_(r.prov), close: cl, price: wtrNum_(r.price), wk: cl >= from ? 1 : 0, est: wtwPkgEst_(PT, b, DOC, IA, ctx), _L: LL, tag: cust.length ? 'cust' : wins[wnKey_(inv)] ? 'win' : 'new',
      cust: cust.slice(0, 3), lines: lines, npp: npp, src: { page: sm.page || '', hsmt: sm.hsmt || '', files: (sm.files || []).slice(0, 6) },
      link: WTW.MAP + '?pk=' + encodeURIComponent(wtS_(r.no)) + '&pv=' + encodeURIComponent(wtS_(r.prov)) });
  });
  if (out.length) { try { const B = wtmtBidders_(out.map(function (x) { return x.b; })); out.forEach(function (x) { x.bid = B[x.b] || null; }); } catch (e) {} }
  out.forEach(function (x) { x.kh = wtwPlan_(x._L, x.b, IA, META, x.bid, PT); delete x._L; });
  out.sort(function (a, b) { return ((b.npp.length || b.pend) ? 1 : 0) - ((a.npp.length || a.pend) ? 1 : 0) || String(b.close).localeCompare(String(a.close)); });
  out.sort(function (a, b) { return b.wk - a.wk; });   // gói đóng trong tuần trước (giữ thứ tự bên trong)
  return out.slice(0, 300);
}

/** v1.7: MỌI gói NPP / đại lý của MMH đang dự, chưa có kết quả — file thầu NPP (PEND, GitHub gửi) + Thông tin thầu MANI ② dòng Pending.
    ⇒ [{b, no, name, inv, prov, close, price, spec, lines:[{grp, item, ev}], npp:[{npp, lot, bid, usd, res, spec, grp}], bid}] — bid = hạng giá từng phần khi đã mở thầu */
function wtwPart_(data, DOC, PEND, src, IA, PT, KQS, META) {
  const NB = {}, want = Object.assign({}, PEND || {});
  try { const base = wtmtBase_(), ci = {}; WTMT.COLS.N.forEach(function (c, i) { ci[c] = i; });
    base.N.forEach(function (r) { const b = r[ci.b]; if (!b) return;
      (NB[b] = NB[b] || []).push({ npp: r[ci.npp], lot: r[ci.lot], res: r[ci.res], bid: +r[ci.bid] || 0, usd: +r[ci.usd] || 0, spec: r[ci.spec], grp: r[ci.grp], inv: r[ci.inv], prov: r[ci.prov], close: r[ci.close] });
      if (r[ci.res] === 'P') want[b] = 1; }); } catch (e) {}
  // gói đã có kết quả ở Thông tin thầu MANI (mọi dòng NPP Win / Fail) ⇒ không còn "đang dự"
  Object.keys(NB).forEach(function (b) { if (NB[b].length && NB[b].every(function (x) { return x.res !== 'P'; })) delete want[b]; });
  const TB = {}; (data.tbmt || []).forEach(function (r) { const b = wtBare_(r.no); if (b && want[b] && !TB[b]) TB[b] = r; });
  const today = wtrDay_(new Date()), out = [];
  Object.keys(want).forEach(function (b) {
    if (KQS[b]) return;   // đã đăng kết quả ⇒ nhóm Có kết quả (wtwResults_)
    const r = TB[b] || {}, N = NB[b] || [], sm = src[b] || {};
    const ctx = wtS_(r.name) + ' ' + wtS_(r.inv), LL = wtwLines_(b, DOC, IA, ctx), lines = LL.slice(0, 12); lines.forEach(function (l) { l.spec = l.sp; });
    out.push({ b: b, no: wtS_(r.no) || b, name: wtS_(r.name).slice(0, 300), inv: wtS_(r.inv) || (N[0] || {}).inv || '', prov: wtS_(r.prov) || (N[0] || {}).prov || '',
      close: wtwDay_(r.open) || (N[0] || {}).close || '', price: wtrNum_(r.price), est: wtwPkgEst_(PT, b, DOC, IA, ctx), _L: LL, lines: lines, npp: N, page: sm.page || '', hsmt: sm.hsmt || '',
      link: WTW.MAP + '?pk=' + encodeURIComponent(b) + '&pv=' + encodeURIComponent(wtS_(r.prov)) });
  });
  const shut = out.filter(function (x) { return x.close && x.close <= today; }).map(function (x) { return x.b; });
  if (shut.length) { try { const B = wtmtBidders_(shut.slice(0, 120)); out.forEach(function (x) { if (B[x.b]) x.bid = B[x.b]; }); } catch (e) {} }
  out.forEach(function (x) { x.kh = wtwPlan_(x._L, x.b, IA, META || {}, x.bid, PT); delete x._L; });
  out.sort(function (a, b) { return String(a.close || '9').localeCompare(String(b.close || '9')); });
  return out.slice(0, 200);
}
