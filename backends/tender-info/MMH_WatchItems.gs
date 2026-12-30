/* ════════════════════════════════════════════════════════════════════
   MMH_WatchItems.gs v1.0 (14/12/2026, người dùng: "bấm thông báo kế hoạch / mời thầu mà không thấy trong đó có sản phẩm nào") —
   TOÀN BỘ DANH MỤC HÀNG HÓA của Quyết định phê duyệt KHLCNT / HSMT (không chỉ dòng có sản phẩm MMH như MMH_WatchText.gs).
   · GitHub (tools/msc/doc_items.py, bước của workflow "Thầu — đọc chữ hồ sơ"): botText op=itq ⇒ tài liệu cần dựng danh mục ⇒ tải + đọc chữ (cùng doc_text.py,
     bản scan ⇒ OCR) ⇒ Claude Haiku dựng lại bảng (mỗi mặt hàng: STT · tên · thông số ngắn · hãng · nước · ĐVT · SL · đơn giá · thành tiền · phần / lô · nhóm SP MMH)
     ⇒ op=itput ⇒ sheet ẩn "THEO DÕI · DANH MỤC HÀNG HÓA" (1 dòng / tài liệu). Chi phí cộng vào WTE_AI_USE (cùng hạn mức WTE_AI_CAP).
   · Tài liệu được dựng: QĐ phê duyệt KHLCNT (phần kh) + HSMT / chương yêu cầu kỹ thuật / phạm vi cung cấp / danh mục hàng (phần tbmt) của gói tìm thấy từ WTI.FROM;
     gói build3 (app Tender Result) cần trước — op=itwant {nos} (giữ 8 giờ).
   · botMarket op=docl&all=1 ⇒ thêm ia[số gói] = [{k: loại tài liệu, u: link, n: số mặt hàng, t: tổng tiền, r: [[tên, hãng, ĐVT, SL, đơn giá, thành tiền, nhóm SP MMH, phần / lô, thông số, xuất xứ, giá phần, số hàng trong phần]]}].
   v1.4 (30/12/2026, người dùng: "nhiều gói thiếu giá kế hoạch", "hiện thông số kỹ thuật bên cạnh giá"): thêm nguồn "Phạm vi cung cấp" đọc thẳng từ trang mời thầu
     (File ID = wf:<số TBMT>, bot tools/msc/lamro.mjs + phamvi.mjs): mọi gói TBMT có tên hàng, số lượng, giá từng phần dù HSMT chưa tải được. Trả kèm pn = số KHLCNT của gói.
   ════════════════════════════════════════════════════════════════════ */
