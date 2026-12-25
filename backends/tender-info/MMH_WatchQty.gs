/* ════════════════════════════════════════════════════════════════════
   MMH_WatchQty.gs v1.0 (21/12/2026, rà soát email thầu — người dùng duyệt "email tuần lấy số lượng từ danh mục hàng hóa đầy đủ")
   SỐ LƯỢNG · ĐƠN VỊ · ĐƠN GIÁ · THÀNH TIỀN của 1 dòng hồ sơ (HSMT / QĐ KHLCNT) ở MỌI nơi dùng wteHitsBy_ (email tuần, email sáng,
   app Tender Result, Tender Map).

   Lỗi đã gặp (email tuần 18/12/2026, gói PL2600463642): dòng "Chỉ khâu nhãn khoa 10.0 | Sợi | 115.000 | 300 | 34.500.000" (đơn giá đứng TRƯỚC số lượng)
   bị đọc thành "115.000 sợi" — bộ đoán lấy con số đầu tiên sau ô đơn vị làm số lượng.

   Nay:
     ① gói đã có DANH MỤC HÀNG HÓA ĐẦY ĐỦ (sheet ẩn THEO DÕI · DANH MỤC HÀNG HÓA — Claude dựng lại bảng, đọc theo tiêu đề cột) ⇒ ghép dòng theo
        tên mặt hàng (+ nhóm SP, + con số có trong dòng) ⇒ dùng SL · ĐVT · đơn giá · thành tiền của danh mục;
     ② chưa có danh mục mà dòng chữ MƠ HỒ (số đầu ≥ 1.000, số kế nhỏ hơn, tích hai số = số thứ ba ⇒ không biết số nào là số lượng) ⇒ KHÔNG in số lượng;
     ③ còn lại giữ cách đọc cũ.
   wtqyApply_(out) gọi ở cuối wteHitsBy_: sửa h.ev.q / u / pu / pt (bản sao) và gắn h.iq = { q, u, pu, pt, s: 'dm' | 'amb' }.
   ════════════════════════════════════════════════════════════════════ */
const WTQY = { VER: '1.0', TTL: 1500, CK: 'wtqy_ix1', MIN: 0.6, STOP: { cua: 1, cho: 1, cac: 1, va: 1, loai: 1, dung: 1, trong: 1, hoac: 1, the: 1, co: 1, khong: 1, duoc: 1, tuong: 1, duong: 1 } };

