/* ════════════════════════════════════════════════════════════════════
   MMH_WatchArea.gs v1.0 (30/11/2026, người dùng: "Tender Map và Theo dõi gói thầu chưa thực sự gộp — Sales muốn nhận tin thầu ở 1 hoặc nhiều
   địa bàn mình phụ trách thì làm thế nào, có xem được lịch sử thầu ở các địa bàn này không?")

   ① TIN THẦU THEO ĐỊA BÀN, TỰ ĐỘNG, KHÔNG CẦN BẤM (wtaFeed_): mỗi sáng T2–T7 (05:50–10:00, lượt wtmTick 15 phút, 1 lần / ngày — WTA_FEED_DAY)
      tin mới trên Báo Đấu Thầu (kế hoạch · mời thầu · mở thầu · kết quả) ở ĐỊA BÀN của từng Sales (WTR.PEOPLE: Nha khoa theo miền, Ngoại / Nhãn khoa
      theo tỉnh cũ) + tỉnh / chủ đầu tư người đó theo dõi thêm, CHỈ gói có sản phẩm liên quan nhóm SP của người đó (người dùng chốt 30/11/2026:
      khuyến nghị "chỉ gói liên quan") ⇒ 1 dòng RH_Notify / gói (App "Theo dõi gói thầu", kind `area`, ≤ WTA_F.MAX / người / ngày, liên quan cao trước)
      ⇒ nút chuông Tender Map / Report Hub / CRM + email sáng "Cập nhật thầu" (mmh.notify, Training Hub RH_NotifyMail.gs). Máy chủ KHÔNG email.
      Tắt: Script Property WTA_FEED = 0. Xem trước: botRoute op=feed&dry=1[&days=3&pic=Viet Ha].
   ② THEO DÕI THÊM 1 TỈNH: wWatch {prov, alias (tên tỉnh cũ, cách ;)} (MMH_WatchFac.gs) ⇒ dòng THEO DÕI · DANH SÁCH khoá 'tinh:<tỉnh>' — không quét theo
      chủ đầu tư (wtScan_ bỏ qua), chỉ dùng cho ① (wtrPeople_ ▸ addProv). Người không thuộc WTR.PEOPLE (quản lý…) theo dõi tỉnh ⇒ nhận tin mọi nhóm SP.
   ③ LỊCH SỬ GÓI THẦU THEO TỈNH (wProv) cho tab "Gói thầu" của Tender Map: sheet ẩn THEO DÕI · GÓI THEO CĐT (mọi gói Báo Đấu Thầu) lọc theo tỉnh
      (tên mới + tên cũ), từ ngày `from` ⇒ ≤ WTA_F.PROV_N gói mới nhất: loại tin, số, tên, ngày, giá gói, giá trúng, nhà thầu trúng, chủ đầu tư,
      đóng thầu, nhóm SP liên quan (d = Nha khoa · s = Ngoại & Nhãn khoa), NPP của MMH trúng, đã tải hồ sơ (link thư mục). Đệm 6 giờ / tỉnh + kỳ.
   ④ wArea: tỉnh / chủ đầu tư người xem đang theo dõi thêm (kể cả thao tác còn trong hàng chờ MMH_WatchPend.gs).
   ⭐ v1.1 (30/11/2026, người dùng: "sản phẩm liên quan phải đọc trong NỘI DUNG hồ sơ mời thầu, chỉ tên gói thì không biết được — phải đọc thì mới gửi"):
      ① chỉ báo gói có bằng chứng TRONG TÀI LIỆU: dòng HSMT đã đọc chữ (MMH_WatchText.gs) khớp QUY TẮC nhóm SP MMH, hoặc dòng Danh sách hàng hóa
      (kết quả) khớp quy tắc. Tên gói / từ khoá chung KHÔNG đủ. Bỏ tin Kế hoạch LCNT (chưa có hồ sơ để đọc). TBMT đăng trước nhưng HSMT vừa đọc xong
      ⇒ báo lúc đó (wtrGather_ lateTb: theo giờ ĐỌC XONG HSMT, nên mỗi gói · bước chỉ vào 1 lượt).
      Nội dung: nhóm sản phẩm đọc được (vd. "Dao phẫu thuật nhãn khoa · Chỉ khâu nhãn khoa") + 1 đoạn trích HSMT ⇒ Sales quyết định bấm
      "Theo dõi gói này đến khi có kết quả" (MMH_WatchFollow.gs) — link ?pk=&pv=&fl=1 mở thẳng nút đó trên Tender Map.
      Chủ đầu tư theo dõi thêm (wWatch inv) cũng theo luật này — bỏ thông báo thô "n tin thầu mới" của wtNotifyNew_ (mở lại: WT_RAW_NEW = 1).
   ⭐ v1.2 (01/12/2026, người dùng: "không bấm theo dõi thì hệ thống vẫn mặc định gửi theo danh sách chủ đầu tư và nhà thầu là khách hàng của MMH,
      tên trên lịch sử tải về hơi khác tên trong customer list vẫn phải nhận ra"): wtcCust_ = khách CRM (Surgical · Dental · Eyeless) của TỪNG PIC ⇒ tên chủ đầu tư
      muasamcong theo bảng TÊN CHUNG · ĐỐI CHIẾU (so mờ: bỏ dấu, mở BV / BVĐK / TTYT, cùng tỉnh, từ riêng giống ≥ 67% — MMH_WatchNames.gs): Tự khớp / Đã xác nhận
      + mọi cách viết khác (also) + "Cần xác nhận" có điểm ≥ WTA_F.NEAR (ghi "tên gần giống"); khách loại NPP / đại lý / công ty ⇒ so tên NHÀ THẦU TRÚNG (kết quả).
      ⇒ phạm vi 'cust' trong wtrScope_ (ngoài địa bàn vẫn nhận), ưu tiên đầu danh sách; PIC CRM chưa có trong WTR.PEOPLE (vd. Eyeless) ⇒ thêm (mọi nhóm SP).
   ════════════════════════════════════════════════════════════════════ */
