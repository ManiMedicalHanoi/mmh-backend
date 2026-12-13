/* ════════════════════════════════════════════════════════════════════
   MMH_WatchCover.gs v1.0 (03/12/2026, người dùng: "làm sao biết hệ thống đã tải được những loại dữ liệu nào, nhìn thống kê nhanh để biết không bị sót —
   mọi gói thầu của mọi bệnh viện, trung tâm y tế") — ĐỘ PHỦ DỮ LIỆU THẦU (chỉ đọc).

   Gốc = mọi tin trên 3 tab Báo Đấu Thầu (Kế hoạch LCNT · Thông báo mời thầu · Kết quả LCNT) từ ngày `from` (mặc định đầu FY 01/09),
   chủ đầu tư là cơ sở y tế (WTC.MED: bệnh viện, TTYT, Sở Y tế, viện, phòng khám, trạm y tế, CDC, nha khoa…). Mỗi gói xếp 1 nhóm:
     mmh = địa bàn MMH (BV mắt, Răng Hàm Mặt, khách CRM đã khớp, BV có KQTT dao — wttLabels_) · vt = tên gói là vật tư / dụng cụ (bộ lọc WTB.VT)
     · khac = cơ sở y tế, gói khác (thuốc, máy, xây dựng…).
   Mỗi gói: đã vào hàng tải chưa (THEO DÕI · GÓI TÌM THẤY, cùng loại + số) và trạng thái; gói đã tải ⇒ từng LOẠI TÀI LIỆU có / cần máy Agent / chưa có.
   v1.1 (03/12/2026, sau lượt chạy thật đầu tiên): nhóm theo ĐÚNG luật tự tải (wttPick_ / wtbPick_ — địa bàn MMH đã bỏ hóa chất, dịch vụ, sửa chữa…; chỉ số IB / PL);
   gói lẽ ra tải mà trước ngày bật tự tải (AUTO_FROM) ⇒ 'old' (tồn đọng), không gộp vào sót; khoảng trống nguồn chỉ xét T2–T6; kinds = cách đặt tên file thật (soát nhận diện).
   v1.2: tài liệu chỉ tính loại gói được yêu cầu tải (info.want); bỏ 'Trang KHLCNT' / 'Kết quả LCNT (PDF)' (trang muasamcong không có nút tải — 0 / 390, 0 / 1.842 gói).
   "Sót" = gói nhóm mmh / vt KHÔNG có trong hàng tải (luật tự đặt tải chạy hằng ngày nên tin mới 1–2 ngày có thể chưa vào — tách riêng).
   Nguồn: ngày mới nhất từng tab + ngày làm việc (T2–T7) trong 30 ngày không có tin nào (email Báo Đấu Thầu 17:00 không về ⇒ sót cả ngày).
   HSMT đã đọc chữ: sheet THEO DÕI · TỪ KHOÁ TÀI LIỆU (MMH_WatchText.gs).
   Action: wCover {from, fresh} (phiên email công ty) · botCover {key, from, fresh}. Đệm 30 phút (CacheService, chia mảnh).
   ════════════════════════════════════════════════════════════════════ */
const WTC = {
  VER: '1.3', TTL: 1800, MISS_N: 80, FRESH_DAYS: 2, AUTO_FROM: { mmh: '2026-11-20', vt: '2026-11-19' },
  MED: /bệnh viện|\bbv\b|bvđk|trung tâm y tế|\bttyt\b|sở y tế|y tế|viện (?:mắt|răng|huyết|tim|nhi|lão|phổi|da liễu|tâm thần|ung bướu|chấn thương|bỏng|y|dinh dưỡng|vệ sinh|pasteur|sốt rét|kiểm nghiệm)|phòng khám|trạm y tế|kiểm soát bệnh tật|\bcdc\b|nha khoa|răng hàm mặt|bệnh xá|quân y|điều dưỡng|phục hồi chức năng|nhà hộ sinh|học viện y|đại học y/i,
  TYPES: ['khmt', 'tbmt', 'kqdt'],
  // loại tài liệu theo loại tin: [mã, tên, regex trên kind + tên file + sec]
  DOCS: {
    khmt: [['qdkh', 'QĐ phê duyệt KHLCNT', /quyết định|phê duyệt|kế hoạch lựa chọn|khlcnt/i]],
    tbmt: [['tb', 'Thông báo mời thầu', /thông báo mời thầu|^tbmt/i], ['hsmt', 'HSMT (yêu cầu kỹ thuật)', /hsmt|hồ sơ mời thầu|chương|yêu cầu.{0,12}kỹ thuật|phạm vi cung cấp/i],
           ['mo', 'Biên bản / nhà thầu mở thầu', /biên bản mở thầu|mở thầu|tham dự/i]],
    kqdt: [['hh', 'Danh sách hàng hóa', /danh sách hàng hóa|hàng hoá/i],
           ['nt', 'Danh sách nhà thầu', /danh sách nhà thầu|nhà thầu tham dự/i], ['qd', 'QĐ / báo cáo đánh giá', /quyết định|báo cáo đánh giá|phê duyệt/i]]
  },
  WANT: { qdkh: 'kh', tb: 'tbmt', hsmt: 'hsmt', mo: 'mo', hh: 'hh', nt: 'nt', qd: 'qd' },   // mã tài liệu ⇒ khoá want của gói (info.want trống = mọi loại)
  BUCKET: { 'Đã tải': 'done', 'Chờ tải': 'wait', 'Đang tải': 'work', 'Không có file': 'nofile', 'Lỗi': 'err', 'Không tải': 'off' }
};