function wtqyTok_(s) {
  const o = {}; wtmK_(s).split(' ').forEach(function (t) { if (t && (t.length > 1 || /\d/.test(t)) && !WTQY.STOP[t]) o[t] = 1; });
  return o;
}
function wtqyNums_(s) {
  const o = {}; (wtS_(s).match(/\d[\d.,]*/g) || []).forEach(function (x) { const n = wtpNum_(x.replace(/[.,]+$/, '')); if (n > 0) o[n] = 1; });
  return o;
}
/** dòng chữ mơ hồ: sau ô đơn vị là [a, b, c] với a ≥ 1.000, b < a, a × b ≈ c ⇒ không biết a hay b là số lượng */
function wtqyAmb_(snip) {
  const c = wtS_(snip).split('|').map(function (x) { return x.trim(); });
  const isN = function (s) { return /^\d[\d.,]*$/.test(s) && wtpNum_(s) > 0; };
  for (let i = 0; i < c.length; i++) {
    if (!WTDY.UNIT.test(c[i])) continue;
    const n = []; for (let j = i + 1; j < c.length && n.length < 3; j++) if (isN(c[j])) n.push(wtpNum_(c[j]));
    return n.length === 3 && n[0] >= 1000 && n[1] < n[0] && Math.abs(n[0] * n[1] - n[2]) <= 0.02 * n[2];
  }
  return false;
}
/** danh mục đầy đủ của các gói `want` (object {bare: 1}) ⇒ {bare: [[tên, ĐVT, SL, đơn giá, thành tiền, mã nhóm, phần]]} — đệm 25 phút theo số dòng sheet */
function wtqyIndex_(want) {
  const keys = Object.keys(want || {}).sort(); if (!keys.length) return {};
  const sh = wtiSheet_(), last = sh.getLastRow(), c = CacheService.getScriptCache();
  const sig = last + '|' + keys.length + '|' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, keys.join(','))).slice(0, 10);
  try { const s = wtBigGet_(c, WTQY.CK); if (s) { const j = JSON.parse(s); if (j.sig === sig) return j.ix; } } catch (e) {}
  const ix = {};
  if (last > 1) {
    const B = sh.getRange(2, 2, last - 1, 1).getValues(), rows = [];
    B.forEach(function (r, i) { if (want[wtS_(r[0])]) rows.push(i + 2); });
    // đọc theo khối dòng liền nhau (không đọc cả cột JSON của mọi gói)
    const blocks = []; rows.forEach(function (r) { const b = blocks[blocks.length - 1]; if (b && r - b[1] <= 25) b[1] = r; else blocks.push([r, r]); });
    blocks.forEach(function (bk) {
      sh.getRange(bk[0], 1, bk[1] - bk[0] + 1, WTI.HEAD.length).getValues().forEach(function (r) {
        const b = wtS_(r[1]); if (!want[b] || !/^Có danh mục/.test(wtS_(r[6]))) return;
        const j = wtJson_(wtS_(r[10]), null); if (!j || !j.r) return;
        const L = ix[b] = ix[b] || [];
        j.r.forEach(function (x) { if ((L.length < 400 || (x[10] && x[11] !== 'low')) && wtS_(x[1])) L.push([wtS_(x[1]).slice(0, 160), wtS_(x[5]).slice(0, 20), +x[6] || 0, +x[7] || 0, +x[8] || 0, x[11] === 'low' ? '' : wtS_(x[10]), wtS_(x[9]).slice(0, 60)]); });
      });
    });
  }
  try { wtBigPut_(c, WTQY.CK, JSON.stringify({ sig: sig, ix: ix }), WTQY.TTL); } catch (e) {}
  return ix;
}
/** ghép 1 dòng hồ sơ với 1 dòng danh mục ⇒ dòng danh mục hoặc null (không chắc thì không ghép) */
function wtqyMatch_(rows, h) {
  if (!rows || !rows.length) return null;
  const A = wtqyTok_(wtS_(h.item) || wtS_(h.snip).split('|').slice(0, 3).join(' ')), nA = Object.keys(A).length; if (!nA) return null;
  const nums = wtqyNums_(h.snip), code = typeof h.high === 'string' ? h.high : '';
  let best = null, bs = 0, second = 0;
  rows.forEach(function (r) {
    const B = wtqyTok_(r[0]), nB = Object.keys(B).length; if (!nB) return;
    let com = 0; Object.keys(A).forEach(function (t) { if (B[t]) com++; });
    let sc = com / Math.min(nA, nB);
    if (com < 2 && Math.min(nA, nB) > 1) sc = Math.min(sc, 0.4);        // trùng 1 từ chưa đủ
    if (code && r[5] === code) sc += 0.15;                              // cùng nhóm sản phẩm
    if (r[2] > 0 && nums[r[2]]) sc += 0.2;                              // số lượng của danh mục có trong dòng chữ
    if (r[3] > 0 && nums[r[3]]) sc += 0.1;                              // đơn giá của danh mục có trong dòng chữ
    if (sc > bs) { second = bs; bs = sc; best = r; } else if (sc > second) second = sc;
  });
  if (!best || bs < WTQY.MIN) return null;
  if (second > bs - 0.05 && !(best[2] > 0 && nums[best[2]])) return null;   // hai dòng ngang điểm, không có con số phân xử
  return best;
}
/** sửa số lượng của mọi dòng trong kết quả wteHitsBy_ (out = {bare: [{hits, rev, …}]}) */
function wtqyApply_(out) {
  const want = {}; Object.keys(out).forEach(function (b) { if (out[b].some(function (d) { return (d.hits || []).length; })) want[b] = 1; });
  let IX = {}; try { IX = wtqyIndex_(want); } catch (e) { Logger.log('wtqyIndex_: ' + e.message); }
  Object.keys(want).forEach(function (b) {
    out[b].forEach(function (d) {
      (d.hits || []).forEach(function (h) {
        const m = wtqyMatch_(IX[b], h);
        if (m && m[2] > 0) {
          const amt = m[4] || (m[2] && m[3] ? m[2] * m[3] : 0);
          h.iq = { q: m[2], u: m[1], pu: Math.round(m[3]), pt: Math.round(amt), s: 'dm' };
          if (h.ev) h.ev = Object.assign({}, h.ev, { q: m[2], u: m[1] || h.ev.u, pu: Math.round(m[3]) || h.ev.pu, pt: Math.round(amt) || h.ev.pt, qs: 'dm' });
        } else if (wtqyAmb_(h.snip)) {
          h.iq = { q: 0, u: '', pu: 0, pt: 0, s: 'amb' };
          if (h.ev && +h.ev.q) h.ev = Object.assign({}, h.ev, { q: 0, pu: 0, pt: 0, qs: 'amb' });
        }
      });
    });
  });
  return out;
}
/** SL của 1 dòng cho nơi vẫn tự đọc dòng chữ: ưu tiên h.iq (danh mục / mơ hồ), không có mới đoán */
function wtqyOf_(h) {
  if (h && h.iq) return { unit: h.iq.u || '', qty: h.iq.q || 0, price: h.iq.pu || 0, amt: h.iq.pt || 0, src: h.iq.s };
  const q = wtdyQty_(h && h.snip);
  if (q.qty && wtqyAmb_(h && h.snip)) return { unit: q.unit, qty: 0, price: 0, amt: 0, src: 'amb' };
  return q;
}