const WTA_F = { VER: '1.3', NEAR: 80, MAX: 25, H0: 5 * 60 + 50, H1: 10 * 60, PROV_N: 1500, TTL: 21600,
  MAP: 'https://manimedicalhanoi.github.io/Tender-Result/map/',
  STAGE: { kh: 'Kế hoạch', tb: 'Mời thầu', mo: 'Mở thầu', kq: 'Kết quả' } };

/* ══════════ ① TIN THẦU THEO ĐỊA BÀN ══════════ */
function wtaFeedTick_() {
  const P = PropertiesService.getScriptProperties();
  if (P.getProperty('WTA_FEED') === '0') return null;
  const d = new Date(), today = wtrDay_(d);
  if (P.getProperty('WTA_FEED_DAY') === today) return null;
  if (+Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'u') === 7) return null;
  const hm = +Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'H') * 60 + +Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'm');
  if (hm < WTA_F.H0 || hm > WTA_F.H1) return null;
  return wtaFeed_({ send: true });
}
/** độ liên quan cho 1 người: line dent | surg | all (all = gộp 2 nhóm) */
function wtaRel_(it, line, B) {
  if (line !== 'all') return wtrRelOf_(it, line, B);
  const a = wtrRelOf_(it, 'dent', B), b = wtrRelOf_(it, 'surg', B);
  const m = function (k) { return (a[k] || []).concat(b[k] || []); };
  return { kw: m('kw'), rule: m('rule'), doc: m('doc'), goods: m('goods'), target: m('target'), hit: a.hit || b.hit, high: a.high || b.high };
}
/** v1.1: nhóm sản phẩm + bằng chứng ĐỌC TỪ TÀI LIỆU (HSMT đã đọc chữ / Danh sách hàng hóa) — không dựa tên gói */
function wtaEvid_(rel) {
  // 02/12/2026: chỉ nhóm SP đang tập trung (wtqFocus_: bỏ trocar, dao ngoại khoa, kim khâu)
  const doc = (rel.doc || []).filter(function (d) { return d.high && wtqFocus_(typeof d.high === 'string' ? d.high : d.grp); }),
    goods = (rel.goods || []).filter(function (g) { return g.high && wtqFocus_(typeof g.high === 'string' ? g.high : g.grp); });
  const grp = [];
  doc.concat(goods).forEach(function (x) { const g = wtS_(x.grp); if (g && grp.indexOf(g) < 0) grp.push(g); });
  return { ok: !!(doc.length || goods.length), doc: doc, goods: goods, grp: grp };
}
function wtaRelText_(rel) {
  const E = wtaEvid_(rel), t = [];
  if (rel.goodsUrl) E.goodsUrl = rel.goodsUrl;
  if (E.grp.length) t.push('Sản phẩm liên quan: ' + E.grp.slice(0, 4).join(' · ') + (E.grp.length > 4 ? ' …' : ''));
  if (E.goods.length) t.push((E.doc.length ? '' : 'Theo danh sách hàng hóa: ') + E.goods.slice(0, 2).map(function (g) { return wtS_(g.name).slice(0, 70) + (g.brand ? ' (' + wtS_(g.brand).slice(0, 30) + ')' : ''); }).join('; ') + (E.goods.length > 2 ? ' … +' + (E.goods.length - 2) + ' mặt hàng' : ''));
  E.doc.slice(0, 3).forEach(function (d) { t.push('Danh mục: «' + wtS_(d.snip).replace(/\s+/g, ' ').slice(0, 220) + '»'); });
  if (E.doc.length > 3) t.push('+ ' + (E.doc.length - 3) + ' dòng khớp khác');
  const f = wtaDocUrl_(E);
  if (f) t.push((E.doc.length ? 'Mở hồ sơ: ' : 'Danh sách hàng hóa: ') + f);
  return t.join('\n');
}
/** file hồ sơ chứa dòng khớp (HSMT đã đọc) — hoặc Danh sách hàng hóa (kết quả) */
function wtaDocUrl_(E) {
  const d = E.doc.filter(function (x) { return x.url; })[0];
  if (d) return d.url;
  return E.goodsUrl || '';
}
function wtaFeed_(opt) {
  opt = opt || {};
  const P = PropertiesService.getScriptProperties(), now = new Date(), today = wtrDay_(now), yest = wtrDay_(new Date(now.getTime() - 864e5));
  const days = Math.max(1, +opt.days || 0);
  const fromDay = opt.days ? wtrDay_(new Date(now.getTime() - (days + 1) * 864e5)) : (P.getProperty('WTA_LAST_DAY') || wtrDay_(new Date(now.getTime() - 2 * 864e5)));
  const toDay = opt.days ? today : yest;
  const fromAt = opt.days ? now.getTime() - days * 864e5 : (+(P.getProperty('WTA_LAST_AT') || 0) || now.getTime() - 864e5);
  WTR_T = { _: Date.now() }; WTR_T0 = Date.now();
  const G = wtrGather_(fromDay, toDay, fromAt);
  const people = wtrPeople_({ extra: true }).filter(function (p) { return !opt.pic || p.pic.toLowerCase() === wtS_(opt.pic).toLowerCase(); });
  const ORD = { kq: 0, mo: 1, tb: 2, kh: 3 }, rows = [], res = { ok: true, from: fromDay, to: toDay, total: { kh: G.kh.length, tb: G.tb.length, mo: G.mo.length, kq: G.kq.length }, people: [] };
  people.forEach(function (p) {
    const L = [];
    ['kq', 'mo', 'tb'].forEach(function (st) {   // v1.1: bỏ Kế hoạch LCNT — chưa có hồ sơ để đọc sản phẩm
      G[st].forEach(function (it) {
        const sc = wtrScope_(p, it); if (!sc) return;
        const rel = wtrGhim_(p, it, sc, wtaRel_(it, p.line, G.B)); if (!rel || !rel.hit) return;
        if (!rel.goodsUrl) { const fh = [].concat.apply([], (it.hits || []).map(function (h) { return h.files || []; })).filter(function (f) { return f && f.url && /hàng hóa|hàng hoá/i.test(wtS_(f.kind) + ' ' + wtS_(f.name)); })[0]; if (fh) rel.goodsUrl = fh.url; }
        // v1.1 (30/11/2026, người dùng): CHỈ gói có bằng chứng trong NỘI DUNG tài liệu (HSMT đã đọc / danh sách hàng hóa) khớp quy tắc nhóm SP MMH
        if (!opt.loose && !wtaEvid_(rel).ok) return;
        L.push({ it: it, sc: sc, rel: rel });
      });
    });
    const seen = {};
    const pick = L.filter(function (x) { const k = x.it.stage + ':' + x.it.bare; if (seen[k]) return false; seen[k] = 1; return true; })
      .sort(function (a, b) { return (b.sc === 'cust' ? 1 : 0) - (a.sc === 'cust' ? 1 : 0) || (b.rel.high ? 1 : 0) - (a.rel.high ? 1 : 0) || ORD[a.it.stage] - ORD[b.it.stage] || String(b.it.day).localeCompare(String(a.it.day)); });
    const row = { pic: p.pic, line: p.line, n: pick.length, high: pick.filter(function (x) { return x.rel.high; }).length, extraProv: Object.keys(p.addProv || {}).length };
    pick.slice(0, WTA_F.MAX).forEach(function (x) {
      const it = x.it, money = it.price ? Math.round(it.price / 1e6).toLocaleString('vi-VN') + ' triệu đ' : '';
      const title = '[' + WTA_F.STAGE[it.stage] + '] ' + wtS_(it.inv).slice(0, 90) + ' — ' + wtS_(it.name).slice(0, 150);
      const cu = x.sc === 'cust' ? wtcWhy_(p, it) : '';
      const text = [
        [it.prov, x.sc === 'addon' ? 'chủ đầu tư / tỉnh bạn đang theo dõi' : cu ? 'khách hàng của bạn: ' + cu : '', it.no].filter(String).join(' · '),
        [money ? 'Giá gói ' + money : '', it.stage === 'tb' && it.open ? 'đóng thầu ' + wtrVn_(it.open) : '', it.stage === 'kq' && it.winner ? 'trúng: ' + wtS_(it.winner).slice(0, 80) : ''].filter(String).join(' · '),
        wtaRelText_(x.rel)
      ].filter(String).join('\n');
      const mapUrl = WTA_F.MAP + '?pk=' + encodeURIComponent(it.no || '') + '&pv=' + encodeURIComponent(it.prov || '') + (it.stage === 'kq' ? '' : '&fl=1');
      const docUrl = wtaDocUrl_(Object.assign(wtaEvid_(x.rel), { goodsUrl: x.rel.goodsUrl }));
      const src = wteSrcMap_()[wtBare_(it.no)] || {};
      // 01/12/2026 (người dùng): bấm vào tin ⇒ mở NGAY hồ sơ có dòng danh mục khớp; trang gói muasamcong + Tender Map là nút phụ
      rows.push(wtFeedRow_(p.pic, 'area', title, text + (src.page ? '\nTrang gói: ' + src.page : '') + '\nTender Map: ' + mapUrl, docUrl || src.hsmt || src.page || mapUrl));
    });
    if (opt.dry) row.sample = pick.slice(0, 5).map(function (x) { return WTA_F.STAGE[x.it.stage] + ' · ' + x.it.inv + ' · ' + wtS_(x.it.name).slice(0, 80) + ' · ' + wtaRelText_(x.rel); });
    res.people.push(row);
  });
  res.rows = rows.length; res.ms = Date.now() - WTR_T0; res.t = WTR_T;
  if (opt.send && !opt.pic && !opt.days) {
    wtFeed_(rows);
    P.setProperty('WTA_LAST_DAY', yest); P.setProperty('WTA_LAST_AT', String(now.getTime())); P.setProperty('WTA_FEED_DAY', today);
    P.setProperty('WTA_FEED_LAST', JSON.stringify({ at: wtNow_(), rows: rows.length, people: res.people.map(function (x) { return [x.pic, x.n, x.high]; }) }));
  }
  return res;
}

