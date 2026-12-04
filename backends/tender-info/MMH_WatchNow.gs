/* ════════════════════════════════════════════════════════════════════
   MMH_WatchNow.gs v1.0 (30/11/2026, người dùng: "gửi email ngay kết quả gần nhất hệ thống đang có của bệnh viện / tỉnh tôi chọn theo dõi,
   rồi gửi tiếp các email khi gói có kết quả / mở thầu — soát dữ liệu và gửi email thủ công khi cần theo dõi 1 bệnh viện / TTYT / tỉnh mới")
   action wNotifyNow (phiên email) — Tender Map ▸ chi tiết cơ sở / tỉnh ▸ "Gửi email ngay":
     inv (tên chủ đầu tư, hoặc src+code+name+prov như wFac) | prov (+ alias = tên tỉnh cũ) · line = dent | surg (tỉnh: chỉ gói liên quan nhóm SP đó)
   ⇒ soát dữ liệu hệ thống đang có (12 tháng): gói ĐANG MỜI THẦU · ĐÃ MỞ THẦU chờ kết quả · KẾT QUẢ (nhà thầu trúng, giá trúng) · KẾ HOẠCH LCNT
   ⇒ ghi RH_Notify cho CHÍNH người bấm (App "Theo dõi gói thầu", kind `snap`, url có `snap=<mã>`) ⇒ app gọi Training Hub rhNotifyNow ⇒ workflow
     tender-digest.yml mode=now gửi NGAY 1 email từ mmh.notify (chỉ các dòng của lần soát này; không ảnh hưởng email sáng).
   Các email SAU ĐÓ: mục theo dõi (wWatch: chủ đầu tư / tỉnh) ⇒ tin mới / mở thầu / có kết quả vào RH_Notify (wtaFeed_ kind area, wtNotifyNew_)
     ⇒ email sáng "Cập nhật thầu" (mmh.notify). Máy chủ KHÔNG gửi email.
   ════════════════════════════════════════════════════════════════════ */
const WTN = { VER: '1.1', MAX: 40, DAYS: 365, MO_DAYS: 60,
  ST: { tb: 'Đang mời thầu', mo: 'Đã mở thầu · chờ kết quả', kq: 'Kết quả LCNT', kh: 'Kế hoạch LCNT' }, ORD: { tb: 0, mo: 1, kq: 2, kh: 3 } };