const WTI = {
  VER: '1.4', SH: 'THEO DÕI · DANH MỤC HÀNG HÓA', CELL: 48000, FROM: '2026-11-01', HOLD_S: 7200, WANT_S: 28800,
  HEAD: ['File ID', 'Số gói', 'Phần', 'Loại tài liệu', 'Tên file', 'Dựng lúc', 'Trạng thái', 'Số mặt hàng', 'Có SP MMH', 'Tổng tiền (đ)', 'Danh mục (JSON)', 'Link', 'Chi phí (USD)', 'Mô hình'],
  DOC_RE: /quyết định phê duyệt khlcnt|kế hoạch lựa chọn|khlcnt|hồ sơ mời thầu|hsmt|chương\s*v\b|yêu cầu.{0,12}kỹ thuật|phạm vi cung cấp|danh mục hàng|dự toán/i,
  NOT_RE: /biên bản|báo cáo đánh giá|kết quả|thông báo mời thầu|e-?tbmt|tbmt\.pdf|hợp đồng mẫu|chỉ dẫn nhà thầu|bảng dữ liệu|tiêu chuẩn đánh giá/i,
  TRY_MAX: 3, Q_KEY: 'wti_q1', Q_TTL: 900, RESERVE: 3,   // v1.2: đệm hàng chờ 15 phút · chừa 3 USD hạn mức tháng cho bước Claude xác minh dòng HSMT (email thầu cần)
  /* v1.1 (18/12/2026): chương HSMT KHÔNG bao giờ có danh mục hàng hóa — trước đây tên file có chữ "HSMT" nên vẫn gửi Claude
     (lượt 18/12: 8 / 15 file "Tiêu chuẩn đánh giá", "Biểu mẫu hợp đồng", "Điều kiện cụ thể của hợp đồng"… = 0 mặt hàng) */
  FIX_AT: '2026-12-26 08:00',
  SKIP_RE: /tiêu chuẩn đánh giá|biểu mẫu|mẫu hợp đồng|điều kiện (chung|cụ thể)|chỉ dẫn nhà thầu|bảng dữ liệu|thông báo mời thầu|tư cách hợp lệ|yêu cầu về (năng lực|kinh nghiệm|tài chính|bảo đảm|nhân sự)|e-?hsdt\b(?!.*kỹ thuật)|quyết định phê duyệt (e-?)?hsmt|phê duyệt hồ sơ mời thầu/i,   // v1.2: QĐ phê duyệt HSMT — đo 13–20/12: 41 / 41 file không có danh mục
  KEEP_RE: /phạm vi cung cấp|danh mục|hàng hóa|yêu cầu (về )?kỹ thuật|chương\s*v\b|dự toán|khlcnt|kế hoạch lựa chọn/i
};
/** các gói TBMT đã có phạm vi cung cấp đọc từ trang mời thầu ⇒ {số: 1} (chỉ đọc cột File ID) */
function wtiWf_() { const sh = wtiSheet_(), n = sh.getLastRow() - 1, o = {}; if (n > 0) sh.getRange(2, 1, n, 1).getValues().forEach(function (r) { const k = wtS_(r[0]); if (k.slice(0, 3) === 'wf:') o[k.slice(3)] = 1; }); return o; }
function wtiSheet_(ss) { return wtSheet_(ss || wtBook_(), WTI.SH, WTI.HEAD); }
function wtiDocOk_(sec, kind, name) {
  const t = wtS_(kind) + ' ' + wtS_(name);
  if (sec !== 'kh' && sec !== 'tbmt' && sec !== 'khmt') return false;
  if (WTI.NOT_RE.test(t) && !/hsmt|hồ sơ mời thầu|yêu cầu.{0,12}kỹ thuật|phạm vi cung cấp|danh mục hàng|khlcnt/i.test(t)) return false;
  if (WTI.SKIP_RE.test(wtS_(name)) && !WTI.KEEP_RE.test(wtS_(name))) return false;   // v1.1: chương không có danh mục ⇒ không gọi Claude
  return WTI.DOC_RE.test(t) || sec === 'kh' || sec === 'khmt';
}
/** v1.3 (23/12/2026): đo 1.088 tài liệu — QĐ phê duyệt HSMT 95% và văn bản sửa đổi HSMT 51% không có danh mục ⇒ xếp CUỐI hàng chờ (vẫn dựng) */
function wtiLow_(kind, name) {
  const t = wtS_(kind) + ' ' + wtS_(name);
  return /phê duyệt (e-?hsmt|hsmt|hồ sơ mời thầu)|sửa đổi (e-?hsmt|hsmt|hồ sơ mời thầu)/i.test(t) && !/khlcnt|kế hoạch lựa chọn|danh mục|phạm vi cung cấp|yêu cầu.{0,12}kỹ thuật/i.test(t) ? 1 : 0;
}
/** gói app cần trước (build3) — CacheService chia mảnh */
function wtiWant_(nos) {
  const C = CacheService.getScriptCache();
  if (nos) { const L = (Array.isArray(nos) ? nos : wtS_(nos).split(/[,;\s]+/)).map(wtBare_).filter(function (b) { return /^(IB|PL)\d{8,}$/.test(b); }).slice(0, 4000); wtBigPut_(C, 'wti_want', JSON.stringify(L), WTI.WANT_S); try { C.remove(WTI.Q_KEY); } catch (e) {} return L; }
  return wtJson_(wtBigGet_(C, 'wti_want'), []);
}
function wtiDone_(ss) {
  const d = {}; wtRows_(wtiSheet_(ss), WTI.HEAD.length).forEach(function (r) { const id = wtS_(r[0]); if (!id) return; const st = wtS_(r[6]); let t = (st.match(/lần (\d+)/) || [])[1];
    if (/: API \d{3}$|: lỗi: (Connection error|Request timed out)/.test(st)) t = 1;   // v1.3: lỗi do khoá / hết hạn mức / mạng, không phải do tài liệu ⇒ không tính vào 3 lần thử (tài liệu bị bỏ tự vào lại hàng chờ)
    if (t && wtTs_(r[5]) < WTI.FIX_AT) t = 1;   // lỗi của bộ đọc cũ (tài liệu dài, câu trả lời bị cắt) ⇒ đọc lại bằng bộ đọc mới; lỗi ghi sau mốc này vẫn đếm đủ 3 lần
    d[id] = /^Lỗi/.test(st) ? { err: 1, t: +t || 1, at: wtTs_(r[5]) } : { ok: 1 }; });
  return d;
}
/** hàng chờ: tài liệu đã đọc chữ được (MMH_WatchText: không Lỗi) của gói tìm thấy từ WTI.FROM, chưa dựng danh mục — gói app cần trước, rồi mới nhất trước */
function wtiQueue_(ss, p) {
  const from = wtS_(p && p.from) || WTI.FROM, D = wtiDone_(ss), want = {}, C = CacheService.getScriptCache(), now = Date.now();
  wtiWant_().forEach(function (b, i) { want[b] = i + 1; });
  // v1.2 (20/12/2026): chỉ đọc 8 cột đầu sheet đọc chữ (bỏ cột JSON), GÓI TÌM THẤY đọc không có cột Thông tin, cờ giữ chỗ hỏi theo lô —
  // trước đây mỗi lần hỏi hàng chờ mất 2–10 phút trong quỹ 15 phút của lượt dựng danh mục.
  const read = {}, shE = wteSheet_(ss), nE = shE.getLastRow() - 1;
  (nE > 0 ? shE.getRange(2, 1, nE, 8).getValues() : []).forEach(function (r) { if (wtS_(r[0]) && !/^Lỗi/.test(wtS_(r[6]))) read[wtS_(r[0])] = +r[7] || 0; });
  const M = {}, L = [];
  wtHitsLite_(ss).forEach(function (h) {
    const b = wtBare_(h.no); if (!b) return; const at = wtTs_(h.done || h.found || ''); if (at && at.slice(0, 10) < from && !want[b]) return;
    if (!M[b]) M[b] = { name: wtS_(h.name).slice(0, 220), inv: wtS_(h.investor).slice(0, 160) };
    (h.files || []).forEach(function (f) {
      if (!f || !f.id || f.gsheet) return; const sec = wtS_(f.sec) || h.type;
      if (!wtiDocOk_(sec, f.kind, f.name)) return;
      if (!(f.id in read)) return;   // chưa đọc chữ được ⇒ chờ MMH_WatchText
      const d = D[f.id]; if (d && d.ok) return;
      if (d && d.err && (d.t >= WTI.TRY_MAX || now - new Date(String(d.at).replace(' ', 'T') + '+07:00').getTime() < 3 * 3600e3)) return;
      L.push({ id: f.id, bare: b, sec: sec, kind: wtS_(f.kind), name: wtS_(f.name), url: wtS_(f.url), at: at, w: want[b] || 0, lo: wtiLow_(f.kind, f.name), pkg: M[b].name, inv: M[b].inv });
    });
  });
  const held = {};
  for (let i = 0; i < L.length; i += 300) { const g = C.getAll(L.slice(i, i + 300).map(function (x) { return 'wtiX:' + x.id; })); Object.keys(g).forEach(function (k) { held[k.slice(5)] = 1; }); }
  const seen = {}, out = L.filter(function (x) { if (held[x.id] || seen[x.id]) return false; seen[x.id] = 1; return true; });
  out.sort(function (a, b) { return (a.lo - b.lo) || ((a.w ? 0 : 1) - (b.w ? 0 : 1)) || (a.w - b.w) || String(b.at).localeCompare(String(a.at)); });
  return out;
}
/** hàng chờ có đệm (15 phút): { at, tot, wn, L (600 tài liệu đầu) } — dựng NGOÀI khoá; from khác mặc định ⇒ không đệm */
function wtiQCached_(ss, p) {
  const C = CacheService.getScriptCache(), custom = !!wtS_(p && p.from);
  if (!custom && !wtTrue_(p && p.fresh)) { const o = wtJson_(wtBigGet_(C, WTI.Q_KEY), null); if (o && o.L && (o.L.length || (!o.tot && Date.now() - o.at < 300000))) return o; }
  const all = wtiQueue_(ss, p), o = { at: Date.now(), tot: all.length, wn: all.filter(function (x) { return x.w; }).length, L: all.slice(0, 600) };
  if (!custom) wtiQSave_(o);
  return o;
}
function wtiQSave_(o) {
  const C = CacheService.getScriptCache(), s = JSON.stringify(o), n = Math.ceil(s.length / 30000), m = {};   // 30.000 ký tự / mảnh: tên file tiếng Việt ~3 byte / ký tự (giới hạn 100 KB)
  for (let i = 0; i < n; i++) m[WTI.Q_KEY + '_' + i] = s.slice(i * 30000, (i + 1) * 30000);
  m[WTI.Q_KEY] = String(n);
  try { C.putAll(m, WTI.Q_TTL); } catch (e) { try { C.remove(WTI.Q_KEY); } catch (x) {} }
}
function wtiQ_(p) {
  const n = Math.max(1, Math.min(60, +p.n || 20)), ss = wtBook_(), t0 = Date.now();
  if (wtTrue_(p.peek)) { const o = wtiQCached_(ss, p); return { ok: true, total: o.tot, want: o.wn, ms: Date.now() - t0 }; }
  const P = PropertiesService.getScriptProperties(), u = wteAiUse_(), cap = u.cap, rsv = P.getProperty('WTI_RESERVE');
  if (u.usd >= cap - (rsv === null || rsv === '' ? WTI.RESERVE : Math.max(0, +rsv || 0))) return { ok: true, over: 1, use: u, items: [], total: 0 };
  const o = wtiQCached_(ss, p);   // đọc sheet (nếu cần) NGOÀI khoá
  const Lk = LockService.getScriptLock(); try { Lk.waitLock(20000); } catch (e) { return { ok: true, busy: 1, items: [] }; }
  try {
    const C = CacheService.getScriptCache(), q = wtS_(p.from) ? o : (wtJson_(wtBigGet_(C, WTI.Q_KEY), null) || o);   // bản mới nhất (luồng khác vừa lấy việc)
    const out = q.L.slice(0, n), m = {};
    out.forEach(function (x) { m['wtiX:' + x.id] = '1'; });
    if (out.length) { try { C.putAll(m, WTI.HOLD_S); } catch (e) {} }
    const total = q.tot, w = q.wn;
    q.L = q.L.slice(out.length); q.tot = Math.max(0, q.tot - out.length); q.wn = Math.max(0, q.wn - out.filter(function (x) { return x.w; }).length);
    if (!wtS_(p.from)) wtiQSave_(q);
    return { ok: true, v: WTI.VER, total: total, want: w, use: u, items: out, ms: Date.now() - t0 };
  } finally { try { Lk.releaseLock(); } catch (e) {} }
}
function wtiNum_(v) { const x = +v; return isFinite(x) && x > 0 ? Math.round(x * 100) / 100 : 0; }
/** ghi kết quả 1 tài liệu */
function wtiPut_(p) {
  const id = wtS_(p.id); if (!id) return { ok: false, error: 'thiếu id' };
  const ss = wtBook_(), sh = wtiSheet_(ss), G = wtqGroups_();
  const f = sh.getRange(1, 1, Math.max(1, sh.getLastRow()), 1).createTextFinder(id).matchEntireCell(true).findNext(), rowN = f && f.getRow() > 1 ? f.getRow() : 0;
  let row; const wf = /^wf:/.test(id);   // 30/12/2026: phạm vi cung cấp đọc từ trang mời thầu
  if (wtS_(p.err)) {
    const old = rowN ? wtS_(sh.getRange(rowN, 7).getValue()) : '', t = (+((old.match(/lần (\d+)/) || [])[1]) || 0) + 1;
    row = [id, wtBare_(p.bare), wtS_(p.sec), wtS_(p.kind), wtS_(p.name), wtNow_(), 'Lỗi lần ' + t + ': ' + wtS_(p.err).slice(0, 180), 0, '', 0, '', wtS_(p.url), +p.usd || 0, wtS_(p.model).slice(0, 40)];
  } else {
    const items = wtJson_(typeof p.items === 'string' ? p.items : JSON.stringify(p.items || []), []).filter(function (x) { return x && wtS_(x.name); });
    let R = items.filter(function (x) { return x && wtS_(x.name); }).map(function (x) {
      const g = G[wtS_(x.g)] ? wtS_(x.g) : '';
      return [wtS_(x.n).slice(0, 10), wtS_(x.name).slice(0, 160), wtS_(x.spec).slice(0, 160), wtS_(x.brand).slice(0, 70), wtS_(x.origin).slice(0, 40), wtS_(x.unit).slice(0, 20),
        wtiNum_(x.qty), wtiNum_(x.price), wtiNum_(x.amount), wtS_(x.lot).slice(0, 90), g, /^(high|medium|low)$/.test(wtS_(x.c)) ? wtS_(x.c) : ''].concat(wf ? [wtiNum_(x.lp), +x.ln || 0, x.bd ? 1 : 0] : []);
    });
    if (wf) R.forEach(function (r, i) { if (r[10]) r[2] = wtS_(items[i] && items[i].spec).slice(0, 600); });   // hàng nhóm MMH giữ đủ thông số
    const all = wf ? Math.max(R.length, +p.all || 0) : R.length, tot = wtiNum_(p.total) || R.reduce(function (s, r) { return s + (r[8] || 0); }, 0);
    const o = { v: 1, t: tot, r: R }; if (wf && wtBare_(p.plan)) o.pn = wtBare_(p.plan); let s = JSON.stringify(o);
    if (s.length > WTI.CELL) { R.forEach(function (r) { r[2] = r[2].slice(0, r[10] ? 160 : 50); r[1] = r[1].slice(0, 110); }); s = JSON.stringify(o); }
    // 25/12/2026: ô Sheet tối đa 50.000 ký tự ⇒ bỏ dòng KHÔNG thuộc nhóm SP MMH trước (từ cuối lên) — trước đây cắt thẳng từ cuối nên mất dòng dao ở STT 378, 379 của danh mục 400 dòng
    while (s.length > WTI.CELL && o.r.length > 1) {
      let k = Math.max(1, Math.ceil(o.r.length * 0.04)); o.cut = all;
      for (let i = o.r.length - 1; i >= 0 && k > 0; i--) if (!o.r[i][10]) { o.r.splice(i, 1); k--; }
      while (k-- > 0 && o.r.length > 1) o.r.pop();
      s = JSON.stringify(o);
    }
    const mmh = R.filter(function (r) { return r[10] && r[11] !== 'low'; }).map(function (r) { return r[10]; }).filter(function (g, i, a) { return a.indexOf(g) === i; });
    row = [id, wtBare_(p.bare), wtS_(p.sec), wtS_(p.kind), wtS_(p.name), wtNow_(), all || R.length ? 'Có danh mục' : 'Không có danh mục', all, mmh.join(', '), tot, s, wtS_(p.url), +p.usd || 0, wtS_(p.model).slice(0, 40)];
  }
  if (rowN) sh.getRange(rowN, 1, 1, WTI.HEAD.length).setValues([row]); else sh.appendRow(row);
  CacheService.getScriptCache().remove('wtiX:' + id);
  if (!wf) wteAiUse_({ usd: +p.usd || 0, docs: 1, rows: 0, in: +p.tin || 0, out: +p.tout || 0 });
  return { ok: true, id: id, status: row[6], n: row[7], mmh: row[8] };
}
/** ≤ maxR dòng: mọi dòng nhóm SP MMH + các dòng đầu tiên còn lại, giữ thứ tự tài liệu (trước đây chỉ lấy maxR dòng đầu ⇒ mất hàng nằm cuối danh mục dài) */
function wtiPick_(R, maxR) {
  if (R.length <= maxR) return R;
  let n = maxR - R.filter(function (x) { return x[10] && x[11] !== 'low'; }).length;
  return R.filter(function (x) { return (x[10] && x[11] !== 'low') || n-- > 0; }).slice(0, Math.max(maxR, 300));
}
/** đọc mọi danh mục đã dựng: ix[số gói] = [{k, u, n, t, r}] (≤ maxR dòng / tài liệu) */
function wtiAll_(maxR) {
  const ix = {}; maxR = maxR || 80;
  wtRows_(wtiSheet_(), WTI.HEAD.length).forEach(function (r) {
    const b = wtS_(r[1]); if (!b || !/^Có danh mục|^Không có danh mục/.test(wtS_(r[6]))) return;
    const j = wtJson_(wtS_(r[10]), null); if (!j) return;
    (ix[b] = ix[b] || []).push({ k: wtS_(r[3]) || wtS_(r[4]), s: wtS_(r[2]), u: wtS_(r[11]), n: +r[7] || 0, t: +j.t || 0, at: wtTs_(r[5]).slice(0, 10), pn: j.pn || undefined,
      r: wtiPick_(j.r || [], maxR).map(function (x) { const g = x[11] === 'low' ? '' : x[10], o = [x[1].slice(0, 100), x[3], x[5], x[6], x[7], x[8], g, x[9].slice(0, 60)]; if (g) o.push(wtS_(x[2]), wtS_(x[4]), +x[12] || 0, +x[13] || 0, +x[14] || 0); return o; }) });
  });
  return ix;
}
function wtiStat_() {
  const st = {}, er = {}, n = { docs: 0, items: 0, mmh: 0 };
  wtRows_(wtiSheet_(), WTI.HEAD.length).forEach(function (r) { const k = wtS_(r[6]).split(':')[0].replace(/ lần \d+/, ''); st[k] = (st[k] || 0) + 1; if (/^Lỗi/.test(k)) { const e = wtS_(r[6]).replace(/^Lỗi lần \d+: /, '').slice(0, 60); er[e] = (er[e] || 0) + 1; } n.docs++; n.items += +r[7] || 0; if (wtS_(r[8])) n.mmh++; });
  /* độ phủ phạm vi cung cấp: gói TBMT có hàng nhóm MMH ⇒ bao nhiêu dòng có đơn giá, có thông số */
  const pv = { goi: 0, coMMH: 0, dong: 0, coGia: 0, coThongSo: 0 }, IA = wtiAll_(300); Object.keys(IA).forEach(function (b) { const d = IA[b].filter(function (x) { return x.k === 'Phạm vi cung cấp'; })[0]; if (!d) return; pv.goi++; const L = d.r.filter(function (x) { return x[6]; }); if (L.length) pv.coMMH++; L.forEach(function (x) { pv.dong++; if (x[4]) pv.coGia++; if (x[8]) pv.coThongSo++; }); });
  return { ok: true, v: WTI.VER, status: st, errs: er, n: n, pv: pv, queue: wtiQ_({ peek: 1 }), use: wteAiUse_() };
}
function wtiAction_(p, op) {
  if (op === 'itq') return wtiQ_(p);
  if (op === 'itput') return wtiPut_(p);
  if (op === 'itwant') return { ok: true, n: wtiWant_(p.nos || []).length };
  if (op === 'itstat') return wtiStat_();
  if (op === 'itget') {   // chẩn đoán 1 gói (chỉ đọc)
    const b = wtBare_(p.no), ix = wtiAll_(400); return { ok: true, no: b, docs: ix[b] || [], st: wtRows_(wtiSheet_(), WTI.HEAD.length).filter(function (r) { return wtBare_(r[1]) === b; }).map(function (r) { return [wtS_(r[4]).slice(0, 80), wtTs_(r[5]), wtS_(r[6]).slice(0, 160), +r[7] || 0]; }) };
  }
  return null;
}