/* ══════════ ③ LỊCH SỬ GÓI THẦU THEO TỈNH ══════════ */
function wtaProv_(me, p) {
  const keys = {}, names = [wtS_(p.prov)].concat(wtS_(p.alias).split(/[;,]/)).map(function (x) { return wtS_(x); }).filter(String);
  names.forEach(function (x) { const k = wtrPk_(x); if (k) keys[k] = 1; });
  if (!Object.keys(keys).length) return { ok: false, error: 'Chưa chọn tỉnh.' };
  const from = /^\d{4}-\d\d-\d\d$/.test(wtS_(p.from)) ? wtS_(p.from) : wtrDay_(new Date(Date.now() - 365 * 864e5));
  const P = PropertiesService.getScriptProperties(), c = CacheService.getScriptCache();
  const ck = 'wpv:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, Object.keys(keys).sort().join(',') + '|' + from + '|' + (P.getProperty('WT_PKG_SIG') || '') + '|' + WTA_F.VER)).slice(0, 22);
  const cols = ['type', 'no', 'name', 'date', 'price', 'win', 'winner', 'form', 'inv', 'close', 'rel', 'npp', 'doc'];
  let hit = null; try { hit = wtBigGet_(c, ck); } catch (e) {}
  let out = hit ? JSON.parse(hit) : null;
  if (!out) {
    const ss = wtBook_(); let sh = ss.getSheetByName(WTD_PKG_SHEET);
    if (!sh || sh.getLastRow() < 2) { wtdPkgBuild_(wtLoad_(ss), true); sh = ss.getSheetByName(WTD_PKG_SHEET); }
    if (!sh || sh.getLastRow() < 2) return { ok: false, error: 'Chưa dựng xong danh sách gói thầu — thử lại sau ít phút.' };
    const V = sh.getRange(2, 1, sh.getLastRow() - 1, WTD_PKG_HEAD.length).getValues();
    const memo = {}, pkOf = function (prov, inv, name) {
      const k0 = 'p|' + prov; if (prov && memo[k0] !== undefined) return memo[k0];
      let pk = prov ? wtrPk_(wtdProvince_(prov)[0] || prov) : '';
      if (prov) { memo[k0] = pk; return pk; }
      const k1 = 'i|' + inv; if (memo[k1] === undefined) memo[k1] = wtrPk_(wtdProvince_(inv)[0] || wtdProvince_(name)[0] || '');
      return memo[k1];
    };
    const dOf = function (v) { if (v instanceof Date) return wtrDay_(v); const s = wtS_(v); let m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s); if (m) return m[0]; m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : ''; };
    let L = [];
    V.forEach(function (r) {
      const d = dOf(r[4]); if (d && d < from) return;
      if (!keys[pkOf(wtS_(r[9]), wtS_(r[12]), wtS_(r[3]))]) return;
      L.push({ r: r, d: d });
    });
    const total = L.length;
    L.sort(function (a, b) { return b.d.localeCompare(a.d); });
    L = L.slice(0, WTA_F.PROV_N);
    let DOC = {}; try { DOC = wteHitsBy_(); } catch (e) {}
    let docs = {}; try { (wtdDocs_(me, { all: 1 }).rows || []).forEach(function (x) { if (x.no) docs[wtBare_(x.no)] = x.url || '1'; }); } catch (e) {}
    const rows = L.map(function (x) {
      const r = x.r, name = wtS_(r[3]);
      const rel = wtaDocRel_(DOC[wtBare_(r[2])]);   // 01/12/2026: theo DÒNG DANH MỤC đọc được trong hồ sơ, không theo tên gói
      return [wtS_(r[1]), wtS_(r[2]), name.slice(0, 220), x.d, +wtdMoney_(r[5]) || 0, +wtdMoney_(r[6]) || 0, wtS_(r[7]).slice(0, 140), wtS_(r[8]).slice(0, 60),
        wtS_(r[12]).slice(0, 160), dOf(r[14]), rel, wtrNpp_(r[7]), docs[wtBare_(r[2])] || ''];
    });
    out = { ok: true, v: WTA_F.VER, prov: names[0], from: from, cols: cols, rows: rows, total: total, at: wtNow_() };
    try { wtBigPut_(c, ck, JSON.stringify(out), WTA_F.TTL); } catch (e) {}
  }
  out.watch = wtaMine_(me).provs.some(function (x) { return keys[wtrPk_(x.prov)]; });
  return out;
}

