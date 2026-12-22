/* ════════════════════════════════════════════════════════════════════
   MMH_WatchMkFac.gs v1.4 (22/12/2026: ty = loại nhu cầu, build.mjs mục 9) · v1.2 (14/12/2026: opp · needV = cơ hội / nhu cầu / năm theo giá MMH, USD) · v1.1 (05/12/2026: thị phần + SL theo MỌI gói còn hiệu lực — brA · qA · qAM · aEst · aEnd · nA) · v1.0 (04/12/2026, người dùng duyệt ảnh mẫu Tender Map v43) — BỆNH VIỆN × SẢN PHẨM cho Tender Map.
   Đọc tab "Bệnh viện × sản phẩm" của kho Thị trường thầu · MMH (tools/market/build.mjs) ⇒ mỗi bệnh viện × nhóm sản phẩm
   (dao · chỉ khâu · ghim da · kìm vi phẫu · móc mở vùng bè; nha khoa khi spec=dent): nhóm khách hàng (mã A M B K C D E), mức ưu tiên,
   hạn hợp đồng, nhu cầu / năm, hãng + nhà thầu đang giữ, SL đang hiệu lực / MANI, Sales đã cập nhật, NPP dự / trúng / trượt.
   Kèm thị phần THEO HÃNG của gói gần nhất (tab "Mặt hàng": cùng bệnh viện + nhóm + số TBMT gần nhất) + đơn giá trúng TB / cái · sợi.
   wMkFac {spec: surg | dent} (phiên email) ⇒ { cols, rows, at }. Đệm 30 phút theo số dòng 2 tab.
   ════════════════════════════════════════════════════════════════════ */