function wtnNow_(me, p) {
  const today = wtrDay_(), from = wtrDay_(new Date(Date.now() - WTN.DAYS * 864e5)), line = wtS_(p.line) === 'dent' ? 'd' : wtS_(p.line) === 'surg' ? 's' : '';
  let label = '', L = [], cols = null, url0 = WTA_F.MAP;
  let DOC = {}; try { DOC = wteHitsBy_(); } catch (e) {}   // 01/12/2026: SP liên quan = dòng danh mục đọc được trong hồ sơ (không theo tên gói)
  const dOf = function (s) { s = wtS_(s); let m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s); if (m) return m[0]; m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : ''; };
  if (wtS_(p.prov) && !wtS_(p.inv) && !wtS_(p.code)) {
    const x = wtaProv_(me, { prov: p.prov, alias: p.alias, from: from });
    if (!x.ok) return x;
    label = 'Tỉnh ' + wtS_(p.prov); cols = x.cols;
    const C = {}; cols.forEach(function (k, i) { C[k] = i; });
    L = (x.rows || []).filter(function (r) { return !line || String(r[C.rel] || '').indexOf(line) >= 0; })
      .map(function (r) { return { type: r[C.type], no: r[C.no], name: r[C.name], date: r[C.date], price: +r[C.price] || 0, win: +r[C.win] || 0, winner: r[C.winner], inv: r[C.inv], close: r[C.close], prov: p.prov, rel: r[C.rel] }; });
    url0 += '?v=pk&pv=' + encodeURIComponent(wtS_(p.prov));
  } else {
    const x = wtfFac_(me, Object.assign({}, p, { pkgN: 80 }));
    if (!x.ok) return x;
    if (!x.inv) return { ok: false, code: 'NOINV', error: 'Chưa xác định được tên chủ đầu tư trên muasamcong của cơ sở này — chọn đúng tên trước.', cands: x.cands || [] };
    label = x.inv; cols = x.cols || [];
    const C = {}; cols.forEach(function (k, i) { C[k] = i; });
    L = (x.pkgs || []).map(function (r) { return { type: r[C.type], no: r[C.no], name: r[C.name], date: dOf(r[C.date]), price: +r[C.price] || 0, win: +r[C.win] || 0, winner: r[C.winner], inv: x.inv, close: dOf(r[C.close]), prov: wtS_(p.prov) }; });
    L.forEach(function (it) { it.rel = wtaDocRel_(DOC[wtBare_(it.no)]); });   // 01/12/2026: theo hồ sơ, không theo tên gói
    url0 += '#' + encodeURIComponent(wtS_(p.prov) + '/' + wtS_(p.name || x.inv));
  }
  // giai đoạn: KQ ⇒ kq · TBMT còn hạn ⇒ tb · TBMT đã đóng thầu (≤ 60 ngày) chưa có KQ ⇒ mo · KHLCNT ⇒ kh
  const kqNo = {}; L.forEach(function (it) { if (it.type === 'kqdt') kqNo[wtBare_(it.no)] = 1; });
  const moCut = wtrDay_(new Date(Date.now() - WTN.MO_DAYS * 864e5));
  const items = [];
  L.forEach(function (it) {
    if (it.date && it.date < from) return;
    let st = '';
    if (it.type === 'kqdt') st = 'kq';
    else if (it.type === 'tbmt') { if (it.close && it.close >= today) st = 'tb'; else if (!kqNo[wtBare_(it.no)] && (!it.close || it.close >= moCut)) st = 'mo'; }
    else if (it.type === 'khmt') st = 'kh';
    if (st && it.rel) { it.st = st; items.push(it); }   // v1.1 (04/12/2026, người dùng): chỉ gói đã tải + đọc được hồ sơ có sản phẩm MMH — gói chưa đọc không gửi
  });
  items.sort(function (a, b) { return (b.rel ? 1 : 0) - (a.rel ? 1 : 0) || WTN.ORD[a.st] - WTN.ORD[b.st] || String(b.date).localeCompare(String(a.date)); });
  const ref = 'S' + Utilities.getUuid().replace(/-/g, '').slice(0, 10), pick = items.slice(0, WTN.MAX), cnt = { tb: 0, mo: 0, kq: 0, kh: 0 };
  items.forEach(function (it) { cnt[it.st]++; });
  const tr = function (v) { return v ? Math.round(v / 1e6).toLocaleString('vi-VN') + ' triệu đ' : ''; };
  const rows = [wtFeedRow_(me.pic, 'snap', 'Tình hình thầu · ' + label + ' (12 tháng)',
    ['Đang mời thầu ' + cnt.tb, 'đã mở thầu chờ kết quả ' + cnt.mo, 'kết quả ' + cnt.kq, 'kế hoạch ' + cnt.kh].join(' · ') +
    (items.length > pick.length ? '\nEmail liệt kê ' + pick.length + '/' + items.length + ' gói (ưu tiên gói liên quan sản phẩm MMH, mới nhất trước).' : '') +
    (L.length && !items.length ? '\nChưa có gói nào trong 12 tháng đã đọc được hồ sơ có sản phẩm MMH.' : ''),
    url0 + (url0.indexOf('?') >= 0 ? '&' : '?') + 'snap=' + ref)];
  pick.forEach(function (it) {
    const title = '[' + WTN.ST[it.st] + '] ' + wtS_(it.inv).slice(0, 90) + ' — ' + wtS_(it.name).slice(0, 160);
    let text = [[it.prov, it.no, it.date ? wtrVn_(it.date) : ''].filter(String).join(' · '),
      [it.price ? 'Giá gói ' + tr(it.price) : '', it.st === 'tb' && it.close ? 'đóng thầu ' + wtrVn_(it.close) : '', it.st === 'mo' && it.close ? 'đã mở thầu ' + wtrVn_(it.close) : '',
       it.st === 'kq' && it.winner ? 'trúng: ' + wtS_(it.winner).slice(0, 90) : '', it.st === 'kq' && it.win ? 'giá trúng ' + tr(it.win) : ''].filter(String).join(' · '),
      wtnDocLines_(DOC[wtBare_(it.no)])].filter(String).join('\n');
    // 01/12/2026 (người dùng): bấm tên gói ⇒ hồ sơ (HSMT) / trang gói muasamcong; Tender Map là nút phụ
    const src = wteSrcMap_()[wtBare_(it.no)] || {}, mapU = WTA_F.MAP + '?pk=' + encodeURIComponent(it.no || '') + '&pv=' + encodeURIComponent(it.prov || '') + '&snap=' + ref;
    const doc = (/Mở hồ sơ: (\S+)/.exec(text) || [])[1] || '';
    if (!doc && src.hsmt) text += '\nMở hồ sơ: ' + src.hsmt;
    rows.push(wtFeedRow_(me.pic, 'snap', title, text + (src.page ? '\nTrang gói: ' + src.page : '') + '\nTender Map: ' + mapU, doc || src.hsmt || src.page || mapU));
  });
  if (!wtTrue_(p.dry)) wtFeed_(rows);
  return { ok: true, v: WTN.VER, ref: ref, label: label, n: pick.length, total: items.length, cnt: cnt, dry: wtTrue_(p.dry) || undefined,
    sample: wtTrue_(p.dry) ? rows.slice(0, 6).map(function (r) { return r[5] + ' | ' + r[6]; }) : undefined };
}

/** dòng danh mục khớp quy tắc nhóm SP MMH trong hồ sơ đã đọc + link mở hồ sơ (01/12/2026, người dùng: "không đoán theo tên gói; bấm là xem được hồ sơ") */
function wtnDocLines_(docs) {
  const out = []; let url = '';
  (docs || []).forEach(function (dc) { (dc.hits || []).forEach(function (h) { if (!h.high || out.length >= 3) return; out.push('Danh mục (' + (h.grp || 'nhóm SP MMH') + '): «' + wtS_(h.snip).replace(/\s+/g, ' ').slice(0, 200) + '»'); if (!url && dc.url) url = dc.url; }); });
  if (url) out.push('Mở hồ sơ: ' + url);
  return out.join('\n');
}