/* ══════════ ④ TỈNH / CHỦ ĐẦU TƯ NGƯỜI XEM ĐANG THEO DÕI ══════════ */
function wtaMine_(me) {
  const out = { provs: [], invs: [] }, seen = {};
  wtWatches_(wtBook_()).forEach(function (w) {
    if (!w.active || (w.mail !== me.mail && wtLocal_(w.mail) !== me.local)) return;
    if (/^tinh:/.test(w.invKey)) { seen[w.invKey] = 1; out.provs.push({ prov: w.investor.replace(/^Tỉnh:\s*/, ''), alias: w.keywords.slice(1), id: w.id }); }
    else out.invs.push({ inv: w.investor, id: w.id });
  });
  wtpAll_('watch').forEach(function (x) {   // thao tác vừa bấm còn trong hàng chờ
    if (wtLocal_(x.me.mail) !== me.local || !x.p.prov) return;
    const k = 'tinh:' + wtrPk_(x.p.prov);
    if (x.p.on === '0') { out.provs = out.provs.filter(function (y) { return 'tinh:' + wtrPk_(y.prov) !== k; }); return; }
    if (!seen[k]) { seen[k] = 1; out.provs.push({ prov: x.p.prov, alias: wtS_(x.p.alias).split(/[;,]/).filter(String), id: '', pending: true }); }
  });
  return out;
}
function wtaArea_(me) {
  const P = PropertiesService.getScriptProperties(), m = wtaMine_(me);
  const who = WTR.PEOPLE.filter(function (p) { return p.pic.toLowerCase() === wtS_(me.pic).toLowerCase(); })[0] || null;
  return { ok: true, v: WTA_F.VER, me: who ? { pic: who.pic, line: who.line, lineName: WTR.LINE[who.line], area: who.line === 'surg' ? terrLb_(who.pic) : who.area } : null,
    provs: m.provs, invs: m.invs, feedOn: P.getProperty('WTA_FEED') !== '0', last: wtJson_(P.getProperty('WTA_FEED_LAST'), null) };
}

