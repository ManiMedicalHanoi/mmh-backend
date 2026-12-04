/* ════════════════════════════════════════════════════════════════════
   MMH_WatchShare.gs v1.1 (03/12/2026, người dùng: "thị phần sai, sao cứ 100%") — SỐ LƯỢNG TRÚNG THẦU + THỊ PHẦN MANI cho Tender Map.
   Tender Map trước tính thị phần từ "Data xử lý" (chỉ dao, chưa có kết quả FY68) + file NPP (chỉ hàng MANI) ⇒ FY68 dao 100%, chỉ khâu luôn 100%.
   Nay đọc tab "Mặt hàng" của kho Thị trường thầu · MMH (tools/market/build.mjs: KQTT muasamcong mọi hãng + Danh sách hàng hóa bot tải,
   dao + chỉ khâu + nha khoa, SL quy về cái · sợi) ⇒ gộp theo tháng phê duyệt × tỉnh × chuyên khoa × nhóm sản phẩm.
   wMkShare (phiên email) ⇒ { cols, rows:[[yyyymm, tỉnh, chuyên khoa, nhóm SP, SL, SL MANI, giá trị VND, giá trị MANI VND]], at }.
   Dòng đơn vị chưa quy đổi (cột Quy đổi "chưa…") không cộng SL. Đệm 30 phút theo số dòng tab.
   v1.1 (03/12/2026, người dùng: "thị phần theo số lượng, số chuẩn"): thêm hrows = theo TỪNG BỆNH VIỆN [yyyymm, tỉnh, chuyên khoa, nhóm SP, tên bệnh viện mới nhất, tên trong nguồn, SL, SL MANI]
   ⇒ Tender Map tô thị phần từng bệnh viện (khớp tên + tỉnh).
   v1.2 (04/12/2026, người dùng: "hãng dẫn đầu đang MANI 100% — sai; phải theo sản phẩm"): thêm brows = theo HÃNG [yyyymm, tỉnh, chuyên khoa, nhóm SP, hãng (chuẩn hoá), SL]
   ⇒ khối tóm tắt địa bàn của Tender Map tính hãng dẫn đầu / chủ đầu tư dẫn đầu theo từng nhóm sản phẩm, cùng nguồn KQTT mọi hãng (trước đây đọc gói NPP = chỉ hàng MANI).
   ════════════════════════════════════════════════════════════════════ */
function wtmsShare_() {
  const sh = wtmkBook_('surg').getSheetByName(typeof WMD !== 'undefined' && WMD.ITEMS ? WMD.ITEMS : 'Mặt hàng');
  if (!sh || sh.getLastRow() < 2) return { ok: true, cols: [], rows: [], at: '' };
  const last = sh.getLastRow(), lc = sh.getLastColumn(), c = CacheService.getScriptCache(), key = 'wms3_' + last + '_' + lc;
  const hit = wtBigGet_(c, key); if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  const head = sh.getRange(1, 1, 1, lc).getValues()[0].map(function (h) { return wtS_(h); });
  const ix = function (re) { for (let i = 0; i < head.length; i++) if (re.test(head[i])) return i; return -1; };
  const C = { prov: ix(/^Tỉnh thành$/), spec: ix(/^Chuyên khoa$/), grp: ix(/^Nhóm sản phẩm$/), date: ix(/^Ngày phê duyệt/), mani: ix(/^Hàng MANI/),
    qty: ix(/^Số lượng \(cái/), conv: ix(/^Quy đổi$/), price: ix(/^Đơn giá trúng/), hn: ix(/^Bệnh viện \(tên mới nhất/), hs: ix(/^Tên trong nguồn/),
    br: ix(/^Hãng \(chuẩn hoá\)$/), br0: ix(/^Hãng$/) };
  if (C.prov < 0 || C.grp < 0 || C.date < 0 || C.qty < 0) return { ok: false, error: 'Tab Mặt hàng thiếu cột (tỉnh / nhóm SP / ngày / số lượng).' };
  const V = sh.getRange(2, 1, last - 1, lc).getValues(), A = {}, H = {}, B = {};
  V.forEach(function (r) {
    const d = r[C.date], ds = d instanceof Date ? Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') : wtS_(d), m = /^(\d{4})-(\d{2})/.exec(ds);
    if (!m) return;
    const conv = C.conv >= 0 ? wtS_(r[C.conv]) : '', q = /^chưa/i.test(conv) ? 0 : (+r[C.qty] || 0), pr = C.price >= 0 ? (+r[C.price] || 0) : 0;
    const mn = C.mani >= 0 && /MANI/i.test(wtS_(r[C.mani]));
    const k = [m[1] + m[2], wtS_(r[C.prov]), C.spec >= 0 ? wtS_(r[C.spec]) : '', wtS_(r[C.grp])].join('|');
    const x = A[k] = A[k] || [0, 0, 0, 0];
    const v = pr * (+r[C.qty] || 0);   // giá trị = đơn giá trúng × SL ghi trên dòng (kể cả dòng chưa quy đổi SL)
    x[0] += q; x[2] += v; if (mn) { x[1] += q; x[3] += v; }
    if (q > 0 && C.hn >= 0) {
      const hn = wtS_(r[C.hn]).replace(/\|/g, ' '), hs = C.hs >= 0 ? wtS_(r[C.hs]).replace(/\|/g, ' ') : '', hk = k + '|' + hn + '|' + (hs === hn ? '' : hs);
      const y = H[hk] = H[hk] || [0, 0]; y[0] += q; if (mn) y[1] += q;
    }
    if (q > 0) {
      let br = mn ? 'MANI' : wtS_(C.br >= 0 ? r[C.br] : '') || wtS_(C.br0 >= 0 ? r[C.br0] : '');
      br = (br || 'Chưa rõ hãng').replace(/\|/g, ' ').slice(0, 60);
      const bk = k + '|' + br; B[bk] = (B[bk] || 0) + q;
    }
  });
  const rows = Object.keys(A).map(function (k) { const p = k.split('|'), x = A[k]; return [+p[0], p[1], p[2], p[3], x[0], x[1], Math.round(x[2]), Math.round(x[3])]; });
  const hrows = Object.keys(H).map(function (k) { const p = k.split('|'), y = H[k]; return [+p[0], p[1], p[2], p[3], p[4], p[5], y[0], y[1]]; });
  const brows = Object.keys(B).map(function (k) { const p = k.split('|'); return [+p[0], p[1], p[2], p[3], p[4], B[k]]; });
  const out = { ok: true, cols: ['ym', 'prov', 'spec', 'grp', 'q', 'mq', 'v', 'mv'], rows: rows, hcols: ['ym', 'prov', 'spec', 'grp', 'name', 'src', 'q', 'mq'], hrows: hrows, bcols: ['ym', 'prov', 'spec', 'grp', 'brand', 'q'], brows: brows, at: wtNow_(), n: V.length };
  try { wtBigPut_(c, key, JSON.stringify(out), 1800); } catch (e) {}
  return out;
}