function wtmfFac_(me, p) {
  const spec = wtS_((p && p.spec) || 'surg') === 'dent' ? 'dent' : 'surg';
  const book = wtmkBook_('surg');
  const fac = book.getSheetByName('Bệnh viện × sản phẩm'), items = book.getSheetByName('Mặt hàng');
  if (!fac || fac.getLastRow() < 2) return { ok: true, cols: [], rows: [], at: '' };
  const fl = fac.getLastRow(), il = items ? items.getLastRow() : 0, c = CacheService.getScriptCache(), key = 'wmf5_' + spec + '_' + fl + '_' + il;
  const hit = wtBigGet_(c, key); if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  const fh = fac.getRange(1, 1, 1, fac.getLastColumn()).getValues()[0].map(function (h) { return wtS_(h); });
  const fx = function (n) { return fh.indexOf(n); };
  const F = { id: fx('Mã bệnh viện'), name: fx('Bệnh viện'), prov: fx('Tỉnh thành'), pic: fx('PIC phụ trách'), spec: fx('Chuyên khoa'), grp: fx('Nhóm sản phẩm'),
    st: fx('Mã nhóm'), pr: fx('Mức độ ưu tiên'), need: fx('Nhu cầu ước tính / năm (cái · sợi)'), other: fx('Phần hãng khác đang giữ / năm (cơ hội tăng thêm)'),
    end: fx('Hiệu lực đến (sớm nhất)'), left: fx('Còn (tháng)'), holder: fx('Hãng đang giữ (gói gần nhất)'), winner: fx('Nhà thầu trúng (gói gần nhất)'),
    fu: fx('Sales đã cập nhật (bước · ngày · người)'), rev: fx('Doanh số MMH đang có (USD / năm)'), type: fx('Loại chủ đầu tư'), last: fx('Ngày gói gần nhất'),
    lastB: fx('Số TBMT gần nhất'), qLast: fx('SL gói gần nhất'), qAct: fx('SL các gói đang hiệu lực (cộng dồn)'), qMani: fx('Trong đó MANI'), q12: fx('SL trúng 12 tháng qua'),
    dur: fx('Thời gian thực hiện (tháng)'), bid: fx('NPP MMH đã dự (lần)'), win: fx('Trúng'), lose: fx('Trượt'), open: fx('Đang mời thầu'), pend: fx('NPP đang dự (TBMT)'),
    sig: fx('Kế hoạch LCNT / TBMT mới (chưa rõ danh mục)'), opp: fx('Cơ hội / năm theo giá MMH (USD)'), needV: fx('Nhu cầu / năm theo giá MMH (USD)'), ty: fx('Loại nhu cầu (mã)') };
  if (F.name < 0 || F.prov < 0 || F.grp < 0) return { ok: false, error: 'Tab Bệnh viện × sản phẩm thiếu cột.' };
  const isDent = function (s) { return /nha khoa/i.test(s); };
  const ds = function (v) { return v instanceof Date ? Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') : wtS_(v); };
  /* thị phần theo hãng của gói gần nhất: Mặt hàng ⇒ (mã BV | tên mới nhất + tỉnh) + nhóm + TBMT */
  const B = {}, AC = {};
  if (items && il > 1) {
    const ih = items.getRange(1, 1, 1, items.getLastColumn()).getValues()[0].map(function (h) { return wtS_(h); });
    const ix = function (n) { return ih.indexOf(n); };
    const I = { id: ix('Mã bệnh viện'), name: ix('Bệnh viện (tên mới nhất)'), prov: ix('Tỉnh thành'), spec: ix('Chuyên khoa'), grp: ix('Nhóm sản phẩm'), tb: ix('Số TBMT'),
      brand: ix('Hãng (chuẩn hoá)'), brand0: ix('Hãng'), mani: ix('Hàng MANI?'), qty: ix('Số lượng (cái / sợi)'), conv: ix('Quy đổi'), up: ix('Đơn giá / cái · sợi (VND)'),
      date: ix('Ngày phê duyệt / quyết định'), end: ix('Hiệu lực đến'), dur: ix('Thời gian thực hiện (tháng)') };
    var today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
    if (I.grp >= 0 && I.qty >= 0) items.getRange(2, 1, il - 1, items.getLastColumn()).getValues().forEach(function (r) {
      const sp = I.spec >= 0 ? wtS_(r[I.spec]) : ''; if ((spec === 'dent') !== isDent(sp)) return;
      if (I.conv >= 0 && /^chưa/i.test(wtS_(r[I.conv]))) return;
      const q = +r[I.qty] || 0; if (!q) return;
      const hk = (wtS_(r[I.id]) || (wtS_(r[I.name]) + '|' + wtS_(r[I.prov]))) + '|' + wtS_(r[I.grp]) + '|' + wtS_(r[I.tb]);
      const mn = I.mani >= 0 && /MANI/i.test(wtS_(r[I.mani]));
      const br = mn ? 'MANI' : (wtS_(r[I.brand]) || wtS_(r[I.brand0]) || 'Chưa rõ hãng').slice(0, 40);
      const x = B[hk] = B[hk] || { b: {}, v: 0, q: 0 };
      x.b[br] = (x.b[br] || 0) + q;
      /* v1.1 (05/12/2026, người dùng: "thị phần phải xét mọi gói đang hiệu lực, theo SL từng hãng"): gói còn hiệu lực = Hiệu lực đến ≥ hôm nay;
         chưa có ngày hết hạn ⇒ ngày phê duyệt + thời gian thực hiện (chưa rõ ⇒ 12 tháng) ≥ hôm nay — đánh dấu ước tính */
      let e = I.end >= 0 ? ds(r[I.end]) : '', est = 0;
      if (!/^\d{4}-\d\d-\d\d/.test(e)) { const d0 = I.date >= 0 ? ds(r[I.date]) : ''; e = ''; if (/^\d{4}-\d\d-\d\d/.test(d0)) { const dt = new Date(d0 + 'T00:00:00Z'); dt.setUTCMonth(dt.getUTCMonth() + ((I.dur >= 0 && +r[I.dur]) || 12)); e = dt.toISOString().slice(0, 10); est = 1; } }
      if (e && e >= today) {
        const ak = (wtS_(r[I.id]) || (wtS_(r[I.name]) + '|' + wtS_(r[I.prov]))) + '|' + wtS_(r[I.grp]);
        const a = AC[ak] = AC[ak] || { b: {}, q: 0, qm: 0, est: 0, end: '', tb: {} };
        a.b[br] = (a.b[br] || 0) + q; a.q += q; if (mn) a.qm += q; { const u = I.up >= 0 ? (+r[I.up] || 0) : 0; if (u) { a.v = (a.v || 0) + u * q; a.vq = (a.vq || 0) + q; } } if (est) a.est = 1; if (e > a.end) a.end = e; a.tb[wtS_(r[I.tb])] = 1;
      }
      const up = I.up >= 0 ? (+r[I.up] || 0) : 0; if (up) { x.v += up * q; x.q += q; }
    });
  }
  const V = fac.getRange(2, 1, fl - 1, fac.getLastColumn()).getValues(), rows = [];
  V.forEach(function (r) {
    const sp = F.spec >= 0 ? wtS_(r[F.spec]) : ''; if ((spec === 'dent') !== isDent(sp)) return;
    const name = wtS_(r[F.name]); if (!name) return;
    const g = wtS_(r[F.grp]), id = F.id >= 0 ? wtS_(r[F.id]) : '', prov = wtS_(r[F.prov]), lastB = F.lastB >= 0 ? wtS_(r[F.lastB]) : '';
    const bx = B[(id || (name + '|' + prov)) + '|' + g + '|' + lastB];
    const ax = AC[(id || (name + '|' + prov)) + '|' + g];
    const brA = ax ? Object.keys(ax.b).map(function (k) { return [k, Math.round(ax.b[k])]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6) : [];
    const brands = bx ? Object.keys(bx.b).map(function (k) { return [k, Math.round(bx.b[k])]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6) : [];
    const n = function (k) { return F[k] >= 0 ? (+r[F[k]] || 0) : 0; }, s = function (k, L) { return F[k] >= 0 ? wtS_(r[F[k]]).slice(0, L || 120) : ''; };
    const left = F.left >= 0 && wtS_(r[F.left]) !== '' ? +r[F.left] : '';
    rows.push([id, name, prov, s('pic', 30), sp, g, s('st', 2), s('pr', 30), n('need'), n('other'), F.end >= 0 ? ds(r[F.end]) : '', left,
      s('holder', 80), s('winner', 120), s('fu', 120), n('rev'), s('type', 40), F.last >= 0 ? ds(r[F.last]) : '', lastB,
      n('qLast'), n('qAct'), n('qMani'), n('q12'), n('dur'), n('bid'), n('win'), n('lose'), s('open', 60), s('pend', 60), s('sig', 120),
      brands, ax && ax.vq ? Math.round(ax.v / ax.vq) : bx && bx.q ? Math.round(bx.v / bx.q) : 0,   /* 22/12/2026: giá bình quân MỌI gói còn hiệu lực (trước: chỉ gói gần nhất ⇒ 1 gói hàng đắt làm thổi phồng cả nhu cầu năm) */
      brA, ax ? Math.round(ax.q) : 0, ax ? Math.round(ax.qm) : 0, ax ? ax.est : 0, ax ? ax.end : '', ax ? Object.keys(ax.tb).length : 0, n('opp'), n('needV'), s('ty', 4)]);
  });
  const out = { ok: true, cols: ['id', 'name', 'prov', 'pic', 'spec', 'grp', 'st', 'pr', 'need', 'other', 'end', 'left', 'holder', 'winner', 'fu', 'rev', 'type', 'last', 'lastB',
    'qLast', 'qAct', 'qMani', 'q12', 'dur', 'bid', 'win', 'lose', 'open', 'pend', 'sig', 'brands', 'up', 'brA', 'qA', 'qAM', 'aEst', 'aEnd', 'nA', 'opp', 'needV', 'ty'], rows: rows, at: wtNow_(), spec: spec };
  try { wtBigPut_(c, key, JSON.stringify(out), 1800); } catch (e) {}
  return out;
}