function wtcAction_(p, me) {
  const from = /^\d{4}-\d{2}-\d{2}$/.test(wtS_(p.from)) ? wtS_(p.from) : wtcFyStart_();
  const c = CacheService.getScriptCache(), ck = 'wtc1:' + from;
  if (!wtTrue_(p.fresh)) { const hit = wtBigGet_(c, ck); if (hit) { try { return Object.assign(JSON.parse(hit), { cached: true }); } catch (e) {} } }
  const out = wtcBuild_(from);
  try { wtBigPut_(c, ck, JSON.stringify(out), WTC.TTL); } catch (e) {}
  return out;
}
function wtcFyStart_() {
  const d = new Date(), y = +Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy'), m = +Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'M');
  return (m >= 9 ? y : y - 1) + '-09-01';
}
/** loại tài liệu của 1 file / file cần Agent trong 1 gói loại `type` */
function wtcDocOf_(type, f) {
  const s = [wtS_(f.kind || f.type), wtS_(f.name), wtS_(f.sec || f.tab)].join(' ').normalize('NFC');
  if (wtS_(f.sec || f.tab) === 'mo') return type === 'tbmt' ? 'mo' : '';
  if (wtS_(f.sec || f.tab) === 'kh' && type !== 'khmt') return '';
  const L = WTC.DOCS[type] || [];
  // thứ tự: loại cụ thể trước (Danh sách hàng hóa / nhà thầu, HSMT) rồi loại chung
  const order = type === 'kqdt' ? ['hh', 'nt', 'qd'] : type === 'tbmt' ? ['mo', 'hsmt', 'tb'] : ['qdkh'];
  for (let i = 0; i < order.length; i++) { const d = L.filter(function (x) { return x[0] === order[i]; })[0]; if (d && d[2].test(s)) return d[0]; }
  return '';
}
/** khoá gom loại file để soát cách nhận diện: kind · sec · tên bỏ số gói */
function wtcKindKey_(f) { return [wtS_(f.kind), wtS_(f.sec), wtS_(f.name).replace(/^[A-Z]{2}\d[\w-]*\s*-\s*/, '').replace(/\.[a-z0-9]+$/i, '').slice(0, 50)].join(' · '); }
function wtcBuild_(from) {
  const t0 = Date.now(), ss = wtBook_(), tz = 'Asia/Ho_Chi_Minh';
  const today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  const freshFrom = Utilities.formatDate(new Date(Date.now() - WTC.FRESH_DAYS * 864e5), tz, 'yyyy-MM-dd');
  const data = wtLoad_(ss), H = wtHits_(ss);
  let TG = {}; try { TG = wttTargets_(); } catch (e) {}
  const vtP = wtbVtP_(), ex = wtbExMap_(H), kt = { khmt: {}, tbmt: {}, kqdt: {} };
  // HSMT đã đọc chữ (File ID ⇒ trạng thái)
  const rd = {};
  try {
    const sh = wteSheet_(ss), n = sh.getLastRow() - 1;
    if (n > 0) sh.getRange(2, 1, n, 7).getValues().forEach(function (r) { if (wtS_(r[0])) rd[wtS_(r[0])] = wtS_(r[6]); });
  } catch (e) {}
  const out = { ok: true, v: WTC.VER, from: from, to: today, at: wtNow_(), src: {}, pkg: {}, docs: {}, hsmt: { files: 0, read: 0, err: 0, wait: 0, pkgs: 0, pkgsRead: 0 }, miss: [], other: {} };
  const grpName = { mmh: 'Địa bàn MMH', vt: 'Gói vật tư · dụng cụ', khac: 'Cơ sở y tế · gói khác' };
  WTC.TYPES.forEach(function (type) {
    const rows = data[type] || [];
    // ── nguồn: ngày mới nhất + ngày làm việc không có tin (30 ngày)
    const byDay = {}; let maxD = '', minD = '';
    rows.forEach(function (r) { const d = r.upd || r.date; if (!d) return; byDay[d] = (byDay[d] || 0) + 1; if (d > maxD) maxD = d; if (!minD || d < minD) minD = d; });
    const gaps = [];
    for (let i = 1; i <= 30; i++) {
      const dt = new Date(Date.now() - i * 864e5), d = Utilities.formatDate(dt, tz, 'yyyy-MM-dd'), dow = +Utilities.formatDate(dt, tz, 'u');
      if (dow >= 6) continue;   // Báo Đấu Thầu không gửi email thứ Bảy, Chủ nhật
      if (!byDay[d]) gaps.push(d);
    }
    out.src[type] = { rows: rows.length, min: minD, max: maxD, gaps: gaps };
    // ── gói cơ sở y tế từ `from` — nhóm theo ĐÚNG luật tự tải (wtbAuto_): mmh = wttPick_ (địa bàn MMH, TBMT + KQ, đã bỏ hóa chất / dịch vụ…),
    //    vt = wtbPick_ bộ lọc vật tư (mọi chủ đầu tư, cả KHLCNT), khac = không thuộc luật tự tải (không tính là sót)
    const seen = {}, P = {}, D = {};
    ['mmh', 'vt', 'khac'].forEach(function (g) { P[g] = { n: 0, none: 0, old: 0, fresh: 0, done: 0, wait: 0, work: 0, nofile: 0, err: 0, off: 0 }; });
    (WTC.DOCS[type] || []).forEach(function (d) { D[d[0]] = { name: d[1], pk: 0, has: 0, agent: 0, none: 0 }; });
    const kOf = function (r) { return (type === 'khmt' ? 'K|' : '') + wtBare_(r.no); };
    const RT = {}, RV = {};
    if (type !== 'khmt') wttPick_(data, type, from, today, TG).forEach(function (r) { RT[kOf(r)] = 1; });
    wtbPick_(Object.assign({ re: '.', types: type, from: from, to: today }, vtP), data).forEach(function (r) { const k = kOf(r); if (!RT[k]) RV[k] = 1; });
    let nonMed = 0;
    rows.forEach(function (r) {
      const d = r.date || r.upd; if (!d || d < from) return;
      const no = wtS_(r.no).toUpperCase(), k = no ? kOf(r) : ('r' + r.row); if (seen[k]) return; seen[k] = 1;
      const inv = wtS_(r.inv).normalize('NFC');
      if (!WTC.MED.test(inv)) { nonMed++; return; }
      const g = RT[k] ? 'mmh' : RV[k] ? 'vt' : 'khac', B = P[g];
      B.n++;
      const h = no ? wtbExOf_(ex, r) : null;
      if (!h) {
        if (d >= freshFrom) B.fresh++;
        else if (g !== 'khac' && d < WTC.AUTO_FROM[g]) B.old++;
        else {
          B.none++;
          if (g !== 'khac') out.miss.push([type, no || '(không số)', d, inv.slice(0, 90), wtS_(r.name).slice(0, 120), grpName[g]]);
        }
        return;
      }
      const bk = WTC.BUCKET[h.status] || 'wait'; B[bk]++;
      if (bk !== 'done') return;
      // ── loại tài liệu của gói đã tải
      const has = {}, ag = {};
      (h.files || []).forEach(function (f) { const x = wtcDocOf_(type, f); kt[type][wtcKindKey_(f)] = (kt[type][wtcKindKey_(f)] || 0) + 1; if (x) has[x] = 1;
        if (type === 'tbmt' && x === 'hsmt') { out.hsmt.files++; const st = rd[wtS_(f.id)]; if (!st) out.hsmt.wait++; else if (/lỗi|error/i.test(st)) out.hsmt.err++; else out.hsmt.read++; } });
      ((h.info || {}).agentFiles || []).forEach(function (a) { if (!a || typeof a !== 'object') return; const x = wtcDocOf_(type, a); if (!x) return; if (a.done) has[x] = 1; else ag[x] = 1; });
      if (type === 'tbmt' && has.hsmt) { out.hsmt.pkgs++; if ((h.files || []).some(function (f) { const st = rd[wtS_(f.id)]; return wtcDocOf_(type, f) === 'hsmt' && st && !/lỗi|error/i.test(st); })) out.hsmt.pkgsRead++; }
      const opened = type !== 'tbmt' || ((wtDateOf_(r.open) || '9999') < today);   // biên bản mở thầu chỉ có sau ngày mở thầu
      const W = ((h.info || {}).want || []);
      Object.keys(D).forEach(function (x) { if (x === 'mo' && !opened) return; if (W.length && W.indexOf(WTC.WANT[x]) < 0) return; const o = D[x]; o.pk++; if (has[x]) o.has++; else if (ag[x]) o.agent++; else { o.none++; if ((o.ex = o.ex || []).length < 12) o.ex.push(no); } });
    });
    out.pkg[type] = P; out.docs[type] = D; out.other[type] = nonMed;
  });
  out.miss.sort(function (a, b) { return a[2] < b[2] ? 1 : -1; });
  out.missN = out.miss.length; out.miss = out.miss.slice(0, WTC.MISS_N);
  out.kinds = {}; Object.keys(kt).forEach(function (t) { out.kinds[t] = Object.keys(kt[t]).map(function (k) { return [k, kt[t][k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 25); });
  out.ms = Date.now() - t0;
  return out;
}