/* ══════════ v1.2 — KHÁCH HÀNG MMH CỦA TỪNG PIC ⇒ chủ đầu tư / nhà thầu trên muasamcong ══════════ */
function wtcCust_() {
  const c = CacheService.getScriptCache();
  let hit = null; try { hit = wtBigGet_(c, 'wtc_cust3'); } catch (e) {}
  if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  const out = { inv: {}, dealer: {} };
  try {
    wnRead_(wtBook_()).rows.forEach(function (x) {
      if (x.src === 'csyt' || !x.pic) return;
      // 28/12/2026: khách CRM Surgical theo địa bàn hiện nay (bảng TÊN CHUNG chỉ cập nhật PIC mỗi đêm)
      const pk = (x.src === 'crm-surgical' && !/distributor|dealer/i.test(x.type || '') ? terrFix_(x.pic, { prov: x.prov, name: x.name }) : x.pic).toLowerCase();
      const dealer = /dealer|distributor|\bnpp\b|đại lý|dai ly|công ty|cong ty|company|co\.,? ?ltd/i.test(x.type + ' ' + x.name);
      if (dealer) { const k = wnKey_(x.name); if (k.length >= 6) (out.dealer[pk] = out.dealer[pk] || {})[k] = x.name; }
      let names = [], near = false;
      if ((x.st === WN.ST.AUTO || x.st === WN.ST.OK) && x.inv) names = [x.inv].concat(x.also || []);
      else if (x.st === WN.ST.ASK && x.cands && x.cands[0] && +x.cands[0][1] >= WTA_F.NEAR) { names = [x.cands[0][0]]; near = true; }
      names.forEach(function (n) { const k = wtNorm_(n); if (k) (out.inv[pk] = out.inv[pk] || {})[k] = [x.name, near ? 1 : 0]; });
    });
  } catch (e) { Logger.log('wtcCust_: ' + e.message); }
  terrMates_(MMH_TERR.VH).slice(1).forEach(function (m) { ['inv', 'dealer'].forEach(function (k) {   // trước 04/01/2027: Thang nhận cùng khách của Viet Ha
    const a = out[k][MMH_TERR.VH.toLowerCase()]; if (a) out[k][m.toLowerCase()] = Object.assign({}, a, out[k][m.toLowerCase()] || {}); }); });
  try { wtBigPut_(c, 'wtc_cust3', JSON.stringify(out), 1800); } catch (e) {}
  return out;
}
/** tin này là của khách hàng PIC (chủ đầu tư khớp khách CRM, hoặc nhà thầu trúng là đại lý / NPP khách CRM) ⇒ tên khách, '' nếu không */
function wtcWhy_(p, it) {
  const C = p.cust || {}, hitI = C.inv && C.inv[it.invKey];
  if (hitI) return hitI[0] + (hitI[1] ? ' (tên gần giống)' : '');
  if (C.dealer && it.winner) {
    const ws = wtS_(it.winner).split(/[;\n]|,(?=\s*(?:công ty|cty|liên danh))/i);
    for (let i = 0; i < ws.length; i++) { const k = wnKey_(ws[i]); if (k && C.dealer[k]) return C.dealer[k] + ' (nhà thầu trúng)'; }
  }
  return '';
}

/** hồ sơ đã đọc của 1 gói ⇒ 'd' (Nha khoa) / 's' (Ngoại & Nhãn khoa) theo dòng danh mục khớp QUY TẮC nhóm SP MMH */
function wtaDocRel_(docs) {
  let d = false, sx = false;
  (docs || []).forEach(function (dc) { (dc.hits || []).forEach(function (h) { if (!h.high) return; if ((h.spec || []).indexOf('dent') >= 0) d = true; if ((h.spec || []).indexOf('surg') >= 0) sx = true; }); });
  return (d ? 'd' : '') + (sx ? 's' : '');
}
