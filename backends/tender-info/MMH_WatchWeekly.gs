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
const WTW = { VER: '1.7', STOP: /phục hồi chức năng|chỉ định|chỉ thị|chỉ tiêu|chỉ số|dao mổ điện|dao điện|dao mổ siêu âm|dao siêu âm|dao động|dao cắt đốt|(?:bệnh viện|bv|trung tâm y tế|viện|khoa)\s+(?:răng[\s-]+hàm[\s-]+mặt|mắt)(?:\s+(?:trung ương|thành phố|tỉnh|tp\.?)[^,;:()]*)?/gi,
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
  if (wtS_(p.op) === 'mark') { const w = wtwDay_(p.to); if (!w) return { ok: false, error: 'thiếu to' }; P0.setProperty('WTW_SENT_' + w, wtNow_()); return { ok: true, sent: w }; }
  const T0 = Date.now(), R = wtwRange_(p), from = R[0], to = R[1];
  // v1.6: số TBMT NPP của MMH đang dự (GitHub đọc file thầu NPP) ⇒ gói vào email dù HSMT chưa đọc được
  const PEND = {}; (typeof p.pend === 'string' ? wtJson_(p.pend, []) : (p.pend || [])).forEach(function (n) { const b = wtBare_(n); if (b) PEND[b] = 1; });
  const ss = wtBook_(), data = wtLoad_(ss), G = wtqGroups_(), KW = wtrKw_(), byName = {};
  Object.keys(G).forEach(function (c) { byName[G[c].name] = G[c]; });
  let DOC = {}; try { DOC = wteHitsBy_(); } catch (e) {}
  let crm = {}; try { crm = wnMaps_().inv || {}; } catch (e) {}
  const wins = wtwWinKeys_(typeof p.wins === 'string' ? wtJson_(p.wins, []) : p.wins);
  const H = wtHits_(ss), hb = {}; H.forEach(function (h) { const b = wtBare_(h.no); if (b) (hb[b] = hb[b] || []).push(h); });
  const vt = wtbNameFn_(wtbVtP_(false)), vtK = wtbNameFn_(wtbVtP_(true)), EXC = new RegExp(WTB.VT.exc, 'i');
  const clean = function (txt, inv) {
    let t = wtS_(txt).normalize('NFC');
    const iv = wtS_(inv).normalize('NFC').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (iv.length > 6) t = t.replace(new RegExp(iv, 'gi'), ' ');
    return t.replace(WTW.STOP, ' ');
  };
  const STG = { khmt: 'Kế hoạch LCNT', tbmt: 'Mời thầu' }, pick = {}, vtList = [], stat = { kh: 0, tb: 0, inRange: 0, hsmtRead: 0, hsmtNot: 0 };
  ['khmt', 'tbmt'].forEach(function (type) {
    (data[type] || []).forEach(function (r) {
      const d = wtwDay_(r.upd || r.date); if (!d || d < from || d > to) return;
      const b = wtBare_(r.no) || (type + ':' + wtNorm_(r.inv) + ':' + wtNorm_(r.name)).slice(0, 120);
      const key = type + '|' + b; if (pick[key] && pick[key].day >= d) return;
      stat.inRange++;
      const inv = wtS_(r.inv), ik = wtNorm_(inv), wk = wnKey_(inv);
      const cust = (crm[ik] || []).map(function (x) { return { src: x[0], code: x[1], name: x[2], pic: x[4] }; });
      const tag = cust.length ? 'cust' : wins[wk] ? 'win' : 'new';
      // v1.2 (01/12/2026, người dùng): KHÔNG đoán theo tên gói — chỉ dòng danh mục đọc được trong hồ sơ (HSMT / QĐ KHLCNT), kèm link file
      const hits = [];
      // HSMT / tài liệu đã đọc chữ (TBMT; KHLCNT có quyết định phê duyệt)
      const docs = DOC[wtBare_(r.no)] || [], hs = hb[wtBare_(r.no)] || [];
      const read = docs.some(function (x) { return /từ khoá/.test(x.status); });
      const hasFile = hs.some(function (h) { return (h.files || []).some(function (f) { return f && WTE.DOC_RE.test(wtS_(f.kind) + ' ' + wtS_(f.name)); }) || ((h.info || {}).agentFiles || []).some(function (a) { return a && /chương|hsmt|yêu cầu/i.test(wtS_(a.type) + ' ' + wtS_(a.name)); }); });
      docs.forEach(function (dc) {
        (dc.hits || []).forEach(function (h) {
          const g = byName[h.grp] || null, specs = g ? wtwSpecs_(g.spec) : (h.spec || []).map(function (s) { return s === 'dent' ? 'Nha khoa' : 'Nhãn khoa'; });
          specs.forEach(function (s) { hits.push({ spec: s, grp: h.grp || '(từ khoá ' + h.kw + ')', lv: h.high ? 'rule' : 'kw', kw: h.kw || '', where: dc.kind || dc.name || 'hồ sơ', snip: wtS_(h.snip).slice(0, 300), url: dc.url || '',
            item: wtS_(h.item).slice(0, 90), ev: h.ev || null, iq: h.iq || null }); });   // v1.5: ev = đánh giá cấu hình (pkg_eval.py)
        });
      });
      const hsmt = type === 'khmt' ? '' : read ? 'Đã đọc' : docs.length ? 'Không đọc được chữ' : hasFile ? 'Đã tải, chưa đọc' : 'Chưa tải HSMT';
      if (type === 'tbmt') { if (read) stat.hsmtRead++; else stat.hsmtNot++; }
      const it = { stage: STG[type], type: type, no: wtS_(r.no), name: wtS_(r.name).slice(0, 300), proj: wtS_(r.proj).slice(0, 200), inv: inv, prov: wtS_(r.prov), day: d,
        price: wtrNum_(r.price), close: type === 'tbmt' ? wtwDay_(r.open) : '', form: wtS_(r.form), tag: tag, cust: cust.slice(0, 4), hsmt: hsmt,
        link: WTW.MAP + '?pk=' + encodeURIComponent(wtS_(r.no)) + '&pv=' + encodeURIComponent(wtS_(r.prov)) + (type === 'tbmt' ? '&fl=1' : '') };
      const src = wteSrcMap_(H)[wtBare_(r.no)] || {};   // v1.4 (01/12/2026): link nguồn — HSMT, tài liệu đã tải, trang gói muasamcong
      it.src = { page: src.page || '', hsmt: src.hsmt || '', files: src.files || [], doc: (hits.filter(function (h) { return h.url; })[0] || {}).url || '' };
      if (hits.length) { it.hits = hits.slice(0, 20); pick[key] = it; return; }
      if (type === 'tbmt' && PEND[wtBare_(r.no)]) { it.hits = []; it.npp = 1; pick[key] = it; return; }
      // không có từ khoá: gói vật tư chung của khách hàng MANI mà HSMT chưa đọc được ⇒ cần xem tay
      if (type === 'tbmt' && tag === 'cust' && !read && vt(r.name) && !EXC.test(wtS_(r.name)) && !vtList.some(function (x) { return x.no === it.no; })) vtList.push(it);
    });
  });
  const pkgs = Object.keys(pick).map(function (k) { return pick[k]; });
  // v1.3 (01/12/2026, người dùng: tránh trùng): gói đã báo trong email sáng / chuông (RH_Notify 3 app thầu) trong tuần ⇒ nhãn "đã báo dd/mm"
  try { const SN = wtwSeen_(from); pkgs.concat(vtList).forEach(function (x) { const z = SN[wtBare_(String(x.no || '').toUpperCase())]; if (z) x.seen = { at: z.at, who: z.who.slice(0, 6) }; }); stat.seen = pkgs.filter(function (x) { return x.seen; }).length; }
  catch (e) { stat.seenErr = String(e.message || e).slice(0, 120); }
  pkgs.forEach(function (x) { x.lv = x.hits.some(function (h) { return h.lv === 'rule'; }) ? 'rule' : x.npp ? 'npp' : 'kw'; if (x.type === 'khmt') stat.kh++; else stat.tb++; });
  const ORD = { cust: 0, win: 1, new: 2 };
  pkgs.sort(function (a, b) { return ORD[a.tag] - ORD[b.tag] || (a.lv === b.lv ? 0 : a.lv === 'rule' ? -1 : 1) || String(b.day).localeCompare(String(a.day)); });
  // v1.5 (04/12/2026, người dùng: "tổng hợp theo các bước, giảm dần: đã đóng thầu (MANI tham dự ⇒ bảng nhà thầu + đánh giá sơ bộ) · đã ra HSMT (MANI dự? cấu hình mở / đóng)
  // · đã ra kế hoạch (dao hay chỉ…)"): gói ĐÓNG THẦU trong tuần có sản phẩm MANI (HSMT đã đọc) hoặc NPP của MMH dự (Thông tin thầu MANI ②) + nhà thầu / hạng giá.
  const mo = wtwClosed_(data, DOC, from, to, crm, wins, H, PEND);
  stat.mo = mo.length;
  // v1.7 (04/12/2026, người dùng: "đầu email tổng hợp toàn bộ gói NPP / đại lý của MANI đang tham dự, theo nhóm, mặt hàng, giá trị USD, khả năng cao / thấp, doanh số")
  let part = []; try { part = wtwPart_(data, DOC, PEND, H); } catch (e) { stat.partErr = String(e.message || e).slice(0, 160); }
  stat.part = part.length;
  const P = PropertiesService.getScriptProperties(), cfg = wtJson_(P.getProperty('WTW_TO'), {}) || {};
  const mails = function (L) { const o = []; (L || []).forEach(function (pic) { const m = wtrMailOf_(pic); if (m && o.indexOf(m) < 0) o.push(m); }); return nppmBoth_(mmhAddr_(o)); };   // mmh.product nhận cả @mani.inc + @manimedicalhanoi.com (như email thầu NPP)
  const test = wtS_(p.testTo), toN = test ? [test] : cfg.to || WTW.TO, ccN = test ? [] : cfg.cc || WTW.CC;
  return { ok: true, v: WTW.VER, from: from, to: to, mo: mo, part: part, pkgs: pkgs.slice(0, WTW.MAX), more: Math.max(0, pkgs.length - WTW.MAX), vt: vtList.slice(0, 200), stat: stat,
    winKeys: Object.keys(wins).length, sent: P0.getProperty('WTW_SENT_' + to) || '', toNames: toN, ccNames: ccN, toMails: mails(toN), ccMails: mails(ccN).filter(function (m) { return mails(toN).indexOf(m) < 0; }), ms: Date.now() - T0 };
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

/** v1.5: gói ĐÓNG THẦU trong [from, to] liên quan MMH ⇒ [{no, name, inv, prov, close, price, tag, lines:[{grp, item, q, u, ev}], npp:[{npp, lot, bid, res}], bid:{n, lots}}] */
function wtwClosed_(data, DOC, from, to, crm, wins, H, PEND) {
  PEND = PEND || {};
  const NB = {};
  try { const base = wtmtBase_(), ci = {}; WTMT.COLS.N.forEach(function (c, i) { ci[c] = i; });
    base.N.forEach(function (r) { (NB[r[ci.b]] = NB[r[ci.b]] || []).push({ npp: r[ci.npp], lot: r[ci.lot], res: r[ci.res], bid: +r[ci.bid] || 0, winner: r[ci.winner], why: r[ci.why] }); }); } catch (e) {}
  const out = [], seen = {}, src = wteSrcMap_(H); let IA = {}; try { IA = wtabItems_(); } catch (e) {}
  (data.tbmt || []).forEach(function (r) {
    const cl = wtwDay_(r.open), b = wtBare_(r.no); if (!b || seen[b] || !cl || cl < from || cl > to) return;
    const lines = [];
    (DOC[b] || []).forEach(function (dc) { (dc.hits || []).forEach(function (h) { if (lines.length < 8) lines.push({ grp: h.grp, item: wtS_(h.item).slice(0, 90), snip: wtS_(h.snip).slice(0, 200), ev: h.ev || null, iq: h.iq || null, url: dc.url || '' }); }); });
    if (!lines.length) (IA[b] || []).forEach(function (l) { if (lines.length < 8) lines.push({ grp: l.grp, item: l.item, snip: l.lot, ev: null, iq: l.q ? { q: l.q, u: l.u } : null, url: l.url }); });   // 23/12/2026: gói Uông Bí chỉ có trong danh mục hàng hóa đầy đủ ⇒ email tuần từng bỏ sót
    const npp = NB[b] || [];
    if (!lines.length && !npp.length && !PEND[b]) return;
    seen[b] = 1;
    const inv = wtS_(r.inv), ik = wtNorm_(inv), cust = (crm[ik] || []).map(function (x) { return { pic: x[4] }; });
    const sm = src[b] || {};
    out.push({ no: wtS_(r.no), b: b, pend: PEND[b] ? 1 : 0, name: wtS_(r.name).slice(0, 300), inv: inv, prov: wtS_(r.prov), close: cl, price: wtrNum_(r.price), tag: cust.length ? 'cust' : wins[wnKey_(inv)] ? 'win' : 'new',
      cust: cust.slice(0, 3), lines: lines, npp: npp, src: { page: sm.page || '', hsmt: sm.hsmt || '', files: (sm.files || []).slice(0, 6) },
      link: WTW.MAP + '?pk=' + encodeURIComponent(wtS_(r.no)) + '&pv=' + encodeURIComponent(wtS_(r.prov)) });
  });
  if (out.length) { try { const B = wtmtBidders_(out.map(function (x) { return x.b; })); out.forEach(function (x) { x.bid = B[x.b] || null; }); } catch (e) {} }
  out.sort(function (a, b) { return ((b.npp.length || b.pend) ? 1 : 0) - ((a.npp.length || a.pend) ? 1 : 0) || String(b.close).localeCompare(String(a.close)); });
  return out.slice(0, 120);
}

/** v1.7: MỌI gói NPP / đại lý của MMH đang dự, chưa có kết quả — file thầu NPP (PEND, GitHub gửi) + Thông tin thầu MANI ② dòng Pending.
    ⇒ [{b, no, name, inv, prov, close, price, spec, lines:[{grp, item, ev}], npp:[{npp, lot, bid, usd, res, spec, grp}], bid}] — bid = hạng giá từng phần khi đã mở thầu */
function wtwPart_(data, DOC, PEND, H) {
  const NB = {}, want = Object.assign({}, PEND || {});
  try { const base = wtmtBase_(), ci = {}; WTMT.COLS.N.forEach(function (c, i) { ci[c] = i; });
    base.N.forEach(function (r) { const b = r[ci.b]; if (!b) return;
      (NB[b] = NB[b] || []).push({ npp: r[ci.npp], lot: r[ci.lot], res: r[ci.res], bid: +r[ci.bid] || 0, usd: +r[ci.usd] || 0, spec: r[ci.spec], grp: r[ci.grp], inv: r[ci.inv], prov: r[ci.prov], close: r[ci.close] });
      if (r[ci.res] === 'P') want[b] = 1; }); } catch (e) {}
  // gói đã có kết quả ở Thông tin thầu MANI (mọi dòng NPP Win / Fail) ⇒ không còn "đang dự"
  Object.keys(NB).forEach(function (b) { if (NB[b].length && NB[b].every(function (x) { return x.res !== 'P'; })) delete want[b]; });
  const TB = {}; (data.tbmt || []).forEach(function (r) { const b = wtBare_(r.no); if (b && want[b] && !TB[b]) TB[b] = r; });
  const KQ = {}; (data.kqdt || []).forEach(function (r) { const b = wtBare_(r.no); if (b && want[b]) KQ[b] = 1; });
  const src = wteSrcMap_(H), today = wtrDay_(new Date()), out = [];
  Object.keys(want).forEach(function (b) {
    if (KQ[b] && !(NB[b] || []).some(function (x) { return x.res === 'P'; })) return;   // đã đăng kết quả
    const r = TB[b] || {}, N = NB[b] || [], sm = src[b] || {};
    const lines = []; (DOC[b] || []).forEach(function (dc) { (dc.hits || []).forEach(function (h) { if (lines.length < 10) lines.push({ grp: h.grp, item: wtS_(h.item).slice(0, 90), ev: h.ev || null, iq: h.iq || null, spec: (h.spec || [])[0] || '' }); }); });
    out.push({ b: b, no: wtS_(r.no) || b, name: wtS_(r.name).slice(0, 300), inv: wtS_(r.inv) || (N[0] || {}).inv || '', prov: wtS_(r.prov) || (N[0] || {}).prov || '',
      close: wtwDay_(r.open) || (N[0] || {}).close || '', price: wtrNum_(r.price), kq: KQ[b] ? 1 : 0, lines: lines, npp: N, page: sm.page || '', hsmt: sm.hsmt || '',
      link: WTW.MAP + '?pk=' + encodeURIComponent(b) + '&pv=' + encodeURIComponent(wtS_(r.prov)) });
  });
  const shut = out.filter(function (x) { return x.close && x.close <= today; }).map(function (x) { return x.b; });
  if (shut.length) { try { const B = wtmtBidders_(shut.slice(0, 120)); out.forEach(function (x) { if (B[x.b]) x.bid = B[x.b]; }); } catch (e) {} }
  out.sort(function (a, b) { return String(a.close || '9').localeCompare(String(b.close || '9')); });
  return out.slice(0, 200);
}
